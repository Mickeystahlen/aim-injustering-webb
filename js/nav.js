// Navigering. Varje sida får ett nummer i historiken, så att Tillbaka i appen alltid går till rätt sida
// även när man har bytt flik emellan.
const KEY = 'aim-nav';
let trail = [];   // [{ h: hash, tab: true om man kom hit genom att byta flik }]
let cur = 0;
let onRoute = () => {};
let shown = null; // hash som visas just nu

try { trail = JSON.parse(sessionStorage.getItem(KEY)) || []; } catch { trail = []; }
const remember = () => { try { sessionStorage.setItem(KEY, JSON.stringify(trail)); } catch { /* fullt */ } };
const indexOfState = () => (history.state && history.state.idx != null ? history.state.idx : null);
function show() { trail[cur] = { ...(trail[cur] || {}), h: location.hash }; remember(); shown = location.hash; onRoute(shown); }

/**
 * Anropas en gång vid start. route(hash) ritar sidan. intercept() får stoppa ett steg bakåt
 * (öppet ark eller osparade ändringar) genom att returnera true.
 */
export function startNav(route, { intercept }) {
  onRoute = route;
  window.addEventListener('popstate', () => {
    let to = indexOfState();
    if (to == null) { // första sidan, eller en adress som skrivits in för hand
      if (location.hash === shown && cur === 0) return;
      to = trail[0] && trail[0].h === location.hash ? 0 : cur + 1;
      if (to) { trail.length = to; trail[to] = { h: location.hash }; }
    }
    if (to < cur && intercept()) {
      const entry = trail[cur] || { h: shown };
      trail.length = to + 1; trail[to + 1] = entry; cur = to + 1;
      history.pushState({ idx: cur }, '', shown); remember();
      return;
    }
    cur = to; show();
  });
  cur = indexOfState() ?? 0;
  if (cur === 0 && !(trail[0] && trail[0].h === location.hash)) trail = [];
  show();
}

function push(hash, tab) {
  if (location.hash === hash) return;
  cur += 1; trail.length = cur; trail[cur] = { h: hash, tab };
  history.pushState({ idx: cur }, '', hash); show();
}
export const go = (hash) => push(hash, false);
export const goTab = (hash) => push(hash, true);

/** Byter ut sidan utan att lägga till ett steg i historiken. */
export function replace(hash) { history.replaceState({ idx: cur }, '', hash); show(); }

/** Tillbaka i appen. parent används när det inte finns någon sida före i samma flik. */
export function back(parent) {
  if (cur > 0 && trail[cur] && !trail[cur].tab) history.back(); else replace(parent);
}

/** Lämna något som har tagits bort: hoppa förbi alla sidor som visade det. */
export function leave(id, fallback) {
  for (let j = cur; j > 0 && trail[j] && !trail[j].tab; j--) {
    if (trail[j - 1] && !trail[j - 1].h.includes(id)) { history.go(j - 1 - cur); return; }
  }
  replace(fallback);
}
