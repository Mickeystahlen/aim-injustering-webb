// Mätprotokoll: projekt med rum, till- och frånluft, och de grenar som hör till projektet.
import { h, icon, iconButton, topBar, menu, sheet, confirmBox, promptBox, toast, emptyState, numberField, textField } from './ui.js';
import { AirMath, Units, fromLs, toLs, parseNumber, formatNumber as f, speedForFlow } from './math.js';
import { prefs, uid } from './store.js';
import * as W from './work.js';
import * as P from './proportional.js';
import { protocolCsv } from './csv.js';
import { shareFile, safeName, timeStamp } from './share.js';
import { mountDuct, surfaceColors } from './duct.js';
import { openPicker } from './picker.js';
import { go, replace, back, leave } from './nav.js';

const SIDES = [['supply', 'Tilluft', 'Till', 'into'], ['exhaust', 'Frånluft', 'Från', 'out']];
const unitNow = () => Units[prefs.unit] || Units.LS;
const flowText = (v, unit) => (v == null ? '–' : f(fromLs(unit, v), 1));
const total = (rooms, side, key) => { const v = rooms.map((r) => r[side][key]).filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) : null; };

// ---------- Alla projekt ----------
export function projectsScreen() {
  const list = W.projects();
  const create = () => promptBox('Nytt projekt', '', 'Skapa', (n) => go('#/projekt/' + W.addProject(n).id), 'Projektnamn');
  return {
    el: h('div.screen',
      topBar('Mätprotokoll', { actions: [iconButton('gear', 'Inställningar', () => go('#/installningar'))] }),
      h('div.content.list',
        list.length ? null : emptyState('Inga projekt ännu', 'Skapa ett projekt för varje jobb och för in rum och mätvärden direkt på plats.', 'Skapa första projektet', create),
        list.map((p) => h('button.card.mrow', { onclick: () => go('#/projekt/' + p.id) }, h('div.avatar', icon('folder')),
          h('div.grow', h('div.card-title', p.name), h('div.card-sub', [p.address, `${p.rooms.length} rum`, new Date(p.updatedAt).toLocaleDateString('sv-SE', { day: 'numeric', month: 'short', year: 'numeric' })].filter(Boolean).join(' · '))),
          icon('right', 'chev')))),
      h('button.fab', { onclick: create }, icon('plus'), 'Nytt projekt')),
  };
}

const missing = (what, parent) => ({ el: h('div.screen', topBar('Hittades inte', { back: () => back(parent) }), h('div.content', emptyState(`${what} finns inte längre`, 'Det kan ha tagits bort.', 'Till Protokoll', () => replace('#/protokoll')))) });

