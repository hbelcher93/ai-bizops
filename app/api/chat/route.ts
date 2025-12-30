import { NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import OpenAI from "openai";

import { getTenants } from "../../../lib/tenantsStore";
import { kpisByTenant, salesDataByTenant } from "../../../lib/tenantData";
import { addUsage, budgetExceeded, getUsage } from "../../../lib/usageLedger";
import { planBudgets } from "../../../lib/aiBudgets";
import { appendChat, getChat } from "../../../lib/chatStore";

/* -------------------- Simple In-Memory Rate Limit -------------------- */
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

function rateLimit(key: string, opts: { windowMs: number; max: number }) {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || now > bucket.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + opts.windowMs });
    return { ok: true, remaining: opts.max - 1 };
  }

  if (bucket.count >= opts.max) return { ok: false, remaining: 0 };

  bucket.count += 1;
  buckets.set(key, bucket);
  return { ok: true, remaining: opts.max - bucket.count };
}

/* -------------------- Helpers -------------------- */
function pctChange(a: number, b: number) {
  if (a === 0) return null;
  return ((b - a) / a) * 100;
}

const formatUSD = (n: number) =>
  n.toLocaleString(undefined, { style: "currency", currency: "USD" });

/* -------------------- POST /api/chat -------------------- */
export async function POST(req: Request) {
  try {
    // Auth
    const user = await currentUser();
    if (!user) {
      return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    }

    // ✅ Centralized tenants source of truth
    const tenants = getTenants();

    // Rate limit: 10 req/min per user
    const limit = rateLimit(user.id, { windowMs: 60_000, max: 10 });
    if (!limit.ok) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Try again in a moment." },
        { status: 429 }
      );
    }

    // Input
    const body = await req.json().catch(() => ({}));
    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (!message) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    // Tenant (owner can override via body.tenant)
    const role = (user.publicMetadata as any)?.role ?? "user";
    const userTenantId = (user.publicMetadata as any)?.tenantId ?? tenants[0]?.id;

    const bodyTenant = typeof body.tenant === "string" ? body.tenant.trim() : "";
    const tenantId = role === "owner" && bodyTenant ? bodyTenant : userTenantId;

    const tenant = tenants.find((t) => t.id === tenantId);
    if (!tenant) {
      return NextResponse.json(
        { error: "Invalid tenantId", tenantId },
        { status: 403 }
      );
    }

    // Budget enforcement (per tenant, per month)
    const plan = (tenant.plan ?? "Starter") as keyof typeof planBudgets;
    const budget = planBudgets[plan] ?? planBudgets.Starter;

    if (budgetExceeded(tenantId, budget)) {
      const u = getUsage(tenantId);
      return NextResponse.json(
        {
          error: `Monthly AI budget reached for plan ${plan}.`,
          usage: u,
          budget,
          plan,
          tenantId,
        },
        { status: 402 }
      );
    }

    // Load recent chat history (tenant-scoped)
    const history = getChat(tenantId, 12);

    // Save the user message to the store (so refresh shows it even if AI fails)
    appendChat(tenantId, { role: "user", content: message, ts: Date.now() });

    // Business context
    const kpis = kpisByTenant[tenantId];
    const sales = salesDataByTenant[tenantId] ?? [];
    const first = sales[0];
    const last = sales[sales.length - 1];

    const revChange = first && last ? pctChange(first.revenue, last.revenue) : null;
    const leadsChange = first && last ? pctChange(first.leads, last.leads) : null;

    const businessContext = `
BUSINESS CONTEXT (read carefully; use this to tailor your answer)
Tenant: ${tenant.name} (plan: ${tenant.plan})
KPIs:
- MRR: ${kpis ? formatUSD(kpis.mrr) : "n/a"}
- Growth: ${kpis ? `${kpis.growth}%` : "n/a"}
- Churn: ${kpis ? `${kpis.churn}%` : "n/a"}
- AOV: ${kpis ? formatUSD(kpis.aov) : "n/a"}

Trends (first month -> last month):
- Revenue: ${
      first && last
        ? `${formatUSD(first.revenue)} → ${formatUSD(last.revenue)}`
        : "n/a"
    }${revChange === null ? "" : ` (${revChange.toFixed(1)}%)`}
- Leads: ${first && last ? `${first.leads} → ${last.leads}` : "n/a"}${
      leadsChange === null ? "" : ` (${leadsChange.toFixed(1)}%)`
    }
`.trim();

    // OpenAI
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

    const systemPrompt = `
You are a concise AI business operations assistant for a small business.

Rules:
- Use the BUSINESS CONTEXT to tailor the advice.
- Provide 3–6 actionable bullet points.
- If you need missing info, ask at most ONE clarifying question at the end.
- Do NOT request or reveal passwords, secrets, or private data.
- Prefer practical steps, not theory.
`.trim();

    const response = await client.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.4,
      max_tokens: 250,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "system", content: businessContext },

        // prior history (does NOT include the current message yet)
        ...history.map((m) => ({ role: m.role, content: m.content })),

        // current user message
        { role: "user", content: message },
      ],
    });

    const reply =
      response.choices?.[0]?.message?.content ?? "No response generated.";

    // Save assistant reply
    appendChat(tenantId, { role: "assistant", content: reply, ts: Date.now() });

    // Record usage (rough token approximation)
    // Approx: 1 token ~= 4 chars (rough but stable)
    const tokensApprox = Math.ceil((message.length + reply.length) / 4);
    addUsage(tenantId, tokensApprox);

    console.log("[chat]", {
      userId: user.id,
      tenantId,
      plan: tenant.plan,
      chars: message.length,
      remainingThisMinute: limit.remaining,
    });

    return NextResponse.json({ reply, tenantId, plan });
  } catch (err) {
    console.error("Chat API error:", err);
    return NextResponse.json({ error: "AI service error" }, { status: 500 });
  }
}
