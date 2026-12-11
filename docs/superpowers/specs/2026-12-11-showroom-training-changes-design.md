# Five showroom changes from the 10 Dec clienteling training

## Intent and why

At the 10 Dec clienteling training the showroom team hit five concrete blockers.
Granola notes for that session (`not_jkiyfnqhx5vb7m`) record each one, and the
"Next Steps" list opens with *"Enable editing of client names, notes, and
reminders in the clienteling tool — team cannot currently edit entries after
saving; this is blocking accurate record-keeping."*

The through-line: the tool currently makes the team work around it (dummy phone
numbers, duplicate entries, notes they cannot fix). Every workaround costs
record accuracy, and the funnel numbers management uses to judge ad spend are
only as good as what the team can enter honestly.

## Goals

1. **Edit after saving** — name, the dated note entries, and reminders.
2. **Client without a phone number** — walk-ins who won't share details. Today
   the tool requires one and the team types `97100000`.
3. **Wish list** — piece, size and a reminder date, for when her size is out of
   stock. From the transcript: *"Her size is out of stock. Add the piece and
   size to her wish list with a reminder."*
4. **VIP flag** — training defines VIP as *"shopped 3 or more times (not
   spend-based)"*.
5. **Close button copy** — state that closing hides her from the active list,
   keeps her in the database, and that she still receives marketing messages.

## Non-goals

- No change to the funnel stages, reporting, or the SleekFlow/Shopify sync.
- Not building the nighttime AI agent (that is Abdulrahman's SleekFlow work).
- No spend-based VIP tiering.

## Anti-goals

- Nothing that rewrites funnel history. Closing already works this way
  (`closed_at` flag, not a seventh stage); the wish list and VIP flag must not
  introduce stage changes either.
- Phone must not stop being the merge identity for the records that *have* one.
  A nullable phone must not let the Shopify/SleekFlow sync create duplicates.

## Constraints

- Phone is the identity key: `people.phone_e164` is `UNIQUE NOT NULL` and
  `addPerson`/`mergePerson` match on it. Postgres allows many NULLs in a unique
  column, so dropping `NOT NULL` keeps the constraint usable for real numbers.
- Next.js 16 App Router, server actions, Supabase with RLS. Mobile-first: the
  team uses this on phones on the showroom floor.
- `activities` is one flexible model (note / follow_up / appointment). Reminders
  are `follow_up` rows with `due_at`; the Today queue and nav badge read them.

## Approaches considered

**A. Wish list as plain follow-up activities** (title `"Wish list: kaftan, M"`).
No migration, least code. Rejected: piece and size become unparseable prose, so
"what is she waiting for, in what size" can never be listed or reported, and
there is nowhere to record that the wish was fulfilled.

**B. Dedicated `wishlist_items` table, reminder written as a linked
`follow_up` activity.** Chosen. Piece and size stay structured; the reminder
lands in the existing Today queue the team already works from, so it needs no
new surface; fulfilling the wish completes the linked reminder.

**C. Wish list as a JSONB column on `people`.** Rejected: no per-item reminder
without inventing a parallel scheduler, and it fights the activities model.

For the VIP flag, the choice was derive-only (count orders) versus a stored
flag. Derive-only was rejected: `orders` holds Shopify orders, so showroom
purchases — most of this business — would never make a client VIP. Chosen: a
stored `vip` boolean the team can toggle, backfilled and auto-set for anyone
with 3+ orders on record, so the rule from the training holds without hiding
the clients the database cannot see.

## Decisions

- **Phone optional**: `phone_e164`/`phone_raw` become nullable. A record needs
  *either* a phone or a name — both blank is rejected. When phone is blank the
  merge-by-phone lookup is skipped entirely.
- **Editing phone is included** in the edit form (my call, beyond the literal
  ask): a walk-in added without a number is only useful if the team can add her
  number on the next visit, which is the whole point of change 2.
- **Note editing** covers the dated note log (`activities`): edit text, delete.
  "Add a new note to an existing client" already works since the dated-notes
  commit; editing is what was missing.
- **Reminder editing**: retitle, reschedule, delete — alongside today's "Done".
- **Close copy** appears in two places: a dedicated Close control, and beside
  the existing "Not interested — close" note outcome.
- VIP badge shows on the client list and profile.

## Left to the builder

Exact wording of microcopy, Tailwind class choices, and whether the wish list
renders above or below purchase history.
