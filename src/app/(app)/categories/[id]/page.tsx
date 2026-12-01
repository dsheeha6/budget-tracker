import Link from "next/link";
import { notFound } from "next/navigation";
import CategoryForm from "@/components/CategoryForm";
import PageHeader from "@/components/PageHeader";
import RepeatFields from "@/components/RepeatFields";
import { addRecurringFromBudget } from "../../recurring/actions";
import { dayLabel } from "@/lib/dates";
import { money } from "@/lib/money";
import { repeatLabel } from "@/lib/recurring";
import SubmitButton from "@/components/SubmitButton";
import { moneyShort } from "@/lib/money";
import { requireUser } from "@/lib/supabase/server";
import type { Category, CategoryGroup, RecurringTransaction } from "@/lib/types";
import { deleteCategory } from "../actions";

export default async function EditCategoryPage({ params }: PageProps<"/categories/[id]">) {
  const { id } = await params;
  const { supabase } = await requireUser();
  const [{ data }, { data: groups }, { data: repeats }] = await Promise.all([
    supabase.from("categories").select("*").eq("archived", false).order("sort_order").order("name"),
    supabase.from("category_groups").select("*").order("sort_order").order("name"),
    supabase.from("recurring_transactions").select("*").eq("category_id", id).order("next_date"),
  ]);
  const active = (data ?? []) as Category[];
  let category = active.find((c) => c.id === id);
  if (!category) {
    // Archived categories can still be opened by link.
    const { data: archived } = await supabase.from("categories").select("*").eq("id", id).maybeSingle();
    if (!archived) notFound();
    category = archived as Category;
  }
  const subs = active.filter((c) => c.parent_id === id);
  const mains = active.filter((c) => !c.parent_id && c.id !== id);

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <PageHeader title="Edit category" back="/categories" />
      <RepeatCard category={category} repeats={(repeats ?? []) as RecurringTransaction[]} />
      {!category.parent_id && (
        <section className="card space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">Sub categories</h2>
            <Link
              href={`/categories/new?parent=${category.id}`}
              className="rounded-xl bg-zinc-200 px-3 py-2 text-sm font-semibold dark:bg-zinc-800"
            >
              + Sub category
            </Link>
          </div>
          {subs.length > 0 ? (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {subs.map((s) => (
                <li key={s.id}>
                  <Link href={`/categories/${s.id}`} className="flex items-center gap-2 py-2 active:opacity-70">
                    <span>{s.icon}</span>
                    <span className="flex-1 truncate">{s.name}</span>
                    <span className="text-zinc-500">
                      {Number(s.monthly_budget) > 0 ? moneyShort(Number(s.monthly_budget)) : "No budget"}
                    </span>
                    <span className="text-zinc-400">›</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-zinc-500">Split this up, like Coffee under Food. Their budgets add to this one.</p>
          )}
        </section>
      )}
      <div className="card">
        <CategoryForm
          category={category}
          groups={(groups ?? []) as CategoryGroup[]}
          mains={mains}
          hasSubs={subs.length > 0}
        />
      </div>
      <form action={deleteCategory}>
        <input type="hidden" name="id" value={category.id} />
        <SubmitButton
          className="btn-danger w-full"
          pendingText="Deleting…"
          confirmMessage={`Delete "${category.name}"? If it has transactions it will be archived instead, so your history stays intact. Any sub categories are kept as regular categories.`}
        >
          Delete category
        </SubmitButton>
      </form>
    </div>
  );
}

/** Rent, subscriptions...: make the budget a bill that adds itself each time it's due. */
function RepeatCard({ category, repeats }: { category: Category; repeats: RecurringTransaction[] }) {
  if (repeats.length > 0) {
    return (
      <section className="card space-y-2">
        <h2 className="font-semibold">🔁 Repeating</h2>
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {repeats.map((r) => (
            <li key={r.id}>
              <Link href={`/recurring/${r.id}`} className="flex items-center gap-2 py-2 active:opacity-70">
                <span className="min-w-0 flex-1 truncate">
                  {repeatLabel(r.every, r.unit)}
                  <span className="text-ink-soft"> · {r.paused ? "paused" : `next ${dayLabel(r.next_date)}`}</span>
                </span>
                <span className="font-medium">{money(Number(r.amount))}</span>
                <span className="text-zinc-400">›</span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="text-xs text-ink-soft">Added to your spending automatically on each date.</p>
      </section>
    );
  }
  const budget = Number(category.monthly_budget);
  return (
    <details className="card group" id="repeat">
      <summary className="flex cursor-pointer list-none items-center gap-3">
        <span className="text-xl">🔁</span>
        <span className="flex-1">
          <span className="block font-semibold">Is this a bill?</span>
          <span className="block text-xs text-ink-soft">Make it repeat so it adds itself to your spending.</span>
        </span>
        <span className="text-zinc-400 transition group-open:rotate-90">›</span>
      </summary>
      <form action={addRecurringFromBudget} className="mt-4 space-y-3">
        <input type="hidden" name="category_id" value={category.id} />
        <input type="hidden" name="back" value={`/categories/${category.id}`} />
        <div>
          <label className="label" htmlFor="repeat-amount">Amount</label>
          <input
            id="repeat-amount"
            name="amount"
            inputMode="decimal"
            required
            defaultValue={budget > 0 ? budget.toFixed(2) : ""}
            placeholder="0.00"
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="repeat-next">Next payment date</label>
          <input id="repeat-next" name="next_date" type="date" required className="input" />
          <p className="mt-1 text-xs text-ink-soft">
            The next one that hasn&apos;t happened yet. A past date adds every payment since then.
          </p>
        </div>
        <RepeatFields allowNone={false} initial="monthly" />
        <SubmitButton>Make it repeating</SubmitButton>
      </form>
    </details>
  );
}
