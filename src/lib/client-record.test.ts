import { describe, it, expect } from 'vitest';
import {
  DUMMY_PHONES,
  VIP_PURCHASE_THRESHOLD,
  isVip,
  looksLikeDummyPhone,
  phoneLabel,
  qualifiesForVip,
  resolveIdentity,
  wishlistReminderISO,
  wishTitle,
} from './client-record';

describe('resolveIdentity — a client may have no phone number', () => {
  it('accepts a walk-in with a name and no phone at all', () => {
    expect(resolveIdentity({ fullName: 'Layla', phoneRaw: '' })).toEqual({
      ok: true,
      fullName: 'Layla',
      phoneE164: null,
      phoneRaw: '',
    });
  });

  it('still normalizes a phone when one is given', () => {
    const got = resolveIdentity({ fullName: 'Layla', phoneRaw: '050 123 4567' });
    expect(got).toMatchObject({ ok: true, phoneE164: '+971501234567' });
  });

  it('rejects a record with neither a name nor a phone, which identifies nobody', () => {
    const got = resolveIdentity({ fullName: '   ', phoneRaw: '' });
    expect(got.ok).toBe(false);
    if (!got.ok) expect(got.error).toMatch(/name or a phone/i);
  });

  it('still rejects a phone that is present but not a real number', () => {
    const got = resolveIdentity({ fullName: 'Layla', phoneRaw: '123' });
    expect(got.ok).toBe(false);
  });

  it('trims the name so whitespace is never stored as identity', () => {
    expect(resolveIdentity({ fullName: '  Layla  ', phoneRaw: '' })).toMatchObject({
      fullName: 'Layla',
    });
  });
});

describe('looksLikeDummyPhone — the 97100000 workaround', () => {
  it.each(DUMMY_PHONES)('flags the placeholder %s', (p) => {
    expect(looksLikeDummyPhone(p)).toBe(true);
  });

  it('leaves a real number alone', () => {
    expect(looksLikeDummyPhone('+971501234567')).toBe(false);
  });

  it('is null-safe, because a phone is now optional', () => {
    expect(looksLikeDummyPhone(null)).toBe(false);
  });
});

describe('phoneLabel', () => {
  it('shows the number when there is one', () => {
    expect(phoneLabel('+971501234567')).toBe('+971501234567');
  });

  it('says so plainly when there is none, rather than rendering blank', () => {
    expect(phoneLabel(null)).toBe('No phone number');
    expect(phoneLabel('')).toBe('No phone number');
  });
});

describe('VIP — shopped three or more times', () => {
  it('uses three as the threshold from the training', () => {
    expect(VIP_PURCHASE_THRESHOLD).toBe(3);
  });

  it.each([
    [0, false],
    [2, false],
    [3, true],
    [7, true],
  ])('%i purchases qualifies: %s', (count, expected) => {
    expect(qualifiesForVip(count)).toBe(expected);
  });

  it('keeps a hand-marked VIP whose purchases are not in the database', () => {
    expect(isVip({ vip: true, purchaseCount: 0 })).toBe(true);
  });

  it('marks a client with three recorded purchases even if nobody flagged her', () => {
    expect(isVip({ vip: false, purchaseCount: 3 })).toBe(true);
  });

  it('is not VIP when neither holds', () => {
    expect(isVip({ vip: false, purchaseCount: 1 })).toBe(false);
  });
});

describe('wishlistReminderISO — a wish list date becomes a reminder', () => {
  it('lands at 10am Dubai, when the team starts its day', () => {
    // 10:00 in Dubai (UTC+4) is 06:00 UTC.
    expect(wishlistReminderISO('2027-03-14')).toBe('2027-03-14T06:00:00.000Z');
  });

  it('returns null for a missing date, so a wish can be saved without one', () => {
    expect(wishlistReminderISO('')).toBeNull();
    expect(wishlistReminderISO(null)).toBeNull();
  });

  it('refuses a malformed date rather than inventing one', () => {
    expect(wishlistReminderISO('14/03/2027')).toBeNull();
  });
});

describe('wishTitle', () => {
  it('reads as the reminder the associate will see in her queue', () => {
    expect(wishTitle('Kaftan', 'M')).toBe('Wish list: Kaftan (size M)');
  });

  it('omits the size when none was recorded', () => {
    expect(wishTitle('Kaftan', '')).toBe('Wish list: Kaftan');
  });
});
