import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Toggle } from '@/components/form';
import { InkBox, InkButton } from '@/components/ink';
import { ConfirmDialog } from '@/components/PennyDialogs';
import { PennyTip } from '@/components/PennyTip';
import { TabScreen } from '@/components/TabScreen';
import { deleteAccount } from '@/lib/account';
import { useAuth } from '@/lib/auth';
import { replayTour } from '@/lib/firstRun';
import { monthlyIncome, PAY_FREQUENCIES } from '@/lib/income';
import { money } from '@/lib/money';
import { setPrefs, usePrefs, type ThemeChoice } from '@/lib/prefs';
import { getSettings, type Settings as Saved } from '@/lib/profile';
import { supabase } from '@/lib/supabase';
import { fonts, usePalette } from '@/lib/theme';
import { useMonth } from '@/lib/useMonth';

export default function Settings() {
  const p = usePalette();
  const result = useMonth('all', getSettings);
  return (
    <TabScreen
      header={
        <>
          <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>
            Settings
          </Text>
          <PennyTip id="settings" title="The control room">
            Your paycheck, light or dark mode, and my over-budget alerts live here. Muting me is allowed. Rude, but allowed.
          </PennyTip>
        </>
      }
      result={result}
      footer={
        <>
          <AppearanceCard />
          <WarnCard />
          <TourCard />
          <AccountCard isPro={result.data?.is_pro} />
        </>
      }>
      {(saved) => <MoneyCards saved={saved} />}
    </TabScreen>
  );
}

function MoneyCards({ saved }: { saved: Saved }) {
  const income = monthlyIncome(saved);
  const paid = PAY_FREQUENCIES.find((f) => f.value === saved.pay_frequency)?.label.toLowerCase();
  return (
    <>
      <LinkCard
        href="/pay"
        title="Your paycheck"
        value={income ? money(Number(saved.pay_amount)) : 'Not set'}
        detail={
          income
            ? `${paid}, ${income.isAverage ? 'about ' : ''}${money(income.takeHome)} a month`
            : 'Add it and Penny checks your budget fits.'
        }
      />
      <LinkCard
        href="/overall-budget"
        title="Overall monthly budget"
        value={saved.monthly_budget === null ? 'Automatic' : money(Number(saved.monthly_budget))}
        detail={saved.monthly_budget === null ? 'Your categories and bills, added up.' : 'Used in place of your categories and bills added up.'}
      />
    </>
  );
}

