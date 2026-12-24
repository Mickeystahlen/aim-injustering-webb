// En storlek av en produkt med hela inställningstabellen, för donväljaren, injusteringen och protokollet.
import { findProduct } from './store.js';
import { expand, formatPosition } from './math.js';

/** "GPDF" + "GPDF-125" blir "GPDF-125", men "CDD" + "125" blir "CDD 125". */
export function fullName(p, v) {
  if (!v || v === p.name || v.toLowerCase() === 'standard') return p.name;
  return v.toLowerCase().startsWith(p.name.toLowerCase()) ? v : `${p.name} ${v}`;
}
export const isSigned = (p) => p.variants.some((v) => v.settings.some((s) => s.position < 0));

/** { title, rows, signed, label(rad) } eller null om produkten eller storleken inte finns längre. */
export function productTable(productId, variantName) {
  const f = productId && findProduct(productId);
  const v = f && f.p.variants.find((x) => x.name === variantName);
  if (!v) return null;
  const signed = isSigned(f.p);
  return {
    productId, variant: v.name, title: `${f.m.name} ${fullName(f.p, v.name)}`, signed,
    rows: expand(v.settings, f.p.step), label: (r) => formatPosition(r.position, signed),
  };
}
/** Har storleken bara ett värde (fast K-faktor) är läget ointressant. */
export const isFixed = (rows) => rows.length === 1 && Math.abs(rows[0].position) < 1e-9;
export const formatSetting = (table, pos) => formatPosition(pos, table ? table.signed : pos < 0);
