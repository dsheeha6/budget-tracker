import { useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, Keyboard, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Bob } from '@/components/Bob';
import { AmountCard, cleanAmount, Field, Input } from '@/components/form';
import { InkBar, InkBox, InkButton, Paper } from '@/components/ink';
import { Logo } from '@/components/Logo';
import { Penny } from '@/components/Penny';
import { useAuth } from '@/lib/auth';
import { finishSetup, newSetupIds, skipSetup } from '@/lib/firstRun';
import { PAY_FREQUENCIES, paychecksPerMonth } from '@/lib/income';
import { moneyShort, parseMoney } from '@/lib/money';
import { STARTERS, suggestBudget } from '@/lib/onboarding';
import { fonts, usePalette } from '@/lib/theme';
import type { PayFrequency } from '@/lib/types';

// First run: Penny's four lessons after a hello. Nothing is saved until the end.
const STEPS = ['pay', 'cats', 'budgets', 'purchase'] as const;

export default function Setup() {
  const p = usePalette();
  const router = useRouter();
  const userId = useAuth().session?.user.id ?? '';
  const [index, setIndex] = useState(-1); // -1 is the hello
  const [pay, setPay] = useState('');
  const [frequency, setFrequency] = useState<PayFrequency>('biweekly');
  const [picked, setPicked] = useState(() => STARTERS.filter((s) => s.picked).map((s) => s.name));
  const [budgets, setBudgets] = useState<Record<string, string>>({});
  const [amount, setAmount] = useState('');
  const [merchant, setMerchant] = useState('');
  const [boughtIn, setBoughtIn] = useState('');
  const [ids] = useState(() => newSetupIds(STARTERS));
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const step = STEPS[index];
  const payAmount = pay === '' ? null : parseMoney(pay);
  const payOk = payAmount === null || !Number.isNaN(payAmount);
  const monthly = payAmount ? payAmount * paychecksPerMonth(frequency) : null;
  const chosen = STARTERS.filter((s) => picked.includes(s.name));
  const budgetOf = (s: (typeof STARTERS)[number]) => budgets[s.name] ?? String(suggestBudget(s.share, monthly));
  const planned = chosen.reduce((sum, s) => sum + (parseMoney(budgetOf(s)) || 0), 0);
  // Going back can unpick the category the purchase was filed under.
  const purchaseIn = picked.includes(boughtIn) ? boughtIn : '';

  function go(to: number) {
    Keyboard.dismiss();
    setError(null);
    setIndex(to);
  }

  // Android's back button steps back a lesson.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (index < 0) return false;
      if (!busy) go(index - 1);
      return true;
    });
    return () => sub.remove();
  }, [index, busy]);

  // Waits for the tabs, which a new account doesn't have until it's done here.
  useEffect(() => {
    if (done) router.dismissTo('/');
  }, [done, router]);

  function skip() {
    skipSetup(userId);
    setDone(true);
  }

  async function finish(withPurchase: boolean) {
    if (busy) return;
    const spent = parseMoney(amount);
    if (withPurchase && !(spent > 0)) return setError('How much was it?');
    if (withPurchase && !purchaseIn) return setError('Pick a category for it.');
    Keyboard.dismiss();
    setError(null);
    setBusy(true);
    const problem = await finishSetup(
      userId,
      {
        payAmount: payAmount || null,
        payFrequency: frequency,
        categories: chosen.map((starter) => ({ starter, budget: parseMoney(budgetOf(starter)) || 0 })),
        purchase: withPurchase ? { amount: spent, merchant, category: purchaseIn } : null,
      },
      ids,
    );
    setBusy(false);
    if (problem) setError(problem);
    else setDone(true);
  }

  if (!step) {
    return (
      <Paper>
        <SafeAreaView style={styles.fill}>
          <ScrollView contentContainerStyle={[styles.page, styles.hello]}>
            <Logo size={52} align="center" />
            <Text style={[styles.says, styles.stretch, { color: p.inkSoft }]}>your budget notebook</Text>
            <Bob>
              <Penny size={190} cap />
            </Bob>
            <InkBox style={[styles.card, styles.stretch]}>
              <Text accessibilityRole="header" style={[styles.heading, { color: p.ink }]}>
                Hi, I’m Penny!
              </Text>
              <Text style={[styles.body, { color: p.inkSoft }]}>
                I’m your budget teacher. Four quick lessons: your paycheck, your categories, your budgets and your first
                purchase. Two minutes, tops. Fair warning: I get dramatic when you overspend.
              </Text>
            </InkBox>
          </ScrollView>
          <View style={styles.footer}>
            <InkButton label="Let’s go" onPress={() => go(0)} />
            <TextButton label="Skip setup, I’ll do it myself" onPress={skip} />
          </View>
        </SafeAreaView>
      </Paper>
    );
  }

  const last = step === 'purchase';
  return (
    <Paper>
      <SafeAreaView style={styles.fill}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            disabled={busy}
            onPress={() => go(index - 1)}
            style={styles.back}>
            <Text style={[styles.backMark, { color: p.ink }]}>‹</Text>
          </Pressable>
          <View accessible accessibilityLabel={`Step ${index + 1} of ${STEPS.length}`} style={styles.dots}>
            {STEPS.map((s, i) => (
              <View
                key={s}
                style={[
                  styles.dot,
                  { borderColor: p.ink },
                  i < index && { backgroundColor: p.ink },
                  i === index && { width: 26, backgroundColor: p.blue },
                ]}
              />
            ))}
          </View>
          <View style={styles.headerRight}>
            <TextButton label={last ? 'Later' : 'Skip'} disabled={busy} onPress={last ? () => finish(false) : skip} />
          </View>
        </View>

        <KeyboardAvoidingView style={styles.fill} behavior="padding">
          {/* A new key per step starts each one at the top. */}
          <ScrollView key={step} style={styles.fill} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
            {step === 'pay' && (
              <>
                <PennySays>
                  Lesson one: how much actually lands in your account each payday? After taxes. We don’t count money that’s
                  already gone.
                </PennySays>
                <Title>Your paycheck</Title>
                <AmountCard label="Take-home per paycheck" value={pay} onChange={setPay} />
                <Field label="How often?">
                  <View style={styles.choices}>
                    {PAY_FREQUENCIES.map((f) => (
                      <View key={f.value} style={styles.half}>
                        <Choice label={f.label} on={frequency === f.value} role="radio" onPress={() => setFrequency(f.value)} />
                      </View>
                    ))}
                  </View>
                </Field>
                {monthly ? (
                  <Text style={[styles.body, { color: p.inkSoft }]}>
                    That’s about{' '}
                    <Text style={{ fontFamily: fonts.bodyBold, color: p.ink }}>{moneyShort(Math.round(monthly))} a month</Text> to
                    plan with.
                  </Text>
                ) : (
                  <Text style={[styles.body, { color: payOk ? p.inkSoft : p.red }]}>
                    {payOk ? 'Rather not say? Leave it blank and I’ll guess.' : 'That doesn’t look like an amount.'}
                  </Text>
                )}
              </>
            )}

            {step === 'cats' && (
              <>
                <PennySays>Where does your money go? Tap the ones that fit. Be honest, I’ll find out anyway.</PennySays>
                <View style={styles.between}>
                  <Title>Pick categories</Title>
                  <Text style={[styles.strong, { color: p.inkSoft }]}>{picked.length} picked</Text>
                </View>
                <View style={styles.choices}>
                  {STARTERS.map((s) => {
                    const on = picked.includes(s.name);
                    return (
                      <View key={s.name} style={styles.third}>
                        <Choice
                          label={s.name}
                          icon={s.icon}
                          tall
                          on={on}
                          role="checkbox"
                          onPress={() =>
                            setPicked((now) => (now.includes(s.name) ? now.filter((n) => n !== s.name) : [...now, s.name]))
                          }
                        />
                      </View>
                    );
                  })}
                </View>
                <Text style={[styles.small, { color: p.inkSoft }]}>
                  You can add your own, rename or delete any of these later.
                </Text>
              </>
            )}

            {step === 'budgets' && (
              <>
                <PennySays>
                  {monthly
                    ? 'I penciled in a plan from your paycheck. Some of these are me being generous.'
                    : 'No paycheck? Fine, I guessed. Change anything that looks off.'}
                </PennySays>
                <Title>Monthly budgets</Title>
                {monthly !== null && <PlanSoFar planned={planned} monthly={monthly} />}
                <InkBox style={styles.list}>
                  {chosen.map((s, i) => (
                    <View key={s.name} style={[styles.budgetRow, i > 0 && { borderTopWidth: 1, borderColor: p.line }]}>
                      <Text maxFontSizeMultiplier={1.2} style={styles.icon}>
                        {s.icon}
                      </Text>
                      <Text numberOfLines={1} style={[styles.strong, styles.fill, { color: p.ink }]}>
                        {s.name}
                      </Text>
                      <View style={[styles.budgetBox, { borderColor: p.ink, backgroundColor: p.paper }]}>
                        <Text style={[styles.body, { color: p.inkSoft }]}>$</Text>
                        <TextInput
                          value={budgetOf(s)}
                          onChangeText={(text) => setBudgets((now) => ({ ...now, [s.name]: cleanAmount(text) }))}
                          placeholder="0"
                          placeholderTextColor={p.inkFaint}
                          accessibilityLabel={`${s.name} budget`}
                          keyboardType="decimal-pad"
                          selectTextOnFocus
                          maxFontSizeMultiplier={1.2}
                          maxLength={9}
                          style={[styles.budgetInput, { color: p.ink }]}
                        />
                      </View>
                    </View>
                  ))}
                </InkBox>
              </>
            )}

            {last && (
              <>
                <PennySays>Final exam! Log something you bought today. Even a coffee. Especially a coffee.</PennySays>
                <Title>Your first purchase</Title>
                <AmountCard value={amount} onChange={setAmount} />
                <Field label="What was it?">
                  <Input
                    value={merchant}
                    onChangeText={setMerchant}
                    placeholder="Oat latte"
                    maxLength={100}
                    accessibilityLabel="What was it?"
                  />
                </Field>
                <Field label="Category">
                  <View style={styles.choices}>
                    {chosen.map((s) => (
                      <Choice
                        key={s.name}
                        label={`${s.icon} ${s.name}`}
                        on={purchaseIn === s.name}
                        role="radio"
                        onPress={() => setBoughtIn(s.name)}
                      />
                    ))}
                  </View>
                </Field>
                <TextButton label="I haven’t bought anything yet" disabled={busy} onPress={() => finish(false)} />
              </>
            )}
          </ScrollView>

          <View style={[styles.footer, styles.ruled, { borderColor: p.line, backgroundColor: p.paper }]}>
            {error && (
              <Text accessibilityLiveRegion="polite" style={[styles.strong, { color: p.red }]}>
                {error}
              </Text>
            )}
            {last ? (
              <InkButton label="Add it and finish" busy={busy} onPress={() => finish(true)} />
            ) : (
              <InkButton
                label={step === 'budgets' ? 'Looks good' : 'Next'}
                disabled={step === 'pay' ? !payOk : picked.length === 0}
                onPress={() => go(index + 1)}
              />
            )}
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Paper>
  );
}

