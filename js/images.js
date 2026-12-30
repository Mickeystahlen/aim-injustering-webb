// Inbyggda produktbilder och loggor. Ligger som filer i bilder/ och sparas aldrig i registret:
// en egen bild på produkten går alltid före, och sparning och säkerhetskopior blir inte större.
const key = (t) => t.trim().toLowerCase();
const same = (names) => Object.fromEntries(names.map((n) => [key(n), key(n)]));

const LOGOS = { fläktgroup: 'flaktgroup.svg' };
/** Tillverkare -> mapp och vilken bildfil varje produkt använder. */
const IMAGES = {
  fläktgroup: {
    dir: 'flaktgroup',
    files: {
      ...same(['CTVB', 'CTVK', 'KTI', 'KTS', 'NE', 'STQA', 'STI', 'VST', 'BYBA', 'EHC', 'GPDF', 'GPDB', 'KGEB', 'KGER',
        'KSO', 'KSOF', 'KSOV', 'KSOM', 'KSOS', 'NK', 'VEL', 'TG', 'IRIS', 'ArtX', 'FVEF']),
      'tge + avs': 'tge', 'tge + sv2/usr': 'tge',
      'atlas-1/2 + attd': 'atlas-1', 'atlas-1/2 + atts': 'atlas-1', 'atlas-3/4 + attd': 'atlas-3', 'atlas-3/4 + atts': 'atlas-3',
      'atlas-5/6': 'atlas-5', 'atlas-7 + attd': 'atlas-7', 'atlas-7 + atts': 'atlas-7',
      'attd låda (k1)': 'attd', 'atts låda (k1)': 'atts', 'aries-1–4': 'aries-1',
    },
  },
};

export function builtInImage(manufacturer, product) {
  const m = IMAGES[key(manufacturer)], f = m && m.files[key(product)];
  return f ? `bilder/${m.dir}/${f}.webp` : null;
}
/** Bilden som ska visas: användarens egen om det finns en, annars den inbyggda. */
export const imageOf = (m, p) => p.image || (m && builtInImage(m.name, p.name));
export const logoOf = (m) => (LOGOS[key(m.name)] ? `bilder/loggor/${LOGOS[key(m.name)]}` : null);
/** Alla bildfiler, för testet av listan i sw.js. */
export const ALL_FILES = [...Object.values(LOGOS).map((f) => `bilder/loggor/${f}`),
  ...Object.values(IMAGES).flatMap((m) => [...new Set(Object.values(m.files))].map((f) => `bilder/${m.dir}/${f}.webp`))];
