// Gör att appen fungerar utan nät. Höj CACHE vid varje ny version.
const CACHE = 'aim-injustering-0.7.1';
const FILES = ['./', 'index.html', 'css/app.css', 'manifest.webmanifest', 'data/produkter.json',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['advice', 'app', 'backup-format', 'backup', 'balance', 'brand', 'calc', 'csv', 'duct', 'images', 'keyboard', 'logo', 'math', 'nav', 'picker',
    'products', 'proportional', 'protocol', 'settings', 'share', 'store', 'table', 'theme', 'tools', 'ui', 'version', 'work'].map((f) => `js/${f}.js`)];
// Produktbilder och loggor (se js/images.js). Mapp: filer utan .webp.
const PICTURES = ['bilder/loggor/flaktgroup.svg', ...Object.entries({
  acticon: 'cyklotec filterhus kondens tilluft',
  'bevent-rasch': 'brmr brrm fidi line linei rino rinoi',
  climecon: 'cleanmaster line linei mistmaster rino rinoi standardplus',
  ekovent: 'eko-si',
  'ets-nord': 'dek den dep dez dkz doz drz dse dsk dsp dss dvp dvs hr hu kri ldc ldw ltf rsp rsv sfu skdm',
  flaktgroup: 'aries-1 artx atlas-1 atlas-3 atlas-5 atlas-7 attd atts byba ctvb ctvk ehc fvef gpdb gpdf iris kgeb '
    + 'kger kso ksof ksom ksos ksov kti kts ne nk sti stqa tg tge vel vst',
  franke: '1221a 1221b 602 692 722 782',
  fresh: 'tfp',
  halton: 'bdr bos box cabeamrec cbh cbq chb cmw dcs eva hfb hfs jds jth ksr kvf kvl kvv kwf mlc moc msb msd pda pdf '
    + 'pra prl r6b r6w re6 ree reo rew rxp sll tcv tlb tld trh tri ula urh uvf vhb vpr',
  inventiair: 'longus',
  jeven: 'turbo',
  klimatbyran: 'ac bdv brd brg dcr dh dr drt dxr e5 freeair kbi-iris klk kv kvp nxf pet pli premiair ra ted tsk zmc',
  lindab: 'dcs dr24 fmu gs23 kdpf ki kir kpf kpt ksu ku kvb kvg lcs nr19 ns19 pcs pr1 ps1 rs14 shh vttb vvtk',
  loggor: 'acticon bevent-rasch climecon cylinda ets-nord franke fresh halton inventiair jeven klimatbyran komfovent lindab '
    + 'ostberg swegon systemair thermex tovenco trox ziehl-abegg',
  swegon: 'alg cbe cdd cdk cdr ckd ckp colibri-cc colibri-ceiling-vf colibri-cr colibri-free colibri-wall crm-1 crm-5 '
    + 'dbc dcp dhc dir domo dpg dri dvc eagle-cc eagle-cr eagle-free eagle-single eagle-wall eiv exf exp-free '
    + 'falcon-ceiling grc grl gth hawk-ceiling ibis-control kite-cc kite-cr kite-free lockzone-base lockzone-ceiling '
    + 'lockzone-ceiling-vf lockzone-wall lpa pelican-ceiling pelican-ceiling-e pelican-ceiling-hf pelican-wall '
    + 'react-v-react-m-cirkul-r react-v-react-m-rektangul-r roc roe-exc row sdw siri sry swan swift-ceiling '
    + 'vireo-ceiling',
  systemair: 'balance-e balance-s bor-c bor-r cap-c cap-f-n dvc dvg eff geniox konika mub-cav tef-s tfc tff tsf-f tso-f '
    + 'tsp tsr tst vvkr-f',
  thermex: 'airlink',
  trox: 'auraflex did-e2 did614 dso iris jbv leo leo-c lov-a lov-r orion-atv orion-lov orion-opus orion-ptv rfd siv-1 '
    + 'siv-2 siv-innfelt tellus-lov tellus-opus tlg-g tlg-lov tlh tlk tub upk vpd',
  'ziehl-abegg': 'c-atex c-reihe cpro vpro zabluefin zapilot zavblue zavblue2',
}).flatMap(([dir, files]) => files.split(' ').map((f) => `bilder/${dir}/${f}.webp`))];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))
    // Bilderna är många: en som inte går att hämta får inte stoppa uppdateringen, och oförändrade laddas inte ner igen.
    .then(() => Promise.allSettled(PICTURES.map((f) => c.add(new Request(f, { cache: 'no-cache' })))))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('aim-injustering-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request).then((n) => {
    if (n.ok && PICTURES.some((f) => e.request.url.endsWith(`/${f}`))) c.put(e.request, n.clone()); // bild som saknades vid installationen
    return n;
  }))));
});
