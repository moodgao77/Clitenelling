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
const pass = (name, detail = '') => {
  results.push({ ok: true, name, detail });
  console.log(`  PASS  ${name}${detail ? ` — ${detail}` : ''}`);
};
const fail = (name, detail) => {
  results.push({ ok: false, name, detail });
  console.log(`  FAIL  ${name} — ${detail}`);
};

async function check(name, fn) {
  try {
    const detail = await fn();
    pass(name, detail);
  } catch (err) {
    fail(name, err.message.split('\n')[0]);
  }
}

const stamp = Date.now();
const WALKIN = `ZZ Test Walkin ${stamp}`;
const RENAMED = `ZZ Test Renamed ${stamp}`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 420, height: 900 } });
page.setDefaultTimeout(15000);

try {
  // ---------------------------------------------------------------- sign in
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
    const required = await page.getAttribute('input[name="phone"]', 'required');
    if (required !== null) throw new Error('phone input is still required');
    const hint = await page.textContent('body');
    if (!hint.includes('rather not share')) throw new Error('no hint about leaving phone empty');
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
    await page.waitForSelector('[role="alert"]');
    const msg = await page.textContent('[role="alert"]');
    if (!/name or a phone/i.test(msg)) throw new Error(`unexpected error: ${msg}`);
    return msg.trim();
  });

  // ================================================== 1. editing after saving
  console.log('\nCHANGE 1 — editing a client after saving');

  await check('renames a client', async () => {
    await page.goto(profileUrl);
    await page.click('summary:has-text("Edit name or number")');
    await page.fill('input[name="full_name"]', RENAMED);
    await page.click('button:has-text("Save changes")');
    await page.waitForSelector(`h1:has-text("${RENAMED}")`);
    return `name is now "${RENAMED}"`;
  });

  await check('adds a phone number to a client saved without one', async () => {
    await page.click('summary:has-text("Edit name or number")');
    await page.fill('input[name="phone"]', '0509998877');
    await page.click('button:has-text("Save changes")');
    await page.waitForSelector('text=+971509998877');
    const body = await page.textContent('body');
    if (!body.includes('Message on WhatsApp')) throw new Error('WhatsApp button did not come back');
    return 'normalised to +971509998877, WhatsApp button restored';
  });

  await check('adds a dated note', async () => {
    await page.fill('textarea[name="note"]', 'First call: wants ivory, size M.');
    await page.click('button:has-text("Save note")');
    await page.waitForSelector('text=First call: wants ivory');
    return 'note saved and listed';
  });

  await check('edits that note', async () => {
    await page.click('summary:has-text("Edit") >> nth=0');
    const box = page.locator('textarea[name="body"]').first();
    await box.fill('Corrected: wants ivory, size L.');
    await page.click('button:has-text("Save note")');
    await page.waitForSelector('text=Corrected: wants ivory, size L.');
    const body = await page.textContent('body');
    if (body.includes('wants ivory, size M')) throw new Error('old text still present');
    return 'note text replaced';
  });

  await check('deletes a note', async () => {
    await page.fill('textarea[name="note"]', 'Note to be deleted.');
    await page.click('button:has-text("Save note")');
    await page.waitForSelector('text=Note to be deleted.');
    const note = page.locator('li', { hasText: 'Note to be deleted.' }).first();
    await note.locator('summary:has-text("Edit")').click();
    await note.locator('button:has-text("Delete this note")').click();
    await page.waitForSelector('text=Note to be deleted.', { state: 'detached' });
    return 'note removed';
  });

  await check('adds a reminder, then reschedules it', async () => {
    await page.click('summary:has-text("Add follow-up or note")');
    await page.fill('input[name="title"]', 'Call about Eid collection');
    await page.fill('input[name="dueAt"]', '2027-02-10T10:00');
    await page.click('button:has-text("Add")');
    await page.waitForSelector('text=Call about Eid collection');

    await page.click('summary:has-text("Edit reminder")');
    const shown = await page.inputValue('input[name="dueAt"] >> nth=-1');
    if (!shown.startsWith('2027-02-10T10:00')) {
      throw new Error(`reminder time shifted on edit: showed ${shown}`);
    }
    await page.fill('input[name="title"] >> nth=-1', 'Call about Ramadan collection');
    await page.click('button:has-text("Save reminder")');
    await page.waitForSelector('text=Call about Ramadan collection');
    return `retitled; 10:00 round-tripped as ${shown}`;
  });

  await check('deletes a reminder', async () => {
    await page.click('summary:has-text("Edit reminder")');
    await page.click('button:has-text("Delete reminder")');
    await page.waitForSelector('text=Call about Ramadan collection', { state: 'detached' });
    return 'reminder removed';
  });

  // ============================================================ 3. wish list
  console.log('\nCHANGE 3 — wish list');

  await check('adds a piece, size and reminder date', async () => {
    await page.click('summary:has-text("Add a piece she is waiting for")');
    await page.fill('input[name="piece"]', 'Ivory kaftan');
    await page.fill('input[name="size"]', 'M');
    await page.fill('input[name="reminderOn"]', '2027-03-14');
    await page.click('button:has-text("Add to wish list")');
    await page.waitForSelector('text=Ivory kaftan');
    const body = await page.textContent('body');
    if (!body.includes('size M')) throw new Error('size not shown');
    if (!body.includes('Reminder set for 14 Mar 2027')) throw new Error('reminder date not shown');
    return 'Ivory kaftan, size M, reminder 14 Mar 2027';
  });

  await check('the wish created a real reminder in the queue', async () => {
    const body = await page.textContent('body');
    if (!body.includes('Wish list: Ivory kaftan (size M)')) {
      throw new Error('no follow-up activity created for the wish');
    }
    return 'follow-up "Wish list: Ivory kaftan (size M)" created';
  });

  await check('marking it fulfilled closes the wish and its reminder', async () => {
    await page.click('button:has-text("Got it")');
    await page.waitForSelector('text=Fulfilled');
    const body = await page.textContent('body');
    if (/Reminder set for 14 Mar 2027/.test(body)) throw new Error('wish still open');
    return 'moved to Fulfilled';
  });

  // ================================================================= 4. VIP
  console.log('\nCHANGE 4 — VIP flag');

  await check('a client with no recorded purchases can be marked VIP', async () => {
    const body = await page.textContent('body');
    if (!body.includes('Shopped 3+ times')) throw new Error('VIP affordance missing');
    await page.click('button:has-text("Mark as VIP")');
    await page.waitForSelector('text=Marked by the team');
    return 'VIP badge shown, labelled "Marked by the team"';
  });

  await check('the VIP badge shows on the client list', async () => {
    await page.goto(`${BASE}/people?q=${encodeURIComponent(RENAMED)}`);
    const card = page.locator('li', { hasText: RENAMED }).first();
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
    await page.click('summary:has-text("Close this client")');
    const body = await page.textContent('body');
    const required = [
      'Closing does not delete her',
      'hidden from your active client list',
      'kept in the database',
      'still receives marketing messages',
      'reopen her',
    ];
    const missing = required.filter((t) => !body.includes(t));
    if (missing.length) throw new Error(`missing copy: ${missing.join(' | ')}`);
    return 'all four points shown (hidden, kept, marketing, reopen)';
  });

  await check('the note outcome dropdown carries the same reassurance', async () => {
    const body = await page.textContent('body');
    if (!body.includes('Closing keeps her in the database')) {
      throw new Error('reassurance missing beside the note outcome');
    }
    return 'shown under the note form too';
  });

  await check('closing hides her from the active list but keeps the record', async () => {
    await page.selectOption('select[name="reason"]', 'Asked us to stop');
    await page.click('button:has-text("Close and hide from my list")');
    await page.waitForSelector('text=Asked us to stop');

    await page.goto(`${BASE}/people`);
    const listed = await page.textContent('body');
    if (listed.includes(RENAMED)) throw new Error('closed client still in the active list');

    await page.goto(`${BASE}/people?q=${encodeURIComponent(RENAMED)}`);
    const searched = await page.textContent('body');
    if (!searched.includes(RENAMED)) throw new Error('closed client not findable by search');
    return 'hidden from the list, still found by search';
  });

  await check('a closed client can be reopened', async () => {
    await page.goto(profileUrl);
    await page.click('button:has-text("Reopen")');
    await page.waitForSelector('button:has-text("Close this client"), summary:has-text("Close this client")');
    return 'back in play';
  });

  await page.screenshot({ path: 'verify-profile.png', fullPage: true });
} catch (err) {
  fail('harness', err.message.split('\n')[0]);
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
