import { NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import fs from "fs";
import path from "path";
import { tenants as seedTenants } from "../../../../lib/tenantData";
import { planBudgets } from "../../../../lib/aiBudgets";

type Tenant = { id: string; name: string; plan: string };

const TENANTS_FILE = path.join(process.cwd(), ".tenants.json");
const USAGE_FILE = path.join(process.cwd(), ".usage-ledger.json");

function readTenants(): Tenant[] {
  try {
    return JSON.parse(fs.readFileSync(TENANTS_FILE, "utf8"));
  } catch {
    return seedTenants;
  }
}

function writeTenants(t: Tenant[]) {
  fs.writeFileSync(TENANTS_FILE, JSON.stringify(t, null, 2), "utf8");
}

function resetUsageForTenant(tenantId: string) {
  let rows: any[] = [];
  try {
    rows = JSON.parse(fs.readFileSync(USAGE_FILE, "utf8"));
  } catch {
    rows = [];
  }
  // remove rows for this tenant for current month
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  rows = rows.filter((r) => !(r.tenantId === tenantId && r.month === month));
  fs.writeFileSync(USAGE_FILE, JSON.stringify(rows, null, 2), "utf8");
}

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const role = (user.publicMetadata as any)?.role ?? "user";
  if (role !== "owner") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const tenantId = typeof body.tenantId === "string" ? body.tenantId.trim() : "";
  const action = typeof body.action === "string" ? body.action : "";
  const plan = typeof body.plan === "string" ? body.plan : "";

  if (!tenantId) return NextResponse.json({ error: "tenantId required" }, { status: 400 });

  if (action === "setPlan") {
    if (!(plan in planBudgets)) {
      return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
    }
    const tenants = readTenants();
    const idx = tenants.findIndex((t) => t.id === tenantId);
    if (idx === -1) return NextResponse.json({ error: "Tenant not found" }, { status: 404 });

    tenants[idx].plan = plan;
    writeTenants(tenants);
    return NextResponse.json({ ok: true, tenant: tenants[idx] });
  }

  if (action === "resetUsage") {
    resetUsageForTenant(tenantId);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
