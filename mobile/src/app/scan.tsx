import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Image, Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Bob } from '@/components/Bob';
import { CategoryPicker } from '@/components/CategoryPicker';
import { DateField } from '@/components/DateField';
import {
  AmountCard,
  FormBody,
  FormLoading,
  FormMessage,
  FormScreen,
  Input,
  LoadFailed,
  SelectField,
  useClose,
  useLoad,
} from '@/components/form';
import { InkBox, InkButton } from '@/components/ink';
import { Penny } from '@/components/Penny';
import { today } from '@/lib/dates';
import { money, parseMoney } from '@/lib/money';
import { getPurchaseOptions, type PurchaseOptions } from '@/lib/purchase';
import { purchasesFor, saveReceipt, scanReceipt, type Photo, type Scan } from '@/lib/scan';
import { fonts, usePalette } from '@/lib/theme';
import type { Category, CategoryGroup } from '@/lib/types';

/** Photo, then Penny reads it, then you check it. Nothing is saved until the last step. */
export default function ScanReceipt() {
  const router = useRouter();
  const close = useClose();
  const { data, failed, reload } = useLoad(useCallback(() => getPurchaseOptions(), []));
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [scan, setScan] = useState<Scan | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function pick(from: 'camera' | 'library') {
    setError(null);
    let result: ImagePicker.ImagePickerResult;
    try {
      if (from === 'camera') {
        const { granted } = await ImagePicker.requestCameraPermissionsAsync();
        if (!granted) return setError('Penny needs the camera for that. Turn it on in your phone’s settings, or choose a photo.');
        result = await ImagePicker.launchCameraAsync();
      } else {
        result = await ImagePicker.launchImageLibraryAsync();
      }
    } catch {
      return setError('Penny couldn’t open that. Try the other button.');
    }
    if (result.canceled) return;
    const next = result.assets[0];
    setPhoto(next);
    const outcome = await scanReceipt(next);
    if ('error' in outcome) {
      setPhoto(null);
      setError(outcome.error);
    } else {
      setScan(outcome.scan);
    }
  }

  return (
    <FormScreen title="Scan receipt">
      {failed ? (
        <LoadFailed onRetry={reload} />
      ) : !data ? (
        <FormLoading />
      ) : !data.isPro ? (
        <FormMessage
          text="Scanning is part of Pro. Penny reads the store, items and total from a photo."
          label="Go back"
          onPress={close}
        />
      ) : data.categories.length === 0 ? (
        <FormMessage text="Add a category first." label="+ Category" onPress={() => router.push('/category')} />
      ) : scan && photo ? (
        <Review
          key={scan.receiptId}
          scan={scan}
          photo={photo}
          options={data}
          onRetake={() => {
            setScan(null);
            setPhoto(null);
          }}
          onDone={() => (router.canDismiss() ? router.dismissAll() : router.replace('/spending'))}
        />
      ) : photo ? (
        <Reading photo={photo} />
      ) : (
        <Pick onPick={pick} error={error} />
      )}
    </FormScreen>
  );
}

function Pick({ onPick, error }: { onPick: (from: 'camera' | 'library') => void; error: string | null }) {
  const p = usePalette();
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <InkBox radius={24} style={styles.card}>
        <View style={{ alignItems: 'center' }}>
          <Penny size={110} />
        </View>
        <Text style={[styles.note, { color: p.blue }]}>snap it and I’ll read it for you!</Text>
        <Text style={[styles.body, { color: p.inkSoft, textAlign: 'center' }]}>
          The store, date, items and total get filled in. You check everything before it’s saved.
        </Text>
        <InkButton label="Take a photo" onPress={() => onPick('camera')} />
        <InkButton label="Choose from photos" kind="secondary" onPress={() => onPick('library')} />
      </InkBox>
      {error && (
        <InkBox fill={p.redTint} style={styles.card}>
          <Text accessibilityLiveRegion="polite" style={[styles.body, { color: p.ink }]}>
            {error}
          </Text>
        </InkBox>
      )}
    </ScrollView>
  );
}

function Reading({ photo }: { photo: Photo }) {
  const p = usePalette();
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <InkBox radius={24} style={[styles.card, { alignItems: 'center' }]}>
        <Image
          source={{ uri: photo.uri }}
          accessibilityLabel="Your receipt"
          resizeMode="cover"
          style={[styles.photo, { borderColor: p.ink }]}
        />
        <Bob>
          <Penny size={90} />
        </Bob>
        <View accessibilityLiveRegion="polite" style={{ gap: 2 }}>
          <Text style={[styles.heading, { color: p.ink, textAlign: 'center' }]}>Penny’s reading your receipt…</Text>
          <Text style={[styles.body, { color: p.inkSoft, textAlign: 'center' }]}>This usually takes 10–20 seconds.</Text>
        </View>
      </InkBox>
    </ScrollView>
  );
}

type Row = { key: number; name: string; price: string; categoryId: string };

type ReviewProps = {
  scan: Scan;
  photo: Photo;
  options: PurchaseOptions;
  onRetake: () => void;
  onDone: () => void;
};

