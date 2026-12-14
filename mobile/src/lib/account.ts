import { supabase } from './supabase';

const BUCKET = 'receipts';
const FAILED = 'Penny couldn’t delete your account. Check your connection and try again.';

/**
 * Deletes the signed-in account and everything in it, for good, then signs out.
 * Returns a message to show if it didn't work, or null. Safe to try again after
 * a dropped connection, whichever step it got to.
 */
export async function deleteAccount(userId: string): Promise<string | null> {
  try {
    // Receipt photos first: only their owner can remove them, so they can't
    // wait until the account is gone.
    const photos = supabase.storage.from(BUCKET);
    for (;;) {
      const { data: files, error } = await photos.list(userId, { limit: 100 });
      if (error) return FAILED;
      if (files.length === 0) break;
      const { data: removed, error: removeError } = await photos.remove(files.map((f) => `${userId}/${f.name}`));
      if (removeError || removed.length === 0) return FAILED;
    }

    // Everything else goes with the account (see the delete_my_account migration).
    const { error } = await supabase.rpc('delete_my_account');
    if (error) return FAILED;
  } catch {
    return FAILED;
  }
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  return error ? 'Your account is deleted, but this phone is still signed in. Tap Sign out to finish.' : null;
}
