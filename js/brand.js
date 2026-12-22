// AIM-loggan och startskärmen.
import { LOGO_PATH, LOGO_VIEWBOX } from './logo.js';

const NS = 'http://www.w3.org/2000/svg';

/** Loggan som SVG. outline = mörk kontur runt (för toppkortet). */
export function logoSvg({ outline = false, color = '#F7C7DA' } = {}) {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', LOGO_VIEWBOX);
  s.setAttribute('class', 'logo');
  s.setAttribute('aria-label', 'AIM');
  const stroke = outline ? `<path d="${LOGO_PATH}" fill-rule="evenodd" fill="none" stroke="rgba(0,0,0,.85)" stroke-width="44" stroke-linejoin="round"/>` : '';
  s.innerHTML = stroke + `<path d="${LOGO_PATH}" fill-rule="evenodd" fill="${color}"/>`;
  return s;
}

/** Startskärmen: loggan ritas, luft drar förbi, glans och texten. Tryck för att hoppa förbi. */
export function playSplash() {
  return new Promise((resolve) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { resolve(); return; }
    const el = document.createElement('div');
    el.className = 'splash';
    el.innerHTML = `
      <div class="air a1"></div><div class="air a2"></div><div class="air a3"></div><div class="air a4"></div>
      <svg class="splash-logo" viewBox="${LOGO_VIEWBOX}">
        <defs>
          <linearGradient id="sh" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
          <clipPath id="cp"><path fill-rule="evenodd" d="${LOGO_PATH}"/></clipPath>
        </defs>
        <path class="s-outline" pathLength="1" d="${LOGO_PATH}"/>
        <path class="s-fill" fill-rule="evenodd" d="${LOGO_PATH}"/>
        <g clip-path="url(#cp)"><rect class="s-shine" x="0" y="-20" width="260" height="540" fill="url(#sh)" transform="skewX(-20)"/></g>
      </svg>
      <div class="splash-txt">Injustering</div>`;
    document.body.append(el);
    let done = false;
    const finish = () => {
      if (done) return; done = true;
      el.classList.add('out');
      setTimeout(() => el.remove(), 350);
      resolve();
    };
    el.addEventListener('pointerdown', finish);
    setTimeout(finish, 2300);
  });
}
