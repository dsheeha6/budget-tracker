import { addMonths, currentMonth, monthStart, nextMonthStart, today } from './dates';
import { monthlyIncome, type MonthlyIncome } from './income';
import { billsCategoryId, datesInMonth, occurrence, postDueRecurring } from './recurring';
import { orThrow, supabase } from './supabase';
import type { Category, CategoryGroup, Profile, RecurringTransaction, RepeatUnit } from './types';

// The Budgets tab: categories, folders and bills. Each save returns a message
// to show if it didn't work, or null.

const SAVE_FAILED = 'Penny couldn’t save that. Check your connection and try again.';
const DELETE_FAILED = 'Penny couldn’t delete that. Check your connection and try again.';

export type Bill = RecurringTransaction & {
  /** What it costs in the month shown: paid already, plus dates still to come. */
  inMonth: number;
  finished: boolean;
};

export type Plan = {
  categories: Category[]; // archived ones too
  groups: CategoryGroup[];
  bills: Bill[];
  income: MonthlyIncome | null;
};

export async function getPlan(month: string): Promise<Plan> {
  const [catRes, groupRes, billRes, paidRes, profileRes] = await Promise.all([
    supabase.from('categories').select('*').eq('kind', 'budget').order('sort_order').order('name'),
    supabase.from('category_groups').select('*').order('sort_order').order('name'),
    supabase.from('recurring_transactions').select('*').order('next_date').order('merchant'),
    supabase
      .from('transactions')
      .select('recurring_id, amount')
      .not('recurring_id', 'is', null)
      .gte('date', monthStart(month))
      .lt('date', nextMonthStart(month)),
    supabase
      .from('profiles')
      .select('pay_amount, pay_frequency, retirement_per_paycheck, tax_per_paycheck')
      .maybeSingle(),
  ]);
  if (profileRes.error) throw new Error(profileRes.error.message);

  const paidFor = new Map<string, number>();
  for (const t of orThrow(paidRes)) {
    paidFor.set(t.recurring_id, (paidFor.get(t.recurring_id) ?? 0) + Number(t.amount));
  }
  const bills = orThrow<RecurringTransaction[]>(billRes).map((r) => {
    const due = month >= currentMonth() && !r.paused ? datesInMonth(r, month, '').length * Number(r.amount) : 0;
    return {
      ...r,
      inMonth: Math.round(((paidFor.get(r.id) ?? 0) + due) * 100) / 100,
      finished: !!r.end_date && r.next_date > r.end_date,
    };
  });
  return {
    categories: orThrow<Category[]>(catRes),
    groups: orThrow<CategoryGroup[]>(groupRes),
    bills,
    income: profileRes.data ? monthlyIncome(profileRes.data as Profile) : null,
  };
}

export type Structure = { categories: Category[]; groups: CategoryGroup[] };

/** Every budget category (archived too) and folder, for the forms. */
export async function getStructure(): Promise<Structure> {
  const [catRes, groupRes] = await Promise.all([
    supabase.from('categories').select('*').eq('kind', 'budget').order('sort_order').order('name'),
    supabase.from('category_groups').select('*').order('sort_order').order('name'),
  ]);
  return { categories: orThrow<Category[]>(catRes), groups: orThrow<CategoryGroup[]>(groupRes) };
}

/** A bill (null if it's gone) and the folders it can go in. */
export async function getBill(id?: string): Promise<{ bill: RecurringTransaction | null; groups: CategoryGroup[] }> {
  const [billRes, groupRes] = await Promise.all([
    id ? supabase.from('recurring_transactions').select('*').eq('id', id).maybeSingle() : null,
    supabase.from('category_groups').select('*').order('sort_order').order('name'),
  ]);
  if (billRes?.error) throw new Error(billRes.error.message);
  return { bill: (billRes?.data as RecurringTransaction | null) ?? null, groups: orThrow<CategoryGroup[]>(groupRes) };
}

// --- Categories ---

