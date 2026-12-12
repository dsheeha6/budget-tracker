import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { BillsCard, GoalsCard, IncomeCard, SectionCard, TotalCard } from '@/components/HomeCards';
import { InkBox, InkButton } from '@/components/ink';
import { Logo } from '@/components/Logo';
import { MonthScreen } from '@/components/MonthScreen';
import { Penny } from '@/components/Penny';
import { getMonthSummary, type MonthSummary, type Section } from '@/lib/budget';
import { currentMonth } from '@/lib/dates';
import { getGoals, type GoalProgress } from '@/lib/goals';
import { supabase } from '@/lib/supabase';
import { fonts, usePalette } from '@/lib/theme';
import { useMonth } from '@/lib/useMonth';

const WEB_APP = 'https://danny-budget.netlify.app';

type HomeData = { summary: MonthSummary; goals: GoalProgress[] };

async function getHome(month: string): Promise<HomeData> {
  const [summary, goals] = await Promise.all([getMonthSummary(supabase, month), getGoals(supabase)]);
  return { summary, goals };
}

export default function Home() {
  const [month, setMonth] = useState(currentMonth);
  const result = useMonth(month, getHome);
  return (
    <MonthScreen header={<Logo size={36} />} month={month} onMonth={setMonth} result={result}>
      {(data) => <Month key={month} month={month} data={data} />}
    </MonthScreen>
  );
}

function Month({ month, data }: { month: string; data: HomeData }) {
  const { summary, goals } = data;
  const past = month < currentMonth();
  if (!summary.hasCategories) return <EmptyState />;

  // This month, anything that's over budget floats to the top.
  const isOver = (s: Section) => (s.kind === 'category' ? s.category : s.group).status === 'red';
  const sections =
    month === currentMonth()
      ? [...summary.sections.filter(isOver), ...summary.sections.filter((s) => !isOver(s))]
      : summary.sections;

  return (
    <>
      <TotalCard summary={summary} month={month} past={past} />
      <BillsCard bills={summary.bills} past={past} />
      {summary.income && (
        <IncomeCard income={summary.income} budget={summary.totalBudget} spent={summary.totalSpent} />
      )}
      <GoalsCard goals={goals.filter((g) => !g.archived)} />
      {sections.map((s) => (
        <SectionCard key={s.kind === 'category' ? s.category.id : s.group.id} section={s} past={past} />
      ))}
    </>
  );
}

// Setup hasn't moved into the app yet, so a new account finishes it on the web.
function EmptyState() {
  const p = usePalette();
  return (
    <InkBox style={styles.card}>
      <View style={{ alignItems: 'center', gap: 10 }}>
        <Penny size={120} mood="teaching" cap />
        <Text style={[styles.heading, { color: p.ink }]}>Set up your budget</Text>
        <Text style={[styles.body, { color: p.inkSoft, textAlign: 'center' }]}>
          For now, setup happens on the web app. Pick your categories there, then pull down here to refresh.
        </Text>
      </View>
      <InkButton label="Open the web app" onPress={() => Linking.openURL(WEB_APP)} />
    </InkBox>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 12 },
  heading: { fontFamily: fonts.hand, fontSize: 18 },
  body: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20 },
});
