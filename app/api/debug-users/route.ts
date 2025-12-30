import { NextResponse } from "next/server";
import { clerkClient } from "@clerk/nextjs/server";

export async function GET() {
  const client = await clerkClient();

  const res = await client.users.getUserList({
    limit: 10,
  });

  return NextResponse.json({
    count: res.data.length,
    first: res.data[0]
      ? { id: res.data[0].id, email: res.data[0].emailAddresses?.[0]?.emailAddress ?? null }
      : null,
  });
}
