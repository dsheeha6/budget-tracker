import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { InkButton, Paper } from '@/components/ink';
import { Logo } from '@/components/Logo';
import { Showcase } from '@/components/Showcase';
import { fonts, usePalette } from '@/lib/theme';

// First impression: what Penny does, in motion, above the two ways in.
export default function Welcome() {
  const p = usePalette();
  const router = useRouter();
  return (
    <Paper>
      <SafeAreaView style={styles.screen}>
        <View style={styles.head}>
          <Logo size={60} align="center" />
          <Text style={[styles.tagline, { color: p.red }]}>a money notebook that doesn’t judge you.</Text>
        </View>
        <Showcase />
        <View style={styles.buttons}>
          <InkButton label="Start my notebook" onPress={() => router.push({ pathname: '/sign-in', params: { new: '1' } })} />
          <InkButton label="Log in" kind="secondary" onPress={() => router.push('/sign-in')} />
        </View>
      </SafeAreaView>
    </Paper>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center' },
  head: { alignItems: 'center', paddingTop: 8 },
  tagline: { fontFamily: fonts.note, fontSize: 24, lineHeight: 28, textAlign: 'center', alignSelf: 'stretch' },
  buttons: { paddingHorizontal: 24, paddingBottom: 16, gap: 14 },
});
