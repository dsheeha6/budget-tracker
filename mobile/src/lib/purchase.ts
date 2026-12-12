import { currentMonth, monthStart, nextMonthStart } from './dates';
import { orThrow, supabase } from './supabase';
import type { Category, CategoryGroup, RecurringTransaction, Transaction } from './types';

export type MonthTotals = Record<string, { spent: number; budget: number }>;

export type PurchaseOptions = {
  categories: Category[];
  groups: CategoryGroup[];
  /** This month's spent/budget per category, so Penny can check in before a purchase goes over. */
  totals: MonthTotals;
};

export type ExistingPurchase = {
  transaction: Transaction;
  bill: RecurringTransaction | null; // the bill that posted it, if one did
  receiptPath: string | null;
};

export type PurchaseFields = Pick<Transaction, 'amount' | 'category_id' | 'date' | 'merchant' | 'note'>;

/** Categories to pick from. `keepId` stays in the list even if it's archived. */
export async function getPurchaseOptions(keepId?: string): Promise<PurchaseOptions> {
  const month = currentMonth();
  const [catRes, groupRes, budgetRes, spendRes] = await Promise.all([
    supabase.from('categories').select('*').eq('kind', 'budget').order('sort_order').order('name'),
    supabase.from('category_groups').select('*').order('sort_order').order('name'),
    supabase.from('category_budgets').select('category_id, amount').eq('month', monthStart(month)),
    supabase
      .from('transactions')
      .select('category_id, amount')
      .gte('date', monthStart(month))
      .lt('date', nextMonthStart(month)),
  ]);
  const categories = orThrow<Category[]>(catRes).filter((c) => !c.archived || c.id === keepId);
  const totals: MonthTotals = Object.fromEntries(
    categories.map((c) => [c.id, { spent: 0, budget: Number(c.monthly_budget) }]),
  );
  for (const b of orThrow(budgetRes)) {
    if (totals[b.category_id]) totals[b.category_id].budget = Number(b.amount);
  }
  for (const t of orThrow(spendRes)) {
    const total = totals[t.category_id];
    if (total) total.spent = Math.round((total.spent + Number(t.amount)) * 100) / 100;
  }
  return { categories, groups: orThrow<CategoryGroup[]>(groupRes), totals };
}

/** A saved purchase, or null if it's gone. */
export async function getPurchase(id: string): Promise<ExistingPurchase | null> {
  const { data, error } = await supabase.from('transactions').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const transaction = data as Transaction;
  const [bill, receipt] = await Promise.all([
    transaction.recurring_id
      ? supabase.from('recurring_transactions').select('*').eq('id', transaction.recurring_id).maybeSingle()
      : null,
    transaction.receipt_id
      ? supabase.from('receipts').select('image_path').eq('id', transaction.receipt_id).maybeSingle()
      : null,
  ]);
  return {
    transaction,
    bill: (bill?.data as RecurringTransaction | null) ?? null,
    receiptPath: receipt?.data?.image_path ?? null,
  };
}

/** A private link to a receipt photo that works for an hour. */
export async function receiptLink(path: string): Promise<string | null> {
  const { data } = await supabase.storage.from('receipts').createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

const OFFLINE = 'Penny couldn’t save that. Check your connection and try again.';

/**
 * Adds a purchase under an id picked by the form. If the first try saved but
 * the reply got lost, trying again updates that same row instead of adding a
 * second one.
 */
export async function addPurchase(id: string, fields: PurchaseFields): Promise<string | null> {
  const { error } = await supabase.from('transactions').upsert({ id, ...fields });
  return error ? OFFLINE : null;
}

export async function updatePurchase(id: string, fields: PurchaseFields): Promise<string | null> {
  const { data, error } = await supabase.from('transactions').update(fields).eq('id', id).select('id');
  if (error) return OFFLINE;
  return data.length === 0 ? 'This purchase was already deleted.' : null;
}

export async function deletePurchase(id: string): Promise<string | null> {
  const { error } = await supabase.from('transactions').delete().eq('id', id);
  return error ? 'Penny couldn’t delete that. Check your connection and try again.' : null;
}

/** A random v4 id. Only has to be unique, not secret. */
export function newId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r % 4) + 8).toString(16);
  });
}
