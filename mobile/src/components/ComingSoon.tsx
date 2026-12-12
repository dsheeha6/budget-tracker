import { Linking, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { InkBox, InkButton, Paper } from '@/components/ink';
import { Penny } from '@/components/Penny';
import { fonts, usePalette } from '@/lib/theme';

export const WEB_APP = 'https://danny-budget.netlify.app';

/** Stand-in for a tab that hasn't moved over from the web app yet. */
export function ComingSoon({ title, path }: { title: string; path: string }) {
  const p = usePalette();
  return (
    <Paper>
      <SafeAreaView edges={['top']} style={styles.screen}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>
          {title}
        </Text>
        <InkBox style={styles.card}>
          <Penny size={120} mood="teaching" cap />
          <Text style={[styles.note, { color: p.blue }]}>still moving this page over!</Text>
          <Text style={[styles.body, { color: p.inkSoft }]}>It works on the web app in the meantime.</Text>
          <View style={styles.button}>
            <InkButton label="Open the web app" kind="secondary" onPress={() => Linking.openURL(WEB_APP + path)} />
          </View>
        </InkBox>
      </SafeAreaView>
    </Paper>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 16, gap: 16, width: '100%', maxWidth: 480, alignSelf: 'center' },
  title: { fontFamily: fonts.hand, fontSize: 28 },
  card: { padding: 20, alignItems: 'center', gap: 6 },
  note: { fontFamily: fonts.note, fontSize: 26, lineHeight: 30, alignSelf: 'stretch', textAlign: 'center' },
  body: { fontFamily: fonts.body, fontSize: 15, textAlign: 'center' },
  button: { alignSelf: 'stretch', marginTop: 12 },
});
