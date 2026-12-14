import { useIsFocused, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BillsCard, GoalsCard, IncomeCard, SectionCard, TotalCard } from '@/components/HomeCards';
import { HomeTour, type TourRefs } from '@/components/HomeTour';
import { InkBox, InkButton } from '@/components/ink';
import { Logo } from '@/components/Logo';
import { MonthScreen } from '@/components/MonthScreen';
import { Penny } from '@/components/Penny';
import { getMonthSummary, type MonthSummary, type Section } from '@/lib/budget';
import { currentMonth } from '@/lib/dates';
import { useFirstRun } from '@/lib/firstRun';
import { getGoals, type GoalProgress } from '@/lib/goals';
import { supabase } from '@/lib/supabase';
import type { ScrollRef, ViewRef } from '@/lib/refs';
import { fonts, usePalette } from '@/lib/theme';
import { useMonth } from '@/lib/useMonth';

type HomeData = { summary: MonthSummary; goals: GoalProgress[] };

async function getHome(month: string): Promise<HomeData> {
  const [summary, goals] = await Promise.all([getMonthSummary(supabase, month), getGoals(supabase)]);
  return { summary, goals };
}

export default function Home() {
  const [month, setMonth] = useState(currentMonth);
  const result = useMonth(month, getHome);
  const tourDue = useFirstRun()?.tourDone === false;
  const focused = useIsFocused();
  const scroll = useRef<ScrollRef>(null);
  const total = useRef<ViewRef>(null);
  const categories = useRef<ViewRef>(null);
  const add = useRef<ViewRef>(null);
  const refs: TourRefs = { scroll, month: total, categories, add };

  // The tour is about this month, so a replay leaves whichever one you were on.
  useEffect(() => {
    if (tourDue) setMonth(currentMonth());
  }, [tourDue]);

  return (
    <MonthScreen
      header={<Logo size={36} />}
      month={month}
      onMonth={setMonth}
      result={result}
      scrollRef={scroll}
      addRef={add}>
      {(data) => (
        <>
          <Month key={month} month={month} data={data} refs={refs} />
          {tourDue && focused && month === currentMonth() && data.summary.hasCategories && <HomeTour refs={refs} />}
        </>
      )}
    </MonthScreen>
  );
}

function Month({ month, data, refs }: { month: string; data: HomeData; refs: TourRefs }) {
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
      <View ref={refs.month} collapsable={false}>
        <TotalCard summary={summary} month={month} past={past} />
      </View>
      <BillsCard bills={summary.bills} past={past} />
      {summary.income && (
        <IncomeCard income={summary.income} budget={summary.totalBudget} spent={summary.totalSpent} />
      )}
      <GoalsCard goals={goals.filter((g) => !g.archived)} />
      <View ref={refs.categories} collapsable={false} style={styles.sections}>
        {sections.map((s) => (
          <SectionCard key={s.kind === 'category' ? s.category.id : s.group.id} section={s} past={past} />
        ))}
      </View>
    </>
  );
}

// Someone who skipped setup, or deleted every category.
function EmptyState() {
  const p = usePalette();
  const router = useRouter();
  return (
    <InkBox style={styles.card}>
      <View style={{ alignItems: 'center', gap: 10 }}>
        <Penny size={120} mood="teaching" cap />
        <Text style={[styles.heading, { color: p.ink }]}>Set up your budget</Text>
        <Text style={[styles.body, { color: p.inkSoft, textAlign: 'center' }]}>
          Four quick lessons with Penny, or add your own categories on the Budgets tab.
        </Text>
      </View>
      <InkButton label="Set up with Penny" onPress={() => router.push('/setup')} />
    </InkBox>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 12 },
  sections: { gap: 14 },
  heading: { fontFamily: fonts.hand, fontSize: 18 },
  body: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20 },
});
