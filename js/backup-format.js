// Kontroll av en säkerhetskopia innan något i appen ändras. Bara ren logik, så att den går att testa.
export const BACKUP_FORMAT = 'aim-injustering-sakerhetskopia';
export const BACKUP_VERSION = 1;

const fail = (m = 'Filen är ingen säkerhetskopia från AIM Injustering') => { throw new Error(m); };
const arr = (x) => (Array.isArray(x) ? x : fail());
const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : fail());
const id = (x) => (typeof x === 'string' && /^[\w-]{1,64}$/.test(x) ? x : fail());
const idOrNull = (x) => (x == null ? null : id(x));
const str = (x) => (typeof x === 'string' ? x : '');
const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const time = (x) => num(x) ?? Date.now();
const oneOf = (x, list, d) => (list.includes(x) ? x : d);

const setting = (s) => ({ position: num(obj(s).position), k: num(s.k) });
const product = (p) => ({
  id: id(obj(p).id), name: str(p.name), category: str(p.category), step: num(p.step) > 0 ? p.step : 1, note: str(p.note),
  image: typeof p.image === 'string' && p.image.startsWith('data:image/') ? p.image : null, favorite: !!p.favorite, ...(p.edited ? { edited: true } : {}),
  variants: arr(p.variants).map((v) => ({ name: str(obj(v).name), settings: arr(v.settings).map(setting).filter((s) => s.position != null && s.k != null) })),
});
const side = (s) => { s = s || {}; return { flow: num(s.flow), design: num(s.design), count: num(s.count), setting: str(s.setting), k: num(s.k), pressure: num(s.pressure) }; };
const room = (r) => ({ id: id(obj(r).id), name: str(r.name), supply: side(r.supply), exhaust: side(r.exhaust), note: str(r.note), updatedAt: time(r.updatedAt) });
const reading = (r) => ({ id: id(obj(r).id), time: time(r.time), flow: num(r.flow) ?? 0, pressure: num(r.pressure), k: num(r.k), setting: num(r.setting), phase: r.phase === 1 ? 1 : 0 });
const terminal = (t) => ({
  id: id(obj(t).id), name: str(t.name), design: num(t.design) ?? 0, k: num(t.k), measured: num(t.measured), done: !!t.done,
  productId: idOrNull(t.productId), variant: t.variant == null ? null : str(t.variant), productTitle: str(t.productTitle), setting: num(t.setting),
  pressure: num(t.pressure), linkedBranchId: idOrNull(t.linkedBranchId), note: str(t.note), stale: !!t.stale, verified: !!t.verified, readings: arr(t.readings ?? []).map(reading),
});

/** Ger { registry, work, seedVersion, prefs, exportedAt } eller kastar ett fel med text att visa. */
export function checkBackup(j) {
  if (j && j.format === 'aim-injustering-produktregister') fail('Det här är ett produktregister, ingen säkerhetskopia. Läs in det med Importera under Produktregistret.');
  if (!j || j.format !== BACKUP_FORMAT) fail();
  if (!(j.version <= BACKUP_VERSION)) fail('Säkerhetskopian är från en nyare version av appen. Uppdatera appen först.');
  const w = obj(j.work), p = j.prefs && typeof j.prefs === 'object' ? j.prefs : {};
  return {
    exportedAt: num(j.exportedAt), seedVersion: num(j.seedVersion) ?? 0,
    registry: { manufacturers: arr(obj(j.registry).manufacturers).map((m) => ({ id: id(obj(m).id), name: str(m.name), products: arr(m.products).map(product) })) },
    work: {
      projects: arr(w.projects).map((x) => ({ id: id(obj(x).id), name: str(x.name), address: str(x.address), createdAt: time(x.createdAt), updatedAt: time(x.updatedAt), rooms: arr(x.rooms).map(room) })),
      branches: arr(w.branches).map((b) => ({
        id: id(obj(b).id), name: str(b.name), createdAt: time(b.createdAt), updatedAt: time(b.updatedAt), phase: oneOf(b.phase, [0, 1, 2], 0), projectId: idOrNull(b.projectId),
        level: b.level === 1 ? 1 : 0, refChecked: !!b.refChecked, terminals: arr(b.terminals).map(terminal),
      })),
    },
    prefs: {
      style: oneOf(p.style, ['SOFT', 'PRECISION', 'CONTRAST', 'BLUEPRINT', 'COPPER'], 'SOFT'), mode: oneOf(p.mode, ['SYSTEM', 'LIGHT', 'DARK'], 'SYSTEM'), unit: oneOf(p.unit, ['LS', 'M3H'], 'LS'),
      keepScreenOn: p.keepScreenOn !== false, lastBranch: typeof p.lastBranch === 'string' ? p.lastBranch : null,
      recent: (Array.isArray(p.recent) ? p.recent : []).filter((r) => r && typeof r.productId === 'string' && typeof r.variant === 'string').slice(0, 6).map(({ productId, variant }) => ({ productId, variant })),
    },
  };
}
