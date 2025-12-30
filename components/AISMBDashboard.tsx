"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import {
  Building2,
  CheckCircle2,
  Plus,
  Play,
  Pause,
  Sparkles,
} from "lucide-react";

import { UserButton, SignedIn, SignedOut, SignInButton } from "@clerk/nextjs";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

/* -------------------- Types -------------------- */
type Tenant = { id: string; name: string; plan: string };
type Kpis = { mrr: number; growth: number; churn: number; aov: number };
type SalesPoint = { month: string; revenue: number; leads: number };

type Automation = {
  id: string;
  name: string;
  status: "running" | "paused";
  description: string;
  lastRun: string;
};

type UsageInfo = {
  tenantId?: string;
  plan: string;
  usage: { month: string; requests: number; tokensApprox: number };
  budget: { maxRequests: number; maxTokensApprox: number };
  remaining: { requests: number; tokensApprox: number };
  role?: string;
  error?: string;
};

/* -------------------- Utils -------------------- */
const formatUSD = (n: number) =>
  n.toLocaleString(undefined, { style: "currency", currency: "USD" });

/* -------------------- Mock Automations -------------------- */
const initialAutomations: Automation[] = [
  {
    id: "auto-1",
    name: "Lead follow-up summarizer",
    status: "running",
    description: "Summarize new leads daily and generate replies.",
    lastRun: "Today 5:00 PM",
  },
  {
    id: "auto-2",
    name: "Invoice nudger",
    status: "paused",
    description: "Detect overdue invoices and draft reminders.",
    lastRun: "Yesterday 9:15 AM",
  },
];

