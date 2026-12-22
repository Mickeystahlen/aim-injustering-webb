// Produktregistret: tillverkare, produkter, storlekar och inställningar med K-faktorer.
import { h, icon, iconButton, topBar, sheet, menu, confirmBox, promptBox, toast, emptyState } from './ui.js';
import { AirMath, Units, fromLs, toLs, parseNumber, formatNumber, expand, formatPosition } from './math.js';
import * as S from './store.js';
import { keypad, appendKey } from './calc.js';

const collator = new Intl.Collator('sv', { numeric: true, sensitivity: 'base' });
const byName = (a, b) => collator.compare(a.name, b.name);

function initials(name) {
  const w = name.replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/);
  return (w.length > 1 ? w[0][0] + w[1][0] : name.slice(0, 2)).toUpperCase();
}
function thumb(p, size = 44) {
  if (p.image) return h('img.thumb', { src: p.image, alt: '', style: { width: size + 'px', height: size + 'px' } });
  return h('div.thumb.noimg', { style: { width: size + 'px', height: size + 'px' } }, icon('air'));
}
/** "GPDF" + "GPDF-125" blir "GPDF-125", men "CDD" + "125" blir "CDD 125". */
const fullName = (p, v) => (!v || v === p.name ? p.name : v.toLowerCase().startsWith(p.name.toLowerCase()) ? v : `${p.name} ${v}`);
const isSigned = (p) => p.variants.some((v) => v.settings.some((s) => s.position < 0));

function productRow(m, p, { showManufacturer = false, onChange } = {}) {
  const star = h('button.star', {
    'aria-label': p.favorite ? 'Ta bort favorit' : 'Gör till favorit', class: p.favorite ? 'on' : '',
    onclick: (e) => { e.stopPropagation(); S.toggleFavorite(p.id); star.classList.toggle('on', p.favorite); onChange && onChange(); },
  }, icon('star'));
  const sizes = p.variants.length;
  return h('div.card.prow', { onclick: () => (location.hash = '#/produkt/' + p.id) },
    thumb(p),
    h('div.grow',
      h('div.card-title', p.name),
      h('div.card-sub', [showManufacturer ? m.name : null, p.category || null, sizes > 1 ? `${sizes} storlekar` : null].filter(Boolean).join(' · '))),
    star);
}

function matches(m, p, tokens) {
  const hay = (m.name + ' ' + p.name + ' ' + (p.category || '') + ' ' + p.variants.map((v) => v.name).join(' ')).toLowerCase();
  return tokens.every((t) => hay.includes(t));
}

