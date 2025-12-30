import { currentUser } from "@clerk/nextjs/server";
import { RedirectToSignIn } from "@clerk/nextjs";
import AISMBDashboard from "@/components/AISMBDashboard";

export default async function Page() {
  const user = await currentUser();

  if (!user) {
    return <RedirectToSignIn />;
  }

  return <AISMBDashboard />;
}
