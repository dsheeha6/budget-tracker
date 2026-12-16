import type { SupabaseClient } from "@supabase/supabase-js";
import { currentMonth, monthStart, nextMonthStart } from "./dates";
import { monthlyIncome, type MonthlyIncome } from "./income";
import { unpostedInMonth } from "./recurring";
import { orThrow } from "./supabase";
import type { Category, CategoryGroup, Profile, RecurringTransaction } from "./types";

export type Status = "none" | "green" | "yellow" | "red";

/** Green under 75%, yellow 75–100%, red only past 100%. "none" = no budget set. */
export function budgetStatus(spent: number, budget: number): Status {
  if (budget <= 0) return "none";
  const pct = spent / budget;
  if (pct > 1) return "red";
  if (pct >= 0.75) return "yellow";
  return "green";
}

export type CategorySummary = Category & {
  budget: number; // budget for this month (snapshot or default)
  spent: number;
  remaining: number;
  status: Status;
};

/** A finished month in one line: "9 in budget · 6 untouched · 2 over". Categories without a budget don't count. */
export function pastTally(categories: CategorySummary[]): string {
  const budgeted = categories.filter((c) => c.budget > 0);
  const over = budgeted.filter((c) => c.status === "red").length;
  const untouched = budgeted.filter((c) => c.spent === 0).length;
  const inBudget = budgeted.length - over - untouched;
  return [
    inBudget > 0 && `${inBudget} in budget`,
    untouched > 0 && `${untouched} untouched`,
    over > 0 && `${over} over`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** A main category with its sub categories added in. `own` is just the category itself. */
export type CategoryTotal = CategorySummary & {
  own: CategorySummary;
  subs: CategorySummary[];
};

export type GroupSummary = CategoryGroup & {
  categories: CategoryTotal[];
  budget: number;
  spent: number;
  remaining: number;
  status: Status;
};

/** What the dashboard lists, in order: loose categories and folders mixed by sort order. */
export type Section = { kind: "category"; category: CategoryTotal } | { kind: "group"; group: GroupSummary };

/** Bills for one month: paid so far, and what's still due. Budget = paid + still due. */
export type BillsSummary = {
  spent: number;
  budget: number;
  due: { r: RecurringTransaction; date: string }[];
  count: number; // active bills
};

export type MonthSummary = {
  bills: BillsSummary;
  categories: CategorySummary[];
  sections: Section[];
  totalSpent: number;
  totalBudget: number;
  totalRemaining: number;
  totalStatus: Status;
  hasCategories: boolean;
  isPro: boolean;
  income: MonthlyIncome | null;
};

/** Loads everything the dashboard needs for one month. */
export async function getMonthSummary(supabase: SupabaseClient, month: string): Promise<MonthSummary> {
  const start = monthStart(month);
  const end = nextMonthStart(month);

  const [categoriesRes, groupsRes, budgetsRes, transactionsRes, profileRes, billsRes] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order").order("name"),
    supabase.from("category_groups").select("*").order("sort_order").order("name"),
    supabase.from("category_budgets").select("category_id, amount").eq("month", start),
    supabase.from("transactions").select("category_id, amount").gte("date", start).lt("date", end),
    supabase
      .from("profiles")
      .select("monthly_budget, is_pro, pay_amount, pay_frequency, retirement_per_paycheck, tax_per_paycheck")
      .single(),
    supabase.from("recurring_transactions").select("*"),
  ]);

  const profile = orThrow(profileRes);

  // Bills are filed under one hidden category and kept out of the category list.
  const everyCategory = orThrow(categoriesRes) as Category[];
  const billsIds = new Set(everyCategory.filter((c) => c.kind === "bills").map((c) => c.id));
  const allCategories = everyCategory.filter((c) => c.kind !== "bills");
  const budgetFor = new Map<string, number>(
    orThrow(budgetsRes).map((b) => [b.category_id, Number(b.amount)]),
  );
  const spentFor = new Map<string, number>();
  for (const t of orThrow(transactionsRes)) {
    spentFor.set(t.category_id, (spentFor.get(t.category_id) ?? 0) + Number(t.amount));
  }

  const categories = allCategories
    // Show a category if it existed and was active this month, or if it has
    // spending or a saved budget for this month (e.g. archived later).
    .filter((c) => {
      const existed = c.created_at.slice(0, 10) < end;
      return (existed && !c.archived) || spentFor.has(c.id) || budgetFor.has(c.id);
    })
    .map((c) => {
      const budget = budgetFor.get(c.id) ?? Number(c.monthly_budget);
      const spent = round(spentFor.get(c.id) ?? 0);
      return { ...c, budget, spent, remaining: round(budget - spent), status: budgetStatus(spent, budget) };
    });

  // Bills: what posted this month, plus dates still to come (this month or later).
  const rules = orThrow(billsRes) as RecurringTransaction[];
  const billsSpent = round([...billsIds].reduce((sum, id) => sum + (spentFor.get(id) ?? 0), 0));
  const due = month >= currentMonth() ? unpostedInMonth(rules, month) : [];
  const bills: BillsSummary = {
    spent: billsSpent,
    budget: round(billsSpent + due.reduce((sum, d) => sum + Number(d.r.amount), 0)),
    due,
    count: rules.filter((r) => !r.paused).length,
  };

  const totalSpent = round(categories.reduce((sum, c) => sum + c.spent, 0) + bills.spent);
  const overall = profile.monthly_budget;
  const totalBudget =
    overall != null
      ? Number(overall)
      : round(categories.reduce((sum, c) => sum + c.budget, 0) + bills.budget);

  // Main categories, with their subs added in. The totals above already count
  // every category once, so this is only for display.
  const shownIds = new Set(categories.map((c) => c.id));
  const mains: CategoryTotal[] = categories
    .filter((c) => !c.parent_id || !shownIds.has(c.parent_id))
    .map((c) => {
      const subs = categories.filter((s) => s.parent_id === c.id);
      const budget = round(c.budget + subs.reduce((sum, s) => sum + s.budget, 0));
      const spent = round(c.spent + subs.reduce((sum, s) => sum + s.spent, 0));
      return { ...c, budget, spent, remaining: round(budget - spent), status: budgetStatus(spent, budget), own: c, subs };
    });

  // Folders: totals of the categories inside them. Empty folders are skipped.
  const groups = (orThrow(groupsRes) as CategoryGroup[])
    .map((g) => {
      const inside = mains.filter((c) => c.group_id === g.id);
      const budget = round(inside.reduce((sum, c) => sum + c.budget, 0));
      const spent = round(inside.reduce((sum, c) => sum + c.spent, 0));
      return { ...g, categories: inside, budget, spent, remaining: round(budget - spent), status: budgetStatus(spent, budget) };
    })
    .filter((g) => g.categories.length > 0);
  const groupIds = new Set(groups.map((g) => g.id));

  const sections: Section[] = [
    ...mains
      .filter((c) => !c.group_id || !groupIds.has(c.group_id))
      .map((category) => ({ kind: "category" as const, category, order: category.sort_order })),
    ...groups.map((group) => ({ kind: "group" as const, group, order: group.sort_order })),
  ]
    .sort((a, b) => a.order - b.order)
    .map((s) => (s.kind === "category" ? { kind: s.kind, category: s.category } : { kind: s.kind, group: s.group }));

  return {
    bills,
    categories,
    sections,
    income: monthlyIncome(profile as Profile),
    totalSpent,
    totalBudget,
    totalRemaining: round(totalBudget - totalSpent),
    totalStatus: budgetStatus(totalSpent, totalBudget),
    hasCategories: allCategories.length > 0,
    isPro: Boolean(profile.is_pro),
  };
}

function round(n: number) {
  return Math.round(n * 100) / 100;
}
