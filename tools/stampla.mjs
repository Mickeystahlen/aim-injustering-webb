// Körs av Cloudflare vid varje publicering (se "build" i wrangler.jsonc).
// Lägger till ett fingeravtryck av appens filer i cachenamnet i sw.js. Då får alla den nya versionen
// även om någon har glömt att höja versionsnumret. Gör ingenting på den egna datorn.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const filer = (p) => (statSync(new URL(p, root)).isDirectory() ? readdirSync(new URL(p, root)).sort().flatMap((f) => filer(`${p}/${f}`)) : [p]);

if (!process.env.WORKERS_CI) console.log('Ingen stämpling: körs inte hos Cloudflare.');
else {
  const h = createHash('sha256');
  for (const f of ['index.html', 'manifest.webmanifest', 'sw.js', 'bilder', 'css', 'data', 'icons', 'js'].flatMap(filer)) h.update(f).update(readFileSync(new URL(f, root)));
  const sw = readFileSync(new URL('sw.js', root), 'utf8'), tag = h.digest('hex').slice(0, 10);
  const ny = sw.replace(/(const CACHE = 'aim-injustering-[\d.]+)'/, `$1-${tag}'`);
  if (ny === sw && !/-[0-9a-f]{10}'/.test(sw)) throw new Error('Hittar inte CACHE i sw.js');
  writeFileSync(new URL('sw.js', root), ny);
  console.log(ny.match(/const CACHE = .+/)[0]);
}
