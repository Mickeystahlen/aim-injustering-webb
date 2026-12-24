// Halvgenomskinlig spirokanal med luftström som följer flödet (samma ritning som i Android-appen).

const ON_BRAND = {
  bodyTop: 'rgba(255,255,255,0.45)', bodyTop2: 'rgba(255,255,255,0.405)', bodyMid: 'rgba(185,201,206,0.22)',
  bodyBottom2: 'rgba(91,110,116,0.315)', bodyBottom: 'rgba(91,110,116,0.45)',
  seam: [244, 250, 251, 0.75], edgeTop: 'rgba(244,250,251,0.8)', edgeBottom: 'rgba(62,80,86,0.6)',
  air: [159, 240, 255], particle: [230, 252, 255],
};
const hex = (v) => { const n = parseInt(v.trim().slice(1), 16); return v.trim().length === 4 ? [(n >> 8 & 15) * 17, (n >> 4 & 15) * 17, (n & 15) * 17] : [n >> 16 & 255, n >> 8 & 255, n & 255]; };
/** Färger för en kanal på ett vanligt kort: följer temat. */
export function surfaceColors() {
  const css = getComputedStyle(document.documentElement), on = hex(css.getPropertyValue('--on')), air = hex(css.getPropertyValue('--p'));
  const c = (a) => rgba(on, a);
  return { bodyTop: c(0.10), bodyTop2: c(0.09), bodyMid: c(0.04), bodyBottom2: c(0.11), bodyBottom: c(0.16), seam: [...on, 0.35], edgeTop: c(0.35), edgeBottom: c(0.45), air, particle: air };
}
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

function seamPath(ctx, x0, cy, r, rx, adv, back) {
  ctx.beginPath();
  for (let i = 0; i <= 16; i++) {
    const th = Math.PI * i / 16 + (back ? Math.PI : 0);
    const x = x0 + adv * th / Math.PI + rx * Math.sin(th);
    const y = cy - r * Math.cos(th);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
}

function draw(ctx, w, h, sp, t, travel, c = ON_BRAND) {
  ctx.clearRect(0, 0, w, h);
  const u = h / 170, cy = h * 0.52, dia = h * 0.62, top = cy - dia / 2, bottom = cy + dia / 2, r = dia / 2;
  const pitch = dia * 0.78, rx = dia * 0.13, adv = dia * 0.09, seamW = Math.max(1, 2.4 * u);
  ctx.lineCap = 'butt';
  for (let x0 = -2 * pitch; x0 < w + pitch; x0 += pitch) {
    seamPath(ctx, x0, cy, r, rx, adv, true);
    ctx.strokeStyle = rgba(c.seam, c.seam[3] * 0.33); ctx.lineWidth = seamW * 0.5; ctx.stroke();
  }
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, c.bodyTop); g.addColorStop(0.18, c.bodyTop2); g.addColorStop(0.5, c.bodyMid);
  g.addColorStop(0.85, c.bodyBottom2); g.addColorStop(1, c.bodyBottom);
  ctx.fillStyle = g; ctx.fillRect(0, top, w, dia);

  const n = sp <= 0.001 ? 0 : 2 + Math.round(sp * 6);
  const ph = travel * u;
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const f = n === 1 ? 0.5 : i / (n - 1);
    const y0 = top + dia * (0.2 + f * 0.6);
    const amp = (3 + sp * 5) * u * (0.6 + 0.4 * Math.sin(i * 1.7));
    const k = 2 * Math.PI / (w * (0.55 + 0.15 * Math.cos(i)));
    const wob = t * (0.6 + sp * 2.2);
    ctx.beginPath();
    let first = true;
    for (let x = -20 * u; x <= w + 20 * u; x += 8 * u) {
      const y = y0 + amp * Math.sin(k * x - wob + i * 1.3);
      if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y);
    }
    const dA = (110 + sp * 220) * u, dB = Math.max(18 * u, (70 - sp * 40) * u);
    const phase = (ph * (0.8 + 0.25 * Math.sin(i))) % (dA + dB);
    const alpha = Math.min(1, Math.max(0, (0.18 + sp * 0.62) * (0.7 + 0.3 * Math.cos(i * 2.1))));
    const width = (1.1 + sp * 1.6) * u;
    ctx.setLineDash([dA, dB]); ctx.lineDashOffset = -phase;
    ctx.strokeStyle = rgba(c.air, alpha * 0.35); ctx.lineWidth = width * 3.2; ctx.stroke();
    ctx.strokeStyle = rgba(c.air, alpha); ctx.lineWidth = width; ctx.stroke();
  }
  ctx.setLineDash([]);
  const np = Math.round(sp * 22);
  for (let j = 0; j < np; j++) {
    const sj = 0.7 + ((j * 37) % 10) / 20;
    const span = w + 40 * u;
    const px = ((j * 61.7 * u + ph * sj) % span) - 20 * u;
    const py = top + dia * (0.18 + (((j * 53) % 100) / 100) * 0.64) + Math.sin(px / (30 * u) + j) * 3 * u;
    ctx.fillStyle = rgba(c.particle, Math.min(1, 0.35 + sp * 0.5));
    ctx.beginPath(); ctx.arc(px, py, (0.8 + (j % 3) * 0.5) * u, 0, Math.PI * 2); ctx.fill();
  }
  ctx.lineCap = 'butt';
  for (let x0 = -2 * pitch; x0 < w + pitch; x0 += pitch) {
    seamPath(ctx, x0, cy, r, rx, adv, false);
    ctx.strokeStyle = rgba(c.seam, c.seam[3]); ctx.lineWidth = seamW; ctx.stroke();
  }
  ctx.lineWidth = Math.max(1, 1.6 * u);
  ctx.strokeStyle = c.edgeTop; ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(w, top); ctx.stroke();
  ctx.strokeStyle = c.edgeBottom; ctx.beginPath(); ctx.moveTo(0, bottom); ctx.lineTo(w, bottom); ctx.stroke();
}

