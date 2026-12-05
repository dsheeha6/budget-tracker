import Link from "next/link";
import CategoryRows from "@/components/CategoryRows";
import MonthSwitcher from "@/components/MonthSwitcher";
import Penny from "@/components/Penny";
import PennyTip from "@/components/PennyTip";
import SubmitButton from "@/components/SubmitButton";
import { currentMonth, dayLabel, monthLabel, monthParam, monthStart, nextMonthStart } from "@/lib/dates";
import { monthlyIncome, type MonthlyIncome } from "@/lib/income";
import { money, moneyShort } from "@/lib/money";
import { datesInMonth, postDueRecurring, repeatLabel } from "@/lib/recurring";
import { requireUser } from "@/lib/supabase/server";
import type { Category, CategoryGroup, Profile, RecurringTransaction } from "@/lib/types";
import { setArchived } from "./actions";

export default async function CategoriesPage({ searchParams }: PageProps<"/categories">) {
  const { supabase } = await requireUser();
  const month = monthParam((await searchParams).m);
  await postDueRecurring(supabase);
  const [catRes, groupRes, billRes, paidRes, profileRes] = await Promise.all([
    supabase.from("categories").select("*").eq("kind", "budget").order("sort_order").order("name"),
    supabase.from("category_groups").select("*").order("sort_order").order("name"),
    supabase.from("recurring_transactions").select("*").order("next_date").order("merchant"),
    supabase
      .from("transactions")
      .select("recurring_id, amount")
      .not("recurring_id", "is", null)
      .gte("date", monthStart(month))
      .lt("date", nextMonthStart(month)),
    supabase
      .from("profiles")
      .select("pay_amount, pay_frequency, retirement_per_paycheck, tax_per_paycheck, tips_seen")
      .maybeSingle(),
  ]);
  const showTip = profileRes.data ? !profileRes.data.tips_seen?.includes("budgets") : false;
  const income = profileRes.data ? monthlyIncome(profileRes.data as Profile) : null;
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
        <h1 className="font-hand text-4xl font-bold">Budgets</h1>
        <div className="flex gap-2">
          <Link href="/categories/groups/new" className="no-callout btn-secondary px-4 py-2">
            + Folder
          </Link>
          <Link href="/categories/new" className="no-callout btn-primary px-4 py-2">
            + Category
          </Link>
        </div>
      </header>

      {showTip && (
        <PennyTip id="budgets" title="This is your plan">
          Change any amount, add categories or folders, and put repeating bills under Bills so they stop surprising you.
        </PennyTip>
      )}

      <MonthSwitcher month={month} basePath="/categories" />

      <PlanCard
        monthName={monthLabel(month).split(" ")[0]}
        categories={categoriesTotal}
        bills={billsTotal}
        income={income}
      />

      {active.length === 0 && <p className="card text-center text-ink-soft">No categories yet.</p>}

      <div className="space-y-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 lg:space-y-0">
        {loose.length > 0 && <CategoryList categories={loose} subsOf={subsOf} />}

        {groups.filter((g) => mains.some((c) => c.group_id === g.id) || !bills.some((r) => r.group_id === g.id)).map((g) => {
          const inside = mains.filter((c) => c.group_id === g.id);
          const groupTotal = inside
            .flatMap((c) => [c, ...subsOf(c.id)])
            .reduce((sum, c) => sum + Number(c.monthly_budget), 0);
          return (
            <section key={g.id}>
              <div className="mb-1.5 flex items-center justify-between px-1">
                <Link href={`/categories/groups/${g.id}`} className="flex min-w-0 items-baseline gap-1.5 py-1">
                  <span className="truncate font-hand text-xl font-bold">
                    {g.icon} {g.name}
                  </span>
                  <span className="shrink-0 text-sm text-ink-soft">{moneyShort(groupTotal)}</span>
                  <span className="shrink-0 text-xs font-semibold text-accent">Edit</span>
                </Link>
                <Link href={`/categories/new?group=${g.id}`} className="shrink-0 px-2 py-1 font-hand font-bold text-accent">
                  + Add
                </Link>
              </div>
              {inside.length > 0 ? (
                <CategoryList categories={inside} subsOf={subsOf} />
              ) : (
                <p className="card py-3 text-sm text-ink-soft">Empty folder. Tap Edit to choose categories, or + Add to make a new one.</p>
              )}
            </section>
          );
        })}

      </div>

      <BillsSection bills={bills} groups={groups} total={billsTotal} finished={finished} inMonth={inMonth} month={month} />

      {archived.length > 0 && (
        <section>
          <h2 className="mb-2 px-1 font-hand font-semibold text-ink-soft">Archived</h2>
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

/**
 * The month's plan: categories + bills, split on one inked bar. With a
 * paycheck set, the bar's full width is take-home pay and Penny says whether
 * the plan fits.
 */
function PlanCard({
  monthName,
  categories,
  bills,
  income,
}: {
  monthName: string;
  categories: number;
  bills: number;
  income: MonthlyIncome | null;
}) {
  const total = categories + bills;
  const takeHome = income?.takeHome ?? 0;
  const scale = Math.max(total, takeHome);
  const pct = (x: number) => (scale > 0 ? (x / scale) * 100 : 0);
  const unplanned = takeHome - total;
  const over = income !== null && unplanned < 0;

  let line: string | null = null;
  let lineColor = "text-brand-blue";
  if (total > 0 && income) {
    if (over) {
      line = `we’ve planned ${money(-unplanned)} more than you take home…`;
      lineColor = "text-brand-red";
    } else if (unplanned < 1) {
      line = "every dollar has a job. love that.";
      lineColor = "text-brand-green";
    } else {
      line = `${money(unplanned)} of your paycheck is still free`;
    }
  } else if (total > 0) {
    line = "add your paycheck in Settings and I’ll check it fits";
    lineColor = "text-ink-soft";
  }

  return (
    <section className="card space-y-3" style={{ "--ink-radius": "24px" } as React.CSSProperties}>
      <div className="flex items-end justify-between gap-2">
        <div>
          <div className="font-hand font-semibold text-ink-soft">Planned for {monthName}</div>
          <div className="text-4xl font-bold tracking-tight">{money(total)}</div>
          {income && (
            <div className="text-sm font-medium text-ink-soft">
              of {income.isAverage && "≈"}
              {moneyShort(takeHome)} take-home
            </div>
          )}
        </div>
        <Penny size={84} mood={over ? "worried" : "happy"} />
      </div>
      {total > 0 && (
        <>
          <div
            className="flex h-6 w-full overflow-hidden rounded-full border-[2.5px] border-ink bg-card p-[2px]"
            style={{ filter: "url(#ink-wobble)" }}
            aria-hidden
          >
            {categories > 0 && (
              <div
                className={`h-full bg-brand-blue ${bills > 0 ? "rounded-l-full border-r-2 border-ink/60" : "rounded-full"}`}
                style={{ width: `max(${pct(categories)}%, 0.75rem)` }}
              />
            )}
            {bills > 0 && (
              <div
                className={`h-full bg-brand-green ${categories > 0 ? "rounded-r-full" : "rounded-full"} ${over ? "" : "border-r-2 border-ink/60"}`}
                style={{ width: `max(${pct(bills)}%, 0.75rem)` }}
              />
            )}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full border-2 border-ink bg-brand-blue" aria-hidden />
              Categories <span className="font-semibold">{money(categories)}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full border-2 border-ink bg-brand-green" aria-hidden />
              Bills <span className="font-semibold">{money(bills)}</span>
            </span>
          </div>
        </>
      )}
      {line && <p className={`font-note text-2xl leading-none ${lineColor}`}>{line}</p>}
    </section>
  );
}

function CategoryList({ categories, subsOf }: { categories: Category[]; subsOf: (id: string) => Category[] }) {
  return (
    <ul className="card divide-y divide-zinc-200 p-0 dark:divide-zinc-800">
      {categories.map((c) => (
        <CategoryRows key={c.id} category={c} subs={subsOf(c.id)} />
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
      <div className="flex items-center justify-between gap-3 px-1">
        <div className="min-w-0">
          <h2 className="font-hand text-xl font-bold">🔁 Bills &amp; subscriptions</h2>
          <div className="text-sm text-zinc-400">
            {money(total)} in {monthName}
          </div>
        </div>
        <Link href="/recurring/new" className="no-callout btn-bills shrink-0 px-4 py-2">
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
                <div className="mb-1.5 flex items-baseline justify-between gap-2 px-1">
                  {sec.key === "loose" ? (
                    <span className="truncate font-hand text-lg font-bold">{sec.title}</span>
                  ) : (
                    <Link href={`/categories/groups/${sec.key}`} className="flex min-w-0 items-baseline gap-1.5 py-1">
                      <span className="truncate font-hand text-lg font-bold">{sec.title}</span>
                      <span className="shrink-0 text-xs font-semibold text-accent">Edit</span>
                    </Link>
                  )}
                  <span className="shrink-0 text-sm text-ink-soft">{money(sum(sec.items))}</span>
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
                        <span className="block truncate font-hand font-bold">{r.merchant}</span>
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
