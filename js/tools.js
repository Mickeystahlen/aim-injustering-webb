// Fler uträkningar.
import { h, icon, iconButton, topBar, numberField } from './ui.js';
import { back, goTab } from './nav.js';
import { AirMath, STANDARD_DENSITY, Formulas as F, Units, fromLs, toLs, parseNumber, formatNumber as f } from './math.js';
import { prefs } from './store.js';

export const TOOLS = [
  { id: 'kanal', title: 'Flöde och hastighet i kanal', desc: 'Rund eller rektangulär kanal: hastighet och tryckfall', icon: 'air', color: '#0F8597', build: ductTool },
  { id: 'dimension', title: 'Välj kanaldimension', desc: 'Dimension efter hastighet eller tryckfall', icon: 'square', color: '#3F6FB5', build: dimensionTool },
  { id: 'nytt-tryck', title: 'Nytt tryck vid nytt flöde', desc: 'Samma don: nytt flöde ↔ nytt tryck', icon: 'compress', color: '#B4641B', build: newPressureTool },
  { id: 'flaktlagar', title: 'Fläktlagarna', desc: 'Varvtal eller frekvens ↔ flöde, tryck och effekt', icon: 'fan', color: '#4E8A3E', build: fanLawsTool },
  { id: 'omsattning', title: 'Luftomsättning', desc: 'Rumsvolym och flöde ↔ omsättningar per timme', icon: 'loop', color: '#8A4FA0', build: airChangesTool },
  { id: 'vvx', title: 'Verkningsgrad värmeväxlare', desc: 'Temperaturverkningsgrad på till- och frånluft', icon: 'thermo', color: '#B04A5A', build: heatExchangerTool },
  { id: 'pitot', title: 'Pitotrör', desc: 'Dynamiskt tryck i en eller flera punkter ger hastighet', icon: 'gauge', color: '#2F7F86', build: pitotTool },
  { id: 'sfp', title: 'SFP', desc: 'Fläkteffekt delat med flöde', icon: 'bolt', color: '#9C7A12', build: sfpTool },
];

/** Växeln högst upp: Kalkylator eller Fler uträkningar. on = den som visas. */
export function calcSwitch(on) {
  return h('nav.seg.calcswitch', { 'aria-label': 'Välj uträkning' }, [['#/kalkylator', 'Kalkylator'], ['#/verktyg', 'Fler uträkningar']].map(([hash, label], i) =>
    h('button', { type: 'button', class: i === on ? 'on' : '', 'aria-current': i === on ? 'page' : null, onclick: () => goTab(hash) }, label)));
}

