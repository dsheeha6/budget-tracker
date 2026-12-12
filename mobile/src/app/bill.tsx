import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text } from 'react-native';

import { NEW_BILL_DATE, readSchedule, scheduleDraft, ScheduleFields } from '@/components/BillFields';
import {
  AmountCard,
  Field,
  FormBody,
  FormLoading,
  FormMessage,
  FormScreen,
  IconNameFields,
  Input,
  LoadFailed,
  SelectField,
  useClose,
  useLoad,
} from '@/components/form';
import { InkBox, InkButton } from '@/components/ink';
import { ConfirmDialog } from '@/components/PennyDialogs';
import { today } from '@/lib/dates';
import { newId } from '@/lib/id';
import { parseMoney } from '@/lib/money';
import { addBill, deleteBill, getBill, setBillPaused, updateBill } from '@/lib/plan';
import { fonts, usePalette } from '@/lib/theme';
import type { CategoryGroup, RecurringTransaction } from '@/lib/types';

/** Add a bill or subscription, or edit one (`?id=`). */
export default function BillScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const close = useClose();
  const { data, failed, reload } = useLoad(useCallback(() => getBill(id), [id]));
  return (
    <FormScreen title={id ? 'Edit bill' : 'Add bill'}>
      {failed ? (
        <LoadFailed onRetry={reload} />
      ) : !data ? (
        <FormLoading />
      ) : id && !data.bill ? (
        <FormMessage text="This bill was already deleted." label="Go back" onPress={close} />
      ) : (
        <Form bill={data.bill ?? undefined} groups={data.groups} onDone={close} />
      )}
    </FormScreen>
  );
}

type FormProps = { bill: RecurringTransaction | undefined; groups: CategoryGroup[]; onDone: () => void };

function Form({ bill, groups, onDone }: FormProps) {
  const p = usePalette();
  const router = useRouter();
  const [id] = useState(() => bill?.id ?? newId());
  const [amount, setAmount] = useState(bill ? Number(bill.amount).toFixed(2) : '');
  const [icon, setIcon] = useState(bill?.icon ?? '🔁');
  const [name, setName] = useState(bill?.merchant ?? '');
  const [groupId, setGroupId] = useState(bill?.group_id ?? '');
  const [schedule, setSchedule] = useState(() => scheduleDraft(today(), bill));
  const [note, setNote] = useState(bill?.note ?? '');
  const [busy, setBusy] = useState<'save' | 'pause' | 'delete' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function run(kind: 'save' | 'pause' | 'delete', action: () => Promise<string | null>) {
    if (busy) return;
    setError(null);
    setBusy(kind);
    const problem = await action();
    setBusy(null);
    if (problem) setError(problem);
    else onDone();
  }

  function save() {
    Keyboard.dismiss();
    const value = parseMoney(amount);
    const when = readSchedule(schedule);
    if (!(value > 0)) return setError('Enter an amount.');
    if (value >= 10_000_000) return setError('That amount is too large.');
    if (!name.trim()) return setError('Give the bill a name.');
    if (typeof when === 'string') return setError(when);
    const fields = {
      ...when,
      amount: value,
      merchant: name.trim(),
      icon: icon.trim() || '🔁',
      group_id: groups.some((g) => g.id === groupId) ? groupId : null,
      note: note.trim() || null,
    };
    run('save', () => (bill ? updateBill(id, fields) : addBill(id, fields)));
  }

  return (
    <>
      <FormBody
        saveLabel={bill ? 'Save changes' : 'Add bill'}
        onSave={save}
        saving={busy === 'save'}
        disabled={busy !== null}
        error={error}>
        {bill?.paused && (
          <InkBox fill={p.yellowTint} style={styles.paused}>
            <Text style={[styles.body, { color: p.ink }]}>⏸ Paused. Nothing is added until you resume it.</Text>
          </InkBox>
        )}
        <AmountCard value={amount} onChange={setAmount} autoFocus={!bill} />
        <InkBox style={styles.card}>
          <IconNameFields icon={icon} onIcon={setIcon} name={name} onName={setName} placeholder="Rent, Spotify…" />
          <SelectField
            label="Folder"
            value={groupId}
            onChange={setGroupId}
            options={[
              { value: '', label: 'No folder' },
              ...groups.map((g) => ({ value: g.id, label: `${g.icon} ${g.name}` })),
            ]}
          />
          <Pressable accessibilityRole="button" onPress={() => router.push('/folder')} hitSlop={10}>
            <Text style={[styles.link, { color: p.blue }]}>+ New folder</Text>
          </Pressable>
          <ScheduleFields draft={schedule} onChange={setSchedule} {...(bill ? { label: 'Next date' } : NEW_BILL_DATE)} />
          <Field label="Note">
            <Input value={note} onChangeText={setNote} placeholder="Optional" accessibilityLabel="Note" />
          </Field>
        </InkBox>
        {bill && (
          <>
            <InkButton
              label={bill.paused ? 'Resume bill' : 'Pause bill'}
              kind="secondary"
              busy={busy === 'pause'}
              disabled={busy !== null}
              onPress={() => run('pause', () => setBillPaused(id, !bill.paused))}
            />
            <InkButton
              label="Delete bill"
              kind="danger"
              busy={busy === 'delete'}
              disabled={busy !== null}
              onPress={() => setConfirmDelete(true)}
            />
          </>
        )}
      </FormBody>
      {confirmDelete && (
        <ConfirmDialog
          message="Delete this bill? Payments already added stay in your spending."
          confirmLabel="Delete"
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => {
            setConfirmDelete(false);
            run('delete', () => deleteBill(id));
          }}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 14 },
  paused: { padding: 14 },
  body: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20 },
  link: { fontFamily: fonts.bodyBold, fontSize: 14 },
});
