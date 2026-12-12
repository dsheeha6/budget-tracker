import { StyleSheet, Text, View } from 'react-native';

import { InkBox } from '@/components/ink';
import { Penny } from '@/components/Penny';
import type { MonthlyIncome } from '@/lib/income';
import { money, moneyShort } from '@/lib/money';
import { fonts, usePalette } from '@/lib/theme';

type Props = { monthName: string; categories: number; bills: number; income: MonthlyIncome | null };

/**
 * The month's plan: categories + bills, split on one inked bar. With a
 * paycheck set, the bar's full width is take-home pay and Penny says whether
 * the plan fits.
 */
export function PlanCard({ monthName, categories, bills, income }: Props) {
  const p = usePalette();
  const total = categories + bills;
  const takeHome = income?.takeHome ?? 0;
  const scale = Math.max(total, takeHome);
  const unplanned = takeHome - total;
  const over = income !== null && unplanned < 0;

  let line: string | null = null;
  let lineColor = p.blue;
  if (total > 0 && income) {
    if (over) {
      line = `we’ve planned ${money(-unplanned)} more than you take home…`;
      lineColor = p.red;
    } else if (unplanned < 1) {
      line = 'every dollar has a job. love that.';
      lineColor = p.green;
    } else {
      line = `${money(unplanned)} of your paycheck is still free`;
    }
  } else if (total > 0) {
    line = 'add your paycheck on the web app and I’ll check it fits';
    lineColor = p.inkSoft;
  }

  const parts = [
    { label: 'Categories', amount: categories, color: p.blue },
    { label: 'Bills', amount: bills, color: p.green },
  ];
  return (
    <InkBox radius={24} style={styles.card}>
      <View style={styles.top}>
        <View style={{ flexShrink: 1 }}>
          <Text style={[styles.hand, { color: p.inkSoft }]}>Planned for {monthName}</Text>
          <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.big, { color: p.ink }]}>
            {money(total)}
          </Text>
          {income && (
            <Text style={[styles.soft, { color: p.inkSoft }]}>
              of {income.isAverage && '≈'}
              {moneyShort(takeHome)} take-home
            </Text>
          )}
        </View>
        <Penny size={84} mood={over ? 'worried' : 'happy'} />
      </View>
      {total > 0 && (
        <>
          <InkBox radius={14} shadow={0} style={styles.bar}>
            <View style={styles.fill}>
              {parts
                .filter((part) => part.amount > 0)
                .map((part) => (
                  <View
                    key={part.label}
                    style={{
                      width: `${(part.amount / scale) * 100}%`,
                      minWidth: 10,
                      backgroundColor: part.color,
                      borderRightWidth: 2,
                      borderColor: p.ink,
                    }}
                  />
                ))}
            </View>
          </InkBox>
          <View style={styles.legend}>
            {parts.map((part) => (
              <View key={part.label} style={styles.key}>
                <View style={[styles.dot, { backgroundColor: part.color, borderColor: p.ink }]} />
                <Text style={[styles.soft, { color: p.ink }]}>
                  {part.label} <Text style={{ fontFamily: fonts.bodyBold }}>{money(part.amount)}</Text>
                </Text>
              </View>
            ))}
          </View>
        </>
      )}
      {line && <Text style={[styles.note, { color: lineColor }]}>{line}</Text>}
    </InkBox>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 10 },
  top: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 },
  hand: { fontFamily: fonts.hand, fontSize: 17 },
  big: { fontFamily: fonts.bodyBold, fontSize: 38, lineHeight: 46, letterSpacing: -0.8 },
  soft: { fontFamily: fonts.bodyMedium, fontSize: 14 },
  bar: { height: 28, padding: 5 },
  fill: { flex: 1, flexDirection: 'row', borderRadius: 10, overflow: 'hidden' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
  note: { fontFamily: fonts.note, fontSize: 24, lineHeight: 27 },
});
