import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';

import { DateField } from '@/components/DateField';
import {
  AmountCard,
  Field,
  FormBody,
  FormLoading,
  FormMessage,
  FormScreen,
  IconNameFields,
  LoadFailed,
  useClose,
  useLoad,
} from '@/components/form';
import { InkBox, InkButton } from '@/components/ink';
import { ConfirmDialog } from '@/components/PennyDialogs';
import { addGoal, deleteGoal, getGoal, updateGoal } from '@/lib/goalActions';
import { DEFAULT_GOAL_COLOR, GOAL_COLORS, GOAL_KINDS, goalColor, goalKind, type GoalProgress } from '@/lib/goals';
import { newId } from '@/lib/id';
import { parseMoney } from '@/lib/money';
import { fonts, usePalette } from '@/lib/theme';

/** Make a goal, or edit one (`?id=`). "Can I afford this?" fills in the rest. */
export default function GoalFormScreen() {
  const { id, ...fill } = useLocalSearchParams<{ id?: string } & Fill>();
  const close = useClose();
  const { data, failed, reload } = useLoad(useCallback(async () => (id ? (await getGoal(id)).goal : undefined), [id]));
  return (
    <FormScreen title={id ? 'Edit goal' : 'New goal'}>
      {!id ? (
        <Form fill={fill} onDone={close} />
      ) : failed ? (
        <LoadFailed onRetry={reload} />
      ) : data === undefined ? (
        <FormLoading />
      ) : data === null ? (
        <FormMessage text="This goal was already deleted." label="Go back" onPress={close} />
      ) : (
        <Form goal={data} onDone={close} />
      )}
    </FormScreen>
  );
}

type Fill = { target?: string; name?: string; by?: string };

function Form({ goal, fill, onDone }: { goal?: GoalProgress; fill?: Fill; onDone: () => void }) {
  const p = usePalette();
  const router = useRouter();
  const [id] = useState(() => goal?.id ?? newId());
  const [startingId] = useState(newId);
  const [kind, setKind] = useState(goal?.kind ?? 'saving');
  const k = goalKind(kind);
  // Until you pick one, a new goal's icon follows what it's for.
  const [icon, setIcon] = useState<string | null>(goal?.icon ?? null);
  const [name, setName] = useState(goal?.name ?? fill?.name ?? '');
  const [target, setTarget] = useState(goal ? goal.target_amount.toFixed(2) : (fill?.target ?? ''));
  const [by, setBy] = useState(goal?.target_date ?? fill?.by ?? '');
  const [starting, setStarting] = useState('');
  const [color, setColor] = useState<string>(goalColor(goal?.color ?? DEFAULT_GOAL_COLOR).hex);
  const [busy, setBusy] = useState<'save' | 'archive' | 'delete' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function run(what: 'save' | 'archive' | 'delete', action: () => Promise<string | null>, done = onDone) {
    if (busy) return;
    setError(null);
    setBusy(what);
    const problem = await action();
    setBusy(null);
    if (problem) setError(problem);
    else done();
  }

  function save() {
    Keyboard.dismiss();
    const amount = parseMoney(target);
    const already = starting === '' ? 0 : parseMoney(starting);
    if (!(amount > 0)) return setError(kind === 'debt' ? 'Enter the amount owed.' : 'Enter the goal amount.');
    if (!name.trim()) return setError('Give the goal a name.');
    if (Number.isNaN(already)) return setError(`“${kind === 'debt' ? 'Already paid off' : 'Already saved'}” must be a number.`);
    if (amount >= 10_000_000 || already >= 10_000_000) return setError('That amount is too large.');
    const fields = {
      name: name.trim(),
      icon: icon?.trim() || k.icon,
      color,
      kind,
      target_amount: amount,
      target_date: by || null,
    };
    if (goal) run('save', () => updateGoal(id, fields));
    else
      run(
        'save',
        () => addGoal(id, fields, { id: startingId, amount: already }),
        () => router.replace({ pathname: '/goal', params: { id } }),
      );
  }

  return (
    <>
      <FormBody
        saveLabel={goal ? 'Save changes' : 'Create goal'}
        onSave={save}
        saving={busy === 'save'}
        disabled={busy !== null}
        error={error}>
        <AmountCard label={kind === 'debt' ? 'Amount owed' : 'Goal amount'} value={target} onChange={setTarget} />
        <InkBox style={styles.card}>
          <Field label="What’s it for?">
            <View style={styles.kinds}>
              {GOAL_KINDS.map((option) => {
                const on = option.key === kind;
                return (
                  <Pressable
                    key={option.key}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    onPress={() => setKind(option.key)}
                    style={[styles.kind, { borderColor: on ? p.ink : p.line, backgroundColor: on ? p.yellowTint : p.card }]}>
                    <Text style={[styles.kindLabel, { color: p.ink }]}>
                      {option.icon} {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Field>
          <IconNameFields
            icon={icon ?? k.icon}
            onIcon={setIcon}
            name={name}
            onName={setName}
            placeholder={k.placeholder}
            autoFocus={!goal}
          />
          <Field
            label="By"
            hint="With a date, Penny works out how much to put in each month, and you can set it to happen automatically.">
            <DateField name="By" value={by} onChange={setBy} empty="No date" onClear={() => setBy('')} years />
          </Field>
          {!goal && (
            <AmountCard
              label={kind === 'debt' ? 'Already paid off (optional)' : 'Already saved (optional)'}
              value={starting}
              onChange={setStarting}
            />
          )}
          <Field label="Color">
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {GOAL_COLORS.map((c) => (
                <Pressable
                  key={c.hex}
                  accessibilityRole="radio"
                  accessibilityLabel={c.name}
                  accessibilityState={{ checked: c.hex === color }}
                  onPress={() => setColor(c.hex)}
                  style={[styles.ring, { borderColor: c.hex === color ? p.ink : 'transparent' }]}>
                  <View style={[styles.swatch, { backgroundColor: p[c.fill], borderColor: p.ink }]} />
                </Pressable>
              ))}
            </View>
          </Field>
        </InkBox>
        {goal && (
          <>
            <InkButton
              label={goal.archived ? 'Unarchive goal' : 'Archive goal'}
              kind="secondary"
              busy={busy === 'archive'}
              disabled={busy !== null}
              onPress={() => run('archive', () => updateGoal(id, { archived: !goal.archived }))}
            />
            <InkButton
              label="Delete goal"
              kind="danger"
              busy={busy === 'delete'}
              disabled={busy !== null}
              onPress={() => setConfirmDelete(true)}
            />
          </>
        )}
      </FormBody>
      {confirmDelete && goal && (
        <ConfirmDialog
          message={`Delete “${goal.name}” and everything put toward it? This can’t be undone.`}
          confirmLabel="Delete"
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => {
            setConfirmDelete(false);
            // Skip past the goal's own page: there's nothing left to show on it.
            run('delete', () => deleteGoal(id), () => router.dismissTo('/goals'));
          }}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 16 },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kind: { flexBasis: '47%', flexGrow: 1, minHeight: 46, borderWidth: 2, borderRadius: 14, justifyContent: 'center', paddingHorizontal: 12 },
  kindLabel: { fontFamily: fonts.bodyMedium, fontSize: 14 },
  ring: { width: 50, height: 50, borderRadius: 25, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 38, height: 38, borderRadius: 19, borderWidth: 2.5 },
});