// ---------- Produkter (startsida) ----------
export function productsScreen() {
  const reg = S.getRegistry();
  const list = h('div.results-list');
  const input = h('input.search', { type: 'search', placeholder: 'Sök don, t.ex. GPDF eller 125', autocomplete: 'off', value: sessionStorage.getItem('aim-q') || '' });
  const searchBox = h('div.searchbox', icon('search'), input);

  function render() {
    const q = input.value.trim().toLowerCase();
    sessionStorage.setItem('aim-q', input.value);
    list.replaceChildren();
    if (!reg.manufacturers.length) {
      searchBox.hidden = true;
      list.append(emptyState('Bygg upp ditt produktregister', 'Lägg till en tillverkare och sedan produkter med inställningar och K-faktorer, eller importera en fil.', 'Lägg till tillverkare', addManufacturer));
      return;
    }
    searchBox.hidden = false;
    if (q) {
      const tokens = q.split(/\s+/);
      const found = S.allProducts().filter(({ m, p }) => matches(m, p, tokens)).sort((a, b) => byName(a.p, b.p)).slice(0, 80);
      list.append(h('div.section', found.length ? 'Träffar' : 'Inga träffar'), ...found.map(({ m, p }) => productRow(m, p, { showManufacturer: true })));
      return;
    }
    const favs = S.allProducts().filter(({ p }) => p.favorite).sort((a, b) => byName(a.p, b.p));
    if (favs.length) {
      list.append(h('div.section', 'Favoriter'), h('div.hscroll', favs.map(({ m, p }) => h('button.favcard', { onclick: () => (location.hash = '#/produkt/' + p.id) },
        h('div.favimg', thumb(p, 120), h('span.favstar', icon('star'))), h('div.card-title', p.name), h('div.card-sub', m.name)))));
    }
    const recent = S.prefs.recent.map((r) => ({ r, f: S.findProduct(r.productId) })).filter((x) => x.f);
    if (recent.length) {
      list.append(h('div.section', 'Senast använda'), h('div.hscroll.chips', recent.map(({ r, f }) => h('button.chip', {
        onclick: () => (location.hash = '#/produkt/' + f.p.id + '?v=' + encodeURIComponent(r.variant)),
      }, fullName(f.p, r.variant)))));
    }
    list.append(h('div.section', 'Tillverkare'));
    [...reg.manufacturers].sort(byName).forEach((m, i) => list.append(h('button.card.mrow', { style: { animationDelay: Math.min(i, 8) * 30 + 'ms' }, onclick: () => (location.hash = '#/tillverkare/' + m.id) },
      h('div.avatar', initials(m.name)),
      h('div.grow', h('div.card-title', m.name), h('div.card-sub', m.products.length === 1 ? '1 produkt' : `${m.products.length} produkter`)),
      icon('right', 'chev'))));
  }
  function addManufacturer() { promptBox('Ny tillverkare', '', 'Lägg till', (n) => { if (S.manufacturerByName(n)) toast('Den tillverkaren finns redan'); else S.addManufacturer(n); render(); }, 'Namn'); }
  input.addEventListener('input', render);
  render();

  const fileIn = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => importFile(fileIn, render) });
  const el = h('div.screen',
    topBar('Produkter', {
      actions: [iconButton('more', 'Mer', () => menu([
        { label: 'Ny tillverkare', icon: 'plus', onclick: addManufacturer },
        { label: 'Importera från fil', icon: 'download', onclick: () => fileIn.click() },
        { label: 'Dela produktregistret', icon: 'share', onclick: exportFile },
      ])), iconButton('gear', 'Inställningar', () => (location.hash = '#/installningar'))],
    }),
    // Sökrutan ligger utanför listan som ritas om, annars tappar den fokus och tangentbordet stängs.
    h('div.content.list', searchBox, list), fileIn,
    h('button.fab', { onclick: addManufacturer }, icon('plus'), 'Ny tillverkare'));
  return { el };
}

export function importFile(fileIn, after) {
  const file = fileIn.files[0]; fileIn.value = '';
  if (!file) return;
  file.text().then((t) => {
    const r = S.importRegistry(JSON.parse(t));
    toast(`Klart: ${r.created} nya och ${r.updated} uppdaterade produkter`);
    after && after();
  }).catch((e) => toast(e.message && e.message.startsWith('Filen') ? e.message : 'Filen är inte ett produktregister från AIM Injustering'));
}

