-- 0007_training_changes.sql
-- The five changes the showroom team asked for at the 10 Dec clienteling
-- training. All additive: no column is dropped and no row is deleted.

-- ---------- Clients without a phone number ----------
-- Walk-ins who won't share details were being logged as 97100000. That dummy
-- number is itself a unique key, so the second walk-in of the day collided with
-- the first and got merged into her record. Postgres unique indexes allow many
-- NULLs, so phone stays the merge identity for every record that has one.
alter table people alter column phone_e164 drop not null;
alter table people alter column phone_raw drop not null;
alter table people alter column phone_raw set default '';

-- ---------- VIP ----------
-- From the training: VIP = shopped 3 or more times, not spend-based. Stored
-- rather than derived, because `orders` holds Shopify orders only — showroom
-- purchases, which are most of this business, would never qualify a client.
-- The team can toggle it by hand; 3+ orders on record sets it automatically.
alter table people add column if not exists vip boolean not null default false;
create index if not exists people_vip_idx on people(vip) where vip;

update people p
   set vip = true
 where not p.vip
   and (select count(*) from orders o where o.person_id = p.id) >= 3;

-- ---------- Wish list ----------
-- "Her size is out of stock. Add the piece and size to her wish list with a
-- reminder." Piece and size are kept structured so the showroom can answer
-- "who is waiting for what, in which size" at a glance.
create table if not exists wishlist_items (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references people(id) on delete cascade,
  piece text not null,
  size text not null default '',
  reminder_on date,
  -- The reminder is an ordinary follow_up activity, so a wish surfaces in the
  -- Today queue the team already works from rather than in a new place they
  -- would have to remember to check. Nulled if that reminder row is cleared.
  activity_id uuid references activities(id) on delete set null,
  fulfilled_at timestamptz,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
create index if not exists wishlist_person_idx on wishlist_items(person_id);

alter table wishlist_items enable row level security;

-- Same visibility rule as activities: owned, unassigned, or manager.
drop policy if exists "wishlist: select via person" on wishlist_items;
create policy "wishlist: select via person" on wishlist_items
  for select to authenticated
  using (exists (select 1 from people p where p.id = person_id
         and (p.owner_id = auth.uid() or p.owner_id is null or my_role() = 'manager')));

drop policy if exists "wishlist: insert via person" on wishlist_items;
create policy "wishlist: insert via person" on wishlist_items
  for insert to authenticated
  with check (exists (select 1 from people p where p.id = person_id
         and (p.owner_id = auth.uid() or p.owner_id is null or my_role() = 'manager')));

drop policy if exists "wishlist: update via person" on wishlist_items;
create policy "wishlist: update via person" on wishlist_items
  for update to authenticated
  using (exists (select 1 from people p where p.id = person_id
         and (p.owner_id = auth.uid() or p.owner_id is null or my_role() = 'manager')));

drop policy if exists "wishlist: delete via person" on wishlist_items;
create policy "wishlist: delete via person" on wishlist_items
  for delete to authenticated
  using (exists (select 1 from people p where p.id = person_id
         and (p.owner_id = auth.uid() or p.owner_id is null or my_role() = 'manager')));

-- ---------- Editing after saving ----------
-- Notes and reminders are `activities` rows, and that table had select/insert/
-- update policies but no delete policy. The team could create a mistyped note
-- or a reminder on the wrong client but never remove it.
drop policy if exists "activities: delete via person" on activities;
create policy "activities: delete via person" on activities
  for delete to authenticated
  using (exists (select 1 from people p where p.id = person_id
         and (p.owner_id = auth.uid() or p.owner_id is null or my_role() = 'manager')));
