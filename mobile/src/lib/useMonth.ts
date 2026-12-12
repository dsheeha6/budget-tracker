import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { postDueRecurring } from './recurring';
import { supabase } from './supabase';

export type MonthData<T> = { data: T | undefined; failed: boolean; reload: () => Promise<void> };

/**
 * A tab's numbers for one month. Months you've already looked at show instantly
 * and refresh behind the scenes: when the tab is opened, when the app comes
 * back on screen, and on pull-down. Define `fetchMonth` outside the component
 * so it doesn't change between renders.
 */
export function useMonth<T>(month: string, fetchMonth: (month: string) => Promise<T>): MonthData<T> {
  const [months, setMonths] = useState<Record<string, T>>({});
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const id = ++latest.current;
    try {
      // Post any repeating purchases that came due before adding things up.
      await postDueRecurring(supabase);
      const data = await fetchMonth(month);
      if (id !== latest.current) return; // a newer load has started
      setMonths((old) => ({ ...old, [month]: data }));
      setFailed(false);
    } catch {
      if (id === latest.current) setFailed(true);
    }
  }, [month, fetchMonth]);

  useFocusEffect(
    useCallback(() => {
      reload();
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') reload();
      });
      return () => sub.remove();
    }, [reload]),
  );

  return { data: months[month] as T | undefined, failed, reload };
}