// ---------- Ett projekt ----------
export function projectScreen({ id }) {
  const p = W.project(id);
  if (!p) return missing('Projektet', '#/protokoll');
  const unit = unitNow();
  const newRoom = () => go(`#/rum/${id}/nytt`);
  let duct = null;

  function summary() {
    const q = { supply: total(p.rooms, 'supply', 'flow') || 0, exhaust: total(p.rooms, 'exhaust', 'flow') || 0 };
    const host = h('div.duct-strip');
    duct = mountDuct(host, { colors: surfaceColors(), plain: true });
    duct.setSpeed(speedForFlow(Math.max(q.supply, q.exhaust) / 4));
    const col = ([key, title, , ic]) => { const d = total(p.rooms, key, 'design'); return h('div', { class: key }, h('div.stat-label', icon(ic), `${title} totalt`), h('div.stat-value.air', `${flowText(q[key], unit)} ${unit.label}`), d == null ? null : h('div.card-sub', `Projekterat ${flowText(d, unit)}`)); };
    return h('div.card.sumcard', h('div.stats', SIDES.map(col)), host, q.supply + q.exhaust > 0 ? balanceBar(q.supply, q.exhaust) : null);
  }
  function roomCard(r) {
    const side = ([key, , short, ic]) => { const s = r[key]; const sub = [s.design != null ? `proj. ${flowText(s.design, unit)}` : null, s.count != null ? `${s.count} don` : null].filter(Boolean).join(' · ');
      return h('div.side', { class: s.flow == null ? '' : key }, icon(ic), h('div', h('div.air', `${short} ${flowText(s.flow, unit)} ${unit.label}`), sub ? h('div.card-sub', sub) : null)); };
    return h('button.card.roomcard', { onclick: () => go(`#/rum/${id}/${r.id}`) }, h('div.card-title', r.name), h('div.sides', SIDES.map(side)), r.note ? h('div.card-sub.one', r.note) : null);
  }
  function branchCard(b) {
    const ts = b.terminals;
    const status = b.phase === P.PHASE_DONE ? 'Klar' : b.phase === P.PHASE_VERIFY ? 'Kontrollmäts' : `${ts.filter((t) => t.done).length} av ${ts.length} klara`;
    return h('button.card.roomcard', { onclick: () => go('#/gren/' + b.id) }, h('div.cardhead', h('div.card-title.grow', b.name || 'Gren'), h('b.accent', status)),
      ts.length ? ts.map((t, i) => [h('div.brow', h('span.grow', `${i + 1}. ${t.name || 'Don ' + (i + 1)}`), h('b', { class: P.ratio(t) == null ? 'muted' : P.withinRequirement(t) ? 'oktext' : 'danger' }, `${flowText(t.measured, unit)} / ${flowText(t.design, unit)} ${unit.label}`)), t.note ? h('div.card-sub.notetext', t.note) : null]) : h('div.card-sub', 'Inga don ännu.'),
      h('p.hint', 'Uppmätt / projekterat. Grönt = inom ±10 %. Tryck för att öppna grenen.'));
  }

  const branches = W.branchesOf(id);
  function exportCsv() { shareFile(`Protokoll ${safeName(p.name, 'projekt')}.csv`, protocolCsv(p, W.branchesOf(id), unit, timeStamp()), 'text/csv', 'Mätprotokoll ' + p.name); }
  function edit() {
    const name = textField('Projektnamn', p.name), address = textField('Adress (valfritt)', p.address);
    const s = sheet(h('form.quick', { onsubmit: (e) => { e.preventDefault(); if (!name.v.trim()) { toast('Skriv ett projektnamn'); return; } W.updateProject(p, name.v.trim(), address.v.trim()); s.close(); replace('#/projekt/' + id); } }, name.el, address.el, h('button.btn.wide', { type: 'submit' }, 'Spara')), { title: 'Projekt', dirty: () => name.v !== p.name || address.v !== p.address });
  }
  function remove() {
    confirmBox(`Projektet och alla rum i det tas bort.${branches.length ? ' Grenarna finns kvar under Injustering.' : ''}`, 'Ta bort', () => {
      const undo = W.deleteProject(p); leave(id, '#/protokoll'); toast(`${p.name} togs bort`, 'Ångra', () => { undo(); go('#/projekt/' + id); });
    }, { title: `Ta bort ${p.name}?` });
  }
  return {
    el: h('div.screen',
      topBar(p.name, { subtitle: p.address, back: () => back('#/protokoll'), actions: [iconButton('more', 'Mer', () => menu([
        { label: 'Exportera som tabell (Excel)', icon: 'share', onclick: exportCsv },
        { label: 'Ändra namn och adress', icon: 'list', onclick: edit },
        { label: 'Ta bort projekt', icon: 'trash', danger: true, onclick: remove }]))] }),
      h('div.content.list',
        p.rooms.length ? summary() : emptyState('Inga rum ännu', 'Lägg till rum och fyll i flöden, antal don, inställning och tryck.', 'Lägg till första rummet', newRoom),
        p.rooms.map(roomCard),
        branches.length ? [h('div.section', 'Injusterade grenar'), branches.map(branchCard)] : null,
        p.rooms.length || branches.length ? h('button.btn.outline', { onclick: exportCsv }, icon('share'), 'Exportera som tabell (Excel)') : null),
      h('button.fab', { onclick: newRoom }, icon('plus'), 'Nytt rum')),
    destroy: () => duct && duct.stop(),
  };
}

/** Stapel som visar hur till- och frånluft fördelar sig, med text om obalansen. */
function balanceBar(sup, exh) {
  const text = !sup || !exh ? `Balans: bara ${sup ? 'tilluft' : 'frånluft'} uppmätt`
    : Math.abs(sup - exh) / Math.max(sup, exh) < 0.005 ? 'Balans: lika mycket till- som frånluft'
      : sup > exh ? `Balans: tilluft ${f((sup / exh - 1) * 100, 0)} % större än frånluft (övertryck)` : `Balans: frånluft ${f((exh / sup - 1) * 100, 0)} % större än tilluft (undertryck)`;
  return h('div', h('div.balbar', h('i.sup', { style: { width: sup / (sup + exh) * 100 + '%' } }), h('i.exh')), h('p.small', text));
}

