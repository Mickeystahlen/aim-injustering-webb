// Samma testfall som ProportionalTest.kt i Android-appen, så att apparna ger samma svar.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../js/proportional.js';

const t = (id, design, measured, done = false) => ({ id, name: `Don ${id}`, design, measured, done });
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);
const A = P.PHASE_ADJUST, V = P.PHASE_VERIFY;
const back = (o) => ({ undoId: null, phase: A, markAllDone: false, clearId: null, refChecked: null, ...o });

test('går igenom metoden', () => {
  assert.equal(P.nextStep([t(1, 20, null)]).type, 'AddTerminals');
  const m = P.nextStep([t(1, 20, 30), t(2, 20, null), t(3, 20, null)]);
  assert.equal(m.type, 'Measure'); assert.equal(m.terminal.id, 2); assert.equal(m.number, 2); assert.equal(m.total, 3);

  const s1 = P.nextStep([t(1, 20, 30), t(2, 20, 16), t(3, 10, 12)]);
  assert.equal(s1.type, 'AdjustLast'); assert.equal(s1.index.id, 2); near(s1.target, 8);

  const r = P.nextStep([t(1, 20, 30), t(2, 20, 16), t(3, 10, 8.3, true)], A, false);
  assert.equal(r.type, 'RemeasureRef'); assert.equal(r.reference.id, 3); assert.equal(r.next.id, 2);

  const s2 = P.nextStep([t(1, 20, 30), t(2, 20, 16), t(3, 10, 8.3, true)]);
  assert.equal(s2.type, 'LeaveAsIs'); assert.ok(s2.isIndex);

  const s2b = P.nextStep([t(1, 20, 30), t(2, 20, 16, true), t(3, 10, 8.3, true)]);
  assert.equal(s2b.type, 'AdjustNext'); assert.equal(s2b.terminal.id, 1); near(s2b.target, 16.6);

  const s3 = P.nextStep([t(1, 20, 18, true), t(2, 20, 18, true), t(3, 10, 9, true)]);
  assert.equal(s3.type, 'Damper'); near(s3.ratio, 0.9); near(s3.target, 10);

  const v = P.nextStep([t(1, 20, 20, true), t(2, 20, 23), t(3, 10, 10)], V);
  assert.equal(v.type, 'Verify'); assert.equal(v.terminal.id, 2);

  const d = P.nextStep([t(1, 20, 20, true), t(2, 20, 23, true), t(3, 10, 10, true)], V);
  assert.equal(d.type, 'Done'); assert.deepEqual(d.outside.map((x) => x.id), [2]);
});

test('sista donet är indexdon', () => assert.equal(P.nextStep([t(1, 20, 30), t(2, 10, 5)]).type, 'LastIsIndex'));

test('backa går i omvänd ordning', () => {
  assert.equal(P.previous([t(1, 20, null), t(2, 20, null)], A), null);
  assert.deepEqual(P.previous([t(1, 20, 18), t(2, 20, null)], A), back({ clearId: 1 }));
  assert.deepEqual(P.previous([t(1, 20, 18), t(2, 20, 16), t(3, 20, 22)], A), back({ clearId: 3 }));
  const l = [t(1, 20, 30), t(2, 20, 26), t(3, 20, 16, true)];
  assert.deepEqual(P.previous(l, A, false), back({ undoId: 3, refChecked: true }));
  assert.deepEqual(P.previous(l, A, true), back({ refChecked: false }));
  assert.deepEqual(P.previous([t(1, 20, 18), t(2, 20, 16)], V), back({ markAllDone: true, refChecked: true }));
  assert.deepEqual(P.previous([t(1, 20, 18, true), t(2, 20, 16, true), t(3, 20, 22)], V), back({ undoId: 2, phase: V }));
});

test('varje backning ger steget före', () => {
  const apply = (st, b) => ({
    list: st.list.map((x) => ({ ...x, done: x.id === b.undoId ? false : b.markAllDone || x.done, measured: x.id === b.clearId ? null : x.measured })),
    phase: b.phase, ref: b.refChecked ?? st.ref,
  });
  const m = { 1: 30, 2: 16, 3: 26, 4: 18 };
  let st = { list: [1, 2, 3, 4].map((i) => t(i, 20, null)), phase: A, ref: false };
  const history = [];
  for (let i = 0; i < 40; i++) {
    const step = P.nextStep(st.list, st.phase, st.ref);
    if (step.type === 'Done') break;
    history.push([st, step]);
    const upd = (id, f) => st.list.map((x) => (x.id === id ? { ...x, ...f(x) } : x));
    st = {
      Measure: () => ({ ...st, list: upd(step.terminal.id, (x) => ({ measured: m[x.id] })) }),
      AdjustLast: () => ({ ...st, list: upd(step.last.id, () => ({ measured: step.target, done: true })), ref: false }),
      LastIsIndex: () => ({ ...st, list: upd(step.last.id, () => ({ done: true })), ref: false }),
      RemeasureRef: () => ({ ...st, list: step.next.id === 2 ? upd(step.reference.id, (x) => ({ measured: x.measured * 1.03 })) : st.list, ref: true }),
      LeaveAsIs: () => ({ ...st, list: upd(step.terminal.id, () => ({ done: true })), ref: false }),
      AdjustNext: () => ({ ...st, list: upd(step.terminal.id, () => ({ measured: step.target, done: true })), ref: false }),
      Damper: () => ({ list: st.list.map((x) => ({ ...x, done: false })), phase: V, ref: st.ref }),
      Verify: () => ({ ...st, list: upd(step.terminal.id, () => ({ done: true })) }),
    }[step.type]();
  }
  const types = history.map((h) => h[1].type);
  assert.ok(types.includes('RemeasureRef') && types.includes('LeaveAsIs') && types.includes('Verify'));
  for (let i = 1; i < history.length; i++) {
    const [cur, curStep] = history[i], prev = history[i - 1][1];
    if (prev.type === 'Damper') continue;
    const b = P.previous(cur.list, cur.phase, cur.ref);
    assert.ok(b, `kan inte backa från ${curStep.type}`);
    const s = apply(cur, b), got = P.nextStep(s.list, s.phase, s.ref);
    if (prev.type === 'AdjustNext' && got.type === 'LeaveAsIs') continue;
    assert.equal(got.type, prev.type, `backa från ${curStep.type}`);
  }
});

test('referensen över indexdonet måste strypas igen', () => {
  const list = [t(1, 20, 16), t(2, 20, 15), t(3, 15, 9), t(4, 25, 20, true)];
  const s = P.nextStep(list);
  assert.equal(s.type, 'AdjustLast'); assert.ok(s.again); assert.equal(s.index.id, 3); near(s.target, 15);
  assert.equal(P.nextStep(list, A, true, false).type, 'LeaveAsIs');
});

test('grenspjällssteget visar don som avviker', () => {
  const s = P.nextStep([t(1, 20, 16, true), t(2, 20, 15, true), t(3, 15, 9, true), t(4, 25, 20, true)]);
  assert.equal(s.type, 'Damper'); assert.deepEqual(s.outliers.map((x) => x.id), [2, 3]);
});
