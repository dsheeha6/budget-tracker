import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { supabase } from './supabase';

type Auth = { session: Session | null; loading: boolean };

const AuthContext = createContext<Auth>({ session: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<Auth>({ session: null, loading: true });

  useEffect(() => {
    // Fires right away with the saved session (or none), then on every change.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setAuth({ session, loading: false }));
    return () => data.subscription.unsubscribe();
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