// ---------- Ett rum ----------
export function roomScreen({ projectId, id }) {
  const p = W.project(projectId), old = p && id !== 'nytt' ? p.rooms.find((r) => r.id === id) : null;
  if (!p) return missing('Projektet', '#/protokoll');
  if (id !== 'nytt' && !old) return missing('Rummet', '#/projekt/' + projectId);
  const unit = unitNow(), parent = '#/projekt/' + projectId;
  const name = textField('Rum, t.ex. Kontor 1.12', old ? old.name : ''), note = textField('Anteckning (valfritt)', old ? old.note : '', { rows: 3 }, 'textarea');

  function sideEditor([key, title]) {
    const s = old ? old[key] : W.emptySide();
    const num = (v, d) => (v == null ? '' : f(v, d)), flowV = (v) => (v == null ? '' : f(fromLs(unit, v), 1));
    const start = { flow: flowV(s.flow), count: num(s.count, 0), design: flowV(s.design), setting: s.setting, k: num(s.k, 3), pressure: num(s.pressure, 1) };
    const e = { flow: numberField('Flöde', unit.label, start.flow), count: numberField('Antal don', '', start.count, { integer: true }), design: numberField('Projekterat flöde (valfritt)', unit.label, start.design),
      setting: textField('Inställning', start.setting), k: numberField('K-faktor', '', start.k), pressure: numberField('Tryck', 'Pa', start.pressure) };
    const computed = () => { const k = parseNumber(e.k.v), pa = parseNumber(e.pressure.v); return k > 0 && pa != null && pa >= 0 ? AirMath.flow(k, pa) : null; };
    let exact = null; // uträknat flöde utan avrundning, gäller så länge texten är orörd
    const use = h('button.btn.tonal.usebtn', { type: 'button', onclick: () => { exact = computed(); e.flow.v = flowV(exact); exact = { text: e.flow.v, value: exact }; draw(); } });
    function draw() { const q = computed(); use.hidden = q == null || e.flow.v === flowV(q); if (q != null) use.textContent = `Använd k·√Δp = ${flowV(q)} ${unit.label}`; }
    const el = h('div.sidebox', { class: key }, h('div.sidehead', h('i.dot'), title), h('div.card.setcard',
      h('div.row2', e.flow.el, e.count.el), e.design.el,
      h('div.pickline', e.setting.el, iconButton('box', 'Välj produkt', () => openPicker(({ table, row, label }) => { e.setting.v = `${table.title} ${label}`.trim(); e.k.v = f(row.k, 3); draw(); }))),
      h('div.row2', e.k.el, e.pressure.el), use));
    el.addEventListener('input', draw); draw();
    const read = (k, conv) => (e[k].v === start[k] ? s[k] : conv(e[k].v));
    const ls = (x) => { const v = parseNumber(x); return v == null ? null : toLs(unit, v); };
    return { el, text: () => Object.values(e).map((x) => x.v), values: () => ({ flow: exact && exact.text === e.flow.v ? exact.value : read('flow', ls), design: read('design', ls), count: read('count', (x) => { const v = parseNumber(x); return v == null ? null : Math.max(0, Math.trunc(v)); }), setting: e.setting.v.trim(), k: read('k', parseNumber), pressure: read('pressure', parseNumber) }) };
  }
  const sides = SIDES.map(sideEditor);
  const all = () => JSON.stringify([name.v, note.v, ...sides.map((s) => s.text())]);
  let before = all(); // null = sparat eller borttaget
  function save(next) {
    if (!name.v.trim()) { toast('Ange rummets namn'); name.input.focus(); return; }
    W.saveRoom(p, { id: old ? old.id : uid(), name: name.v.trim(), supply: sides[0].values(), exhaust: sides[1].values(), note: note.v.trim() });
    before = null; toast('Rummet är sparat');
    if (next) { replace(`#/rum/${projectId}/nytt`); } else back(parent);
  }
  const remove = () => confirmBox('Rummet och dess mätvärden tas bort.', 'Ta bort', () => {
    before = null; const undo = W.deleteRoom(p, old); leave(old.id, parent);
    toast(`${old.name} togs bort`, 'Ångra', () => { undo(); if (location.hash === parent) replace(parent); });
  }, { title: `Ta bort ${old.name}?` });
  return {
    el: h('div.screen', topBar(old ? 'Rum' : 'Nytt rum', { subtitle: p.name, back: () => back(parent), actions: old ? [iconButton('trash', 'Ta bort rum', remove)] : [] }),
      h('div.content.form', name.el, sides.map((s) => s.el), note.el,
        h('div.row2', h('button.btn.tonal', { type: 'button', onclick: () => save(true) }, 'Spara + nästa rum'), h('button.btn', { type: 'button', onclick: () => save(false) }, 'Spara')))),
    dirty: () => before != null && all() !== before,
  };
}
