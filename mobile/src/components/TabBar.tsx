import type { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { InkBox } from '@/components/ink';
import { fonts, usePalette } from '@/lib/theme';

// Doodle icons, drawn on a 24x24 grid (same as the web app's BottomNav).
const TABS: Record<string, { label: string; d: string }> = {
  index: { label: 'Home', d: 'M4 11.5 12 4.5l8 7M6.5 10v9.5h11V10M10 19.5v-5h4v5' },
  spending: {
    label: 'Spending',
    d: 'M6 3.5h12v17l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5-2 1.5zM9 8h6M9 11.5h6M9 15h3.5',
  },
  budgets: {
    label: 'Budgets',
    d: 'M3.5 7.2c0-1.3.8-2.1 2-2.1h4l2 2.2h7c1.2 0 2 .8 2 2v8.5c0 1.2-.8 2-2 2h-13c-1.2 0-2-.8-2-2z',
  },
  goals: {
    label: 'Goals',
    d: 'M12 3.6a8.4 8.4 0 1 0 .1 0zM12 7.4a4.6 4.6 0 1 0 .1 0zM12 11a1 1 0 1 0 .1 0zM12 12l6.5-6.6M16 4.8l2.6.6.6 2.6',
  },
  settings: { label: 'Settings', d: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4' },
};

type Props = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

export function TabBar({ state, emitter, navigateToTab, insets }: Props) {
  const p = usePalette();
  return (
    <View style={[styles.bar, { backgroundColor: p.card, borderColor: p.ink, paddingBottom: insets.bottom }]}>
      {state.routes.map((route, i) => {
        const tab = TABS[route.name];
        if (!tab) return null;
        const active = state.index === i;
        const color = active ? p.ink : p.inkSoft;
        const inner = (
          <>
            <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
              <Path
                d={tab.d}
                stroke={color}
                strokeWidth={active ? 2.2 : 1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
              style={[styles.label, { color, fontFamily: active ? fonts.hand : fonts.bodyMedium }]}>
              {tab.label}
            </Text>
          </>
        );
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: active }}
            style={styles.tab}
            onPress={() => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!active && !event.defaultPrevented) navigateToTab(route.key);
            }}>
            {active ? (
              <InkBox fill={p.blueTint} radius={14} shadow={0} strokeWidth={2} style={styles.inner}>
                {inner}
              </InkBox>
            ) : (
              <View style={styles.inner}>{inner}</View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: 2.5, paddingHorizontal: 4, paddingTop: 5 },
  tab: { flex: 1, paddingHorizontal: 2, paddingBottom: 4 },
  inner: { alignItems: 'center', gap: 2, paddingVertical: 6 },
  label: { fontSize: 11 },
});
