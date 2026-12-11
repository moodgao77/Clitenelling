# Clienteling tool — update for the 10 Dec showroom training

Five changes the showroom team asked for. Please apply the database migration
**before** (or at the same time as) the code, or three of the five features will
not work and adding a client without a phone number will fail.

---

## 1. Run the database migration first

One new migration file:

    supabase/migrations/0007_training_changes.sql

Run it against the clienteling Supabase project (SQL editor, or
`supabase db push` if the project is linked). It is **additive only** — nothing
is dropped and no rows are deleted:

| Change | Why |
|---|---|
| `people.phone_e164` and `people.phone_raw` lose `NOT NULL` | so a walk-in can be saved with no phone number |
| `people.vip` boolean added, default `false` | the VIP flag |
| Backfill: `vip = true` where the client has 3+ orders | VIP = shopped 3 or more times |
| New table `wishlist_items` (+ RLS policies) | the wish list |
| New `DELETE` policy on `activities` | so a note or reminder can actually be removed |

`people.phone_e164` keeps its `UNIQUE` constraint. Postgres allows many `NULL`s
in a unique column, so phone stays the identity for every client who has one.

Re-running the migration is safe (`if not exists` / `drop policy if exists`
throughout), **except** the `vip` backfill, which would re-flag a client whose
VIP mark had been removed by hand. It is harmless on a first run.

## 2. Deploy the code

Standard Next.js 16 app, no new dependencies and no new environment variables:

    npm install
    npm run build
    npm start

Verified before handover: `npm test` (65 tests), `npx tsc --noEmit`,
`npx eslint`, and `npm run build` all pass clean.

---

## What changed, for testing

**1. Editing a client after saving.** Client profile → *Edit name or number*
(name and phone). Each note in the log has an *Edit* link (change the wording,
or delete it). Each reminder under *Activity → Upcoming* has *Edit reminder*
(retitle, move the date, or delete).

**2. A client with no phone number.** *New contact* no longer requires a phone.
A name alone is enough; a record with neither a name nor a number is refused.
A client saved without a number shows "No phone number" and the WhatsApp button
is replaced with a prompt to add one. Clients still carrying the old `97100000`
placeholder open with the edit box expanded and a note asking for it to be
fixed.

**3. Wish list.** Client profile → *Wish list* → piece, size, and "remind me
on". The reminder date creates a normal follow-up, so the wish appears in the
Today queue on that date. *Got it* closes the wish and its reminder; *Remove*
deletes both.

**4. VIP flag.** Shown on the profile and on the client list. A client with 3+
orders on record is VIP automatically and cannot be unmarked; anyone else can be
marked by hand, because most showroom purchases never pass through Shopify.

**5. Close button.** Client profile → *Close*. It now states that closing hides
her from the active list, keeps her record in the database, that she still
receives marketing messages, and that she can be reopened at any time. A reason
is recorded.

---

## One bug fixed along the way

Reminder times were off by four hours. The date picker sends a value with no
timezone, which Postgres read as UTC, so a reminder set for 10am displayed as
2pm Dubai. Reminder dates are now read as Dubai time (UTC+4) and round-trip
unchanged.

Note this does **not** rewrite reminders created before this update — any
existing future-dated reminder still displays four hours later than it was
meant. There are very few of these; the simplest fix is to open each one and
re-save the date.

---

## Running it locally first (optional, recommended)

The repo is set up for a throwaway local Supabase, so the five changes can be
clicked through without touching the hosted project or its data.

Prerequisites: Docker (on Windows, Docker Desktop needs WSL2 —
`wsl --install --no-distribution` from an Administrator prompt, then restart).

    npx supabase start          # local Postgres + auth on 127.0.0.1:54321
    npx supabase db reset       # applies migrations 0001-0007 to the LOCAL db

Put the local URL and keys that `supabase start` prints into `.env.local`, then
seed demo clients and sign-in accounts:

    npm run seed                # logins printed at the end, password Demo-Pass-2026!
    npm run dev                 # http://localhost:3000

**Careful:** this checkout is linked to the hosted `clienteling` project, so
never run `supabase db push` or `supabase db reset --linked` while testing —
both target the hosted database. `supabase start`, `supabase db reset` and
`supabase stop` are local-only and safe.
