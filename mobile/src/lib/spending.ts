import { currentMonth, monthStart, nextMonthStart } from './dates';
import { unpostedInMonth } from './recurring';
import { orThrow, supabase } from './supabase';
import type { Category, RecurringTransaction, Transaction } from './types';

export type SpendingData = {
  transactions: Transaction[]; // newest first
  categories: Category[];
  rules: RecurringTransaction[];
};

export async function getSpending(month: string): Promise<SpendingData> {
  const [transactions, categories, rules] = await Promise.all([
    supabase
      .from('transactions')
      .select('*')
      .gte('date', monthStart(month))
      .lt('date', nextMonthStart(month))
      .order('date', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase.from('categories').select('*').order('sort_order').order('name'),
    supabase.from('recurring_transactions').select('*'),
  ]);
  return {
    transactions: orThrow<Transaction[]>(transactions),
    categories: orThrow<Category[]>(categories),
    rules: orThrow<RecurringTransaction[]>(rules),
  };
}

export type Day = { date: string; total: number; items: Transaction[] };

/** Groups purchases by day, keeping their newest-first order. */
export function byDay(transactions: Transaction[]): Day[] {
  const days: Day[] = [];
  for (const t of transactions) {
    let day = days[days.length - 1];
    if (!day || day.date !== t.date) {
      day = { date: t.date, total: 0, items: [] };
      days.push(day);
    }
    day.items.push(t);
    day.total += Number(t.amount);
  }
  return days;
}

/** Bills still to come (this month and later; none for past months). */
export function upcomingBills({ rules, categories }: SpendingData, month: string, categoryId: string | null) {
  const bills = categories.find((c) => c.kind === 'bills');
  const show = month >= currentMonth() && (!categoryId || categoryId === bills?.id);
  return show ? unpostedInMonth(rules, month) : [];
}
