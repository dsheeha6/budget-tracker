import { useRouter } from 'expo-router';
import type { ReactNode, RefObject } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { InkButton } from '@/components/ink';
import { TabScreen } from '@/components/TabScreen';
import { addMonths, currentMonth, monthLabel } from '@/lib/dates';
import type { ScrollRef, ViewRef } from '@/lib/refs';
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
  scrollRef?: RefObject<ScrollRef>;
  addRef?: RefObject<ViewRef>;
};

/** A tab that shows one month at a time: header, month arrows, then the month's cards. */
export function MonthScreen<T>({
  header,
  month,
  onMonth,
  result,
  children,
  addPurchase = true,
  scrollRef,
  addRef,
}: Props<T>) {
  const router = useRouter();
  return (
    <TabScreen
      header={
        <>
          {header}
          <MonthSwitcher month={month} onChange={onMonth} />
        </>
      }
      result={result}
      scrollRef={scrollRef}
      floatingRef={addRef}
      floating={
        addPurchase && (
          <InkButton label="+ Purchase" onPress={() => router.push({ pathname: '/purchase', params: { month } })} />
        )
      }>
      {children}
    </TabScreen>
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

const styles = StyleSheet.create({
  switcher: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  arrowMark: { fontFamily: fonts.body, fontSize: 32, lineHeight: 38 },
  month: { fontFamily: fonts.bodyBold, fontSize: 18 },
  back: { fontFamily: fonts.bodyMedium, fontSize: 13 },
});
