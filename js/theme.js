// Tema: Mjuk, Teknisk eller Högkontrast, ljust eller mörkt.
import { prefs } from './store.js';

const dq = matchMedia('(prefers-color-scheme: dark)');
export function isDark() { return prefs.mode === 'DARK' || (prefs.mode === 'SYSTEM' && dq.matches); }
export function applyTheme() {
  const r = document.documentElement;
  r.dataset.style = prefs.style;
  r.dataset.dark = isDark() ? '1' : '0';
  const bg = getComputedStyle(r).getPropertyValue('--bg').trim();
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', bg || '#22292F');
}
dq.addEventListener('change', applyTheme);
