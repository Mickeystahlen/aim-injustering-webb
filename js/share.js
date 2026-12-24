// Dela filer via telefonens dela-meny. Saknas den laddas filen ner i stället.
import { h } from './ui.js';

/** Datum som 2026-12-24 i telefonens tidszon. */
export function dateStamp(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export const timeStamp = (d = new Date()) => `${dateStamp(d)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
export const safeName = (s, fallback) => s.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || fallback;

/** Returnerar false om man avbröt, annars true. */
export async function shareFile(name, content, type, title) {
  const file = new File([content], name, { type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const url = URL.createObjectURL(file);
  const a = h('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}
