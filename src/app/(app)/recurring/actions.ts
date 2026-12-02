"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { today } from "@/lib/dates";
import { parseMoney } from "@/lib/money";
import { billsCategoryId, occurrence, parseRepeat, postDueRecurring } from "@/lib/recurring";
import { requireUser } from "@/lib/supabase/server";
import type { RecurringTransaction } from "@/lib/types";

export type FormState = { error?: string } | null;

/** Adds a bill, or edits one when the form has an id. Edits apply to dates not posted yet. */
export async function saveRecurring(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("merchant") ?? "").trim();
  const icon = String(formData.get("icon") ?? "").trim() || "🔁";
  const amount = parseMoney(formData.get("amount"));
  const nextDate = String(formData.get("next_date") ?? "");
  const note = String(formData.get("note") ?? "").trim() || null;
  const groupId = String(formData.get("group_id") ?? "") || null;
  const repeat = parseRepeat(formData);

  if (!name) return { error: "Give the bill a name." };
  if (name.length > 50) return { error: "Name is too long (50 characters max)." };
  if (icon.length > 16) return { error: "Use a single emoji for the icon." };
  if (Number.isNaN(amount) || amount <= 0) return { error: "Enter an amount." };
  if (amount >= 10_000_000) return { error: "That amount is too large." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) return { error: "Pick the next date." };
  if (!repeat) return { error: "Pick how often it repeats." };
  if ("error" in repeat) return repeat;
  if (repeat.end_date && repeat.end_date < nextDate) return { error: "The end date is before the next date." };

  const fields = {
    merchant: name,
    icon,
    amount,
    note,
    group_id: groupId,
    every: repeat.every,
    unit: repeat.unit,
    end_date: repeat.end_date,
  };

  if (id) {
    const { data: current } = await supabase.from("recurring_transactions").select("*").eq("id", id).maybeSingle();
    if (!current) return { error: "Couldn't find that bill." };
    const r = current as RecurringTransaction;
    // A new schedule counts from the new next date; otherwise keep the
    // original start so month-end dates stay put.
    const scheduleChanged = nextDate !== r.next_date || repeat.every !== r.every || repeat.unit !== r.unit;
    const schedule = scheduleChanged ? { start_date: nextDate, posted: 0, next_date: nextDate } : {};
    const { error } = await supabase
      .from("recurring_transactions")
      .update({ ...fields, ...schedule })
      .eq("id", id);
    if (error) return { error: error.message };
  } else {
    const categoryId = await billsCategoryId(supabase);
    if (!categoryId) return { error: "Couldn't set up bills. Try again." };
    const { error } = await supabase
      .from("recurring_transactions")
      .insert({ ...fields, category_id: categoryId, start_date: nextDate, next_date: nextDate });
    if (error) return { error: error.message };
  }

  await postDueRecurring(supabase);
  revalidatePath("/", "layout");
  redirect("/categories");
}

/** Pause skips dates while paused; resuming picks up from today. */
export async function setRecurringPaused(formData: FormData) {
  const { supabase } = await requireUser();
  const id = String(formData.get("id"));
  const paused = formData.get("paused") === "true";
  const { data } = await supabase.from("recurring_transactions").select("*").eq("id", id).maybeSingle();
  if (!data) redirect("/categories");
  const r = data as RecurringTransaction;

  const update: Partial<RecurringTransaction> = { paused };
  if (!paused) {
    const now = today();
    let n = r.posted;
    let date = r.next_date;
    while (date < now && n - r.posted < 10_000) {
      n++;
      date = occurrence(r.start_date, r.every, r.unit, n);
    }
    update.posted = n;
    update.next_date = date;
  }
  await supabase.from("recurring_transactions").update(update).eq("id", id);
  await postDueRecurring(supabase);
  revalidatePath("/", "layout");
  redirect(`/recurring/${id}`);
}

/** Deletes a bill. Payments already added stay in your spending. */
export async function deleteRecurring(formData: FormData) {
  const { supabase } = await requireUser();
  await supabase.from("recurring_transactions").delete().eq("id", String(formData.get("id")));
  revalidatePath("/", "layout");
  redirect("/categories");
}

/**
 * Moves a budget category (Spotify, Rent...) over to Bills: makes a bill with
 * its name, icon and budget, then removes the category so it isn't counted
 * twice. A category with past purchases is archived instead, keeping history.
 */
export async function moveBudgetToBills(formData: FormData) {
  const { supabase } = await requireUser();
  const categoryId = String(formData.get("category_id") ?? "");
  const amount = parseMoney(formData.get("amount"));
  const date = String(formData.get("next_date") ?? "");
  const repeat = parseRepeat(formData) ?? { every: 1, unit: "month" as const, end_date: null };
  const back = `/categories/${categoryId}`;

  if (Number.isNaN(amount) || amount <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date) || "error" in repeat) {
    redirect(back);
  }
  const { data: category } = await supabase
    .from("categories")
    .select("id, name, icon, kind, group_id")
    .eq("id", categoryId)
    .maybeSingle();
  const billsId = await billsCategoryId(supabase);
  if (!category || category.kind !== "budget" || !billsId) redirect(back);

  const { error } = await supabase.from("recurring_transactions").insert({
    category_id: billsId,
    merchant: category.name,
    icon: category.icon,
    group_id: category.group_id,
    amount,
    every: repeat.every,
    unit: repeat.unit,
    end_date: repeat.end_date,
    start_date: date,
    next_date: date,
  });
  if (error) redirect(back);

  const { error: delError } = await supabase.from("categories").delete().eq("id", categoryId);
  if (delError?.code === "23503") {
    await supabase.from("categories").update({ archived: true }).eq("id", categoryId);
    await supabase.from("categories").update({ parent_id: null }).eq("parent_id", categoryId);
  }

  await postDueRecurring(supabase);
  revalidatePath("/", "layout");
  redirect("/categories");
}
