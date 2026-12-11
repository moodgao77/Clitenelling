import { addWishAction, deleteWishAction, fulfillWishAction } from '@/app/people/[id]/actions';
import type { WishlistItem } from '@/lib/types';

const onDate = (iso: string) =>
  new Date(`${iso}T06:00:00.000Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Dubai',
  });

/**
 * Pieces she wants that the showroom could not give her on the day — usually
 * her size being out of stock. A reminder date creates a follow-up, so the wish
 * comes back to whoever is working the Today queue instead of being forgotten.
 */
export default function WishList({
  personId,
  items,
}: {
  personId: string;
  items: WishlistItem[];
}) {
  const open = items.filter((w) => !w.fulfilled_at);
  const done = items.filter((w) => w.fulfilled_at);

  return (
    <div className="flex flex-col gap-4">
      <details className="rounded-xl border border-line bg-surface p-3">
        <summary className="cursor-pointer text-sm font-semibold text-heading">
          + Add a piece she is waiting for
        </summary>
        <form action={addWishAction} className="mt-3 flex flex-col gap-2">
          <input type="hidden" name="personId" value={personId} />
          <input
            name="piece"
            required
            dir="auto"
            placeholder="Piece (e.g. Ivory kaftan)"
            className="h-11 rounded-xl border border-line bg-surface px-3 text-base text-ink outline-none focus:border-gold"
          />
          <input
            name="size"
            dir="auto"
            placeholder="Size (e.g. M, or 42)"
            className="h-11 rounded-xl border border-line bg-surface px-3 text-base text-ink outline-none focus:border-gold"
          />
          <label className="flex flex-col gap-1.5">
            <span className="text-sm text-muted">Remind me on</span>
            <input
              name="reminderOn"
              type="date"
              className="h-11 rounded-xl border border-line bg-surface px-3 text-base text-ink"
            />
          </label>
          <button className="h-11 rounded-xl bg-accent text-sm font-semibold text-accent-fg">
            Add to wish list
          </button>
        </form>
      </details>

      {open.length === 0 && done.length === 0 && (
        <p className="text-sm text-muted">
          Nothing on her wish list. Add the piece and size when hers is out of stock.
        </p>
      )}

      {open.length > 0 && (
        <ul className="flex flex-col gap-2">
          {open.map((w) => (
            <li
              key={w.id}
              className="flex items-start gap-3 rounded-xl border border-line bg-surface p-3.5"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink" dir="auto">
                  {w.piece}
                  {w.size && <span className="font-normal text-muted"> · size {w.size}</span>}
                </p>
                <p className="mt-0.5 text-xs text-gold">
                  {w.reminder_on ? `Reminder set for ${onDate(w.reminder_on)}` : 'No reminder set'}
                </p>
              </div>
              <div className="flex flex-none flex-col gap-1.5">
                <form action={fulfillWishAction}>
                  <input type="hidden" name="wishId" value={w.id} />
                  <input type="hidden" name="personId" value={personId} />
                  <button className="w-full rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-fg">
                    Got it
                  </button>
                </form>
                <form action={deleteWishAction}>
                  <input type="hidden" name="wishId" value={w.id} />
                  <input type="hidden" name="personId" value={personId} />
                  <button className="w-full rounded-lg border border-line px-3 py-1.5 text-xs text-muted">
                    Remove
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}

      {done.length > 0 && (
        <div>
          <p className="eyebrow mb-2">Fulfilled</p>
          <ul className="flex flex-col gap-1.5">
            {done.map((w) => (
              <li key={w.id} className="text-sm text-muted line-through" dir="auto">
                {w.piece}
                {w.size && ` · size ${w.size}`}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
