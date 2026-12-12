import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Keyboard, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { CategoryPicker } from '@/components/CategoryPicker';
import { DateField } from '@/components/DateField';
import {
  AmountCard,
  Field,
  FormBody,
  FormLoading,
  FormMessage,
  FormScreen,
  Input,
  LoadFailed,
  Toggle,
  useClose,
  useLoad,
} from '@/components/form';
import { InkBox, InkButton } from '@/components/ink';
import { ConfirmDialog, OverspendAlert, type Overspend } from '@/components/PennyDialogs';
import { currentMonth, monthStart, today } from '@/lib/dates';
import { newId } from '@/lib/id';
import { parseMoney } from '@/lib/money';
import { usePrefs } from '@/lib/prefs';
import {
  addPurchase,
  deletePurchase,
  getPurchase,
  getPurchaseOptions,
  receiptLink,
  updatePurchase,
  type ExistingPurchase,
  type PurchaseOptions,
} from '@/lib/purchase';
import { fonts, usePalette } from '@/lib/theme';

/** Add a purchase (`?month=` picks the starting month) or edit one (`?id=`). */
export default function Purchase() {
  const router = useRouter();
  const close = useClose();
  const { id, month } = useLocalSearchParams<{ id?: string; month?: string }>();
  const { data, failed, reload } = useLoad(
    useCallback(async () => {
      const existing = id ? await getPurchase(id) : undefined; // null = it's gone
      return { existing, options: await getPurchaseOptions(existing?.transaction.category_id) };
    }, [id]),
  );
  const defaultDate = month && month !== currentMonth() ? monthStart(month) : today();

  return (
    <FormScreen title={id ? 'Edit purchase' : 'Add purchase'}>
      {failed ? (
        <LoadFailed onRetry={reload} />
      ) : data?.existing === null ? (
        <FormMessage text="This purchase was already deleted." label="Go back" onPress={close} />
      ) : data && !id && data.options.categories.length === 0 ? (
        <FormMessage text="Add a category first." label="+ Category" onPress={() => router.push('/category')} />
      ) : id && !data ? (
        <FormLoading />
      ) : (
        // Adding shows right away so you can type while the categories load.
        <Form options={data?.options} existing={data?.existing} defaultDate={defaultDate} onDone={close} />
      )}
    </FormScreen>
  );
}

type FormProps = {
  options: PurchaseOptions | undefined;
  existing: ExistingPurchase | undefined;
  defaultDate: string;
  onDone: () => void;
};

