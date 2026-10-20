import { redirect } from "next/navigation";
import DashboardClient from "@/components/DashboardClient";
import SetupRequired from "@/components/SetupRequired";
import { hasSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Dashboard" };
export default async function Dashboard() {
  if (!hasSupabaseConfig()) return <SetupRequired />;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return <DashboardClient user={user} />;
}
