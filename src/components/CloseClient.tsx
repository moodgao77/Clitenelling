import { closeClientAction } from '@/app/people/[id]/actions';

/**
 * Closing a client out. The copy here is the point of the control: the team was
 * hesitant to close anyone because they read "close" as deleting her, so they
 * left dead leads sitting in the active list instead. Closing is a flag, not a
 * delete — she stays in the database and stays on the marketing list.
 */
const CLOSE_REASONS = [
  'Not interested',
  'Asked us to stop',
  'Will come when she is ready',
  'Out of budget',
  'Repeat no-show',
  'No reply after follow-ups',
];

export default function CloseClient({ personId }: { personId: string }) {
  return (
    <details className="rounded-xl border border-line bg-surface p-3">
      <summary className="cursor-pointer text-sm font-semibold text-heading">
        Close this client
      </summary>

      <div className="mt-3 rounded-lg bg-gold-soft px-3 py-2.5">
        <p className="text-sm font-semibold text-ink">Closing does not delete her.</p>
        <ul className="mt-1.5 flex flex-col gap-1 text-xs text-ink">
          <li>· She is hidden from your active client list and your reminders stop.</li>
          <li>· Her record, notes and history are kept in the database.</li>
          <li>· She still receives marketing messages.</li>
          <li>· Search finds her any time, and you can reopen her if she gets back in touch.</li>
        </ul>
      </div>

      <form action={closeClientAction} className="mt-3 flex flex-col gap-2">
        <input type="hidden" name="personId" value={personId} />
        <label className="flex flex-col gap-1.5">
          <span className="text-sm text-muted">Why are you closing her?</span>
          <select
            name="reason"
            defaultValue={CLOSE_REASONS[0]}
            className="h-11 rounded-xl border border-line bg-surface px-3 text-base text-ink outline-none focus:border-gold"
          >
            {CLOSE_REASONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
        <button className="h-11 rounded-xl border border-accent text-sm font-semibold text-heading">
          Close and hide from my list
        </button>
      </form>
    </details>
  );
}
