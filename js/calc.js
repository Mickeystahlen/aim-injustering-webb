// Kalkylatorn: två fält ifyllda ger det tredje direkt (q = k · √Δp).
import { h, icon, iconButton, topBar, outlined } from './ui.js';
import { AirMath, Units, fromLs, toLs, parseNumber, formatNumber, speedForFlow } from './math.js';
import { mountDuct } from './duct.js';
import { prefs, setPref } from './store.js';
import { logoSvg } from './brand.js';

const FIELDS = ['K', 'PRESSURE', 'FLOW'];

/** Ren logik, utan gränssnitt. Det äldsta inmatade fältet blir det uträknade. */
export class CalcModel {
  constructor(unit) { this.k = ''; this.pressure = ''; this.flow = ''; this.computed = null; this.error = null; this.unit = unit; this.recency = []; }
  text(f) { return f === 'K' ? this.k : f === 'PRESSURE' ? this.pressure : this.flow; }
  set(f, t) { if (f === 'K') this.k = t; else if (f === 'PRESSURE') this.pressure = t; else this.flow = t; }
  input(f, t) { this.set(f, t); this.mark(f, t); this.recompute(); }
  mark(f, t) { this.recency = this.recency.filter((x) => x !== f); if (t.trim()) this.recency.unshift(f); }
  presetK(k) { this.k = ''; this.pressure = ''; this.flow = ''; this.computed = null; this.recency = []; const t = formatNumber(k, 3); this.k = t; this.mark('K', t); }
  clear() { this.k = this.pressure = this.flow = ''; this.computed = null; this.error = null; this.recency = []; }
  toggleUnit() {
    const nu = this.unit === Units.LS ? Units.M3H : Units.LS;
    const q = parseNumber(this.flow);
    if (q != null) this.flow = formatNumber(fromLs(nu, toLs(this.unit, q)), 1);
    this.unit = nu; this.recompute();
  }
  recompute() {
    const inputs = this.recency.filter((f) => parseNumber(this.text(f)) != null).slice(0, 2);
    if (inputs.length < 2) {
      if (this.computed && !this.recency.includes(this.computed)) this.set(this.computed, '');
      this.computed = null; this.error = null; return;
    }
    const target = FIELDS.find((f) => !inputs.includes(f));
    this.recency = this.recency.filter((x) => x !== target);
    const k = parseNumber(this.k), p = parseNumber(this.pressure);
    const qf = parseNumber(this.flow); const q = qf == null ? null : toLs(this.unit, qf);
    let err = null, res = '';
    if (target === 'FLOW') { if (p < 0) err = 'Trycket kan inte vara negativt'; else res = formatNumber(fromLs(this.unit, AirMath.flow(k, p)), 1); }
    if (target === 'K') { if (p <= 0) err = 'Trycket måste vara större än 0'; else res = formatNumber(AirMath.kFactor(q, p), 2); }
    if (target === 'PRESSURE') { if (k <= 0) err = 'K-faktorn måste vara större än 0'; else res = formatNumber(AirMath.pressure(q, k), 1); }
    this.set(target, res); this.computed = target; this.error = err;
  }
}

export function appendKey(cur, c, max = 9) {
  if (c === ',' && cur.includes(',')) return cur;
  if (c === ',' && cur === '') return '0,';
  if (cur === '0' && c !== ',') return c;
  if (cur.length >= max) return cur;
  return cur + c;
}

export function keypad(onKey, onBack, onClear) {
  const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', ',', '0', '<'];
  return h('div.keypad', keys.map((c) => {
    const b = h('button.key', { class: c === '<' ? 'key-del' : '', 'aria-label': c === '<' ? 'Radera' : c }, c === '<' ? icon('backspace') : c);
    let timer = null, long = false;
    b.addEventListener('pointerdown', () => {
      b.classList.add('down'); long = false;
      if (c === '<') timer = setTimeout(() => { long = true; onClear(); navigator.vibrate && navigator.vibrate(15); }, 550);
    });
    const up = () => { b.classList.remove('down'); clearTimeout(timer); };
    b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up);
    b.addEventListener('click', () => { if (long) return; if (c === '<') onBack(); else onKey(c); });
    return b;
  }));
}

/** Toppkortet: formel och resultat framför spirokanalen. */
function header() {
  const ductHost = h('div.duct-host');
  const result = h('div.result');
  const label = h('div.result-label');
  const el = h('div.hero',
    ductHost, h('div.hero-shade'), h('div.hero-glow'),
    h('div.hero-logo', logoSvg({ outline: true })),
    h('div.hero-text', outlined('div.formula', 'q = k · √Δp'), result, label),
  );
  return { el, ductHost, result, label };
}

