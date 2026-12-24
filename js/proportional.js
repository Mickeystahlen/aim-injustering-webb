// Proportionalitetsmetoden för en gren. Samma logik som domain/Proportional.kt i Android-appen.
//
// Varje steg gör en enda sak.
// 1. Mät alla don, ett i taget. Kvot = uppmätt / projekterat flöde.
// 2. Donet med lägst kvot är indexdon (lämnas fullt öppet).
// 3. Sista donet (längst från fläkten) blir referensdon och stryps till indexdonets kvot.
// 4. Gå mot fläkten: mät om referensen i ett eget steg och ställ sedan in nästa don till samma kvot.
// 5. När alla don har samma kvot ställs grenspjäll/fläkt in tills referensdonet visar 100 %.
// 6. Kontrollmät alla don.
//
// Ett don här är { id, name, design, measured (eller null), done }. Listan går från fläkten och utåt.

/** Tolerans när man ställer in ett don. */
export const SET_TOLERANCE = 0.05;
/** Lägsta krav: ±10 % av projekterat flöde. */
export const REQUIREMENT = 0.10;

export const PHASE_ADJUST = 0;
export const PHASE_VERIFY = 1;
export const PHASE_DONE = 2;

export const ratio = (t) => (t.measured != null && t.design > 0 ? t.measured / t.design : null);
export const withinRequirement = (t) => { const r = ratio(t); return r != null && Math.abs(r - 1) <= REQUIREMENT + 1e-9; };

const minBy = (list, f) => list.reduce((a, b) => (f(b) < f(a) ? b : a));
const lastWhere = (list, f) => { for (let i = list.length - 1; i >= 0; i--) if (f(list[i])) return list[i]; return null; };

/** Donet med lägst kvot bland de uppmätta, eller null. */
export function indexTerminal(terminals) {
  const m = terminals.filter((t) => ratio(t) != null);
  return m.length ? minBy(m, ratio) : null;
}

/**
 * Nästa steg. type är ett av:
 * AddTerminals, Measure, LastIsIndex, AdjustLast, RemeasureRef, LeaveAsIs, AdjustNext, Damper, Verify, Done.
 * I kontrollfasen betyder done = kontrollmätt.
 * checkRef = false: man har valt att gå vidare fast referensen ligger högre än indexdonet.
 */
export function nextStep(terminals, phase = PHASE_ADJUST, refChecked = true, checkRef = true) {
  const valid = terminals.filter((t) => t.design > 0);
  const done = () => ({ type: 'Done', terminals: valid, outside: valid.filter((t) => !withinRequirement(t)) });
  if (phase === PHASE_VERIFY && valid.length) {
    const next = valid.find((t) => !t.done);
    return next ? { type: 'Verify', terminal: next, checked: valid.filter((t) => t.done).length, total: valid.length } : done();
  }
  if (phase === PHASE_DONE && valid.length) return done();
  return adjustStep(valid, refChecked, checkRef);
}

function adjustStep(valid, refChecked, checkRef = true) {
  if (valid.length < 2) return { type: 'AddTerminals' };
  const missingAt = valid.findIndex((t) => t.measured == null);
  if (missingAt >= 0) return { type: 'Measure', terminal: valid[missingAt], number: missingAt + 1, total: valid.length };

  const last = valid[valid.length - 1], others = valid.slice(0, -1);
  if (!last.done) {
    const index = minBy(valid, ratio);
    return index.id === last.id ? { type: 'LastIsIndex', last } : adjustLast(last, index, false);
  }
  const ref = ratio(last);
  const next = lastWhere(others, (t) => !t.done);
  if (!next) {
    return { type: 'Damper', reference: last, ratio: ref, target: last.design, outliers: others.filter((t) => Math.abs(ratio(t) / ref - 1) > SET_TOLERANCE) };
  }
  if (!refChecked) return { type: 'RemeasureRef', reference: last, next };
  // Referensen får inte ha mer luft än indexdonet. Har den det måste den strypas igen innan nästa don.
  const index = minBy(others, ratio);
  if (checkRef && ref > ratio(index) * (1 + SET_TOLERANCE)) return adjustLast(last, index, true);
  // Indexdonet står fullt öppet och ligger redan på referensens kvot: låt det vara.
  if (index.id === next.id && ratio(next) <= ref * (1 + SET_TOLERANCE)) return { type: 'LeaveAsIs', terminal: next, reference: last, targetRatio: ref, isIndex: true };
  return { type: 'AdjustNext', terminal: next, reference: last, targetRatio: ref, target: next.design * ref };
}
const adjustLast = (last, index, again) => ({ type: 'AdjustLast', last, index, targetRatio: ratio(index), target: last.design * ratio(index), again });

/**
 * Vad "Backa ett steg" ska göra: clearId tömmer donets mätvärde, undoId tar bort "klar",
 * refChecked sätter om referensdonet räknas som ommätt (null = oförändrat). null om det inte finns något att backa.
 */
export function previous(terminals, phase, refChecked = true) {
  const back = (o) => ({ undoId: null, phase: PHASE_ADJUST, markAllDone: false, clearId: null, refChecked: null, ...o });
  const valid = terminals.filter((t) => t.design > 0);
  if (valid.length < 2) return null;
  if (phase !== PHASE_ADJUST) {
    // Kontrollmätningen går från fläkten och utåt, så de klara är en början av listan.
    const firstOpen = valid.findIndex((t) => !t.done);
    const n = firstOpen < 0 ? valid.length : firstOpen;
    return n > 0 ? back({ undoId: valid[n - 1].id, phase: PHASE_VERIFY }) : back({ markAllDone: true, refChecked: true });
  }
  const missingAt = valid.findIndex((t) => t.measured == null);
  if (missingAt >= 0) return missingAt > 0 ? back({ clearId: valid[missingAt - 1].id }) : null;
  const last = valid[valid.length - 1];
  if (!last.done) return back({ clearId: last.id });
  const step = adjustStep(valid, refChecked);
  if (refChecked && (step.type === 'AdjustNext' || step.type === 'LeaveAsIs' || (step.type === 'AdjustLast' && step.again))) return back({ refChecked: false });
  // Justeringen går från sista donet in mot fläkten, så den senaste är den första klara före sista.
  const recent = valid.slice(0, -1).find((t) => t.done) || last;
  return back({ undoId: recent.id, refChecked: true });
}
