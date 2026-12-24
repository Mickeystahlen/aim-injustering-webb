// Kontrasten i alla teman, ljust och mörkt: text ska ha minst 4,5:1 mot ytan den står på.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
const vars = (sel) => { const i = css.indexOf(sel + '{'); assert.ok(i >= 0, sel); return Object.fromEntries([...css.slice(i + sel.length + 1, css.indexOf('}', i)).matchAll(/--(\w+):(#[0-9A-Fa-f]{3,6})\b/g)].map((m) => [m[1], m[2]])); };
const rgb = (h) => (h.length === 4 ? [...h.slice(1)].map((c) => c + c) : h.slice(1).match(/../g)).map((x) => parseInt(x, 16));
const lum = (h) => { const [r, g, b] = rgb(h).map((v) => v / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const base = vars(':root,[data-style]'), dark = vars('[data-dark="1"]');

for (const style of ['SOFT', 'PRECISION', 'CONTRAST', 'BLUEPRINT', 'COPPER']) for (const mode of ['ljust', 'mörkt']) {
  test(`${style} ${mode}`, () => {
    const own = style === 'SOFT' ? {} : vars(`[data-style="${style}"]`);
    const v = mode === 'ljust' ? { ...base, ...own } : { ...base, ...dark, ...own, ...(style === 'SOFT' ? {} : vars(`[data-style="${style}"][data-dark="1"]`)) };
    const pairs = [['on', 'bg'], ['on', 'c'], ['on', 'chh'], ['on', 'key'], ['on', 'del'], ['onv', 'bg'], ['onv', 'c'], ['onv', 'chh'], ['p', 'bg'], ['p', 'c'], ['p', 'pc'], ['onp', 'p'], ['onpc', 'pc'], ['t', 'c'],
      ['sup', 'c'], ['sup', 'bg'], ['exh', 'c'], ['exh', 'bg'], ['ok', 'c'], ['low', 'c'], ['high', 'c'], ['err', 'c'], ['err', 'bg'], ['bg', 'err']];
    const bad = pairs.map(([a, b]) => [a, b, contrast(v[a], v[b])]).filter((x) => x[2] < 4.5);
    assert.deepEqual(bad.map(([a, b, c]) => `${a} på ${b}: ${c.toFixed(2)}`), []);
    // Tilluft och frånluft ska gå att skilja från varandra och från accentfärgen.
    const dist = (a, b) => Math.hypot(...rgb(v[a]).map((x, i) => x - rgb(v[b])[i]));
    for (const [a, b] of [['sup', 'exh'], ['sup', 'p'], ['exh', 'p']]) assert.ok(dist(a, b) > 60, `${a} och ${b} är för lika: ${dist(a, b).toFixed(0)}`);
  });
}
