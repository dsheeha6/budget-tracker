import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { InkBar, InkBox } from '@/components/ink';
import { goalColor, goalPlan, type GoalProgress } from '@/lib/goals';
import { money, moneyShort } from '@/lib/money';
import { fonts, usePalette } from '@/lib/theme';

/** A goal as a "sticker", tipped a little off-straight. `tilt` picks the way it leans. */
export function GoalCard({ goal: g, tilt }: { goal: GoalProgress; tilt: number }) {
  const p = usePalette();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/goal', params: { id: g.id } })}
      style={({ pressed }) => ({
        transform: [{ rotate: tilt % 2 === 0 ? '-0.6deg' : '0.7deg' }, { scale: pressed ? 0.98 : 1 }],
      })}>
      <InkBox fill={p[goalColor(g.color).tint]} radius={18} style={styles.card}>
        <Text numberOfLines={1} style={[styles.name, { color: p.ink }]}>
          {g.icon} {g.name}
        </Text>
        <GoalAmounts goal={g} />
      </InkBox>
    </Pressable>
  );
}

/** Saved so far, the bar, the plan and Penny's note. */
export function GoalAmounts({ goal: g }: { goal: GoalProgress }) {
  const p = usePalette();
  return (
    <>
      <View style={styles.amounts}>
        <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.big, { color: p.ink }]}>
          {money(g.saved)}
        </Text>
        <Text style={[styles.of, { color: p.inkSoft }]}>of {moneyShort(g.target_amount)}</Text>
      </View>
      <InkBar pct={g.pct} color={p[goalColor(g.color).fill]} height={28} />
      <View style={styles.plan}>
        <Text style={[styles.soft, { color: g.overdue ? p.red : p.ink, flex: 1 }]}>{goalPlan(g)}</Text>
        <Text style={[styles.soft, { color: p.inkSoft }]}>{Math.floor(g.pct)}%</Text>
      </View>
      <GoalNote goal={g} />
    </>
  );
}

// Penny's margin note.
function GoalNote({ goal: g }: { goal: GoalProgress }) {
  const p = usePalette();
  let text: string;
  let color = p.inkSoft;
  if (g.done) {
    text = 'goal reached! 🎉';
    color = p.green;
  } else if (g.overdue) {
    text = 'past the date. no stress, keep going';
    color = p.red;
  } else if (g.perMonth !== null) {
    if (g.savedThisMonth >= g.perMonth) {
      text = 'on track this month ✓';
      color = p.blue;
    } else {
      text = g.savedThisMonth > 0 ? 'almost there for this month' : 'nothing in yet this month';
    }
  } else if (g.savedThisMonth > 0) {
    text = `+${money(g.savedThisMonth)} this month, nice`;
    color = p.blue;
  } else {
    return null;
  }
  return <Text style={[styles.note, { color }]}>{text}</Text>;
}

const styles = StyleSheet.create({
  card: { padding: 18, gap: 10 },
  name: { fontFamily: fonts.hand, fontSize: 20 },
  amounts: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  big: { fontFamily: fonts.bodyBold, fontSize: 36, lineHeight: 44, letterSpacing: -0.8, flexShrink: 1 },
  of: { fontFamily: fonts.bodyMedium, fontSize: 16 },
  plan: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  soft: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20 },
  note: { fontFamily: fonts.note, fontSize: 24, lineHeight: 27 },
});
