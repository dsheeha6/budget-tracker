import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { InkButton, Paper } from '@/components/ink';
import { Penny } from '@/components/Penny';
import { sendCode, verifyCode } from '@/lib/auth';
import { fonts, usePalette } from '@/lib/theme';

// Two steps: enter your email, then the code from it. Signing in flips the
// guard in _layout.tsx, which swaps these screens for Home.
export default function SignIn() {
  const p = usePalette();
  const router = useRouter();
  const isNew = useLocalSearchParams<{ new?: string }>().new === '1';
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);

  const address = email.trim().toLowerCase();
  const emailOk = /^\S+@\S+\.\S+$/.test(address);
  const codeOk = code.length >= 6;

  async function send(again = false) {
    if (busy || !emailOk) return;
    setBusy(true);
    setError(null);
    setResent(false);
    const result = await sendCode(address, isNew);
    setBusy(false);
    setError(result.error);
    if (result.error) return;
    setStep('code');
    setResent(again);
  }

  async function verify() {
    if (busy || !codeOk) return;
    setBusy(true);
    setError(null);
    const result = await verifyCode(address, code);
    if (result.error) {
      setBusy(false);
      setError(result.error);
    }
  }

  function back() {
    setError(null);
    if (step === 'code') {
      setStep('email');
      setCode('');
    } else if (router.canGoBack()) router.back();
    else router.replace('/welcome');
  }

  const input = [styles.input, { color: p.ink, backgroundColor: p.card, borderColor: p.ink }];

  return (
    <Paper>
      <SafeAreaView style={styles.fill}>
        <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Pressable onPress={back} accessibilityRole="button" style={styles.back} hitSlop={8}>
              <Text style={[styles.link, { color: p.inkSoft }]}>‹ Back</Text>
            </Pressable>

            <Penny size={120} />
            <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>
              {step === 'code' ? 'Check your email' : isNew ? 'Start your notebook' : 'Welcome back'}
            </Text>

            {step === 'email' ? (
              <View style={styles.form}>
                <Text style={[styles.body, { color: p.inkSoft }]}>
                  {isNew ? 'Penny emails you a code to get started.' : 'Penny emails you a code to log in.'} No password to
                  remember.
                </Text>
                <TextInput
                  key="email"
                  style={input}
                  value={email}
                  onChangeText={setEmail}
                  onSubmitEditing={() => send()}
                  placeholder="you@example.com"
                  placeholderTextColor={p.inkFaint}
                  accessibilityLabel="Email"
                  autoCapitalize="none"
                  autoComplete="email"
                  autoCorrect={false}
                  autoFocus
                  keyboardType="email-address"
                  textContentType="emailAddress"
                  returnKeyType="send"
                />
                <InkButton label="Email me a code" onPress={() => send()} disabled={!emailOk} busy={busy} />
              </View>
            ) : (
              <View style={styles.form}>
                <Text style={[styles.body, { color: p.inkSoft }]}>
                  Enter the code we sent to <Text style={{ fontFamily: fonts.bodyBold, color: p.ink }}>{address}</Text>.
                </Text>
                <TextInput
                  key="code"
                  style={[input, styles.code]}
                  value={code}
                  onChangeText={(text) => setCode(text.replace(/\D/g, '').slice(0, 10))}
                  onSubmitEditing={verify}
                  placeholder="Code"
                  placeholderTextColor={p.inkFaint}
                  accessibilityLabel="Code from the email"
                  autoComplete="one-time-code"
                  autoFocus
                  keyboardType="number-pad"
                  textContentType="oneTimeCode"
                />
                <InkButton label={isNew ? 'Open my notebook' : 'Log in'} onPress={verify} disabled={!codeOk} busy={busy} />
                <Pressable onPress={() => send(true)} disabled={busy} accessibilityRole="button" style={styles.resend}>
                  <Text style={[styles.link, { color: p.inkSoft }]}>{resent ? 'New code sent' : 'Send a new code'}</Text>
                </Pressable>
              </View>
            )}

            {error && (
              <Text accessibilityLiveRegion="polite" style={[styles.body, { color: p.red }]}>
                {error}
              </Text>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Paper>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 24, gap: 12, width: '100%', maxWidth: 480, alignSelf: 'center' },
  back: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  link: { fontFamily: fonts.bodyMedium, fontSize: 16 },
  title: { fontFamily: fonts.hand, fontSize: 32, lineHeight: 40 },
  form: { gap: 16 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  input: { borderWidth: 2, borderRadius: 14, paddingHorizontal: 16, minHeight: 54, fontFamily: fonts.body, fontSize: 18 },
  code: { textAlign: 'center', fontSize: 26, letterSpacing: 6 },
  resend: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
