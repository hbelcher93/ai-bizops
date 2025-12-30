import { NextResponse } from "next/server";
import { clerkClient, currentUser } from "@clerk/nextjs/server";

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const tenantId = typeof body.tenantId === "string" ? body.tenantId : "acme";

  const client = await clerkClient();

  await client.users.updateUserMetadata(user.id, {
    publicMetadata: { tenantId },
  });

  return NextResponse.json({ ok: true, userId: user.id, tenantId });
}
