import { clerkMiddleware } from "@clerk/nextjs/server";

// Next.js requires an exported function named `middleware`
export const middleware = clerkMiddleware();

export const config = {
  matcher: [
    // Run on all routes except Next internals and static files
    "/((?!_next|.*\\..*).*)",
    // Always run on API routes
    "/(api|trpc)(.*)",
  ],
};
