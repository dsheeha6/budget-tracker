import type { SupabaseClient } from "@supabase/supabase-js";
import { today } from "./dates";
import { occurrence } from "./recurring";
import type { GoalAutosave, RepeatUnit } from "./types";

// Auto-save: a set amount put toward a goal on a schedule (same date math as
// bills). Each date is added as a contribution when it arrives.

/** How many times a year a schedule runs. */
export function perYear(every: number, unit: RepeatUnit): number {
  return unit === "week" ? 52 / every : unit === "month" ? 12 / every : 1 / every;
}

/** Turns Penny's monthly amount into one for another schedule (e.g. every 2 weeks). */
export function perPeriod(perMonth: number, every: number, unit: RepeatUnit): number {
  return Math.ceil(((perMonth * 12) / perYear(every, unit)) * 100) / 100;
}

/** Adds every auto-save whose date has arrived. Safe to run twice at once. */
export async function postDueAutosaves(supabase: SupabaseClient): Promise<void> {
  const now = today();
  const { data } = await supabase.from("goal_autosaves").select("*").eq("paused", false).lte("next_date", now);
  for (const a of (data ?? []) as GoalAutosave[]) {
    const rows = [];
    let n = a.posted;
    let date = a.next_date;
    while (date <= now && rows.length < 120) {
      rows.push({ goal_id: a.goal_id, amount: a.amount, date, note: "Auto-save", autosave_id: a.id });
      n++;
      date = occurrence(a.start_date, a.every, a.unit, n);
    }
    if (rows.length > 0) {
      const { error } = await supabase
        .from("goal_contributions")
        .upsert(rows, { onConflict: "autosave_id,date", ignoreDuplicates: true });
      if (error) continue;
    }
    await supabase.from("goal_autosaves").update({ posted: n, next_date: date }).eq("id", a.id).eq("posted", a.posted);
  }
}