function LinkCard({ href, title, value, detail }: { href: Href; title: string; value: string; detail: string }) {
  const p = usePalette();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${value}`}
      onPress={() => router.push(href)}
      style={({ pressed }) => pressed && { opacity: 0.7 }}>
      <InkBox style={[styles.card, styles.row]}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.heading, { color: p.ink }]}>{title}</Text>
          <Text style={[styles.value, { color: p.ink }]}>{value}</Text>
          <Text style={[styles.small, { color: p.inkSoft }]}>{detail}</Text>
        </View>
        <Text style={[styles.chevron, { color: p.inkSoft }]}>›</Text>
      </InkBox>
    </Pressable>
  );
}

// Doodle icons, same as the web app's AppearanceSettings.
const THEMES: { value: ThemeChoice; label: string; d: string }[] = [
  {
    value: 'system',
    label: 'Match phone',
    d: 'M8 3.5h8c.8 0 1.5.7 1.5 1.5v14c0 .8-.7 1.5-1.5 1.5H8c-.8 0-1.5-.7-1.5-1.5V5c0-.8.7-1.5 1.5-1.5zM11 17.5h2',
  },
  {
    value: 'light',
    label: 'Light',
    d: 'M12 8.2a3.8 3.8 0 1 0 .1 0zM12 2.8v2.2M12 19v2.2M2.8 12H5M19 12h2.2M5.5 5.5l1.6 1.6M16.9 16.9l1.6 1.6M5.5 18.5l1.6-1.6M16.9 7.1l1.6-1.6',
  },
  { value: 'dark', label: 'Dark', d: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z' },
];

function AppearanceCard() {
  const p = usePalette();
  const { theme } = usePrefs();
  return (
    <InkBox style={styles.card}>
      <Text style={[styles.heading, { color: p.ink }]}>Appearance</Text>
      <View style={styles.row}>
        {THEMES.map((t) => {
          const picked = t.value === theme;
          const color = picked ? p.ink : p.inkSoft;
          return (
            <Pressable
              key={t.value}
              accessibilityRole="radio"
              accessibilityLabel={t.label}
              accessibilityState={{ checked: picked }}
              onPress={() => setPrefs({ theme: t.value })}
              style={{ flex: 1 }}>
              <InkBox
                fill={picked ? p.blueTint : p.card}
                radius={14}
                strokeWidth={picked ? 2.5 : 1.8}
                shadow={picked ? 3 : 0}
                style={styles.theme}>
                <Svg width={28} height={28} viewBox="0 0 24 24" fill="none">
                  <Path d={t.d} stroke={color} strokeWidth={picked ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round" />
                </Svg>
                <Text
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.2}
                  style={[styles.themeLabel, { color, fontFamily: picked ? fonts.hand : fonts.bodyMedium }]}>
                  {t.label}
                </Text>
              </InkBox>
            </Pressable>
          );
        })}
      </View>
    </InkBox>
  );
}

function WarnCard() {
  const p = usePalette();
  const { warnOver } = usePrefs();
  return (
    <InkBox style={[styles.card, styles.row]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.heading, { color: p.ink }]}>Warn me before I go over</Text>
        <Text style={[styles.small, { color: p.inkSoft }]}>Penny checks in when a purchase would bust a category.</Text>
      </View>
      <Toggle label="Warn me before I go over" value={warnOver} onChange={(on) => setPrefs({ warnOver: on })} />
    </InkBox>
  );
}

function TourCard() {
  const p = usePalette();
  const router = useRouter();
  const { session } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function replay() {
    if (!session) return;
    setBusy(true);
    setError(null);
    const problem = await replayTour(session.user.id);
    setBusy(false);
    if (problem) setError(problem);
    else router.navigate('/');
  }

  return (
    <InkBox style={styles.card}>
      <View style={{ gap: 2 }}>
        <Text style={[styles.heading, { color: p.ink }]}>Penny’s tour</Text>
        <Text style={[styles.small, { color: p.inkSoft }]}>See the tour of Home and the tips on each tab again.</Text>
      </View>
      {error && (
        <Text accessibilityLiveRegion="polite" style={[styles.small, { color: p.red }]}>
          {error}
        </Text>
      )}
      <InkButton label="Replay the tour" kind="secondary" onPress={replay} busy={busy} />
    </InkBox>
  );
}

function AccountCard({ isPro }: { isPro: boolean | undefined }) {
  const p = usePalette();
  const { session } = useAuth();
  const [busy, setBusy] = useState<'signOut' | 'delete' | null>(null);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signOut() {
    setBusy('signOut');
    setError(null);
    // "local" leaves the web app signed in.
    await supabase.auth.signOut({ scope: 'local' });
    setBusy(null);
  }

  async function remove() {
    setAsking(false);
    if (!session || busy) return;
    setBusy('delete');
    setError(null);
    const problem = await deleteAccount(session.user.id);
    setBusy(null);
    setError(problem);
  }

  return (
    <InkBox style={styles.card}>
      <View style={{ gap: 2 }}>
        <Text style={[styles.small, { color: p.inkSoft }]}>Signed in as</Text>
        <Text style={[styles.value, { color: p.ink }]}>{session?.user.email}</Text>
        {isPro !== undefined && (
          <Text style={[styles.small, { color: p.inkSoft }]}>{isPro ? 'Pro plan ✨' : 'Free plan'}</Text>
        )}
      </View>
      <InkButton label="Sign out" kind="secondary" onPress={signOut} busy={busy === 'signOut'} disabled={busy !== null} />
      {error && (
        <Text accessibilityLiveRegion="polite" style={[styles.small, { color: p.red }]}>
          {error}
        </Text>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: busy !== null, busy: busy === 'delete' }}
        disabled={busy !== null}
        onPress={() => setAsking(true)}
        style={styles.delete}>
        <Text style={[styles.deleteLabel, { color: p.red }]}>
          {busy === 'delete' ? 'Deleting your account…' : 'Delete my account'}
        </Text>
      </Pressable>
      {asking && (
        <ConfirmDialog
          message={`This deletes the Penny account for ${session?.user.email} and everything in it, on the web too: budgets, purchases, bills, goals and receipt photos. It can’t be undone.`}
          confirmLabel="Delete it all"
          onConfirm={remove}
          onCancel={() => setAsking(false)}
        />
      )}
    </InkBox>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.hand, fontSize: 28 },
  card: { padding: 16, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heading: { fontFamily: fonts.hand, fontSize: 17 },
  value: { fontFamily: fonts.bodyBold, fontSize: 16 },
  small: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18 },
  chevron: { fontFamily: fonts.body, fontSize: 28, lineHeight: 34 },
  theme: { alignItems: 'center', gap: 4, paddingVertical: 12, paddingHorizontal: 4 },
  themeLabel: { fontSize: 13 },
  delete: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  deleteLabel: { fontFamily: fonts.bodyBold, fontSize: 15 },
});
