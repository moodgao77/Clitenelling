// Drives a real browser through the five changes from the 10 Dec training.
// Run against a LOCAL Supabase only:
//   npx supabase start && npx supabase db reset && npm run seed && npm run dev
//   node scripts/verify-training-changes.mjs
//
// Refuses to run unless the app points at a local Supabase, so it can never
// create junk clients in the showroom's real database.

import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const EMAIL = process.env.TEST_EMAIL ?? 'manager@demo.test';
const PASSWORD = process.env.TEST_PASSWORD ?? 'Demo-Pass-2026!';

const env = readFileSync('.env.local', 'utf8');
const url = /NEXT_PUBLIC_SUPABASE_URL=(.*)/.exec(env)?.[1]?.trim() ?? '';
if (!/127\.0\.0\.1|localhost/.test(url)) {
  console.error(`REFUSING TO RUN: .env.local points at "${url}", which is not a local Supabase.`);
  process.exit(1);
}

const results = [];
async function check(name, fn) {
  try {
    const detail = await fn();
    results.push({ ok: true, name, detail });
    console.log(`  PASS  ${name}${detail ? ` — ${detail}` : ''}`);
  } catch (err) {
    results.push({ ok: false, name, detail: err.message.split('\n')[0] });
    console.log(`  FAIL  ${name} — ${err.message.split('\n')[0]}`);
  }
}

const stamp = Date.now();
const WALKIN = `ZZ Test Walkin ${stamp}`;
const RENAMED = `ZZ Test Renamed ${stamp}`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 420, height: 900 } });
page.setDefaultTimeout(15000);

// Scoped locators — several of these labels appear more than once on the page.
const addNoteForm = () => page.locator('form').filter({ has: page.locator('textarea[name="note"]') });
const noteCard = (text) => page.locator('li').filter({ hasText: text }).first();
const addActivityForm = () =>
  page.locator('form').filter({ has: page.locator('select[name="type"]') });
const wishForm = () => page.locator('form').filter({ has: page.locator('input[name="piece"]') });
const reminderCard = (text) => page.locator('li').filter({ hasText: text }).first();

// A <details> stays open across a server action, so clicking its summary again
// would close it. Open it only when it is actually closed.
async function ensureOpen(summary) {
  const details = summary.locator('..');
  if (!(await details.evaluate((el) => el.open))) await summary.click();
  return details;
}
const sectionSummary = (label, scope = page) =>
  scope.locator(`summary:has-text("${label}")`).first();

