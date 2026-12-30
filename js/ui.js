// Små byggstenar för gränssnittet.

/** Skapar ett element: h('div.kort#id', {onclick}, barn...) */
export function h(tag, attrs, ...children) {
  const m = tag.match(/^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i);
  const el = document.createElement(m[1] || 'div');
  for (const part of (m[2] || '').match(/[.#][\w-]+/g) || []) {
    if (part[0] === '.') el.classList.add(part.slice(1)); else el.id = part.slice(1);
  }
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { children.unshift(attrs); attrs = null; }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'class') el.className += ' ' + v;
    else if (k in el && k !== 'list' && k !== 'type') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, children);
  return el;
}
function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

const P = {
  back: '<polyline points="15 18 9 12 15 6"/>',
  right: '<polyline points="9 18 15 12 9 6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  lock: '<rect x="4" y="11" width="16" height="11" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  unlock: '<rect x="4" y="11" width="16" height="11" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.8-1.3"/>',
  search: '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.2" y2="16.2"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  backspace: '<path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z"/><line x1="18" y1="9" x2="12" y2="15"/><line x1="12" y1="9" x2="18" y2="15"/>',
  calc: '<rect x="4" y="2" width="16" height="20" rx="2.5"/><rect x="7.5" y="5.5" width="9" height="4" rx="1"/><circle cx="8.5" cy="13.5" r=".6"/><circle cx="12" cy="13.5" r=".6"/><circle cx="15.5" cy="13.5" r=".6"/><circle cx="8.5" cy="17.5" r=".6"/><circle cx="12" cy="17.5" r=".6"/><circle cx="15.5" cy="17.5" r=".6"/>',
  box: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
  share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  air: '<path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 12h16a3 3 0 1 1-3 3"/><path d="M3 16h7"/>',
  square: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9h16M9 4v16" opacity=".5"/>',
  compress: '<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/>',
  fan: '<path d="M21 12a9 9 0 1 1-3-6.7"/><polyline points="21 3 21 9 15 9"/>',
  loop: '<path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
  thermo: '<path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/>',
  gauge: '<path d="M12 14l4-4"/><path d="M3.3 19a10 10 0 1 1 17.4 0"/>',
  bolt: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  balance: '<path d="M12 3v18M7 21h10M4 7h16"/><path d="M6 7l-3.5 7a3.6 3.6 0 0 0 7 0L6 7zM18 7l-3.5 7a3.6 3.6 0 0 0 7 0L18 7z"/>',
  list: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7 9h.01M7 12.5h.01M7 16h.01M11 9h6M11 12.5h6M11 16h6"/>',
  folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
  drag: '<circle cx="9" cy="6" r=".8"/><circle cx="15" cy="6" r=".8"/><circle cx="9" cy="12" r=".8"/><circle cx="15" cy="12" r=".8"/><circle cx="9" cy="18" r=".8"/><circle cx="15" cy="18" r=".8"/>',
  undo: '<polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/>',
  minus: '<line x1="5" y1="12" x2="19" y2="12"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  up: '<line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/>',
  down: '<line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/>',
  more2: '<polyline points="6 9 12 15 18 9"/>',
  into: '<line x1="6" y1="6" x2="18" y2="18"/><polyline points="18 8 18 18 8 18"/>',
  out: '<line x1="6" y1="18" x2="18" y2="6"/><polyline points="8 6 18 6 18 16"/>',
  bulb: '<path d="M9 18h6M10 22h4"/><path d="M15 14.5c.3-1.3 1-2 1.7-2.8A6 6 0 1 0 6.3 8c0 1.4.5 2.7 1.4 3.7.7.8 1.3 1.5 1.5 2.8z"/>',
  warn: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
};
export function icon(name, cls = '') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('class', 'ic ' + cls);
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = P[name] || '';
  return s;
}

export function iconButton(name, label, onclick, cls = '') {
  return h('button.iconbtn', { type: 'button', 'aria-label': label, title: label, onclick, class: cls }, icon(name));
}

/** Sidhuvud med titel, ev. tillbakaknapp och knappar till höger. titleEl visas i stället för titeln, som då bara läses upp. */
export function topBar(title, { back, actions = [], subtitle, titleEl } = {}) {
  return h('header.topbar',
    back ? iconButton('back', 'Tillbaka', back, 'back') : h('span.spacer'),
    h('div.titles', h('h1', { class: titleEl ? 'vh' : '' }, title), titleEl || null, subtitle ? h('div.sub', subtitle) : null),
    h('div.actions', actions),
  );
}

// ---------- Ark som glider upp underifrån ----------
const sheets = [];
export const sheetOpen = () => sheets.length > 0;
/** Ett svep bakåt stänger det översta arket. Returnerar false om inget ark är öppet. */
export function backInSheet() {
  const s = sheets[sheets.length - 1]; if (!s) return false;
  s.back(); return true;
}

/**
 * onBack: får gå ett steg bakåt inne i arket, returnerar true om den gjorde det.
 * dirty: returnerar true om det finns osparat, då frågar arket innan det stängs.
 */
