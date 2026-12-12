import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';

import { NEW_BILL_DATE, readSchedule, scheduleDraft, ScheduleFields } from '@/components/BillFields';
import {
  AmountCard,
  Field,
  FormBody,
  FormLoading,
  FormMessage,
  FormScreen,
  IconNameFields,
  LoadFailed,
  SelectField,
  useClose,
  useLoad,
} from '@/components/form';
import { InkBox, InkButton } from '@/components/ink';
import { ConfirmDialog } from '@/components/PennyDialogs';
import { today } from '@/lib/dates';
import { newId } from '@/lib/id';
import { moneyShort, parseMoney } from '@/lib/money';
import { addCategory, deleteCategory, getStructure, moveToBills, updateCategory, type Structure } from '@/lib/plan';
import { fonts, usePalette } from '@/lib/theme';
import type { Category } from '@/lib/types';

const COLORS = ['#10b981', '#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#ef4444', '#f97316', '#eab308', '#64748b'];

/** Add a category (`?group=` or `?parent=` says where it goes) or edit one (`?id=`). */
export default function CategoryScreen() {
  const { id, group, parent } = useLocalSearchParams<{ id?: string; group?: string; parent?: string }>();
  const close = useClose();
  const { data, failed, reload } = useLoad(getStructure);
  const category = data?.categories.find((c) => c.id === id);
  return (
    <FormScreen title={id ? 'Edit category' : parent ? 'New sub category' : 'New category'}>
      {failed ? (
        <LoadFailed onRetry={reload} />
      ) : !data ? (
        <FormLoading />
      ) : id && !category ? (
        <FormMessage text="This category was already deleted." label="Go back" onPress={close} />
      ) : (
        <Form category={category} structure={data} defaultGroup={group} defaultParent={parent} onDone={close} />
      )}
    </FormScreen>
  );
}

type FormProps = {
  category: Category | undefined;
  structure: Structure;
  defaultGroup?: string;
  defaultParent?: string;
  onDone: () => void;
};

function Form({ category, structure, defaultGroup = '', defaultParent = '', onDone }: FormProps) {
  const p = usePalette();
  const { groups } = structure;
  const active = structure.categories.filter((c) => !c.archived);
  // Sub categories only go one level deep, so one with its own subs stays a main.
  const subs = active.filter((c) => category && c.parent_id === category.id);
  const mains = active.filter((c) => !c.parent_id && c.id !== category?.id);

  const [id] = useState(() => category?.id ?? newId());
  const [icon, setIcon] = useState(category?.icon ?? '💸');
  const [name, setName] = useState(category?.name ?? '');
  const [budget, setBudget] = useState(
    category && Number(category.monthly_budget) > 0 ? String(Number(category.monthly_budget)) : '',
  );
  const [parentId, setParentId] = useState(category?.parent_id ?? defaultParent);
  const [groupId, setGroupId] = useState(category?.group_id ?? defaultGroup);
  const [color, setColor] = useState(category?.color ?? '#6366f1');
  const [busy, setBusy] = useState<'save' | 'move' | 'delete' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function run(kind: 'save' | 'move' | 'delete', action: () => Promise<string | null>) {
    if (busy) return;
    setError(null);
    setBusy(kind);
    const problem = await action();
    setBusy(null);
    if (problem) setError(problem);
    else onDone();
  }

  function save() {
    Keyboard.dismiss();
    const value = budget === '' ? 0 : parseMoney(budget);
    if (!name.trim()) return setError('Give the category a name.');
    if (Number.isNaN(value)) return setError('Budget must be a number.');
    if (value >= 10_000_000) return setError('That budget is too large.');
    const parent = subs.length === 0 && mains.some((c) => c.id === parentId) ? parentId : null;
    const fields = {
      name: name.trim(),
      icon: icon.trim() || '💸',
      color,
      monthly_budget: value,
      parent_id: parent,
      // A sub category lives wherever its main category does.
      group_id: !parent && groups.some((g) => g.id === groupId) ? groupId : null,
    };
    run('save', () => (category ? updateCategory(id, fields) : addCategory(id, fields)));
  }

  return (
    <>
      <FormBody
        saveLabel={category ? 'Save changes' : 'Add category'}
        onSave={save}
        saving={busy === 'save'}
        disabled={busy !== null}
        error={error}>
        <AmountCard
          label="Monthly budget"
          value={budget}
          onChange={setBudget}
          hint={category && 'Changes apply to this month onward. Past months keep their budget.'}
        />
        <InkBox style={styles.card}>
          <IconNameFields
            icon={icon}
            onIcon={setIcon}
            name={name}
            onName={setName}
            placeholder="Groceries"
            autoFocus={!category}
          />
          {subs.length === 0 && mains.length > 0 && (
            <SelectField
              label="Sub category of"
              value={parentId}
              onChange={setParentId}
              options={[
                { value: '', label: 'Nothing (main category)' },
                ...mains.map((m) => ({ value: m.id, label: `${m.icon} ${m.name}` })),
              ]}
            />
          )}
          {groups.length > 0 && !parentId && (
            <SelectField
              label="Folder"
              value={groupId}
              onChange={setGroupId}
              options={[
                { value: '', label: 'No folder' },
                ...groups.map((g) => ({ value: g.id, label: `${g.icon} ${g.name}` })),
              ]}
            />
          )}
          <Field label="Color">
            <View style={styles.colors}>
              {COLORS.map((c, i) => (
                <Pressable
                  key={c}
                  accessibilityRole="radio"
                  accessibilityLabel={`Color ${i + 1}`}
                  accessibilityState={{ checked: c === color }}
                  onPress={() => setColor(c)}
                  style={[styles.ring, { borderColor: c === color ? p.ink : 'transparent' }]}>
                  <View style={[styles.swatch, { backgroundColor: c, borderColor: p.ink }]} />
                </Pressable>
              ))}
            </View>
          </Field>
        </InkBox>
        {category && !category.parent_id && <SubsCard category={category} subs={subs} />}
        {category && !category.archived && (
          <MoveToBillsCard
            category={category}
            busy={busy}
            onError={setError}
            onMove={(action) => run('move', action)}
          />
        )}
        {category && (
          <InkButton
            label="Delete category"
            kind="danger"
            busy={busy === 'delete'}
            disabled={busy !== null}
            onPress={() => setConfirmDelete(true)}
          />
        )}
      </FormBody>
      {confirmDelete && category && (
        <ConfirmDialog
          message={`Delete “${category.name}”? If it has purchases it’s archived instead, so your history stays. Any sub categories are kept as regular categories.`}
          confirmLabel="Delete"
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => {
            setConfirmDelete(false);
            run('delete', () => deleteCategory(id));
          }}
        />
      )}
    </>
  );
}

