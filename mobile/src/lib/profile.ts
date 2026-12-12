import { orThrow, supabase } from './supabase';
import type { Profile } from './types';

export type PayFields = Pick<Profile, 'pay_amount' | 'pay_frequency' | 'retirement_per_paycheck' | 'tax_per_paycheck'>;
export type Settings = PayFields & Pick<Profile, 'id' | 'is_pro' | 'monthly_budget'>;

export async function getSettings(): Promise<Settings> {
  return orThrow<Settings>(
    await supabase
      .from('profiles')
      .select('id, is_pro, monthly_budget, pay_amount, pay_frequency, retirement_per_paycheck, tax_per_paycheck')
      .single(),
  );
}

/** Saves to your profile. Returns a message to show if it didn't work, or null. */
export async function saveSettings(
  id: string,
  fields: PayFields | Pick<Profile, 'monthly_budget'>,
): Promise<string | null> {
  const { data, error } = await supabase.from('profiles').update(fields).eq('id', id).select('id');
  return error || data.length === 0 ? 'Penny couldn’t save that. Check your connection and try again.' : null;
}
