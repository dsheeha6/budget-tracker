import type { SupabaseClient } from "@supabase/supabase-js";
import { currentMonth } from "@/lib/dates";
import { postDueAutosaves } from "@/lib/autosave";
import { money } from "@/lib/money";
import { orThrow } from "@/lib/supabase";
import type { GoalAutosave, GoalContribution, GoalKind, SavingsGoal } from "@/lib/types";

/** What a goal is for. `verb` reads "Auto-save", "Auto-invest", "Auto-pay". */
export const GOAL_KINDS: { key: GoalKind; label: string; icon: string; verb: string; done: string; placeholder: string }[] = [
  { key: "saving", label: "Saving up", icon: "🎯", verb: "save", done: "Saved", placeholder: "New car" },
  { key: "investing", label: "Investing", icon: "📈", verb: "invest", done: "Invested", placeholder: "Roth IRA" },
  { key: "debt", label: "Paying off debt", icon: "💳", verb: "pay", done: "Paid off", placeholder: "Student loan" },
  { key: "fund", label: "A fund", icon: "🛟", verb: "save", done: "In the fund", placeholder: "Emergency fund" },
];
export function goalKind(kind: GoalKind | undefined) {
  return GOAL_KINDS.find((k) => k.key === kind) ?? GOAL_KINDS[0];
}

export type GoalProgress = SavingsGoal & {
  autosave: GoalAutosave | null;
  saved: number;
  remaining: number;
  /** 0–100, capped. */
  pct: number;
  done: boolean;
  savedThisMonth: number;
  /** Months left to the target date, counting this one. Null with no date. */
  monthsLeft: number | null;
  /** What it takes each month to hit the target date. Null with no date or when done. */
  perMonth: number | null;
  /** The target date has passed and the goal isn't reached. */
  overdue: boolean;
};

function monthsBetween(from: string, to: string): number {
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  return (ty - fy) * 12 + (tm - fm);
}

export function goalProgress(
  goal: SavingsGoal,
  contributions: GoalContribution[],
  autosave: GoalAutosave | null = null,
): GoalProgress {
  const thisMonth = currentMonth();
  const target = Number(goal.target_amount);
  let saved = 0;
  let savedThisMonth = 0;
  for (const c of contributions) {
    const amount = Number(c.amount);
    saved += amount;
    if (c.date.startsWith(thisMonth)) savedThisMonth += amount;
  }
  saved = Math.round(saved * 100) / 100;
  const remaining = Math.max(0, Math.round((target - saved) * 100) / 100);
  const done = remaining === 0;

  let monthsLeft: number | null = null;
  let perMonth: number | null = null;
  let overdue = false;
  if (goal.target_date) {
    const diff = monthsBetween(thisMonth, goal.target_date.slice(0, 7));
    overdue = diff < 0 && !done;
    monthsLeft = Math.max(1, diff + 1);
    // Count what's already been put in this month toward this month's share.
    if (!done) perMonth = Math.round(((remaining + Math.max(0, savedThisMonth)) / monthsLeft) * 100) / 100;
  }

  return {
    ...goal,
    autosave,
    target_amount: target,
    saved,
    remaining,
    pct: target > 0 ? Math.min(100, Math.max(0, (saved / target) * 100)) : 0,
    done,
    savedThisMonth: Math.round(savedThisMonth * 100) / 100,
    monthsLeft,
    perMonth,
    overdue,
  };
}

/** Every goal with its progress, active ones first. */
export async function getGoals(supabase: SupabaseClient): Promise<GoalProgress[]> {
  await postDueAutosaves(supabase);
  const [goalRes, contribRes, autoRes] = await Promise.all([
    supabase.from("savings_goals").select("*").order("sort_order").order("created_at"),
    supabase.from("goal_contributions").select("*"),
    supabase.from("goal_autosaves").select("*"),
  ]);
  const contributions = orThrow(contribRes) as GoalContribution[];
  const autosaves = orThrow(autoRes) as GoalAutosave[];
  return (orThrow(goalRes) as SavingsGoal[])
    .map((g) =>
      goalProgress(
        g,
        contributions.filter((c) => c.goal_id === g.id),
        autosaves.find((a) => a.goal_id === g.id) ?? null,
      ),
    )
    .sort((a, b) => Number(a.archived) - Number(b.archived));
}

/** "Dec 2026" */
export function targetLabel(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
}

/** The four Penny colors a goal can be, stored as the hex in savings_goals.color. `fill` and `tint` name palette colors. */
export const GOAL_COLORS = [
  { hex: "#ddaa3b", name: "Mustard", fill: "yellow", tint: "yellowTint" },
  { hex: "#4d6f9c", name: "Denim", fill: "blue", tint: "blueTint" },
  { hex: "#c2553f", name: "Brick", fill: "red", tint: "redTint" },
  { hex: "#004225", name: "Racing green", fill: "green", tint: "greenTint" },
] as const;
export const DEFAULT_GOAL_COLOR = GOAL_COLORS[0].hex;

// Goals made before the redesign used bright Tailwind colors; fold each into
// the nearest Penny color so old goals still match the notebook.
const LEGACY: Record<string, string> = {
  "#10b981": "#004225", // emerald → racing green
  "#3b82f6": "#4d6f9c", // blue
  "#6366f1": "#4d6f9c", // indigo
  "#a855f7": "#4d6f9c", // purple
  "#64748b": "#4d6f9c", // slate
  "#ec4899": "#c2553f", // pink
  "#ef4444": "#c2553f", // red
  "#f97316": "#c2553f", // orange
  "#eab308": "#ddaa3b", // yellow
};

/** The Penny fill and tint for a goal's stored color. */
export function goalColor(hex: string | null | undefined) {
  const key = (hex ?? "").toLowerCase();
  const mapped = LEGACY[key] ?? key;
  return GOAL_COLORS.find((c) => c.hex === mapped) ?? GOAL_COLORS[0];
}

/** What a goal takes per month, or what's left. */
export function goalPlan(g: GoalProgress): string {
  if (g.done) return `${money(g.saved)} saved · all done`;
  if (g.overdue) return `${money(g.remaining)} to go · was due ${targetLabel(g.target_date!)}`;
  if (g.perMonth !== null && g.target_date) {
    const short = g.perMonth - Math.max(0, g.savedThisMonth);
    return short > 0 && g.savedThisMonth > 0
      ? `${money(short)} more this month · by ${targetLabel(g.target_date)}`
      : `${money(g.perMonth)}/mo to hit it by ${targetLabel(g.target_date)}`;
  }
  return `${money(g.remaining)} to go`;
}
