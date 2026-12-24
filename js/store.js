// Lagring i telefonen: produktregistret, projekt och grenar i IndexedDB, inställningar i localStorage.

const DB_NAME = 'aim-injustering';
const SEED_VERSION = 2; // höj när de inbyggda K-faktorerna ändras
export const FORMAT = 'aim-injustering-produktregister';

let db = null;
let registry = { manufacturers: [] };
/** Projekt med rum och grenar med don. Se js/work.js. */
let work = { projects: [], branches: [] };

function openDb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => {
      // iOS kan stänga databasen när appen ligger i bakgrunden. Då öppnas den igen vid nästa läsning eller sparning.
      r.result.onclose = () => { db = null; };
      r.result.onversionchange = () => { r.result.close(); db = null; };
      res(r.result);
    };
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error('Databasen är upptagen'));
  });
}
/** Kör fn(objectStore) i en transaktion. Har databasen tappats öppnas den igen och det görs ett nytt försök. */
async function withStore(mode, fn) {
  for (let attempt = 0; ; attempt++) {
    try {
      if (!db) db = await openDb();
      return await new Promise((res, rej) => {
        const tx = db.transaction('kv', mode);
        const req = fn(tx.objectStore('kv'));
        tx.oncomplete = () => res(req && req.result);
        tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error || new Error('Avbruten'));
      });
    } catch (e) {
      try { db && db.close(); } catch { /* redan stängd */ }
      db = null;
      if (attempt >= 2) throw e;
      await new Promise((r) => setTimeout(r, 60 * (attempt + 1)));
    }
  }
}
const idbGet = (key) => withStore('readonly', (s) => s.get(key));
/** Sparar flera nycklar på en gång: antingen sparas allt eller inget. */
const idbPutAll = (obj) => withStore('readwrite', (s) => { for (const [k, v] of Object.entries(obj)) s.put(v, k); });

// ---------- Sparning ----------
let onSaveError = () => {};
export function setSaveErrorHandler(fn) { onSaveError = fn; }
const dirty = new Set();
let saveTimer = null, writing = Promise.resolve();
/** Sparar det som har ändrats nu. Sparningar sker alltid i tur och ordning. */
export function flush() {
  clearTimeout(saveTimer); saveTimer = null;
  if (!dirty.size) return writing;
  const keys = [...dirty]; dirty.clear();
  writing = writing.then(() => idbPutAll(Object.fromEntries(keys.map((k) => [k, k === 'work' ? work : registry]))))
    .catch((e) => { keys.forEach((k) => dirty.add(k)); onSaveError(e); });
  return writing;
}
function markDirty(key, delay) { dirty.add(key); clearTimeout(saveTimer); saveTimer = setTimeout(flush, delay); }
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  window.addEventListener('pagehide', flush);
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// ---------- Inställningar ----------
const PREF_KEY = 'aim-prefs';
const defaults = { style: 'SOFT', mode: 'SYSTEM', unit: 'LS', keepScreenOn: true, recent: [], lastBranch: null, lastBackup: null };
function readPrefs() { try { return JSON.parse(localStorage.getItem(PREF_KEY)) || {}; } catch { return {}; } }
export const prefs = Object.assign({}, defaults, readPrefs());
if (!Array.isArray(prefs.recent)) prefs.recent = [];
export function setPref(k, v) {
  prefs[k] = v;
  try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (e) { onSaveError(e); }
}

// ---------- Registret ----------
export function getRegistry() { return registry; }
export function save() { markDirty('registry', 50); }
export function getWork() { return work; }
/** Mätvärden sparas direkt, utan väntan. */
export function saveWork() { markDirty('work', 0); return flush(); }

