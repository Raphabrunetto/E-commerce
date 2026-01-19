import { redirect } from "next/navigation";
import { getSessionWithProfile } from "@/lib/auth";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, profile } = await getSessionWithProfile();

  const isSeller = profile?.role === "seller" || profile?.role === "admin";
  if (!user || !isSeller) {
    redirect("/login");
  }

  return <>{children}</>;
}
