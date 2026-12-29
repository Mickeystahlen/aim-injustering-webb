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
// Samma värden kontrolleras i Android-appen (FormulasTest.kt).
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`);
test('tryckfall i rak kanal', () => {
  near(F.roundFrictionLoss(800, 500), 0.371, 5e-4); near(F.roundFrictionLoss(50, 160), 0.613, 5e-4); near(F.roundFrictionLoss(1000, 400), 1.714, 5e-4);
  near(F.hydraulicDiameter(250, 200), 222.22, 0.01); near(F.frictionFactor(1000, 0.001), 0.064, 1e-12);
});
test('dimension efter tryckfall och hastighet', () => {
  const d = F.diameterForFriction(800, 1);
  near(F.roundFrictionLoss(800, d), 1, 1e-6); assert.equal(F.standardDiameterAtLeast(d), 500);
  assert.equal(F.standardDiameterAtLeast(F.diameterForFriction(400, 1)), 400); // Ø 315 ger 1,01 Pa/m
  assert.equal(F.rectHeightStepForVelocity(400, 4, 400), 250); assert.equal(F.rectHeightStepForVelocity(400, 4, 390), 300);
  assert.equal(F.rectHeightStepForVelocity(5000, 2, 100), null);
  const h = F.rectHeightStepForFriction(400, 1, 400);
  assert.ok(F.rectFrictionLoss(400, 400, h) <= 1 && F.rectFrictionLoss(400, 400, h - 50) > 1);
});
test('omvända beräkningar och flera mätpunkter', () => {
  assert.equal(F.flowForNewPressure(10, 25, 100), 20); assert.equal(F.fanRatioForPressure(100, 400), 2);
  assert.equal(F.heatExchangerExhaustEfficiency(0, 20, 5), 0.75);
  assert.deepEqual(F.velocitiesFromDynamicPressures([60, 240, -3], 1.2).map((v) => +v.toFixed(6)), [10, 20, 0]);
});
