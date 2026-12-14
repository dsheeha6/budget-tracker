import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CategoryIcon } from '@/components/CategoryIcon';
import { InkBox, InkButton } from '@/components/ink';
import { MonthScreen } from '@/components/MonthScreen';
import { PennyTip } from '@/components/PennyTip';
import { PlanCard } from '@/components/PlanCard';
import { currentMonth, dayLabel, monthLabel } from '@/lib/dates';
import { money, moneyShort } from '@/lib/money';
import { getPlan, restoreCategory, type Bill, type Plan } from '@/lib/plan';
import { repeatLabel } from '@/lib/recurring';
import { fonts, usePalette } from '@/lib/theme';
import type { Category, CategoryGroup } from '@/lib/types';
import { useMonth } from '@/lib/useMonth';

const budgetText = (amount: number) => (amount > 0 ? moneyShort(amount) : 'No budget');
const sumBudgets = (categories: Category[]) => categories.reduce((sum, c) => sum + Number(c.monthly_budget), 0);

export default function Budgets() {
  const p = usePalette();
  const [month, setMonth] = useState(currentMonth);
  const result = useMonth(month, getPlan);
  return (
    <MonthScreen
      header={
        <>
          <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>
            Budgets
          </Text>
          <PennyTip id="budgets" title="This is your plan">
            Change any amount, add categories or folders, and put repeating bills under Bills so they stop surprising you.
          </PennyTip>
        </>
      }
      month={month}
      onMonth={setMonth}
      result={result}
      addPurchase={false}>
      {(plan) => <Month plan={plan} monthName={monthLabel(month).split(' ')[0]} reload={result.reload} />}
    </MonthScreen>
  );
}

