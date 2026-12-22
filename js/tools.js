// Fler uträkningar.
import { h, icon, topBar } from './ui.js';
import { Formulas as F, Units, fromLs, toLs, parseNumber, formatNumber as f } from './math.js';
import { prefs } from './store.js';

export const TOOLS = [
  { id: 'kanal', title: 'Flöde och hastighet i kanal', desc: 'Rund eller rektangulär kanal: flöde ↔ lufthastighet', icon: 'air', color: '#0F8597', build: ductTool },
  { id: 'dimension', title: 'Välj kanaldimension', desc: 'Flöde och önskad hastighet ger dimension', icon: 'square', color: '#3F6FB5', build: dimensionTool },
  { id: 'nytt-tryck', title: 'Nytt tryck vid nytt flöde', desc: 'Samma don: p₂ = p₁ · (q₂/q₁)²', icon: 'compress', color: '#B4641B', build: newPressureTool },
  { id: 'flaktlagar', title: 'Fläktlagarna', desc: 'Varvtal eller frekvens ↔ flöde, tryck och effekt', icon: 'fan', color: '#4E8A3E', build: fanLawsTool },
  { id: 'omsattning', title: 'Luftomsättning', desc: 'Rumsvolym och flöde ↔ omsättningar per timme', icon: 'loop', color: '#8A4FA0', build: airChangesTool },
  { id: 'vvx', title: 'Verkningsgrad värmeväxlare', desc: 'Temperaturverkningsgrad från tre temperaturer', icon: 'thermo', color: '#B04A5A', build: heatExchangerTool },
  { id: 'pitot', title: 'Pitotrör', desc: 'Dynamiskt tryck ger lufthastighet', icon: 'gauge', color: '#2F7F86', build: pitotTool },
  { id: 'sfp', title: 'SFP', desc: 'Fläkteffekt delat med flöde', icon: 'bolt', color: '#9C7A12', build: sfpTool },
];

export function toolsScreen({ go }) {
  return {
    el: h('div.screen',
      topBar('Fler uträkningar', { back: () => history.back() }),
      h('div.content.list', TOOLS.map((t, i) => h('button.card.toolcard', { style: { animationDelay: i * 35 + 'ms' }, onclick: () => go('#/verktyg/' + t.id) },
        h('div.toolicon', { style: { background: t.color } }, icon(t.icon)),
        h('div.grow', h('div.card-title', t.title), h('div.card-sub', t.desc)),
        icon('right', 'chev'))))),
  };
}

export function toolScreen({ id }) {
  const t = TOOLS.find((x) => x.id === id) || TOOLS[0];
  const unit = Units[prefs.unit] || Units.LS;
  const body = h('div.content.form');
  const results = h('div.results');
  const rerun = t.build(body, unit, (rows, note) => {
    results.replaceChildren(...(rows.length ? [
      h('div.card.resultcard', rows.map(([a, b]) => h('div.resrow', h('span', a), h('b', b)))),
      ...(note ? [h('p.hint', note)] : []),
    ] : []));
  });
  body.append(results);
  rerun();
  return { el: h('div.screen', topBar(t.title, { back: () => history.back() }), body) };
}

// ---------- hjälpare ----------
const pos = (s) => { const v = parseNumber(s); return v != null && v > 0 ? v : null; };
function field(label, suffix, value = '') {
  const input = h('input', { inputmode: 'decimal', value, autocomplete: 'off', enterkeyhint: 'done' });
  const el = h('label.nfield', h('span.nlabel', label), h('div.ninput', input, suffix ? h('span.suffix', suffix) : null));
  return { el, input, get v() { return input.value; } };
}
const row = (...els) => h('div.frow', els);
const hint = (t) => h('p.hint', t);
function choice(options, sel, onSel) {
  const el = h('div.seg');
  const btns = options.map((o, i) => h('button', { type: 'button', class: i === sel ? 'on' : '', onclick: () => { btns.forEach((b, j) => b.classList.toggle('on', i === j)); onSel(i); } }, o));
  el.append(...btns); return el;
}
function bind(root, fn) { root.addEventListener('input', fn); return fn; }

/** Kanalmått, rund eller rektangulär. Returnerar { el, area() }. */
function ductDims(onChange) {
  let rect = 0;
  const d = field('Diameter Ø', 'mm'), w = field('Bredd', 'mm'), hh = field('Höjd', 'mm');
  const rectRow = row(w.el, hh.el); rectRow.hidden = true;
  const el = h('div.fgroup', choice(['Rund', 'Rektangulär'], 0, (i) => { rect = i; d.el.hidden = i === 1; rectRow.hidden = i === 0; onChange(); }), d.el, rectRow);
  return {
    el,
    area() {
      if (rect === 0) { const v = pos(d.v); return v ? F.roundArea(v) : null; }
      const a = pos(w.v), b = pos(hh.v); return a && b ? F.rectArea(a, b) : null;
    },
  };
}

