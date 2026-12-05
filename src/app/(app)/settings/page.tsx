import { cookies } from "next/headers";
import { AppearancePicker, WarnToggle } from "@/components/AppearanceSettings";
import IncomeForm from "@/components/IncomeForm";
import { THEME_COOKIE, WARN_COOKIE, parseTheme } from "@/lib/theme";
import OverallBudgetForm from "@/components/OverallBudgetForm";
import PennyTip from "@/components/PennyTip";
import { replayTour } from "../tour-actions";
import SubmitButton from "@/components/SubmitButton";
import { requireUser } from "@/lib/supabase/server";
import { signOut } from "./actions";

export default async function SettingsPage() {
  const { supabase } = await requireUser();
  const cookieStore = await cookies();
  const [{ data: profile }, { data: userData }] = await Promise.all([
    supabase
      .from("profiles")
      .select("is_pro, monthly_budget, pay_amount, pay_frequency, retirement_per_paycheck, tax_per_paycheck, tips_seen")
      .single(),
    supabase.auth.getUser(),
  ]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Settings</h1>

      {profile && !profile.tips_seen?.includes("settings") && (
        <PennyTip id="settings" title="The control room">
          Your paycheck, light or dark mode, and my over-budget alerts live here. Muting me is allowed. Rude, but
          allowed.
        </PennyTip>
      )}

      <div className="space-y-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 lg:space-y-0">
        {profile && (
          <section className="card">
            <IncomeForm profile={profile} />
          </section>
        )}

        <div className="space-y-4">
          <AppearancePicker current={parseTheme(cookieStore.get(THEME_COOKIE)?.value)} />
          <WarnToggle initial={cookieStore.get(WARN_COOKIE)?.value !== "off"} />

          <section className="card">
            <OverallBudgetForm current={profile?.monthly_budget != null ? Number(profile.monthly_budget) : null} />
          </section>

          <section className="card space-y-3">
            <div className="flex justify-between">
              <span className="text-zinc-500">Signed in as</span>
              <span className="truncate pl-4 font-medium">{userData.user?.email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Plan</span>
              <span className="font-medium">{profile?.is_pro ? "Pro ✨" : "Free"}</span>
            </div>
          </section>

          <form action={replayTour}>
            <SubmitButton className="btn-secondary w-full" pendingText="Calling Penny…">
              Replay Penny&apos;s tour
            </SubmitButton>
          </form>

          <form action={signOut}>
            <SubmitButton className="btn-secondary w-full" pendingText="Signing out…">
              Sign out
            </SubmitButton>
          </form>
        </div>
      </div>
    </div>
  );
}