/** Det man har skrivit i Kalkylatorn finns kvar när man byter flik. */
let kept = null;
export function calculatorScreen({ presetK, presetTitle, onBack, go }) {
  const unit = Units[prefs.unit] || Units.LS;
  let active = 'K', fresh = true, m;
  if (presetK == null && kept) { m = kept.m; active = kept.active; if (m.unit !== unit) m.toggleUnit(); } else m = new CalcModel(unit);
  if (presetK != null) { m.presetK(presetK); active = 'PRESSURE'; }

  const hd = header();
  const tiles = {};
  const tileRow = h('div.tiles', FIELDS.map((f) => {
    const lbl = h('div.tile-label'), val = h('div.tile-value'), sub = h('div.tile-sub');
    const t = h('button.tile', { 'data-field': f, onclick: () => { active = f; fresh = true; render(); } }, lbl, val, sub);
    tiles[f] = { t, lbl, val, sub }; return t;
  }));
  const unitBtn = h('button.pill', { onclick: () => { m.toggleUnit(); setPref('unit', m.unit.id); render(); } });
  const errorEl = h('div.error');
  const pad = keypad(
    (c) => { const cur = fresh ? '' : m.text(active); m.input(active, appendKey(cur, c)); fresh = false; render(); },
    () => { const cur = fresh ? '' : m.text(active); m.input(active, cur.slice(0, -1)); fresh = false; render(); },
    () => { m.input(active, ''); fresh = false; render(); },
  );
  const screen = h('div.screen.calc',
    topBar('Kalkylator', {
      back: onBack, subtitle: presetTitle,
      actions: [iconButton('sigma', 'Fler uträkningar', () => go('#/verktyg')), onBack ? null : iconButton('gear', 'Inställningar', () => go('#/installningar'))],
    }),
    h('div.content.calc-content',
      h('div.calc-scroll', hd.el, tileRow,
        h('div.pills', unitBtn,
          h('button.pill', { onclick: () => { m.clear(); active = 'K'; fresh = true; render(); } }, 'Rensa'),
          h('button.pill', { onclick: () => go('#/verktyg') }, 'Fler')),
        errorEl),
      pad),
  );
  const duct = mountDuct(hd.ductHost);
  let lastResult; // undefined = inget ritat ännu

  function render() {
    const names = { K: ['K-faktor', ''], PRESSURE: ['Tryck', 'Pa'], FLOW: ['Flöde', m.unit.label] };
    for (const f of FIELDS) {
      const { t, lbl, val, sub } = tiles[f];
      const v = m.text(f); const computed = m.computed === f; const isActive = active === f;
      t.classList.toggle('computed', computed); t.classList.toggle('active', isActive);
      lbl.textContent = names[f][0];
      val.textContent = v || '–'; val.classList.toggle('novalue', !v);
      val.style.fontSize = v.length > 7 ? '22px' : v.length > 5 ? '27px' : '32px';
      sub.textContent = computed ? [names[f][1], 'uträknat'].filter(Boolean).join(' · ') : isActive ? 'skriver nu' : names[f][1];
    }
    unitBtn.textContent = m.unit === Units.LS ? 'l/s ⇄ m³/h' : 'm³/h ⇄ l/s';
    errorEl.textContent = m.error || '';
    const c = m.computed;
    const r = c && m.text(c) ? (c === 'FLOW' ? `${m.flow} ${m.unit.label}` : c === 'K' ? `K = ${m.k}` : `${m.pressure} Pa`) : null;
    if (r !== lastResult) {
      hd.result.replaceChildren(outlined('span', r || 'Fyll i två värden'));
      hd.result.classList.toggle('big', !!r);
      hd.result.classList.remove('pop'); void hd.result.offsetWidth; hd.result.classList.add('pop');
      lastResult = r;
    }
    hd.label.replaceChildren(outlined('span', c === 'FLOW' ? 'Luftflöde' : c === 'K' ? 'K-faktor' : c === 'PRESSURE' ? 'Tryck' : 'så räknas det tredje ut'));
    const q = parseNumber(m.flow);
    duct.setSpeed(speedForFlow(q == null ? null : toLs(m.unit, q)));
  }
  render();
  return { el: screen, destroy: () => { duct.stop(); if (presetK == null) kept = { m, active }; } };
}
