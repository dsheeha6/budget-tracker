import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';

// Choices kept on this phone, not in the account (the web app keeps its own in cookies).

export type ThemeChoice = 'system' | 'light' | 'dark';
export type Prefs = {
  theme: ThemeChoice;
  /** Penny checks in before a purchase takes a category over budget. */
  warnOver: boolean;
};

const KEY = 'penny.prefs';
let prefs: Prefs = { theme: 'system', warnOver: true };
const listeners = new Set<() => void>();

function apply(next: Prefs) {
  // Also sets the keyboard and the system's own dialogs.
  if (next.theme !== prefs.theme) Appearance.setColorScheme(next.theme === 'system' ? 'auto' : next.theme);
  prefs = next;
  listeners.forEach((listener) => listener());
}

/** Reads the saved choices. Call once, before anything is drawn. */
export async function loadPrefs(): Promise<void> {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}');
    apply({
      theme: saved.theme === 'light' || saved.theme === 'dark' ? saved.theme : 'system',
      warnOver: saved.warnOver !== false,
    });
  } catch {
    // Unreadable: keep the defaults.
  }
}

export function setPrefs(change: Partial<Prefs>) {
  apply({ ...prefs, ...change });
  AsyncStorage.setItem(KEY, JSON.stringify(prefs)).catch(() => {});
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => prefs,
    () => prefs,
  );
}
