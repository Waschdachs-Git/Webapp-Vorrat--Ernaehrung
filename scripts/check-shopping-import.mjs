// Browser check for the shopping list import.
//
//   npm run build
//   node scripts/check-shopping-import.mjs [--screenshots=<folder>]
//
// Serves the built app (vite preview), opens it in Chromium and plays the
// import through like a user. Every request to *.dexie.cloud is blocked:
// the check runs without an account and never reaches the sync server.
//
//  1. Onboarding, then a full backup import – the existing way – to get
//     stock, diary, recipes, a profile and a shopping list into the app.
//  2. A shopping list file: the question instead of the backup warning,
//     the message afterwards, undo.
//  3. The same file again (added), and once more (everything already on
//     the list).
//  4. Files that are no usable shopping list.
// After each step the database is compared with its state before: only
// the shopping list may change, and only by the new entries.
//
// Needs Playwright with Chromium – preinstalled in the Claude Code cloud
// environment; elsewhere `npm install --no-save playwright` and
// `npx playwright install chromium`.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Through require, so a globally installed Playwright is found as well.
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 4318;
const BASE = `http://127.0.0.1:${PORT}`;
const DB_NAME = 'vorrat-ernaehrung-sync';
const USER_TABLES = [
  'profile',
  'weightLog',
  'inventory',
  'shoppingList',
  'recipesOwn',
  'diary',
  'settings',
  'categoryHints',
];
const SYNC_FIELDS = ['owner', 'realmId', '$ts'];

const shotsArg = process.argv.find((a) => a.startsWith('--screenshots='));
const SHOTS = shotsArg ? resolve(shotsArg.slice('--screenshots='.length)) : null;

// ------------------------------------------------------------------ files

/** A full backup as the app exports it: the starting point. */
const BACKUP = {
  app: 'vorrat-ernaehrung',
  version: 2,
  exportedAt: '2026-12-01T18:00:00.000Z',
  tables: {
    profile: [
      {
        id: '#profile',
        name: 'Testperson',
        sex: 'w',
        birthdate: '1992-03-14',
        heightCm: 168,
        weightKg: 62,
        activityLevel: 'light',
        goal: 'maintain',
        targetRateKgPerWeek: 0.5,
        allergies: [],
        dietPrefs: ['vegetarisch'],
      },
    ],
    weightLog: [{ id: 'wgt-1', date: '2026-11-30', weightKg: 62.4 }],
    inventory: [
      {
        id: 'inv-1',
        name: 'Bio Haferflocken zart',
        category: 'grains',
        location: 'pantry',
        amount: 250,
        unit: 'g',
        isStaple: true,
        minStock: 500,
        addedAt: '2026-11-20T10:00:00.000Z',
      },
      {
        id: 'inv-2',
        name: 'Eier',
        category: 'dairy',
        location: 'fridge',
        amount: 4,
        unit: 'pcs',
        gramsPerPiece: 55,
        bestBefore: '2026-12-20',
        isStaple: false,
        addedAt: '2026-11-28T10:00:00.000Z',
      },
      {
        id: 'inv-3',
        name: 'Basmatireis',
        category: 'grains',
        location: 'pantry',
        amount: 800,
        unit: 'g',
        isStaple: false,
        addedAt: '2026-11-01T10:00:00.000Z',
      },
    ],
    shoppingList: [
      { id: 'shp-1', name: 'Ei', category: 'dairy', amount: 10, unit: 'pcs', checked: false, source: 'manual', addedAt: '2026-12-01T08:00:00.000Z' },
      { id: 'shp-2', name: 'Vollmilch 3,5 %', category: 'dairy', checked: false, source: 'manual', addedAt: '2026-12-01T08:01:00.000Z' },
      { id: 'shp-3', name: 'Butter', category: 'dairy', checked: true, source: 'manual', addedAt: '2026-12-01T08:02:00.000Z' },
      {
        id: 'shp-4',
        name: 'Bio Haferflocken zart',
        category: 'grains',
        amount: 500,
        unit: 'g',
        checked: false,
        source: 'auto-restock',
        linkedInventoryId: 'inv-1',
        addedAt: '2026-12-01T08:03:00.000Z',
      },
    ],
    recipesOwn: [
      {
        id: 'rcp-1',
        title: 'Overnight Oats',
        servings: 1,
        minutes: 5,
        ingredients: [
          { name: 'Haferflocken', amount: 60, unit: 'g' },
          { name: 'Magerquark', amount: 150, unit: 'g' },
        ],
        steps: ['Alles verrühren.', 'Über Nacht kühl stellen.'],
        tags: ['Frühstück'],
        nutritionPerServing: { kcal: 420, protein: 32, carbs: 50, fat: 7 },
      },
    ],
    diary: [
      {
        id: 'dia-1',
        datetime: '2026-12-01T07:30:00.000Z',
        mealType: 'breakfast',
        items: [
          {
            name: 'Bio Haferflocken zart',
            amount: 60,
            unit: 'g',
            kcal: 225,
            protein: 8,
            carbs: 35,
            fat: 4,
            sourceType: 'inventory',
            refId: 'inv-1',
            stockTaken: 60,
          },
        ],
        totals: { kcal: 225, protein: 8, carbs: 35, fat: 4 },
      },
    ],
    settings: [{ id: '#settings', theme: 'light', accentColor: '#247a4e' }],
    categoryHints: [{ id: '#hint:fruit rings', name: 'fruit rings', category: 'snacks' }],
  },
};

