// Donväljaren: sök, favoriter, senast använda och tillverkare, sedan produkt, storlek och inställning.
import { h, icon, iconButton, sheet, emptyState } from './ui.js';
import { formatNumber } from './math.js';
import * as S from './store.js';
import { byName, brandTile, thumb, normalize, tokensOf } from './products.js';
import { fullName, productTable, isFixed } from './table.js';

let index = null, indexOf = null;
function search(q) {
  const tokens = tokensOf(q); if (!tokens.length) return [];
  const all = S.allProducts();
  if (indexOf !== S.getRegistry() || !index || index.n !== all.length) {
    index = all.flatMap(({ m, p }) => p.variants.map((v) => ({ m, p, v, hay: [m.name, p.name, fullName(p, v.name), p.category].map(normalize).join(' ') })));
    index.n = all.length; indexOf = S.getRegistry();
  }
  return index.filter((x) => tokens.every((t) => x.hay.includes(t)))
    .sort((a, b) => !!b.p.favorite - !!a.p.favorite || byName(a.m, b.m) || byName(a.p, b.p) || byName(a.v, b.v)).slice(0, 80);
}

/** onPicked({ table, row, label }) */
export function openPicker(onPicked) {
  index = null; // produkter kan ha ändrats sedan sist
  const body = h('div.picker-list');
  const input = h('input.search', { type: 'search', 'aria-label': 'Sök don', placeholder: 'Sök, t.ex. gpdf 125', autocomplete: 'off', autocapitalize: 'none', enterkeyhint: 'search' });
  const box = h('div.searchbox', icon('search'), input);
  const title = h('div.card-title'), sub = h('div.card-sub');
  const backBtn = iconButton('back', 'Tillbaka', () => up());
  const head = h('div.picker-head', backBtn, h('div.grow', title, sub), iconButton('close', 'Stäng', () => s.close()));
  let trail = []; // funktioner som ritar stegen före

  function show(t, st, home, rows) {
    title.textContent = t; sub.textContent = st; box.hidden = !home; backBtn.hidden = home;
    body.replaceChildren(...rows); s && (s.panel.scrollTop = 0);
  }
  const step = (draw) => { trail.push(draw); draw(); };
  function up() { if (trail.length < 2) return false; trail.pop(); trail[trail.length - 1](); return true; }
  const row = (lead, t, st, onclick, extra) => h('button.pickrow', { onclick }, lead, h('div.grow', h('div.card-title', t), st ? h('div.card-sub', st) : null), extra || icon('right', 'chev'));

  const productRow = ({ m, p }, withM) => row(thumb(m, p, 40), p.name, [withM ? m.name : null, p.category].filter(Boolean).join(' · '), () => openProduct(m, p), p.favorite ? h('span.star.on', icon('star')) : null);
  function home() {
    const q = input.value.trim();
    if (q) {
      const r = search(q);
      return show('Välj produkt', 'Sök, eller välj bland favoriter och tillverkare', true, r.length
        ? r.map(({ m, p, v }) => row(thumb(m, p, 40), fullName(p, v.name), [m.name, p.category].filter(Boolean).join(' · '), () => step(() => settings(m, p, v)), p.favorite ? h('span.star.on', icon('star')) : null))
        : [emptyState('Inget hittades', 'Prova med färre ord, t.ex. bara produktnamnet.')]);
    }
    const all = S.allProducts(), favs = all.filter(({ p }) => p.favorite).sort((a, b) => byName(a.p, b.p));
    const recent = S.prefs.recent.map((r) => ({ r, f: S.findProduct(r.productId) })).filter((x) => x.f && x.f.p.variants.some((v) => v.name === x.r.variant));
    show('Välj produkt', 'Sök, eller välj bland favoriter och tillverkare', true, [
      ...(favs.length ? [h('div.section', 'Favoriter'), ...favs.map((x) => productRow(x, true))] : []),
      ...(recent.length ? [h('div.section', 'Senast använda'), h('div.hscroll.chips', recent.map(({ r, f }) => h('button.chip', { onclick: () => step(() => settings(f.m, f.p, f.p.variants.find((v) => v.name === r.variant))) }, fullName(f.p, r.variant))))] : []),
      ...(S.getRegistry().manufacturers.length ? [h('div.section', 'Tillverkare')] : [emptyState('Inga produkter', 'De inbyggda produkterna kunde inte läsas in. Stäng appen helt och öppna den igen när telefonen har nät.')]),
      ...[...S.getRegistry().manufacturers].sort(byName).map((m) => row(brandTile(m), m.name, m.products.length === 1 ? '1 produkt' : `${m.products.length} produkter`, () => step(() => show(m.name, 'Välj produkt', false, [...m.products].sort(byName).map((p) => productRow({ m, p }, false)))))),
    ]);
  }
  function openProduct(m, p) {
    if (p.variants.length === 1) step(() => settings(m, p, p.variants[0]));
    else step(() => show(p.name, `${m.name} · välj storlek`, false, p.variants.length ? p.variants.map((v) => row(null, fullName(p, v.name), null, () => step(() => settings(m, p, v))))
      : [emptyState('Inga storlekar', 'Lägg till storlekar och K-faktorer på produkten.')]));
  }
  function settings(m, p, v) {
    const t = productTable(p.id, v.name), fixed = isFixed(t.rows);
    show(fullName(p, v.name), `${m.name} · välj inställning`, false, t.rows.length ? [
      h('div.card.table', t.rows.map((r) => h('button.trow', { class: r.interpolated ? 'interp' : '', onclick: () => { S.markRecent(p.id, v.name); s.close(); onPicked({ table: t, row: r, label: fixed ? '' : t.label(r) }); } },
        h('span.tpos', fixed ? 'Fast K-faktor' : t.label(r)), h('span.tk', 'k = ' + formatNumber(r.k, 2)), r.interpolated ? h('span.tag', 'uträknad') : null, icon('right', 'chev')))),
      t.rows.some((r) => r.interpolated) ? h('p.hint', 'Kursiva rader är uträknade mellan tillverkarens värden.') : '',
    ] : [emptyState('Inga inställningar', 'Lägg till inställningar och K-faktorer på produkten.')]);
  }

  input.addEventListener('input', home); // bara listan ritas om, inte sökrutan
  let s = null;
  s = sheet(h('div.picker', head, box, body), { onBack: up });
  s.panel.classList.add('tall');
  step(home);
}