function Review({ scan, photo, options, onRetake, onDone }: ReviewProps) {
  const p = usePalette();
  const { categories, groups } = options;
  const [merchant, setMerchant] = useState(scan.merchant);
  const [date, setDate] = useState(scan.date ?? today());
  const [total, setTotal] = useState(scan.total > 0 ? scan.total.toFixed(2) : '');
  const [split, setSplit] = useState(false);
  const [categoryId, setCategoryId] = useState(scan.suggestedCategoryId ?? '');
  const [rows, setRows] = useState<Row[]>(() =>
    scan.items.map((item, key) => ({
      key,
      name: item.name,
      price: item.price.toFixed(2),
      categoryId: item.categoryId ?? scan.suggestedCategoryId ?? '',
    })),
  );
  const nextKey = useRef(scan.items.length);
  const purchaseIds = useRef(new Map<string, string>());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filled = rows.filter((r) => r.name.trim() !== '' || r.price.trim() !== '');
  const items = filled
    .filter((r) => r.name.trim() !== '' && !Number.isNaN(parseMoney(r.price)))
    .map((r) => ({ name: r.name.trim(), price: parseMoney(r.price), categoryId: r.categoryId || null }));
  const charged = parseMoney(total);
  const itemsSum = items.reduce((sum, i) => sum + i.price, 0);
  const off = items.length > 0 && charged > 0 && Math.abs(itemsSum + scan.tax - charged) > 0.05;
  const receipt = { merchant: merchant.trim() || null, date, total: charged, items };
  const shares = split && charged > 0 ? purchasesFor({ ...receipt, categoryId: null }) : [];

  const change = (key: number, fields: Partial<Row>) =>
    setRows((old) => old.map((r) => (r.key === key ? { ...r, ...fields } : r)));

  async function save() {
    if (busy) return;
    Keyboard.dismiss();
    if (!(charged > 0)) return setError('Enter the receipt total.');
    if (charged > 1_000_000) return setError('That total is too large.');
    if (items.length < filled.length) return setError('Every item needs a name and a price.');
    if (!split && !categoryId) return setError('Pick a category.');
    if (split && items.length === 0) return setError('Add at least one item to split.');
    if (split && items.some((i) => !i.categoryId)) return setError('Pick a category for every item.');
    if (split && shares.length === 0) return setError('Those items add up to nothing. Check the prices.');
    setError(null);
    setBusy(true);
    const problem = await saveReceipt(
      scan.receiptId,
      { ...receipt, categoryId: split ? null : categoryId },
      purchaseIds.current,
    );
    setBusy(false);
    if (problem) setError(problem);
    else onDone();
  }

  return (
    <FormBody
      saveLabel={split && shares.length > 1 ? `Save ${shares.length} purchases` : 'Save purchase'}
      onSave={save}
      saving={busy}
      error={error}>
      {!scan.isReceipt && (
        <InkBox fill={p.yellowTint} style={styles.card}>
          <Text style={[styles.body, { color: p.ink }]}>
            This doesn’t look like a receipt. You can still fill it in below, or retake the photo.
          </Text>
        </InkBox>
      )}

      <AmountCard
        label="Total charged"
        value={total}
        onChange={setTotal}
        hint={scan.tax !== 0 ? `Includes ${money(scan.tax)} tax` : undefined}
      />

      <InkBox style={[styles.card, { flexDirection: 'row' }]}>
        <Image
          source={{ uri: photo.uri }}
          accessibilityLabel="Your receipt"
          resizeMode="cover"
          style={[styles.thumb, { borderColor: p.ink }]}
        />
        <View style={{ flex: 1, gap: 10 }}>
          <Input
            value={merchant}
            onChangeText={setMerchant}
            placeholder="Store"
            accessibilityLabel="Store"
            autoCapitalize="words"
            maxLength={100}
          />
          <DateField name="Date" value={date} onChange={setDate} />
        </View>
      </InkBox>

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Choice label="One purchase" picked={!split} onPress={() => setSplit(false)} />
        <Choice label="Split by category" picked={split} onPress={() => setSplit(true)} />
      </View>

      {!split && (
        <View style={{ gap: 8 }}>
          <Text style={[styles.heading, { color: p.ink }]}>Category</Text>
          <CategoryPicker
            categories={categories}
            groups={groups}
            value={categoryId}
            onChange={(id) => {
              setCategoryId(id);
              setError(null);
            }}
          />
        </View>
      )}

      {shares.length > 0 && (
        <InkBox style={[styles.card, { gap: 6 }]}>
          <Text style={[styles.heading, { color: p.ink }]}>Will be saved as</Text>
          {shares.map((share) => {
            const c = categories.find((category) => category.id === share.categoryId);
            return (
              <View key={share.categoryId} style={styles.share}>
                <Text numberOfLines={1} style={[styles.shareName, { color: p.ink }]}>
                  {c?.icon} {c?.name}
                </Text>
                <Text style={[styles.shareAmount, { color: p.ink }]}>{money(share.amount)}</Text>
              </View>
            );
          })}
          {Math.abs(itemsSum - charged) > 0.004 && (
            <Text style={[styles.small, { color: p.inkSoft }]}>
              Tax and other charges ({money(charged - itemsSum)}) are spread across categories by amount.
            </Text>
          )}
        </InkBox>
      )}

      <InkBox style={styles.card}>
        <Text style={[styles.heading, { color: p.ink }]}>Items{rows.length > 0 ? ` (${rows.length})` : ''}</Text>
        {rows.map((row) => (
          <View key={row.key} style={[styles.item, { borderColor: p.line }]}>
            <View style={styles.itemRow}>
              <Input
                value={row.name}
                onChangeText={(name) => change(row.key, { name })}
                placeholder="Item"
                accessibilityLabel="Item name"
                maxLength={200}
                style={{ flex: 1 }}
              />
              {/* A coupon is an item with a minus price, so this needs a keyboard with one. */}
              <Input
                value={row.price}
                onChangeText={(price) => change(row.key, { price })}
                placeholder="0.00"
                accessibilityLabel={`Price of ${row.name || 'item'}`}
                keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'numeric'}
                maxLength={10}
                style={{ width: 88, textAlign: 'right' }}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${row.name || 'item'}`}
                onPress={() => setRows((old) => old.filter((r) => r.key !== row.key))}
                style={styles.remove}>
                <Text style={[styles.removeMark, { color: p.inkSoft }]}>×</Text>
              </Pressable>
            </View>
            {split && (
              <SelectField
                label="Category"
                value={row.categoryId}
                placeholder="Pick a category"
                options={categoryOptions(categories, groups)}
                onChange={(id) => {
                  change(row.key, { categoryId: id });
                  setError(null);
                }}
              />
            )}
          </View>
        ))}
        <Pressable
          accessibilityRole="button"
          onPress={() => setRows([...rows, { key: nextKey.current++, name: '', price: '', categoryId }])}
          style={styles.add}>
          <Text style={[styles.addLabel, { color: p.blue }]}>+ Add item</Text>
        </Pressable>
        {off && (
          <Text style={[styles.small, { color: p.red }]}>
            Items{scan.tax ? ' + tax' : ''} add up to {money(itemsSum + scan.tax)}, not {money(charged)}. Worth a quick
            check.
          </Text>
        )}
      </InkBox>

      <InkButton label="Retake photo" kind="secondary" disabled={busy} onPress={onRetake} />
    </FormBody>
  );
}

// Loose categories first, then each folder's, with the folder's name after.
function categoryOptions(categories: Category[], groups: CategoryGroup[]) {
  const folderOf = (c: Category) => {
    const main = c.parent_id ? categories.find((m) => m.id === c.parent_id) : c;
    return groups.find((g) => g.id === main?.group_id);
  };
  return [undefined, ...groups].flatMap((group) =>
    categories
      .filter((c) => folderOf(c) === group)
      .map((c) => ({ value: c.id, label: `${c.icon} ${c.name}${group ? ` · ${group.name}` : ''}` })),
  );
}

// Same inked pills as the Spending filters: the chosen one is filled and pressed in.
function Choice({ label, picked, onPress }: { label: string; picked: boolean; onPress: () => void }) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: picked }}
      onPress={onPress}
      style={[{ flex: 1 }, picked && { transform: [{ translateX: 2 }, { translateY: 2 }] }]}>
      <InkBox fill={picked ? p.blue : p.card} radius={22} strokeWidth={2} shadow={picked ? 0 : 2} style={styles.choice}>
        <Text
          numberOfLines={1}
          maxFontSizeMultiplier={1.2}
          style={[styles.choiceLabel, { color: picked ? p.onAccent : p.ink }]}>
          {label}
        </Text>
      </InkBox>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: 480, alignSelf: 'center', padding: 16, gap: 18 },
  card: { padding: 16, gap: 12 },
  heading: { fontFamily: fonts.hand, fontSize: 18 },
  body: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 21 },
  small: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18 },
  note: { fontFamily: fonts.note, fontSize: 26, lineHeight: 30, alignSelf: 'stretch', textAlign: 'center' },
  photo: { width: 160, height: 220, borderWidth: 2, borderRadius: 10, transform: [{ rotate: '-2deg' }], opacity: 0.75 },
  thumb: { width: 72, height: 106, borderWidth: 2, borderRadius: 10 },
  choice: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  choiceLabel: { fontFamily: fonts.hand, fontSize: 15 },
  share: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  shareName: { fontFamily: fonts.hand, fontSize: 15, flexShrink: 1 },
  shareAmount: { fontFamily: fonts.bodyBold, fontSize: 15 },
  item: { gap: 8, borderBottomWidth: 1, paddingBottom: 12 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  remove: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  removeMark: { fontFamily: fonts.body, fontSize: 24, lineHeight: 30 },
  add: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  addLabel: { fontFamily: fonts.hand, fontSize: 16 },
});
