import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { InkBox, InkButton, Paper } from '@/components/ink';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { fonts, usePalette } from '@/lib/theme';

// Just the account for now; pay, appearance and the rest are still on the web app.
export default function Settings() {
  const p = usePalette();
  const { session } = useAuth();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    // "local" leaves the web app signed in.
    await supabase.auth.signOut({ scope: 'local' });
    setBusy(false);
  }

  return (
    <Paper>
      <SafeAreaView edges={['top']} style={styles.screen}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>
          Settings
        </Text>
        <InkBox style={styles.card}>
          <Text style={[styles.label, { color: p.inkSoft }]}>Signed in as</Text>
          <Text style={[styles.email, { color: p.ink }]}>{session?.user.email}</Text>
          <InkButton label="Sign out" kind="secondary" onPress={signOut} busy={busy} />
        </InkBox>
      </SafeAreaView>
    </Paper>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 16, gap: 16, width: '100%', maxWidth: 480, alignSelf: 'center' },
  title: { fontFamily: fonts.hand, fontSize: 28 },
  card: { padding: 18 },
  label: { fontFamily: fonts.body, fontSize: 14 },
  email: { fontFamily: fonts.bodyBold, fontSize: 16, marginBottom: 16 },
});
