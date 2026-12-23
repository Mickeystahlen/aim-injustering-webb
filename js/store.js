// Lagring i telefonen: produktregistret i IndexedDB, inställningar i localStorage.

const DB_NAME = 'aim-injustering';
const SEED_VERSION = 2; // höj när de inbyggda K-faktorerna ändras
export const FORMAT = 'aim-injustering-produktregister';

let db;
let registry = { manufacturers: [] };
const listeners = new Set();

function openDb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
function idbGet(key) {
  return new Promise((res, rej) => {
    const r = db.transaction('kv').objectStore('kv').get(key);
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
function idbPut(key, val) {
  return new Promise((res, rej) => {
    const tx = db.transaction('kv', 'readwrite');
    tx.objectStore('kv').put(val, key);
    tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error);
  });
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// ---------- Inställningar ----------
const PREF_KEY = 'aim-prefs';
const defaults = { style: 'SOFT', mode: 'SYSTEM', unit: 'LS', keepScreenOn: true, recent: [] };
export const prefs = Object.assign({}, defaults, JSON.parse(localStorage.getItem(PREF_KEY) || '{}'));
export function setPref(k, v) { prefs[k] = v; localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); }

// ---------- Registret ----------
export function getRegistry() { return registry; }
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
let saveTimer;
export function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => idbPut('registry', registry), 50);
  listeners.forEach((f) => f());
}

export async function init() {
  db = await openDb();
  registry = (await idbGet('registry')) || { manufacturers: [] };
  const seeded = (await idbGet('seedVersion')) || 0;
  if (seeded < SEED_VERSION) {
    try {
      const data = await (await fetch('data/produkter.json')).json();
      importRegistry(data, { keepUserEdits: seeded > 0 });
      await idbPut('registry', registry);
      await idbPut('seedVersion', SEED_VERSION);
    } catch (e) { console.warn('Kunde inte läsa inbyggda produkter', e); }
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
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
