// Injustering: grenar med don och proportionalitetsmetoden steg för steg. Ett steg = en sak.
import { h, icon, iconButton, topBar, sheet, menu, confirmBox, promptBox, toast, emptyState, numberField, textField } from './ui.js';
import { AirMath, Units, fromLs, toLs, parseNumber, formatNumber as f } from './math.js';
import * as S from './store.js';
import * as W from './work.js';
import * as P from './proportional.js';
import * as Advice from './advice.js';
import { branchCsv } from './csv.js';
import { shareFile, safeName, timeStamp } from './share.js';
import { productTable, formatSetting } from './table.js';
import { openPicker } from './picker.js';
import { go, replace, back, leave } from './nav.js';

const pct = (r) => f(r * 100, 0) + '\u00A0%'; // fast mellanslag, så att talet inte bryts
const signedPct = (d) => { const p = f(Math.abs(d) * 100, 0); return p === '0' ? '±0 %' : (d > 0 ? '+' : '−') + p + ' %'; };
const upper = (t) => t[0].toUpperCase() + t.slice(1);
const unitNow = () => Units[S.prefs.unit] || Units.LS;
const tableOf = (t) => (t.productId ? productTable(t.productId, t.variant) : null);
const titleOf = (t) => { const tab = tableOf(t); return tab ? tab.title : t.productTitle; };
const positive = (s) => { const v = parseNumber(s); return v != null && v >= 0 ? v : null; };

// ---------- Alla grenar ----------
export function branchesScreen() {
  const list = W.branches();
  const create = () => promptBox('Ny gren', '', 'Skapa', (n) => go('#/gren/' + W.addBranch(n).id), 'Namn, t.ex. TA1 plan 2');
  const single = list.filter((b) => b.level === 0);
  return {
    el: h('div.screen',
      topBar('Injustering', { actions: [iconButton('gear', 'Inställningar', () => go('#/installningar'))] }),
      h('div.content.list',
        list.length ? summary(list) : null,
        methodCard(),
        single.length >= 2 ? h('button.btn.outline', { onclick: () => mainBranchSheet(single) }, 'Injustera grenarna mot varandra') : null,
        list.length ? null : emptyState('Ingen gren ännu', 'Skapa en gren, lägg in donen från fläkten och utåt, och låt appen guida dig don för don.', 'Skapa första grenen', create),
        list.map(branchCard)),
      h('button.fab', { onclick: create }, icon('plus'), 'Ny gren')),
  };
}

const doneCount = (b) => b.terminals.filter((t) => t.done).length;
function branchCard(b) {
  const n = b.terminals.length, d = doneCount(b), p = b.projectId && W.project(b.projectId);
  const status = b.phase === P.PHASE_VERIFY ? `kontrollmätning ${d} av ${n}` : b.phase === P.PHASE_DONE ? 'klar' : `${d} klara`;
  return h('button.card.mrow', { onclick: () => go('#/gren/' + b.id) }, ring(d, n),
    h('div.grow', h('div.card-title', b.name), h('div.card-sub', [`${n} ${b.level === 1 ? 'grenspjäll' : 'don'}`, status, p && p.name].filter(Boolean).join(' · '))),
    icon('right', 'chev'));
}
function ring(done, total) {
  const share = total ? done / total : 0;
  return h('div.ring', { class: share >= 1 ? 'full' : '', style: { background: `conic-gradient(${share >= 1 ? 'var(--done)' : 'var(--p)'} ${share * 360}deg, var(--chh) 0)` } }, h('span', total ? `${done}/${total}` : '–'));
}
function summary(list) {
  const total = list.reduce((a, b) => a + b.terminals.length, 0), done = list.reduce((a, b) => a + doneCount(b), 0);
  const full = list.filter((b) => b.terminals.length && doneCount(b) >= b.terminals.length).length;
  const stat = (l, v) => h('div', h('div.stat-label', l), h('div.stat-value', v));
  return h('div.card.sumcard', h('div.stats', stat('Grenar', list.length), stat('Klara grenar', full), stat('Don klara', `${done} av ${total}`)),
    h('div.progress', h('i', { class: total && done >= total ? 'full' : '', style: { width: (total ? done / total * 100 : 0) + '%' } })));
}
/** Utfällbar ruta. */
function fold(title, text, cls = '') {
  const body = h('div.fold-body', { hidden: true }, text.split('\n').map((t) => h('p', t)));
  const btn = h('button.fold-head', { type: 'button', 'aria-expanded': 'false', onclick: () => { body.hidden = !body.hidden; btn.setAttribute('aria-expanded', String(!body.hidden)); } }, h('span.grow', title), icon('more2', 'chev'));
  return h('div.fold', { class: cls }, btn, body);
}
const methodCard = () => fold('Så fungerar proportionalitetsmetoden',
  '1. Mät alla don i grenen. Kvoten är uppmätt flöde delat med projekterat.\n'
  + '2. Donet med lägst kvot är indexdon och lämnas fullt öppet.\n'
  + '3. Sista donet (längst från fläkten) blir referensdon och stryps till indexdonets kvot.\n'
  + '4. Gå mot fläkten. Mät referensdonet igen och justera nästa don till samma kvot som referensdonet. Upprepa.\n'
  + '5. När alla don har samma kvot ställer du in grenspjället tills referensdonet visar 100 %. Då hamnar alla don rätt.\n'
  + '6. Kontrollmät alla don. Kravet är ±10 % av projekterat flöde. När du ställer in ett don visar appen om du ligger inom ±5 %.\n'
  + 'Koppla donen till produkter, så visar appen målet i Pa och föreslår ny inställning. När alla grenar är klara kan du injustera grenspjällen mot varandra på samma sätt, och sist fläkten.', 'card');

