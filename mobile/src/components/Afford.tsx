import { useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { CategoryPicker } from '@/components/CategoryPicker';
import { AmountCard, Field, FormBody, Input } from '@/components/form';
import { InkBox, InkButton } from '@/components/ink';
import { Penny, type PennyMood } from '@/components/Penny';
import type { AffordAnswer, BudgetMove, Verdict } from '@/lib/afford';
import { answerFor, FREE_CHECKS, type AffordData, type CheckResult } from '@/lib/affordData';
import { addMonths, monthLabel } from '@/lib/dates';
import { newId } from '@/lib/id';
import { money, moneyShort, parseMoney } from '@/lib/money';
import { fonts, usePalette, type Palette } from '@/lib/theme';
import type { BuyKind } from '@/lib/types';

export type AffordItem = { amount: string; categoryId: string; item: string };

type Props = {
  data: AffordData;
  start: AffordItem;
  /** Uses a free check, or null if it couldn't connect. */
  onCheck: (id: string) => Promise<CheckResult | null>;
  /** Remembers need or want for this category. */
  onKind: (categoryId: string, kind: BuyKind) => void;
  /** Moves budget between categories, or puts a move back. False if it couldn't. */
  onMove: (id: string, move: BudgetMove) => Promise<boolean>;
  onUndo: (id: string) => Promise<boolean>;
  /** `checked` = Penny already answered for this exact price. */
  onLog: (item: AffordItem, checked: boolean) => void;
  onGoal: (item: AffordItem, goal: NonNullable<AffordAnswer['goal']>) => void;
};

/** Ask about a price, then see Penny's answer. */
export function Afford({ data, start, onCheck, onKind, onMove, onUndo, onLog, onGoal }: Props) {
  const p = usePalette();
  const [amount, setAmount] = useState(start.amount);
  const [categoryId, setCategoryId] = useState(start.categoryId);
  const [item, setItem] = useState(start.item);
  // Each category's last pick, including ones made since this opened.
  const [saved, setSaved] = useState<Record<string, BuyKind | null>>(() =>
    Object.fromEntries(data.categories.map((c) => [c.id, c.buy_kind])),
  );
  // Your tap wins. Until you make one, it follows the category.
  const [picked, setPicked] = useState<BuyKind | null>(null);
  const kind = picked ?? saved[categoryId] ?? null;
  const [left, setLeft] = useState(data.left);
  const [answer, setAnswer] = useState<AffordAnswer | null>(null);
  const [out, setOut] = useState(data.left === 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // One check covers one item: trying another price for it is free.
  const check = useRef({ id: '', about: '' });

  const current: AffordItem = { amount, categoryId, item: item.trim() };

  async function ask() {
    if (busy) return;
    Keyboard.dismiss();
    const price = parseMoney(amount);
    if (!(price > 0)) return setError('Enter a price.');
    if (price >= 10_000_000) return setError('That amount is too large.');
    if (!categoryId) return setError('Pick a category.');
    if (!kind) return setError('Tap “Need it” or “Want it”.');
    setError(null);
    const about = `${categoryId}|${current.item.toLowerCase()}`;
    if (check.current.about !== about) check.current = { id: newId(), about };
    setBusy(true);
    const result = await onCheck(check.current.id);
    setBusy(false);
    if (!result) return setError('Penny couldn’t check that. Check your connection and try again.');
    setLeft(result.left);
    if (!result.allowed) return setOut(true);
    setAnswer(answerFor(data, price, kind, categoryId));
    if (saved[categoryId] !== kind) {
      setSaved({ ...saved, [categoryId]: kind });
      onKind(categoryId, kind);
    }
  }

  if (answer)
    return (
      <Answer
        answer={answer}
        item={current}
        left={left}
        month={data.month}
        onMove={onMove}
        onUndo={onUndo}
        onLog={() => onLog(current, true)}
        onGoal={() => onGoal(current, answer.goal!)}
        onAgain={() => setAnswer(null)}
      />
    );
  if (out) return <OutOfChecks month={data.month} onLog={() => onLog(current, false)} />;

  return (
    <FormBody saveLabel="Ask Penny" onSave={ask} saving={busy} disabled={busy} error={error}>
      <AmountCard value={amount} onChange={setAmount} autoFocus={!start.amount} />
      <View style={{ gap: 8 }}>
        <Text style={[styles.label, { color: p.ink }]}>Do you…</Text>
        <View accessibilityRole="radiogroup" style={styles.kinds}>
          {KINDS.map((k) => (
            <KindButton
              key={k.key}
              label={k.label}
              selected={k.key === kind}
              onPress={() => {
                Keyboard.dismiss();
                setPicked(k.key);
                setError(null);
              }}
            />
          ))}
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <Text style={[styles.label, { color: p.ink }]}>Category</Text>
        <CategoryPicker
          categories={data.categories}
          groups={data.groups}
          value={categoryId}
          onChange={(next) => {
            Keyboard.dismiss();
            setCategoryId(next);
            setError(null);
          }}
        />
      </View>
      <InkBox style={styles.card}>
        <Field label="What is it?">
          <Input
            value={item}
            onChangeText={setItem}
            placeholder="Optional"
            accessibilityLabel="What is it"
            maxLength={50}
          />
        </Field>
      </InkBox>
      {left !== null && <Text style={[styles.small, { color: p.inkSoft }]}>{checksLeft(left)}</Text>}
    </FormBody>
  );
}

const KINDS: { key: BuyKind; label: string }[] = [
  { key: 'need', label: 'Need it' },
  { key: 'want', label: 'Want it' },
];

// Looks like a category tile: the picked one is pressed in and filled blue.
function KindButton({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const p = usePalette();
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={onPress} style={{ flex: 1 }}>
      {({ pressed }) => {
        const down = selected || pressed;
        return (
          <View style={down && { transform: [{ translateX: 2 }, { translateY: 2 }] }}>
            <InkBox
              fill={selected ? p.blue : p.card}
              radius={16}
              strokeWidth={selected ? 2.5 : 2}
              shadow={down ? 0 : 2}
              style={styles.kind}>
              <Text style={[styles.kindLabel, { color: selected ? p.onAccent : p.ink }]}>{label}</Text>
            </InkBox>
          </View>
        );
      }}
    </Pressable>
  );
}

function checksLeft(left: number) {
  if (left === 0) return 'That was your last free check this month.';
  return `${left} free ${left === 1 ? 'check' : 'checks'} left this month.`;
}

const LOOK: Record<Verdict, { mood: PennyMood; color: keyof Palette; tint: keyof Palette }> = {
  yes: { mood: 'happy', color: 'green', tint: 'greenTint' },
  'yes-if': { mood: 'teaching', color: 'blue', tint: 'blueTint' },
  'not-yet': { mood: 'worried', color: 'red', tint: 'redTint' },
  save: { mood: 'teaching', color: 'ink', tint: 'yellowTint' },
};

type AnswerProps = Pick<Props, 'onMove' | 'onUndo'> & {
  answer: AffordAnswer;
  item: AffordItem;
  left: number | null;
  month: string;
  onLog: () => void;
  onGoal: () => void;
  onAgain: () => void;
};

function Answer({ answer, item, left, month, onMove, onUndo, onLog, onGoal, onAgain }: AnswerProps) {
  const p = usePalette();
  const { move } = answer;
  const [moved, setMoved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Kept until a move is undone, so trying again after a lost reply can't move it twice.
  const moveId = useRef('');
  const look = LOOK[moved ? 'yes' : answer.verdict];
  const fits = answer.verdict === 'yes' || answer.verdict === 'yes-if';
  const thisMonth = monthLabel(month).split(' ')[0];

  async function change(to: 'moved' | 'back') {
    if (busy || !move) return;
    if (to === 'moved' && !moveId.current) moveId.current = newId();
    setError(null);
    setBusy(true);
    const ok = to === 'moved' ? await onMove(moveId.current, move) : await onUndo(moveId.current);
    setBusy(false);
    if (!ok) return setError('Penny couldn’t change that. Check your connection and try again.');
    if (to === 'back') moveId.current = '';
    setMoved(to === 'moved');
  }

  const note =
    moved && move
      ? `${move.parts.map((d) => `${moneyShort(d.amount)} from ${d.name}`).join(' and ')}, just for ${thisMonth}.`
      : answer.note;
  // The category that got the money is the first row; the month's total doesn't change.
  const rows =
    moved && move
      ? [
          { ...answer.after[0], left: Math.round((answer.after[0].left + move.total) * 100) / 100 },
          ...move.parts.map((d) => ({ label: d.name, left: d.left })),
          ...answer.after.slice(1),
        ]
      : answer.after;
  // A category that was already over still is, just by less.
  const title = !moved ? answer.title : rows[0].left >= 0 ? 'Moved. Now it fits' : 'Moved';
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.peek}>
        <Penny size={116} mood={look.mood} />
      </View>
      <InkBox radius={26} style={[styles.card, { paddingTop: 58 }]}>
        <Text style={[styles.body, { color: p.inkSoft }]}>
          {item.item ? `${item.item} · ` : ''}
          {money(parseMoney(item.amount))}
        </Text>
        <View accessibilityLiveRegion="polite" style={{ gap: 6 }}>
          <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>
            {title}
          </Text>
          <Text style={[styles.note, { color: p[look.color] }]}>{note}</Text>
        </View>
        <InkBox fill={p[look.tint]} radius={14} strokeWidth={2} shadow={0} style={styles.numbers}>
          <Text style={[styles.small, { color: p.inkSoft }]}>If you buy it now</Text>
          {rows.map((row) => (
            <View key={row.label} style={styles.row}>
              <Text numberOfLines={1} style={[styles.body, { color: p.ink, flexShrink: 1 }]}>
                {row.label}
              </Text>
              <Text style={[styles.body, { fontFamily: fonts.bodyBold, color: row.left < 0 ? p.red : p.ink }]}>
                {row.left < 0 ? `${money(-row.left)} over` : `${money(row.left)} left`}
              </Text>
            </View>
          ))}
        </InkBox>
        {!moved &&
          answer.extra.map((line) => (
            <Text key={line} style={[styles.body, { color: p.ink }]}>
              {line}
            </Text>
          ))}
        {error && (
          <Text accessibilityLiveRegion="polite" style={[styles.body, { fontFamily: fonts.bodyBold, color: p.red }]}>
            {error}
          </Text>
        )}
        {move && !moved && (
          <InkButton label={`Move ${moneyShort(move.total)} to ${move.toName}`} busy={busy} onPress={() => change('moved')} />
        )}
        {answer.goal && <InkButton label="Start a goal" kind="savings" onPress={onGoal} />}
        {fits && (!move || moved) && <InkButton label="Log it" disabled={busy} onPress={onLog} />}
        {!moved && <InkButton label="Try another price" kind="secondary" disabled={busy} onPress={onAgain} />}
        {moved ? (
          <TextButton label="Put it back" disabled={busy} onPress={() => change('back')} />
        ) : (
          (!fits || move) && (
            <TextButton label={move ? 'Log it without moving' : 'Log it anyway'} disabled={busy} onPress={onLog} />
          )
        )}
      </InkBox>
      <Text style={[styles.small, { color: p.inkSoft, textAlign: 'center' }]}>
        Based on your budget, not your bank balance.{left !== null ? ` ${checksLeft(left)}` : ''}
      </Text>
    </ScrollView>
  );
}

function TextButton({ label, disabled, onPress }: { label: string; disabled: boolean; onPress: () => void }) {
  const p = usePalette();
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={styles.anyway}>
      <Text style={[styles.anywayLabel, { color: p.inkSoft }]}>{label}</Text>
    </Pressable>
  );
}

