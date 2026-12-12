import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Bob } from '@/components/Bob';
import { CategoryPicker } from '@/components/CategoryPicker';
import { DateField } from '@/components/DateField';
import { InkBox, InkButton, Paper } from '@/components/ink';
import { Penny } from '@/components/Penny';
import { ConfirmDialog, OverspendAlert, type Overspend } from '@/components/PennyDialogs';
import { currentMonth, monthStart, today } from '@/lib/dates';
import { parseMoney } from '@/lib/money';
import {
  addPurchase,
  deletePurchase,
  getPurchase,
  getPurchaseOptions,
  newId,
  receiptLink,
  updatePurchase,
  type ExistingPurchase,
  type PurchaseOptions,
} from '@/lib/purchase';
import { fonts, usePalette } from '@/lib/theme';

/** Add a purchase (`?month=` picks the starting month) or edit one (`?id=`). */
export default function Purchase() {
  const p = usePalette();
  const router = useRouter();
  const { id, month } = useLocalSearchParams<{ id?: string; month?: string }>();
  const [options, setOptions] = useState<PurchaseOptions>();
  const [existing, setExisting] = useState<ExistingPurchase | null>(); // null = it's gone
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const found = id ? await getPurchase(id) : undefined;
      setOptions(await getPurchaseOptions(found?.transaction.category_id));
      setExisting(found);
    } catch {
      setFailed(true);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/spending'));
  const defaultDate = month && month !== currentMonth() ? monthStart(month) : today();

  return (
    <Paper>
      <SafeAreaView style={styles.fill}>
        <View style={styles.header}>
          <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} style={styles.back}>
            <Text style={[styles.backMark, { color: p.inkSoft }]}>‹</Text>
          </Pressable>
          <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>
            {id ? 'Edit purchase' : 'Add purchase'}
          </Text>
        </View>
        {failed ? (
          <Message text="Penny couldn’t load this. Check your connection." label="Try again" onPress={load} />
        ) : existing === null ? (
          <Message text="This purchase was already deleted." label="Go back" onPress={close} />
        ) : options?.categories.length === 0 ? (
          <Message text="Add a category on the web app first, then come back." label="Go back" onPress={close} />
        ) : id && !existing ? (
          <View style={styles.center}>
            <Bob>
              <Penny size={110} />
            </Bob>
          </View>
        ) : (
          // Adding shows right away so you can type while the categories load.
          <Form options={options} existing={existing} defaultDate={defaultDate} onDone={close} />
        )}
      </SafeAreaView>
    </Paper>
  );
}

function Message({ text, label, onPress }: { text: string; label: string; onPress: () => void }) {
  const p = usePalette();
  return (
    <View style={styles.page}>
      <InkBox style={styles.card}>
        <Text style={[styles.body, { color: p.ink }]}>{text}</Text>
        <InkButton label={label} kind="secondary" onPress={onPress} />
      </InkBox>
    </View>
  );
}

// Keeps digits and one decimal point with up to two places. Some phones show a
// comma on the number pad instead of a point, so a lone comma counts as one.
function cleanAmount(text: string): string {
  const plain = text.includes('.') ? text.replace(/,/g, '') : text.replace(',', '.');
  const [whole, ...rest] = plain.replace(/[^\d.]/g, '').split('.');
  return rest.length > 0 ? `${whole}.${rest.join('').slice(0, 2)}` : whole;
}

type FormProps = {
  options: PurchaseOptions | undefined;
  existing: ExistingPurchase | undefined;
  defaultDate: string;
  onDone: () => void;
};

