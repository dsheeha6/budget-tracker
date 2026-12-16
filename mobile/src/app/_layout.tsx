import { Caveat_700Bold } from '@expo-google-fonts/caveat';
import { DMSans_400Regular, DMSans_500Medium, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { ShantellSans_700Bold } from '@expo-google-fonts/shantell-sans';
import { Shrikhand_400Regular } from '@expo-google-fonts/shrikhand';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';

import { AuthProvider, useAuth } from '@/lib/auth';
import { loadPrefs } from '@/lib/prefs';
import { usePalette } from '@/lib/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <AuthProvider>
      <Screens />
    </AuthProvider>
  );
}

function Screens() {
  const { session, loading } = useAuth();
  const p = usePalette();
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [fontsLoaded, fontError] = useFonts({
    Caveat_700Bold,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_700Bold,
    ShantellSans_700Bold,
    Shrikhand_400Regular,
  });
  // Keep the splash up until the fonts, the saved sign-in and light/dark are
  // read, so none of them flash. A font that fails falls back to the system one.
  const ready = !loading && prefsLoaded && (fontsLoaded || !!fontError);

  useEffect(() => {
    loadPrefs().finally(() => setPrefsLoaded(true));
  }, []);

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  if (!ready) return null;
  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: p.paper } }}>
        {/* Always there, so the router has somewhere to land: the tabs send you to
            Welcome when you're signed out, and to setup when you're new. */}
        <Stack.Screen name="(tabs)" />
        <Stack.Protected guard={!!session}>
          <Stack.Screen name="setup" options={{ animation: 'fade' }} />
          <Stack.Screen name="purchase" />
          <Stack.Screen name="afford" />
          <Stack.Screen name="scan" />
          <Stack.Screen name="category" />
          <Stack.Screen name="folder" />
          <Stack.Screen name="bill" />
          <Stack.Screen name="goal" />
          <Stack.Screen name="goal-form" />
          <Stack.Screen name="pay" />
          <Stack.Screen name="overall-budget" />
        </Stack.Protected>
        <Stack.Protected guard={!session}>
          <Stack.Screen name="welcome" />
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