function Month({ plan, monthName, reload }: { plan: Plan; monthName: string; reload: () => Promise<void> }) {
  const p = usePalette();
  const router = useRouter();
  const { groups, bills } = plan;
  const active = plan.categories.filter((c) => !c.archived);
  const archived = plan.categories.filter((c) => c.archived);
  const activeIds = new Set(active.map((c) => c.id));
  const groupIds = new Set(groups.map((g) => g.id));
  const mains = active.filter((c) => !c.parent_id || !activeIds.has(c.parent_id));
  const loose = mains.filter((c) => !c.group_id || !groupIds.has(c.group_id));
  const subsOf = (id: string) => active.filter((c) => c.parent_id === id);
  // A folder that only holds bills shows up under Bills instead.
  const folders = groups.filter(
    (g) => mains.some((c) => c.group_id === g.id) || !bills.some((b) => b.group_id === g.id),
  );

  const list = (categories: Category[]) => (
    <InkBox style={styles.list}>
      {categories.map((c, i) => (
        <CategoryRows key={c.id} category={c} subs={subsOf(c.id)} first={i === 0} />
      ))}
    </InkBox>
  );

  return (
    <>
      <PlanCard
        monthName={monthName}
        categories={sumBudgets(active)}
        bills={bills.reduce((sum, b) => sum + b.inMonth, 0)}
        income={plan.income}
      />

      <View style={styles.buttons}>
        <View style={{ flex: 1 }}>
          <InkButton label="+ Category" onPress={() => router.push('/category')} />
        </View>
        <View style={{ flex: 1 }}>
          <InkButton label="+ Folder" kind="secondary" onPress={() => router.push('/folder')} />
        </View>
      </View>

      {active.length === 0 && <Note>No categories yet.</Note>}
      {loose.length > 0 && list(loose)}

      {folders.map((g) => {
        const inside = mains.filter((c) => c.group_id === g.id);
        return (
          <View key={g.id} style={{ gap: 6 }}>
            <View style={styles.heading}>
              <FolderName group={g} detail={moneyShort(sumBudgets(inside.flatMap((c) => [c, ...subsOf(c.id)])))} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Add a category to ${g.name}`}
                hitSlop={12}
                onPress={() => router.push({ pathname: '/category', params: { group: g.id } })}>
                <Text style={[styles.link, { color: p.blue }]}>+ Add</Text>
              </Pressable>
            </View>
            {inside.length > 0 ? (
              list(inside)
            ) : (
              <Note>Empty folder. Tap Edit to choose categories, or + Add to make a new one.</Note>
            )}
          </View>
        );
      })}

      <Bills bills={bills} groups={groups} monthName={monthName} />
      {archived.length > 0 && <Archived categories={archived} reload={reload} />}
    </>
  );
}

function Note({ children }: { children: ReactNode }) {
  const p = usePalette();
  return (
    <InkBox style={{ padding: 14 }}>
      <Text style={[styles.soft, { color: p.inkSoft }]}>{children}</Text>
    </InkBox>
  );
}

/** A folder's name; tap to edit it. */
function FolderName({ group, detail }: { group: CategoryGroup; detail?: string }) {
  const p = usePalette();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Edit the ${group.name} folder`}
      hitSlop={8}
      onPress={() => router.push({ pathname: '/folder', params: { id: group.id } })}
      style={styles.folder}>
      <Text numberOfLines={1} style={[styles.section, { color: p.ink, flexShrink: 1 }]}>
        {group.icon} {group.name}
      </Text>
      {detail && <Text style={[styles.soft, { color: p.inkSoft }]}>{detail}</Text>}
      <Text style={[styles.small, { color: p.blue, fontFamily: fonts.bodyBold }]}>Edit</Text>
    </Pressable>
  );
}

// A main category. With subs it starts closed, showing the combined budget
// (Food + Coffee = $210); the arrow opens it to show each one's own budget.
function CategoryRows({ category: c, subs, first }: { category: Category; subs: Category[]; first: boolean }) {
  const p = usePalette();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const own = Number(c.monthly_budget);
  const edit = (id: string) => router.push({ pathname: '/category', params: { id } });
  const count = `${subs.length} sub ${subs.length === 1 ? 'category' : 'categories'}`;
  return (
    <>
      <View style={[styles.row, { borderColor: p.line, borderTopWidth: first ? 0 : 1 }]}>
        <Pressable
          accessibilityRole="button"
          onPress={() => edit(c.id)}
          style={({ pressed }) => [styles.rowFace, pressed && { opacity: 0.6 }]}>
          <CategoryIcon icon={c.icon} color={c.color} subs={subs} />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={[styles.name, { color: p.ink }]}>
              {c.name}
            </Text>
            {subs.length > 0 && <Text style={[styles.small, { color: p.inkSoft }]}>{count}</Text>}
          </View>
          <Text style={[styles.amount, { color: p.inkSoft }]}>
            {budgetText(subs.length > 0 && !open ? own + sumBudgets(subs) : own)}
          </Text>
          {subs.length === 0 && <Chevron />}
        </Pressable>
        {subs.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${open ? 'Hide' : 'Show'} ${c.name}’s sub categories`}
            accessibilityState={{ expanded: open }}
            onPress={() => setOpen(!open)}
            style={styles.arrow}>
            <Chevron open={open} />
          </Pressable>
        )}
      </View>
      {open &&
        subs.map((s) => (
          <View key={s.id} style={[styles.row, { borderColor: p.line, borderTopWidth: 1, marginLeft: 34 }]}>
            <Pressable
              accessibilityRole="button"
              onPress={() => edit(s.id)}
              style={({ pressed }) => [styles.rowFace, pressed && { opacity: 0.6 }]}>
              <CategoryIcon icon={s.icon} color={s.color} subs={[]} />
              <Text numberOfLines={1} style={[styles.name, { color: p.ink, flex: 1 }]}>
                {s.name}
              </Text>
              <Text style={[styles.amount, { color: p.inkSoft }]}>{budgetText(Number(s.monthly_budget))}</Text>
              <Chevron />
            </Pressable>
          </View>
        ))}
    </>
  );
}

function Chevron({ open = false }: { open?: boolean }) {
  const p = usePalette();
  return (
    <Text
      importantForAccessibility="no"
      style={[styles.chevron, { color: p.inkFaint, transform: [{ rotate: open ? '90deg' : '0deg' }] }]}>
      ›
    </Text>
  );
}

/** Rent, subscriptions...: each is added to Spending on its date. Grouped by folder. */
function Bills({ bills, groups, monthName }: { bills: Bill[]; groups: CategoryGroup[]; monthName: string }) {
  const p = usePalette();
  const router = useRouter();
  const groupIds = new Set(groups.map((g) => g.id));
  const total = (items: Bill[]) => money(items.reduce((sum, b) => sum + b.inMonth, 0));
  const inFolders = groups
    .map((group) => ({ group, items: bills.filter((b) => b.group_id === group.id) }))
    .filter((s) => s.items.length > 0);
  const loose = bills.filter((b) => !b.group_id || !groupIds.has(b.group_id));

  const list = (items: Bill[]) => (
    <InkBox style={styles.list}>
      {items.map((b, i) => (
        <BillRow key={b.id} bill={b} monthName={monthName} first={i === 0} />
      ))}
    </InkBox>
  );

  return (
    <View style={{ gap: 12, marginTop: 8 }}>
      <View style={styles.heading}>
        <View style={{ flexShrink: 1 }}>
          <Text accessibilityRole="header" style={[styles.section, { color: p.ink }]}>
            🔁 Bills & subscriptions
          </Text>
          <Text style={[styles.soft, { color: p.inkSoft }]}>
            {total(bills)} in {monthName}
          </Text>
        </View>
        <InkButton label="+ Bill" kind="bills" onPress={() => router.push('/bill')} />
      </View>
      {bills.length === 0 && (
        <Note>No bills yet. Add rent and subscriptions here and they’re added to your spending on their date.</Note>
      )}
      {inFolders.map(({ group, items }) => (
        <View key={group.id} style={{ gap: 6 }}>
          <View style={styles.heading}>
            <FolderName group={group} />
            <Text style={[styles.soft, { color: p.inkSoft }]}>{total(items)}</Text>
          </View>
          {list(items)}
        </View>
      ))}
      {loose.length > 0 && (
        <View style={{ gap: 6 }}>
          {inFolders.length > 0 && (
            <View style={styles.heading}>
              <Text style={[styles.section, { color: p.ink }]}>No folder</Text>
              <Text style={[styles.soft, { color: p.inkSoft }]}>{total(loose)}</Text>
            </View>
          )}
          {list(loose)}
        </View>
      )}
    </View>
  );
}

function BillRow({ bill: b, monthName, first }: { bill: Bill; monthName: string; first: boolean }) {
  const p = usePalette();
  const router = useRouter();
  const when = b.paused ? 'paused' : b.finished ? 'finished' : `next ${dayLabel(b.next_date)}`;
  return (
    <View style={[styles.row, { borderColor: p.line, borderTopWidth: first ? 0 : 1 }]}>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push({ pathname: '/bill', params: { id: b.id } })}
        style={({ pressed }) => [styles.rowFace, (pressed || b.inMonth === 0) && { opacity: 0.55 }]}>
        <CategoryIcon icon={b.icon} color="#004225" subs={[]} />
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={[styles.name, { color: p.ink }]}>
            {b.merchant}
          </Text>
          <Text numberOfLines={1} style={[styles.small, { color: p.inkSoft }]}>
            {repeatLabel(b.every, b.unit)} · {when}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[styles.amount, { color: p.inkSoft }]}>{money(Number(b.amount))}</Text>
          {b.inMonth === 0 && <Text style={[styles.small, { color: p.inkSoft }]}>not in {monthName}</Text>}
        </View>
        <Chevron />
      </Pressable>
    </View>
  );
}

function Archived({ categories, reload }: { categories: Category[]; reload: () => Promise<void> }) {
  const p = usePalette();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function restore(id: string) {
    if (busyId) return;
    setBusyId(id);
    const problem = await restoreCategory(id);
    setError(problem);
    if (!problem) await reload();
    setBusyId(null);
  }

  return (
    <View style={{ gap: 6, marginTop: 8 }}>
      <Text style={[styles.section, { color: p.inkSoft, paddingHorizontal: 4 }]}>Archived</Text>
      {error && <Text style={[styles.soft, { color: p.red, paddingHorizontal: 4 }]}>{error}</Text>}
      <InkBox style={styles.list}>
        {categories.map((c, i) => (
          <View key={c.id} style={[styles.row, { borderColor: p.line, borderTopWidth: i === 0 ? 0 : 1, minHeight: 48 }]}>
            <Text numberOfLines={1} style={[styles.soft, { color: p.inkSoft, flex: 1, fontSize: 15 }]}>
              {c.icon} {c.name}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Restore ${c.name}`}
              hitSlop={12}
              disabled={busyId !== null}
              onPress={() => restore(c.id)}>
              <Text style={[styles.link, { color: p.blue }]}>{busyId === c.id ? '…' : 'Restore'}</Text>
            </Pressable>
          </View>
        ))}
      </InkBox>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.hand, fontSize: 28 },
  buttons: { flexDirection: 'row', gap: 12 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingHorizontal: 4 },
  section: { fontFamily: fonts.hand, fontSize: 18 },
  folder: { flexDirection: 'row', alignItems: 'baseline', gap: 7, flexShrink: 1 },
  link: { fontFamily: fonts.hand, fontSize: 15 },
  list: { paddingVertical: 3 },
  row: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 14 },
  rowFace: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  arrow: { width: 44, height: 44, marginRight: -14, alignItems: 'center', justifyContent: 'center' },
  chevron: { fontFamily: fonts.body, fontSize: 20, lineHeight: 24 },
  name: { fontFamily: fonts.hand, fontSize: 16 },
  amount: { fontFamily: fonts.bodyMedium, fontSize: 15 },
  soft: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20 },
  small: { fontFamily: fonts.bodyMedium, fontSize: 12 },
});
