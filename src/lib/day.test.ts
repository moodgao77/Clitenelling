import { describe, it, expect } from 'vitest';
import { dubaiLocalToISO, isoToDubaiLocal } from './day';

describe('dubaiLocalToISO — what the associate types is Dubai time', () => {
  it('reads a datetime-local value as Dubai time, not UTC', () => {
    // She sets a 10am call. Dubai is UTC+4, so that is 06:00Z.
    expect(dubaiLocalToISO('2027-01-20T10:00')).toBe('2027-01-20T06:00:00.000Z');
  });

  it('handles an evening reminder that stays on the same Dubai day', () => {
    expect(dubaiLocalToISO('2027-01-20T21:30')).toBe('2027-01-20T17:30:00.000Z');
  });

  it('rolls back to the previous UTC day for an early-morning Dubai time', () => {
    expect(dubaiLocalToISO('2027-01-20T02:00')).toBe('2027-01-19T22:00:00.000Z');
  });

  it('returns null for empty or malformed input', () => {
    expect(dubaiLocalToISO('')).toBeNull();
    expect(dubaiLocalToISO(null)).toBeNull();
    expect(dubaiLocalToISO('20/01/2027 10:00')).toBeNull();
  });

  it('tolerates a seconds component, which some browsers send', () => {
    expect(dubaiLocalToISO('2027-01-20T10:00:00')).toBe('2027-01-20T06:00:00.000Z');
  });
});

describe('isoToDubaiLocal — editing a reminder shows the time she set', () => {
  it('is the inverse, so editing and saving does not shift the time', () => {
    const local = '2027-01-20T10:00';
    expect(isoToDubaiLocal(dubaiLocalToISO(local)!)).toBe(local);
  });

  it('renders a stored instant as Dubai wall-clock', () => {
    expect(isoToDubaiLocal('2027-01-20T06:00:00.000Z')).toBe('2027-01-20T10:00');
  });

  it('is blank for a reminder with no date', () => {
    expect(isoToDubaiLocal(null)).toBe('');
  });
});
