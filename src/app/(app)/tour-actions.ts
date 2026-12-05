"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { TipId } from "@/lib/onboarding";
import { requireUser } from "@/lib/supabase/server";

const TIPS: TipId[] = ["budgets", "goals", "settings"];

/** Finished or skipped Penny's Home tour. */
export async function finishTour() {
  const { supabase, userId } = await requireUser();
  await supabase.from("profiles").update({ tour_done_at: new Date().toISOString() }).eq("id", userId);
}

/** Closed a one-time tip; it won't show again. */
export async function dismissTip(id: TipId) {
  if (!TIPS.includes(id)) return;
  const { supabase, userId } = await requireUser();
  const { data } = await supabase.from("profiles").select("tips_seen").single();
  const seen = new Set<string>(data?.tips_seen ?? []);
  seen.add(id);
  await supabase.from("profiles").update({ tips_seen: [...seen] }).eq("id", userId);
}

/** Settings → "Replay the tour": the Home tour and every tip show again. */
export async function replayTour() {
  const { supabase, userId } = await requireUser();
  await supabase.from("profiles").update({ tour_done_at: null, tips_seen: [] }).eq("id", userId);
  revalidatePath("/", "layout");
  redirect("/");
}
