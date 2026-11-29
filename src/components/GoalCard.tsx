import Link from "next/link";
import { goalColor, targetLabel, type GoalProgress } from "@/lib/goals";
import { money, moneyShort } from "@/lib/money";

// One goal as a "sticker": a tinted inked card, tipped a little off-straight,
// with the saved amount, an inked bar in the goal's color, the monthly plan and
// a handwritten note. `compact` is the plain version that sits inside Home's
// Goals card. `tilt` picks which way the sticker leans (alternate it in lists).
export default function GoalCard({
  goal: g,
  compact = false,
  tilt = 0,
}: {
  goal: GoalProgress;
  compact?: boolean;
  tilt?: number;
}) {
  const color = goalColor(g.color);

  if (compact) {
    return (
      <Link href={`/goals/${g.id}`} className="block space-y-2 active:opacity-80">
        <div className="flex items-center justify-between gap-3">
          <span className="truncate font-hand font-bold">
            {g.icon} {g.name}
          </span>
          <span className="shrink-0 text-right text-sm">
            <span className="font-semibold">{money(g.saved)}</span>
            <span className="text-ink-soft"> / {moneyShort(g.target_amount)}</span>
          </span>
        </div>
        <GoalBar goal={g} />
        <div className="text-sm">
          <GoalPlan goal={g} />
        </div>
      </Link>
    );
  }

  const rotate = tilt % 2 === 0 ? "-0.6deg" : "0.7deg";
  return (
    <Link
      href={`/goals/${g.id}`}
      className="ink block space-y-3 p-5 transition-transform active:scale-[0.98]"
      style={
        {
          "--ink-fill": color.tint,
          "--ink-radius": "18px",
          transform: `rotate(${rotate})`,
        } as React.CSSProperties
      }
    >
      <h2 className="truncate font-hand text-xl font-bold">
        {g.icon} {g.name}
      </h2>
      <div className="flex items-baseline gap-2">
        <span className="text-4xl font-bold tracking-tight">{money(g.saved)}</span>
        <span className="text-ink-soft">of {moneyShort(g.target_amount)}</span>
      </div>
      <GoalBar goal={g} size="lg" />
      <div className="space-y-1">
        <div className="text-sm font-medium">
          <GoalPlan goal={g} />
        </div>
        <GoalNote goal={g} />
      </div>
    </Link>
  );
}

/** Inked track filled in the goal's Penny color, like the budget bars. */
export function GoalBar({ goal: g, size = "md" }: { goal: GoalProgress; size?: "md" | "lg" }) {
  const color = goalColor(g.color);
  return (
    <div
      className={`w-full overflow-hidden rounded-full border-[2.5px] border-ink bg-card p-[2px] ${size === "lg" ? "h-7" : "h-5"}`}
      style={{ filter: "url(#ink-wobble)" }}
      role="progressbar"
      aria-valuenow={Math.floor(g.pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      {g.pct > 0 && (
        <div
          className={`h-full rounded-full ${g.pct < 100 ? "border-r-2 border-ink/60" : ""}`}
          style={{ width: `max(${g.pct}%, 0.75rem)`, backgroundColor: color.fill }}
        />
      )}
    </div>
  );
}

/** The plain-text plan: what it takes per month, or what's left. */
export function GoalPlan({ goal: g }: { goal: GoalProgress }) {
  if (g.done) return <span>{money(g.saved)} saved · all done</span>;
  if (g.overdue)
    return (
      <span className="text-brand-red">
        {money(g.remaining)} to go · was due {targetLabel(g.target_date!)}
      </span>
    );
  if (g.perMonth !== null && g.target_date) {
    const short = g.perMonth - Math.max(0, g.savedThisMonth);
    if (short > 0 && g.savedThisMonth > 0)
      return (
        <span>
          {money(short)} more this month · by {targetLabel(g.target_date)}
        </span>
      );
    return (
      <span>
        {money(g.perMonth)}/mo to hit it by {targetLabel(g.target_date)}
      </span>
    );
  }
  return <span>{money(g.remaining)} to go</span>;
}

/** Penny's margin note under a goal, in the Caveat hand. */
export function GoalNote({ goal: g }: { goal: GoalProgress }) {
  let text: string | null = null;
  let tone = "text-ink-soft";
  if (g.done) {
    text = "goal reached! 🎉";
    tone = "text-brand-green";
  } else if (g.overdue) {
    text = "past the date. no stress, keep going";
    tone = "text-brand-red";
  } else if (g.perMonth !== null) {
    if (g.savedThisMonth >= g.perMonth) {
      text = "on track this month ✓";
      tone = "text-brand-blue";
    } else if (g.savedThisMonth > 0) {
      text = "almost there for this month";
    } else {
      text = "nothing in yet this month";
    }
  } else if (g.savedThisMonth > 0) {
    text = `+${money(g.savedThisMonth)} this month, nice`;
    tone = "text-brand-blue";
  }
  if (!text) return null;
  return <p className={`font-note text-2xl leading-none ${tone}`}>{text}</p>;
}