// ---------- verktygen ----------
function ductTool(root, unit, show) {
  let flowIsInput = true;
  const run = () => {
    const area = dims.area(); const rows = [];
    if (area) {
      if (flowIsInput) {
        const q = pos(flow.v);
        if (q) { const v = F.velocity(toLs(unit, q), area); rows.push(['Lufthastighet', `${f(v, 2)} m/s`], ['Dynamiskt tryck', `${f(F.dynamicPressure(v, 1.2), 1)} Pa`]); }
      } else {
        const v = pos(vel.v);
        if (v) { const q = F.flowFromVelocity(v, area); rows.push(['Luftflöde', `${f(fromLs(unit, q), 1)} ${unit.label}`], unit === Units.LS ? ['', `${f(q * 3.6, 0)} m³/h`] : ['', `${f(q, 1)} l/s`]); }
      }
      if (rows.length) rows.push(['Area', `${f(area * 10000, 1)} cm²`]);
    }
    show(rows);
  };
  const dims = ductDims(run);
  const flow = field('Flöde', unit.label), vel = field('Hastighet', 'm/s');
  flow.input.addEventListener('input', () => { flowIsInput = true; });
  vel.input.addEventListener('input', () => { flowIsInput = false; });
  root.append(dims.el, row(flow.el, vel.el), hint('Fyll i flöde för att få hastigheten, eller uppmätt hastighet (t.ex. från anemometer) för att få flödet.'));
  return bind(root, run);
}

function dimensionTool(root, unit, show) {
  const flow = field('Flöde', unit.label), vel = field('Önskad hastighet', 'm/s', '3'), width = field('Bredd för rektangulär kanal (valfritt)', 'mm');
  root.append(row(flow.el, vel.el), width.el);
  return bind(root, () => {
    const q = pos(flow.v) && toLs(unit, pos(flow.v)), v = pos(vel.v); const rows = [];
    if (q && v) {
      const dMin = F.diameterFor(q, v), std = F.standardDiameterAtLeast(dMin);
      if (std) {
        rows.push(['Rund kanal', `Ø ${std} mm`], [`Hastighet i Ø ${std}`, `${f(F.velocity(q, F.roundArea(std)), 2)} m/s`]);
        const smaller = [...F.standardDiameters].reverse().find((x) => x < std);
        if (smaller) rows.push([`Hastighet i Ø ${smaller}`, `${f(F.velocity(q, F.roundArea(smaller)), 2)} m/s`]);
      }
      rows.push(['Exakt diameter', `${f(dMin, 0)} mm`]);
      const w = pos(width.v); if (w) rows.push(['Rektangulär höjd', `${f(F.rectHeightFor(q, v, w), 0)} mm`]);
    }
    show(rows, rows.length ? 'Standarddimensionen är den minsta som inte ger högre hastighet än önskat.' : null);
  });
}

function newPressureTool(root, unit, show) {
  const q1 = field('Uppmätt flöde', unit.label), p1 = field('Uppmätt tryck', 'Pa'), q2 = field('Önskat flöde', unit.label);
  root.append(hint('Uppmätt läge på donet:'), row(q1.el, p1.el), q2.el);
  return bind(root, () => {
    const a = pos(q1.v), p = pos(p1.v), b = pos(q2.v); const rows = [];
    if (a && p && b) rows.push(['Tryck vid önskat flöde', `${f(F.pressureForNewFlow(p, a, b), 1)} Pa`], ['K-faktor för donet', f(toLs(unit, a) / Math.sqrt(p), 2)]);
    show(rows, rows.length ? 'Gäller samma don med samma inställning (oförändrad K-faktor).' : null);
  });
}

function fanLawsTool(root, unit, show) {
  let byFlow = false;
  const n1 = field('Varvtal/Hz nu'), q1 = field('Flöde nu', unit.label), p1 = field('Tryck nu (valfritt)', 'Pa'), e1 = field('Effekt nu (valfritt)', 'kW');
  const n2 = field('Nytt varvtal/Hz'), q2 = field('Önskat flöde', unit.label);
  n2.input.addEventListener('input', () => { byFlow = false; });
  q2.input.addEventListener('input', () => { byFlow = true; });
  root.append(hint('Nuvarande drift (varvtal i r/min eller frekvens i Hz):'), row(n1.el, q1.el), row(p1.el, e1.el), hint('Fyll i nytt varvtal, eller det flöde du vill nå:'), row(n2.el, q2.el));
  return bind(root, () => {
    const nNow = pos(n1.v), qNow = pos(q1.v);
    let ratio = null;
    if (byFlow) { const t = pos(q2.v); if (qNow && t) ratio = t / qNow; } else { const nn = pos(n2.v); if (nNow && nn) ratio = nn / nNow; }
    const rows = [];
    if (ratio) {
      if (byFlow) { if (nNow) rows.push(['Nytt varvtal/Hz', f(nNow * ratio, 1)]); } else if (qNow) rows.push(['Nytt flöde', `${f(qNow * ratio, 1)} ${unit.label}`]);
      const p = pos(p1.v); if (p) rows.push(['Nytt tryck', `${f(p * ratio ** 2, 0)} Pa`]);
      const e = pos(e1.v); if (e) rows.push(['Ny effekt', `${f(e * ratio ** 3, 2)} kW`]);
      rows.push(['Ändring', `${f(ratio * 100, 1)} %`]);
    }
    show(rows, rows.length ? 'Flöde ∝ n, tryck ∝ n², effekt ∝ n³. Gäller samma system utan andra ändringar.' : null);
  });
}