export async function exportFile() {
  const data = JSON.stringify(S.exportRegistry());
  const name = `AIM-produktregister-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([data], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'AIM produktregister' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = h('a', { href: URL.createObjectURL(file), download: name });
  document.body.append(a); a.click(); a.remove();
}

// ---------- En tillverkare ----------
export function manufacturerScreen({ id }) {
  const m = S.findManufacturer(id);
  if (!m) return notFound();
  const list = h('div.content.list');
  function render() {
    list.replaceChildren();
    if (!m.products.length) { list.append(emptyState('Inga produkter ännu', 'Lägg till den första produkten för ' + m.name + '.', 'Ny produkt', () => (location.hash = '#/ny-produkt/' + m.id))); return; }
    const groups = {};
    [...m.products].sort(byName).forEach((p) => (groups[p.category || 'Övrigt'] ||= []).push(p));
    for (const cat of Object.keys(groups).sort(collator.compare)) {
      list.append(h('div.section', cat), ...groups[cat].map((p) => productRow(m, p)));
    }
  }
  render();
  const bar = topBar(m.name, {
    back: () => history.back(),
    actions: [iconButton('more', 'Mer', () => menu([
      { label: 'Ny produkt', icon: 'plus', onclick: () => (location.hash = '#/ny-produkt/' + m.id) },
      { label: 'Byt namn', onclick: () => promptBox('Byt namn', m.name, 'Spara', (n) => { m.name = n; S.save(); bar.querySelector('h1').textContent = n; }) },
      { label: 'Ta bort tillverkare', icon: 'trash', danger: true, onclick: () => confirmBox(`Ta bort ${m.name} och alla dess ${m.products.length} produkter?`, 'Ta bort', () => { S.deleteManufacturer(m.id); history.back(); }) },
    ]))],
  });
  return { el: h('div.screen', bar, list, h('button.fab', { onclick: () => (location.hash = '#/ny-produkt/' + m.id) }, icon('plus'), 'Ny produkt')) };
}

function notFound() {
  return { el: h('div.screen', topBar('Hittades inte', { back: () => history.back() }), h('div.content', emptyState('Produkten finns inte längre', 'Den kan ha tagits bort.', 'Till Produkter', () => (location.hash = '#/produkter')))) };
}

// ---------- En produkt (låst vy) ----------
export function productScreen({ id, query }) {
  const f = S.findProduct(id);
  if (!f) return notFound();
  const { m, p } = f;
  const signed = isSigned(p);
  let vi = Math.max(0, p.variants.findIndex((v) => v.name === query.get('v')));
  const content = h('div.content.list');

  function render() {
    content.replaceChildren();
    const head = h('div.phead', p.image ? h('img.pimg', { src: p.image, alt: '' }) : null,
      h('div.grow', h('div.card-sub', [m.name, p.category].filter(Boolean).join(' · '))));
    content.append(head);
    if (p.variants.length > 1) {
      content.append(h('div.section', 'Storlek eller modell'), h('div.hscroll.chips', p.variants.map((v, i) => h('button.chip', {
        class: i === vi ? 'on' : '', onclick: () => { vi = i; render(); },
      }, v.name))));
    }
    const v = p.variants[vi];
    if (!v || !v.settings.length) {
      content.append(h('p.hint', 'Inga inställningar inlagda ännu. Lås upp för att lägga till.'));
    } else {
      const rows = expand(v.settings, p.step);
      const fixed = rows.length === 1 && Math.abs(rows[0].position) < 1e-9;
      content.append(h('div.section', fixed ? 'K-faktor' : 'Inställningar · tryck för att räkna'),
        h('div.card.table', rows.map((r) => h('button.trow', { class: r.interpolated ? 'interp' : '', onclick: () => quickCalc(p, v, r, signed, fixed) },
          h('span.tpos', fixed ? (v.name || 'Fast') : formatPosition(r.position, signed)),
          h('span.tk', 'k = ' + formatNumber(r.k, 2)),
          r.interpolated ? h('span.tag', 'uträknad') : h('span.tag'),
          icon('right', 'chev')))));
      if (rows.some((r) => r.interpolated)) content.append(h('p.hint', 'Kursiva rader är uträknade mellan tillverkarens värden.'));
    }
    if (p.note) content.append(h('div.card.note', h('div.note-title', 'Anteckning'), h('p', p.note)));
  }
  render();
  const star = iconButton('star', 'Favorit', () => { S.toggleFavorite(p.id); star.classList.toggle('on', p.favorite); }, 'star' + (p.favorite ? ' on' : ''));
  return {
    el: h('div.screen',
      topBar(p.name, { back: () => history.back(), actions: [star, iconButton('lock', 'Lås upp för att redigera', () => (location.hash = '#/redigera/' + p.id))] }),
      content),
  };
}

/** Liten räknare som glider upp med K-faktorn ifylld. */
function quickCalc(p, v, row, signed, fixed) {
  S.markRecent(p.id, v.name);
  const unit = Units[S.prefs.unit] || Units.LS;
  const k = row.k;
  let pressure = '', flow = '', active = 'P', computed = null, fresh = true;
  const title = `${fullName(p, v.name)}${fixed ? '' : ', läge ' + formatPosition(row.position, signed)}`;
  const tile = (f, label, u) => {
    const val = h('div.tile-value'), sub = h('div.tile-sub');
    const t = h('button.tile.small', { onclick: () => { active = f; fresh = true; draw(); } }, h('div.tile-label', label), val, sub);
    return { t, val, sub, u };
  };
  const tp = tile('P', 'Tryck', 'Pa'), tq = tile('Q', 'Flöde', unit.label);
  function recompute() {
    if (active === 'P') { const pp = parseNumber(pressure); flow = pp != null && pp >= 0 ? formatNumber(fromLs(unit, AirMath.flow(k, pp)), 1) : ''; computed = 'Q'; }
    else { const q = parseNumber(flow); pressure = q != null && k > 0 ? formatNumber(AirMath.pressure(toLs(unit, q), k), 1) : ''; computed = 'P'; }
  }
  function edit(fn) {
    const cur = fresh ? '' : (active === 'P' ? pressure : flow);
    const next = fn(cur);
    if (active === 'P') pressure = next; else flow = next;
    fresh = false; recompute(); draw();
  }
  function draw() {
    for (const [t, f, val] of [[tp, 'P', pressure], [tq, 'Q', flow]]) {
      t.t.classList.toggle('active', active === f); t.t.classList.toggle('computed', computed === f);
      t.val.textContent = val || '–'; t.val.classList.toggle('novalue', !val);
      t.sub.textContent = computed === f ? t.u + ' · uträknat' : t.u;
    }
  }
  draw();
  const s = sheet(h('div.quick',
    h('div.quick-k', 'k = ' + formatNumber(k, 3)),
    h('div.tiles.two', tp.t, tq.t),
    keypad((c) => edit((cur) => appendKey(cur, c)), () => edit((cur) => cur.slice(0, -1)), () => edit(() => '')),
    h('button.textbtn', { onclick: () => { s.close(); location.hash = `#/kalkylator?k=${k}&t=${encodeURIComponent(title)}`; } }, 'Öppna i kalkylatorn'),
  ), { title });
}

