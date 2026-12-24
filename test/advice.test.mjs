// Samma testfall som AdviceTest.kt i Android-appen, plus helt öppet läge.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as Advice from '../js/advice.js';

const rows = [[-4, 1.7], [-2, 2], [0, 2.3], [2, 2.6], [4, 2.95]].map(([position, k]) => ({ position, k }));
const near = (a, b, e) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);

test('mål i Pa', () => { near(Advice.targetPressure(21, 2.6), 65.24, 0.01); assert.equal(Advice.targetPressure(21, null), null); });
test('föreslår närmaste inställning', () => {
  const k = Advice.neededK(2.6, 18, 21); near(k, 3.033, 0.01);
  const s = Advice.suggest(rows, k); near(s.row.position, 4, 1e-9); assert.equal(s.atLimit, false);
  near(Advice.suggest(rows, Advice.neededK(2.6, 30, 23)).row.position, -2, 1e-9);
});
test('säger till när donet inte räcker', () => { assert.ok(Advice.suggest(rows, 5).atLimit); assert.ok(Advice.suggest(rows, 0.5).atLimit); });
test('K mellan raderna', () => { near(Advice.kAt(rows, 1), 2.45, 1e-9); near(Advice.kAt(rows, 2), 2.6, 1e-9); assert.equal(Advice.kAt(rows, 9), null); });
test('helt öppet = störst K, även när K minskar med läget', () => {
  assert.equal(Advice.openRow(rows).position, 4);
  assert.equal(Advice.openRow([{ position: 0, k: 9 }, { position: 5, k: 3 }]).position, 0);
});
