import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { readSchedule, scheduleDraft, ScheduleFields } from '@/components/BillFields';
import { CoinBurst } from '@/components/CoinBurst';
import { DateField } from '@/components/DateField';
import {
  AmountCard,
  Field,
  FormLoading,
  FormMessage,
  FormScreen,
  Input,
  LoadFailed,
  useClose,
  useLoad,
} from '@/components/form';
import { GoalAmounts } from '@/components/GoalCard';
import { InkBox, InkButton } from '@/components/ink';
import { ConfirmDialog } from '@/components/PennyDialogs';
import { perPeriod } from '@/lib/autosave';
import { dateLabel, today } from '@/lib/dates';
import {
  addContribution,
  deleteContribution,
  getGoal,
  setAutosavePaused,
  startAutosave,
  stopAutosave,
} from '@/lib/goalActions';
import { goalColor, goalKind, type GoalProgress } from '@/lib/goals';
import { newId } from '@/lib/id';
import { money, parseMoney } from '@/lib/money';
import { repeatLabel } from '@/lib/recurring';
import { fonts, usePalette } from '@/lib/theme';
import type { GoalAutosave, GoalContribution } from '@/lib/types';

/** One goal (`?id=`): how it's going, putting money in, auto-save and its history. */
export default function GoalScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const p = usePalette();
  const router = useRouter();
  const close = useClose();
  const { data, failed, reload } = useLoad(useCallback(() => getGoal(id), [id]));
  const goal = data?.goal;
  return (
    <FormScreen
      title={goal ? `${goal.icon} ${goal.name}` : 'Goal'}
      action={
        goal && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit goal"
            hitSlop={12}
            onPress={() => router.push({ pathname: '/goal-form', params: { id } })}>
            <Text style={[styles.link, { color: p.blue }]}>Edit</Text>
          </Pressable>
        )
      }>
      {failed ? (
        <LoadFailed onRetry={reload} />
      ) : !data ? (
        <FormLoading />
      ) : !goal ? (
        <FormMessage text="This goal was deleted." label="Go back" onPress={close} />
      ) : (
        <Goal goal={goal} history={data.history} reload={reload} />
      )}
    </FormScreen>
  );
}

type GoalProps = { goal: GoalProgress; history: GoalContribution[]; reload: () => Promise<void> };

function Goal({ goal: g, history, reload }: GoalProps) {
  const p = usePalette();
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <InkBox fill={p[goalColor(g.color).tint]} radius={24} style={styles.card}>
          <Text style={[styles.label, { color: p.inkSoft }]}>{goalKind(g.kind).done}</Text>
          <GoalAmounts goal={g} />
          {g.perMonth !== null && g.monthsLeft !== null && !g.overdue && (
            <Text style={[styles.small, { color: p.inkSoft }]}>
              Put aside {money(g.perMonth)} a month for {g.monthsLeft} {g.monthsLeft === 1 ? 'month' : 'months'} to
              reach it.
            </Text>
          )}
        </InkBox>
        {!g.archived && <MoneyCard goalId={g.id} reload={reload} />}
        {!g.archived &&
          !g.done &&
          (g.autosave ? (
            <AutosaveCard autosave={g.autosave} verb={goalKind(g.kind).verb} reload={reload} />
          ) : (
            <AutosaveForm goal={g} reload={reload} />
          ))}
        <History entries={history} reload={reload} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function ErrorText({ children }: { children: string | null }) {
  const p = usePalette();
  if (!children) return null;
  return (
    <Text accessibilityLiveRegion="polite" style={[styles.error, { color: p.red }]}>
      {children}
    </Text>
  );
}

/** Put money in or take it out. Clears itself after each save. */
function MoneyCard({ goalId, reload }: { goalId: string; reload: () => Promise<void> }) {
  const p = usePalette();
  const [entryId, setEntryId] = useState(newId);
  const [out, setOut] = useState(false);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [burst, setBurst] = useState(0);
  const endBurst = useCallback(() => setBurst(0), []);

  async function save() {
    if (busy) return;
    Keyboard.dismiss();
    const value = parseMoney(amount);
    if (!(value > 0)) return setError('Enter an amount.');
    if (value >= 10_000_000) return setError('That amount is too large.');
    setError(null);
    setBusy(true);
    const signed = out ? -value : value;
    const problem = await addContribution(entryId, goalId, { amount: signed, date, note: note.trim() || null });
    if (problem) {
      setError(problem);
    } else {
      setEntryId(newId());
      setAmount('');
      setNote('');
      setDate(today());
      setBurst(signed);
      await reload();
    }
    setBusy(false);
  }

  const choice = (label: string, value: boolean) => {
    const on = out === value;
    return (
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ checked: on }}
        onPress={() => setOut(value)}
        style={[
          styles.choice,
          { borderColor: on ? p.ink : p.line, backgroundColor: on ? (value ? p.redTint : p.yellowTint) : p.card },
        ]}>
        <Text style={[styles.link, { color: on ? p.ink : p.inkSoft }]}>{label}</Text>
      </Pressable>
    );
  };

  return (
    <InkBox style={styles.card}>
      <View style={styles.pair}>
        {choice('Add money', false)}
        {choice('Take out', true)}
      </View>
      <AmountCard
        value={amount}
        onChange={(next) => {
          setAmount(next);
          setError(null);
        }}
      />
      <Field label="Date">
        <DateField name="Date" value={date} onChange={setDate} />
      </Field>
      <Field label="Note">
        <Input value={note} onChangeText={setNote} placeholder="Optional" maxLength={100} accessibilityLabel="Note" />
      </Field>
      <ErrorText>{error}</ErrorText>
      <InkButton
        label={out ? 'Take out of goal' : 'Add to goal'}
        kind={out ? 'danger' : 'savings'}
        busy={busy}
        onPress={save}
      />
      {burst !== 0 && <CoinBurst amount={burst} onDone={endBurst} />}
    </InkBox>
  );
}