// ---------- Redigera / ny produkt ----------
export function editScreen({ id, manufacturerId }) {
  const existing = id ? S.findProduct(id) : null;
  if (id && !existing) return notFound();
  const draft = existing ? JSON.parse(JSON.stringify(existing.p)) : { id: S.uid(), name: '', category: '', step: 1, note: '', image: null, favorite: false, variants: [{ name: '', settings: [{ position: 0, k: NaN }] }] };
  let mId = existing ? existing.m.id : manufacturerId;
  const reg = S.getRegistry();
  const cats = [...new Set(S.allProducts().map(({ p }) => p.category).filter(Boolean))].sort(collator.compare);

  const name = h('input.field', { value: draft.name, placeholder: 'T.ex. GPDF', autocapitalize: 'characters' });
  const mSel = h('select.field', [...reg.manufacturers].sort(byName).map((m) => h('option', { value: m.id, selected: m.id === mId }, m.name)), h('option', { value: '__new' }, 'Ny tillverkare …'));
  mSel.onchange = () => {
    if (mSel.value !== '__new') { mId = mSel.value; return; }
    promptBox('Ny tillverkare', '', 'Lägg till', (n) => {
      const m = S.manufacturerByName(n) || S.addManufacturer(n);
      mId = m.id; mSel.prepend(h('option', { value: m.id }, m.name)); mSel.value = m.id;
    });
    mSel.value = mId || '';
  };
  const cat = h('input.field', { value: draft.category, placeholder: 'T.ex. Tilluftsdon', list: 'cats' });
  const catList = h('datalist#cats', cats.map((c) => h('option', { value: c })));
  const step = h('input.field', { value: formatNumber(draft.step, 3), inputmode: 'decimal' });
  const note = h('textarea.field', { rows: 3, placeholder: 'T.ex. var trycket mäts' }, draft.note);
  const imgBox = h('div.imgbox');
  const camIn = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => loadImage(camIn) });
  function drawImg() {
    imgBox.replaceChildren(draft.image ? h('img.pimg', { src: draft.image }) : h('div.thumb.noimg.big', icon('camera')),
      h('div.imgbtns', h('button.btn.tonal', { type: 'button', onclick: () => camIn.click() }, icon('camera'), draft.image ? 'Byt bild' : 'Lägg till bild'),
        draft.image ? h('button.btn.tonal', { type: 'button', onclick: () => { draft.image = null; drawImg(); } }, 'Ta bort bild') : null));
  }
  function loadImage(input) {
    const file = input.files[0]; input.value = ''; if (!file) return;
    const img = new Image();
    img.onload = () => {
      const max = 900, sc = Math.min(1, max / Math.max(img.width, img.height));
      const c = h('canvas', { width: Math.round(img.width * sc), height: Math.round(img.height * sc) });
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      draft.image = c.toDataURL('image/jpeg', 0.82); URL.revokeObjectURL(img.src); drawImg();
    };
    img.src = URL.createObjectURL(file);
  }
  drawImg();

  const variantsBox = h('div');
  function drawVariants() {
    variantsBox.replaceChildren(...draft.variants.map((v, vi) => {
      const vname = h('input.field', { value: v.name, placeholder: 'T.ex. 125', oninput: (e) => { v.name = e.target.value; } });
      const rows = h('div.srows', v.settings.map((s, si) => {
        const posIn = h('input.field.num', { value: Number.isFinite(s.position) ? formatNumber(s.position, 3) : '', inputmode: 'decimal', placeholder: 'Läge',
          oninput: (e) => { s.position = parseNumber(e.target.value); } });
        const sign = h('button.signbtn', { type: 'button', 'aria-label': 'Byt tecken', onclick: () => {
          const val = parseNumber(posIn.value); if (val == null) { posIn.value = '-'; return; }
          s.position = -val; posIn.value = formatNumber(s.position, 3);
        } }, '±');
        const kIn = h('input.field.num', { value: Number.isFinite(s.k) ? formatNumber(s.k, 3) : '', inputmode: 'decimal', placeholder: 'K-faktor',
          oninput: (e) => { s.k = parseNumber(e.target.value); } });
        return h('div.srow', sign, posIn, h('span.eq', 'k ='), kIn,
          iconButton('close', 'Ta bort inställning', () => { v.settings.splice(si, 1); drawVariants(); }));
      }));
      return h('div.card.vcard',
        h('div.vhead', h('label.flabel', 'Storlek eller modell'), draft.variants.length > 1 ? h('button.textbtn.danger', { type: 'button', onclick: () => { draft.variants.splice(vi, 1); drawVariants(); } }, 'Ta bort storlek') : null),
        vname,
        h('div.flabel', 'Inställning och K-faktor'), rows,
        h('button.btn.tonal', { type: 'button', onclick: () => { const last = v.settings[v.settings.length - 1]; v.settings.push({ position: last && Number.isFinite(last.position) ? last.position + 1 : 0, k: NaN }); drawVariants(); } }, icon('plus'), 'Inställning'));
    }));
  }
  drawVariants();

  function save() {
    const n = name.value.trim();
    if (!n) { toast('Skriv ett namn på produkten'); name.focus(); return; }
    if (!mId || !S.findManufacturer(mId)) { toast('Välj tillverkare'); return; }
    const stepV = parseNumber(step.value);
    const variants = draft.variants.map((v) => ({ name: v.name.trim(), settings: v.settings.filter((s) => Number.isFinite(s.position) && Number.isFinite(s.k) && s.k > 0) }))
      .filter((v) => v.name || v.settings.length);
    if (variants.length === 1 && !variants[0].name) variants[0].name = n;
    const p = Object.assign(existing ? existing.p : {}, draft, { name: n, category: cat.value.trim(), step: stepV > 0 ? stepV : 1, note: note.value.trim(), variants, edited: true });
    S.saveProduct(mId, p);
    toast('Sparad och låst');
    if (existing) history.back(); else location.replace('#/produkt/' + p.id);
  }

  const lbl = (t, el) => h('label.fgroup', h('span.flabel', t), el);
  const form = h('div.content.form',
    imgBox, camIn,
    lbl('Namn', name), lbl('Tillverkare', mSel), lbl('Kategori', cat), catList,
    lbl('Steg mellan inställningar', step), h('p.hint', 'Appen räknar ut K-faktorn för stegen mellan tillverkarens värden, t.ex. steg 1 ger −4, −3, −2 mellan −5 och ±0.'),
    h('div.section', 'Storlekar och inställningar'), variantsBox,
    h('button.btn.tonal', { type: 'button', onclick: () => { draft.variants.push({ name: '', settings: [{ position: 0, k: NaN }] }); drawVariants(); } }, icon('plus'), 'Lägg till storlek/modell'),
    lbl('Anteckning', note),
    h('button.btn.wide', { type: 'button', onclick: save }, icon('lock'), 'Spara och lås'));
  const actions = existing ? [iconButton('trash', 'Ta bort produkt', () => confirmBox(`Ta bort ${existing.p.name}?`, 'Ta bort', () => { S.deleteProduct(existing.p.id); location.replace('#/tillverkare/' + existing.m.id); }))] : [];
  return { el: h('div.screen', topBar(existing ? 'Redigera' : 'Ny produkt', { back: () => history.back(), actions }), form) };
}
