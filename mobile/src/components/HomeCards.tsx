import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BudgetBar, StatusText } from '@/components/Budget';
import { InkBar, InkBox } from '@/components/ink';
import { Penny } from '@/components/Penny';
import type { BillsSummary, CategorySummary, MonthSummary, Section, Status } from '@/lib/budget';
import { currentMonth, dayLabel, daysLeft } from '@/lib/dates';
import { goalColor, targetLabel, type GoalProgress } from '@/lib/goals';
import type { MonthlyIncome } from '@/lib/income';
import { money, moneyShort } from '@/lib/money';
import { fonts, usePalette } from '@/lib/theme';

/** The month's total, with Penny's take on how it's going. */
export function TotalCard({ summary: s, month, past }: { summary: MonthSummary; month: string; past: boolean }) {
  const p = usePalette();
  const days = daysLeft(month);
  const budgeted = s.categories.filter((c) => c.budget > 0);
  const inBudget = budgeted.filter((c) => c.status !== 'red').length;
  const overCount = s.categories.filter((c) => c.status === 'red').length;
  return (
    <InkBox radius={24} style={styles.card}>
      <View style={[styles.row, { alignItems: 'flex-end' }]}>
        <View style={{ flexShrink: 1 }}>
          <Text style={[styles.name, { color: p.inkSoft }]}>{past ? 'Spent that month' : 'Spent so far'}</Text>
          <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.big, { color: p.ink }]}>
            {money(s.totalSpent)}
          </Text>
          <Text style={[styles.soft, { color: p.inkSoft }]}>of {moneyShort(s.totalBudget)} budget</Text>
        </View>
        {past && s.totalBudget > 0 && s.totalStatus !== 'red' ? (
          <MonthStamp />
        ) : (
          <Penny size={88} mood={s.totalStatus === 'red' ? 'worried' : 'happy'} />
        )}
      </View>
      <BudgetBar spent={s.totalSpent} budget={s.totalBudget} status={s.totalStatus} past={past} height={28} />
      <View style={styles.row}>
        <StatusText status={s.totalStatus} remaining={s.totalRemaining} past={past} />
        {month === currentMonth() && (
          <Text style={[styles.soft, styles.right, { color: p.inkSoft }]}>
            {days} {days === 1 ? 'day' : 'days'} left
            {s.totalRemaining > 0 && days > 0 ? ` · ${money(s.totalRemaining / days)}/day` : ''}
          </Text>
        )}
        {past && budgeted.length > 0 && (
          <Text style={[styles.soft, styles.right, { color: p.inkSoft }]}>
            {inBudget} of {budgeted.length} in budget
          </Text>
        )}
      </View>
      {s.totalBudget > 0 && <PennyLine status={s.totalStatus} past={past} overCount={overCount} />}
    </InkBox>
  );
}

// Penny's one-liner under the month total.
function PennyLine({ status, past, overCount }: { status: Status; past: boolean; overCount: number }) {
  const p = usePalette();
  let line = 'we’re good! keep it up';
  let color = p.blue;
  if (past && status === 'red') {
    line = 'that one got away from us. new month, new start.';
    color = p.red;
  } else if (past) {
    line = overCount === 0 ? 'nailed it. every category in budget!' : 'nailed it overall. nice work.';
    color = p.green;
  } else if (status === 'red') {
    line = 'oops, we’re over. no stress, we’ll fix it.';
    color = p.red;
  } else if (overCount > 0) {
    line = overCount === 1 ? 'mostly good! one category’s a bit over' : `mostly good! ${overCount} categories are over`;
  } else if (status === 'yellow') {
    line = 'getting close. easy does it this week';
    color = p.inkSoft;
  }
  return <Text style={[styles.note, { color }]}>{line}</Text>;
}

