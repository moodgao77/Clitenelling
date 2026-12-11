import { setVipAction } from '@/app/people/[id]/actions';
import { VIP_PURCHASE_THRESHOLD } from '@/lib/client-record';

/** The badge on its own, for lists and cards. */
export function VipBadge() {
  return (
    <span className="rounded-full border border-gold bg-gold-soft px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-gold">
      VIP
    </span>
  );
}

/**
 * VIP state plus the control to change it. A client with three or more recorded
 * purchases is VIP automatically; the toggle exists because most Marushika
 * purchases happen in the showroom and never reach the orders table.
 */
export default function VipControl({
  personId,
  vip,
  purchaseCount,
}: {
  personId: string;
  vip: boolean;
  purchaseCount: number;
}) {
  const earned = purchaseCount >= VIP_PURCHASE_THRESHOLD;

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {vip || earned ? (
        <>
          <VipBadge />
          <span className="text-xs text-muted">
            {earned
              ? `${purchaseCount} purchases on record`
              : 'Marked by the team'}
          </span>
          {!earned && (
            <form action={setVipAction}>
              <input type="hidden" name="personId" value={personId} />
              <input type="hidden" name="vip" value="false" />
              <button className="rounded-full border border-line px-3 py-1 text-xs text-muted">
                Remove VIP
              </button>
            </form>
          )}
        </>
      ) : (
        <form action={setVipAction} className="flex items-center gap-2">
          <input type="hidden" name="personId" value={personId} />
          <input type="hidden" name="vip" value="true" />
          <button className="rounded-full border border-accent px-3 py-1 text-xs font-semibold text-heading">
            Mark as VIP
          </button>
          <span className="text-xs text-muted">
            Shopped {VIP_PURCHASE_THRESHOLD}+ times
          </span>
        </form>
      )}
    </div>
  );
}
