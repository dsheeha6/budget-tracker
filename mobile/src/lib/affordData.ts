import { canAfford, type AffordAnswer, type BudgetMove } from './afford';
import { getMonthSummary, type MonthSummary } from './budget';
import { addMonths, currentMonth, daysLeft, monthStart, today } from './dates';
import { getGoals, type GoalProgress } from './goals';
import { getPurchaseOptions } from './purchase';
import { monthlyCost } from './recurring';
import { orThrow, supabase } from './supabase';
import type { BuyKind, Category, CategoryGroup } from './types';

/** Same number as in the database's use_afford_check. */
export const FREE_CHECKS = 3;

export type AffordData = {
  month: string;
  categories: Category[];
  groups: CategoryGroup[];
  now: MonthSummary;
  next: MonthSummary;
  plannedSavings: number;
  /** Free checks left this month. Null with Pro: no limit. */
  left: number | null;
};

// What a goal needs each month: its plan to hit the date, or its auto-save.
function perMonth(g: GoalProgress): number {
  if (g.archived || g.done) return 0;
  return g.perMonth ?? (g.autosave && !g.autosave.paused ? monthlyCost(g.autosave) : 0);
}

export async function getAffordData(): Promise<AffordData> {
  const month = currentMonth();
  const [options, now, next, goals, used] = await Promise.all([
    getPurchaseOptions(),
    getMonthSummary(supabase, month),
    getMonthSummary(supabase, addMonths(month, 1)),
    getGoals(supabase),
    supabase.from('afford_checks').select('id').eq('month', monthStart(month)),
  ]);
  return {
    month,
    categories: options.categories,
    groups: options.groups,
    now,
    next,
    plannedSavings: Math.round(goals.reduce((sum, g) => sum + perMonth(g), 0) * 100) / 100,
    left: options.isPro ? null : Math.max(0, FREE_CHECKS - orThrow(used).length),
  };
}

export function answerFor(data: AffordData, price: number, kind: BuyKind, categoryId: string): AffordAnswer {
  return canAfford({ ...data, price, kind, categoryId, daysLeft: daysLeft(data.month) });
}

/** Remembers a pick for next time. Nothing depends on it, so a failed save is let go. */
export async function saveKind(categoryId: string, kind: BuyKind): Promise<void> {
  await supabase.from('categories').update({ buy_kind: kind }).eq('id', categoryId);
}

/** Moves the money for this month only. The same id again does nothing, so a retry is safe. */
export async function moveBudget(id: string, move: BudgetMove): Promise<boolean> {
  const { error } = await supabase.rpc('move_budget', {
    move_id: id,
    to_category: move.to,
    parts: move.parts.map((part) => ({ id: part.id, amount: part.amount })),
    today: today(),
  });
  return !error;
}

/** Puts a move back. */
export async function undoMove(id: string): Promise<boolean> {
  const { error } = await supabase.rpc('undo_budget_move', { move_id: id });
  return !error;
}

export type CheckResult = { allowed: boolean; left: number | null };

/** Uses a free check. The same id again is free. Null when it couldn't reach the server. */
export async function spendCheck(id: string): Promise<CheckResult | null> {
  const { data, error } = await supabase.rpc('use_afford_check', { check_id: id, today: today() });
  return error ? null : (data as CheckResult);
}
