// Inbyggda produktbilder och loggor. Ligger som filer i bilder/ och sparas aldrig i registret:
// en egen bild på produkten går alltid före, och sparning och säkerhetskopior blir inte större.
const key = (t) => t.trim().toLowerCase();
const same = (names) => Object.fromEntries(names.map((n) => [key(n), key(n)]));

// Tillverkare -> logga i bilder/loggor/.
const LOGOS = {
  'fläktgroup': 'flaktgroup.svg', 'systemair': 'systemair.webp', 'jeven': 'jeven.webp',
  'swegon': 'swegon.webp', 'halton': 'halton.webp', 'lindab': 'lindab.webp', 'trox': 'trox.webp',
  'ets nord': 'ets-nord.webp', 'klimatbyrån': 'klimatbyran.webp', 'climecon': 'climecon.webp',
  'bevent rasch': 'bevent-rasch.webp', 'inventiair': 'inventiair.webp', 'fresh': 'fresh.webp',
  'acticon': 'acticon.webp', 'tovenco': 'tovenco.webp', 'franke': 'franke.webp', 'cylinda': 'cylinda.webp',
  'komfovent': 'komfovent.webp', 'östberg': 'ostberg.webp', 'thermex': 'thermex.webp',
  'ziehl-abegg': 'ziehl-abegg.webp',
};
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

