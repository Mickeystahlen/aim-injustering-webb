// Tabeller för svenska Excel: semikolon, decimalkomma och BOM. Samma upplägg som i Android-appen.
import { fromLs, formatNumber, formatPosition } from './math.js';
import { ratio, withinRequirement, PHASE_DONE } from './proportional.js';

const cell = (s) => (/[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s);
const line = (cells) => cells.map((c) => cell(String(c ?? ''))).join(';') + '\n';
const sum = (list) => { const v = list.filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) : null; };
const num = (v, d) => (v == null ? '' : formatNumber(v, d));

/** Raderna för en grens don. withProduct = kolumnen Produkt. */
function terminalRows(terminals, unit, withProduct) {
  const u = unit.label, f = (v) => (v == null ? '' : formatNumber(fromLs(unit, v), 1));
  const p = (x) => (withProduct ? [x] : []);
  let out = line(['Nr', 'Don', ...p('Produkt'), 'Inställning', 'K-faktor', 'Tryck (Pa)', `Projekterat (${u})`, `Uppmätt (${u})`, 'Avvikelse (%)', 'Inom ±10 %', 'Kommentar']);
  terminals.forEach((t, i) => {
    const r = ratio(t);
    out += line([i + 1, t.name, ...p(withProduct && withProduct(t)), t.setting == null ? '' : formatPosition(t.setting, t.setting < 0), num(t.k, 3), num(t.pressure, 1),
      f(t.design), f(t.measured), r == null ? '' : num((r - 1) * 100, 1), r == null ? '' : withinRequirement(t) ? 'Ja' : 'Nej', t.note]);
  });
  return out + line(['', 'Totalt', ...p(''), '', '', '', f(sum(terminals.map((t) => t.design)) || 0), f(sum(terminals.map((t) => t.measured))), '', '', '']);
}

/** Grenrapport. productTitle(don) ger produktens namn. */
export function branchCsv(branch, projectName, unit, productTitle, stamp) {
  return '\uFEFF' + line(['Gren: ' + branch.name]) + (projectName ? line(['Projekt: ' + projectName]) : '')
    + line(['Exporterat: ' + stamp]) + line(['Krav: ±10 % av projekterat flöde']) + '\n'
    + terminalRows(branch.terminals, unit, productTitle);
}

/** Mätprotokoll för ett projekt, med de kopplade grenarna sist. */
export function protocolCsv(project, branches, unit, stamp) {
  const u = unit.label, f = (v) => (v == null ? '' : formatNumber(fromLs(unit, v), 1));
  const side = (n) => [`${n} uppmätt (${u})`, `${n} projekterat (${u})`, `${n} antal don`, `${n} inställning`, `${n} K-faktor`, `${n} tryck (Pa)`];
  const cells = (s) => [f(s.flow), f(s.design), s.count ?? '', s.setting, num(s.k, 3), num(s.pressure, 1)];
  const total = (key) => [f(sum(project.rooms.map((r) => r[key].flow)) || 0), f(sum(project.rooms.map((r) => r[key].design))), '', '', '', ''];
  let out = '\uFEFF' + line(['Projekt: ' + project.name]) + (project.address ? line(['Adress: ' + project.address]) : '') + line(['Exporterat: ' + stamp]) + '\n'
    + line(['Rum', ...side('Tilluft'), ...side('Frånluft'), 'Anteckning']);
  for (const r of project.rooms) out += line([r.name, ...cells(r.supply), ...cells(r.exhaust), r.note]);
  out += line(['Totalt', ...total('supply'), ...total('exhaust'), '']);
  for (const b of branches) out += '\n' + line(['Gren: ' + b.name + (b.phase === PHASE_DONE ? ' (klar)' : '')]) + terminalRows(b.terminals, unit, null);
  return out;
}