// "Month closed · in budget" stamp for a finished month that stayed under.
function MonthStamp() {
  const p = usePalette();
  return (
    <View style={[styles.stamp, { backgroundColor: p.greenTint, borderColor: p.green }]}>
      <Text style={[styles.stampTop, { color: p.green }]}>MONTH</Text>
      <Text style={[styles.stampMain, { color: p.green }]}>CLOSED</Text>
      <Text style={[styles.stampNote, { color: p.green }]}>in budget ✓</Text>
    </View>
  );
}

/** Bills and subscriptions: paid so far this month and what's still coming. */
export function BillsCard({ bills, past }: { bills: BillsSummary; past: boolean }) {
  const p = usePalette();
  if (bills.budget === 0) return null;
  const shown = bills.due.slice(0, 4);
  return (
    <InkBox style={styles.card}>
      <View style={styles.row}>
        <Text style={[styles.name, { color: p.ink }]}>🔁 Bills</Text>
        <Amount spent={bills.spent} budget={bills.budget} after=" paid" />
      </View>
      <BudgetBar spent={bills.spent} budget={bills.budget} status="green" past={past} />
      {shown.map(({ r, date }) => (
        <View key={`${r.id}-${date}`} style={styles.row}>
          <Text numberOfLines={1} style={[styles.soft, { color: p.ink, flexShrink: 1 }]}>
            {r.icon} {r.merchant}
            <Text style={{ color: p.inkSoft }}> · {dayLabel(date)}</Text>
          </Text>
          <Text style={[styles.soft, { color: p.ink }]}>{money(Number(r.amount))}</Text>
        </View>
      ))}
      {bills.due.length > shown.length && (
        <Text style={[styles.small, { color: p.inkSoft }]}>+{bills.due.length - shown.length} more</Text>
      )}
      {shown.length === 0 && (
        <Text style={[styles.soft, { color: p.inkSoft }]}>
          {past ? 'All paid that month.' : 'All paid this month. 🎉'}
        </Text>
      )}
    </InkBox>
  );
}

/** Paycheck money vs. what's budgeted and spent this month. */
export function IncomeCard({ income, budget, spent }: { income: MonthlyIncome; budget: number; spent: number }) {
  const p = usePalette();
  const unplanned = income.takeHome - budget;
  const leftOver = income.takeHome - spent;
  const before = [
    income.retirement > 0 && `${money(income.retirement)} to Roth`,
    income.taxes > 0 && `${money(income.taxes)} taxes`,
  ].filter(Boolean);
  return (
    <InkBox style={styles.card}>
      <View style={[styles.row, { alignItems: 'flex-end' }]}>
        <View style={{ flexShrink: 1 }}>
          <Text style={[styles.soft, { color: p.inkSoft }]}>Take-home this month</Text>
          <Text style={[styles.medium, { color: p.ink }]}>
            {income.isAverage && <Text style={{ color: p.inkFaint }}>≈</Text>}
            {money(income.takeHome)}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end', flexShrink: 1 }}>
          <Text style={[styles.soft, { color: p.inkSoft }]}>Left after spending</Text>
          <Text style={[styles.medium, { fontSize: 20, color: leftOver < 0 ? p.red : p.blue }]}>
            {money(leftOver)}
          </Text>
        </View>
      </View>
      <View style={styles.row}>
        <Text style={[styles.soft, { color: p.inkSoft }]}>Budgeted {moneyShort(budget)}</Text>
        <Text style={[styles.soft, styles.right, { color: unplanned < 0 ? p.red : p.inkSoft }]}>
          {unplanned >= 0 ? `${money(unplanned)} not budgeted` : `Over-budgeted by ${money(-unplanned)}`}
        </Text>
      </View>
      {before.length > 0 && (
        <Text style={[styles.small, styles.ruled, { color: p.inkSoft, borderColor: p.line }]}>
          Taken out before take-home: {before.join(' · ')}
        </Text>
      )}
    </InkBox>
  );
}

