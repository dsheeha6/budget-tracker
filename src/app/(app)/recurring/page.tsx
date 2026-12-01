import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import { dayLabel } from "@/lib/dates";
import { money } from "@/lib/money";
import { monthlyCost, postDueRecurring, repeatLabel } from "@/lib/recurring";
import SubmitButton from "@/components/SubmitButton";
import { addRecurringFromBudget } from "./actions";
import { requireUser } from "@/lib/supabase/server";
import type { Category, CategoryGroup, RecurringTransaction } from "@/lib/types";

// Every repeating purchase, grouped by folder, with what they add up to a month.
export default async function RecurringPage() {
  const { supabase } = await requireUser();
  await postDueRecurring(supabase);
  const [rRes, catRes, groupRes] = await Promise.all([
    supabase.from("recurring_transactions").select("*").order("next_date"),
    supabase.from("categories").select("*"),
    supabase.from("category_groups").select("*").order("sort_order").order("name"),
  ]);
  const items = (rRes.data ?? []) as RecurringTransaction[];
  const categoryById = new Map(((catRes.data ?? []) as Category[]).map((c) => [c.id, c]));
  const groups = (groupRes.data ?? []) as CategoryGroup[];

  // Folder of a category (a sub category uses its main category's folder).
  const folderOf = (c?: Category) =>
    c ? (c.parent_id ? (categoryById.get(c.parent_id)?.group_id ?? null) : c.group_id) : null;
  const finished = (r: RecurringTransaction) => !!r.end_date && r.next_date > r.end_date;
  const active = items.filter((r) => !r.paused && !finished(r));
  const total = active.reduce((sum, r) => sum + monthlyCost(r), 0);

  const sections = [
    ...groups.map((g) => ({ key: g.id, title: `${g.icon} ${g.name}`, items: items.filter((r) => folderOf(categoryById.get(r.category_id)) === g.id) })),
    {
      key: "other",
      title: groups.length ? "Everything else" : null,
      items: items.filter((r) => {
        const f = folderOf(categoryById.get(r.category_id));
        return !f || !groups.some((g) => g.id === f);
      }),
    },
  ].filter((s) => s.items.length > 0);

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <PageHeader title="Repeating" back="/transactions" />

      <section className="card space-y-1">
        <div className="font-hand font-semibold text-ink-soft">Bills &amp; subscriptions</div>
        <div className="text-4xl font-bold tracking-tight">
          {money(total)}
          <span className="text-base font-medium text-ink-soft"> /month</span>
        </div>
        <p className="text-sm text-ink-soft">
          {active.length} {active.length === 1 ? "thing repeats" : "things repeat"}. Each one is added to your spending
          on its date. Yearly and weekly ones are averaged to a month here.
        </p>
      </section>

      <FromBudgets
        budgets={((catRes.data ?? []) as Category[]).filter(
          (c) => !c.archived && Number(c.monthly_budget) > 0 && !items.some((r) => r.category_id === c.id),
        )}
        groups={groups}
        open={items.length === 0}
      />

      <Link href="/transactions/new?repeat=monthly" className="btn-secondary w-full">
        Add a repeating purchase
      </Link>

      {items.length === 0 ? (
        <p className="card text-center text-ink-soft">
          Nothing repeats yet. Add rent, a subscription or insurance and pick how often it repeats.
        </p>
      ) : (
        sections.map((s) => (
          <section key={s.key}>
            {s.title && <div className="mb-1 px-1 text-sm font-medium text-ink-soft">{s.title}</div>}
            <ul className="card divide-y divide-zinc-200 p-0 dark:divide-zinc-800">
              {s.items.map((r) => {
                const c = categoryById.get(r.category_id);
                return (
                  <li key={r.id}>
                    <Link href={`/recurring/${r.id}`} className={`flex items-center gap-3 px-4 py-3 active:opacity-70 ${r.paused ? "opacity-55" : ""}`}>
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg"
                        style={{ backgroundColor: `${c?.color ?? "#71717a"}26` }}
                      >
                        {c?.icon ?? "🔁"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{r.merchant || c?.name || "Purchase"}</div>
                        <div className="truncate text-xs text-ink-soft">
                          {repeatLabel(r.every, r.unit)}
                          {" · "}
                          {r.paused
                            ? "paused"
                            : finished(r)
                              ? "finished"
                              : `next ${dayLabel(r.next_date)}`}
                        </div>
                      </div>
                      <span className="shrink-0 font-semibold">{money(Number(r.amount))}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

/** Budgets you already set up (rent, subscriptions) → one tap each to make them repeat monthly. */
function FromBudgets({ budgets, groups, open }: { budgets: Category[]; groups: CategoryGroup[]; open: boolean }) {
  if (budgets.length === 0) return null;
  // Folders first (Housing, Subscriptions...), then loose categories.
  const order = (c: Category) => {
    const i = groups.findIndex((g) => g.id === c.group_id);
    return i === -1 ? groups.length : i;
  };
  const sorted = [...budgets].sort((a, b) => order(a) - order(b) || a.sort_order - b.sort_order);
  return (
    <details className="card group" open={open}>
      <summary className="flex cursor-pointer list-none items-center gap-3">
        <span className="flex-1">
          <span className="block font-semibold">Turn a budget into a bill</span>
          <span className="block text-xs text-ink-soft">
            Pick the next payment date and it repeats monthly at the budget amount. Tap it after to change how often.
          </span>
        </span>
        <span className="text-zinc-400 transition group-open:rotate-90">›</span>
      </summary>
      <ul className="mt-3 divide-y divide-zinc-200 dark:divide-zinc-800">
        {sorted.map((c) => (
          <li key={c.id}>
            <form action={addRecurringFromBudget} className="flex items-center gap-2 py-2">
              <input type="hidden" name="category_id" value={c.id} />
              <input type="hidden" name="amount" value={Number(c.monthly_budget).toFixed(2)} />
              <input type="hidden" name="repeat" value="monthly" />
              <input type="hidden" name="back" value="/recurring" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{c.icon} {c.name}</span>
                <span className="block text-xs text-ink-soft">{money(Number(c.monthly_budget))}/month</span>
              </span>
              <input
                name="next_date"
                type="date"
                required
                aria-label={`Next ${c.name} payment`}
                className="input w-36 shrink-0 px-2 py-1.5 text-sm"
              />
              <SubmitButton className="btn-primary shrink-0 px-3 py-1.5 text-sm" pendingText="…">
                Add
              </SubmitButton>
            </form>
          </li>
        ))}
      </ul>
    </details>
  );
}