/** Välj grenar i ordning från fläkten. */
function mainBranchSheet(list) {
  const chosen = [];
  const name = textField('Namn', 'Grenar mot fläkten');
  const ok = h('button.btn.wide', { disabled: true, onclick: () => { s.close(); go('#/gren/' + W.addMainBranch(name.v.trim() || 'Grenar mot fläkten', chosen).id); } }, 'Skapa');
  const rows = list.map((b) => {
    const no = h('span.numdot');
    const el = h('button.pickrow', { 'aria-pressed': 'false', onclick: () => { const i = chosen.indexOf(b.id); if (i < 0) chosen.push(b.id); else chosen.splice(i, 1); draw(); } }, no, h('div.grow', h('div.card-title', b.name), h('div.card-sub', `${b.terminals.length} don`)));
    return { b, no, el };
  });
  function draw() {
    for (const r of rows) { const i = chosen.indexOf(r.b.id); r.no.textContent = i < 0 ? '' : i + 1; r.no.classList.toggle('on', i >= 0); r.el.setAttribute('aria-pressed', String(i >= 0)); }
    ok.disabled = chosen.length < 2;
  }
  const s = sheet(h('div.quick', h('p.hint', 'Samma metod en nivå upp: grenspjällen ställs in mot varandra och sist fläkten. Tryck på grenarna i ordning från fläkten.'), name.el, h('div.card.table', rows.map((r) => r.el)), ok), { title: 'Injustera grenarna mot varandra' });
}

// ---------- En gren ----------
const skipRef = new Set(); // grenar där man valt att gå vidare fast referensen ligger högt, gäller till nästa steg