/** The first few savings goals at a glance. */
export function GoalsCard({ goals }: { goals: GoalProgress[] }) {
  const p = usePalette();
  if (goals.length === 0) return null;
  const thisMonth = goals.reduce((sum, g) => sum + g.savedThisMonth, 0);
  return (
    <InkBox style={[styles.card, { gap: 16 }]}>
      <View style={styles.row}>
        <Text style={[styles.name, { color: p.ink }]}>Goals</Text>
        <Text style={[styles.soft, { color: p.inkSoft }]}>{money(thisMonth)} saved this month</Text>
      </View>
      {goals.slice(0, 3).map((g) => (
        <View key={g.id} style={{ gap: 7 }}>
          <View style={styles.row}>
            <Text numberOfLines={1} style={[styles.name, { color: p.ink, flexShrink: 1 }]}>
              {g.icon} {g.name}
            </Text>
            <Amount spent={g.saved} budget={g.target_amount} />
          </View>
          <InkBar pct={g.pct} color={p[goalColor(g.color).fill]} />
          <Text style={[styles.soft, { color: g.overdue ? p.red : p.ink }]}>{goalPlan(g)}</Text>
        </View>
      ))}
      {goals.length > 3 && (
        <Text style={[styles.small, { color: p.inkSoft, textAlign: 'center' }]}>+{goals.length - 3} more</Text>
      )}
    </InkBox>
  );
}

/** What a goal takes per month, or what's left. */
function goalPlan(g: GoalProgress): string {
  if (g.done) return `${money(g.saved)} saved · all done`;
  if (g.overdue) return `${money(g.remaining)} to go · was due ${targetLabel(g.target_date!)}`;
  if (g.perMonth !== null && g.target_date) {
    const short = g.perMonth - Math.max(0, g.savedThisMonth);
    return short > 0 && g.savedThisMonth > 0
      ? `${money(short)} more this month · by ${targetLabel(g.target_date)}`
      : `${money(g.perMonth)}/mo to hit it by ${targetLabel(g.target_date)}`;
  }
  return `${money(g.remaining)} to go`;
}

