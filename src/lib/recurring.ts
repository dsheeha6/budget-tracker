import type { SupabaseClient } from "@supabase/supabase-js";
import { daysInMonth, monthStart, nextMonthStart, today } from "./dates";
import type { RecurringTransaction, RepeatUnit } from "./types";

// Repeating purchases. Each date in a series is the start date plus n steps,
// so a bill on the 31st lands on the last day of shorter months and comes back
// to the 31st afterwards.

/** Choices in the "Repeats" menu. "custom" shows the every-N fields. */
export const REPEAT_PRESETS = [
  { key: "weekly", label: "Every week", every: 1, unit: "week" },
  { key: "biweekly", label: "Every 2 weeks", every: 2, unit: "week" },
  { key: "monthly", label: "Every month", every: 1, unit: "month" },
  { key: "quarterly", label: "Every 3 months", every: 3, unit: "month" },
  { key: "yearly", label: "Every year", every: 1, unit: "year" },
] as const;

export function presetFor(every: number, unit: RepeatUnit): string {
  return REPEAT_PRESETS.find((p) => p.every === every && p.unit === unit)?.key ?? "custom";
}

/** Reads the RepeatFields inputs. null = doesn't repeat. */
export function parseRepeat(
  formData: FormData,
): { every: number; unit: RepeatUnit; end_date: string | null } | null | { error: string } {
  const key = String(formData.get("repeat") ?? "none");
  if (key === "none") return null;
  const endRaw = String(formData.get("end_date") ?? "");
  const end_date = /^\d{4}-\d{2}-\d{2}$/.test(endRaw) ? endRaw : null;
  const preset = REPEAT_PRESETS.find((p) => p.key === key);
  if (preset) return { every: preset.every, unit: preset.unit, end_date };
  const every = Number(formData.get("every"));
  const unit = String(formData.get("unit")) as RepeatUnit;
  if (!Number.isInteger(every) || every < 1 || every > 60) return { error: "Repeat every 1 to 60." };
  if (!["week", "month", "year"].includes(unit)) return { error: "Pick weeks, months or years." };
  return { every, unit, end_date };
}

/** "Every month", "Every 2 weeks", "Every 6 months"... */
export function repeatLabel(every: number, unit: RepeatUnit): string {
  if (every === 1) return `Every ${unit}`;
  return `Every ${every} ${unit}s`;
}

/** The nth date in a series (n = 0 is the start date). */
export function occurrence(start: string, every: number, unit: RepeatUnit, n: number): string {
  const [y, m, d] = start.split("-").map(Number);
  if (unit === "week") {
    const date = new Date(Date.UTC(y, m - 1, d + 7 * every * n));
    return date.toISOString().slice(0, 10);
  }
  const months = (unit === "year" ? 12 : 1) * every * n;
  const first = new Date(Date.UTC(y, m - 1 + months, 1)).toISOString().slice(0, 7);
  const day = Math.min(d, daysInMonth(first));
  return `${first}-${String(day).padStart(2, "0")}`;
}

/** About how much a series costs per month, for the "fixed costs" total. */
export function monthlyCost(r: Pick<RecurringTransaction, "amount" | "every" | "unit">): number {
  const perYear = r.unit === "week" ? 52 / r.every : r.unit === "month" ? 12 / r.every : 1 / r.every;
  return Math.round(((Number(r.amount) * perYear) / 12) * 100) / 100;
}

/**
 * The hidden category bill payments are filed under (made on first use).
 * It never shows in category lists; its budget is whatever bills are due.
 */
export async function billsCategoryId(supabase: SupabaseClient): Promise<string | null> {
  const { data } = await supabase.from("categories").select("id").eq("kind", "bills").maybeSingle();
  if (data) return data.id;
  const { data: made } = await supabase
    .from("categories")
    .insert({ name: "Bills", icon: "🔁", color: "#004225", kind: "bills", sort_order: 999 })
    .select("id")
    .single();
  return made?.id ?? null;
}

/** Bill dates in a month that haven't posted yet, soonest first. */
export function unpostedInMonth(rules: RecurringTransaction[], month: string) {
  return rules
    .filter((r) => !r.paused)
    .flatMap((r) => datesInMonth(r, month, "").map((date) => ({ r, date })))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Dates still to come in a month (after today), for "coming up" lists. */
export function datesInMonth(r: RecurringTransaction, month: string, after: string): string[] {
  const out: string[] = [];
  const end = nextMonthStart(month);
  let n = r.posted;
  for (let i = 0; i < 60; i++, n++) {
    const date = occurrence(r.start_date, r.every, r.unit, n);
    if (date >= end || (r.end_date && date > r.end_date)) break;
    if (date >= monthStart(month) && date > after) out.push(date);
  }
  return out;
}

/**
 * Posts every repeating purchase whose date has arrived as a normal
 * transaction. Runs when a screen that shows spending loads, so there's no
 * background job: opening the app catches everything up. Safe to run twice at
 * once; the database refuses a second copy of the same date.
 */
export async function postDueRecurring(supabase: SupabaseClient): Promise<void> {
  const now = today();
  const { data } = await supabase
    .from("recurring_transactions")
    .select("*")
    .eq("paused", false)
    .lte("next_date", now);
  for (const r of (data ?? []) as RecurringTransaction[]) {
    const rows = [];
    let n = r.posted;
    let date = r.next_date;
    // Cap the catch-up so a typo'd start date can't post hundreds of rows.
    while (date <= now && (!r.end_date || date <= r.end_date) && rows.length < 120) {
      rows.push({
        category_id: r.category_id,
        amount: r.amount,
        merchant: r.merchant,
        note: r.note,
        date,
        recurring_id: r.id,
      });
      n++;
      date = occurrence(r.start_date, r.every, r.unit, n);
    }
    if (rows.length > 0) {
      const { error } = await supabase
        .from("transactions")
        .upsert(rows, { onConflict: "recurring_id,date", ignoreDuplicates: true });
      if (error) continue;
    }
    await supabase
      .from("recurring_transactions")
      .update({ posted: n, next_date: date })
      .eq("id", r.id)
      .eq("posted", r.posted); // another tab already moved it on → leave it
  }
}
