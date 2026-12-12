import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { InkBox } from '@/components/ink';
import { MonthScreen } from '@/components/MonthScreen';
import { Penny } from '@/components/Penny';
import { currentMonth, dayLabel, monthLabel } from '@/lib/dates';
import { money } from '@/lib/money';
import { byDay, getSpending, upcomingBills, type SpendingData } from '@/lib/spending';
import { fonts, usePalette } from '@/lib/theme';
import { useMonth } from '@/lib/useMonth';

export default function Spending() {
  const p = usePalette();
  const [month, setMonth] = useState(currentMonth);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const result = useMonth(month, getSpending);
  return (
    <MonthScreen
      header={
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>
          Spending
        </Text>
      }
      month={month}
      onMonth={setMonth}
      result={result}>
      {(data) => <Month month={month} data={data} categoryId={categoryId} onCategory={setCategoryId} />}
    </MonthScreen>
  );
}

type MonthProps = {
  month: string;
  data: SpendingData;
  categoryId: string | null;
  onCategory: (id: string | null) => void;
};

function Month({ month, data, categoryId, onCategory }: MonthProps) {
  const p = usePalette();
  const router = useRouter();
  const categoryById = new Map(data.categories.map((c) => [c.id, c]));
  const billIcon = new Map(data.rules.map((r) => [r.id, r.icon]));
  const filtered = categoryId ? categoryById.get(categoryId) : undefined;
  const purchases = filtered ? data.transactions.filter((t) => t.category_id === filtered.id) : data.transactions;
  const total = purchases.reduce((sum, t) => sum + Number(t.amount), 0);
  const upcoming = upcomingBills(data, month, filtered?.id ?? null);
  const upcomingTotal = upcoming.reduce((sum, u) => sum + Number(u.r.amount), 0);
  const days = byDay(purchases);
  const monthName = monthLabel(month).split(' ')[0];

  return (
    <>
      <InkBox radius={24} style={styles.total}>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={[styles.name, { color: p.inkSoft }]}>
            {filtered ? `${filtered.icon} ${filtered.name} in ${monthName}` : `Spent in ${monthName}`}
          </Text>
          <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.big, { color: p.ink }]}>
            {money(total)}
          </Text>
          <Text style={[styles.soft, { color: p.inkSoft }]}>
            {purchases.length} {purchases.length === 1 ? 'purchase' : 'purchases'}
            {upcoming.length > 0 && ` · ${money(upcomingTotal)} in bills still to come`}
          </Text>
        </View>
        <Penny size={76} />
      </InkBox>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chips}
        contentContainerStyle={styles.chipRow}>
        <Chip label="All" active={!filtered} onPress={() => onCategory(null)} />
        {data.categories
          .filter((c) => !c.archived || c.id === categoryId)
          .map((c) => (
            <Chip
              key={c.id}
              label={`${c.icon} ${c.name}`}
              active={c.id === categoryId}
              onPress={() => onCategory(c.id)}
            />
          ))}
      </ScrollView>

      {upcoming.length > 0 && (
        <ListCard title="🔁 Bills coming up" total={upcomingTotal}>
          {upcoming.map(({ r, date }, i) => (
            <ListRow
              key={`${r.id}-${date}`}
              first={i === 0}
              faded
              icon={r.icon}
              title={r.merchant || 'Bill'}
              detail={`Comes out ${dayLabel(date)}`}
              amount={Number(r.amount)}
              onPress={() => router.push({ pathname: '/bill', params: { id: r.id } })}
            />
          ))}
        </ListCard>
      )}

      {days.length === 0 && (
        <InkBox style={styles.empty}>
          <Penny size={72} />
          <Text style={[styles.note, { color: p.inkSoft }]}>nothing logged here yet!</Text>
        </InkBox>
      )}

      {days.map((day) => (
        <ListCard key={day.date} title={dayLabel(day.date)} total={day.total}>
          {day.items.map((t, i) => {
            const c = categoryById.get(t.category_id);
            return (
              <ListRow
                key={t.id}
                first={i === 0}
                icon={(t.recurring_id && billIcon.get(t.recurring_id)) || c?.icon || '💸'}
                color={c?.color}
                title={t.merchant || c?.name || 'Purchase'}
                detail={[t.merchant ? c?.name : null, t.note].filter(Boolean).join(' · ')}
                amount={Number(t.amount)}
                onPress={() => router.push({ pathname: '/purchase', params: { id: t.id } })}
              />
            );
          })}
        </ListCard>
      ))}
    </>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      hitSlop={6}
      onPress={onPress}>
      <InkBox
        fill={active ? p.blue : p.card}
        radius={99}
        strokeWidth={2}
        shadow={active ? 0 : 2}
        style={styles.chip}>
        <Text style={[styles.chipLabel, { color: active ? p.onAccent : p.ink }]}>{label}</Text>
      </InkBox>
    </Pressable>
  );
}

