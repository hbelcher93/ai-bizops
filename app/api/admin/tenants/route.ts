import { NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import { getTenants } from "../../../../lib/tenantsStore";
import { getUsage } from "../../../../lib/usageLedger";
import { planBudgets } from "../../../../lib/aiBudgets";

export async function GET() {
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const role = (user.publicMetadata as any)?.role ?? "user";
  if (role !== "owner") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rows = getTenants().map((t) => {
    const plan = (t.plan ?? "Starter") as keyof typeof planBudgets;
    const budget = planBudgets[plan] ?? planBudgets.Starter;
    const usage = getUsage(t.id);

    const remaining = {
      requests: Math.max(0, budget.maxRequests - usage.requests),
      tokensApprox: Math.max(0, budget.maxTokensApprox - usage.tokensApprox),
    };

    return { tenant: t, plan, budget, usage, remaining };
  });

  return NextResponse.json({ rows });
}