/** The new kind of file: a prepared shopping list. */
const LIST = {
  app: 'vorrat-ernaehrung-einkaufsliste',
  version: 1,
  items: [
    { name: 'Magerquark', category: 'dairy', amount: 1500, unit: 'g' },
    { name: 'Haferflocken', category: 'grains', amount: 1000, unit: 'g' }, // open: "Bio Haferflocken zart"
    { name: 'Bananen', amount: 6, unit: 'pcs' }, // no category: the app sorts it
    { name: 'Eier', category: 'dairy', amount: 10, unit: 'pcs' }, // open: "Ei"
    { name: 'Milch', category: 'dairy' }, // open: "Vollmilch 3,5 %"
    { name: 'Butter' }, // only ticked ("Im Wagen"), so it is added
    { name: '   ' }, // unusable
    {
      // Fields a shopping list file has no say in.
      id: 'shp-fremd',
      name: 'Brokkoli',
      amount: 500,
      unit: 'g',
      checked: true,
      source: 'auto-restock',
      linkedInventoryId: 'inv-1',
      addedAt: '2020-01-01T00:00:00.000Z',
    },
  ],
};

/** The entries the first import has to add, as stored. */
const EXPECTED_NEW = [
  { name: 'Magerquark', category: 'dairy', amount: 1500, unit: 'g' },
  { name: 'Bananen', category: 'fruit', amount: 6, unit: 'pcs' },
  { name: 'Butter', category: 'dairy' },
  { name: 'Brokkoli', category: 'vegetables', amount: 500, unit: 'g' },
];

const ADDED_MESSAGE =
  '4 Einträge zur Einkaufsliste hinzugefügt. 3 standen schon auf der Liste und wurden ' +
  'übersprungen: Haferflocken, Eier und Milch. 1 fehlerhafter Eintrag wurde übersprungen.';
const NOTHING_NEW_MESSAGE =
  'Keine Einträge hinzugefügt. 7 standen schon auf der Liste und wurden übersprungen: ' +
  'Magerquark, Haferflocken, Bananen und 4 weitere. 1 fehlerhafter Eintrag wurde übersprungen.';

// ---------------------------------------------------------------- helpers

function step(title) {
  console.log(`\n▶ ${title}`);
}

function ok(message) {
  console.log(`  ✓ ${message}`);
}

/** All user tables, read straight from IndexedDB. */
async function snapshot(page) {
  return page.evaluate(
    async ({ dbName, tables }) => {
      const db = await new Promise((done, fail) => {
        const req = indexedDB.open(dbName);
        req.onsuccess = () => done(req.result);
        req.onerror = () => fail(req.error);
      });
      try {
        const out = {};
        for (const name of tables) {
          out[name] = await new Promise((done, fail) => {
            const req = db.transaction(name, 'readonly').objectStore(name).getAll();
            req.onsuccess = () => done(req.result);
            req.onerror = () => fail(req.error);
          });
        }
        return out;
      } finally {
        db.close();
      }
    },
    { dbName: DB_NAME, tables: USER_TABLES },
  );
}