function SubsCard({ category, subs }: { category: Category; subs: Category[] }) {
  const p = usePalette();
  const router = useRouter();
  return (
    <InkBox style={[styles.card, { gap: 10 }]}>
      <Text accessibilityRole="header" style={[styles.heading, { color: p.ink }]}>
        Sub categories
      </Text>
      {subs.length === 0 && (
        <Text style={[styles.body, { color: p.inkSoft }]}>
          Split this up, like Coffee under Food. Their budgets add to this one.
        </Text>
      )}
      {subs.map((s) => (
        <Pressable
          key={s.id}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/category', params: { id: s.id } })}
          style={({ pressed }) => [styles.sub, pressed && { opacity: 0.6 }]}>
          <Text numberOfLines={1} style={[styles.subName, { color: p.ink }]}>
            {s.icon} {s.name}
          </Text>
          <Text style={[styles.body, { color: p.inkSoft }]}>
            {Number(s.monthly_budget) > 0 ? moneyShort(Number(s.monthly_budget)) : 'No budget'} ›
          </Text>
        </Pressable>
      ))}
      <InkButton
        label="+ Sub category"
        kind="secondary"
        onPress={() => router.push({ pathname: '/category', params: { parent: category.id } })}
      />
    </InkBox>
  );
}

type MoveProps = {
  category: Category;
  busy: string | null;
  onError: (error: string) => void;
  onMove: (action: () => Promise<string | null>) => void;
};

/** Rent, subscriptions...: move this budget over to Bills so it adds itself on its date. */
function MoveToBillsCard({ category, busy, onError, onMove }: MoveProps) {
  const p = usePalette();
  const [open, setOpen] = useState(false);
  const [billId] = useState(newId);
  const budget = Number(category.monthly_budget);
  const [amount, setAmount] = useState(budget > 0 ? budget.toFixed(2) : '');
  const [schedule, setSchedule] = useState(() => scheduleDraft(today()));

  function move() {
    Keyboard.dismiss();
    const value = parseMoney(amount);
    const when = readSchedule(schedule);
    if (!(value > 0)) return onError('Enter an amount for the bill.');
    if (value >= 10_000_000) return onError('That amount is too large.');
    if (typeof when === 'string') return onError(when);
    onMove(() => moveToBills(billId, category, { ...when, amount: value }));
  }

  return (
    <InkBox style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={styles.moveFace}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.heading, { color: p.ink }]}>🔁 Is this a bill?</Text>
          <Text style={[styles.body, { color: p.inkSoft }]}>
            Move it to Bills & subscriptions. It’s added to your spending on each date.
          </Text>
        </View>
        <Text style={[styles.chevron, { color: p.inkFaint, transform: [{ rotate: open ? '90deg' : '0deg' }] }]}>›</Text>
      </Pressable>
      {open && (
        <>
          <AmountCard label="Each payment" value={amount} onChange={setAmount} />
          <ScheduleFields draft={schedule} onChange={setSchedule} {...NEW_BILL_DATE} />
          <Text style={[styles.body, { color: p.inkSoft }]}>
            This category is removed from your budgets so it isn’t counted twice (archived if it has past purchases).
          </Text>
          <InkButton
            label="Move to bills"
            kind="secondary"
            busy={busy === 'move'}
            disabled={busy !== null}
            onPress={move}
          />
        </>
      )}
    </InkBox>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 16 },
  heading: { fontFamily: fonts.hand, fontSize: 18 },
  body: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20 },
  colors: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  ring: { width: 48, height: 48, borderRadius: 24, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 36, height: 36, borderRadius: 18, borderWidth: 2.5 },
  sub: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  subName: { fontFamily: fonts.hand, fontSize: 16, flexShrink: 1 },
  moveFace: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chevron: { fontFamily: fonts.body, fontSize: 22, lineHeight: 26 },
});
