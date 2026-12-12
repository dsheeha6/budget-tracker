import { postDueAutosaves } from './autosave';
import { today } from './dates';
import { goalProgress, type GoalProgress } from './goals';
import type { Schedule } from './plan';
import { occurrence } from './recurring';
import { orThrow, supabase } from './supabase';
import type { GoalAutosave, GoalContribution, SavingsGoal } from './types';

// One goal, and everything you can change about it. Each save returns a
// message to show if it didn't work, or null.

const SAVE_FAILED = 'Penny couldn’t save that. Check your connection and try again.';
const DELETE_FAILED = 'Penny couldn’t delete that. Check your connection and try again.';

/** A goal (null if it's gone) with its history, newest first. */
export async function getGoal(id: string): Promise<{ goal: GoalProgress | null; history: GoalContribution[] }> {
  await postDueAutosaves(supabase);
  const [goalRes, historyRes, autosaveRes] = await Promise.all([
    supabase.from('savings_goals').select('*').eq('id', id).maybeSingle(),
    supabase
      .from('goal_contributions')
      .select('*')
      .eq('goal_id', id)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase.from('goal_autosaves').select('*').eq('goal_id', id).maybeSingle(),
  ]);
  if (goalRes.error) throw new Error(goalRes.error.message);
  if (autosaveRes.error) throw new Error(autosaveRes.error.message);
  const history = orThrow<GoalContribution[]>(historyRes);
  const goal = goalRes.data as SavingsGoal | null;
  return { goal: goal && goalProgress(goal, history, autosaveRes.data as GoalAutosave | null), history };
}

export type GoalFields = Pick<SavingsGoal, 'name' | 'icon' | 'color' | 'kind' | 'target_amount' | 'target_date'>;

/**
 * Adds a goal, with what's already saved as its first entry. The form picks
 * both ids, so trying again after a dropped connection can't add either twice.
 */
export async function addGoal(
  id: string,
  fields: GoalFields,
  starting: { id: string; amount: number },
): Promise<string | null> {
  const { count, error: countError } = await supabase.from('savings_goals').select('id', { count: 'exact', head: true });
  if (countError) return SAVE_FAILED;
  const { error } = await supabase.from('savings_goals').upsert({ id, ...fields, sort_order: count ?? 0 });
  if (error) return SAVE_FAILED;
  if (starting.amount === 0) return null;
  const note = fields.kind === 'debt' ? 'Already paid off' : 'Already saved';
  return addContribution(starting.id, id, { amount: starting.amount, date: today(), note });
}

export async function updateGoal(id: string, fields: Partial<GoalFields> | { archived: boolean }): Promise<string | null> {
  const { data, error } = await supabase.from('savings_goals').update(fields).eq('id', id).select('id');
  if (error) return SAVE_FAILED;
  return data.length === 0 ? 'This goal was already deleted.' : null;
}

/** Deletes a goal with its history and auto-save. */
export async function deleteGoal(id: string): Promise<string | null> {
  const { error } = await supabase.from('savings_goals').delete().eq('id', id);
  return error ? DELETE_FAILED : null;
}

/** Puts money in, or takes it out when the amount is negative. */
export async function addContribution(
  id: string,
  goalId: string,
  fields: Pick<GoalContribution, 'amount' | 'date' | 'note'>,
): Promise<string | null> {
  const { error } = await supabase.from('goal_contributions').upsert({ id, goal_id: goalId, ...fields });
  return error ? SAVE_FAILED : null;
}

export async function deleteContribution(id: string): Promise<string | null> {
  const { error } = await supabase.from('goal_contributions').delete().eq('id', id);
  return error ? DELETE_FAILED : null;
}

/** Starts auto-save. Dates that already passed are added right away. */
export async function startAutosave(
  id: string,
  goalId: string,
  { amount, next_date, every, unit }: Omit<Schedule, 'end_date'> & { amount: number },
): Promise<string | null> {
  const { error } = await supabase
    .from('goal_autosaves')
    .insert({ id, goal_id: goalId, amount, every, unit, start_date: next_date, next_date });
  // A goal has one auto-save. If it's there already, an earlier try saved but
  // the reply got lost, or it was set up on another device: show that one.
  if (error && error.code !== '23505') return SAVE_FAILED;
  await postDueAutosaves(supabase);
  return null;
}

/** Pause skips dates while paused; resuming picks up from today. */
export async function setAutosavePaused(a: GoalAutosave, paused: boolean): Promise<string | null> {
  const update: Partial<GoalAutosave> = { paused };
  if (!paused) {
    let n = a.posted;
    let date = a.next_date;
    while (date < today() && n - a.posted < 10_000) {
      n++;
      date = occurrence(a.start_date, a.every, a.unit, n);
    }
    update.posted = n;
    update.next_date = date;
  }
  const { error } = await supabase.from('goal_autosaves').update(update).eq('id', a.id);
  return error ? SAVE_FAILED : null;
}

/** Stops auto-save. What it already put in stays. */
export async function stopAutosave(id: string): Promise<string | null> {
  const { error } = await supabase.from('goal_autosaves').delete().eq('id', id);
  return error ? SAVE_FAILED : null;
}
