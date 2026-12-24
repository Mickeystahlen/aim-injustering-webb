// Start och navigering.
import * as S from './store.js';
import { h, icon, sheetOpen, backInSheet, confirmBox, toast } from './ui.js';
import { applyTheme } from './theme.js';
import { playSplash } from './brand.js';
import { startNav, go, goTab, replace, back } from './nav.js';
import { watchKeyboard } from './keyboard.js';
import { calculatorScreen } from './calc.js';
import { toolsScreen, toolScreen } from './tools.js';
import { productsScreen, manufacturerScreen, productScreen, editScreen } from './products.js';
import { branchesScreen, branchScreen, resumeInfo } from './balance.js';
import { projectsScreen, projectScreen, roomScreen } from './protocol.js';
import { settingsScreen } from './settings.js';

const view = document.getElementById('view');
let current = null;

const routes = [
  [/^#\/kalkylator$/, (m, q) => calculatorScreen({ go, presetK: q.has('k') ? Number(q.get('k')) : null, presetTitle: q.get('t'), onBack: q.has('k') ? () => back('#/kalkylator') : null }), 'calc'],
  [/^#\/verktyg$/, () => toolsScreen({ go }), 'calc'],
  [/^#\/verktyg\/([\w-]+)$/, (m) => toolScreen({ id: m[1] }), 'calc'],
  [/^#\/produkter$/, () => productsScreen(), 'prod'],
  [/^#\/tillverkare\/([\w-]+)$/, (m) => manufacturerScreen({ id: m[1] }), 'prod'],
  [/^#\/produkt\/([\w-]+)$/, (m, q) => productScreen({ id: m[1], query: q }), 'prod'],
  [/^#\/redigera\/([\w-]+)$/, (m) => editScreen({ id: m[1] }), 'prod'],
  [/^#\/ny-produkt\/([\w-]+)$/, (m) => editScreen({ manufacturerId: m[1] }), 'prod'],
  [/^#\/injustering$/, () => branchesScreen(), 'bal'],
  [/^#\/gren\/([\w-]+)$/, (m) => branchScreen({ id: m[1] }), 'bal'],
  [/^#\/protokoll$/, () => projectsScreen(), 'prot'],
  [/^#\/projekt\/([\w-]+)$/, (m) => projectScreen({ id: m[1] }), 'prot'],
  [/^#\/rum\/([\w-]+)\/([\w-]+)$/, (m) => roomScreen({ projectId: m[1], id: m[2] }), 'prot'],
  [/^#\/installningar$/, () => settingsScreen(), null],
];

const TABS = [['calc', '#/kalkylator', 'Kalkylator', 'calc'], ['prod', '#/produkter', 'Produkter', 'box'], ['bal', '#/injustering', 'Injustering', 'balance'], ['prot', '#/protokoll', 'Protokoll', 'list']];
const home = Object.fromEntries(TABS.map(([id, hash]) => [id, hash]));
const lastTab = { ...home };
const tabs = h('nav.tabbar', { 'aria-label': 'Flikar' }, TABS.map(([id, hash, label, ic]) => h('a.tab', { href: hash, 'data-tab': id }, icon(ic), h('span', label))));
document.getElementById('app').append(tabs);
tabs.addEventListener('click', (e) => {
  const a = e.target.closest('a.tab'); if (!a) return;
  e.preventDefault();
  const t = a.dataset.tab, target = a.classList.contains('on') ? home[t] : lastTab[t];
  if (location.hash === target) return;
  if (!askIfDirty(() => goTab(target))) goTab(target);
});

/** Finns det osparat på sidan frågar appen först och svarar true. leave körs om man väljer att lämna. */
function askIfDirty(leave) {
  if (!current || !current.dirty || !current.dirty()) return false;
  confirmBox('Du har inte sparat. Lämna sidan ändå?', 'Lämna utan att spara', () => { current.dirty = null; leave(); }, { cancel: 'Stanna kvar' });
  return true;
}

function route(hash) {
  const [path, qs] = hash.split('?');
  const q = new URLSearchParams(qs || '');
  let found = null, m = null;
  for (const r of routes) { m = path.match(r[0]); if (m) { found = r; break; } }
  if (!found) { replace('#/kalkylator'); return; }
  const next = found[1](m, q);
  if (current && current.destroy) current.destroy();
  current = next;
  next.el.classList.add('enter');
  view.replaceChildren(next.el);
  window.scrollTo(0, 0);
  const tab = found[2];
  if (tab && !q.has('k')) lastTab[tab] = hash;
  tabs.querySelectorAll('.tab').forEach((a) => { const on = a.dataset.tab === tab; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  wake(path === '#/kalkylator' || !!next.wake);
  if (path !== '#/kalkylator') hideResume();
}

// Håll skärmen tänd i Kalkylatorn och när en gren är öppen
let lock = null, wantLock = false;
async function wake(on) {
  wantLock = on;
  try {
    if (on && S.prefs.keepScreenOn && 'wakeLock' in navigator && !document.hidden) { if (!lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } }
    else if (lock) { await lock.release(); lock = null; }
  } catch { lock = null; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(wantLock); });

// "Fortsätt där du var": visas i Kalkylatorn när appen startar, om man hade en gren på gång.
let resume = null;
function hideResume() { if (resume) { resume.remove(); resume = null; } }
function showResume() {
  const info = resumeInfo(); if (!info || location.hash !== '#/kalkylator') return;
  resume = h('div.resume', h('div.grow', h('b', 'Fortsätt där du var'), h('div.one', info.text)), h('button.btn.tonal', { onclick: () => goTab('#/gren/' + info.id) }, 'Öppna'), h('button.iconbtn', { 'aria-label': 'Stäng', onclick: hideResume }, icon('close')));
  view.append(resume);
  view.addEventListener('pointerdown', (e) => { if (resume && !resume.contains(e.target)) hideResume(); }, { once: true });
}

async function start() {
  applyTheme();
  watchKeyboard();
  S.setSaveErrorHandler(() => toast('Kunde inte spara. Kontrollera att telefonen har ledigt utrymme.', 'Försök igen', () => S.flush()));
  const splash = sessionStorage.getItem('aim-splash') ? Promise.resolve() : playSplash();
  sessionStorage.setItem('aim-splash', '1');
  try { await S.init(); } catch (e) {
    console.error(e);
    view.replaceChildren(h('div.screen', h('div.empty', h('div.empty-title', 'Appen kunde inte läsa sin data'), h('p', 'Inget har tagits bort. Stäng appen helt och öppna den igen.'), h('button.btn', { onclick: () => location.reload() }, 'Försök igen'))));
    return;
  }
  if (!location.hash) history.replaceState(history.state, '', '#/kalkylator');
  startNav(route, { intercept: () => backInSheet() || askIfDirty(() => history.back()) });
  const msg = sessionStorage.getItem('aim-msg');
  if (msg) { sessionStorage.removeItem('aim-msg'); toast(msg); }
  showResume();
  await splash;
}
start();

if ('serviceWorker' in navigator) {
  // Finns en ny version när appen öppnas laddas den direkt, men aldrig mitt i arbetet.
  const hadController = !!navigator.serviceWorker.controller;
  const opened = Date.now();
  let touched = false;
  const touch = (e) => { if (!e.target.closest || !e.target.closest('.splash')) touched = true; };
  document.addEventListener('pointerdown', touch, true); document.addEventListener('keydown', touch, true);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !touched && !sheetOpen() && Date.now() - opened < 8000) S.flush().then(() => location.reload());
  });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    // Appen kan ligga öppen i dagar på iPhone. Titta efter en ny version när den tas fram igen, den används vid nästa start.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
}
