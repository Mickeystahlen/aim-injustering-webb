// Hjälp när man ställer in ett don: mål i Pa, ungefärlig ny inställning och varningar.
// Samma logik som domain/Advice.kt i Android-appen.
import { AirMath } from './math.js';

/** Under detta tryck blir mätningen osäker. */
export const MIN_PRESSURE = 5;

/** Trycket som ger targetFlow med K-faktorn k. */
export const targetPressure = (targetFlow, k) => (k != null && k > 0 && targetFlow > 0 ? AirMath.pressure(targetFlow, k) : null);

/** K-faktor som behövs för targetFlow, om trycket i kanalen före donet är ungefär oförändrat. */
export const neededK = (k, measured, targetFlow) => (k > 0 && measured > 0 && targetFlow > 0 ? k * targetFlow / measured : null);

/** Raden vars K ligger närmast needed. atLimit = donet räcker inte hela vägen. */
export function suggest(rows, needed) {
  if (!rows.length || !(needed > 0)) return null;
  const row = rows.reduce((a, b) => (Math.abs(b.k - needed) < Math.abs(a.k - needed) ? b : a));
  const ks = rows.map((r) => r.k);
  return { row, atLimit: needed < Math.min(...ks) * 0.97 || needed > Math.max(...ks) * 1.03 };
}

/** K-faktor för en inställning, med interpolation mellan tabellens rader. */
export function kAt(rows, position) {
  const s = [...rows].sort((a, b) => a.position - b.position);
  const hit = s.find((r) => Math.abs(r.position - position) < 1e-9);
  if (hit) return hit.k;
  for (let i = 0; i < s.length - 1; i++) {
    const a = s[i], b = s[i + 1];
    if (position > a.position && position < b.position) return a.k + (b.k - a.k) * (position - a.position) / (b.position - a.position);
  }
  return null;
}

/** Raden där donet står helt öppet = störst K. (Hos en del tillverkare är det lägsta läget öppet.) */
export const openRow = (rows) => (rows.length ? rows.reduce((a, b) => (b.k > a.k ? b : a)) : null);
