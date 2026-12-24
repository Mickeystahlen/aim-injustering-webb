// Projekt med rum och grenar med don: allt som ändrar dem. Samma regler som i Android-appens databas och
// BranchViewModel. Flöden sparas i l/s och tryck i Pa.
import * as S from './store.js';
import { AirMath } from './math.js';
import { PHASE_ADJUST, PHASE_VERIFY, PHASE_DONE, nextStep, indexTerminal, ratio } from './proportional.js';

const now = () => Date.now();
const work = () => S.getWork();
const sum = (list) => list.reduce((a, b) => a + b, 0);

// ---------- Projekt och rum ----------
export const projects = () => [...work().projects].sort((a, b) => b.updatedAt - a.updatedAt);
export const project = (id) => work().projects.find((p) => p.id === id) || null;
export function addProject(name) {
  const p = { id: S.uid(), name, address: '', createdAt: now(), updatedAt: now(), rooms: [] };
  work().projects.push(p); S.saveWork(); return p;
}
export function updateProject(p, name, address) { Object.assign(p, { name, address, updatedAt: now() }); S.saveWork(); }
/** Tar bort projektet. Grenarna finns kvar men kopplas loss. Returnerar en funktion som ångrar. */
export function deleteProject(p) {
  const w = work(), i = w.projects.indexOf(p), linked = w.branches.filter((b) => b.projectId === p.id);
  if (i < 0) return () => {};
  w.projects.splice(i, 1); linked.forEach((b) => { b.projectId = null; }); S.saveWork();
  return () => { work().projects.splice(i, 0, p); linked.forEach((b) => { if (!b.projectId) b.projectId = p.id; }); S.saveWork(); };
}
export const emptySide = () => ({ flow: null, design: null, count: null, setting: '', k: null, pressure: null });
export function saveRoom(p, room) {
  room.updatedAt = p.updatedAt = now();
  const i = p.rooms.findIndex((r) => r.id === room.id);
  if (i < 0) p.rooms.push(room); else p.rooms[i] = room;
  S.saveWork();
}
export function deleteRoom(p, room) {
  const i = p.rooms.findIndex((r) => r.id === room.id); if (i < 0) return () => {};
  p.rooms.splice(i, 1); p.updatedAt = now(); S.saveWork();
  return () => { p.rooms.splice(i, 0, room); S.saveWork(); };
}

// ---------- Grenar ----------
export const branches = () => [...work().branches].sort((a, b) => b.updatedAt - a.updatedAt);
export const branch = (id) => work().branches.find((b) => b.id === id) || null;
export const branchesOf = (projectId) => work().branches.filter((b) => b.projectId === projectId)
  .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'sv', { numeric: true }));
/** b.hold: donet man ställer in just nu. Då byts inte steget fast en ny mätning sparas mitt i. */
function touch(b) { b.updatedAt = now(); S.saveWork(); }

export function addBranch(name, extra = {}) {
  const b = { id: S.uid(), name, createdAt: now(), updatedAt: now(), phase: PHASE_ADJUST, projectId: null, level: 0, refChecked: false, terminals: [], ...extra };
  work().branches.push(b); S.saveWork(); return b;
}
const newTerminal = (o) => ({
  id: S.uid(), name: '', design: 0, k: null, measured: null, done: false, productId: null, variant: null, productTitle: '', setting: null,
  pressure: null, linkedBranchId: null, note: '', stale: false, verified: false, readings: [], ...o,
});
/** Summan av donens projekterade flöden i en gren. */
export const designSum = (b) => sum(b.terminals.map((t) => t.design));
export function measuredSum(b) { const m = b.terminals.filter((t) => t.measured != null); return m.length ? sum(m.map((t) => t.measured)) : null; }