export function toolsScreen({ go }) {
  return {
    el: h('div.screen',
      topBar('Fler uträkningar', { titleEl: calcSwitch(1), actions: [iconButton('gear', 'Inställningar', () => go('#/installningar'))] }),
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
  return { el: h('div.screen', topBar(t.title, { back: () => back('#/verktyg') }), body) };
}

// ---------- hjälpare ----------
const pos = (s) => { const v = parseNumber(s); return v != null && v > 0 ? v : null; };
const field = numberField;
const row = (...els) => h('div.frow', els);
const hint = (t) => h('p.hint', t);
function choice(options, sel, onSel) {
  const el = h('div.seg');
  const btns = options.map((o, i) => h('button', { type: 'button', class: i === sel ? 'on' : '', onclick: () => { btns.forEach((b, j) => b.classList.toggle('on', i === j)); onSel(i); } }, o));
  el.append(...btns); return el;
}
function bind(root, fn) { root.addEventListener('input', fn); return fn; }
/** Bara ett av fälten gäller åt gången: när man skriver i ett töms de andra, så att det alltid syns vad som räknas. */
function oneOf(...groups) {
  groups.forEach((g) => g.forEach((x) => x.input.addEventListener('input', () => groups.forEach((o) => { if (o !== g) o.forEach((y) => { y.v = ''; }); }))));
}
/** Tryckfall per meter. Mycket små värden ska inte se ut som noll. */
const paPerMeter = (v) => (v < 0.01 ? '< 0,01 Pa/m' : `${f(v, 2)} Pa/m`);
/** Ändring i procent med tecken: 1,1 ger "+10 %". */
const change = (ratio) => { const t = f(Math.abs(ratio - 1) * 100, 1); return t === '0' ? '±0 %' : `${ratio > 1 ? '+' : '−'}${t} %`; };

/** Kanalmått, rund eller rektangulär. Returnerar { el, size() } där size ger area (m²) och hydraulisk diameter (mm). */
function ductDims(onChange) {
  let rect = 0;
  const d = field('Diameter Ø', 'mm'), w = field('Bredd', 'mm'), hh = field('Höjd', 'mm');
  const rectRow = row(w.el, hh.el); rectRow.hidden = true;
  const el = h('div.fgroup', choice(['Rund', 'Rektangulär'], 0, (i) => { rect = i; d.el.hidden = i === 1; rectRow.hidden = i === 0; onChange(); }), d.el, rectRow);
  return {
    el,
    size() {
      if (rect === 0) { const v = pos(d.v); return v ? { area: F.roundArea(v), dh: v } : null; }
      const a = pos(w.v), b = pos(hh.v); return a && b ? { area: F.rectArea(a, b), dh: F.hydraulicDiameter(a, b) } : null;
    },
  };
}

// ---------- verktygen ----------
function ductTool(root, unit, show) {
  const run = () => {
    const duct = dims.size(), given = pos(vel.v), q = pos(flow.v); const rows = [];
    if (duct && (given || q)) {
      const v = given || F.velocity(toLs(unit, q), duct.area);
      if (given) {
        const ls = F.flowFromVelocity(v, duct.area);
        rows.push(['Luftflöde', `${f(fromLs(unit, ls), 1)} ${unit.label}`], unit === Units.LS ? ['I m³/h', `${f(ls * 3.6, 0)} m³/h`] : ['I l/s', `${f(ls, 1)} l/s`]);
      } else rows.push(['Lufthastighet', `${f(v, 2)} m/s`]);
      const loss = F.frictionLoss(v, duct.dh), len = pos(length.v);
      rows.push(['Dynamiskt tryck', `${f(F.dynamicPressure(v, STANDARD_DENSITY), 1)} Pa`], ['Tryckfall', paPerMeter(loss)]);
      if (len) rows.push([`Tryckfall på ${f(len, 1)} m`, `${f(loss * len, 1)} Pa`]);
      rows.push(['Area', `${f(duct.area * 10000, 1)} cm²`]);
    }
    show(rows, 'Tryckfallet gäller rak plåtkanal (råhet 0,15 mm) vid 20 °C. Böjar, spjäll och don tillkommer.');
  };
  const dims = ductDims(run);
  const flow = field('Flöde', unit.label), vel = field('Hastighet', 'm/s'), length = field('Kanallängd (valfritt)', 'm');
  oneOf([flow], [vel]);
  root.append(dims.el, row(flow.el, vel.el), length.el, hint('Fyll i flöde för att få hastigheten, eller uppmätt hastighet (t.ex. från anemometer) för att få flödet.'));
  return bind(root, run);
}

function dimensionTool(root, unit, show) {
  let byLoss = false;
  const flow = field('Flöde', unit.label), vel = field('Högsta hastighet', 'm/s', '3'), loss = field('Högsta tryckfall', 'Pa/m', '1'), width = field('Bredd för rektangulär kanal (valfritt)', 'mm');
  loss.el.hidden = true;
  const run = () => {
    const q = pos(flow.v) && toLs(unit, pos(flow.v)), target = pos(byLoss ? loss.v : vel.v); const rows = [];
    if (q && target) {
      const round = (d) => [`I Ø ${d}`, `${f(F.velocity(q, F.roundArea(d)), 2)} m/s · ${paPerMeter(F.roundFrictionLoss(q, d))}`];
      const dMin = byLoss ? F.diameterForFriction(q, target) : F.diameterFor(q, target), std = F.standardDiameterAtLeast(dMin);
      if (std) {
        rows.push(['Rund kanal', `Ø ${std} mm`], round(std));
        const smaller = [...F.standardDiameters].reverse().find((x) => x < std);
        if (smaller) rows.push(round(smaller));
      } else rows.push(['Rund kanal', `Större än Ø ${F.standardDiameters.at(-1)}`]);
      rows.push(['Exakt diameter', `${f(dMin, 0)} mm`]);
      const w = pos(width.v);
      if (w) {
        const hh = byLoss ? F.rectHeightStepForFriction(q, target, w) : F.rectHeightStepForVelocity(q, target, w);
        if (hh) rows.push(['Rektangulär kanal', `${f(w, 0)} × ${hh} mm`], [`I ${f(w, 0)} × ${hh}`, `${f(F.velocity(q, F.rectArea(w, hh)), 2)} m/s · ${paPerMeter(F.rectFrictionLoss(q, w, hh))}`]);
        else rows.push(['Rektangulär kanal', 'Välj större bredd']);
      }
    }
    show(rows, 'Minsta standarddimension som klarar kravet. Rektangulär höjd avrundas uppåt till jämna 50 mm. Tryckfallet gäller rak plåtkanal.');
  };
  root.append(choice(['Efter hastighet', 'Efter tryckfall'], 0, (i) => { byLoss = i === 1; vel.el.hidden = byLoss; loss.el.hidden = !byLoss; run(); }), row(flow.el, vel.el, loss.el), width.el);
  return bind(root, run);
}

function newPressureTool(root, unit, show) {
  const q1 = field('Uppmätt flöde', unit.label), p1 = field('Uppmätt tryck', 'Pa'), q2 = field('Önskat flöde', unit.label), p2 = field('Önskat tryck', 'Pa');
  oneOf([q2], [p2]);
  root.append(hint('Uppmätt läge på donet:'), row(q1.el, p1.el), hint('Fyll i önskat flöde eller önskat tryck:'), row(q2.el, p2.el));
  return bind(root, () => {
    const a = pos(q1.v), p = pos(p1.v), b = pos(q2.v), c = pos(p2.v); const rows = [];
    if (a && p) {
      if (b) rows.push(['Tryck vid önskat flöde', `${f(F.pressureForNewFlow(p, a, b), 1)} Pa`], ['Flödet ändras', change(b / a)]);
      if (c) { const q = F.flowForNewPressure(a, p, c); rows.push(['Flöde vid önskat tryck', `${f(q, 1)} ${unit.label}`], ['Flödet ändras', change(q / a)]); }
      rows.push(['K-faktor för donet', f(AirMath.kFactor(toLs(unit, a), p), 2)]);
    }
    show(rows, rows.length > 1 ? 'Gäller samma don med samma inställning (oförändrad K-faktor).' : null);
  });
}

function fanLawsTool(root, unit, show) {
  const n1 = field('Varvtal/Hz nu'), q1 = field('Flöde nu', unit.label), p1 = field('Tryck nu', 'Pa'), e1 = field('Effekt nu', 'kW');
  const n2 = field('Nytt varvtal/Hz'), q2 = field('Önskat flöde', unit.label), p2 = field('Önskat tryck', 'Pa');
  const missing = hint(''); missing.hidden = true;
  oneOf([n2], [q2], [p2]);
  root.append(hint('Nuvarande drift (varvtal i r/min eller frekvens i Hz). Fyll i det du vet:'), row(n1.el, q1.el), row(p1.el, e1.el),
    hint('Fyll i ett av dessa: nytt varvtal, önskat flöde eller önskat tryck.'), row(q2.el, p2.el), n2.el, missing);
  return bind(root, () => {
    const nNow = pos(n1.v), qNow = pos(q1.v), pNow = pos(p1.v), eNow = pos(e1.v), nNew = pos(n2.v), qNew = pos(q2.v), pNew = pos(p2.v);
    const ratio = nNew && nNow ? nNew / nNow : qNew && qNow ? qNew / qNow : pNew && pNow ? F.fanRatioForPressure(pNow, pNew) : null;
    // Vad som saknas för att det nya värdet ska gå att räkna på.
    missing.textContent = ratio ? '' : nNew ? 'Fyll i varvtalet eller frekvensen nu för att räkna på nytt varvtal.'
      : qNew ? 'Fyll i flödet nu för att räkna på önskat flöde.' : pNew ? 'Fyll i trycket nu för att räkna på önskat tryck.' : '';
    missing.hidden = !missing.textContent;
    const rows = [];
    if (ratio) {
      if (!nNew && nNow) rows.push(['Nytt varvtal/Hz', f(nNow * ratio, 1)]);
      if (!qNew && qNow) rows.push(['Nytt flöde', `${f(qNow * ratio, 1)} ${unit.label}`]);
      if (!pNew && pNow) rows.push(['Nytt tryck', `${f(pNow * ratio ** 2, 0)} Pa`]);
      if (eNow) rows.push(['Ny effekt', `${f(eNow * ratio ** 3, 2)} kW`]);
      rows.push(['Varvtalet ändras', change(ratio)], ['Effekten ändras', change(ratio ** 3)]);
    }
    // Under 100 är värdet en frekvens, inte ett varvtal.
    show(rows, ratio && nNow && nNow < 100 && nNow * ratio > 50.05 ? 'Över 50 Hz: kontrollera fläktens högsta varvtal och motorns märkström först.'
      : 'Flöde ∝ n, tryck ∝ n², effekt ∝ n³. Gäller samma system utan andra ändringar.');
  });
}

function airChangesTool(root, unit, show) {
  const l = field('Längd', 'm'), b = field('Bredd', 'm'), hh = field('Höjd', 'm'), vol = field('…eller volym direkt', 'm³');
  const flow = field('Flöde', unit.label), ch = field('Oms/h');
  oneOf([l, b, hh], [vol]); oneOf([flow], [ch]);
  root.append(row(l.el, b.el, hh.el), vol.el, row(flow.el, ch.el));
  return bind(root, () => {
    const a = pos(l.v), bb = pos(b.v), c = pos(hh.v), floor = a && bb ? a * bb : null;
    const volume = pos(vol.v) || (floor && c ? floor * c : null), wanted = pos(ch.v);
    const rows = [];
    const q = volume && (wanted ? F.flowForAirChanges(wanted, volume) : pos(flow.v) && toLs(unit, pos(flow.v)));
    if (q) {
      const n = F.airChanges(q, volume);
      rows.push(wanted ? ['Flöde som behövs', `${f(fromLs(unit, q), 1)} ${unit.label}`] : ['Luftomsättning', `${f(n, 2)} oms/h`],
        ['En omsättning tar', `${f(60 / n, n > 6 ? 1 : 0)} min`]);
      if (floor) rows.push(['Flöde per m² golv', `${f(fromLs(unit, q / floor), 2)} ${unit.label}`]);
      rows.push(['Rumsvolym', `${f(volume, 1)} m³`]);
    }
    show(rows);
  });
}

function heatExchangerTool(root, unit, show) {
  const t = (label) => field(label, '°C', '', { sign: true });
  const out = t('Uteluft'), sup = t('Tilluft efter värmeväxlare'), ext = t('Frånluft före värmeväxlare'), exh = t('Avluft efter värmeväxlare (valfritt)');
  root.append(out.el, sup.el, ext.el, exh.el);
  return bind(root, () => {
    const a = parseNumber(out.v), b = parseNumber(sup.v), c = parseNumber(ext.v), d = parseNumber(exh.v);
    const supply = a != null && b != null && c != null ? F.heatExchangerEfficiency(a, b, c) : null;
    const exhaust = a != null && c != null && d != null ? F.heatExchangerExhaustEfficiency(a, c, d) : null;
    const rows = [];
    if (supply != null) rows.push(['Verkningsgrad tilluft', `${f(supply * 100, 1)} %`]);
    if (exhaust != null) rows.push(['Verkningsgrad frånluft', `${f(exhaust * 100, 1)} %`]);
    show(rows, [supply, exhaust].some((x) => x != null && (x < 0 || x > 1)) ? 'Verkningsgraden ska ligga mellan 0 och 100 %. Kontrollera att temperaturerna står i rätt fält.'
      : Math.abs(c - a) < 5 ? 'Liten skillnad mellan uteluft och frånluft gör resultatet osäkert.'
        : rows.length === 2 ? 'Skiljer värdena sig mycket är till- och frånluftsflödet oftast olika stora.'
          : 'η = (t_till − t_ute) / (t_från − t_ute). Mät tilluften före eftervärmaren.');
  });
}

function pitotTool(root, unit, show) {
  const temp = field('Lufttemperatur', '°C', '20', { sign: true });
  const grid = h('div.pgrid'), points = [];
  const label = (p, t) => { p.el.querySelector('.nlabel').textContent = t; };
  const relabel = () => {
    points.forEach((p, i) => label(p, points.length === 1 ? 'Dynamiskt tryck' : `Mätpunkt ${i + 1}`));
    grid.classList.toggle('single', points.length === 1); more.disabled = points.length >= 30; less.hidden = points.length === 1;
  };
  const add = () => { const p = field('Dynamiskt tryck', 'Pa'); points.push(p); grid.append(p.el); relabel(); return p; };
  const more = h('button.textbtn', { type: 'button', onclick: () => { add().input.focus(); } }, 'Lägg till mätpunkt');
  const less = h('button.textbtn', { type: 'button', onclick: () => { points.pop().el.remove(); relabel(); run(); } }, 'Ta bort sista');
  const run = () => {
    const rho = F.airDensity(parseNumber(temp.v) ?? 20), rows = [];
    const speeds = F.velocitiesFromDynamicPressures(points.map((p) => parseNumber(p.v)).filter((p) => p != null), rho), many = speeds.length > 1;
    if (speeds.some((v) => v > 0)) {
      const v = speeds.reduce((x, y) => x + y, 0) / speeds.length, duct = dims.size();
      rows.push([many ? 'Medelhastighet' : 'Lufthastighet', `${f(v, 2)} m/s`]);
      if (duct) rows.push(['Luftflöde', `${f(fromLs(unit, F.flowFromVelocity(v, duct.area)), 1)} ${unit.label}`]);
      if (many) rows.push(['Lägst till högst', `${f(Math.min(...speeds), 2)}–${f(Math.max(...speeds), 2)} m/s`], ['Antal mätpunkter', String(speeds.length)]);
      rows.push(['Luftens densitet', `${f(rho, 3)} kg/m³`]);
    }
    show(rows, many ? 'Medelvärdet räknas på hastigheterna, inte på trycken, så att flödet blir rätt.' : 'v = √(2·pd/ρ). Mät i flera punkter över tvärsnittet för ett säkrare flöde.');
  };
  const dims = ductDims(run);
  add();
  root.append(grid, h('div.pbtns', more, less), temp.el, hint('Fyll i kanalmått om du också vill få flödet:'), dims.el);
  return bind(root, run);
}

function sfpTool(root, unit, show) {
  let div = 1;
  const pS = field('Effekt tilluftsfläkt', 'kW'), pE = field('Effekt frånluftsfläkt', 'kW'), qS = field('Tilluftsflöde', unit.label), qE = field('Frånluftsflöde', unit.label);
  const run = () => {
    const kw = (x) => (pos(x.v) || 0) / div, ls = (x) => toLs(unit, pos(x.v) || 0);
    const a = kw(pS), b = kw(pE), s = ls(qS), e = ls(qE), q = Math.max(s, e); const rows = [];
    if (a + b > 0 && q > 0) {
      rows.push(['SFP', `${f(F.sfp(a + b, q), 2)} kW/(m³/s)`]);
      if (a && b) { if (s) rows.push(['Bara tilluftsfläkten', f(F.sfp(a, s), 2)]); if (e) rows.push(['Bara frånluftsfläkten', f(F.sfp(b, e), 2)]); }
    }
    show(rows, 'Sammanlagd fläkteffekt delat med det största av till- och frånluftsflödet.');
  };
  root.append(choice(['Effekt i kW', 'Effekt i W'], 0, (i) => {
    div = i ? 1000 : 1; [pS, pE].forEach((p) => { p.el.querySelector('.suffix').textContent = i ? 'W' : 'kW'; }); run();
  }), row(pS.el, pE.el), row(qS.el, qE.el));
  return bind(root, run);
}