/** A heading with a total, then a card of rows. */
function ListCard({ title, total, children }: { title: string; total: number; children: ReactNode }) {
  const p = usePalette();
  return (
    <View style={{ gap: 6 }}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={[styles.name, { color: p.ink }]}>
          {title}
        </Text>
        <Text style={[styles.soft, { color: p.inkSoft }]}>{money(total)}</Text>
      </View>
      <InkBox style={styles.list}>{children}</InkBox>
    </View>
  );
}

type RowProps = {
  first: boolean;
  faded?: boolean; // hasn't happened yet
  icon: string;
  color?: string;
  title: string;
  detail: string;
  amount: number;
  onPress?: () => void;
};

function ListRow({ first, faded = false, icon, color = '#71717a', title, detail, amount, onPress }: RowProps) {
  const p = usePalette();
  const refund = amount < 0;
  return (
    <Pressable
      accessible
      accessibilityRole={onPress && 'button'}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { borderColor: p.line, borderTopWidth: first ? 0 : 1, opacity: faded || pressed ? 0.7 : 1 },
      ]}>
      <View
        style={[
          styles.icon,
          faded ? { borderWidth: 2, borderStyle: 'dashed', borderColor: p.inkFaint } : { backgroundColor: `${color}26` },
        ]}>
        <Text maxFontSizeMultiplier={1} style={styles.iconMark}>
          {icon}
        </Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={[styles.merchant, { color: p.ink }]}>
          {title}
        </Text>
        {detail !== '' && (
          <Text numberOfLines={1} style={[styles.small, { color: p.inkSoft }]}>
            {detail}
          </Text>
        )}
      </View>
      <Text style={[styles.amount, { color: refund ? p.green : p.ink }]}>
        {refund ? `+${money(-amount)}` : money(amount)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.hand, fontSize: 28 },
  total: { padding: 16, flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  big: { fontFamily: fonts.bodyBold, fontSize: 36, lineHeight: 44, letterSpacing: -0.8 },
  name: { fontFamily: fonts.hand, fontSize: 17 },
  soft: { fontFamily: fonts.bodyMedium, fontSize: 14 },
  small: { fontFamily: fonts.bodyMedium, fontSize: 12 },
  chips: { marginHorizontal: -16, flexGrow: 0 },
  chipRow: { paddingHorizontal: 16, paddingVertical: 3, gap: 10 },
  chip: { paddingHorizontal: 16, paddingVertical: 8 },
  chipLabel: { fontFamily: fonts.bodyBold, fontSize: 14 },
  heading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 4 },
  list: { paddingVertical: 3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 14, paddingVertical: 11 },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  iconMark: { fontSize: 18, lineHeight: 24 },
  merchant: { fontFamily: fonts.hand, fontSize: 16 },
  amount: { fontFamily: fonts.bodyBold, fontSize: 15 },
  empty: { padding: 18, alignItems: 'center', gap: 6 },
  note: { fontFamily: fonts.note, fontSize: 26, lineHeight: 30, alignSelf: 'stretch', textAlign: 'center' },
});