/** Tillverkare -> mapp och vilka produkter varje bildfil visar (samma namn som i data/produkter.json). */
const BY_FILE = {
  'klimatbyrån': ['klimatbyran', {
    dcr: 'DCR-TK', drt: 'DRT/DRT(I)-TK', pet: ['PET/PET(I)-TK', 'PET/PETI-FK', 'PET(I)-FK (2013)'], pli: 'PLI-TK',
    ra: 'RA/RA(I)-TK', dxr: ['DXR (version d)', 'DXR (version c)'], klk: ['KLKb tilluft', 'KLK frånluft'],
    ted: ['TED', 'TEDO', 'TED med mätnippel (2013)', 'TEDO med mätnippel (2013)'], tsk: 'TSK-TK', ac: 'AC-AL',
    bdv: 'BDV', brd: ['BRD-BRL-B', 'BRD(S) / BRL(S) (2013)'], brg: 'BRG-BRL-B',
    dh: ['DH-DLKR-B', 'DH-DLKR ovananslutning'], kv: ['KV-F', 'KV-E', 'KVe (2013)'], kvp: 'KVP', nxf: 'NXF',
    e5: ['E5-FLKR', 'E5-FLKR ovananslutning'], dr: 'DR-FLKR', freeair: 'FreeAir', premiair: 'PremiAir (per sida)',
    'kbi-iris': 'KBI-IRIS', zmc: 'ZMC (version b)',
  }],
  'jeven': ['jeven', {
    turbo: ['TurboSwing / UV-TurboSwing frånluft', 'JSI Turbo / UV-Turbo tilluft'],
  }],
  'swegon': ['swegon', {
    cbe: 'CBE', cdd: ['CDD tilluft', 'CDD frånluft'], cdk: 'CDK', cdr: ['CDR tilluft', 'CDR frånluft'], ckp: 'CKP',
    ckd: 'CKD', 'colibri-cc': ['COLIBRI CC tilluft', 'COLIBRI CC frånluft'],
    'colibri-cr': ['COLIBRI CR tilluft', 'COLIBRI CR frånluft'], 'colibri-ceiling-vf': 'COLIBRI Ceiling VF',
    'eagle-cc': ['EAGLE CC tilluft', 'EAGLE CC frånluft'], dpg: 'DPG',
    'eagle-cr': ['EAGLE CR tilluft', 'EAGLE CR frånluft'], 'eagle-single': 'EAGLE Single', eiv: 'EIV',
    'falcon-ceiling': 'FALCON Ceiling', grc: 'GRC', 'hawk-ceiling': ['HAWK Ceiling tilluft', 'HAWK Ceiling frånluft'],
    'kite-cr': ['KITE CR tilluft', 'KITE CR frånluft'], 'kite-cc': ['KITE CC tilluft', 'KITE CC frånluft'],
    'lockzone-base': 'LOCKZONE Base', 'lockzone-ceiling': ['LOCKZONE Ceiling tilluft', 'LOCKZONE Ceiling frånluft'],
    lpa: ['LPA tilluft', 'LPA frånluft'], 'lockzone-ceiling-vf': 'LOCKZONE Ceiling VF',
    'pelican-ceiling-e': 'PELICAN Ceiling frånluft', 'pelican-ceiling-hf': 'PELICAN Ceiling frånluft High Flow',
    'pelican-ceiling': 'PELICAN Ceiling tilluft',
    'swift-ceiling': ['SWIFT Ceiling tilluft', 'SWIFT Ceiling frånluft'], roc: ['ROC tilluft', 'ROC frånluft'],
    'vireo-ceiling': ['VIREO Ceiling tilluft', 'VIREO Ceiling frånluft'], 'colibri-wall': 'COLIBRI Wall',
    'eagle-wall': 'EAGLE Wall', 'lockzone-wall': 'LOCKZONE Wall', row: 'ROW', 'pelican-wall': 'PELICAN Wall',
    alg: ['ALG tilluft', 'ALG frånluft'], grl: 'GRL', gth: 'GTH',
    'eagle-free': ['EAGLE Free tilluft', 'EAGLE Free frånluft'],
    'colibri-free': ['COLIBRI Free tilluft', 'COLIBRI Free frånluft'], 'exp-free': 'EXP Free',
    'kite-free': ['KITE Free tilluft', 'KITE Free frånluft'], dbc: 'DBC', dhc: 'DHC', dcp: 'DCP', dvc: 'DVC',
    dir: 'DIR', dri: 'DRI', domo: 'DOMO', sdw: 'SDW', 'ibis-control': 'IBIS Control', 'roe-exc': 'ROE / EXC',
    exf: 'EXF', swan: ['SWAN tilluft', 'SWAN frånluft'], sry: 'SRY',
    'react-v-react-m-cirkul-r': 'REACT V / REACT M cirkulär',
    'react-v-react-m-rektangul-r': 'REACT V / REACT M rektangulär', siri: 'SIRI', 'crm-1': 'CRM 1', 'crm-5': 'CRM 5',
  }],
  'halton': ['halton', {
    sll: 'SLL / PLL', tlb: ['TLB tilluft', 'TLB frånluft'], vhb: 'VHB / VHD', tld: 'TLD',
    tcv: ['TCV / DRV tilluft', 'TCV frånluft'], dcs: ['DCS tilluft', 'DCS frånluft'], jth: 'JTH (Jaz)',
    jds: 'JDS (Jaz Conical VAV)', eva: 'EVA', tri: 'TRI / S', trh: 'TRH', pda: 'PDA', pdf: 'PDF', bdr: 'BDR',
    prl: 'PRL', ula: ['ULA tilluft', 'ULA frånluft'], urh: 'URH / FDV', bos: 'BOS', ree: 'REE (Rex Exposed)',
    re6: 'RE6 (Rex 600)', chb: 'CHB', cbh: 'CBH', rxp: 'RXP (Rex Expander)', pra: 'PRA', msd: 'MSD', box: 'BOX',
    moc: 'MOC (Max One Circular)', msb: 'MSB (Max Slim Box)', mlc: 'MLC', hfb: 'HFB', hfs: 'HFS/A', vpr: 'VPR (Vita)',
    reo: 'REO (Rex)', rew: 'REW (Rex)', r6w: 'R6W (Rex)', cbq: 'CBQ', cabeamrec: 'CaBeam REC',
    kvf: 'KVF/KVI frånluft', kvl: 'KVL/KSK frånluft', uvf: ['UVF/UVI frånluft', 'KVF/UVF tilluft'],
    kvv: 'KVV/KVD frånluft', ksr: 'KSR-S/KSR-F frånluft', kwf: 'KWF tilluft', cmw: 'CMW-F/FMOD tilluft',
    r6b: 'R6B (Rex 600 Basic)',
  }],
  'lindab': ['lindab', {
    ps1: ['PS1-4 tilluft', 'PS1-4 frånluft'], rs14: ['RS14, 15, 16 tilluft', 'RS14, 15, 16 frånluft'], ns19: 'NS19',
    gs23: 'GS23', dcs: 'DCS', pcs: ['PCS tilluft', 'PCS frånluft'], lcs: ['LCS tilluft', 'LCS frånluft'], pr1: 'PR1',
    nr19: 'NR19', dr24: 'DR24', fmu: 'FMU / FMDRU', vvtk: 'VVTK', vttb: 'VTTB', shh: 'SHH', kpt: 'KPT', ki: 'KI',
    kir: ['KIR utan styrplåt', 'KIR med styrplåt'], kvb: 'KVB', kdpf: 'KDPF', kvg: 'KVG', ku: 'KU', ksu: 'KSU',
    kpf: 'KPF',
  }],
  'trox': ['trox', {
    'orion-atv': 'Orion-ATV', 'lov-a': 'LØV-A', upk: 'UPK', dso: 'DSO', tlk: 'TLK', 'orion-lov': 'Orion-LØV',
    'orion-opus': 'Orion-Opus', 'orion-ptv': 'Orion-PTV', vpd: ['VPD tilluft', 'VPD frånluft'], 'lov-r': 'LØV-R',
    'tlg-lov': 'TLG-LØV', 'tlg-g': ['TLG-G tilluft', 'TLG-G frånluft'], auraflex: 'Auraflex', jbv: 'JBV/BVK',
    'tellus-opus': 'Tellus-Opus', tub: 'TUB', tlh: 'TLH', rfd: 'RFD', 'siv-innfelt': 'Siv-Inn Innfelt',
    'siv-2': 'Siv-Inn 2 R', 'siv-1': ['Siv-Inn 1', 'Siv-Inn 2000'], iris: 'Iris', leo: 'Leo', 'leo-c': 'Leo-C',
    did614: 'DID614', 'did-e2': 'DID-E2-NE', 'tellus-lov': 'Tellus-LØV',
  }],
  'systemair': ['systemair', {
    tfc: 'TFC takfläkt',
    tff: 'TFF', tsr: 'TSR', eff: 'EFF', 'balance-s': ['Balance-S utan luftriktare', 'Balance-S med luftriktare'],
    'balance-e': 'Balance-E', 'bor-r': 'BOR-R', 'bor-c': 'BOR-C', 'cap-c': ['CAP-C tilluft', 'CAP-C frånluft'],
    konika: ['KONIKA tilluft', 'KONIKA frånluft'], 'tso-f': ['TSO-F tilluft', 'TSO-F frånluft'],
    'vvkr-f': ['VVKR-F tilluft', 'VVKR-F frånluft med galler', 'VVKR-F frånluft utan galler'], tst: 'TST tilluft',
    'tef-s': ['TEF-S tilluft', 'TEF-S frånluft'], 'cap-f-n': ['CAP-F-N tilluft', 'CAP-F-N frånluft'],
    'tsf-f': ['TSF-F utan låda', 'TSF-F + THOR', 'TSF-F + THOR-F'], 'mub-cav': 'MUB-CAV/VAV',
    dvc: 'DVC-P EC takfläkt', dvg: 'DVG EC F400', geniox: ['Geniox fläkt, EC-motor', 'Geniox fläkt, AC-motor'],
    tsp: 'TSP',
  }],
  'ets nord': ['ets-nord', {
    dss: ['DSS', 'DSS (till 06.2024)'], dse: ['DSE', 'DSE (till 06.2024)'], dvp: 'DVP', dvs: 'DVS',
    sfu: ['SFU tilluft', 'SFU frånluft'], dsk: 'DSK / DSK-P', dek: 'DEK + SKDM',
    dep: ['DEP + SKDM tilluft', 'DEP + SKDM frånluft'], den: 'DEN', dez: 'DEZ', dkz: 'DKZ + SKDM', doz: 'DOZ + SKDM',
    drz: 'DRZ', dsp: 'DSP', ltf: 'LTF', ldc: 'LDC', ldw: 'LDW', skdm: ['SKDM tilluft', 'SKDM frånluft'],
    rsp: 'RSP + SKRM tilluft', rsv: 'RSP/RSV + SKRM frånluft', kri: 'KRI irisspjäll',
    hr: 'NORDcanopy HR/HZ/HG frånluft', hu: 'NORDcanopy HU frånluft',
  }],
  'climecon': ['climecon', {
    mistmaster: 'MistMaster', cleanmaster: 'CleanMaster', standardplus: ['StandardPlus', 'StandardPlus Kondens'],
    rino: 'RINO tilluft', rinoi: 'RINOi frånluft', line: 'LINE tilluft', linei: 'LINEi frånluft',
  }],
  'bevent rasch': ['bevent-rasch', {
    rino: 'RINO tilluft', rinoi: 'RINOi frånluft', line: 'LINE tilluft', linei: 'LINEi frånluft', brmr: 'BRMR',
    brrm: 'BRRM', fidi: 'FIDi',
  }],
  'inventiair': ['inventiair', {
    longus: 'Longus',
  }],
  'fresh': ['fresh', {
    tfp: 'TFP frånluft',
  }],
  'acticon': ['acticon', {
    cyklotec: 'Cyklotec', filterhus: 'Filterhus FHV/FHC', kondens: 'Kondenskåpa AK/AKT',
    tilluft: 'Tilluftsdon i kåpa',
  }],
  'franke': ['franke', {
    '1221b': ['1221B-12', '1221B-10 Spirit', '1225B-12'], '782': 'T45 782-16', '602': '602-10',
    '722': '722-10 Tender', '692': '692-10', '1221a': '1221A-10 Classic',
  }],
  'thermex': ['thermex', {
    airlink: 'Airlink',
  }],
  'ekovent': ['ekovent', {
    'eko-si': 'EKO-SI irisspjäll',
  }],
  'ziehl-abegg': ['ziehl-abegg', {
    zabluefin: 'ZAbluefin', cpro: 'Cpro', 'c-reihe': 'C-serien', zavblue2: 'ZAvblue2',
    zavblue: ['ZAvblue', 'ZAvblue med EC055'], zapilot: 'ZApilot', vpro: 'Vpro', 'c-atex': 'C-ATEX',
  }],
  'stifab farex': ['swegon', {
    cbe: 'CBEa', cdd: 'CDDb', cdk: 'CDKa', cdr: 'CDRb', ckp: 'CKPa', ckd: 'CKDa', eiv: 'EIVa',
    alg: ['ALGc tilluft', 'ALGc frånluft'], grl: 'GRLc frånluft',
    gth: ['GTHc tilluft, raka lameller', 'GTHc tilluft, lameller 45°'], dbc: 'DBCa', dhc: 'DHCe', dcp: 'DCPe',
    dvc: 'DVCe', dir: 'DIRc', dri: 'DRIf', 'crm-1': 'CRMc 1', 'crm-5': 'CRMc 5',
  }],
};
for (const [name, [dir, byFile]] of Object.entries(BY_FILE)) {
  IMAGES[name] = { dir, files: Object.fromEntries(Object.entries(byFile).flatMap(([f, ps]) => [ps].flat().map((p) => [key(p), f]))) };
}

export function builtInImage(manufacturer, product) {
  const m = IMAGES[key(manufacturer)], f = m && m.files[key(product)];
  return f ? `bilder/${m.dir}/${f}.webp` : null;
}
/** Bilden som ska visas: användarens egen om det finns en, annars den inbyggda. */
export const imageOf = (m, p) => p.image || (m && builtInImage(m.name, p.name));
export const logoOf = (m) => (LOGOS[key(m.name)] ? `bilder/loggor/${LOGOS[key(m.name)]}` : null);
/** Alla bildfiler, för testet av listan i sw.js. */
export const ALL_FILES = [...new Set([...Object.values(LOGOS).map((f) => `bilder/loggor/${f}`),
  ...Object.values(IMAGES).flatMap((m) => [...new Set(Object.values(m.files))].map((f) => `bilder/${m.dir}/${f}.webp`))])];
/** Alla kopplingar som "tillverkare|produkt", för testet. */
export const MAPPED = Object.entries(IMAGES).flatMap(([m, { files }]) => Object.keys(files).map((p) => `${m}|${p}`));
