import { deleteNoteAction, updateNoteAction } from '@/app/people/[id]/actions';
import { conversationNotes, noteWrittenAt } from '@/lib/notes';
import type { Activity } from '@/lib/types';

/** Full date + time, so "when was the last note left?" is answerable at a glance. */
const when = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Dubai',
  });

/**
 * The client's conversation notes as dated entries, newest first. Each entry can
 * be corrected or removed: the team was previously stuck with whatever was typed
 * first, which pushed them into creating a second client record to fix a note.
 */
export default function NotesLog({
  personId,
  activities,
}: {
  personId: string;
  activities: Activity[];
}) {
  const notes = conversationNotes(activities);

  if (notes.length === 0) {
    return <p className="text-sm text-muted">No notes yet. Add the first one above.</p>;
  }

  return (
    <ul className="flex flex-col gap-2.5">
      {notes.map((n) => (
        <li key={n.id} className="rounded-xl border border-line bg-surface p-3.5">
          <p className="text-xs font-medium text-gold">{when(noteWrittenAt(n))}</p>
          {/* pre-wrap: the team writes multi-line call summaries */}
          <p className="mt-1 whitespace-pre-wrap text-sm text-ink" dir="auto">
            {n.body}
          </p>

          <details className="mt-2">
            <summary className="cursor-pointer text-xs text-muted">Edit</summary>
            <form action={updateNoteAction} className="mt-2 flex flex-col gap-2">
              <input type="hidden" name="activityId" value={n.id} />
              <input type="hidden" name="personId" value={personId} />
              <textarea
                name="body"
                rows={3}
                dir="auto"
                defaultValue={n.body}
                className="rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-gold"
              />
              <div className="flex items-center justify-end gap-2">
                <button className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-fg">
                  Save note
                </button>
              </div>
            </form>
            <form action={deleteNoteAction} className="mt-1.5 flex justify-end">
              <input type="hidden" name="activityId" value={n.id} />
              <input type="hidden" name="personId" value={personId} />
              <button className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted">
                Delete this note
              </button>
            </form>
          </details>
        </li>
      ))}
    </ul>
  );
}