/** Auto-save that's already set up. */
function AutosaveCard({ autosave: a, verb, reload }: { autosave: GoalAutosave; verb: string; reload: () => Promise<void> }) {
  const p = usePalette();
  const [busy, setBusy] = useState<'pause' | 'stop' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmStop, setConfirmStop] = useState(false);

  async function run(kind: 'pause' | 'stop', action: () => Promise<string | null>) {
    if (busy) return;
    setBusy(kind);
    const problem = await action();
    setError(problem);
    if (!problem) await reload();
    setBusy(null);
  }

  return (
    <InkBox style={styles.card}>
      <Text accessibilityRole="header" style={[styles.heading, { color: p.ink }]}>
        🔁 Auto-{verb}
      </Text>
      <View style={{ opacity: a.paused ? 0.6 : 1 }}>
        <Text style={[styles.amount, { color: p.ink }]}>{money(Number(a.amount))}</Text>
        <Text style={[styles.body, { color: p.inkSoft }]}>
          {repeatLabel(a.every, a.unit)} · {a.paused ? 'paused' : `next ${dateLabel(a.next_date)}`}
        </Text>
      </View>
      <ErrorText>{error}</ErrorText>
      <View style={styles.pair}>
        <View style={{ flex: 1 }}>
          <InkButton
            label={a.paused ? 'Resume' : 'Pause'}
            kind="secondary"
            busy={busy === 'pause'}
            disabled={busy !== null}
            onPress={() => run('pause', () => setAutosavePaused(a, !a.paused))}
          />
        </View>
        <View style={{ flex: 1 }}>
          <InkButton
            label="Stop"
            kind="secondary"
            busy={busy === 'stop'}
            disabled={busy !== null}
            onPress={() => setConfirmStop(true)}
          />
        </View>
      </View>
      {confirmStop && (
        <ConfirmDialog
          message={`Stop auto-${verb}? What it already put in stays.`}
          confirmLabel="Stop"
          onCancel={() => setConfirmStop(false)}
          onConfirm={() => {
            setConfirmStop(false);
            run('stop', () => stopAutosave(a.id));
          }}
        />
      )}
    </InkBox>
  );
}

/** Set up money going in on a schedule. Penny suggests an amount when the goal has a date. */
function AutosaveForm({ goal: g, reload }: { goal: GoalProgress; reload: () => Promise<void> }) {
  const p = usePalette();
  const { verb } = goalKind(g.kind);
  const [id] = useState(newId);
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(g.perMonth !== null ? g.perMonth.toFixed(2) : '');
  const [schedule, setSchedule] = useState(() => scheduleDraft(today()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const when = readSchedule(schedule);
  const suggestion = g.perMonth !== null && typeof when !== 'string' ? perPeriod(g.perMonth, when.every, when.unit) : null;

  async function start() {
    if (busy) return;
    Keyboard.dismiss();
    const value = parseMoney(amount);
    if (!(value > 0)) return setError('Enter an amount.');
    if (value >= 10_000_000) return setError('That amount is too large.');
    if (typeof when === 'string') return setError(when);
    setError(null);
    setBusy(true);
    const problem = await startAutosave(id, g.id, { ...when, amount: value });
    setError(problem);
    if (!problem) await reload();
    setBusy(false);
  }

  return (
    <InkBox style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={styles.face}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.heading, { color: p.ink }]}>🔁 Auto-{verb}</Text>
          <Text style={[styles.body, { color: p.inkSoft }]}>
            Put a set amount toward this goal on a schedule. It’s added on each date.
          </Text>
        </View>
        <Text style={[styles.chevron, { color: p.inkFaint, transform: [{ rotate: open ? '90deg' : '0deg' }] }]}>›</Text>
      </Pressable>
      {open && (
        <>
          <AmountCard label="Each time" value={amount} onChange={setAmount} />
          {suggestion !== null ? (
            <View style={[styles.tip, { backgroundColor: p.yellowTint }]}>
              <Text style={[styles.body, { color: p.ink, flex: 1 }]}>
                Penny suggests <Text style={{ fontFamily: fonts.bodyBold }}>{money(suggestion)}</Text> each time to hit
                your date.
              </Text>
              <Pressable accessibilityRole="button" hitSlop={12} onPress={() => setAmount(suggestion.toFixed(2))}>
                <Text style={[styles.link, { color: p.blue }]}>Use it</Text>
              </Pressable>
            </View>
          ) : (
            g.perMonth === null && (
              <Text style={[styles.small, { color: p.inkSoft }]}>
                Add a “By” date to the goal and Penny will suggest an amount.
              </Text>
            )
          )}
          <ScheduleFields
            draft={schedule}
            onChange={setSchedule}
            label="First date"
            hint="A past date adds every one since then."
            ends={false}
          />
          <ErrorText>{error}</ErrorText>
          <InkButton label={`Start auto-${verb}`} kind="savings" busy={busy} onPress={start} />
        </>
      )}
    </InkBox>
  );
}

