import { normalizePhone } from '@/lib/phone';

/**
 * Pure rules for a client record, shared by the quick-add form, the edit form
 * and the profile page. Kept out of the `'use server'` modules so they can be
 * unit-tested and so a server-action file keeps exporting only async functions.
 */

/** VIP = shopped three or more times. From the 10 Dec training: not spend-based. */
export const VIP_PURCHASE_THRESHOLD = 3;

/**
 * Placeholders the team typed while the tool still demanded a phone number.
 * Flagged in the UI so these records can be cleaned up now that a client may
 * have no number at all.
 */
export const DUMMY_PHONES = ['+97100000', '+971000000000', '+9710000000'] as const;

export type Identity = {
  ok: true;
  fullName: string;
  phoneE164: string | null;
  phoneRaw: string;
};

export type IdentityResult = Identity | { ok: false; error: string };

/**
 * Work out what identifies this client. A phone number is no longer required —
 * walk-ins who won't share details get a name only — but a record with neither
 * a name nor a number identifies nobody and is refused.
 */
export function resolveIdentity(input: { fullName: string; phoneRaw: string }): IdentityResult {
  const fullName = (input.fullName ?? '').trim();
  const phoneRaw = (input.phoneRaw ?? '').trim();

  if (!phoneRaw) {
    if (!fullName) return { ok: false, error: 'Add a name or a phone number.' };
    return { ok: true, fullName, phoneE164: null, phoneRaw: '' };
  }

  const phone = normalizePhone(phoneRaw);
  if (!phone.ok) return { ok: false, error: phone.error };
  return { ok: true, fullName, phoneE164: phone.e164, phoneRaw };
}

/** True for the 97100000-style placeholders, so the UI can prompt a fix. */
export function looksLikeDummyPhone(e164: string | null | undefined): boolean {
  if (!e164) return false;
  return (DUMMY_PHONES as readonly string[]).includes(e164);
}

/** What to show where a phone number goes, now that it may be absent. */
export function phoneLabel(e164: string | null | undefined): string {
  return e164 ? e164 : 'No phone number';
}

export function qualifiesForVip(purchaseCount: number): boolean {
  return purchaseCount >= VIP_PURCHASE_THRESHOLD;
}

/**
 * A client is VIP if she was marked by hand OR has enough purchases on record.
 * Both halves matter: `orders` only holds Shopify orders, so a showroom regular
 * has to be markable; and a client with three recorded orders should not wait
 * for someone to notice.
 */
export function isVip(input: { vip: boolean; purchaseCount: number }): boolean {
  return input.vip || qualifiesForVip(input.purchaseCount);
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Turn a wish list reminder date into the instant the reminder is due: 10am
 * Dubai, which is when the team reads its queue. Dubai is UTC+4 year-round, so
 * that is 06:00Z. Returns null when no (or a malformed) date was given — a wish
 * can be recorded without a reminder.
 */
export function wishlistReminderISO(date: string | null | undefined): string | null {
  const value = (date ?? '').trim();
  if (!DATE_ONLY.test(value)) return null;
  const at = new Date(`${value}T06:00:00.000Z`);
  if (Number.isNaN(at.getTime())) return null;
  return at.toISOString();
}

/** The reminder title an associate sees in her queue for a wish list item. */
export function wishTitle(piece: string, size: string): string {
  const p = (piece ?? '').trim();
  const s = (size ?? '').trim();
  return s ? `Wish list: ${p} (size ${s})` : `Wish list: ${p}`;
}