export type CategoryFields = Pick<Category, 'name' | 'icon' | 'color' | 'monthly_budget' | 'group_id' | 'parent_id'>;

/** Where new categories and folders land: after everything else. */
async function nextPosition(): Promise<number | null> {
  const { count, error } = await supabase.from('categories').select('id', { count: 'exact', head: true });
  return error ? null : (count ?? 0);
}

/** New rows use an id picked by the form, so trying again can't add a second one. */
export async function addCategory(id: string, fields: CategoryFields): Promise<string | null> {
  const position = await nextPosition();
  if (position === null) return SAVE_FAILED;
  const { error } = await supabase.from('categories').upsert({ id, ...fields, sort_order: position });
  return error ? SAVE_FAILED : null;
}

export async function updateCategory(id: string, fields: CategoryFields): Promise<string | null> {
  const { data: old, error: oldError } = await supabase
    .from('categories')
    .select('monthly_budget, created_at')
    .eq('id', id)
    .maybeSingle();
  if (oldError) return SAVE_FAILED;
  if (!old) return 'This category was already deleted.';

  // Budget changed: save the old amount for past months so their history
  // doesn't change. Months that already have a saved amount are left alone.
  if (Number(old.monthly_budget) !== fields.monthly_budget) {
    const snapshots = [];
    for (let m = old.created_at.slice(0, 7); m < currentMonth(); m = addMonths(m, 1)) {
      snapshots.push({ category_id: id, month: monthStart(m), amount: Number(old.monthly_budget) });
    }
    if (snapshots.length > 0) {
      const { error } = await supabase
        .from('category_budgets')
        .upsert(snapshots, { onConflict: 'category_id,month', ignoreDuplicates: true });
      if (error) return SAVE_FAILED;
    }
  }
  const { error } = await supabase.from('categories').update(fields).eq('id', id);
  return error ? SAVE_FAILED : null;
}

/** Deletes a category, or archives it if it has purchases (keeps history). */
export async function deleteCategory(id: string): Promise<string | null> {
  const { error } = await supabase.from('categories').delete().eq('id', id);
  if (!error) return null;
  if (error.code !== '23503') return DELETE_FAILED;
  // Its subs stay active as regular categories, same as when it's truly deleted.
  const { error: subError } = await supabase.from('categories').update({ parent_id: null }).eq('parent_id', id);
  if (subError) return DELETE_FAILED;
  const { error: archiveError } = await supabase.from('categories').update({ archived: true }).eq('id', id);
  return archiveError ? DELETE_FAILED : null;
}

export async function restoreCategory(id: string): Promise<string | null> {
  const { error } = await supabase.from('categories').update({ archived: false }).eq('id', id);
  return error ? SAVE_FAILED : null;
}

// --- Folders ---

/** Saves a folder, new or not. The ticked categories end up in it. */
export async function saveFolder(
  id: string,
  isNew: boolean,
  fields: Pick<CategoryGroup, 'name' | 'icon'>,
  ticked: string[],
): Promise<string | null> {
  if (isNew) {
    // Folders share the ordering with loose categories on Home.
    const position = await nextPosition();
    if (position === null) return SAVE_FAILED;
    const { error } = await supabase.from('category_groups').upsert({ id, ...fields, sort_order: position });
    if (error) return SAVE_FAILED;
  } else {
    const { data, error } = await supabase.from('category_groups').update(fields).eq('id', id).select('id');
    if (error) return SAVE_FAILED;
    if (data.length === 0) return 'This folder was already deleted.';
  }

  // Unticked categories leave the folder. Archived ones aren't on the form, so they stay put.
  const { data: current, error: currentError } = await supabase
    .from('categories')
    .select('id')
    .eq('group_id', id)
    .eq('archived', false);
  if (currentError) return SAVE_FAILED;
  const removed = current.map((c) => c.id as string).filter((c) => !ticked.includes(c));
  if (removed.length > 0) {
    const { error } = await supabase.from('categories').update({ group_id: null }).in('id', removed);
    if (error) return SAVE_FAILED;
  }
  if (ticked.length > 0) {
    const { error } = await supabase.from('categories').update({ group_id: id }).in('id', ticked);
    if (error) return SAVE_FAILED;
  }
  return null;
}