/** How much of the paycheck the budgets use up. */
function PlanSoFar({ planned, monthly }: { planned: number; monthly: number }) {
  const p = usePalette();
  const left = Math.round(monthly - planned);
  return (
    <InkBox fill={p.blueTint} style={styles.card}>
      <View style={styles.between}>
        <Text style={[styles.strong, { color: p.ink }]}>Planned {moneyShort(planned)}</Text>
        <Text style={[styles.strong, { color: p.inkSoft }]}>of {moneyShort(Math.round(monthly))} take-home</Text>
      </View>
      <InkBar pct={Math.min(100, (planned / monthly) * 100)} color={left < 0 ? p.red : p.blue} />
      <Text style={[styles.small, { color: p.ink }]}>
        {left < 0 ? `${moneyShort(-left)} more than you make. Bold.` : `${moneyShort(left)} left for bills and goals`}
      </Text>
    </InkBox>
  );
}

function Title({ children }: { children: string }) {
  const p = usePalette();
  return (
    <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>
      {children}
    </Text>
  );
}

/** Teacher Penny with a speech bubble. */
function PennySays({ children }: { children: ReactNode }) {
  const p = usePalette();
  return (
    <View style={styles.teacher}>
      <Penny size={76} mood="teaching" cap />
      <InkBox radius={16} shadow={3} style={styles.bubble}>
        <Text style={[styles.says, { color: p.ink }]}>{children}</Text>
      </InkBox>
    </View>
  );
}

