import Link from "next/link";
import { notFound } from "next/navigation";
import AutosaveForm from "@/components/AutosaveForm";
import ContributionForm from "@/components/ContributionForm";
import { GoalBar, GoalNote, GoalPlan } from "@/components/GoalCard";
import PageHeader from "@/components/PageHeader";
import SubmitButton from "@/components/SubmitButton";
import { dayLabel, today } from "@/lib/dates";
import { goalColor, goalKind, goalProgress } from "@/lib/goals";
import { postDueAutosaves } from "@/lib/autosave";
import { repeatLabel } from "@/lib/recurring";
import { money, moneyShort } from "@/lib/money";
import { requireUser } from "@/lib/supabase/server";
import type { GoalAutosave, GoalContribution, SavingsGoal } from "@/lib/types";
import { deleteAutosave, deleteContribution, setAutosavePaused } from "../actions";

export default async function GoalPage({ params }: PageProps<"/goals/[id]">) {
  const { id } = await params;
  const { supabase } = await requireUser();
  await postDueAutosaves(supabase);
  const [goalRes, contribRes, autoRes] = await Promise.all([
    supabase.from("savings_goals").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("goal_contributions")
      .select("*")
      .eq("goal_id", id)
      .order("date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase.from("goal_autosaves").select("*").eq("goal_id", id).maybeSingle(),
  ]);
  if (!goalRes.data) notFound();
  const contributions = (contribRes.data ?? []) as GoalContribution[];
  const g = goalProgress(goalRes.data as SavingsGoal, contributions, (autoRes.data as GoalAutosave | null) ?? null);
  const kind = goalKind(g.kind);

  return (
    <div className="mx-auto max-w-xl space-y-4 lg:max-w-5xl">
      <div className="flex items-center justify-between gap-2">
        <PageHeader title={`${g.icon} ${g.name}`} back="/goals" />
        <Link href={`/goals/${g.id}/edit`} className="shrink-0 px-2 py-2 font-hand font-bold text-accent">
          Edit
        </Link>
      </div>

      <div className="space-y-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 lg:space-y-0">
        <div className="space-y-4">
          <section
            className="ink space-y-3 p-5"
            style={{ "--ink-fill": goalColor(g.color).tint, "--ink-radius": "24px" } as React.CSSProperties}
          >
            <div className="font-hand font-semibold text-ink-soft">{kind.done}</div>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-4xl font-bold tracking-tight">{money(g.saved)}</span>
              <span className="text-ink-soft">of {moneyShort(g.target_amount)}</span>
            </div>
            <GoalBar goal={g} size="lg" />
            <div className="flex justify-between gap-2 text-sm font-medium">
              <GoalPlan goal={g} />
              <span className="shrink-0 text-ink-soft">{Math.floor(g.pct)}%</span>
            </div>
            <GoalNote goal={g} />
            {g.perMonth !== null && g.monthsLeft !== null && !g.overdue && (
              <p className="border-t-2 border-dashed border-ink/20 pt-2 text-xs text-ink-soft">
                Put aside {money(g.perMonth)} a month for {g.monthsLeft} {g.monthsLeft === 1 ? "month" : "months"} to
                reach it.
              </p>
            )}
          </section>

          {!g.archived && !g.done && (
            <section className="card">
              {g.autosave ? (
                <div className="space-y-3">
                  <h2 className="font-hand text-lg font-bold">🔁 Auto-{kind.verb}</h2>
                  <div className={g.autosave.paused ? "opacity-60" : ""}>
                    <div className="text-2xl font-bold">{money(Number(g.autosave.amount))}</div>
                    <div className="text-sm text-ink-soft">
                      {repeatLabel(g.autosave.every, g.autosave.unit)} ·{" "}
                      {g.autosave.paused ? "paused" : `next ${dayLabel(g.autosave.next_date)}`}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <form action={setAutosavePaused}>
                      <input type="hidden" name="id" value={g.autosave.id} />
                      <input type="hidden" name="goal_id" value={g.id} />
                      <input type="hidden" name="paused" value={g.autosave.paused ? "false" : "true"} />
                      <SubmitButton className="btn-secondary w-full">{g.autosave.paused ? "Resume" : "Pause"}</SubmitButton>
                    </form>
                    <form action={deleteAutosave}>
                      <input type="hidden" name="id" value={g.autosave.id} />
                      <input type="hidden" name="goal_id" value={g.id} />
                      <SubmitButton
                        className="btn-secondary w-full"
                        pendingText="…"
                        confirmMessage={`Stop auto-${kind.verb}? What it already put in stays.`}
                        confirmLabel="Stop"
                      >
                        Stop
                      </SubmitButton>
                    </form>
                  </div>
                </div>
              ) : (
                <AutosaveForm goalId={g.id} defaultDate={today()} perMonth={g.perMonth} verb={kind.verb} />
              )}
            </section>
          )}

          {!g.archived && (
            <section className="card">
              <ContributionForm goalId={g.id} defaultDate={today()} />
            </section>
          )}
        </div>

        <section className="space-y-2">
          <h2 className="px-1 font-hand text-lg font-bold">History</h2>
          {contributions.length === 0 ? (
            <p className="card text-center font-note text-2xl text-ink-soft">nothing put in yet</p>
          ) : (
            <ul className="card divide-y-2 divide-dashed divide-ink/15 p-0">
              {contributions.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{c.note || (c.amount < 0 ? "Taken out" : "Added")}</div>
                    <div className="text-xs text-ink-soft">{dayLabel(c.date)}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <span
                      className={`text-sm font-semibold ${c.amount < 0 ? "text-brand-red" : "text-brand-green"}`}
                    >
                      {c.amount < 0 ? "−" : "+"}
                      {money(Math.abs(c.amount))}
                    </span>
                    <form action={deleteContribution}>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="goal_id" value={g.id} />
                      <SubmitButton
                        className="flex h-9 w-9 items-center justify-center rounded-full text-ink-soft active:bg-line"
                        pendingText="…"
                        confirmMessage="Remove this entry?"
                        confirmLabel="Remove"
                      >
                        <span aria-label="Remove">×</span>
                      </SubmitButton>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