/* -------------------- Component -------------------- */
export default function AISMBDashboard() {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [selectedTenant, setSelectedTenant] = useState("");
  const [kpis, setKpis] = useState<Kpis | null>(null);
  const [sales, setSales] = useState<SalesPoint[]>([]);
  const [loading, setLoading] = useState(true);

  const [automations, setAutomations] =
    useState<Automation[]>(initialAutomations);

  const [chat, setChat] = useState<
    { role: "user" | "assistant"; content: string }[]
  >([{ role: "assistant", content: "Hi! Ask me for insights or next actions." }]);

  const [input, setInput] = useState("");

  const [usageInfo, setUsageInfo] = useState<UsageInfo | null>(null);

  // ✅ Step 20G enhancement: read tenant from URL safely (client-side)
  const [tenantFromUrl, setTenantFromUrl] = useState("");

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tenant") || "";
    setTenantFromUrl(t);
  }, []);

  /* -------------------- Fetch Dashboard Data -------------------- */
  useEffect(() => {
    const load = async () => {
      setLoading(true);

      const dashboardUrl = tenantFromUrl
        ? `/api/dashboard?tenant=${encodeURIComponent(tenantFromUrl)}`
        : "/api/dashboard";

      const usageUrl = tenantFromUrl
        ? `/api/usage?tenant=${encodeURIComponent(tenantFromUrl)}`
        : "/api/usage";

      const historyUrl = tenantFromUrl
        ? `/api/chat/history?tenant=${encodeURIComponent(tenantFromUrl)}`
        : "/api/chat/history";

      // Dashboard (server decides if tenant override is allowed)
      const res = await fetch(dashboardUrl);
      const data = await res.json();

      setTenants(data.tenants ?? []);
      setSelectedTenant(data.tenantId ?? "");
      setKpis(data.kpis ?? null);
      setSales(data.sales ?? []);

      // Usage box
      const u = await fetch(usageUrl).then((r) => r.json());
      setUsageInfo(u);

      // Chat history (persisted)
      try {
        const h = await fetch(historyUrl).then((r) => r.json());
        if (h?.history?.length) {
          setChat(
            h.history.map((m: any) => ({
              role: m.role === "assistant" ? "assistant" : "user",
              content: String(m.content ?? ""),
            }))
          );
        }
      } catch (e) {
        console.warn("Failed to load chat history", e);
      }

      setLoading(false);
    };

    load();
  }, [tenantFromUrl]);

  /* -------------------- Guards -------------------- */
  if (loading || !kpis) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-gray-600">
        Loading dashboard…
      </div>
    );
  }

  /* -------------------- Handlers -------------------- */
  const toggleAutomation = (id: string) => {
    setAutomations((arr) =>
      arr.map((a) =>
        a.id === id
          ? { ...a, status: a.status === "running" ? "paused" : "running" }
          : a
      )
    );
  };

  const sendChat = async () => {
    const msg = input.trim();
    if (!msg) return;

    setChat((c) => [...c, { role: "user", content: msg }]);
    setInput("");

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // ✅ Step 20G enhancement: pass tenant only if present (server enforces owner-only)
        body: JSON.stringify({ message: msg, tenant: tenantFromUrl || undefined }),
      });

      const data = await res.json();

      if (!res.ok) {
        const errMsg =
          data?.error ??
          (res.status === 402
            ? "Monthly AI budget reached."
            : "AI request failed.");
        setChat((c) => [...c, { role: "assistant", content: errMsg }]);
      } else {
        setChat((c) => [
          ...c,
          { role: "assistant", content: data.reply ?? "No reply" },
        ]);
      }

      // Refresh usage after each AI call (tenant-aware)
      const usageUrl = tenantFromUrl
        ? `/api/usage?tenant=${encodeURIComponent(tenantFromUrl)}`
        : "/api/usage";

      const u = await fetch(usageUrl).then((r) => r.json());
      setUsageInfo(u);
    } catch {
      setChat((c) => [
        ...c,
        { role: "assistant", content: "Error contacting /api/chat" },
      ]);
    }
  };

  /* -------------------- Render -------------------- */
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white px-4 py-3 flex items-center">
        <div className="font-semibold flex items-center gap-2">
          <Sparkles className="h-5 w-5" /> AI BizOps Dashboard
        </div>

        <div className="ml-auto flex items-center gap-3">
          <SignedOut>
            <SignInButton mode="modal">
              <button className="px-3 py-2 rounded-md border text-sm">
                Sign in
              </button>
            </SignInButton>
          </SignedOut>

          <SignedIn>
            <UserButton afterSignOutUrl="/" />
          </SignedIn>
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-4 grid grid-cols-12 gap-6">
        {/* Sidebar */}
        <aside className="col-span-12 lg:col-span-3 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Client</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {tenants.map((t) => (
                <div
                  key={t.id}
                  className="w-full flex justify-between items-center rounded-lg border px-3 py-2 bg-indigo-50 border-indigo-300"
                >
                  <span className="flex items-center gap-2">
                    <Building2 className="h-4 w-4" /> {t.name}
                  </span>
                  <Badge>{t.plan}</Badge>
                </div>
              ))}

              <p className="text-xs text-gray-500 mt-2">
                Locked to your account
              </p>

              <p className="text-[11px] text-gray-500">
                Tenant ID: <span className="font-mono">{selectedTenant}</span>
              </p>

              {/* ✅ AI usage box */}
              {usageInfo && !usageInfo.error && (
                <div className="mt-3 rounded-lg border bg-white p-3">
                  <div className="text-sm font-medium">
                    AI Usage ({usageInfo.usage.month})
                  </div>
                  <div className="text-xs text-gray-600 mt-1">
                    Plan:{" "}
                    <span className="font-medium">{usageInfo.plan}</span>
                  </div>
                  <div className="text-xs text-gray-600 mt-1">
                    Requests: {usageInfo.usage.requests}/
                    {usageInfo.budget.maxRequests} (remaining{" "}
                    {usageInfo.remaining.requests})
                  </div>
                  <div className="text-xs text-gray-600 mt-1">
                    Tokens: {usageInfo.usage.tokensApprox}/
                    {usageInfo.budget.maxTokensApprox} (remaining{" "}
                    {usageInfo.remaining.tokensApprox})
                  </div>
                </div>
              )}

              {usageInfo?.error && (
                <div className="mt-3 rounded-lg border bg-white p-3 text-xs text-red-600">
                  {usageInfo.error}
                </div>
              )}

              {/* Optional: show when owner is viewing-as a tenant */}
              {tenantFromUrl && tenantFromUrl !== selectedTenant && (
                <div className="mt-3 rounded-lg border bg-yellow-50 p-3 text-xs text-yellow-900">
                  Viewing as: <span className="font-mono">{tenantFromUrl}</span>
                </div>
              )}
            </CardContent>
          </Card>
        </aside>

        {/* Main */}
        <main className="col-span-12 lg:col-span-9 space-y-6">
          {/* KPIs */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Kpi label="MRR" value={formatUSD(kpis.mrr)} />
            <Kpi label="Growth" value={`${kpis.growth}%`} />
            <Kpi label="Churn" value={`${kpis.churn}%`} />
            <Kpi label="AOV" value={formatUSD(kpis.aov)} />
          </div>

          {/* Chart */}
          <Card>
            <CardHeader>
              <CardTitle>Revenue & Leads</CardTitle>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sales}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip />
                  <Line dataKey="revenue" strokeWidth={3} dot={false} />
                  <Line dataKey="leads" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* AI Assistant */}
          <Card>
            <CardHeader>
              <CardTitle>AI Assistant</CardTitle>
            </CardHeader>

            <CardContent className="space-y-3">
              <div className="h-64 overflow-y-auto border rounded-lg p-3 bg-white">
                {chat.map((m, i) => (
                  <div
                    key={i}
                    className={
                      m.role === "user" ? "text-right mb-2" : "text-left mb-2"
                    }
                  >
                    <span
                      className={
                        m.role === "user"
                          ? "inline-block px-3 py-2 rounded-2xl bg-indigo-600 text-white text-sm"
                          : "inline-block px-3 py-2 rounded-2xl bg-gray-100 text-sm"
                      }
                      style={{ whiteSpace: "pre-wrap" }}
                    >
                      {m.content}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask: ‘What should I focus on this week?’"
                  onKeyDown={async (e) => {
                    if (e.key !== "Enter") return;
                    await sendChat();
                  }}
                />

                <Button onClick={sendChat}>Send</Button>
              </div>
            </CardContent>
          </Card>

          {/* Automations */}
          <Card>
            <CardHeader>
              <CardTitle>Automations</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {automations.map((a) => (
                <div
                  key={a.id}
                  className="flex justify-between items-center border rounded-lg p-3 bg-white"
                >
                  <div>
                    <div className="font-medium flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4" />
                      {a.name}
                      <Badge variant="secondary" className="ml-2 capitalize">
                        {a.status}
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-600">{a.description}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      Last run: {a.lastRun}
                    </p>
                  </div>

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => toggleAutomation(a.id)}
                    className="gap-2"
                  >
                    {a.status === "running" ? (
                      <>
                        <Pause className="h-4 w-4" /> Pause
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4" /> Run
                      </>
                    )}
                  </Button>
                </div>
              ))}

              <div className="flex gap-2 pt-2">
                <Input placeholder="Name a new automation (e.g., ‘Google Reviews watcher’)" />
                <Button className="gap-2">
                  <Plus className="h-4 w-4" />
                  Add
                </Button>
              </div>
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  );
}

/* -------------------- Small Components -------------------- */
function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}>
      <Card>
        <CardContent className="p-4">
          <div className="text-sm text-gray-500">{label}</div>
          <div className="text-xl font-semibold">{value}</div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