export function branchScreen({ id }) {
  const b = W.branch(id);
  if (!b) return { el: h('div.screen', topBar('Hittades inte', { back: () => back('#/injustering') }), h('div.content', emptyState('Grenen finns inte längre', 'Den kan ha tagits bort.', 'Till Injustering', () => replace('#/injustering')))) };
  S.setPref('lastBranch', id);
  W.syncLinked(b);
  const unit = unitNow(), isMain = b.level === 1, word = isMain ? 'grenspjäll' : 'don', wordThe = isMain ? 'grenspjället' : 'donet';
  const damper = isMain ? 'fläkten' : 'grenspjället';
  const flow = (ls) => `${f(fromLs(unit, ls), 1)}\u00A0${unit.label}`;
  const posOf = (t) => b.terminals.indexOf(t) + 1;
  const name = (t) => `${word} ${posOf(t)}${t.name ? ` (${t.name})` : ''}`;
  const content = h('div.content.list.branch');
  let focusNext = false, shownKey = null, live = null; // live = mätpanelen som visas

  /** Ritar om allt. Anropas bara efter ett tryck på en knapp, aldrig medan man skriver. */
  function draw() {
    if (!location.hash.includes(id)) return;
    const step = W.currentStep(b, !skipRef.has(id));
    const key = step.type + ((step.terminal || step.next || step.last || step.reference || {}).id || '');
    const keep = key === shownKey ? content.scrollTop : 0;
    live = null;
    const p = b.projectId && W.project(b.projectId);
    const prev = P.previous(b.terminals, b.phase, b.refChecked);
    const started = b.phase !== P.PHASE_ADJUST || b.terminals.some((t) => t.done);
    const card = stepCard(step);
    if (key !== shownKey && shownKey) card.classList.add('slide');
    content.replaceChildren(...[
      h('button.projrow', { onclick: pickProject }, h('span.grow', (isMain ? 'Grenspjäll mot varandra · ' : '') + (p ? `Projekt: ${p.name}` : 'Inget projekt kopplat')), h('b', p ? 'Byt' : 'Koppla')),
      card,
      prev ? h('button.textbtn.backstep', { onclick: () => { skipRef.delete(id); W.goBack(b, prev); draw(); } }, icon('undo'), 'Backa ett steg') : null,
      b.terminals.length ? chart(step) : null,
      h('div.section', `${isMain ? 'Grenspjäll' : 'Don i grenen'} · 1 sitter närmast fläkten · ${started ? 'ordningen är låst under injusteringen' : 'dra i prickarna för att flytta'}`),
      h('div.termlist', b.terminals.map((t) => terminalRow(t, started))),
      h('button.btn.outline', { onclick: () => terminalSheet(null) }, icon('plus'), isMain ? 'Lägg till grenspjäll' : 'Lägg till don'),
    ].filter(Boolean));
    shownKey = key; content.scrollTop = keep;
    if (focusNext && live && ['Measure', 'Verify'].includes(step.type)) live.focus();
    focusNext = false;
  }
  /** Gör en ändring efter ett knapptryck och ritar om. */
  const act = (fn, focus = false) => () => { fn(); focusNext = focus; draw(); };
  const step1 = (fn, focus) => act(() => { skipRef.delete(id); fn(); }, focus);

  // ----- Stegkortet -----
  const why = (text) => fold('Varför?', text);
  const big = (label, onclick, ic = 'check') => h('button.btn.wide', { onclick }, ic ? icon(ic) : null, label);
  const details = (t) => { const x = [titleOf(t), t.setting != null ? 'inställning ' + formatSetting(tableOf(t), t.setting) : null, t.k ? 'K = ' + f(t.k, 2) : null].filter(Boolean); return x.length ? h('p.small', x.join(' · ')) : null; };
  const txt = (...t) => h('p', t);

  function stepCard(step) {
    const no = { AddTerminals: 1, Measure: 2, LastIsIndex: 3, AdjustLast: 3, RemeasureRef: 4, AdjustNext: 4, LeaveAsIs: 4, Damper: 5, Verify: 6, Done: 7 }[step.type];
    const valid = b.terminals.filter((t) => t.design > 0);
    const adjustBadge = `Injustering ${valid.slice(0, -1).filter((t) => t.done).length + 1} av ${Math.max(1, valid.length - 1)}`;
    const head = (title, badge) => [h('div.stepbar', { role: 'img', 'aria-label': `Steg ${Math.min(no, 6)} av 6` }, [1, 2, 3, 4, 5, 6].map((i) => h('i', { class: i < no ? 'past' : i === no ? 'now' : '' }))),
      h('div.steptitle', h('h2', title), h('span.badge', badge))];
    const card = (...x) => h('div.card.stepcard', { class: step.type === 'Done' ? (step.outside.length ? 'bad' : 'good') : '', 'data-step': step.type }, x);

    switch (step.type) {
      case 'AddTerminals': return card(head(`Lägg in ${isMain ? 'grenspjällen' : 'donen'}`, 'Steg 1'),
        txt(`Minst två ${word}. Börja närmast fläkten, sluta längst bort.`),
        why(`Ordningen visar vilket ${word} som sitter längst bort. Det blir referens, och sedan arbetar du dig in mot fläkten. Koppla gärna donen till en produkt, så kan du mäta med tryck och få målet i Pa.`));
      case 'Measure': { const t = step.terminal; return card(head(`Mät ${name(t)}`, `Mätning ${step.number} av ${step.total}`), details(t),
        step.number === 1 ? h('p', h('b', `Öppna alla ${word} helt innan du börjar mäta.`)) : null,
        txt(`Mät utan att ändra något. Projekterat ${flow(t.design)}.`),
        measureForm(t, step.number < step.total ? `Spara, nästa ${word}` : 'Spara', { second: t.linkedBranchId ? ['Summan av grenen', () => { if (W.useBranchSum(b, t)) draw(); else toast('Grenen har inga uppmätta don ännu'); }] : null },
          (v) => step1(() => W.measure(b, t, v), true)()),
        why(`Kvoten (uppmätt delat med projekterat) visar hur varje ${word} ligger till. Det med lägst kvot är indexdon. Det är svårast att få luft till och ska stå fullt öppet.`)); }
      case 'RemeasureRef': { const t = step.reference;
        const before = [t.pressure != null ? f(t.pressure, 1) + ' Pa' : null, flow(t.measured), pct(P.ratio(t))].filter(Boolean).join(' · ');
        return card(head('Mät referensen igen', 'Mät om referens'), txt(`Mät bara ${name(t)}. Rör ingenting.`),
          measureForm(t, 'Spara', { before, second: ['Samma som förut', step1(() => W.confirmRef(b, t, null))] }, (v) => step1(() => W.confirmRef(b, t, v))()),
          h('p.small', `Sedan: ställ in ${name(step.next)}.`),
          why(`Referensens kvot ändras lite när andra ${word} stryps. Därför mäts den om, så att nästa ${word} ställs mot det nya värdet.`)); }
      case 'LeaveAsIs': return card(head(`${upper(name(step.terminal))} är indexdon`, adjustBadge),
        txt(`Lägst kvot, ${pct(P.ratio(step.terminal))}. Låt det stå fullt öppet.`),
        why(`Ett ${word} som redan har lika lite eller mindre luft än referensen ska inte strypas mer. Det får luft när ${damper} ställs in till sist.`),
        big('Nästa', step1(() => W.markDone(b, step.terminal))));
      case 'LastIsIndex': return card(head(isMain ? 'Sista grenspjället är indexdon' : 'Sista donet är indexdon', 'Referens'),
        txt(`${upper(name(step.last))} har lägst kvot, ${pct(P.ratio(step.last))}. Låt det stå fullt öppet. Det blir referens.`), openCheck(step.last),
        why(`När ${isMain ? 'det sista grenspjället' : 'det sista donet'} redan har lägst kvot behöver det inte strypas. Alla andra ställs in mot det.`),
        big('Fortsätt', step1(() => W.markDone(b, step.last)), null));
      case 'AdjustLast': { const t = step.last;
        return card(head(step.again ? 'Stryp referensen igen' : `Stryp ${name(t)}`, 'Referens'), details(t),
          txt(step.again ? `Stryp ${name(t)} från ${pct(P.ratio(t))} till ${pct(step.targetRatio)}, som indexdonet ${name(step.index)}.`
            : `Stryp till ${pct(step.targetRatio)}, samma som indexdonet ${name(step.index)}. Det blir referens.`),
          step.again ? null : openCheck(step.index),
          active(t, step.target, `${pct(step.targetRatio)} som indexdonet`, P.SET_TOLERANCE, { hold: !step.again }),
          big('Klart, nästa', () => (step.again
            ? guarded(t, step.target, 'Referensen', () => skipRef.add(id), () => { skipRef.delete(id); W.markDone(b, t, true); })
            : guarded(t, step.target, 'Referensen', () => { skipRef.delete(id); W.markDone(b, t); }))),
          why(`${isMain ? 'Det sista grenspjället' : 'Det sista donet'} får samma kvot som det sämsta, indexdonet. Referensen får aldrig ha mer luft än indexdonet. Sedan ställs resten in mot referensen.`)); }
      case 'AdjustNext': { const t = step.terminal;
        return card(head(`Ställ in ${name(t)} till ${pct(step.targetRatio)}`, adjustBadge), details(t),
          txt(`Samma kvot som referensen ${name(step.reference)}. Rör inte de andra.`),
          active(t, step.target, `${pct(step.targetRatio)} som referensen`, P.SET_TOLERANCE, { hold: true }),
          big('Klart, nästa', () => guarded(t, step.target, upper(wordThe), () => { skipRef.delete(id); W.markDone(b, t); })),
          why(`Alla ${word} ska få samma kvot som referensen. Då fördelas luften rätt, och till sist ställer ${damper} in alltihop på 100 %. Referensens kvot ändras när du stryper andra ${word}, därför mäts den om i steget före.`)); }
      case 'Damper': { const t = step.reference;
        return card(head(`Ställ in ${damper}`, isMain ? 'Fläkt' : 'Grenspjäll'),
          step.outliers.length ? h('div.warnbox.col', h('span', `De här avviker mer än 5 % från referensens ${pct(step.ratio)}:`),
            step.outliers.map((o) => h('div.warnrow', h('b.grow', `${name(o)}: ${pct(P.ratio(o))}`), h('button.textbtn', { onclick: step1(() => W.redo(b, o)) }, 'Rätta')))) : null,
          txt(`${isMain ? 'Ändra fläkten' : 'Ställ grenspjället'} tills referensen ${name(t)} ger 100 % av projekterat.`),
          active(t, step.target, '100 % av projekterat', P.SET_TOLERANCE, { suggestion: false }),
          big('Klart, kontrollmät alla', () => guarded(t, step.target, 'Referensen', () => { skipRef.delete(id); W.startVerify(b); })),
          why(`Eftersom alla har samma kvot ändras de lika mycket när ${damper} ändras. Det räcker därför att titta på referensen.`)); }
      case 'Verify': { const t = step.terminal;
        return card(head(`Kontrollmät ${name(t)}`, `Kontroll ${step.checked + 1} av ${step.total}`), details(t),
          txt('Mät en gång till. Krav ±10 % av projekterat.'),
          active(t, t.design, 'projekterat flöde, krav ±10 %', P.REQUIREMENT, { verify: true }),
          big('Nästa', () => {
            const next = step1(() => W.markDone(b, t, null), true);
            if (live.commit() || t.verified) next();
            else confirmBox(`${upper(name(t))} har inget nytt mätvärde från kontrollen. Gå vidare med det gamla värdet?`, 'Gå vidare ändå', next, { title: 'Inte kontrollmätt', danger: false });
          }),
          why('Kontrollmätningen visar att alla ligger inom kravet efter injusteringen. Den sparas i mätloggen och kommer med i grenrapporten.')); }
      default: return card(
        step.outside.length ? [head(`${step.outside.length} ${word} utanför kravet`, 'Kontroll'),
          txt(`Dessa ligger utanför ±10 %: ${step.outside.map((t) => `${name(t)} ${P.ratio(t) == null ? '' : pct(P.ratio(t))}`.trim()).join(', ')}. Justera dem och mät igen, eller börja om injusteringen.`)]
          : [head(isMain ? 'Klart, alla grenar är rätt' : 'Grenen är klar', 'Klart'), txt(`Alla ${step.terminals.length} ${word} ligger inom ±10 %.`)],
        big('Dela grenrapport', report, 'share'),
        h('div.row2', h('button.btn.tonal', { onclick: step1(() => W.startVerify(b)) }, 'Kontrollmät igen'), h('button.btn.tonal', { onclick: askRestart }, 'Börja om')));
    }
  }

  /** Varning när man trycker Klart fast donet inte ligger inom ±5 %. Det går att gå vidare ändå. */
  function guarded(t, target, what, proceed, onOk = proceed) {
    live.commit();
    const dev = t.measured != null && !t.stale && target > 0 ? t.measured / target - 1 : null;
    if (dev != null && Math.abs(dev) <= P.SET_TOLERANCE + 1e-9) { onOk(); draw(); return; }
    draw();
    const how = dev != null ? `${what} ligger ${f(Math.abs(dev) * 100, 0)} % ${dev > 0 ? 'över' : 'under'} målet.` : t.stale ? 'Det finns inget nytt mätvärde efter omställningen.' : 'Det finns inget uppmätt värde.';
    confirmBox(`${how} Ställ in och mät igen, eller gå vidare om det inte går att komma närmare.`, 'Gå vidare ändå', () => { proceed(); draw(); }, { title: 'Inte inom ±5 %', danger: false });
  }

  /** Indexdonet ska stå helt öppet. Varna om det är kopplat till en produkt och står på ett strypt läge. */
  function openCheck(t) {
    const tab = tableOf(t); if (!tab || t.setting == null) return null;
    const open = Advice.openRow(tab.rows), k = Advice.kAt(tab.rows, t.setting);
    if (!open || k == null || k >= open.k - 1e-9) return null;
    return h('div.warnbox.col', h('span', `Indexdonet, ${name(t)}, står på ${formatSetting(tab, t.setting)}. Det ska stå helt öppet (${tab.label(open)}). Annars blir alla andra ${word} strypta i onödan.`),
      h('button.textbtn', { onclick: step1(() => W.openFully(b, t, open.position, open.k)) }, 'Jag har öppnat det helt, mät om alla'));
  }

  const lowPressure = (p) => h('div.warnbox', icon('warn'), h('span', `Lågt mättryck (${f(p, 1)} Pa). Under ${Advice.MIN_PRESSURE} Pa blir mätningen osäker.`));
  /** Fälten Tryck och Flöde. Skriver man i det ena räknas eller töms det andra. onInput({ pressure, flow }) eller null. */
  function inputs(t, { pressure = '', flowText = '', labels = ['Tryck från mätaren', 'Uppmätt flöde'] }, onInput) {
    const hasK = t.k > 0;
    const p = hasK ? numberField(`${labels[0]} (K ${f(t.k, 2)})`, 'Pa', pressure, { big: true }) : null;
    const q = numberField(labels[1], unit.label, flowText, { big: true });
    let value = null;
    const set = (v) => { value = v; onInput(v); };
    p && p.input.addEventListener('input', () => { const x = positive(p.v); q.v = x == null ? '' : f(fromLs(unit, AirMath.flow(t.k, x)), 1); set(x == null ? null : { pressure: x, flow: AirMath.flow(t.k, x) }); });
    q.input.addEventListener('input', () => { if (p) p.v = ''; const x = positive(q.v); set(x == null ? null : { pressure: null, flow: toLs(unit, x) }); });
    for (const x of [p, q]) if (x) x.input.addEventListener('focus', () => x.input.select());
    return { el: h('div.minputs', p && p.el, q.el), get value() { return value; }, focus: () => (p || q).input.focus({ preventScroll: true }) };
  }

  /** Ett mätsteg: fält och en knapp som sparar. Inget sparas medan man skriver. */
  function measureForm(t, label, { before, second }, onSubmit) {
    const res = h('div.mres', { 'aria-live': 'polite' }), warn = h('div');
    const save = h('button.btn', { type: 'submit', disabled: true }, label);
    const inp = inputs(t, {}, (v) => {
      save.disabled = !v;
      res.textContent = v && t.design > 0 ? `= ${flow(v.flow)} · kvot ${pct(v.flow / t.design)}` : '';
      warn.replaceChildren(v && v.pressure != null && v.pressure < Advice.MIN_PRESSURE ? lowPressure(v.pressure) : '');
    });
    live = { focus: inp.focus };
    return h('form.mform', { onsubmit: (e) => { e.preventDefault(); if (inp.value) onSubmit(inp.value); } },
      before ? h('div.before', h('span', 'Förra mätningen'), h('b', before)) : null, inp.el, res, warn,
      h('div.row2', second ? h('button.btn.tonal', { type: 'button', onclick: second[1] }, second[0]) : null, save));
  }

  /** Mätpanelen för donet man ställer in: mål i Pa, visare, fält, varning och förslag. Visaren följer det man skriver, men inget sparas förrän man trycker. */
  function active(t, target, note, tolerance, { suggestion = true, verify = false, hold = false } = {}) {
    const known = t.measured != null && !t.stale && (!verify || t.verified) ? t.measured : null;
    const pa = Advice.targetPressure(target, t.k), tab = tableOf(t);
    const g = gauge(tolerance), verdict = h('div.verdict', { 'aria-live': 'polite' }), meas = h('div.small'), warn = h('div'), sug = h('div');
    const saveBtn = h('button.btn.tonal', { type: 'submit', disabled: true }, 'Spara mätningen');
    const inp = inputs(t, { pressure: known != null && t.pressure != null ? f(t.pressure, 1) : '', flowText: known != null ? f(fromLs(unit, known), 1) : '', labels: ['Tryck', 'Uppmätt flöde'] }, (v) => { saveBtn.disabled = !v; update(v ? v.flow : null, v ? v.pressure : null); });
    const commit = () => { if (!inp.value) return false; if (hold) b.hold = t.id; W.measure(b, t, inp.value); return true; };

    function update(measured, pressure) {
      const dev = measured != null && target > 0 ? measured / target - 1 : null;
      const ok = dev != null && Math.abs(dev) <= tolerance + 1e-9;
      g.set(dev);
      const state = dev == null ? '' : ok ? 'ok' : dev < 0 ? 'low' : 'high';
      verdict.className = 'verdict ' + state;
      verdict.replaceChildren(...(dev == null ? [t.stale ? 'Mät igen efter omställningen' : `Mät ${wordThe}`] : [icon(ok ? 'check' : dev < 0 ? 'up' : 'down'), ok ? `Rätt, inom ±${f(tolerance * 100, 0)} %` : dev < 0 ? 'För lite luft, öppna' : 'För mycket luft, stryp']));
      meas.textContent = dev == null ? '' : `Uppmätt ${flow(measured)} · ${signedPct(dev)} mot målet`;
      warn.replaceChildren(pressure != null && pressure < Advice.MIN_PRESSURE ? lowPressure(pressure) : '');
      sug.replaceChildren(suggestion && dev != null && !ok ? suggest(measured) || '' : '');
    }
    function suggest(measured) {
      const need = t.k ? Advice.neededK(t.k, measured, target) : null; if (!need) return null;
      const s = tab && Advice.suggest(tab.rows, need);
      const foot = h('p.small', 'Förslaget räknar med att trycket i kanalen före donet är ungefär detsamma.');
      if (!s) return h('div.suggest', icon('bulb'), h('div.grow', h('p', `Donet behöver ungefär K ${f(need, 2)}. Koppla donet till en produkt för att få ett förslag på inställning.`), foot));
      const same = t.setting != null && Math.abs(t.setting - s.row.position) < 1e-6, to = tab.label(s.row);
      const text = same && s.atLimit ? 'Donet står redan i ändläget. Det räcker inte hela vägen, kontrollera grenspjället eller kanalen.'
        : same ? `Inställningen ${to} ligger redan närmast. Finjustera lite och mät igen.`
          : (t.setting != null ? `Prova att ställa om från ${formatSetting(tab, t.setting)} till ${to} (K ${f(s.row.k, 2)}). Mät sedan igen.` : `Prova inställning ${to} (K ${f(s.row.k, 2)}). Mät sedan igen.`) + (s.atLimit ? ' Donet räcker troligen inte hela vägen.' : '');
      return h('div.suggest', icon('bulb'), h('div.grow', h('p', text),
        same ? null : h('button.btn.tonal', { type: 'button', onclick: act(() => { commit(); if (hold) b.hold = t.id; W.changeSetting(b, t, s.row.position, s.row.k); }) }, `Jag har ställt om till ${to}`), foot));
    }
    update(known, known != null ? t.pressure : null);
    live = { commit, focus: inp.focus };
    return h('div.active-measure',
      h('div.gaugebox', h('div.small', pa != null ? 'Ställ in tills mätaren visar' : 'Mål'),
        h('div.target', pa != null ? `${f(pa, pa < 10 ? 1 : 0)} Pa` : flow(target)),
        h('div.small', (pa != null ? `= ${flow(target)} · ` : '') + note),
        pa != null && pa < Advice.MIN_PRESSURE ? h('div.small.high', `Målet ligger under ${Advice.MIN_PRESSURE} Pa, så mätningen blir osäker.`) : null,
        g.el, verdict, meas),
      h('form.mform', { onsubmit: (e) => { e.preventDefault(); if (commit()) draw(); } }, inp.el, warn, saveBtn), sug);
  }

  // ----- Översikt -----
  function chart(step) {
    const ratios = b.terminals.map(P.ratio); const known = ratios.filter((r) => r != null);
    if (!known.length) return null;
    const scale = Math.max(1.25, Math.max(...known) * 1.1);
    const index = P.indexTerminal(b.terminals), last = b.terminals[b.terminals.length - 1];
    const now = step.type === 'AdjustLast' ? step.last : step.type === 'RemeasureRef' || step.type === 'Damper' ? step.reference : step.terminal;
    const aim = step.type === 'Damper' ? 1 : step.targetRatio;
    const verifying = b.phase !== P.PHASE_ADJUST;
    const color = (t) => (verifying ? (t.done ? (P.withinRequirement(t) ? 'done' : 'err') : '') : t.done ? 'done' : t === last ? 'ref' : t === index ? 'index' : '');
    const legend = (c, l) => h('span.legend', h('i', { class: c }), l);
    return h('div.card.chart', h('div.charthead', h('b.grow', `Kvot per ${word}`), legend('index', 'Index'), legend('ref', 'Referens'), legend('done', 'Klar')),
      b.terminals.map((t, i) => h('div.bar', { class: t === now ? 'now' : '' }, h('span.barno', i + 1),
        h('div.track', h('i.fill', { class: color(t), style: { width: Math.min(100, (ratios[i] || 0) / scale * 100) + '%' } }), h('i.hundred', { style: { left: 100 / scale + '%' } }),
          t === now && aim != null ? h('i.aim', { style: { left: Math.min(100, aim / scale * 100) + '%' } }) : null),
        h('span.barval', ratios[i] == null ? '–' : pct(ratios[i])))),
      h('p.hint', verifying ? 'Streckad linje = 100 %. Grönt = inom ±10 %, rött = utanför kravet.' : 'Streckad linje = 100 %. Målet är att alla staplar blir lika långa.'));
  }

  function terminalRow(t, started) {
    const i = posOf(t), r = P.ratio(t), isLast = i === b.terminals.length, isIndex = !isLast && t === P.indexTerminal(b.terminals);
    const title = [titleOf(t), t.setting != null ? formatSetting(tableOf(t), t.setting) : null].filter(Boolean).join(' · ');
    const el = h('div.card.trm', { 'data-id': t.id },
      started ? null : h('button.handle', { 'aria-label': 'Dra för att flytta' }, icon('drag')),
      h('button.trm-main', { onclick: () => terminalSheet(t) }, h('span.numdot', { class: t.done ? 'done' : 'plain' }, t.done ? icon('check') : i),
        h('div.grow', h('div.card-title', t.name || `${isMain ? 'Grenspjäll' : 'Don'} ${i}`, isLast ? h('span.mark.ref', 'Referens') : null, isIndex ? h('span.mark.index', 'Index') : null),
          title ? h('div.card-sub.one', title) : null,
          h('div.card-sub', [`proj. ${flow(t.design)}`, t.k ? `K ${f(t.k, 2)}` : null, t.pressure != null ? `${f(t.pressure, 1)} Pa` : null].filter(Boolean).join(' · ')),
          t.note ? h('div.card-sub.notetext', t.note) : null),
        h('div.trm-val', h('b', t.measured != null ? f(fromLs(unit, t.measured), 1) : '–'), h('span', r == null ? unit.label : pct(r)))));
    const handle = el.querySelector('.handle');
    if (handle) dragRow(handle, el, t);
    return el;
  }
  function dragRow(handle, el, t) {
    handle.addEventListener('pointerdown', (e) => {
      e.preventDefault(); handle.setPointerCapture(e.pointerId);
      const list = el.parentElement, rows = [...list.children], from = rows.indexOf(el), y0 = e.clientY, scroll0 = content.scrollTop;
      const step = el.offsetHeight + 8; let to = from;
      el.classList.add('dragging');
      const move = (ev) => {
        const box = content.getBoundingClientRect();
        if (ev.clientY > box.bottom - 50) content.scrollTop += 8; else if (ev.clientY < box.top + 50) content.scrollTop -= 8;
        const dy = ev.clientY - y0 + content.scrollTop - scroll0;
        el.style.transform = `translateY(${dy}px)`;
        // Raden byter plats när dess kant passerar mitten på grannen.
        const edge = el.offsetTop + dy + (dy > 0 ? el.offsetHeight : 0);
        to = rows.filter((r) => r !== el && r.offsetTop + r.offsetHeight / 2 < edge).length;
        rows.forEach((r, i) => { if (r !== el) r.style.transform = i > from && i <= to ? `translateY(${-step}px)` : i < from && i >= to ? `translateY(${step}px)` : ''; });
      };
      const end = (ev) => {
        handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', end); handle.removeEventListener('pointercancel', end);
        if (ev.type === 'pointerup') W.moveTerminal(b, t, to);
        draw();
      };
      handle.addEventListener('pointermove', move); handle.addEventListener('pointerup', end); handle.addEventListener('pointercancel', end);
    });
  }

  // ----- Lägg till eller ändra don -----
  function terminalSheet(t) {
    let link = t && t.productId ? { productId: t.productId, variant: t.variant } : null, count = 1;
    const table = () => (link ? productTable(link.productId, link.variant) : null);
    const start = { design: t && t.design ? f(fromLs(unit, t.design), 1) : '', k: t && t.k ? f(t.k, 3) : '', measured: t && t.measured != null ? f(fromLs(unit, t.measured), 1) : '', setting: t && t.setting != null ? formatSetting(table(), t.setting) : '' };
    const prodTitle = h('div.card-title'), prodSub = h('div.card-sub'), unlink = iconButton('close', 'Ta bort koppling', () => { link = null; setting.v = ''; drawProduct(); });
    const prod = h('div.card.prodpick', h('button.grow', { type: 'button', onclick: pick }, prodTitle, prodSub), unlink);
    const settingBox = h('div'), k = numberField('K-faktor (valfritt)', '', start.k);
    let setting = numberField('Inställning', '', start.setting);
    const design = numberField('Projekterat flöde', unit.label, start.design), measured = numberField('Uppmätt flöde (valfritt)', unit.label, start.measured);
    const nm = textField(isMain ? 'Namn' : 'Namn, t.ex. Kontor 2.14', t ? t.name : ''), note = textField('Kommentar (valfritt)', t ? t.note : '');
    const countNo = h('b.countno', '1'), preview = h('p.hint');
    const save = h('button.btn.wide', { type: 'submit' });
    const quick = ['Når ej', 'Spjäll trögt', 'Saknar mätuttag', 'Trasigt don', 'Behöver stege'].map((q) => h('button.chip', { type: 'button', onclick: () => {
      const parts = noteParts(); const i = parts.findIndex((x) => x.toLowerCase() === q.toLowerCase());
      if (i < 0) parts.push(q); else parts.splice(i, 1);
      note.v = parts.join(', '); drawNotes();
    } }, q));
    const noteParts = () => note.v.split(',').map((x) => x.trim()).filter(Boolean);
    function drawNotes() { const on = noteParts().map((x) => x.toLowerCase()); quick.forEach((c) => c.classList.toggle('on', on.includes(c.textContent.toLowerCase()))); }
    note.input.addEventListener('input', drawNotes); drawNotes();

    function drawProduct() {
      const tab = table();
      prodTitle.textContent = tab ? tab.title : link ? (t && t.productTitle) || 'Produkten finns inte längre' : 'Ingen produkt vald';
      prodSub.textContent = link ? 'Tryck för att byta' : 'Välj från registret så räknas K fram';
      unlink.hidden = !link;
      const old = setting.v;
      setting = numberField('Inställning', '', old, { sign: !!(tab && tab.signed) });
      setting.input.addEventListener('input', () => { const p = parseNumber(setting.v.replace(/[±+]/g, '')), kk = p != null && table() ? Advice.kAt(table().rows, p) : null; if (kk != null) k.v = f(kk, 3); });
      settingBox.hidden = !tab; settingBox.replaceChildren(tab ? setting.el : '');
      k.el.querySelector('label').textContent = tab ? 'K-faktor' : 'K-faktor (valfritt)';
    }
    function pick() { openPicker(({ table: tab, row, label }) => { link = { productId: tab.productId, variant: tab.variant }; setting.v = label; k.v = f(row.k, 3); drawProduct(); setting.v = label; }); }
    function drawCount() {
      countNo.textContent = count; measured.el.hidden = count > 1;
      const base = nm.v.trim();
      preview.hidden = count < 2;
      preview.textContent = `Blir: ${[1, 2, 3].filter((i) => i <= count).map((i) => W.numbered(base, i)).join(', ')}${count > 3 ? ' … ' + W.numbered(base, count) : ''}`;
      save.textContent = t ? 'Spara' : count > 1 ? `Lägg till ${count} don` : 'Lägg till';
      save.disabled = !(parseNumber(design.v) > 0);
    }
    design.input.addEventListener('input', drawCount); nm.input.addEventListener('input', drawCount);
    drawProduct(); drawCount();

    const all = () => JSON.stringify([design.v, k.v, measured.v, setting.v, nm.v, note.v, count, link]);
    const before = all();
    /** Värdet i l/s. Är texten orörd behålls det exakta sparade värdet i stället för det avrundade. */
    const same = (field, key, stored, conv) => (t && field.v === start[key] ? stored : conv(field.v));
    function submit(e) {
      e.preventDefault(); if (save.disabled) return;
      const tab = table();
      const fields = {
        design: same(design, 'design', t && t.design, (x) => toLs(unit, parseNumber(x))),
        k: same(k, 'k', t && t.k, (x) => { const v = parseNumber(x); return v > 0 ? v : null; }),
        measured: same(measured, 'measured', t && t.measured, (x) => { const v = positive(x); return v == null ? null : toLs(unit, v); }),
        productId: link ? link.productId : null, variant: link ? link.variant : null, productTitle: tab ? tab.title : link && t ? t.productTitle : '',
        setting: tab ? same(setting, 'setting', t && t.setting, (x) => parseNumber(x.replace(/[±+]/g, ''))) : link && t ? t.setting : null, note: note.v.trim(),
      };
      if (t) W.updateTerminal(b, t, { ...fields, name: nm.v.trim() }); else W.addTerminals(b, nm.v.trim(), count, fields);
      s.close(); draw();
    }
    const logBox = h('div.log');
    function drawLog() {
      logBox.replaceChildren(h('div.section', 'Mätlogg'), ...(t.readings.length ? t.readings.map((r) => h('div.logrow', h('div.grow',
        h('b', [flow(r.flow), r.pressure != null ? `${f(r.pressure, 1)} Pa` : null, r.setting != null ? `inst. ${formatSetting(table(), r.setting)}` : null].filter(Boolean).join(' · ')),
        h('div.card-sub', new Date(r.time).toLocaleString('sv-SE', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) + (r.phase === 1 ? ' · kontroll' : ''))),
        iconButton('trash', 'Ta bort mätningen', () => { W.deleteReading(b, t, r); if (measured.v === start.measured) { start.measured = t.measured != null ? f(fromLs(unit, t.measured), 1) : ''; measured.v = start.measured; } drawLog(); draw(); }))) : [h('p.hint', 'Inga mätningar ännu.')]));
    }
    if (t) drawLog();
    const started = b.phase !== P.PHASE_ADJUST || b.terminals.some((x) => x.done);
    const stepper = (d, l) => iconButton(d > 0 ? 'plus' : 'minus', l, () => { count = Math.min(50, Math.max(1, count + d)); drawCount(); });
    const title = () => (!t ? (isMain ? 'Nytt grenspjäll' : 'Lägg till don') : `${isMain ? 'Grenspjäll' : 'Don'} ${posOf(t)}`);
    const move = (d) => () => { W.moveTerminal(b, t, posOf(t) - 1 + d); s.panel.querySelector('.sheet-title').textContent = title(); draw(); };
    const s = sheet(h('form.quick', { onsubmit: submit },
      isMain ? null : [h('div.flabel', 'Produkt'), prod, h('div.row2', settingBox, k.el)],
      isMain && t && t.linkedBranchId ? [h('p.hint', 'Projekterat flöde är summan av grenens don och uppdateras automatiskt. Mät flödet över grenspjället, eller använd summan av de uppmätta donen.'),
        h('button.btn.outline', { type: 'button', onclick: () => { if (W.useBranchSum(b, t)) { s.close(); draw(); } else toast('Grenen har inga uppmätta don ännu'); } }, 'Använd summan av grenens don')] : null,
      h('div.designrow', h('div.grow', design.el), t || isMain ? null : h('div.counter', h('span.flabel', 'Antal'), h('div', stepper(-1, 'Färre don'), countNo, stepper(1, 'Fler don')))),
      nm.el, preview, measured.el,
      isMain ? null : [note.el, h('div.chipwrap', quick)],
      save,
      t ? [started ? null : h('div.moverow', h('span.grow', 'Flytta'), iconButton('up', 'Närmare fläkten', move(-1)), iconButton('down', 'Längre från fläkten', move(1))),
        h('div.row2', t.done ? h('button.btn.tonal', { type: 'button', onclick: () => { s.close(); step1(() => W.undoDone(b, t))(); } }, 'Markera ej klar') : null,
          h('button.btn.tonal.dangertext', { type: 'button', onclick: () => confirmBox('Donet och dess mätlogg tas bort.', 'Ta bort', () => { s.close(); const undo = W.deleteTerminal(b, t); draw(); toast(`${t.name || 'Donet'} togs bort`, 'Ångra', () => { undo(); draw(); }); }, { title: `Ta bort ${t.name || 'donet'}?` }) }, icon('trash'), 'Ta bort')),
        logBox] : null,
    ), { title: title(), dirty: () => all() !== before });
  }

  // ----- Meny -----
  function pickProject() {
    const option = (label, pid) => h('button.pickrow', { 'aria-pressed': String((b.projectId || null) === pid), onclick: () => { s.close(); W.setProject(b, pid); draw(); } }, h('span.radio', { class: (b.projectId || null) === pid ? 'on' : '' }), h('div.grow', label));
    const s = sheet(h('div', option('Inget projekt', null), W.projects().map((p) => option(p.name, p.id)),
      h('button.pickrow', { onclick: () => { s.close(); promptBox('Nytt projekt', '', 'Skapa', (n) => { W.setProject(b, W.addProject(n).id); draw(); }, 'Projektnamn'); } }, icon('plus'), h('div.grow', 'Nytt projekt'))), { title: 'Koppla till projekt' });
  }
  function report() {
    const p = b.projectId && W.project(b.projectId);
    shareFile(`Grenrapport ${safeName(b.name, 'gren')}.csv`, branchCsv(b, p && p.name, unit, titleOf, timeStamp()), 'text/csv', 'Grenrapport ' + b.name);
  }
  function askRestart() {
    confirmBox('Alla uppmätta flöden nollställs och du börjar om från steg 1. Mätloggen för varje don finns kvar.', 'Börja om', step1(() => W.restart(b)), { title: 'Börja om injusteringen?' });
  }
  const bar = topBar(b.name, { back: () => back('#/injustering'), actions: [iconButton('more', 'Mer', () => menu([
    { label: 'Dela grenrapport (Excel)', icon: 'share', onclick: report },
    { label: 'Koppla till projekt', icon: 'folder', onclick: pickProject },
    { label: 'Börja om injusteringen', icon: 'fan', onclick: askRestart },
    { label: 'Kopiera gren', icon: 'plus', onclick: () => { replace('#/gren/' + W.copyBranch(b).id); toast('Grenen är kopierad'); } },
    { label: 'Byt namn', icon: 'list', onclick: () => promptBox('Byt namn', b.name, 'Spara', (n) => { W.renameBranch(b, n); bar.querySelector('h1').textContent = n; }, 'Namn') },
    { label: 'Ta bort gren', icon: 'trash', danger: true, onclick: () => confirmBox('Grenen och alla don i den tas bort.', 'Ta bort', () => { const undo = W.deleteBranch(b); leave(id, '#/injustering'); toast(`${b.name} togs bort`, 'Ångra', () => { undo(); go('#/gren/' + id); }); }, { title: `Ta bort ${b.name}?` }) },
  ]))] });
  draw();
  return { el: h('div.screen', bar, content), wake: true };
}

