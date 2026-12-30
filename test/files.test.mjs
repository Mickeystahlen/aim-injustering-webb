// Tabeller, säkerhetskopia och service worker.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { branchCsv, protocolCsv } from '../js/csv.js';
import { checkBackup, BACKUP_FORMAT } from '../js/backup-format.js';
import { ALL_FILES, MAPPED, builtInImage, imageOf, logoOf } from '../js/images.js';
import { Units } from '../js/math.js';

const t = (o) => ({ id: 'a', name: '', design: 10, measured: null, done: false, k: null, pressure: null, setting: null, note: '', productId: null, readings: [], ...o });
test('grenrapport i m³/h', () => {
  const rows = branchCsv({ name: 'TA1', terminals: [t({ name: 'Kök; stort', measured: 11, k: 2.5, pressure: 19.36, setting: -2, note: 'Når ej' }), t({ measured: 12 })] }, 'Skolan', Units.M3H, () => 'GPDF', '2026-01-02 03:04').split('\n');
  assert.equal(rows[0], '\uFEFFGren: TA1'); assert.equal(rows[1], 'Projekt: Skolan');
  assert.equal(rows[6], '1;"Kök; stort";GPDF;−2;2,5;19,4;36;39,6;10;Ja;Når ej');
  assert.equal(rows[7], '2;;GPDF;;;;36;43,2;20;Nej;');
  assert.equal(rows[8], ';Totalt;;;;;72;82,8;;;');
});
test('protokoll', () => {
  const s = (o) => ({ flow: null, design: null, count: null, setting: '', k: null, pressure: null, ...o });
  const rows = protocolCsv({ name: 'P', address: '', rooms: [{ name: 'Rum 1', supply: s({ flow: 12.34, count: 2 }), exhaust: s({ design: 10 }), note: '' }] }, [], Units.LS, 'x').split('\n');
  assert.equal(rows[4], 'Rum 1;12,3;;2;;;;;10;;;;;'); assert.equal(rows[5], 'Totalt;12,3;;;;;;0;10;;;;;');
});
test('säkerhetskopia: kontrolleras innan den används', () => {
  const ok = { format: BACKUP_FORMAT, version: 1, registry: { manufacturers: [] }, work: { projects: [], branches: [{ id: 'b1', name: 'G', terminals: [{ id: 't1', design: 5, measured: '7' }] }] } };
  const r = checkBackup(ok);
  assert.equal(r.work.branches[0].terminals[0].measured, null); assert.equal(r.prefs.style, 'SOFT');
  assert.throws(() => checkBackup({ a: 1 }), /ingen säkerhetskopia/);
  assert.throws(() => checkBackup(null), /ingen säkerhetskopia/);
  assert.throws(() => checkBackup({ ...ok, version: 2 }), /nyare version/);
  assert.throws(() => checkBackup({ ...ok, work: { projects: [], branches: [{ id: '../x', terminals: [] }] } }), /ingen säkerhetskopia/);
  assert.throws(() => checkBackup({ format: 'aim-injustering-produktregister' }), /produktregister/);
});
test('alla js-filer finns i service workerns lista och versionerna stämmer', () => {
  const root = new URL('..', import.meta.url), sw = readFileSync(new URL('sw.js', root), 'utf8');
  for (const f of readdirSync(new URL('js', root))) assert.ok(sw.includes(`'${f.replace('.js', '')}'`), f);
  const v = readFileSync(new URL('js/version.js', root), 'utf8').match(/'(.+)'/)[1];
  assert.ok(sw.includes(`aim-injustering-${v}'`));
});
test('inbyggda bilder: varje fil finns, ligger i sw.js och hör till en produkt', () => {
  const root = new URL('..', import.meta.url);
  const PICTURES = new Function('self', readFileSync(new URL('sw.js', root), 'utf8') + ';return PICTURES')({ addEventListener() {} });
  const onDisk = readdirSync(new URL('bilder', root)).flatMap((d) => readdirSync(new URL(`bilder/${d}`, root)).map((f) => `bilder/${d}/${f}`)).sort();
  assert.deepEqual([...ALL_FILES].sort(), onDisk);
  assert.deepEqual([...PICTURES].sort(), onDisk);
  // Varje produktnamn i js/images.js finns i registret, så att ingen bild tappas vid ett namnbyte.
  const { manufacturers } = JSON.parse(readFileSync(new URL('data/produkter.json', root), 'utf8'));
  const used = new Set(manufacturers.flatMap((m) => [logoOf(m), ...m.products.map((p) => builtInImage(m.name, p.name))]).filter(Boolean));
  assert.deepEqual([...used].sort(), onDisk);
  const names = new Set(manufacturers.flatMap((m) => m.products.map((p) => `${m.name}|${p.name}`.toLowerCase())));
  assert.deepEqual(MAPPED.filter((n) => !names.has(n)), []);
  assert.equal(builtInImage('Annan', 'GPDF'), null);
  assert.equal(imageOf({ name: 'FläktGroup' }, { name: 'GPDF', image: 'data:egen' }), 'data:egen');
});
