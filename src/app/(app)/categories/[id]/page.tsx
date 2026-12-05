import Link from "next/link";
import { notFound } from "next/navigation";
import CategoryForm from "@/components/CategoryForm";
import PageHeader from "@/components/PageHeader";
import RepeatFields from "@/components/RepeatFields";
import { moveBudgetToBills } from "../../recurring/actions";
import SubmitButton from "@/components/SubmitButton";
import { moneyShort } from "@/lib/money";
import { requireUser } from "@/lib/supabase/server";
import type { Category, CategoryGroup } from "@/lib/types";
import { deleteCategory } from "../actions";

export default async function EditCategoryPage({ params }: PageProps<"/categories/[id]">) {
  const { id } = await params;
  const { supabase } = await requireUser();
  const [{ data }, { data: groups }] = await Promise.all([
    supabase.from("categories").select("*").eq("archived", false).eq("kind", "budget").order("sort_order").order("name"),
    supabase.from("category_groups").select("*").order("sort_order").order("name"),
  ]);
  const active = (data ?? []) as Category[];
  let category = active.find((c) => c.id === id);
  if (!category) {
    // (The hidden Bills category is not editable here.)
    // Archived categories can still be opened by link.
    const { data: archived } = await supabase.from("categories").select("*").eq("id", id).maybeSingle();
    if (!archived || archived.kind === "bills") notFound();
    category = archived as Category;
  }
  const subs = active.filter((c) => c.parent_id === id);
  const mains = active.filter((c) => !c.parent_id && c.id !== id);

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <PageHeader title="Edit category" back="/categories" />
      {!category.archived && <MoveToBillsCard category={category} />}
      {!category.parent_id && (
        <section className="card space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl">Sub categories</h2>
            <Link href={`/categories/new?parent=${category.id}`} className="no-callout btn-secondary px-3 py-1.5 text-sm">
              + Sub category
            </Link>
          </div>
          {subs.length > 0 ? (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {subs.map((s) => (
                <li key={s.id}>
                  <Link href={`/categories/${s.id}`} className="flex items-center gap-2 py-2 active:opacity-70">
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                      style={{ backgroundColor: `${s.color}26` }}
                    >
                      {s.icon}
                    </span>
                    <span className="flex-1 truncate font-hand font-bold">{s.name}</span>
                    <span className="text-ink-soft">
                      {Number(s.monthly_budget) > 0 ? moneyShort(Number(s.monthly_budget)) : "No budget"}
                    </span>
                    <span className="text-zinc-400">›</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-soft">Split this up, like Coffee under Food. Their budgets add to this one.</p>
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

/** Rent, subscriptions...: move this budget over to Bills so it adds itself on its date. */
function MoveToBillsCard({ category }: { category: Category }) {
  const budget = Number(category.monthly_budget);
  return (
    <details className="card group" id="repeat">
      <summary className="flex cursor-pointer list-none items-center gap-3">
        <span className="text-xl">🔁</span>
        <span className="flex-1">
          <span className="block font-hand text-lg font-bold">Is this a bill?</span>
          <span className="block text-xs text-ink-soft">
            Move it to Bills &amp; subscriptions. It&apos;s added to your spending on each date.
          </span>
        </span>
        <span className="text-zinc-400 transition group-open:rotate-90">›</span>
      </summary>
      <form action={moveBudgetToBills} className="mt-4 space-y-3">
        <input type="hidden" name="category_id" value={category.id} />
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
        <p className="text-xs text-ink-soft">
          This category is removed from your budgets so it isn&apos;t counted twice (archived if it has past purchases).
        </p>
        <SubmitButton>Move to bills</SubmitButton>
      </form>
    </details>
  );
}
