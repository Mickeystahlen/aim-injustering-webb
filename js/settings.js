// Inställningar och Om appen.
import { h, topBar } from './ui.js';
import { prefs, setPref } from './store.js';
import { applyTheme } from './theme.js';
import { logoSvg } from './brand.js';
import { exportFile, importFile } from './products.js';
import { VERSION } from './version.js';

function seg(options, value, onPick) {
  const el = h('div.seg');
  const btns = options.map(([v, label]) => h('button', { type: 'button', class: v === value ? 'on' : '', onclick: () => { btns.forEach((b) => b.classList.remove('on')); btns[options.findIndex((o) => o[0] === v)].classList.add('on'); onPick(v); } }, label));
  el.append(...btns); return el;
}

export function settingsScreen() {
  const fileIn = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => importFile(fileIn) });
  const keepOn = h('input', { type: 'checkbox', checked: prefs.keepScreenOn, onchange: () => setPref('keepScreenOn', keepOn.checked) });
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  return {
    el: h('div.screen',
      topBar('Inställningar', { back: () => history.back() }),
      h('div.content.form',
        h('div.section', 'Utseende'),
        h('div.card.setcard',
          h('div.flabel', 'Tema'),
          seg([['SOFT', 'Mjuk'], ['PRECISION', 'Teknisk'], ['CONTRAST', 'Högkontrast']], prefs.style, (v) => { setPref('style', v); applyTheme(); }),
          h('div.flabel', 'Ljust eller mörkt'),
          seg([['SYSTEM', 'Auto'], ['LIGHT', 'Ljust'], ['DARK', 'Mörkt']], prefs.mode, (v) => { setPref('mode', v); applyTheme(); })),
        h('div.section', 'Mätning'),
        h('div.card.setcard',
          h('div.flabel', 'Enhet för flöde'),
          seg([['LS', 'l/s'], ['M3H', 'm³/h']], prefs.unit, (v) => setPref('unit', v)),
          h('label.switchrow', h('div.grow', h('div.card-title', 'Håll skärmen tänd'), h('div.card-sub', 'I Kalkylatorn, så att skärmen inte släcks medan du mäter.')), keepOn, h('span.switch'))),
        h('div.section', 'Produktregistret'),
        h('div.card.setcard',
          h('p.hint', 'Dela registret som fil, till exempel till en kollega eller till Android-appen. Samma fil kan läsas in här.'),
          h('div.row2', h('button.btn.tonal', { onclick: exportFile }, 'Dela'), h('button.btn.tonal', { onclick: () => fileIn.click() }, 'Importera')), fileIn),
        !standalone ? h('div.card.setcard.install',
          h('div.card-title', 'Lägg appen på hemskärmen'),
          h('p.hint', 'Tryck på Dela-knappen (fyrkanten med pil upp) i Safari eller Chrome och välj "Lägg till på hemskärmen". Då öppnas appen i helskärm och fungerar utan nät.')) : null,
        h('div.section', 'Om appen'),
        h('div.card.about', h('div.about-logo', logoSvg()), h('div.card-title', 'AIM Injustering'), h('div.card-sub', `Webbversion ${VERSION} · AIM Servicepartner AB`),
          h('p.hint', 'Allt du lägger in sparas bara i den här telefonen.'))),
    ),
  };
}