/**
 * Lägger en spirokanal i [host]. Vänstra delen är suddig (bakom texten), högra skarp.
 * plain = hela kanalen skarp.
 * Returnerar { setSpeed(0..1), stop() }.
 */
export function mountDuct(host, { colors = ON_BRAND, plain = false } = {}) {
  host.classList.add('duct'); if (plain) host.classList.add('plain');
  const sharp = document.createElement('canvas');
  const soft = document.createElement('canvas');
  soft.className = 'duct-soft'; sharp.className = 'duct-sharp';
  host.append(soft, sharp);
  const ctx = sharp.getContext('2d');
  const sctx = soft.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let target = 0, sp = 0, t = 1.3, travel = 200, last = 0, raf = 0, w = 0, h = 0, dpr = 1, stopped = false;
  function resize() {
    const r = host.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    w = r.width; h = r.height;
    for (const c of [sharp, soft]) { c.width = Math.max(1, Math.round(w * dpr)); c.height = Math.max(1, Math.round(h * dpr)); }
  }
  const ro = new ResizeObserver(resize); ro.observe(host); resize();
  function frame(now) {
    if (stopped) return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now;
    sp += (target - sp) * Math.min(1, dt * 3.5);
    if (!reduce) { t = (t + dt) % 10000; travel = (travel + dt * sp * 260) % 100000; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(ctx, w, h, sp, t, travel, colors);
    if (plain) { raf = requestAnimationFrame(frame); return; }
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.clearRect(0, 0, soft.width, soft.height);
    sctx.drawImage(sharp, 0, 0);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  const vis = () => { if (document.hidden) { cancelAnimationFrame(raf); } else if (!stopped) { last = 0; raf = requestAnimationFrame(frame); } };
  document.addEventListener('visibilitychange', vis);
  return {
    setSpeed(v) { target = Math.max(0, Math.min(1, v || 0)); },
    stop() { stopped = true; cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', vis); },
  };
}