/** One category, or a folder / category with subs that opens to show each one. */
export function SectionCard({ section, past }: { section: Section; past: boolean }) {
  const p = usePalette();
  const [open, setOpen] = useState(false);
  const category = section.kind === 'category' ? section.category : null;
  const totals = section.kind === 'category' ? section.category : section.group;
  const inside = section.kind === 'category' ? section.category.subs : section.group.categories;
  const mains = section.kind === 'category' ? [section.category] : section.group.categories;
  const word = category ? ['sub category', 'sub categories'] : ['category', 'categories'];
  const count = `${inside.length} ${inside.length === 1 ? word[0] : word[1]}`;
  const opens = inside.length > 0;

  const face = (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.title}>
          <CategoryIcon icon={totals.icon} color={category?.color} subs={category?.subs ?? []} />
          <View style={{ flexShrink: 1 }}>
            <Text numberOfLines={1} style={[styles.name, { color: p.ink }]}>
              {totals.name}
              {category?.archived && <Text style={[styles.small, { color: p.inkFaint }]}> (archived)</Text>}
            </Text>
            {opens && <Text style={[styles.small, { color: p.inkSoft }]}>{count}</Text>}
          </View>
        </View>
        <View style={[styles.row, { gap: 8 }]}>
          <Amount spent={totals.spent} budget={totals.budget} />
          {opens && (
            <Text style={[styles.chevron, { color: p.inkFaint, transform: [{ rotate: open ? '90deg' : '0deg' }] }]}>
              ›
            </Text>
          )}
        </View>
      </View>
      <BudgetBar spent={totals.spent} budget={totals.budget} status={totals.status} past={past} />
      <StatusText status={totals.status} remaining={totals.remaining} past={past} />
    </View>
  );

  if (!opens) return <InkBox>{face}</InkBox>;
  return (
    <InkBox>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${totals.name}, ${count}, ${money(totals.spent)} spent`}
        onPress={() => setOpen(!open)}
        style={({ pressed }) => pressed && { opacity: 0.8 }}>
        {face}
      </Pressable>
      {open &&
        mains.flatMap((c) => [
          <InsideRow key={c.id} category={c.own} past={past} />,
          ...c.subs.map((sub) => <InsideRow key={sub.id} category={sub} past={past} isSub />),
        ])}
    </InkBox>
  );
}

function InsideRow({ category: c, past, isSub = false }: { category: CategorySummary; past: boolean; isSub?: boolean }) {
  const p = usePalette();
  return (
    <View style={[styles.inside, { borderColor: p.line, paddingLeft: isSub ? 32 : 13 }]}>
      <View style={styles.row}>
        <Text numberOfLines={1} style={[styles.soft, { color: p.ink, flexShrink: 1 }]}>
          {c.icon} {c.name}
        </Text>
        <Amount spent={c.spent} budget={c.budget} />
      </View>
      <BudgetBar spent={c.spent} budget={c.budget} status={c.status} past={past} />
    </View>
  );
}

// A category's icon, with a small badge when it has subs: the sub's emoji when
// there's one, or how many there are.
function CategoryIcon({ icon, color, subs }: { icon: string; color?: string; subs: CategorySummary[] }) {
  const p = usePalette();
  return (
    <View style={[styles.icon, { backgroundColor: color ? `${color}26` : p.line }]}>
      <Text maxFontSizeMultiplier={1} style={styles.iconMark}>
        {icon}
      </Text>
      {subs.length > 0 && (
        <View style={[styles.badge, { backgroundColor: p.card, borderColor: p.ink }]}>
          <Text maxFontSizeMultiplier={1} style={[styles.badgeMark, { color: p.ink }]}>
            {subs.length === 1 ? subs[0].icon : subs.length}
          </Text>
        </View>
      )}
    </View>
  );
}

/** "$142.10 / $400" */
function Amount({ spent, budget, after = '' }: { spent: number; budget: number; after?: string }) {
  const p = usePalette();
  return (
    <Text style={[styles.soft, { color: p.inkSoft }]}>
      <Text style={{ fontFamily: fonts.bodyBold, color: p.ink }}>{money(spent)}</Text>
      {budget > 0 && ` / ${moneyShort(budget)}`}
      {after}
    </Text>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  right: { textAlign: 'right', flexShrink: 1 },
  big: { fontFamily: fonts.bodyBold, fontSize: 38, lineHeight: 46, letterSpacing: -0.8 },
  medium: { fontFamily: fonts.bodyBold, fontSize: 24, letterSpacing: -0.4 },
  soft: { fontFamily: fonts.bodyMedium, fontSize: 14 },
  small: { fontFamily: fonts.bodyMedium, fontSize: 12 },
  name: { fontFamily: fonts.hand, fontSize: 17 },
  note: { fontFamily: fonts.note, fontSize: 24, lineHeight: 27 },
  ruled: { borderTopWidth: 1, paddingTop: 8 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 9, flexShrink: 1 },
  chevron: { fontFamily: fonts.body, fontSize: 20, lineHeight: 24 },
  inside: { borderTopWidth: 1, paddingVertical: 12, paddingRight: 13, gap: 7, marginHorizontal: 3 },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  iconMark: { fontSize: 18, lineHeight: 24 },
  badge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  badgeMark: { fontFamily: fonts.bodyBold, fontSize: 10, lineHeight: 13 },
  stamp: {
    borderWidth: 2.5,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignItems: 'center',
    transform: [{ rotate: '-6deg' }],
  },
  stampTop: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1.6 },
  stampMain: { fontFamily: fonts.hand, fontSize: 18, lineHeight: 23 },
  stampNote: { fontFamily: fonts.note, fontSize: 18, lineHeight: 20, alignSelf: 'stretch', textAlign: 'center' },
});
