'use client';

import { useActionState } from 'react';
import { updateClientDetails } from '@/app/people/[id]/actions';

/**
 * Correct a client's name or phone number after saving. Collapsed by default so
 * the profile still reads as a profile, not a form — but one tap away, because
 * a misheard name on the showroom floor is the common case.
 */
export default function EditClientDetails({
  personId,
  fullName,
  phone,
  needsPhoneFix,
}: {
  personId: string;
  fullName: string;
  phone: string | null;
  needsPhoneFix: boolean;
}) {
  const [state, formAction, pending] = useActionState(updateClientDetails, undefined);
  const saved = state && 'ok' in state;

  return (
    <details className="rounded-xl border border-line bg-surface p-3" open={needsPhoneFix}>
      <summary className="cursor-pointer text-sm font-semibold text-heading">
        Edit name or number
      </summary>

      {needsPhoneFix && (
        <p className="mt-2 rounded-lg bg-gold-soft px-3 py-2 text-xs text-ink">
          This is a placeholder number. A phone number is no longer required — clear it, or
          replace it with hers.
        </p>
      )}

      <form action={formAction} className="mt-3 flex flex-col gap-2">
        <input type="hidden" name="personId" value={personId} />

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Name</span>
          <input
            name="full_name"
            defaultValue={fullName}
            dir="auto"
            autoComplete="name"
            className="h-11 rounded-xl border border-line bg-surface px-3 text-base text-ink outline-none transition-colors focus:border-gold"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Phone (optional)</span>
          <input
            name="phone"
            defaultValue={phone ?? ''}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="050 123 4567"
            dir="ltr"
            className="h-11 rounded-xl border border-line bg-surface px-3 text-base text-ink outline-none transition-colors focus:border-gold"
          />
        </label>

        {state && 'error' in state && (
          <p className="text-sm text-danger" role="alert">
            {state.error}
          </p>
        )}
        {saved && <p className="text-sm text-gold">Saved.</p>}

        <button
          type="submit"
          disabled={pending}
          className="self-end rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-fg transition-opacity disabled:opacity-60"
        >
          {pending ? 'Saving…' : 'Save changes'}
        </button>
      </form>
    </details>
  );
}
