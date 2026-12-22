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

export const Formulas = {
  standardDiameters: [63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250],
  roundArea: (d) => Math.PI * (d / 1000) ** 2 / 4,
  rectArea: (w, h) => (w / 1000) * (h / 1000),
  velocity: (q, a) => (q / 1000) / a,
  flowFromVelocity: (v, a) => v * a * 1000,
  diameterFor: (q, v) => Math.sqrt(4 * (q / 1000) / (Math.PI * v)) * 1000,
  rectHeightFor: (q, v, w) => (q / 1000) / v / (w / 1000) * 1000,
  standardDiameterAtLeast(d) { return this.standardDiameters.find((x) => x >= d - 0.5) ?? null; },
  pressureForNewFlow: (p1, q1, q2) => p1 * (q2 / q1) ** 2,
  airChanges: (q, vol) => q * 3.6 / vol,
  flowForAirChanges: (n, vol) => n * vol / 3.6,
  heatExchangerEfficiency(out, sup, ext) { const d = ext - out; return Math.abs(d) < 1e-9 ? null : (sup - out) / d; },
  airDensity: (t) => 101325 / (287.05 * (t + 273.15)),
  velocityFromDynamicPressure: (pd, rho) => Math.sqrt(2 * pd / rho),
  dynamicPressure: (v, rho) => rho * v * v / 2,
  sfp: (kw, q) => kw / (q / 1000),
};

/** Luftströmmens fart 0..1 utifrån flöde i l/s. */
export const speedForFlow = (q) => (q == null || !(q > 0) ? 0 : Math.min(1, q / 250));
