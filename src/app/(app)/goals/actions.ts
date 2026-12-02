"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { today } from "@/lib/dates";
import { parseMoney } from "@/lib/money";
import { postDueAutosaves } from "@/lib/autosave";
import { occurrence, parseRepeat } from "@/lib/recurring";
import type { GoalAutosave } from "@/lib/types";
import { requireUser } from "@/lib/supabase/server";

export type FormState = { error?: string } | null;

/** Creates a goal, or updates one when the form includes an id. */
export async function saveGoal(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireUser();

  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const icon = String(formData.get("icon") ?? "").trim() || "🎯";
  const color = String(formData.get("color") ?? "#ddaa3b");
  const kindInput = String(formData.get("kind") ?? "saving");
  const kind = ["saving", "investing", "debt", "fund"].includes(kindInput) ? kindInput : "saving";
  const target = parseMoney(formData.get("target_amount"));
  const targetDate = String(formData.get("target_date") ?? "").trim() || null;
  const startInput = String(formData.get("starting_amount") ?? "").trim();
  const starting = startInput === "" ? 0 : parseMoney(startInput);

  if (!name) return { error: "Give the goal a name." };
  if (name.length > 50) return { error: "Name is too long (50 characters max)." };
  if (icon.length > 16) return { error: "Use a single emoji for the icon." };
  if (!/^#[0-9a-f]{6}$/i.test(color)) return { error: "Pick a color." };
  if (Number.isNaN(target) || target <= 0) return { error: "Enter the goal amount." };
  if (targetDate && !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) return { error: "That date doesn't look right." };
  if (Number.isNaN(starting) || starting < 0) return { error: "Already saved must be a positive number." };

  const fields = { name, icon, color, kind, target_amount: target, target_date: targetDate };

  if (id) {
    const { error } = await supabase.from("savings_goals").update(fields).eq("id", id);
    if (error) return { error: error.message };
    revalidatePath("/", "layout");
    redirect(`/goals/${id}`);
  }

  const { count } = await supabase.from("savings_goals").select("id", { count: "exact", head: true });
  const { data, error } = await supabase
    .from("savings_goals")
    .insert({ ...fields, sort_order: count ?? 0 })
    .select("id")
    .single();
  if (error) return { error: error.message };

  if (starting > 0) {
    const { error: cErr } = await supabase
      .from("goal_contributions")
      .insert({ goal_id: data.id, amount: starting, date: today(), note: "Already saved" });
    if (cErr) return { error: cErr.message };
  }

  revalidatePath("/", "layout");
  redirect(`/goals/${data.id}`);
}

export async function deleteGoal(formData: FormData) {
  const { supabase } = await requireUser();
  await supabase.from("savings_goals").delete().eq("id", String(formData.get("id")));
  revalidatePath("/", "layout");
  redirect("/goals");
}

export async function setGoalArchived(formData: FormData) {
  const { supabase } = await requireUser();
  const id = String(formData.get("id"));
  await supabase
    .from("savings_goals")
    .update({ archived: formData.get("archived") === "true" })
    .eq("id", id);
  revalidatePath("/", "layout");
  redirect(`/goals/${id}`);
}

/** Puts money in (or takes it out, when kind = "out") of a goal. */
export async function addContribution(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const goalId = String(formData.get("goal_id") ?? "");
  const amount = parseMoney(formData.get("amount"));
  const out = formData.get("kind") === "out";
  const date = String(formData.get("date") ?? "").trim() || today();
  const note = String(formData.get("note") ?? "").trim() || null;

  if (!goalId) return { error: "Goal not found." };
  if (Number.isNaN(amount) || amount <= 0) return { error: "Enter an amount." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "That date doesn't look right." };

  const { error } = await supabase
    .from("goal_contributions")
    .insert({ goal_id: goalId, amount: out ? -amount : amount, date, note });
  if (error) return { error: error.message };

  revalidatePath("/", "layout");
  return {};
}

export async function deleteContribution(formData: FormData) {
  const { supabase } = await requireUser();
  const goalId = String(formData.get("goal_id"));
  await supabase.from("goal_contributions").delete().eq("id", String(formData.get("id")));
  revalidatePath("/", "layout");
  redirect(`/goals/${goalId}`);
}

/** Starts auto-save on a goal (one per goal; saving again replaces it). */
export async function saveAutosave(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const goalId = String(formData.get("goal_id") ?? "");
  const amount = parseMoney(formData.get("amount"));
  const date = String(formData.get("next_date") ?? "");
  const repeat = parseRepeat(formData);

  if (!goalId) return { error: "Goal not found." };
  if (Number.isNaN(amount) || amount <= 0) return { error: "Enter an amount." };
  if (amount >= 10_000_000) return { error: "That amount is too large." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Pick the first date." };
  if (!repeat) return { error: "Pick how often." };
  if ("error" in repeat) return repeat;

  await supabase.from("goal_autosaves").delete().eq("goal_id", goalId);
  const { error } = await supabase.from("goal_autosaves").insert({
    goal_id: goalId,
    amount,
    every: repeat.every,
    unit: repeat.unit,
    start_date: date,
    next_date: date,
  });
  if (error) return { error: error.message };

  await postDueAutosaves(supabase);
  revalidatePath("/", "layout");
  return {};
}

/** Pause skips dates while paused; resuming picks up from today. */
export async function setAutosavePaused(formData: FormData) {
  const { supabase } = await requireUser();
  const id = String(formData.get("id"));
  const goalId = String(formData.get("goal_id"));
  const paused = formData.get("paused") === "true";
  const { data } = await supabase.from("goal_autosaves").select("*").eq("id", id).maybeSingle();
  if (data) {
    const a = data as GoalAutosave;
    const update: Partial<GoalAutosave> = { paused };
    if (!paused) {
      const now = today();
      let n = a.posted;
      let next = a.next_date;
      while (next < now && n - a.posted < 10_000) {
        n++;
        next = occurrence(a.start_date, a.every, a.unit, n);
      }
      update.posted = n;
      update.next_date = next;
    }
    await supabase.from("goal_autosaves").update(update).eq("id", id);
  }
  revalidatePath("/", "layout");
  redirect(`/goals/${goalId}`);
}

/** Stops auto-save. What it already put in stays in the goal. */
export async function deleteAutosave(formData: FormData) {
  const { supabase } = await requireUser();
  const goalId = String(formData.get("goal_id"));
  await supabase.from("goal_autosaves").delete().eq("id", String(formData.get("id")));
  revalidatePath("/", "layout");
  redirect(`/goals/${goalId}`);
}