/** Grenspjällen mot varandra: varje rad är ett grenspjäll med summan av grenens don. Sista steget är fläkten. */
export function addMainBranch(name, ids) {
  const list = ids.map(branch).filter(Boolean);
  return addBranch(name, { level: 1, terminals: list.map((b) => newTerminal({ name: b.name, design: designSum(b), linkedBranchId: b.id })) });
}
/** Grenspjäll: håll projekterat flöde i takt med grenens don. */
export function syncLinked(b) {
  if (b.level !== 1) return;
  let changed = false;
  for (const t of b.terminals) {
    const l = t.linkedBranchId && branch(t.linkedBranchId); if (!l) continue;
    const d = designSum(l); if (d > 0 && Math.abs(d - t.design) > 0.01) { t.design = d; changed = true; }
  }
  if (changed) S.saveWork();
}
export function copyBranch(b) {
  return addBranch(`${b.name} (kopia)`, {
    projectId: b.projectId, level: b.level,
    terminals: b.terminals.map((t) => newTerminal({ ...t, id: S.uid(), measured: null, pressure: null, done: false, stale: false, verified: false, readings: [], linkedBranchId: b.level === 1 ? null : t.linkedBranchId })),
  });
}
export function renameBranch(b, name) { b.name = name; touch(b); }
export function setProject(b, projectId) { b.projectId = projectId; touch(b); }
export function deleteBranch(b) {
  const list = work().branches, i = list.indexOf(b); if (i < 0) return () => {};
  list.splice(i, 1); S.saveWork();
  return () => { work().branches.splice(i, 0, b); S.saveWork(); };
}

// ---------- Don ----------
/** Lägger till ett eller flera likadana don. Flera don numreras: "Kontor 1", "Kontor 2" … */
export const numbered = (base, i) => [base, String(i)].filter(Boolean).join(' ');
export function addTerminals(b, base, count, fields) {
  const n = Math.min(50, Math.max(1, count));
  for (let i = 1; i <= n; i++) b.terminals.push(newTerminal({ ...fields, name: n === 1 ? base : numbered(base, i), measured: n === 1 ? fields.measured : null }));
  if (b.phase === PHASE_DONE) b.phase = PHASE_VERIFY;
  b.hold = null; touch(b);
}
/** Ändrar ett don. Bara de fält som skickas med ändras. */
export function updateTerminal(b, t, fields) {
  const before = { ...t };
  const measuredChanged = 'measured' in fields && fields.measured !== t.measured;
  Object.assign(t, fields);
  const moved = t.setting !== before.setting || t.productId !== before.productId || t.variant !== before.variant;
  if (measuredChanged) {
    t.pressure = null; t.stale = false;
    if (t.measured != null) log(b, t);
  } else if (t.measured != null && moved) t.stale = true; // omställt: mät igen
  else if (t.k !== before.k && t.k > 0 && t.pressure != null) t.measured = AirMath.flow(t.k, t.pressure); // K-faktorn rättad
  touch(b);
}
function log(b, t) {
  t.readings.unshift({ id: S.uid(), time: now(), flow: t.measured, pressure: t.pressure, k: t.k, setting: t.setting, phase: b.phase === PHASE_ADJUST ? 0 : 1 });
  if (b.phase !== PHASE_ADJUST) t.verified = true;
}
/** Ny mätning, sparas i mätloggen. Anges tryck räknas flödet ut med donets K-faktor. */
export function measure(b, t, { pressure = null, flow = null }) {
  if (pressure != null && t.k > 0) { t.pressure = pressure; t.measured = AirMath.flow(t.k, pressure); } else { t.pressure = null; t.measured = flow; }
  t.stale = false; log(b, t); touch(b);
}
export function changeSetting(b, t, setting, k) { Object.assign(t, { setting, k, stale: true }); touch(b); }
export function deleteReading(b, t, r) {
  const i = t.readings.indexOf(r); if (i < 0) return;
  t.readings.splice(i, 1);
  // Togs den senaste bort går donet tillbaka till mätningen före.
  if (i === 0) { const prev = t.readings[0]; t.measured = prev ? prev.flow : null; t.pressure = prev ? prev.pressure : null; }
  touch(b);
}
export function deleteTerminal(b, t) {
  const i = b.terminals.indexOf(t); if (i < 0) return () => {};
  b.terminals.splice(i, 1); b.hold = null; touch(b);
  return () => { b.terminals.splice(Math.min(i, b.terminals.length), 0, t); touch(b); };
}
export function moveTerminal(b, t, to) {
  const i = b.terminals.indexOf(t); if (i < 0 || to < 0 || to >= b.terminals.length || to === i) return;
  b.terminals.splice(i, 1); b.terminals.splice(to, 0, t); touch(b);
}