/**
 * The settings page is up. The app shows it only after its start-up work
 * (seeding, filling in categories) is done, so nothing writes any more.
 */
async function settled(page) {
  await page.getByRole('heading', { name: 'Backup' }).waitFor();
}

/** Pick a file in the hidden file input, as the import button does. */
async function chooseFile(page, name, content) {
  await page.locator('input[type="file"]').setInputFiles({
    name,
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(content, null, 2)),
  });
}

/** The fields that describe an entry, missing ones left out. */
function entryFields({ name, category, amount, unit }) {
  return JSON.parse(JSON.stringify({ name, category, amount, unit }));
}

const byName = (a, b) => a.name.localeCompare(b.name);

async function shot(page, name) {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.waitForTimeout(500); // let the undo bar settle
  await page.screenshot({ path: join(SHOTS, `${name}.png`) });
}

async function startPreview() {
  if (!existsSync(join(ROOT, 'dist', 'index.html'))) {
    throw new Error('Kein Build gefunden – zuerst `npm run build` ausführen.');
  }
  const vite = join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  const server = spawn(
    process.execPath,
    [vite, 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  let output = '';
  server.stdout.on('data', (d) => (output += d));
  server.stderr.on('data', (d) => (output += d));
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`vite preview wurde beendet:\n${output}`);
    try {
      if ((await fetch(BASE)).ok) return server;
    } catch {
      // not listening yet
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  server.kill();
  throw new Error(`vite preview antwortet nicht:\n${output}`);
}

// ------------------------------------------------------------------ check

async function check(browser) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, // an iPhone
    deviceScaleFactor: 2,
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    // The app's own service worker would sit between page and network.
    serviceWorkers: 'block',
  });

  // No account and no sync server: every request to Dexie Cloud is cut off.
  const isCloud = (url) => url.hostname === 'dexie.cloud' || url.hostname.endsWith('.dexie.cloud');
  const blocked = [];
  const reached = [];
  await context.route(isCloud, (route) => {
    blocked.push(route.request().url());
    return route.abort('blockedbyclient');
  });
  await context.routeWebSocket(isCloud, (ws) => {
    blocked.push(ws.url());
    return ws.close();
  });
  context.on('response', (res) => {
    if (isCloud(new URL(res.url()))) reached.push(res.url());
  });

  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err));

  // -------------------------------------------------------------- setup
  step('Onboarding');
  await page.goto(BASE);
  // By its text: as the first button inside the field's <label>, it takes
  // the label as its accessible name.
  await page.getByText('Weiblich', { exact: true }).click();
  await page.locator('input[type="date"]').fill('1992-03-14');
  await page.getByPlaceholder('z. B. 175').fill('168');
  await page.getByPlaceholder('z. B. 70').fill('62');
  await page.getByRole('button', { name: "Los geht's" }).click();
  await page.waitForURL('**/heute');
  // The starter recipes are added once after the first start. Waiting for
  // that keeps it out of the comparisons below.
  const packAdded = await page
    .waitForFunction(() => localStorage.getItem('recipePack:v1') === '1', null, { timeout: 15_000 })
    .then(
      () => true,
      () => false,
    );
  ok(`Profil angelegt${packAdded ? ', Rezeptsammlung angelegt' : ''}`);

  step('Voll-Backup importieren (wie bisher)');
  await page.goto(`${BASE}/einstellungen`);
  await settled(page);
  await chooseFile(page, 'vorrat-backup-2026-12-01.json', BACKUP);
  await page.getByText('Import überschreibt alle Daten').waitFor();
  assert.equal(await page.getByText('zur Einkaufsliste hinzufügen?').count(), 0);
  await page.getByRole('button', { name: 'Jetzt ersetzen' }).click();
  await page.getByText('Daten erfolgreich importiert.', { exact: true }).waitFor();
  const start = await snapshot(page);
  assert.equal(start.profile[0]?.name, 'Testperson');
  assert.deepEqual(start.inventory.map((r) => r.name).sort(), ['Basmatireis', 'Bio Haferflocken zart', 'Eier']);
  assert.deepEqual(start.recipesOwn.map((r) => r.title), ['Overnight Oats']);
  assert.equal(start.diary.length, 1);
  assert.equal(start.weightLog.length, 1);
  assert.deepEqual(start.shoppingList.map((r) => r.name).sort(), ['Bio Haferflocken zart', 'Butter', 'Ei', 'Vollmilch 3,5 %']);
  ok('Backup ersetzt alle Daten: Profil, 3× Vorrat, 1 Rezept, 1 Mahlzeit, 4 Listeneinträge');

  // --------------------------------------------------- import and undo
  step('Einkaufsliste importieren und rückgängig machen');
  const before = await snapshot(page);
  await chooseFile(page, 'wocheneinkauf.json', LIST);
  const question = page.getByText('7 Einträge zur Einkaufsliste hinzufügen?', { exact: true });
  await question.waitFor();
  await page.getByText('„wocheneinkauf.json“ enthält Magerquark, Haferflocken, Bananen und 4 weitere.').waitFor();
  assert.equal(await page.getByText('Import überschreibt alle Daten').count(), 0, 'Backup-Warnung angezeigt');
  assert.deepEqual(await snapshot(page), before, 'Daten schon vor der Bestätigung verändert');
  await question.scrollIntoViewIfNeeded();
  await shot(page, '1-rueckfrage');
  ok('Fragt „7 Einträge zur Einkaufsliste hinzufügen?“ statt der Backup-Warnung');

  await page.getByRole('button', { name: 'Hinzufügen', exact: true }).click();
  await page.getByText(ADDED_MESSAGE, { exact: true }).waitFor();
  await page.getByText('4 Einträge hinzugefügt', { exact: true }).waitFor();
  await shot(page, '2-ergebnis');
  const added = await snapshot(page);
  assert.equal(added.shoppingList.length, before.shoppingList.length + 4);
  ok('Meldet 4 hinzugefügt, 3 schon auf der Liste, 1 fehlerhaft');

  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await page.getByText('Import rückgängig gemacht.', { exact: true }).waitFor();
  assert.deepEqual(await snapshot(page), before);
  ok('Rückgängig nimmt genau diese 4 Einträge wieder weg');

  // ------------------------------------------------------------ import
  step('Einkaufsliste importieren');
  await chooseFile(page, 'wocheneinkauf.json', LIST);
  await question.waitFor();
  const t0 = Date.now();
  await page.getByRole('button', { name: 'Hinzufügen', exact: true }).click();
  await page.getByText(ADDED_MESSAGE, { exact: true }).waitFor();
  const t1 = Date.now();
  const after = await snapshot(page);

  for (const table of USER_TABLES.filter((t) => t !== 'shoppingList')) {
    assert.deepEqual(after[table], before[table], `${table} hat sich verändert`);
  }
  ok('Vorrat, Tagebuch, Rezepte, Profil, Gewicht, Einstellungen und Kategorien unverändert');

  const old = new Map(before.shoppingList.map((r) => [r.id, r]));
  for (const row of before.shoppingList) {
    assert.deepEqual(after.shoppingList.find((r) => r.id === row.id), row, `"${row.name}" verändert`);
  }
  ok('Die 4 Einträge, die schon auf der Liste standen, sind unverändert');

  const fresh = after.shoppingList.filter((r) => !old.has(r.id));
  assert.deepEqual(fresh.map(entryFields).sort(byName), [...EXPECTED_NEW].sort(byName));
  for (const row of fresh) {
    assert.match(row.id, /^shp-[0-9a-f-]{36}$/, `neue Id für "${row.name}"`);
    assert.equal(row.checked, false);
    assert.equal(row.source, 'manual');
    const at = Date.parse(row.addedAt);
    assert.ok(at >= t0 - 1000 && at <= t1 + 1000, `addedAt von "${row.name}": ${row.addedAt}`);
    const fields = Object.keys(row).filter((k) => !SYNC_FIELDS.includes(k));
    const allowed = ['id', 'name', 'category', 'amount', 'unit', 'checked', 'source', 'addedAt'];
    assert.deepEqual(fields.filter((k) => !allowed.includes(k)), [], `Felder von "${row.name}"`);
  }
  ok('4 neue Einträge: offen, „manuell“, jetzt angelegt, ohne Verknüpfung, Kategorie ergänzt');

  step('Einkaufsliste in der App');
  await page.getByRole('link', { name: 'Einkauf' }).click();
  await page.waitForURL('**/einkauf');
  for (const name of ['Magerquark', 'Bananen', 'Butter', 'Brokkoli', 'Ei', 'Vollmilch 3,5 %']) {
    await page.getByRole('button', { name: `${name} abhaken`, exact: true }).waitFor();
  }
  await page.getByRole('button', { name: 'Butter wieder offen', exact: true }).waitFor();
  await shot(page, '3-einkaufsliste');
  ok('Neue Einträge stehen unter „Offen“, die abgehakte Butter weiter „Im Wagen“');

  // ------------------------------------------------------ once again
  step('Dieselbe Datei noch einmal');
  await page.goto(`${BASE}/einstellungen`);
  await settled(page);
  const beforeAgain = await snapshot(page);
  await chooseFile(page, 'wocheneinkauf.json', LIST);
  await question.waitFor();
  await page.getByRole('button', { name: 'Hinzufügen', exact: true }).click();
  await page.getByText(NOTHING_NEW_MESSAGE, { exact: true }).waitFor();
  assert.deepEqual(await snapshot(page), beforeAgain);
  assert.equal(await page.getByRole('button', { name: 'Rückgängig' }).count(), 0);
  ok('Nichts doppelt: alle 7 übersprungen, kein Rückgängig nötig');

  // ------------------------------------------------- unusable files
  step('Dateien, die keine brauchbare Einkaufsliste sind');
  await chooseFile(page, 'aus-der-zukunft.json', { ...LIST, version: 2 });
  await page
    .getByText('Diese Einkaufsliste stammt aus einer neueren App-Version. Bitte zuerst die App aktualisieren.', { exact: true })
    .waitFor();
  assert.equal(await page.getByRole('button', { name: 'Hinzufügen', exact: true }).count(), 0);
  ok('Neuere Version: abgelehnt, ohne Rückfrage');

  await chooseFile(page, 'leer.json', { ...LIST, items: [] });
  await page.getByText('Die Einkaufsliste in der Datei ist leer.', { exact: true }).waitFor();
  ok('Leere Liste: gemeldet, ohne Rückfrage');

  await chooseFile(page, 'notiz.json', { hallo: 'Welt' });
  await page.getByText('Import überschreibt alle Daten').waitFor();
  await page.getByRole('button', { name: 'Jetzt ersetzen' }).click();
  await page.getByText('Die Datei ist keine Backup-Datei dieser App.', { exact: true }).waitFor();
  ok('Fremde Datei: geht wie bisher den Backup-Weg und wird dort abgelehnt');
  assert.deepEqual(await snapshot(page), beforeAgain);
  ok('Dabei hat sich nichts verändert');

  // ----------------------------------------------------------- network
  step('Netzwerk');
  assert.deepEqual(reached, [], 'Anfragen an Dexie Cloud sind durchgekommen');
  ok(`Dexie Cloud nicht erreicht (${blocked.length} Anfragen blockiert)`);
  assert.deepEqual(
    pageErrors.map((e) => e.message),
    [],
    'Unbehandelte Fehler auf der Seite',
  );
  ok('Keine unbehandelten Fehler auf der Seite');

  await context.close();
}

const server = await startPreview();
const browser = await chromium.launch();
try {
  await check(browser);
  console.log('\nBrowser-Prüfung bestanden.');
} catch (err) {
  console.error(`\n✗ ${err.stack ?? err}`);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.kill();
}
