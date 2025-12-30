import { NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import { getTenants } from "../../../lib/tenantsStore";
import { kpisByTenant, salesDataByTenant } from "../../../lib/tenantData";

export async function GET(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  // ✅ Centralized tenants source of truth
  const tenants = getTenants();

  const role = (user.publicMetadata as any)?.role ?? "user";
  const userTenantId = (user.publicMetadata as any)?.tenantId ?? tenants[0]?.id;

  const url = new URL(req.url);
  const requestedTenant = url.searchParams.get("tenant");

  // ✅ Only owners can override tenant via query param
  const tenantId =
    role === "owner" && requestedTenant ? requestedTenant : userTenantId;

  const allowedTenant = tenants.find((t) => t.id === tenantId);
  if (!allowedTenant) {
    return NextResponse.json(
      { error: "Invalid tenantId", tenantId },
      { status: 403 }
    );
  }

  return NextResponse.json({
    // ✅ Owners can see all tenants in the UI; non-owners only see their tenant
    tenants: role === "owner" ? tenants : [allowedTenant],
    tenantId,
    kpis: kpisByTenant[tenantId],
    sales: salesDataByTenant[tenantId],
    role,
  });
}
