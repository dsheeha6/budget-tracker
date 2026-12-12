import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Bob } from '@/components/Bob';
import { InkBox, InkButton, Paper } from '@/components/ink';
import { Penny } from '@/components/Penny';
import { addMonths, currentMonth, monthLabel } from '@/lib/dates';
import { fonts, usePalette } from '@/lib/theme';
import type { MonthData } from '@/lib/useMonth';

type Props<T> = {
  header: ReactNode;
  month: string;
  onMonth: (month: string) => void;
  result: MonthData<T>;
  children: (data: T) => ReactNode;
  /** The floating "+ Purchase" button. */
  addPurchase?: boolean;
};

/** A tab that shows one month at a time: header, month arrows, then the month's cards. */
export function MonthScreen<T>({ header, month, onMonth, result, children, addPurchase = true }: Props<T>) {
  const p = usePalette();
  const router = useRouter();
  const { data, failed, reload } = result;
  const [pulling, setPulling] = useState(false);

  async function pull() {
    setPulling(true);
    await reload();
    setPulling(false);
  }

  return (
    <Paper>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.page}
          refreshControl={
            <RefreshControl refreshing={pulling} onRefresh={pull} tintColor={p.inkSoft} colors={[p.blue]} />
          }>
          {header}
          <MonthSwitcher month={month} onChange={onMonth} />
          {failed && <LoadError stale={data !== undefined} onRetry={reload} />}
          {data !== undefined ? children(data) : !failed && <Loading />}
        </ScrollView>
        {addPurchase && (
          <View style={styles.add}>
            <InkButton
              label="+ Purchase"
              onPress={() => router.push({ pathname: '/purchase', params: { month } })}
            />
          </View>
        )}
      </SafeAreaView>
    </Paper>
  );
}

// ‹ December 2026 ›
function MonthSwitcher({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  const p = usePalette();
  const arrow = (label: string, delta: number, mark: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => onChange(addMonths(month, delta))}
      style={({ pressed }) => [styles.arrow, pressed && { backgroundColor: p.line }]}>
      <Text style={[styles.arrowMark, { color: p.inkSoft }]}>{mark}</Text>
    </Pressable>
  );
  return (
    <View style={styles.switcher}>
      {arrow('Previous month', -1, '‹')}
      <View style={{ alignItems: 'center' }}>
        <Text style={[styles.month, { color: p.ink }]}>{monthLabel(month)}</Text>
        {month !== currentMonth() && (
          <Pressable accessibilityRole="button" hitSlop={10} onPress={() => onChange(currentMonth())}>
            <Text style={[styles.back, { color: p.blue }]}>Back to this month</Text>
          </Pressable>
        )}
      </View>
      {arrow('Next month', 1, '›')}
    </View>
  );
}

function Loading() {
  const p = usePalette();
  return (
    <View style={styles.loading}>
      <Bob>
        <Penny size={120} />
      </Bob>
      <Text style={[styles.note, { color: p.inkSoft }]}>counting your pennies…</Text>
    </View>
  );
}

function LoadError({ stale, onRetry }: { stale: boolean; onRetry: () => Promise<void> }) {
  const p = usePalette();
  const [busy, setBusy] = useState(false);

  async function retry() {
    setBusy(true);
    await onRetry();
    setBusy(false);
  }

  return (
    <InkBox fill={p.redTint} style={styles.error}>
      <Text style={[styles.heading, { color: p.ink }]}>Penny couldn’t load your budget</Text>
      <Text style={[styles.body, { color: p.ink }]}>
        {stale ? 'These are the last numbers she has. ' : ''}Check your connection and try again.
      </Text>
      <InkButton label="Try again" kind="secondary" busy={busy} onPress={retry} />
    </InkBox>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 92, gap: 14, width: '100%', maxWidth: 480, alignSelf: 'center' },
  add: { position: 'absolute', right: 16, bottom: 14 },
  switcher: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  arrowMark: { fontFamily: fonts.body, fontSize: 32, lineHeight: 38 },
  month: { fontFamily: fonts.bodyBold, fontSize: 18 },
  back: { fontFamily: fonts.bodyMedium, fontSize: 13 },
  loading: { alignItems: 'center', gap: 12, paddingTop: 80 },
  note: { fontFamily: fonts.note, fontSize: 26, lineHeight: 30, alignSelf: 'stretch', textAlign: 'center' },
  error: { padding: 16, gap: 12 },
  heading: { fontFamily: fonts.hand, fontSize: 18 },
  body: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20 },
});