function airChangesTool(root, unit, show) {
  let flowIsInput = true;
  const l = field('Längd', 'm'), b = field('Bredd', 'm'), hh = field('Höjd', 'm'), vol = field('…eller volym direkt', 'm³');
  const flow = field('Flöde', unit.label), ch = field('Oms/h');
  flow.input.addEventListener('input', () => { flowIsInput = true; });
  ch.input.addEventListener('input', () => { flowIsInput = false; });
  root.append(row(l.el, b.el, hh.el), vol.el, row(flow.el, ch.el));
  return bind(root, () => {
    let volume = pos(vol.v);
    if (!volume) { const a = pos(l.v), bb = pos(b.v), c = pos(hh.v); if (a && bb && c) volume = a * bb * c; }
    const rows = [];
    if (volume) {
      if (flowIsInput) { const q = pos(flow.v); if (q) rows.push(['Luftomsättning', `${f(F.airChanges(toLs(unit, q), volume), 2)} oms/h`]); }
      else { const n = pos(ch.v); if (n) rows.push(['Flöde som behövs', `${f(fromLs(unit, F.flowForAirChanges(n, volume)), 1)} ${unit.label}`]); }
      if (rows.length) rows.push(['Rumsvolym', `${f(volume, 1)} m³`]);
    }
    show(rows);
  });
}

function heatExchangerTool(root, unit, show) {
  const out = field('Uteluft', '°C'), sup = field('Tilluft efter värmeväxlare', '°C'), ext = field('Frånluft före värmeväxlare', '°C');
  for (const x of [out, sup, ext]) x.input.setAttribute('inputmode', 'text');
  root.append(out.el, sup.el, ext.el);
  return bind(root, () => {
    const a = parseNumber(out.v), b = parseNumber(sup.v), c = parseNumber(ext.v);
    const eta = a != null && b != null && c != null ? F.heatExchangerEfficiency(a, b, c) : null;
    show(eta != null ? [['Temperaturverkningsgrad', `${f(eta * 100, 1)} %`]] : [], eta != null ? 'η = (t_till − t_ute) / (t_från − t_ute). Mät tilluften före eftervärmaren.' : null);
  });
}

function pitotTool(root, unit, show) {
  const pd = field('Dynamiskt tryck', 'Pa'), temp = field('Lufttemperatur', '°C', '20');
  const run = () => {
    const rho = F.airDensity(parseNumber(temp.v) ?? 20); const rows = []; const p = pos(pd.v);
    if (p) {
      const v = F.velocityFromDynamicPressure(p, rho); rows.push(['Lufthastighet', `${f(v, 2)} m/s`]);
      const a = dims.area(); if (a) rows.push(['Luftflöde', `${f(fromLs(unit, F.flowFromVelocity(v, a)), 1)} ${unit.label}`]);
      rows.push(['Luftens densitet', `${f(rho, 3)} kg/m³`]);
    }
    show(rows, rows.length ? 'v = √(2·pd/ρ). Mät i flera punkter över tvärsnittet och använd medelvärdet av hastigheterna.' : null);
  };
  const dims = ductDims(run);
  root.append(row(pd.el, temp.el), hint('Fyll i kanalmått om du också vill få flödet:'), dims.el);
  return bind(root, run);
}

function sfpTool(root, unit, show) {
  const pS = field('Effekt tilluftsfläkt', 'kW'), pE = field('Effekt frånluftsfläkt', 'kW'), qS = field('Tilluftsflöde', unit.label), qE = field('Frånluftsflöde', unit.label);
  root.append(row(pS.el, pE.el), row(qS.el, qE.el));
  return bind(root, () => {
    const power = (parseNumber(pS.v) || 0) + (parseNumber(pE.v) || 0);
    const q = toLs(unit, Math.max(pos(qS.v) || 0, pos(qE.v) || 0));
    show(power > 0 && q > 0 ? [['SFP', `${f(F.sfp(power, q), 2)} kW/(m³/s)`]] : [], power > 0 && q > 0 ? 'Sammanlagd fläkteffekt delat med det största av till- och frånluftsflödet.' : null);
  });
}