function OutOfChecks({ month, onLog }: { month: string; onLog: () => void }) {
  const p = usePalette();
  const next = monthLabel(addMonths(month, 1)).split(' ')[0];
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.peek}>
        <Penny size={116} />
      </View>
      <InkBox radius={26} style={[styles.card, { paddingTop: 58 }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>
          That’s all {FREE_CHECKS} for this month
        </Text>
        <Text style={[styles.note, { color: p.blue }]}>you get {FREE_CHECKS} more on {next} 1.</Text>
        <Text style={[styles.body, { color: p.inkSoft }]}>
          Until then, Home shows what’s left in every category.
        </Text>
        <InkButton label="Add a purchase" kind="secondary" onPress={onLog} />
      </InkBox>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 14, width: '100%', maxWidth: 480, alignSelf: 'center' },
  peek: { alignItems: 'center', marginBottom: -70, zIndex: 1 },
  card: { padding: 18, gap: 14 },
  label: { fontFamily: fonts.hand, fontSize: 18, paddingHorizontal: 4 },
  title: { fontFamily: fonts.hand, fontSize: 26, lineHeight: 32 },
  note: { fontFamily: fonts.note, fontSize: 26, lineHeight: 29 },
  body: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 21 },
  small: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18 },
  kinds: { flexDirection: 'row', gap: 10 },
  kind: { minHeight: 50, alignItems: 'center', justifyContent: 'center' },
  kindLabel: { fontFamily: fonts.hand, fontSize: 16 },
  numbers: { padding: 13, gap: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  anyway: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  anywayLabel: { fontFamily: fonts.bodyBold, fontSize: 16 },
});
