// Samband och formler. Flöden i l/s, tryck i Pa, mått i mm, hastighet i m/s.

export const AirMath = {
  flow: (k, p) => k * Math.sqrt(p),
  kFactor: (q, p) => q / Math.sqrt(p),
  pressure: (q, k) => (q / k) ** 2,
};

export const Units = {
  LS: { id: 'LS', label: 'l/s', f: 1 },
  M3H: { id: 'M3H', label: 'm³/h', f: 3.6 },
};
export const fromLs = (u, ls) => ls * u.f;
export const toLs = (u, v) => v / u.f;

/** Tolkar tal med komma eller punkt. Tomt eller ogiltigt ger null. */
export function parseNumber(text) {
  if (text == null) return null;
  const c = String(text).trim().replace(/−/g, '-').replace(/\s/g, '').replace(',', '.');
  if (c === '' || c === '-' || c === '.') return null;
  const v = Number(c);
  return Number.isFinite(v) ? v : null;
}

/** Svenskt decimalkomma, utan onödiga nollor. */
export function formatNumber(v, maxDecimals) {
  if (v == null || !Number.isFinite(v)) return '';
  const f = 10 ** maxDecimals;
  let r = Math.round((v + Math.sign(v) * 1e-12) * f) / f;
  if (Object.is(r, -0) || r === 0) r = 0;
  return String(r).replace('.', ',');
}

const EPS = 1e-9;
const roundPos = (v) => Math.round(v * 1000) / 1000;
const kAt = (a, b, pos) => a.k + (b.k - a.k) * (pos - a.position) / (b.position - a.position);

/** Tillverkarens punkter plus uträknade mellansteg. */
export function expand(points, step) {
  const sorted = points.filter((p) => Number.isFinite(p.k) && Number.isFinite(p.position))
    .sort((a, b) => a.position - b.position)
    .filter((p, i, arr) => i === 0 || Math.abs(p.position - arr[i - 1].position) > EPS);
  const out = [];
  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i];
    out.push({ position: a.position, k: a.k, interpolated: false });
    if (i === sorted.length - 1 || !(step > 0)) continue;
    const b = sorted[i + 1];
    const n = Math.round((b.position - a.position) / step);
    if (n > 500) continue;
    for (let j = 1; j < n; j++) {
      const pos = roundPos(a.position + j * step);
      if (pos >= b.position - EPS) break;
      out.push({ position: pos, k: kAt(a, b, pos), interpolated: true });
    }
  }
  return out;
}

/** −5, ±0, +5 om produkten har negativa lägen, annars vanliga tal. */
export function formatPosition(pos, signed) {
  if (!signed) return formatNumber(pos, 2);
  if (Math.abs(pos) < EPS) return '±0';
  return (pos > 0 ? '+' : '−') + formatNumber(Math.abs(pos), 2);
}

/** Luft vid 20 °C (kg/m³, m²/s) och råhet (mm) för förzinkad plåtkanal. */
export const STANDARD_DENSITY = 1.2, STANDARD_VISCOSITY = 15.1e-6, DUCT_ROUGHNESS_MM = 0.15;
const MAX_RECT_HEIGHT = 3000;

export const Formulas = {
  standardDiameters: [63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250],
  roundArea: (d) => Math.PI * (d / 1000) ** 2 / 4,
  rectArea: (w, h) => (w / 1000) * (h / 1000),
  velocity: (q, a) => (q / 1000) / a,
  flowFromVelocity: (v, a) => v * a * 1000,
  diameterFor: (q, v) => Math.sqrt(4 * (q / 1000) / (Math.PI * v)) * 1000,
  rectHeightFor: (q, v, w) => (q / 1000) / v / (w / 1000) * 1000,
  standardDiameterAtLeast(d) { return this.standardDiameters.find((x) => x >= d - 0.01) ?? null; },
  // Tryckfall i rak plåtkanal: λ/d · ρ·v²/2 (Colebrook–White, laminärt 64/Re), luft vid 20 °C. Samma som i Android-appen.
  hydraulicDiameter: (w, h) => 2 * w * h / (w + h),
  frictionFactor(re, relRough) {
    if (re < 2300) return 64 / re;
    let l = 0.02;
    for (let i = 0; i < 20; i++) l = (-2 * Math.log10(relRough / 3.71 + 2.51 / (re * Math.sqrt(l)))) ** -2;
    return l;
  },
  frictionLoss(v, dh) {
    const d = dh / 1000;
    return this.frictionFactor(v * d / STANDARD_VISCOSITY, DUCT_ROUGHNESS_MM / dh) / d * this.dynamicPressure(v, STANDARD_DENSITY);
  },
  roundFrictionLoss(q, d) { return this.frictionLoss(this.velocity(q, this.roundArea(d)), d); },
  rectFrictionLoss(q, w, h) { return this.frictionLoss(this.velocity(q, this.rectArea(w, h)), this.hydraulicDiameter(w, h)); },
  /** Diameter (mm) som ger ett visst tryckfall (Pa/m). */
  diameterForFriction(q, loss) {
    let low = 1, high = 20000;
    for (let i = 0; i < 60; i++) { const mid = (low + high) / 2; if (this.roundFrictionLoss(q, mid) > loss) low = mid; else high = mid; }
    return high;
  },
  /** Minsta höjd i jämna 50 mm som klarar kravet. Null om kanalen skulle bli högre än 3 m. */
  rectHeightStepForVelocity(q, v, w) { const h = Math.ceil(this.rectHeightFor(q, v, w) / 50 - 1e-6) * 50; return h <= MAX_RECT_HEIGHT ? h : null; },
  rectHeightStepForFriction(q, loss, w) { for (let h = 50; h <= MAX_RECT_HEIGHT; h += 50) if (this.rectFrictionLoss(q, w, h) <= loss) return h; return null; },
  pressureForNewFlow: (p1, q1, q2) => p1 * (q2 / q1) ** 2,
  flowForNewPressure: (q1, p1, p2) => q1 * Math.sqrt(p2 / p1),
  fanRatioForPressure: (p1, p2) => Math.sqrt(p2 / p1),
  airChanges: (q, vol) => q * 3.6 / vol,
  flowForAirChanges: (n, vol) => n * vol / 3.6,
  heatExchangerEfficiency(out, sup, ext) { const d = ext - out; return Math.abs(d) < 1e-9 ? null : (sup - out) / d; },
  heatExchangerExhaustEfficiency(out, ext, exh) { const d = ext - out; return Math.abs(d) < 1e-9 ? null : (ext - exh) / d; },
  airDensity: (t) => 101325 / (287.05 * (t + 273.15)),
  velocityFromDynamicPressure: (pd, rho) => Math.sqrt(2 * pd / rho),
  /** Medelvärdet ska tas på hastigheterna, inte på trycken. Negativa tryck (bakåtström) räknas som 0. */
  velocitiesFromDynamicPressures(pds, rho) { return pds.map((p) => this.velocityFromDynamicPressure(Math.max(0, p), rho)); },
  dynamicPressure: (v, rho) => rho * v * v / 2,
  sfp: (kw, q) => kw / (q / 1000),
};

/** Luftströmmens fart 0..1 utifrån flöde i l/s. */
export const speedForFlow = (q) => (q == null || !(q > 0) ? 0 : Math.min(1, q / 250));