/** Deletes a folder. What's in it stays, just no longer in a folder. */
export async function deleteFolder(id: string): Promise<string | null> {
  const { error } = await supabase.from('category_groups').delete().eq('id', id);
  return error ? DELETE_FAILED : null;
}

// --- Bills ---

export type Schedule = { next_date: string; every: number; unit: RepeatUnit; end_date: string | null };
export type BillFields = Schedule & Pick<RecurringTransaction, 'merchant' | 'icon' | 'amount' | 'note' | 'group_id'>;

/** Adds a bill. Any dates that already passed are posted to Spending right away. */
export async function addBill(id: string, fields: BillFields): Promise<string | null> {
  const categoryId = await billsCategoryId(supabase);
  if (!categoryId) return SAVE_FAILED;
  const { error } = await supabase
    .from('recurring_transactions')
    .insert({ id, ...fields, category_id: categoryId, start_date: fields.next_date });
  // It's there already: an earlier try saved but the reply got lost.
  if (error?.code === '23505') return updateBill(id, fields);
  if (error) return SAVE_FAILED;
  await postDueRecurring(supabase);
  return null;
}

/** Edits apply to dates that haven't posted yet. */
export async function updateBill(id: string, fields: BillFields): Promise<string | null> {
  const { data, error } = await supabase.from('recurring_transactions').select('*').eq('id', id).maybeSingle();
  if (error) return SAVE_FAILED;
  if (!data) return 'This bill was already deleted.';
  const old = data as RecurringTransaction;
  const { next_date, ...rest } = fields;
  // A new schedule counts from the new next date; otherwise keep the original
  // start so month-end dates stay put.
  const changed = next_date !== old.next_date || fields.every !== old.every || fields.unit !== old.unit;
  const schedule = changed ? { start_date: next_date, posted: 0, next_date } : {};
  const { error: saveError } = await supabase
    .from('recurring_transactions')
    .update({ ...rest, ...schedule })
    .eq('id', id);
  if (saveError) return SAVE_FAILED;
  await postDueRecurring(supabase);
  return null;
}

/** Pause skips dates while paused; resuming picks up from today. */
export async function setBillPaused(id: string, paused: boolean): Promise<string | null> {
  const { data, error } = await supabase.from('recurring_transactions').select('*').eq('id', id).maybeSingle();
  if (error) return SAVE_FAILED;
  if (!data) return 'This bill was already deleted.';
  const r = data as RecurringTransaction;
  const update: Partial<RecurringTransaction> = { paused };
  if (!paused) {
    let n = r.posted;
    let date = r.next_date;
    while (date < today() && n - r.posted < 10_000) {
      n++;
      date = occurrence(r.start_date, r.every, r.unit, n);
    }
    update.posted = n;
    update.next_date = date;
  }
  const { error: saveError } = await supabase.from('recurring_transactions').update(update).eq('id', id);
  if (saveError) return SAVE_FAILED;
  await postDueRecurring(supabase);
  return null;
}

/** Deletes a bill. Payments already added stay in Spending. */
export async function deleteBill(id: string): Promise<string | null> {
  const { error } = await supabase.from('recurring_transactions').delete().eq('id', id);
  return error ? DELETE_FAILED : null;
}

/**
 * Moves a category (Spotify, Rent...) over to Bills: makes a bill with its
 * name, icon and folder, then removes the category so it isn't counted twice.
 */
export async function moveToBills(
  billId: string,
  category: Category,
  fields: Schedule & { amount: number },
): Promise<string | null> {
  const problem = await addBill(billId, {
    ...fields,
    merchant: category.name,
    icon: category.icon,
    group_id: category.group_id,
    note: null,
  });
  return problem ?? deleteCategory(category.id);
}
