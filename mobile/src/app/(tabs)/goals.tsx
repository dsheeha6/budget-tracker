import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { GoalCard } from '@/components/GoalCard';
import { InkBox, InkButton } from '@/components/ink';
import { Penny } from '@/components/Penny';
import { PennyTip } from '@/components/PennyTip';
import { TabScreen } from '@/components/TabScreen';
import { getGoals, type GoalProgress } from '@/lib/goals';
import { money, moneyShort } from '@/lib/money';
import { supabase } from '@/lib/supabase';
import { fonts, usePalette } from '@/lib/theme';
import { useMonth } from '@/lib/useMonth';

const loadGoals = () => getGoals(supabase);

export default function Goals() {
  const p = usePalette();
  const router = useRouter();
  const result = useMonth('all', loadGoals); // goals aren't split by month
  return (
    <TabScreen
      header={
        <>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>
              Goals
            </Text>
            <InkButton label="+ Goal" kind="savings" onPress={() => router.push('/goal-form')} />
          </View>
          <PennyTip id="goals" title="Saving up?">
            Make a goal for anything: a trip, a car, a rainy day. Add money as you go and I’ll drop the coins in the bank.
          </PennyTip>
        </>
      }
      result={result}>
      {(goals) => <List goals={goals} />}
    </TabScreen>
  );
}

function List({ goals }: { goals: GoalProgress[] }) {
  const p = usePalette();
  const active = goals.filter((g) => !g.archived);
  const archived = goals.filter((g) => g.archived);
  const sum = (value: (g: GoalProgress) => number) => active.reduce((total, g) => total + value(g), 0);
  return (
    <>
      {active.length === 0 ? (
        <InkBox style={styles.empty}>
          <Penny size={96} />
          <Text style={[styles.heading, { color: p.ink }]}>Save up for something</Text>
          <Text style={[styles.soft, { color: p.inkSoft, textAlign: 'center' }]}>
            An emergency fund, a trip, a new car. Set the amount and a date, and track what you put aside.
          </Text>
        </InkBox>
      ) : (
        <InkBox radius={24} style={styles.total}>
          <View style={{ flexShrink: 1 }}>
            <Text style={[styles.hand, { color: p.inkSoft }]}>Saved toward goals</Text>
            <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.big, { color: p.ink }]}>
              {money(sum((g) => g.saved))}
            </Text>
            <Text style={[styles.soft, { color: p.inkSoft }]}>
              of {moneyShort(sum((g) => g.target_amount))} · {moneyShort(sum((g) => g.savedThisMonth))} this month
            </Text>
          </View>
          <Penny size={84} />
        </InkBox>
      )}
      <View style={styles.list}>
        {active.map((g, i) => (
          <GoalCard key={g.id} goal={g} tilt={i} />
        ))}
      </View>
      {archived.length > 0 && (
        <View style={[styles.list, { opacity: 0.7 }]}>
          <Text style={[styles.hand, { color: p.inkSoft, paddingHorizontal: 4 }]}>Archived</Text>
          {archived.map((g, i) => (
            <GoalCard key={g.id} goal={g} tilt={i} />
          ))}
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: fonts.hand, fontSize: 28 },
  empty: { padding: 18, gap: 8, alignItems: 'center' },
  heading: { fontFamily: fonts.hand, fontSize: 20 },
  total: { padding: 16, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 },
  hand: { fontFamily: fonts.hand, fontSize: 17 },
  big: { fontFamily: fonts.bodyBold, fontSize: 38, lineHeight: 46, letterSpacing: -0.8 },
  soft: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20 },
  list: { gap: 20, paddingTop: 4 },
});
