import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { newId } from './id';
import { itemsNote, splitByCategory, type CategoryShare, type SplitItem } from './receiptSplit';
import { supabase } from './supabase';

// Receipt photo in, store/date/items/total out. The reading happens on the web
// app's server, which holds the key for it.
const SERVER = process.env.EXPO_PUBLIC_WEB_URL ?? 'https://danny-budget.netlify.app';
const MAX_SIDE = 2000;
const TIMEOUT_MS = 90_000;

/** What the server sends back (ScanResponse in the web app's scan-receipt route). */
export type Scan = {
  receiptId: string;
  isReceipt: boolean;
  merchant: string;
  date: string | null;
  items: { name: string; price: number; categoryId: string | null }[];
  tax: number;
  total: number;
  suggestedCategoryId: string | null;
};

export type Photo = { uri: string; width: number; height: number };

/** Phone photos run 4–12 MB; this makes a JPEG of about half a MB. */
async function shrink({ uri, width, height }: Photo): Promise<string> {
  const image = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > MAX_SIDE) {
    image.resize(width > height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  }
  const saved = await (await image.renderAsync()).saveAsync({ compress: 0.85, format: SaveFormat.JPEG });
  return saved.uri;
}

/** Reads a receipt. Returns the scan, or a message to show. */
export async function scanReceipt(photo: Photo): Promise<{ scan: Scan } | { error: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return { error: 'Please sign in again.' };
    const body = new FormData();
    body.append('image', new File(await shrink(photo)), 'receipt.jpg');
    const res = await fetch(`${SERVER}/api/scan-receipt`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${data.session.access_token}` },
      body,
      signal: controller.signal,
    });
    const json = await res.json();
    return res.ok ? { scan: json as Scan } : { error: json.error ?? 'Penny couldn’t read that. Try again.' };
  } catch {
    return { error: 'Penny couldn’t reach the scanner. Check your connection and try again.' };
  } finally {
    clearTimeout(timer);
  }
}

export type ReviewedReceipt = {
  merchant: string | null;
  date: string;
  total: number;
  items: (Omit<SplitItem, 'categoryId'> & { categoryId: string | null })[];
  /** One category for everything, or null to split by each item's category. */
  categoryId: string | null;
};

/** The purchases a receipt will be saved as. Items without a category are left out. */
export function purchasesFor({ total, items, categoryId }: ReviewedReceipt): CategoryShare[] {
  if (categoryId) return [{ categoryId, amount: total, itemNames: items.map((i) => i.name) }];
  return splitByCategory(
    items.flatMap((i) => (i.categoryId ? [{ ...i, categoryId: i.categoryId }] : [])),
    total,
  );
}

const SAVE_FAILED = 'Penny couldn’t save that. Check your connection and try again.';

/**
 * Saves a checked receipt. `ids` remembers each category's purchase id between
 * tries, so trying again after a dropped connection updates the same purchases.
 */
export async function saveReceipt(
  receiptId: string,
  receipt: ReviewedReceipt,
  ids: Map<string, string>,
): Promise<string | null> {
  const rows = purchasesFor(receipt).map((share) => {
    const id = ids.get(share.categoryId) ?? newId();
    ids.set(share.categoryId, id);
    return {
      id,
      receipt_id: receiptId,
      category_id: share.categoryId,
      amount: share.amount,
      merchant: receipt.merchant,
      date: receipt.date,
      note: share.itemNames.length > 0 ? itemsNote(share.itemNames) : null,
    };
  });
  const { error } = await supabase.from('transactions').upsert(rows);
  if (error) return SAVE_FAILED;

  // Anything an earlier try saved that isn't part of this one.
  const keep = rows.map((row) => row.id);
  const stale = await supabase
    .from('transactions')
    .delete()
    .eq('receipt_id', receiptId)
    .not('id', 'in', `(${keep.join(',')})`);
  const details = await supabase
    .from('receipts')
    .update({ merchant: receipt.merchant, total: receipt.total })
    .eq('id', receiptId);
  const cleared = await supabase.from('receipt_items').delete().eq('receipt_id', receiptId);
  if (stale.error || details.error || cleared.error) return SAVE_FAILED;
  if (receipt.items.length === 0) return null;
  const { error: itemsError } = await supabase.from('receipt_items').insert(
    receipt.items.map((i) => ({
      receipt_id: receiptId,
      name: i.name,
      price: i.price,
      category_id: receipt.categoryId ?? i.categoryId,
    })),
  );
  return itemsError ? SAVE_FAILED : null;
}
