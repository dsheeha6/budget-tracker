import Link from "next/link";
import GoalCard from "@/components/GoalCard";
import Penny from "@/components/Penny";
import PennyTip from "@/components/PennyTip";
import { getGoals } from "@/lib/goals";
import { money, moneyShort } from "@/lib/money";
import { requireUser } from "@/lib/supabase/server";

export default async function GoalsPage() {
  const { supabase } = await requireUser();
  const [goals, { data: profile }] = await Promise.all([
    getGoals(supabase),
    supabase.from("profiles").select("tips_seen").single(),
  ]);
  const showTip = profile ? !profile.tips_seen?.includes("goals") : false;
  const active = goals.filter((g) => !g.archived);
  const archived = goals.filter((g) => g.archived);
  const saved = active.reduce((sum, g) => sum + g.saved, 0);
  const target = active.reduce((sum, g) => sum + g.target_amount, 0);
  const thisMonth = active.reduce((sum, g) => sum + g.savedThisMonth, 0);

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <h1 className="font-hand text-4xl font-bold">Goals</h1>
        <Link href="/goals/new" className="no-callout btn-savings px-4 py-2">
          + Goal
        </Link>
      </header>

      {showTip && (
        <PennyTip id="goals" title="Saving up?">
          Make a goal for anything: a trip, a car, a rainy day. Add money as you go and I&apos;ll drop the coins in my
          belly.
        </PennyTip>
      )}

      {active.length === 0 ? (
        <section className="card space-y-3 text-center">
          <Penny size={96} className="mx-auto" />
          <div>
            <h2 className="font-hand text-xl font-bold">Save up for something</h2>
            <p className="text-sm text-ink-soft">
              An emergency fund, a trip, a new car. Set the amount and a date, and track what you put aside.
            </p>
          </div>
          <Link href="/goals/new" className="btn-savings w-full">
            Create a goal
          </Link>
        </section>
      ) : (
        <>
          <section className="card flex items-center justify-between gap-3" style={{ "--ink-radius": "24px" } as React.CSSProperties}>
            <div>
              <div className="font-hand font-semibold text-ink-soft">Saved toward goals</div>
              <div className="text-4xl font-bold tracking-tight">{money(saved)}</div>
              <div className="text-sm font-medium text-ink-soft">
                of {moneyShort(target)} · {moneyShort(thisMonth)} this month
              </div>
            </div>
            <Penny size={84} />
          </section>
          <div className="space-y-5 pt-1 lg:grid lg:grid-cols-2 lg:items-start lg:gap-5 lg:space-y-0">
            {active.map((g, i) => (
              <GoalCard key={g.id} goal={g} tilt={i} />
            ))}
          </div>
        </>
      )}

      {archived.length > 0 && (
        <section className="space-y-2">
          <h2 className="px-1 font-hand font-semibold text-ink-soft">Archived</h2>
          <div className="space-y-5 opacity-70 lg:grid lg:grid-cols-2 lg:items-start lg:gap-5 lg:space-y-0">
            {archived.map((g, i) => (
              <GoalCard key={g.id} goal={g} tilt={i} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