function History({ entries, reload }: { entries: GoalContribution[]; reload: () => Promise<void> }) {
  const p = usePalette();
  const [removing, setRemoving] = useState<GoalContribution | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function remove(id: string) {
    setRemoving(null);
    setBusyId(id);
    const problem = await deleteContribution(id);
    setError(problem);
    if (!problem) await reload();
    setBusyId(null);
  }

  return (
    <View style={{ gap: 8 }}>
      <Text accessibilityRole="header" style={[styles.heading, { color: p.ink, paddingHorizontal: 4 }]}>
        History
      </Text>
      <ErrorText>{error}</ErrorText>
      {entries.length === 0 ? (
        <InkBox style={{ padding: 14 }}>
          <Text style={[styles.note, { color: p.inkSoft }]}>nothing put in yet</Text>
        </InkBox>
      ) : (
        <InkBox style={{ paddingVertical: 3 }}>
          {entries.map((c, i) => {
            const amount = Number(c.amount);
            const name = c.note || (amount < 0 ? 'Taken out' : 'Added');
            return (
              <View key={c.id} style={[styles.row, { borderColor: p.line, borderTopWidth: i === 0 ? 0 : 1 }]}>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={[styles.entry, { color: p.ink }]}>
                    {name}
                  </Text>
                  <Text style={[styles.small, { color: p.inkSoft }]}>{dateLabel(c.date)}</Text>
                </View>
                <Text style={[styles.entryAmount, { color: amount < 0 ? p.red : p.green }]}>
                  {amount < 0 ? '−' : '+'}
                  {money(Math.abs(amount))}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${name}, ${money(Math.abs(amount))}`}
                  disabled={busyId !== null}
                  onPress={() => setRemoving(c)}
                  style={styles.remove}>
                  <Text style={[styles.removeMark, { color: p.inkSoft }]}>{busyId === c.id ? '…' : '×'}</Text>
                </Pressable>
              </View>
            );
          })}
        </InkBox>
      )}
      {removing && (
        <ConfirmDialog
          message={`Remove this ${money(Math.abs(Number(removing.amount)))} entry from ${dateLabel(removing.date)}?`}
          confirmLabel="Remove"
          onCancel={() => setRemoving(null)}
          onConfirm={() => remove(removing.id)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 40, gap: 18, width: '100%', maxWidth: 480, alignSelf: 'center' },
  card: { padding: 16, gap: 14 },
  pair: { flexDirection: 'row', gap: 10 },
  choice: { flex: 1, minHeight: 46, borderWidth: 2, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  link: { fontFamily: fonts.hand, fontSize: 16 },
  label: { fontFamily: fonts.hand, fontSize: 17, marginBottom: -8 },
  heading: { fontFamily: fonts.hand, fontSize: 18 },
  amount: { fontFamily: fonts.bodyBold, fontSize: 26 },
  body: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20 },
  small: { fontFamily: fonts.bodyMedium, fontSize: 12.5, lineHeight: 18 },
  error: { fontFamily: fonts.bodyBold, fontSize: 14 },
  note: { fontFamily: fonts.note, fontSize: 24, lineHeight: 28, textAlign: 'center' },
  face: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chevron: { fontFamily: fonts.body, fontSize: 22, lineHeight: 26 },
  tip: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, padding: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 14, minHeight: 56, paddingVertical: 6 },
  entry: { fontFamily: fonts.bodyMedium, fontSize: 15 },
  entryAmount: { fontFamily: fonts.bodyBold, fontSize: 15 },
  remove: { width: 44, height: 44, marginRight: -12, alignItems: 'center', justifyContent: 'center' },
  removeMark: { fontFamily: fonts.body, fontSize: 22, lineHeight: 26 },
});