export async function init() {
  registry = (await idbGet('registry')) || { manufacturers: [] };
  const w = await idbGet('work');
  work = { projects: (w && w.projects) || [], branches: (w && w.branches) || [] };
  const seeded = (await idbGet('seedVersion')) || 0;
  if (seeded < SEED_VERSION) {
    try {
      const data = await (await fetch('data/produkter.json')).json();
      importRegistry(data, { keepUserEdits: seeded > 0 });
      await flush();
      await idbPutAll({ registry, seedVersion: SEED_VERSION });
    } catch (e) { console.warn('Kunde inte läsa inbyggda produkter', e); }
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}

/** Allt som ska med i en säkerhetskopia. */
export async function snapshot() {
  return { registry, work, seedVersion: (await idbGet('seedVersion')) || 0, prefs: { ...prefs } };
}
/** Ersätter allt med innehållet i en säkerhetskopia. Sidan måste laddas om efteråt. */
export async function replaceAll(s) {
  dirty.clear(); clearTimeout(saveTimer); await writing;
  await idbPutAll({ registry: s.registry, work: s.work, seedVersion: s.seedVersion });
  registry = s.registry; work = s.work;
  Object.assign(prefs, s.prefs); setPref('recent', prefs.recent);
}

export const findManufacturer = (id) => registry.manufacturers.find((m) => m.id === id);
export function findProduct(id) {
  for (const m of registry.manufacturers) {
    const p = m.products.find((x) => x.id === id);
    if (p) return { m, p };
  }
  return null;
}
export function allProducts() {
  const out = [];
  for (const m of registry.manufacturers) for (const p of m.products) out.push({ m, p });
  return out;
}

export function addManufacturer(name) {
  const m = { id: uid(), name: name.trim(), products: [] };
  registry.manufacturers.push(m); save(); return m;
}
export function manufacturerByName(name) {
  const n = name.trim().toLowerCase();
  return registry.manufacturers.find((m) => m.name.toLowerCase() === n);
}
export function deleteManufacturer(id) {
  registry.manufacturers = registry.manufacturers.filter((m) => m.id !== id); save();
}
export function deleteProduct(id) {
  for (const m of registry.manufacturers) m.products = m.products.filter((p) => p.id !== id);
  setPref('recent', prefs.recent.filter((r) => r.productId !== id));
  save();
}
/** Sparar en produkt; flyttar den om tillverkaren bytts. */
export function saveProduct(manufacturerId, product) {
  for (const m of registry.manufacturers) m.products = m.products.filter((p) => p.id !== product.id);
  const m = findManufacturer(manufacturerId);
  m.products.push(product);
  save();
}
/** En storlek har bytt namn: don i grenar och listan över senast använda följer med. */
export function renameVariant(productId, from, to) {
  for (const b of work.branches) for (const t of b.terminals) if (t.productId === productId && t.variant === from) t.variant = to;
  setPref('recent', prefs.recent.map((r) => (r.productId === productId && r.variant === from ? { productId, variant: to } : r)));
  markDirty('work', 0);
}
export function toggleFavorite(id) {
  const f = findProduct(id); if (!f) return;
  f.p.favorite = !f.p.favorite; save();
}
export function markRecent(productId, variant) {
  const list = prefs.recent.filter((r) => !(r.productId === productId && r.variant === variant));
  list.unshift({ productId, variant });
  setPref('recent', list.slice(0, 6));
}

/**
 * Läser in ett produktregister. Tillverkare och produkter matchas på namn:
 * finns produkten uppdateras den, annars läggs den till. Favoriter och egna bilder behålls.
 */
export function importRegistry(file, { keepUserEdits = false } = {}) {
  if (!file || file.format !== FORMAT || !Array.isArray(file.manufacturers)) {
    throw new Error('Filen är inte ett produktregister från AIM Injustering');
  }
  let created = 0, updated = 0;
  for (const md of file.manufacturers) {
    const name = (md.name || '').trim(); if (!name) continue;
    let m = manufacturerByName(name);
    if (!m) { m = { id: uid(), name, products: [] }; registry.manufacturers.push(m); }
    for (const pd of md.products || []) {
      const pName = (pd.name || '').trim(); if (!pName) continue;
      const existing = m.products.find((p) => p.name.toLowerCase() === pName.toLowerCase());
      if (existing && keepUserEdits && existing.edited) continue;
      let variants = (pd.variants || []).map((v) => ({ name: v.name, settings: (v.settings || []).map((s) => ({ position: +s.position, k: +s.k })) }));
      if (!variants.length && pd.settings && pd.settings.length) variants = [{ name: 'Standard', settings: pd.settings.map((s) => ({ position: +s.position, k: +s.k })) }];
      const image = pd.imageJpegBase64 ? 'data:image/jpeg;base64,' + pd.imageJpegBase64 : null;
      const p = existing || { id: uid(), name: pName, favorite: false };
      Object.assign(p, {
        category: pd.category || '', step: pd.step > 0 ? pd.step : 1, note: pd.note || '',
        image: image || (existing && existing.image) || null, variants,
      });
      if (existing) updated++; else { m.products.push(p); created++; }
    }
  }
  save();
  return { manufacturers: file.manufacturers.length, created, updated };
}

export function exportRegistry() {
  return {
    format: FORMAT, version: 2, exportedAt: Date.now(),
    manufacturers: registry.manufacturers.map((m) => ({
      name: m.name,
      products: [...m.products].sort((a, b) => a.name.localeCompare(b.name, 'sv')).map((p) => ({
        name: p.name, category: p.category, step: p.step, note: p.note,
        imageJpegBase64: p.image && p.image.startsWith('data:image/jpeg;base64,') ? p.image.slice(23) : null,
        variants: p.variants.map((v) => ({ name: v.name, settings: v.settings.map((s) => ({ position: s.position, k: s.k })) })),
        settings: [],
      })),
    })),
  };
}
