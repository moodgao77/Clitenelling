// Day boundaries in Dubai time (UTC+4, no DST) so "today" means the
// associate's local day, not the server's UTC day.
const DUBAI_OFFSET_MS = 4 * 60 * 60 * 1000;

export function dubaiDayBounds() {
  const now = Date.now();
  const dubaiNow = new Date(now + DUBAI_OFFSET_MS);
  const y = dubaiNow.getUTCFullYear();
  const m = dubaiNow.getUTCMonth();
  const d = dubaiNow.getUTCDate();
  const startUTC = Date.UTC(y, m, d, 0, 0, 0) - DUBAI_OFFSET_MS;
  const endUTC = startUTC + 24 * 60 * 60 * 1000;
  return {
    startISO: new Date(startUTC).toISOString(),
    endISO: new Date(endUTC).toISOString(),
    todayLabel: dubaiNow.toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    }),
  };
}

/** Time-of-day label for a reminder, in Dubai time. */
export function dueTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Dubai',
  });
}

export function overdueDays(iso: string) {
  const { startISO } = dubaiDayBounds();
  const diff = new Date(startISO).getTime() - new Date(iso).getTime();
  return Math.max(0, Math.ceil(diff / 86_400_000));
}

const LOCAL_INPUT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2})?$/;

/**
 * A `datetime-local` input carries no timezone, and the associate setting it is
 * standing in the showroom in Dubai. Read it as Dubai time (UTC+4, no DST) so a
 * 10am reminder is due at 10am for her, rather than at 2pm — which is what
 * handing the bare string to Postgres produced, since it resolves as UTC.
 */
export function dubaiLocalToISO(local: string | null | undefined): string | null {
  const m = LOCAL_INPUT.exec((local ?? '').trim());
  if (!m) return null;
  const [, y, mo, d, h, min] = m;
  const utcMs =
    Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(min)) - DUBAI_OFFSET_MS;
  return new Date(utcMs).toISOString();
}

/** The inverse, for pre-filling the edit form so a round-trip changes nothing. */
export function isoToDubaiLocal(iso: string | null | undefined): string {
  if (!iso) return '';
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return '';
  return new Date(at.getTime() + DUBAI_OFFSET_MS).toISOString().slice(0, 16);
}
