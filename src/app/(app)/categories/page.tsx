import Link from "next/link";
import MonthSwitcher from "@/components/MonthSwitcher";
import SubmitButton from "@/components/SubmitButton";
import { currentMonth, dayLabel, monthLabel, monthParam, monthStart, nextMonthStart } from "@/lib/dates";
import { money, moneyShort } from "@/lib/money";
import { datesInMonth, postDueRecurring, repeatLabel } from "@/lib/recurring";
import { requireUser } from "@/lib/supabase/server";
import type { Category, CategoryGroup, RecurringTransaction } from "@/lib/types";
import { setArchived } from "./actions";

export default async function CategoriesPage({ searchParams }: PageProps<"/categories">) {
  const { supabase } = await requireUser();
  const month = monthParam((await searchParams).m);
  await postDueRecurring(supabase);
  const [catRes, groupRes, billRes, paidRes] = await Promise.all([
    supabase.from("categories").select("*").eq("kind", "budget").order("sort_order").order("name"),
    supabase.from("category_groups").select("*").order("sort_order").order("name"),
    supabase.from("recurring_transactions").select("*").order("next_date").order("merchant"),
    supabase
      .from("transactions")
      .select("recurring_id, amount")
      .not("recurring_id", "is", null)
      .gte("date", monthStart(month))
      .lt("date", nextMonthStart(month)),
  ]);
  const categories = (catRes.data ?? []) as Category[];
  const bills = (billRes.data ?? []) as RecurringTransaction[];
  const finished = (r: RecurringTransaction) => !!r.end_date && r.next_date > r.end_date;
  // Each bill counts only for what it costs in this month: paid already, plus
  // dates still to come (a yearly bill only in its month; nothing after it ends).
  const paidFor = new Map<string, number>();
  for (const t of paidRes.data ?? []) {
    paidFor.set(t.recurring_id, (paidFor.get(t.recurring_id) ?? 0) + Number(t.amount));
  }
  const inMonth = (r: RecurringTransaction) => {
    const due = month >= currentMonth() && !r.paused ? datesInMonth(r, month, "").length * Number(r.amount) : 0;
    return Math.round(((paidFor.get(r.id) ?? 0) + due) * 100) / 100;
  };
  const billsTotal = bills.reduce((sum, r) => sum + inMonth(r), 0);
  const groups = (groupRes.data ?? []) as CategoryGroup[];
  const active = categories.filter((c) => !c.archived);
  const archived = categories.filter((c) => c.archived);
  const categoriesTotal = active.reduce((sum, c) => sum + Number(c.monthly_budget), 0);
  const total = categoriesTotal + billsTotal;
  const groupIds = new Set(groups.map((g) => g.id));
  const activeIds = new Set(active.map((c) => c.id));
  const mains = active.filter((c) => !c.parent_id || !activeIds.has(c.parent_id));
  const loose = mains.filter((c) => !c.group_id || !groupIds.has(c.group_id));
  const subsOf = (id: string) => active.filter((c) => c.parent_id === id);

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Budgets</h1>
        <div className="flex gap-2">
          <Link href="/categories/groups/new" className="no-callout btn-secondary px-4 py-2">
            + Folder
          </Link>
          <Link href="/categories/new" className="no-callout btn-primary px-4 py-2">
            + Category
          </Link>
        </div>
      </header>

      <MonthSwitcher month={month} basePath="/categories" />

      <div className="card space-y-1 py-3">
        <div className="flex justify-between font-semibold">
          <span>Total for {monthLabel(month).split(" ")[0]}</span>
          <span>{money(total)}</span>
        </div>
        <div className="flex justify-between text-sm text-ink-soft">
          <span>Categories {money(categoriesTotal)} + bills {money(billsTotal)}</span>
        </div>
      </div>

      {active.length === 0 && <p className="card text-center text-zinc-500">No categories yet.</p>}

      <div className="space-y-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 lg:space-y-0">
        {loose.length > 0 && <CategoryList categories={loose} subsOf={subsOf} />}

        {groups.filter((g) => mains.some((c) => c.group_id === g.id) || !bills.some((r) => r.group_id === g.id)).map((g) => {
          const inside = mains.filter((c) => c.group_id === g.id);
          const groupTotal = inside
            .flatMap((c) => [c, ...subsOf(c.id)])
            .reduce((sum, c) => sum + Number(c.monthly_budget), 0);
          return (
            <section key={g.id}>
              <div className="mb-1 flex items-center justify-between px-1">
                <Link href={`/categories/groups/${g.id}`} className="flex items-center gap-1 py-1 font-semibold">
                  <span>{g.icon}</span> {g.name}
                  <span className="text-sm font-normal text-zinc-400">· {moneyShort(groupTotal)}</span>
                  <span className="ml-1 text-xs font-normal text-accent">Edit</span>
                </Link>
                <Link href={`/categories/new?group=${g.id}`} className="px-2 py-1 text-sm font-semibold text-accent">
                  + Add
                </Link>
              </div>
              {inside.length > 0 ? (
                <CategoryList categories={inside} subsOf={subsOf} />
              ) : (
                <p className="card py-3 text-sm text-zinc-500">Empty folder. Tap Edit to choose categories, or + Add to make a new one.</p>
              )}
            </section>
          );
        })}

      </div>

      <BillsSection bills={bills} groups={groups} total={billsTotal} finished={finished} inMonth={inMonth} month={month} />

      {archived.length > 0 && (
        <section>
          <h2 className="mb-2 px-1 text-sm font-medium text-zinc-500">Archived</h2>
          <ul className="card divide-y divide-zinc-200 p-0 dark:divide-zinc-800">
            {archived.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-4 py-2">
                <span className="text-lg opacity-60">{c.icon}</span>
                <span className="flex-1 truncate text-zinc-500">{c.name}</span>
                <form action={setArchived}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="archived" value="false" />
                  <SubmitButton className="py-2 text-sm font-semibold text-accent" pendingText="…">
                    Restore
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function CategoryList({ categories, subsOf }: { categories: Category[]; subsOf: (id: string) => Category[] }) {
  return (
    <ul className="card divide-y divide-zinc-200 p-0 dark:divide-zinc-800">
      {categories
        .flatMap((c) => [{ c, parent: null as Category | null }, ...subsOf(c.id).map((s) => ({ c: s, parent: c }))])
        .map(({ c, parent }) => (
          <li key={c.id}>
            {/* Sub categories line up with the rest; a note says which one they're part of. */}
            <Link href={`/categories/${c.id}`} className="flex items-center gap-3 px-4 py-3 active:opacity-70">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg"
                style={{ backgroundColor: `${c.color}26` }}
              >
                {c.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{c.name}</span>
                {parent && <span className="block truncate text-xs text-ink-soft">Part of {parent.name}</span>}
              </span>
              <span className="text-zinc-500">
                {Number(c.monthly_budget) > 0 ? moneyShort(Number(c.monthly_budget)) : "No budget"}
              </span>
              <span className="text-zinc-400">›</span>
            </Link>
          </li>
        ))}
    </ul>
  );
}

/** Rent, subscriptions...: each is added to Spending on its date. Grouped by folder. */
function BillsSection({
  bills,
  groups,
  total,
  finished,
  inMonth,
  month,
}: {
  bills: RecurringTransaction[];
  groups: CategoryGroup[];
  total: number;
  finished: (r: RecurringTransaction) => boolean;
  /** What a bill costs in the month shown (0 when it isn't due then). */
  inMonth: (r: RecurringTransaction) => number;
  month: string;
}) {
  const inFolder = groups
    .map((g) => ({ key: g.id, title: `${g.icon} ${g.name}`, items: bills.filter((r) => r.group_id === g.id) }))
    .filter((s) => s.items.length > 0);
  const loose = bills.filter((r) => !r.group_id || !groups.some((g) => g.id === r.group_id));
  const sections = [...inFolder, ...(loose.length ? [{ key: "loose", title: inFolder.length ? "No folder" : "", items: loose }] : [])];
  const sum = (items: RecurringTransaction[]) => items.reduce((t, r) => t + inMonth(r), 0);
  const monthName = monthLabel(month).split(" ")[0];

  return (
    <section id="bills" className="scroll-mt-4 space-y-2">
      <div className="flex items-center justify-between px-1">
        <h2 className="font-hand text-xl font-bold">
          🔁 Bills &amp; subscriptions
          <span className="ml-1 font-sans text-sm font-normal text-zinc-400">· {money(total)} in {monthName}</span>
        </h2>
        <Link href="/recurring/new" className="px-2 py-1 text-sm font-semibold text-accent">
          + Bill
        </Link>
      </div>
      {bills.length === 0 ? (
        <p className="card py-3 text-sm text-zinc-500">
          No bills yet. Add rent and subscriptions here and they&apos;re added to your spending on their date.
        </p>
      ) : (
        <div className="space-y-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 lg:space-y-0">
          {sections.map((sec) => (
            <div key={sec.key}>
              {sec.title && (
                <div className="mb-1 flex items-center justify-between px-1 text-sm font-semibold">
                  {sec.key === "loose" ? (
                    <span>{sec.title}</span>
                  ) : (
                    <Link href={`/categories/groups/${sec.key}`} className="py-1">
                      {sec.title}
                      <span className="ml-1 text-xs font-normal text-accent">Edit</span>
                    </Link>
                  )}
                  <span className="font-normal text-zinc-400">{money(sum(sec.items))}</span>
                </div>
              )}
              <ul className="card divide-y divide-zinc-200 p-0 dark:divide-zinc-800">
                {sec.items.map((r) => (
                  <li key={r.id}>
                    <Link
                      href={`/recurring/${r.id}`}
                      className={`flex items-center gap-3 px-4 py-3 active:opacity-70 ${inMonth(r) === 0 ? "opacity-55" : ""}`}
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#00422526] text-lg">
                        {r.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{r.merchant}</span>
                        <span className="block truncate text-xs text-ink-soft">
                          {repeatLabel(r.every, r.unit)} ·{" "}
                          {r.paused ? "paused" : finished(r) ? "finished" : `next ${dayLabel(r.next_date)}`}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-zinc-500">{money(Number(r.amount))}</span>
                        {inMonth(r) === 0 && <span className="block text-[11px] text-ink-soft">not in {monthName}</span>}
                      </span>
                      <span className="text-zinc-400">›</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
