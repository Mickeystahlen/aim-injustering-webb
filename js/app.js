// Start och navigering.
import * as S from './store.js';
import { h, icon } from './ui.js';
import { applyTheme } from './theme.js';
import { playSplash } from './brand.js';
import { calculatorScreen } from './calc.js';
import { toolsScreen, toolScreen } from './tools.js';
import { productsScreen, manufacturerScreen, productScreen, editScreen } from './products.js';
import { settingsScreen } from './settings.js';

const view = document.getElementById('view');
let current = null;

const routes = [
  [/^#\/kalkylator$/, (m, q, go) => calculatorScreen({ go, presetK: q.has('k') ? Number(q.get('k')) : null, presetTitle: q.get('t'), onBack: q.has('k') ? () => history.back() : null }), 'calc'],
  [/^#\/verktyg$/, (m, q, go) => toolsScreen({ go }), 'calc'],
  [/^#\/verktyg\/([\w-]+)$/, (m) => toolScreen({ id: m[1] }), 'calc'],
  [/^#\/produkter$/, () => productsScreen(), 'prod'],
  [/^#\/tillverkare\/([\w-]+)$/, (m) => manufacturerScreen({ id: m[1] }), 'prod'],
  [/^#\/produkt\/([\w-]+)$/, (m, q) => productScreen({ id: m[1], query: q }), 'prod'],
  [/^#\/redigera\/([\w-]+)$/, (m) => editScreen({ id: m[1] }), 'prod'],
  [/^#\/ny-produkt\/([\w-]+)$/, (m) => editScreen({ manufacturerId: m[1] }), 'prod'],
  [/^#\/installningar$/, () => settingsScreen(), null],
];

const tabs = h('nav.tabbar',
  h('a.tab', { href: '#/kalkylator', 'data-tab': 'calc' }, icon('calc'), h('span', 'Kalkylator')),
  h('a.tab', { href: '#/produkter', 'data-tab': 'prod' }, icon('box'), h('span', 'Produkter')));
document.getElementById('app').append(tabs);
let lastTab = { calc: '#/kalkylator', prod: '#/produkter' };
tabs.addEventListener('click', (e) => {
  const a = e.target.closest('a.tab'); if (!a) return;
  e.preventDefault();
  const t = a.dataset.tab;
  const target = a.classList.contains('on') ? (t === 'calc' ? '#/kalkylator' : '#/produkter') : lastTab[t];
  if (location.hash !== target) location.hash = target;
});

function go(hash) { location.hash = hash; }

function route() {
  const [path, qs] = (location.hash || '#/kalkylator').split('?');
  const q = new URLSearchParams(qs || '');
  let found = null, m = null;
  for (const r of routes) { m = path.match(r[0]); if (m) { found = r; break; } }
  if (!found) { location.replace('#/kalkylator'); return; }
  const next = found[1](m, q, go);
  if (current && current.destroy) current.destroy();
  current = next;
  next.el.classList.add('enter');
  view.replaceChildren(next.el);
  window.scrollTo(0, 0);
  const tab = found[2];
  if (tab) lastTab[tab] = location.hash;
  tabs.querySelectorAll('.tab').forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
  wake(found[2] === 'calc' && path === '#/kalkylator');
}

// Håll skärmen tänd i Kalkylatorn
let lock = null;
async function wake(on) {
  try {
    if (on && S.prefs.keepScreenOn && 'wakeLock' in navigator && !document.hidden) { if (!lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } }
    else if (lock) { await lock.release(); lock = null; }
  } catch { lock = null; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(location.hash.startsWith('#/kalkylator')); });

async function start() {
  applyTheme();
  const splash = sessionStorage.getItem('aim-splash') ? Promise.resolve() : playSplash();
  sessionStorage.setItem('aim-splash', '1');
  await S.init();
  window.addEventListener('hashchange', route);
  if (!location.hash) location.replace('#/kalkylator');
  route();
  await splash;
}
start();

if ('serviceWorker' in navigator) {
  // Finns en ny version när appen öppnas laddas den direkt, men aldrig mitt i arbetet.
  const hadController = !!navigator.serviceWorker.controller;
  const opened = Date.now();
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && Date.now() - opened < 8000 && !/^#\/(redigera|ny-produkt)/.test(location.hash)) location.reload();
  });
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