function Form({ options, existing, defaultDate, onDone }: FormProps) {
  const p = usePalette();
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
    if (!old && !overspendOk && !refund && thisMonth && total?.budget > 0 && total.spent + value > total.budget) {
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

  const input = [styles.input, { color: p.ink, backgroundColor: p.card, borderColor: p.ink }];

  return (
    <KeyboardAvoidingView style={styles.fill} behavior="padding">
      <ScrollView style={styles.fill} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        {existing?.bill && (
          <InkBox style={[styles.card, { gap: 2 }]}>
            <Text style={[styles.label, { color: p.ink }]}>
              🔁 {existing.bill.icon} {existing.bill.merchant}
            </Text>
            <Text style={[styles.small, { color: p.inkSoft }]}>A bill. Changes here only affect this payment.</Text>
          </InkBox>
        )}

        <InkBox radius={24} style={styles.amountCard}>
          <Text style={[styles.dollar, { color: p.inkSoft }]}>$</Text>
          <TextInput
            style={[styles.amount, { color: p.ink }]}
            value={amount}
            onChangeText={(text) => setAmount(cleanAmount(text))}
            placeholder="0.00"
            placeholderTextColor={p.inkFaint}
            accessibilityLabel="Amount"
            autoFocus={!old}
            keyboardType="decimal-pad"
            maxFontSizeMultiplier={1.2}
            maxLength={10}
          />
        </InkBox>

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
          <View style={styles.field}>
            <Text style={[styles.fieldLabel, { color: p.inkSoft }]}>Store</Text>
            <TextInput
              style={input}
              value={merchant}
              onChangeText={setMerchant}
              placeholder="Optional"
              placeholderTextColor={p.inkFaint}
              accessibilityLabel="Store"
              autoCapitalize="words"
              returnKeyType="done"
            />
          </View>
          <View style={styles.field}>
            <Text style={[styles.fieldLabel, { color: p.inkSoft }]}>Date</Text>
            <DateField value={date} onChange={setDate} />
          </View>
          <View style={styles.field}>
            <Text style={[styles.fieldLabel, { color: p.inkSoft }]}>Note</Text>
            <TextInput
              style={input}
              value={note}
              onChangeText={setNote}
              placeholder="Optional"
              placeholderTextColor={p.inkFaint}
              accessibilityLabel="Note"
              returnKeyType="done"
            />
          </View>
          <View style={styles.refund}>
            <Text style={[styles.body, { color: p.ink, flex: 1 }]}>This is a refund / return</Text>
            <Switch
              value={refund}
              onValueChange={setRefund}
              accessibilityLabel="This is a refund or return"
              trackColor={{ true: p.blue, false: p.line }}
              thumbColor={p.card}
              ios_backgroundColor={p.line}
            />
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
      </ScrollView>

      <View style={[styles.footer, { borderColor: p.line, backgroundColor: p.paper }]}>
        {error && (
          <Text accessibilityLiveRegion="polite" style={[styles.error, { color: p.red }]}>
            {error}
          </Text>
        )}
        <InkButton
          label={old ? 'Save changes' : 'Add purchase'}
          busy={busy === 'save'}
          disabled={!options || busy !== null}
          onPress={() => save()}
        />
      </View>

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
    </KeyboardAvoidingView>
  );
}

const column = { width: '100%', maxWidth: 480, alignSelf: 'center' } as const;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { ...column, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingTop: 8 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  backMark: { fontFamily: fonts.body, fontSize: 34, lineHeight: 40 },
  title: { fontFamily: fonts.hand, fontSize: 26, flexShrink: 1 },
  page: { ...column, padding: 16, gap: 18 },
  center: { flex: 1, alignItems: 'center', paddingTop: 100 },
  card: { padding: 16, gap: 14 },
  amountCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10 },
  dollar: { fontFamily: fonts.bodyMedium, fontSize: 34 },
  amount: { fontFamily: fonts.bodyBold, fontSize: 46, minWidth: 150, textAlign: 'center', letterSpacing: -1 },
  label: { fontFamily: fonts.hand, fontSize: 18, paddingHorizontal: 4 },
  body: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 21 },
  small: { fontFamily: fonts.bodyMedium, fontSize: 13, paddingHorizontal: 4 },
  field: { gap: 5 },
  fieldLabel: { fontFamily: fonts.bodyBold, fontSize: 14 },
  input: { borderWidth: 2, borderRadius: 14, paddingHorizontal: 14, minHeight: 48, fontFamily: fonts.body, fontSize: 16 },
  refund: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  footer: { ...column, borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, gap: 8 },
  error: { fontFamily: fonts.bodyBold, fontSize: 14 },
});
