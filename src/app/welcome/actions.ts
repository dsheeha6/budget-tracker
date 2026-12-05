"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { today } from "@/lib/dates";
import { requireUser } from "@/lib/supabase/server";

export type SetupData = {
  payAmount: number | null;
  payFrequency: string;
  categories: { name: string; icon: string; color: string; budget: number }[];
  purchase: { amount: number; merchant: string; category: string } | null;
};

const FREQUENCIES = ["weekly", "biweekly", "semimonthly", "monthly"];
const money = (n: unknown) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n < 10_000_000;

/** Saves everything from the setup steps in one go, then opens Home (where the tour starts). */
export async function finishSetup(data: SetupData): Promise<{ error: string } | void> {
  const { supabase, userId } = await requireUser();

  if (data.payAmount !== null && !money(data.payAmount)) return { error: "Take-home pay must be a positive number." };
  if (!FREQUENCIES.includes(data.payFrequency)) return { error: "Pick how often you're paid." };
  const categories = data.categories.slice(0, 30).map((c) => ({
    name: String(c.name).trim().slice(0, 50),
    icon: String(c.icon).slice(0, 16) || "💸",
    color: /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : "#6366f1",
    monthly_budget: money(c.budget) ? Math.round(c.budget * 100) / 100 : 0,
  }));
  if (categories.some((c) => !c.name)) return { error: "Every category needs a name." };

  // Someone who already has categories (e.g. came back to this page) keeps theirs.
  const { count } = await supabase.from("categories").select("id", { count: "exact", head: true });
  let created: { id: string; name: string }[] = [];
  if (!count && categories.length) {
    const { data: rows, error } = await supabase
      .from("categories")
      .insert(categories.map((c, i) => ({ ...c, sort_order: i })))
      .select("id, name");
    if (error) return { error: error.message };
    created = rows ?? [];
  }

  const p = data.purchase;
  if (p && money(p.amount) && p.amount > 0) {
    const category = created.find((c) => c.name === p.category);
    if (category) {
      const { error } = await supabase.from("transactions").insert({
        amount: Math.round(p.amount * 100) / 100,
        category_id: category.id,
        merchant: String(p.merchant ?? "").trim().slice(0, 100) || null,
        date: today(),
      });
      if (error) return { error: error.message };
    }
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      ...(data.payAmount !== null && { pay_amount: data.payAmount, pay_frequency: data.payFrequency }),
      onboarded_at: new Date().toISOString(),
    })
    .eq("id", userId);
  if (error) return { error: error.message };

  revalidatePath("/", "layout");
  redirect("/");
}

/** "Skip setup": straight to Home, which offers starter categories instead. */
export async function skipSetup() {
  const { supabase, userId } = await requireUser();
  await supabase.from("profiles").update({ onboarded_at: new Date().toISOString() }).eq("id", userId);
  revalidatePath("/", "layout");
  redirect("/");
}