/** Visare −30 % till +30 % med grönt band för toleransen. */
function gauge(tolerance) {
  const range = 0.3, cx = 115, cy = 112, r = 96;
  const pt = (d) => { const a = Math.PI * (1 + (d + range) / (2 * range)); return `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`; };
  const el = h('div.gauge');
  el.innerHTML = `<svg viewBox="0 0 230 122" aria-hidden="true"><path class="g-track" d="M${pt(-range)}A${r} ${r} 0 0 1 ${pt(range)}"/><path class="g-ok" d="M${pt(-tolerance)}A${r} ${r} 0 0 1 ${pt(tolerance)}"/>
    <g class="g-needle"><line x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy - r + 4}"/></g><circle cx="${cx}" cy="${cy}" r="7"/></svg>`;
  const needle = el.querySelector('.g-needle');
  return { el, set(d) { needle.style.opacity = d == null ? 0 : 1; needle.style.transform = `rotate(${Math.max(-range, Math.min(range, d || 0)) / range * 90}deg)`; } };
}

/** "Fortsätt där du var": texten för grenen man hade på gång, eller null. */
export function resumeInfo() {
  const b = S.prefs.lastBranch && W.branch(S.prefs.lastBranch);
  if (!b || b.phase === P.PHASE_DONE) return null;
  const ts = b.terminals.filter((t) => t.design > 0); if (!ts.length) return null;
  const n = (fn) => ts.filter(fn).length;
  const status = b.phase === P.PHASE_VERIFY ? `Kontrollmätning, ${n((t) => t.done)} av ${ts.length} klara`
    : ts.some((t) => t.measured == null) ? `Mätning, ${n((t) => t.measured != null)} av ${ts.length} mätta` : `Injustering, ${n((t) => t.done)} av ${ts.length} klara`;
  return { id: b.id, text: `${b.name} · ${status}` };
}
