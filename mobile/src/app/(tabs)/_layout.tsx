import { Tabs, useRouter, type Href } from 'expo-router';
import { useEffect } from 'react';

import { TabBar } from '@/components/TabBar';
import { useAuth } from '@/lib/auth';
import { loadFirstRun, useFirstRun } from '@/lib/firstRun';

export default function TabsLayout() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const firstRun = useFirstRun();

  // Signing in has already loaded this. Opening the app signed in hasn't.
  const known = firstRun?.userId === userId;
  useEffect(() => {
    if (userId && !known) void loadFirstRun(userId);
  }, [userId, known]);

  if (!session) return <SendTo href="/welcome" />;
  if (known && !firstRun?.onboarded) return <SendTo href="/setup" />;
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="spending" />
      <Tabs.Screen name="budgets" />
      <Tabs.Screen name="goals" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}

/**
 * expo-router's Redirect, a beat later. Signing in or out also changes which
 * screens exist, and a redirect sent during that change is lost, leaving a
 * blank page.
 */
function SendTo({ href }: { href: Href }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setTimeout(() => router.replace(href), 0);
    return () => clearTimeout(timer);
  }, [router, href]);
  return null;
}