type ChoiceProps = {
  label: string;
  icon?: string;
  on: boolean;
  tall?: boolean;
  role: 'radio' | 'checkbox';
  onPress: () => void;
};

/** A tappable inked tile: blue when picked. */
function Choice({ label, icon, on, tall, role, onPress }: ChoiceProps) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={({ pressed }) => pressed && { opacity: 0.7 }}>
      <InkBox fill={on ? p.blue : p.card} radius={12} shadow={3} style={[styles.choice, tall && styles.tall]}>
        {icon && (
          <Text maxFontSizeMultiplier={1.2} style={styles.icon}>
            {icon}
          </Text>
        )}
        <Text
          numberOfLines={1}
          maxFontSizeMultiplier={1.2}
          style={[styles.choiceLabel, { color: on ? p.onAccent : p.ink }]}>
          {label}
        </Text>
      </InkBox>
    </Pressable>
  );
}

function TextButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const p = usePalette();
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} hitSlop={6} style={styles.textButton}>
      <Text style={[styles.strong, { color: p.inkSoft }]}>{label}</Text>
    </Pressable>
  );
}

const column = { width: '100%', maxWidth: 480, alignSelf: 'center' } as const;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  stretch: { alignSelf: 'stretch', textAlign: 'center' },
  page: { ...column, padding: 16, gap: 18 },
  hello: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  header: { ...column, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingTop: 8 },
  back: { width: 64, height: 44, paddingLeft: 14, justifyContent: 'center' },
  backMark: { fontFamily: fonts.body, fontSize: 34, lineHeight: 40 },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 11, height: 11, borderRadius: 6, borderWidth: 2 },
  headerRight: { width: 64, alignItems: 'center' },
  footer: { ...column, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, gap: 8 },
  ruled: { borderTopWidth: 1 },
  card: { padding: 16, gap: 8 },
  between: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 },
  title: { fontFamily: fonts.hand, fontSize: 28, lineHeight: 36, flexShrink: 1 },
  heading: { fontFamily: fonts.hand, fontSize: 24, lineHeight: 30 },
  body: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 22 },
  strong: { fontFamily: fonts.bodyBold, fontSize: 15 },
  small: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 19 },
  says: { fontFamily: fonts.note, fontSize: 24, lineHeight: 27 },
  teacher: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  bubble: { flex: 1, paddingHorizontal: 14, paddingVertical: 12 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  half: { flexBasis: '45%', flexGrow: 1 },
  third: { flexBasis: '30%', flexGrow: 1 },
  choice: { minHeight: 46, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 8 },
  tall: { minHeight: 84, gap: 4, paddingHorizontal: 4 },
  choiceLabel: { fontFamily: fonts.hand, fontSize: 15, lineHeight: 20 },
  icon: { fontSize: 24, lineHeight: 30, width: 32, textAlign: 'center' },
  list: { paddingHorizontal: 16, paddingVertical: 4 },
  budgetRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10 },
  budgetBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderRadius: 12, paddingHorizontal: 10 },
  budgetInput: { fontFamily: fonts.bodyBold, fontSize: 16, width: 76, height: 42, paddingVertical: 0, textAlign: 'right' },
  textButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
