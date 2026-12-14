import { useState, type ReactNode, type RefObject } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Bob } from '@/components/Bob';
import { InkBox, InkButton, Paper } from '@/components/ink';
import { Penny } from '@/components/Penny';
import type { ScrollRef, ViewRef } from '@/lib/refs';
import { fonts, usePalette } from '@/lib/theme';
import type { MonthData } from '@/lib/useMonth';

type Props<T> = {
  header: ReactNode;
  result: MonthData<T>;
  children: (data: T) => ReactNode;
  /** Shown under the page even when it couldn't load. */
  footer?: ReactNode;
  /** Pinned to the bottom right, over the page. */
  floating?: ReactNode;
  /** For Penny's tour, which scrolls the page and points at the floating button. */
  scrollRef?: RefObject<ScrollRef>;
  floatingRef?: RefObject<ViewRef>;
};

/** A tab's page: pull down to refresh, with Penny while it loads or if it can't. */
export function TabScreen<T>({ header, result, children, footer, floating, scrollRef, floatingRef }: Props<T>) {
  const p = usePalette();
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
          ref={scrollRef}
          contentContainerStyle={styles.page}
          refreshControl={
            <RefreshControl refreshing={pulling} onRefresh={pull} tintColor={p.inkSoft} colors={[p.blue]} />
          }>
          {header}
          {failed && <LoadError stale={data !== undefined} onRetry={reload} />}
          {data !== undefined ? children(data) : !failed && <Loading />}
          {footer}
        </ScrollView>
        {floating && (
          <View ref={floatingRef} collapsable={false} style={styles.floating}>
            {floating}
          </View>
        )}
      </SafeAreaView>
    </Paper>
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
      <Text style={[styles.heading, { color: p.ink }]}>Penny couldn’t load this page</Text>
      <Text style={[styles.body, { color: p.ink }]}>
        {stale ? 'These are the last numbers she has. ' : ''}Check your connection and try again.
      </Text>
      <InkButton label="Try again" kind="secondary" busy={busy} onPress={retry} />
    </InkBox>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 92, gap: 14, width: '100%', maxWidth: 480, alignSelf: 'center' },
  floating: { position: 'absolute', right: 16, bottom: 14 },
  loading: { alignItems: 'center', gap: 12, paddingTop: 80 },
  note: { fontFamily: fonts.note, fontSize: 26, lineHeight: 30, alignSelf: 'stretch', textAlign: 'center' },
  error: { padding: 16, gap: 12 },
  heading: { fontFamily: fonts.hand, fontSize: 18 },
  body: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20 },
});
