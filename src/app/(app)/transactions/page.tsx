import Link from "next/link";
import MonthSwitcher from "@/components/MonthSwitcher";
import Penny from "@/components/Penny";
import { currentMonth, dayLabel, monthLabel, monthParam, monthStart, nextMonthStart } from "@/lib/dates";
import { money } from "@/lib/money";
import { postDueRecurring, unpostedInMonth } from "@/lib/recurring";
import { requireUser } from "@/lib/supabase/server";
import type { Category, RecurringTransaction, Transaction } from "@/lib/types";

export default async function TransactionsPage({ searchParams }: PageProps<"/transactions">) {
  const { supabase } = await requireUser();
  const params = await searchParams;
  const month = monthParam(params.m);
  const categoryFilter = typeof params.c === "string" ? params.c : "";
  await postDueRecurring(supabase);

  let query = supabase
    .from("transactions")
    .select("*")
    .gte("date", monthStart(month))
    .lt("date", nextMonthStart(month))
    .order("date", { ascending: false })
    .order("created_at", { ascending: false });
  if (categoryFilter) query = query.eq("category_id", categoryFilter);

  const [txRes, catRes, billRes] = await Promise.all([
    query,
    supabase.from("categories").select("*").order("sort_order").order("name"),
    supabase.from("recurring_transactions").select("*"),
  ]);
  const transactions = (txRes.data ?? []) as Transaction[];
  const categories = (catRes.data ?? []) as Category[];
  const rules = (billRes.data ?? []) as RecurringTransaction[];
  const billIcon = new Map(rules.map((b) => [b.id, b.icon]));
  // Bills still to come this month (this month and later; none for past months).
  const billsCategory = categories.find((c) => c.kind === "bills");
  const showUpcoming = month >= currentMonth() && (!categoryFilter || categoryFilter === billsCategory?.id);
  const upcoming = showUpcoming ? unpostedInMonth(rules, month) : [];
  const upcomingTotal = upcoming.reduce((sum, u) => sum + Number(u.r.amount), 0);
  const categoryById = new Map(categories.map((c) => [c.id, c]));

  // Group by day, newest first (already sorted by the query).
  const days: { date: string; total: number; items: Transaction[] }[] = [];
  for (const t of transactions) {
    let day = days[days.length - 1];
    if (!day || day.date !== t.date) {
      day = { date: t.date, total: 0, items: [] };
      days.push(day);
    }
    day.items.push(t);
    day.total += Number(t.amount);
  }
  const monthTotal = transactions.reduce((sum, t) => sum + Number(t.amount), 0);

  // Link helper that keeps the month and swaps the category filter.
  const filterHref = (c: string) => {
    const q = new URLSearchParams();
    if (month !== currentMonth()) q.set("m", month);
    if (c) q.set("c", c);
    const qs = q.toString();
    return qs ? `/transactions?${qs}` : "/transactions";
  };
  const chipCategories = categories.filter((c) => !c.archived || c.id === categoryFilter);
  const filtered = categoryFilter ? categoryById.get(categoryFilter) : undefined;
  const monthName = monthLabel(month).split(" ")[0];
  const addHref = month === currentMonth() ? "/transactions/new" : `/transactions/new?m=${month}`;

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between gap-2">
        <h1 className="font-hand text-4xl font-bold">Spending</h1>
        <Link href={addHref} className="no-callout btn-primary px-4 py-2">
          + Purchase
        </Link>
      </header>

      <MonthSwitcher month={month} basePath="/transactions" params={categoryFilter ? { c: categoryFilter } : {}} />

      <section className="card flex items-end justify-between gap-3" style={{ "--ink-radius": "24px" } as React.CSSProperties}>
        <div className="min-w-0">
          <div className="truncate font-hand font-semibold text-ink-soft">
            {filtered ? `${filtered.icon} ${filtered.name} in ${monthName}` : `Spent in ${monthName}`}
          </div>
          <div className="text-4xl font-bold tracking-tight">{money(monthTotal)}</div>
          <div className="text-sm font-medium text-ink-soft">
            {transactions.length} {transactions.length === 1 ? "purchase" : "purchases"}
            {upcoming.length > 0 && ` · ${money(upcomingTotal)} in bills still to come`}
          </div>
        </div>
        <Penny size={76} />
      </section>

      {/* Category filter chips */}
      <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pt-0.5 pb-2 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
        <Chip href={filterHref("")} active={!categoryFilter}>All</Chip>
        {chipCategories.map((c) => (
          <Chip key={c.id} href={filterHref(c.id)} active={c.id === categoryFilter}>
            {c.icon} {c.name}
          </Chip>
        ))}
      </div>

      {upcoming.length > 0 && (
        <section>
          <div className="mb-1.5 flex items-baseline justify-between gap-2 px-1">
            <Link href="/categories#bills" className="flex items-baseline gap-1.5 font-hand text-lg font-bold">
              🔁 Bills coming up <span className="font-sans text-xs font-semibold text-accent">All bills</span>
            </Link>
            <span className="text-sm text-ink-soft">{money(upcomingTotal)}</span>
          </div>
          <ul className="card divide-y divide-zinc-200 p-0 dark:divide-zinc-800">
            {upcoming.map(({ r, date }) => (
              <li key={`${r.id}-${date}`}>
                <Link href={`/recurring/${r.id}`} className="flex items-center gap-3 px-4 py-3 opacity-70 active:opacity-50">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-ink/30 text-lg">
                    {r.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-hand font-bold">{r.merchant}</div>
                    <div className="truncate text-xs text-ink-soft">Comes out {dayLabel(date)}</div>
                  </div>
                  <span className="shrink-0 font-semibold">{money(Number(r.amount))}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {days.length === 0 ? (
        <section className="card space-y-2 text-center">
          <Penny size={72} className="mx-auto" />
          <p className="font-note text-2xl leading-none text-ink-soft">nothing logged here yet!</p>
          <Link href={addHref} className="btn-primary w-full">
            Log a purchase
          </Link>
        </section>
      ) : (
        days.map((day) => (
          <section key={day.date}>
            <div className="mb-1.5 flex items-baseline justify-between gap-2 px-1">
              <span className="font-hand text-lg font-bold">{dayLabel(day.date)}</span>
              <span className="text-sm text-ink-soft">{money(day.total)}</span>
            </div>
            <ul className="card divide-y divide-zinc-200 p-0 dark:divide-zinc-800">
              {day.items.map((t) => {
                const c = categoryById.get(t.category_id);
                return (
                  <li key={t.id}>
                    <Link href={`/transactions/${t.id}`} className="flex items-center gap-3 px-4 py-3 active:opacity-70">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg"
                        style={{ backgroundColor: `${c?.color ?? "#71717a"}26` }}
                      >
                        {(t.recurring_id && billIcon.get(t.recurring_id)) || c?.icon || "💸"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-hand font-bold">
                          {t.merchant || c?.name || "Purchase"}
                        </div>
                        <div className="truncate text-xs text-ink-soft">
                          {[t.merchant ? c?.name : null, t.note].filter(Boolean).join(" · ")}
                        </div>
                      </div>
                      <span className={`shrink-0 font-semibold ${t.amount < 0 ? "text-brand-green" : ""}`}>
                        {t.amount < 0 ? `+${money(-t.amount)}` : money(t.amount)}
                      </span>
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

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`no-callout ink shrink-0 px-4 py-1.5 text-sm font-semibold whitespace-nowrap ${
        active ? "text-on-accent" : "text-ink"
      }`}
      style={
        {
          "--ink-radius": "999px",
          "--ink-width": "2px",
          "--ink-shadow": active ? "0px" : "2px",
          "--ink-fill": active ? "var(--blue)" : "var(--card)",
        } as React.CSSProperties
      }
    >
      {children}
    </Link>
  );
}
