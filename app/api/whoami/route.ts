import { NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";

export async function GET() {
  const user = await currentUser();

  return NextResponse.json({
    signedIn: !!user,
    email: user?.emailAddresses?.[0]?.emailAddress ?? null,
    userId: user?.id ?? null,
  });
}
