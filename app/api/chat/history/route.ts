import { NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import { tenants } from "../../../../lib/tenantData";
import { getChat } from "../../../../lib/chatStore";

export async function GET(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const role = (user.publicMetadata as any)?.role ?? "user";
  const userTenantId = (user.publicMetadata as any)?.tenantId ?? tenants[0].id;

  const url = new URL(req.url);
  const requestedTenant = url.searchParams.get("tenant");

  const tenantId = role === "owner" && requestedTenant ? requestedTenant : userTenantId;

  const history = getChat(tenantId, 20);
  return NextResponse.json({ tenantId, history, role });
}
