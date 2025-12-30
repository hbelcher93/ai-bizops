import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import AdminTenants from "@/app/admin/ui/AdminTenants";

export default async function AdminPage() {
  const user = await currentUser();
  const role = (user?.publicMetadata as any)?.role ?? "user";

  if (!user) redirect("/sign-in");
  if (role !== "owner") redirect("/dashboard");

  return <AdminTenants />;
}