export function sheet(content, { onClose, onBack, dirty, title } = {}) {
  const scrim = h('div.scrim');
  const grab = h('div.grab-area', h('div.grab'));
  const heading = title ? h('h2.sheet-title', title) : null;
  const panel = h('div.sheet', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title || 'Val' }, grab, heading, content);
  let closed = false;
  const close = () => {
    if (closed) return; closed = true;
    sheets.splice(sheets.indexOf(self), 1);
    if (panel.contains(document.activeElement)) document.activeElement.blur();
    panel.style.transform = '';
    panel.classList.remove('open'); scrim.classList.remove('open'); scrim.style.pointerEvents = 'none';
    setTimeout(() => { scrim.remove(); panel.remove(); onClose && onClose(); }, 260);
  };
  const ask = () => {
    if (dirty && dirty()) confirmBox('Du har inte sparat. Stänga ändå?', 'Stäng utan att spara', close, { cancel: 'Fortsätt skriva' });
    else close();
  };
  const self = { close, panel, back: () => { if (!(onBack && onBack())) ask(); } };
  sheets.push(self);
  document.querySelector('.toast:not(.withaction)')?.classList.remove('show'); // får inte skymma arket
  scrim.onclick = ask;
  document.body.append(scrim, panel);
  void panel.offsetWidth; // startläget måste ritas först, annars blir det ingen rörelse
  scrim.classList.add('open'); panel.classList.add('open');
  // Dra ned för att stänga. I ark med fält går det bara i överkanten, så att inget skrivet försvinner av misstag.
  let y0 = null;
  panel.addEventListener('touchstart', (e) => {
    const top = grab.contains(e.target) || (heading && heading.contains(e.target));
    y0 = top || (!dirty && panel.scrollTop <= 0 && !e.target.closest('input,textarea,select,.keypad')) ? e.touches[0].clientY : null;
  }, { passive: true });
  panel.addEventListener('touchmove', (e) => {
    if (y0 == null) return; const dy = e.touches[0].clientY - y0;
    if (dy > 0) panel.style.transform = `translateY(${dy}px)`;
  }, { passive: true });
  panel.addEventListener('touchend', (e) => {
    if (y0 == null) return; const dy = e.changedTouches[0].clientY - y0; y0 = null;
    panel.style.transform = '';
    if (dy > 90) ask();
  });
  panel.addEventListener('touchcancel', () => { y0 = null; panel.style.transform = ''; });
  return self;
}

/** Meny med val (ark). items: [{label, onclick, danger}]. Valet körs direkt i trycket, det kräver iPhone för dela-menyn och tangentbordet. */
export function menu(items, title) {
  const s = sheet(h('div.menu', items.filter(Boolean).map((it) => h('button.menuitem', {
    class: it.danger ? 'danger' : '', onclick: () => { s.close(); it.onclick(); },
  }, it.icon ? icon(it.icon) : null, it.label))), { title });
}

export function confirmBox(text, okLabel, onOk, { danger = true, title, cancel = 'Avbryt' } = {}) {
  const s = sheet(h('div.confirm',
    h('p', text),
    h('div.row2',
      h('button.btn.tonal', { onclick: () => s.close() }, cancel),
      h('button.btn', { class: danger ? 'danger' : '', onclick: () => { s.close(); onOk(); } }, okLabel)),
  ), { title });
}

export function promptBox(title, value, okLabel, onOk, placeholder = '') {
  const input = h('input.field', { value: value || '', placeholder, 'aria-label': placeholder || title, autocapitalize: 'sentences', autocomplete: 'off', enterkeyhint: 'done' });
  const s = sheet(h('form.confirm', {
    onsubmit: (e) => { e.preventDefault(); const v = input.value.trim(); if (v) { s.close(); onOk(v); } },
  }, input, h('div.row2', h('button.btn.tonal', { type: 'button', onclick: () => s.close() }, 'Avbryt'), h('button.btn', { type: 'submit' }, okLabel))), { title });
  // Direkt i trycket: iPhone öppnar bara tangentbordet då.
  input.focus({ preventScroll: true });
}

let toastTimer;
/** Kort meddelande. Med action blir det en knapp, t.ex. Ångra. */
export function toast(text, action, onAction) {
  let t = document.querySelector('.toast');
  if (!t) { t = h('div.toast', { role: 'status' }); document.body.append(t); }
  const hide = () => { t.classList.remove('show', 'withaction'); };
  t.replaceChildren(h('span.grow', text), action ? h('button.toast-btn', { onclick: () => { hide(); onAction(); } }, action) : '');
  t.classList.toggle('withaction', !!action); t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(hide, action ? 8000 : Math.max(2600, text.length * 60));
}

/** Sifferfält med etikett och enhet. sign = knapp för minus, som saknas på iPhones siffertangentbord. */
export function numberField(label, suffix, value = '', { sign = false, big = false, integer = false } = {}) {
  const input = h('input', { inputmode: integer ? 'numeric' : 'decimal', value, autocomplete: 'off', enterkeyhint: 'done' });
  const flip = sign ? h('button.signbtn', { type: 'button', 'aria-label': 'Byt tecken', onclick: () => {
    const v = input.value.replace(/^[±+]/, '').trim();
    input.value = /^[-−]/.test(v) ? v.slice(1) : '-' + v;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  } }, '±') : null;
  const el = h('div.nfield', { class: big ? 'big' : '' }, h('label.nlabel', label), h('div.ninput', flip, input, suffix ? h('span.suffix', suffix) : null));
  input.id = 'f' + (++fieldNo); el.firstChild.htmlFor = input.id;
  return { el, input, get v() { return input.value; }, set v(x) { input.value = x; } };
}
let fieldNo = 0;
/** Textfält med etikett. */
export function textField(label, value = '', attrs = {}, tag = 'input') {
  const input = h(tag + '.field', { value, autocomplete: 'off', autocapitalize: 'sentences', ...attrs });
  return { el: h('label.fgroup', h('span.flabel', label), input), input, get v() { return input.value; }, set v(x) { input.value = x; } };
}

/** Text med svart kontur (för text över spirokanalen). */
export const outlined = (tag, text) => h(tag + '.outlined', { 'data-text': text }, text);

export function emptyState(title, text, actionLabel, onAction) {
  return h('div.empty', h('div.empty-title', title), h('p', text), actionLabel ? h('button.btn', { onclick: onAction }, actionLabel) : null);
}
