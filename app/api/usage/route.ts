import { NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import { getTenants } from "../../../lib/tenantsStore";
import { getUsage } from "../../../lib/usageLedger";
import { planBudgets } from "../../../lib/aiBudgets";

export async function GET(req: Request) {
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  // ✅ Centralized tenants source of truth
  const tenants = getTenants();

  const role = (user.publicMetadata as any)?.role ?? "user";
  const userTenantId = (user.publicMetadata as any)?.tenantId ?? tenants[0]?.id;

  const url = new URL(req.url);
  const requestedTenant = url.searchParams.get("tenant");

  // ✅ Only owners can override tenant via query param
  const tenantId =
    role === "owner" && requestedTenant ? requestedTenant : userTenantId;

  const tenant = tenants.find((t) => t.id === tenantId);
  if (!tenant) {
    return NextResponse.json(
      { error: "Invalid tenantId", tenantId },
      { status: 403 }
    );
  }

  const plan = (tenant.plan ?? "Starter") as keyof typeof planBudgets;
  const budget = planBudgets[plan] ?? planBudgets.Starter;

  const usage = getUsage(tenantId);
  const remaining = {
    requests: Math.max(0, budget.maxRequests - usage.requests),
    tokensApprox: Math.max(0, budget.maxTokensApprox - usage.tokensApprox),
  };

  return NextResponse.json({ tenantId, plan, budget, usage, remaining, role });
}
