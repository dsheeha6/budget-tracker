import { redirect } from "next/navigation";
import Onboarding from "@/components/Onboarding";
import { requireUser } from "@/lib/supabase/server";

// First run: Penny walks a new account through paycheck, categories, budgets
// and a first purchase. Anyone who has finished (or skipped) goes to Home.
export default async function WelcomePage() {
  const { supabase } = await requireUser();
  const { data: profile } = await supabase.from("profiles").select("onboarded_at").single();
  if (profile?.onboarded_at) redirect("/");
  return <Onboarding />;
}