// ---------- Metodens steg ----------
function reset(b) {
  for (const t of b.terminals) Object.assign(t, { done: false, measured: null, pressure: null, stale: false, verified: false });
  b.refChecked = false; b.phase = PHASE_ADJUST; b.hold = null;
}
/** Börja om. Mätloggen finns kvar. */
export function restart(b) { reset(b); touch(b); }
/** Indexdonet har öppnats helt: ny inställning och K, och alla don mäts om. */
export function openFully(b, t, setting, k) { reset(b); Object.assign(t, { setting, k }); touch(b); }
/** refChecked: false = referensen ska mätas om före nästa don, null = oförändrat. */
export function markDone(b, t, refChecked = false) {
  t.done = true; b.hold = null;
  if (refChecked != null) b.refChecked = refChecked;
  if (b.phase === PHASE_VERIFY && b.terminals.filter((x) => x.design > 0).every((x) => x.done)) b.phase = PHASE_DONE;
  touch(b);
}
export function undoDone(b, t) { t.done = false; b.hold = null; if (b.phase === PHASE_DONE) b.phase = PHASE_VERIFY; touch(b); }
/** Ta bort "klar" på ett don och mät om referensen före det (från grenspjällssteget). */
export function redo(b, t) { t.done = false; b.refChecked = false; b.hold = null; touch(b); }
/** Referensen är ommätt. value = null betyder samma som förut. */
export function confirmRef(b, t, value) { if (value) measure(b, t, value); b.refChecked = true; touch(b); }
export function startVerify(b) { for (const t of b.terminals) { t.done = false; t.verified = false; } b.phase = PHASE_VERIFY; touch(b); }
/** Backa ett steg, enligt previous() i proportional.js. */
export function goBack(b, r) {
  for (const t of b.terminals) {
    if (r.markAllDone) t.done = true;
    if (t.id === r.undoId) t.done = false;
    if (t.id === r.clearId) { t.measured = null; t.pressure = null; }
  }
  if (r.refChecked != null) b.refChecked = r.refChecked;
  b.phase = r.phase; b.hold = null; touch(b);
}
/** Grenspjäll: summan av grenens uppmätta don som uppmätt flöde. false om inget är uppmätt. */
export function useBranchSum(b, t) {
  const l = branch(t.linkedBranchId), s = l && measuredSum(l);
  if (s == null) return false;
  measure(b, t, { flow: s }); return true;
}

/**
 * Steget som ska visas. Som nextStep(), men medan man ställer in ett don (b.hold) ligger steget kvar tills man
 * trycker Klart, även om donet råkar hamna under de andra.
 */
export function currentStep(b, checkRef = true) {
  const step = nextStep(b.terminals, b.phase, b.refChecked, checkRef);
  const valid = b.terminals.filter((t) => t.design > 0), last = valid[valid.length - 1];
  if (!b.hold || b.phase !== PHASE_ADJUST || valid.length < 2 || valid.some((t) => t.measured == null)) return step;
  if (b.hold === last.id && !last.done) {
    const index = indexTerminal(valid.slice(0, -1)), targetRatio = ratio(index);
    return { type: 'AdjustLast', last, index, targetRatio, target: last.design * targetRatio, again: false };
  }
  const t = valid.find((x) => x.id === b.hold);
  if (t && t !== last && !t.done && last.done && b.refChecked) return { type: 'AdjustNext', terminal: t, reference: last, targetRatio: ratio(last), target: t.design * ratio(last) };
  return step;
}
