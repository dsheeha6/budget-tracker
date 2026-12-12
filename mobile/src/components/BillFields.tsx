import { StyleSheet, Text, View } from 'react-native';

import { DateField } from '@/components/DateField';
import { Field, Input, SelectField } from '@/components/form';
import type { Schedule } from '@/lib/plan';
import { presetFor, REPEAT_PRESETS } from '@/lib/recurring';
import { fonts, usePalette } from '@/lib/theme';
import type { RecurringTransaction, RepeatUnit } from '@/lib/types';

/** When a bill comes out, as it sits in the form. */
export type ScheduleDraft = { next: string; preset: string; every: string; unit: RepeatUnit; end: string };

export function scheduleDraft(next: string, bill?: RecurringTransaction): ScheduleDraft {
  return bill
    ? {
        next: bill.next_date,
        preset: presetFor(bill.every, bill.unit),
        every: String(bill.every),
        unit: bill.unit,
        end: bill.end_date ?? '',
      }
    : { next, preset: 'monthly', every: '1', unit: 'month', end: '' };
}

/** The schedule to save, or what's wrong with it. */
export function readSchedule(draft: ScheduleDraft): Schedule | string {
  const preset = REPEAT_PRESETS.find((p) => p.key === draft.preset);
  const every = preset ? preset.every : Number(draft.every);
  if (!Number.isInteger(every) || every < 1 || every > 60) return 'Repeat every 1 to 60.';
  if (draft.end && draft.end < draft.next) return 'The end date is before the next date.';
  return { next_date: draft.next, every, unit: preset ? preset.unit : draft.unit, end_date: draft.end || null };
}

type Props = {
  draft: ScheduleDraft;
  onChange: (draft: ScheduleDraft) => void;
  label: string;
  hint?: string;
  /** Offer an end date. */
  ends?: boolean;
};

/** Goes with a new bill's first date. */
export const NEW_BILL_DATE = {
  label: 'Next payment date',
  hint: 'The next one that hasn’t happened yet. A past date adds every payment since then.',
};

/** Next date, how often, and an optional end. */
export function ScheduleFields({ draft, onChange, label, hint, ends = true }: Props) {
  const p = usePalette();
  const set = (change: Partial<ScheduleDraft>) => onChange({ ...draft, ...change });
  return (
    <>
      <Field label={label} hint={hint}>
        <DateField name={label} value={draft.next} onChange={(next) => set({ next })} />
      </Field>
      <SelectField
        label="Repeats"
        value={draft.preset}
        onChange={(preset) => set({ preset })}
        options={[
          ...REPEAT_PRESETS.map((r) => ({ value: r.key as string, label: r.label as string })),
          { value: 'custom', label: 'Custom…' },
        ]}
      />
      {draft.preset === 'custom' && (
        <>
          <View style={styles.every}>
            <Text style={[styles.word, { color: p.inkSoft }]}>Every</Text>
            <Input
              value={draft.every}
              onChangeText={(text) => set({ every: text.replace(/\D/g, '').slice(0, 2) })}
              keyboardType="number-pad"
              selectTextOnFocus
              accessibilityLabel="How many"
              style={{ width: 72, textAlign: 'center' }}
            />
          </View>
          <SelectField
            label="Weeks, months or years"
            value={draft.unit}
            onChange={(unit) => set({ unit: unit as RepeatUnit })}
            options={[
              { value: 'week', label: 'weeks' },
              { value: 'month', label: 'months' },
              { value: 'year', label: 'years' },
            ]}
          />
        </>
      )}
      {ends && (
        <Field label="Ends">
          <DateField
            name="Ends"
            value={draft.end}
            onChange={(end) => set({ end })}
            empty="Never"
            onClear={() => set({ end: '' })}
          />
        </Field>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  every: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  word: { fontFamily: fonts.bodyMedium, fontSize: 16 },
});
