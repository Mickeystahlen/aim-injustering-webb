// Tema och ljust eller mörkt. Färgerna finns i css/app.css.
import { prefs } from './store.js';

export const STYLES = [
  { id: 'SOFT', label: 'Mjuk', description: 'Mjuka rundade kort och dämpade färger.' },
  { id: 'PRECISION', label: 'Teknisk', description: 'Skiffergrått, tunna ramar och skarpare hörn.' },
  { id: 'CONTRAST', label: 'Högkontrast', description: 'Större siffror och tydliga kanter. För mörka fläktrum och motljus.' },
  { id: 'BLUEPRINT', label: 'Ritning', description: 'Djupblått med tunna ljusa linjer, som en ventilationsritning.' },
  { id: 'COPPER', label: 'Koppar', description: 'Varm grafit med kopparton.' },
];

const dq = matchMedia('(prefers-color-scheme: dark)');
export function isDark() { return prefs.mode === 'DARK' || (prefs.mode === 'SYSTEM' && dq.matches); }
export function applyTheme() {
  const r = document.documentElement;
  r.dataset.style = STYLES.some((s) => s.id === prefs.style) ? prefs.style : 'SOFT';
  r.dataset.dark = isDark() ? '1' : '0';
  document.querySelectorAll('.swatch').forEach((x) => { x.dataset.dark = r.dataset.dark; });
  const bg = getComputedStyle(r).getPropertyValue('--bg').trim();
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', bg || '#22292F');
}
dq.addEventListener('change', applyTheme);
