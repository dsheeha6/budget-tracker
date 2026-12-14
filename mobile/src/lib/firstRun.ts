import { useSyncExternalStore } from 'react';

import { today } from './dates';
import { newId } from './id';
import type { Starter, TipId } from './onboarding';
import { orThrow, supabase } from './supabase';
import type { PayFrequency } from './types';

// What Penny has already shown this account: setup, her Home tour and the
// one-time tips. Saved on the profile, so the web app and the phone agree.

export type FirstRun = { userId: string; onboarded: boolean; tourDone: boolean; tipsSeen: string[] };

const OFFLINE = 'Penny couldn’t save that. Check your connection and try again.';

let state: FirstRun | null = null; // null until it's loaded
const listeners = new Set<() => void>();

function set(next: FirstRun | null) {
  state = next;
  listeners.forEach((listener) => listener());
}

const change = (part: Partial<FirstRun>) => state && set({ ...state, ...part });

export function useFirstRun(): FirstRun | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => state,
  );
}

/** Reads it for the signed-in account. Offline it stays unknown, and nothing first-run shows. */
export async function loadFirstRun(userId: string): Promise<void> {
  if (state && state.userId !== userId) set(null);
  const { data } = await supabase
    .from('profiles')
    .select('id, onboarded_at, tour_done_at, tips_seen')
    .eq('id', userId)
    .maybeSingle();
  if (!data) return;
  set({ userId, onboarded: !!data.onboarded_at, tourDone: !!data.tour_done_at, tipsSeen: data.tips_seen ?? [] });
}

async function save(userId: string, fields: Record<string, unknown>): Promise<string | null> {
  const { data, error } = await supabase.from('profiles').update(fields).eq('id', userId).select('id');
  return error || data.length === 0 ? OFFLINE : null;
}

export type SetupData = {
  payAmount: number | null;
  payFrequency: PayFrequency;
  categories: { starter: Starter; budget: number }[];
  purchase: { amount: number; merchant: string; category: string } | null;
};

/** Ids picked up front, so trying again after a dropped connection can't add anything twice. */
export type SetupIds = { categories: Record<string, string>; purchase: string };

export function newSetupIds(starters: Starter[]): SetupIds {
  return { categories: Object.fromEntries(starters.map((s) => [s.name, newId()])), purchase: newId() };
}

/** Saves all the setup steps. Returns a message to show if it didn't work, or null. */
export async function finishSetup(userId: string, data: SetupData, ids: SetupIds): Promise<string | null> {
  try {
    const existing = orThrow<{ id: string; name: string }[]>(
      await supabase.from('categories').select('id, name').eq('kind', 'budget'),
    );
    const ours = new Set(Object.values(ids.categories));
    // Someone who already has categories (say, from the web app) keeps theirs.
    const keepTheirs = existing.some((c) => !ours.has(c.id));
    if (!keepTheirs) {
      const { error } = await supabase.from('categories').upsert(
        data.categories.map(({ starter: s, budget }, i) => ({
          id: ids.categories[s.name],
          name: s.name,
          icon: s.icon,
          color: s.color,
          monthly_budget: budget,
          sort_order: i,
        })),
      );
      if (error) return OFFLINE;
    }

    const bought = data.purchase;
    if (bought) {
      const categoryId = keepTheirs
        ? existing.find((c) => c.name.toLowerCase() === bought.category.toLowerCase())?.id
        : ids.categories[bought.category];
      if (!categoryId) return `You already have categories, and none is called ${bought.category}. Tap Later to finish.`;
      const { error } = await supabase.from('transactions').upsert({
        id: ids.purchase,
        amount: bought.amount,
        category_id: categoryId,
        merchant: bought.merchant.trim() || null,
        date: today(),
      });
      if (error) return OFFLINE;
    }
  } catch {
    return OFFLINE;
  }

  const problem = await save(userId, {
    ...(data.payAmount !== null && { pay_amount: data.payAmount, pay_frequency: data.payFrequency }),
    onboarded_at: new Date().toISOString(),
  });
  if (!problem) change({ onboarded: true });
  return problem;
}

// The rest take effect right away. If the save doesn't get through, the worst
// case is seeing it once more next time.

/** "Skip setup": straight to Home. */
export function skipSetup(userId: string) {
  change({ onboarded: true });
  void save(userId, { onboarded_at: new Date().toISOString() });
}

/** Finished or skipped the Home tour. */
export function finishTour() {
  if (!state) return;
  change({ tourDone: true });
  void save(state.userId, { tour_done_at: new Date().toISOString() });
}

/** Closed a one-time tip. */
export function dismissTip(id: TipId) {
  if (!state || state.tipsSeen.includes(id)) return;
  const tipsSeen = [...state.tipsSeen, id];
  change({ tipsSeen });
  void save(state.userId, { tips_seen: tipsSeen });
}

/** Shows the Home tour and every tip again. Returns a message if it didn't work, or null. */
export async function replayTour(userId: string): Promise<string | null> {
  const problem = await save(userId, { tour_done_at: null, tips_seen: [] });
  if (!problem) set({ userId, onboarded: true, tourDone: false, tipsSeen: [] });
  return problem;
}
