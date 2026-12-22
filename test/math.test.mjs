import test from 'node:test';
import assert from 'node:assert/strict';
import { expand, formatNumber, parseNumber, formatPosition, Formulas as F, AirMath } from '../js/math.js';

test('interpolerar mellansteg', () => {
  const r = expand([{ position: 5, k: 3 }, { position: -5, k: 1 }, { position: 0, k: 2 }], 1);
  assert.equal(r.length, 11);
  assert.ok(Math.abs(r[1].k - 1.2) < 1e-9 && r[1].interpolated && !r[5].interpolated);
});
test('tal och lägen', () => {
  assert.equal(parseNumber('−2,5'), -2.5); assert.equal(parseNumber('-'), null);
  assert.equal(formatNumber(1.005, 2), '1,01'); assert.equal(formatNumber(20, 1), '20');
  assert.equal(formatPosition(-5, true), '−5'); assert.equal(formatPosition(0, true), '±0');
});
test('formler', () => {
  assert.equal(AirMath.flow(2, 100), 20); assert.equal(AirMath.pressure(20, 2), 100); assert.equal(AirMath.kFactor(20, 100), 2);
  assert.ok(Math.abs(F.airDensity(20) - 1.204) < 1e-3); assert.equal(F.sfp(1.5, 1000), 1.5);
  assert.equal(F.standardDiameterAtLeast(F.diameterFor(100, 3)), 250);
});
