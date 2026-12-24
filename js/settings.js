// Inställningar, säkerhetskopia och Om appen.
import { h, topBar, confirmBox, toast } from './ui.js';
import { prefs, setPref } from './store.js';
import { applyTheme, isDark, STYLES } from './theme.js';
import { logoSvg } from './brand.js';
import { exportFile, importFile } from './products.js';
import { saveBackup, readBackup, restoreBackup } from './backup.js';
import { dateStamp } from './share.js';
import { back } from './nav.js';
import { VERSION } from './version.js';

function seg(options, value, onPick) {
  const el = h('div.seg');
  const btns = options.map(([v, label], i) => h('button', { type: 'button', 'aria-pressed': String(v === value), class: v === value ? 'on' : '', onclick: () => { btns.forEach((b, j) => { b.classList.toggle('on', i === j); b.setAttribute('aria-pressed', String(i === j)); }); onPick(v); } }, label));
  el.append(...btns); return el;
}

/** Ett kort per tema med färgprov, namn och beskrivning. */
function stylePicker() {
  const el = h('div.styles', { role: 'radiogroup', 'aria-label': 'Tema' });
  const btns = STYLES.map((st) => h('button.stylecard', { type: 'button', role: 'radio', 'data-pick': st.id, onclick: () => { setPref('style', st.id); applyTheme(); mark(); } },
    h('span.swatch', { 'data-style': st.id, 'data-dark': isDark() ? '1' : '0', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
    h('span.grow', h('span.card-title', st.label), h('span.card-sub', st.description))));
  const mark = () => btns.forEach((b, i) => { const on = STYLES[i].id === prefs.style; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
  mark(); el.append(...btns); return el;
}

export function settingsScreen() {
  const fileIn = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => importFile(fileIn) });
  const keepOn = h('input', { type: 'checkbox', checked: prefs.keepScreenOn, onchange: () => setPref('keepScreenOn', keepOn.checked) });
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;

  const last = h('p.hint');
  const drawLast = () => { last.textContent = prefs.lastBackup ? `Senaste kopia: ${dateStamp(new Date(prefs.lastBackup))}` : 'Ingen kopia sparad ännu.'; };
  drawLast();
  const restoreIn = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => {
    const file = restoreIn.files[0]; restoreIn.value = ''; if (!file) return;
    let data;
    try { data = await readBackup(file); } catch (e) { toast(e.message); return; }
    const n = data.registry.manufacturers.reduce((a, m) => a + m.products.length, 0);
    const count = (k, one, many) => `${k} ${k === 1 ? one : many}`;
    confirmBox(`Kopian${data.exportedAt ? ` från ${dateStamp(new Date(data.exportedAt))}` : ''} innehåller ${count(n, 'produkt', 'produkter')}, ${count(data.work.projects.length, 'projekt', 'projekt')} och ${count(data.work.branches.length, 'gren', 'grenar')}. Allt som finns i appen nu ersätts. Det går inte att ångra.`, 'Ersätt allt', async () => {
      try { await restoreBackup(data); sessionStorage.setItem('aim-msg', 'Säkerhetskopian är återställd'); location.reload(); } catch { toast('Kunde inte återställa. Inget har ändrats.'); }
    }, { title: 'Återställ från säkerhetskopia?' });
  } });

  return {
    el: h('div.screen',
      topBar('Inställningar', { back: () => back('#/kalkylator') }),
      h('div.content.form',
        h('div.section', 'Tema'), stylePicker(),
        h('div.card.setcard',
          h('div.flabel', 'Ljust eller mörkt'),
          seg([['SYSTEM', 'Auto'], ['LIGHT', 'Ljust'], ['DARK', 'Mörkt']], prefs.mode, (v) => { setPref('mode', v); applyTheme(); })),
        h('div.section', 'Mätning'),
        h('div.card.setcard',
          h('div.flabel', 'Enhet för flöde'),
          seg([['LS', 'l/s'], ['M3H', 'm³/h']], prefs.unit, (v) => setPref('unit', v)),
          h('label.switchrow', h('div.grow', h('div.card-title', 'Håll skärmen tänd'), h('div.card-sub', 'I Kalkylatorn och när en gren är öppen')), keepOn, h('span.switch'))),
        h('div.section', 'Säkerhetskopia'),
        h('div.card.setcard',
          h('p.hint', 'Sparar alla produkter med bilder, projekt, rum och grenar i en fil. Spara den t.ex. i Filer eller skicka den till dig själv. iPhone kan rensa appens data om appen inte används på länge, så spara en kopia då och då.'),
          last,
          h('div.row2', h('button.btn', { onclick: async () => { try { if (await saveBackup()) drawLast(); } catch { toast('Kunde inte spara säkerhetskopian'); } } }, 'Spara kopia'), h('button.btn.tonal', { onclick: () => restoreIn.click() }, 'Återställ')), restoreIn),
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