try {
  await page.goto(`${BASE}/login`);
  await page.fill('input[name="email"]', EMAIL);
  await page.fill('input[name="password"]', PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL((u) => !u.pathname.includes('/login'));
  console.log(`\nSigned in as ${EMAIL}\n`);

  // ===================================================== 2. no phone number
  console.log('CHANGE 2 — add a client with no phone number');

  await check('new contact form no longer marks phone as required', async () => {
    await page.goto(`${BASE}/people/new`);
    if ((await page.getAttribute('input[name="phone"]', 'required')) !== null) {
      throw new Error('phone input is still required');
    }
    if (!(await page.textContent('body')).includes('rather not share')) {
      throw new Error('no hint about leaving phone empty');
    }
    return 'phone optional, hint shown';
  });

  await check('saves a walk-in with a name and no phone', async () => {
    await page.fill('input[name="full_name"]', WALKIN);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/people\/[0-9a-f-]{36}/);
    const body = await page.textContent('body');
    if (!body.includes(WALKIN)) throw new Error('saved client name not shown');
    if (!body.includes('No phone number')) throw new Error('"No phone number" not shown');
    return 'saved, profile shows "No phone number"';
  });

  const profileUrl = page.url();

  await check('WhatsApp button is replaced, not left broken', async () => {
    const body = await page.textContent('body');
    if (body.includes('Message on WhatsApp')) throw new Error('WhatsApp button still rendered');
    if (!body.includes('nothing to message')) throw new Error('no explanation shown');
    return 'prompt to add a number instead';
  });

  await check('refuses a record with neither name nor phone', async () => {
    await page.goto(`${BASE}/people/new`);
    await page.click('button[type="submit"]');
    await page.waitForFunction(() =>
      [...document.querySelectorAll('[role="alert"]')].some((n) => n.textContent.trim()),
    );
    const msgs = (await page.locator('[role="alert"]').allTextContents())
      .map((t) => t.trim())
      .filter(Boolean);
    if (!msgs.some((m) => /name or a phone/i.test(m))) {
      throw new Error(`unexpected error: ${JSON.stringify(msgs)}`);
    }
    return msgs.find((m) => /name or a phone/i.test(m));
  });

  // ================================================== 1. editing after saving
  console.log('\nCHANGE 1 — editing a client after saving');

  await check('renames a client', async () => {
    await page.goto(profileUrl);
    await ensureOpen(sectionSummary('Edit name or number'));
    await page.fill('input[name="full_name"]', RENAMED);
    await page.click('button:has-text("Save changes")');
    await page.waitForSelector(`h1:has-text("${RENAMED}")`);
    return `name is now "${RENAMED}"`;
  });

  await check('adds a phone number to a client saved without one', async () => {
    await ensureOpen(sectionSummary('Edit name or number'));
    await page.fill('input[name="phone"]', '0509998877');
    await page.click('button:has-text("Save changes")');
    await page.waitForSelector('text=+971509998877');
    if (!(await page.textContent('body')).includes('Message on WhatsApp')) {
      throw new Error('WhatsApp button did not come back');
    }
    return 'normalised to +971509998877, WhatsApp button restored';
  });

  await check('adds a dated note', async () => {
    await page.fill('textarea[name="note"]', 'First call: wants ivory, size M.');
    await addNoteForm().locator('button:has-text("Save note")').click();
    await page.waitForSelector('text=First call: wants ivory');
    return 'note saved and listed';
  });

  await check('edits that note', async () => {
    const card = noteCard('First call: wants ivory');
    await ensureOpen(card.locator('summary:text-is("Edit")').first());
    await card.locator('textarea[name="body"]').fill('Corrected: wants ivory, size L.');
    await card.locator('button:has-text("Save note")').click();
    await page.waitForSelector('text=Corrected: wants ivory, size L.');
    if ((await page.textContent('body')).includes('wants ivory, size M')) {
      throw new Error('old text still present');
    }
    return 'note text replaced';
  });

  await check('deletes a note', async () => {
    await page.fill('textarea[name="note"]', 'Note to be deleted.');
    await addNoteForm().locator('button:has-text("Save note")').click();
    await page.waitForSelector('text=Note to be deleted.');
    const card = noteCard('Note to be deleted.');
    await ensureOpen(card.locator('summary:text-is("Edit")').first());
    await card.locator('button:has-text("Delete this note")').click();
    await page.waitForSelector('text=Note to be deleted.', { state: 'detached' });
    return 'note removed';
  });

  await check('adds a reminder, then reschedules it keeping the time', async () => {
    await ensureOpen(sectionSummary('Add follow-up or note'));
    const form = addActivityForm();
    await form.locator('input[name="title"]').fill('Call about Eid collection');
    await form.locator('input[name="dueAt"]').fill('2027-02-10T10:00');
    await form.locator('button:text-is("Add")').click();
    await page.waitForSelector('text=Call about Eid collection');

    const card = reminderCard('Call about Eid collection');
    await ensureOpen(sectionSummary('Edit reminder', card));
    const shown = await card.locator('input[name="dueAt"]').inputValue();
    if (!shown.startsWith('2027-02-10T10:00')) {
      throw new Error(`reminder time shifted on edit: showed ${shown}`);
    }
    await card.locator('input[name="title"]').fill('Call about Ramadan collection');
    await card.locator('button:has-text("Save reminder")').click();
    await page.waitForSelector('text=Call about Ramadan collection');
    return `retitled; 10:00 round-tripped as ${shown}`;
  });

  await check('deletes a reminder', async () => {
    const card = reminderCard('Call about Ramadan collection');
    await ensureOpen(sectionSummary('Edit reminder', card));
    await card.locator('button:has-text("Delete reminder")').click();
    await page.waitForSelector('text=Call about Ramadan collection', { state: 'detached' });
    return 'reminder removed';
  });

  // ============================================================ 3. wish list
  console.log('\nCHANGE 3 — wish list');

  await check('adds a piece, size and reminder date', async () => {
    await ensureOpen(sectionSummary('Add a piece she is waiting for'));
    const form = wishForm();
    await form.locator('input[name="piece"]').fill('Ivory kaftan');
    await form.locator('input[name="size"]').fill('M');
    await form.locator('input[name="reminderOn"]').fill('2027-03-14');
    await form.locator('button:has-text("Add to wish list")').click();
    await page.waitForSelector('text=Ivory kaftan');
    const body = await page.textContent('body');
    if (!body.includes('size M')) throw new Error('size not shown');
    if (!body.includes('Reminder set for 14 Mar 2027')) throw new Error('reminder date not shown');
    return 'Ivory kaftan, size M, reminder 14 Mar 2027';
  });

  await check('the wish created a real reminder in the queue', async () => {
    if (!(await page.textContent('body')).includes('Wish list: Ivory kaftan (size M)')) {
      throw new Error('no follow-up activity created for the wish');
    }
    return 'follow-up "Wish list: Ivory kaftan (size M)" created';
  });

  await check('marking it fulfilled closes the wish and its reminder', async () => {
    await page.click('button:has-text("Got it")');
    await page.waitForSelector('text=Fulfilled');
    if (/Reminder set for 14 Mar 2027/.test(await page.textContent('body'))) {
      throw new Error('wish still open');
    }
    return 'moved to Fulfilled';
  });

  // ================================================================= 4. VIP
  console.log('\nCHANGE 4 — VIP flag');

  await check('a client with no recorded purchases can be marked VIP', async () => {
    if (!(await page.textContent('body')).includes('Shopped 3+ times')) {
      throw new Error('VIP affordance missing');
    }
    await page.click('button:has-text("Mark as VIP")');
    await page.waitForSelector('text=Marked by the team');
    return 'VIP badge shown, labelled "Marked by the team"';
  });

  await check('a client with three recorded orders becomes VIP by herself', async () => {
    await page.goto(`${BASE}/people?q=Reem`);
    await page.click('a:has-text("Reem Saleh")');
    await page.waitForURL(/\/people\/[0-9a-f-]{36}/);
    const body = await page.textContent('body');
    if (!body.includes('purchases on record')) throw new Error('not auto-promoted');
    if (body.includes('Mark as VIP')) throw new Error('still offering to mark her');
    if (body.includes('Remove VIP')) throw new Error('an earned VIP should not be removable');
    await page.goto(profileUrl);
    return '3 orders -> VIP automatically, not manually removable';
  });

  await check('the VIP badge shows on the client list', async () => {
    await page.goto(`${BASE}/people?q=${encodeURIComponent(RENAMED)}`);
    const card = page.locator('li').filter({ hasText: RENAMED }).first();
    if (!(await card.textContent()).includes('VIP')) throw new Error('no VIP badge on the card');
    return 'badge visible on the list card';
  });

  await check('VIP can be removed again', async () => {
    await page.goto(profileUrl);
    await page.click('button:has-text("Remove VIP")');
    await page.waitForSelector('button:has-text("Mark as VIP")');
    return 'toggled back off';
  });

  // =============================================================== 5. close
  console.log('\nCHANGE 5 — close button explains itself');

  await check('close control states what closing does', async () => {
    await ensureOpen(sectionSummary('Close this client'));
    const body = await page.textContent('body');
    const missing = [
      'Closing does not delete her',
      'hidden from your active client list',
      'kept in the database',
      'still receives marketing messages',
      'reopen her',
    ].filter((t) => !body.includes(t));
    if (missing.length) throw new Error(`missing copy: ${missing.join(' | ')}`);
    return 'all four points shown (hidden, kept, marketing, reopen)';
  });

  await check('the note outcome dropdown carries the same reassurance', async () => {
    if (!(await page.textContent('body')).includes('Closing keeps her in the database')) {
      throw new Error('reassurance missing beside the note outcome');
    }
    return 'shown under the note form too';
  });

  await check('closing hides her from the active list but keeps the record', async () => {
    await page.selectOption('select[name="reason"]', 'Asked us to stop');
    await page.click('button:has-text("Close and hide from my list")');
    await page.waitForSelector('text=Asked us to stop');

    await page.goto(`${BASE}/people`);
    if ((await page.textContent('body')).includes(RENAMED)) {
      throw new Error('closed client still in the active list');
    }
    await page.goto(`${BASE}/people?q=${encodeURIComponent(RENAMED)}`);
    if (!(await page.textContent('body')).includes(RENAMED)) {
      throw new Error('closed client not findable by search');
    }
    return 'hidden from the list, still found by search';
  });

  await check('a closed client can be reopened', async () => {
    await page.goto(profileUrl);
    await page.click('button:has-text("Reopen")');
    await page.waitForSelector('summary:has-text("Close this client")');
    return 'back in play';
  });

  await page.goto(profileUrl);
  await page.screenshot({ path: 'verify-profile.png', fullPage: true });
} catch (err) {
  results.push({ ok: false, name: 'harness', detail: err.message.split('\n')[0] });
  console.log(`  FAIL  harness — ${err.message.split('\n')[0]}`);
  await page.screenshot({ path: 'verify-failure.png', fullPage: true }).catch(() => {});
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(60)}`);
console.log(`${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) {
  console.log('\nFailures:');
  for (const f of failed) console.log(`  - ${f.name}: ${f.detail}`);
}
process.exit(failed.length ? 1 : 0);
