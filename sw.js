// Gör att appen fungerar utan nät. Höj CACHE vid varje ny version.
const CACHE = 'aim-injustering-0.3.0';
const FILES = ['./', 'index.html', 'css/app.css', 'manifest.webmanifest', 'data/produkter.json',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['advice', 'app', 'backup-format', 'backup', 'balance', 'brand', 'calc', 'csv', 'duct', 'keyboard', 'logo', 'math', 'nav', 'picker',
    'products', 'proportional', 'protocol', 'settings', 'share', 'store', 'table', 'theme', 'tools', 'ui', 'version', 'work'].map((f) => `js/${f}.js`)];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('aim-injustering-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
