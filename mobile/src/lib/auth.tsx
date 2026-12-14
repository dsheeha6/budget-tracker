import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { loadFirstRun } from './firstRun';
import { supabase } from './supabase';

type Auth = { session: Session | null; loading: boolean };

/** How long signing in waits to learn whether you're new before opening Home anyway. */
const CHECK_MS = 5000;

const AuthContext = createContext<Auth>({ session: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<Auth>({ session: null, loading: true });

  useEffect(() => {
    let signedIn = false;
    let latest = 0;
    // Fires right away with the saved session (or none), then on every change.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      const id = ++latest;
      const open = () => {
        if (id !== latest) return; // something newer happened while checking
        signedIn = !!session;
        setAuth({ session, loading: false });
      };
      if (event !== 'SIGNED_IN' || !session || signedIn) return open();
      // Just signed in: find out whether this account is new before leaving the
      // code screen, so a new one goes straight to setup without a flash of Home.
      // Supabase needs this callback to finish before it's asked for anything.
      setTimeout(() => {
        const timeout = new Promise<void>((resolve) => setTimeout(resolve, CHECK_MS));
        Promise.race([loadFirstRun(session.user.id), timeout]).then(open, open);
      }, 0);
    });
    return () => {
      latest++;
      data.subscription.unsubscribe();
    };
  }, []);

  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

type Result = { error: string | null };

function friendly(message: string): string {
  if (/signups not allowed/i.test(message)) return 'No Penny account uses that email. Check the spelling, or go back and start a new notebook.';
  if (/network|fetch/i.test(message)) return 'Couldn’t reach Penny. Check your connection and try again.';
  if (/expired|invalid/i.test(message) && /token|otp|code/i.test(message)) return 'That code didn’t work. Check it, or send a new one.';
  return message;
}

/** Emails a sign-in code. Only `isNew` may create an account, so a typo when logging in doesn't. */
export async function sendCode(email: string, isNew: boolean): Promise<Result> {
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: isNew } });
  return { error: error ? friendly(error.message) : null };
}

export async function verifyCode(email: string, token: string): Promise<Result> {
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
  return { error: error ? friendly(error.message) : null };
}