function Form({ options, existing, defaultDate, onDone }: FormProps) {
  const p = usePalette();
  const router = useRouter();
  const { warnOver } = usePrefs();
  const old = existing?.transaction;
  const [id] = useState(() => old?.id ?? newId());
  const [amount, setAmount] = useState(old ? Math.abs(Number(old.amount)).toFixed(2) : '');
  const [categoryId, setCategoryId] = useState(old?.category_id ?? '');
  const [merchant, setMerchant] = useState(old?.merchant ?? '');
  const [date, setDate] = useState(old?.date ?? defaultDate);
  const [note, setNote] = useState(old?.note ?? '');
  const [refund, setRefund] = useState(old ? Number(old.amount) < 0 : false);
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [overspend, setOverspend] = useState<Overspend | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function save(overspendOk = false) {
    if (busy || !options) return;
    Keyboard.dismiss();
    const value = parseMoney(amount);
    if (!(value > 0)) return setError('Enter an amount.');
    if (value >= 10_000_000) return setError('That amount is too large.');
    if (!categoryId) return setError('Pick a category.');
    setError(null);

    // New purchases this month get a check-in from Penny before going over.
    const total = options.totals[categoryId];
    const thisMonth = date.startsWith(currentMonth());
    if (warnOver && !old && !overspendOk && !refund && thisMonth && total?.budget > 0 && total.spent + value > total.budget) {
      const category = options.categories.find((c) => c.id === categoryId)?.name ?? 'This category';
      setOverspend({ category, ...total, amount: value });
      return;
    }

    setBusy('save');
    const fields = {
      amount: refund ? -value : value,
      category_id: categoryId,
      date,
      merchant: merchant.trim() || null,
      note: note.trim() || null,
    };
    const problem = old ? await updatePurchase(id, fields) : await addPurchase(id, fields);
    setBusy(null);
    if (problem) setError(problem);
    else onDone();
  }

  async function remove() {
    setConfirmDelete(false);
    setBusy('delete');
    const problem = await deletePurchase(id);
    setBusy(null);
    if (problem) setError(problem);
    else onDone();
  }

  async function openReceipt(path: string) {
    const url = await receiptLink(path);
    if (url) Linking.openURL(url);
    else setError('Penny couldn’t open the receipt. Check your connection and try again.');
  }

  return (
    <>
      <FormBody
        saveLabel={old ? 'Save changes' : 'Add purchase'}
        onSave={() => save()}
        saving={busy === 'save'}
        disabled={!options || busy !== null}
        error={error}>
        {existing?.bill && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/bill', params: { id: existing.bill!.id } })}
            style={({ pressed }) => pressed && { opacity: 0.7 }}>
            <InkBox style={[styles.card, { gap: 2 }]}>
              <Text style={[styles.label, { color: p.ink }]}>
                🔁 {existing.bill.icon} {existing.bill.merchant} ›
              </Text>
              <Text style={[styles.small, { color: p.inkSoft }]}>
                A bill. Changes here only affect this payment. Tap to change the bill.
              </Text>
            </InkBox>
          </Pressable>
        )}

        {!old && options?.isPro && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Scan a receipt instead"
            onPress={() => router.push('/scan')}
            style={({ pressed }) => pressed && { opacity: 0.7 }}>
            <InkBox style={styles.scan}>
              <Text style={{ fontSize: 22 }}>📷</Text>
              <Text style={[styles.label, { color: p.ink, flex: 1 }]}>Scan a receipt instead</Text>
              <Text style={[styles.label, { color: p.inkSoft }]}>›</Text>
            </InkBox>
          </Pressable>
        )}

        <AmountCard value={amount} onChange={setAmount} autoFocus={!old} />

        <View style={{ gap: 8 }}>
          <Text style={[styles.label, { color: p.ink }]}>Category</Text>
          {options ? (
            <CategoryPicker
              categories={options.categories}
              groups={options.groups}
              value={categoryId}
              onChange={(next) => {
                Keyboard.dismiss();
                setCategoryId(next);
                setError(null);
              }}
            />
          ) : (
            <Text style={[styles.body, { color: p.inkSoft }]}>Getting your categories…</Text>
          )}
        </View>

        <InkBox style={styles.card}>
          <Field label="Store">
            <Input
              value={merchant}
              onChangeText={setMerchant}
              placeholder="Optional"
              accessibilityLabel="Store"
              autoCapitalize="words"
            />
          </Field>
          <Field label="Date">
            <DateField name="Date" value={date} onChange={setDate} />
          </Field>
          <Field label="Note">
            <Input value={note} onChangeText={setNote} placeholder="Optional" accessibilityLabel="Note" />
          </Field>
          <View style={styles.refund}>
            <Text style={[styles.body, { color: p.ink, flex: 1 }]}>This is a refund / return</Text>
            <Toggle label="This is a refund or return" value={refund} onChange={setRefund} />
          </View>
        </InkBox>

        {existing?.receiptPath && (
          <InkButton label="View receipt" kind="secondary" onPress={() => openReceipt(existing.receiptPath!)} />
        )}
        {old && (
          <InkButton
            label="Delete purchase"
            kind="danger"
            busy={busy === 'delete'}
            disabled={busy !== null}
            onPress={() => setConfirmDelete(true)}
          />
        )}
      </FormBody>

      {overspend && (
        <OverspendAlert
          info={overspend}
          onCancel={() => setOverspend(null)}
          onConfirm={() => {
            setOverspend(null);
            save(true);
          }}
        />
      )}
      {confirmDelete && (
        <ConfirmDialog
          message="Delete this purchase?"
          confirmLabel="Delete"
          onCancel={() => setConfirmDelete(false)}
          onConfirm={remove}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 14 },
  label: { fontFamily: fonts.hand, fontSize: 18, paddingHorizontal: 4 },
  body: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 21 },
  small: { fontFamily: fonts.bodyMedium, fontSize: 13, paddingHorizontal: 4 },
  scan: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 10 },
  refund: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
