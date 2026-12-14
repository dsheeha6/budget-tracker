import { Pressable, StyleSheet, Text, View } from 'react-native';

import { InkBox } from '@/components/ink';
import { Penny } from '@/components/Penny';
import { dismissTip, useFirstRun } from '@/lib/firstRun';
import type { TipId } from '@/lib/onboarding';
import { fonts, usePalette } from '@/lib/theme';

/** A one-time tip from teacher Penny, the first time you open a tab. */
export function PennyTip({ id, title, children }: { id: TipId; title: string; children: string }) {
  const p = usePalette();
  const firstRun = useFirstRun();
  if (!firstRun || firstRun.tipsSeen.includes(id)) return null;
  return (
    <InkBox fill={p.yellowTint} style={styles.card}>
      <Penny size={64} mood="teaching" cap />
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, { color: p.ink }]}>{title}</Text>
        <Text style={[styles.says, { color: p.ink }]}>{children}</Text>
        <Pressable accessibilityRole="button" hitSlop={6} onPress={() => dismissTip(id)} style={styles.button}>
          <Text style={[styles.label, { color: p.blue }]}>Got it</Text>
        </Pressable>
      </View>
    </InkBox>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14, paddingBottom: 6 },
  title: { fontFamily: fonts.hand, fontSize: 18 },
  says: { fontFamily: fonts.note, fontSize: 22, lineHeight: 25, marginTop: 2 },
  button: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  label: { fontFamily: fonts.bodyBold, fontSize: 15 },
});
