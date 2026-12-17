(() => {
'use strict';

const L = window.NixieLayout;
const api = window.nixie;
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');

const TW = L.TUBE_W, TH = L.TUBE_H, M = 8; // glass size, margin baked around each tube
const FADE_MS = 220;

/* ------------------------------------------------------------------ themes */
const THEMES = {
  brass:  { plate: { type: 'wood', a: '#4d2c19', b: '#27140a' }, metal: ['#f8e0a0', '#c0903c', '#5a3a12'], bgA: '#2c1c12', bgB: '#0c0604', edge: 'rgba(255,225,170,.32)' },
  steel:  { plate: { type: 'brushed', a: '#8f979e', b: '#3d4348' }, metal: ['#f4f8fb', '#a6b0b9', '#3a4148'], bgA: '#1d242b', bgB: '#06080a', edge: 'rgba(255,255,255,.35)' },
  matte:  { plate: { type: 'flat', a: '#2c2c30', b: '#131315' }, metal: ['#9a9aa2', '#4c4c52', '#1a1a1d'], bgA: '#17171c', bgB: '#050506', edge: 'rgba(255,255,255,.14)' },
  carbon: { plate: { type: 'carbon', a: '#26282c', b: '#0e0f11' }, metal: ['#e6e9ec', '#8d949b', '#2b2f34'], bgA: '#12151b', bgB: '#040507', edge: 'rgba(255,255,255,.2)' },
  copper: { plate: { type: 'copper', a: '#b7683c', b: '#552b17' }, metal: ['#ffd6b4', '#d27b4a', '#5c2a14'], bgA: '#2a1611', bgB: '#0a0504', edge: 'rgba(255,205,165,.4)' },
  marble: { plate: { type: 'marble', a: '#1d1d22', b: '#09090b' }, metal: ['#fff2bd', '#d4af37', '#6a5213'], bgA: '#17171b', bgB: '#050507', edge: 'rgba(240,210,130,.4)' },
  glass:  { plate: { type: 'glass', a: 'rgba(255,255,255,.16)', b: 'rgba(255,255,255,.04)' }, metal: ['#ffffff', '#cfd8e0', '#7f8b95'], bgA: '#10161c', bgB: '#05080b', edge: 'rgba(255,255,255,.45)' }
};

/* ----------------------------------------------------------------- helpers */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => t * t * (3 - 2 * t);
function hex(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
const mixc = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function tubePath(g, x, y, w, h, rb = 12) {
  const r = w / 2;
  g.beginPath();
  g.moveTo(x, y + r); g.arc(x + r, y + r, r, Math.PI, 0);
  g.lineTo(x + w, y + h - rb); g.quadraticCurveTo(x + w, y + h, x + w - rb, y + h);
  g.lineTo(x + rb, y + h); g.quadraticCurveTo(x, y + h, x, y + h - rb);
  g.closePath();
}

/* ------------------------------------------------------- wire digit glyphs */
// Drawn in a 60x100 box. 9 is the 6 rotated 180 degrees, like a real cathode.
const GL = {
  0: (m, l, c, e) => e(30, 50, 24, 46),
  1: (m, l) => { m(12, 26); l(34, 4); l(34, 96); },
  2: (m, l, c) => { m(8, 30); c(8, -2, 52, -2, 52, 28); c(52, 50, 26, 66, 8, 96); l(54, 96); },
  3: (m, l, c) => { m(8, 12); c(14, 2, 48, -2, 50, 24); c(51, 42, 34, 48, 22, 48); c(38, 48, 54, 54, 54, 72); c(54, 96, 18, 102, 6, 88); },
  4: (m, l) => { m(42, 96); l(42, 2); l(6, 66); l(56, 66); },
  5: (m, l, c) => { m(50, 4); l(14, 4); l(10, 46); c(22, 36, 52, 36, 52, 68); c(52, 98, 16, 102, 6, 86); },
  6: (m, l, c) => { m(46, 6); c(24, 14, 8, 40, 8, 68); c(8, 102, 52, 102, 52, 72); c(52, 44, 12, 44, 8, 66); },
  7: (m, l) => { m(6, 4); l(54, 4); l(24, 96); },
  8: (m, l, c, e) => { e(30, 25, 20, 22); e(30, 72, 24, 26); }
};
function trace(g, d) {
  const rot = d === 9, src = rot ? 6 : d;
  const X = (x) => (rot ? 60 - x : x), Y = (y) => (rot ? 100 - y : y);
  g.beginPath();
  GL[src](
    (x, y) => g.moveTo(X(x), Y(y)),
    (x, y) => g.lineTo(X(x), Y(y)),
    (a, b, c, d2, e, f) => g.bezierCurveTo(X(a), Y(b), X(c), Y(d2), X(e), Y(f)),
    (cx, cy, rx, ry) => { g.moveTo(X(cx) + rx, Y(cy)); g.ellipse(X(cx), Y(cy), rx, ry, 0, 0, Math.PI * 2); }
  );
}
// Position digit d inside a tube with a little parallax so the stack has depth.
function placeDigit(g, d) {
  const t = d / 9, sc = 1.2 * (1.035 - 0.06 * t), ox = (t - 0.5) * 4;
  g.translate(48 + ox, 128); g.scale(sc, sc); g.translate(-30, -50);
  trace(g, d);
}

/* ---------------------------------------------------------- state & events */
let S = null, G = null, baked = null, dirty = true, dpr = 1, k = 1;
let mismatchSince = 0;
const tubes = Array.from({ length: 6 }, () => ({ target: undefined, from: null, t0: 0, kind: 'none', seq: [], step: 30 }));
let startTs = 0, pmix = 0, dim = 1, dimInit = false;
const mouse = { x: 0, y: 0, tx: 0, ty: 0, on: false };

function resize() {
  dpr = window.devicePixelRatio || 1;
  cv.width = Math.max(1, Math.round(innerWidth * dpr));
  cv.height = Math.max(1, Math.round(innerHeight * dpr));
  dirty = true;
}
window.addEventListener('resize', resize);

const REBAKE = ['timezone', 'theme', 'glow', 'bg', 'bgColor', 'view', 'showSeconds', 'hour12', 'ampm'];
function onSettings(s) {
  const prev = S; S = s;
  if (!prev || REBAKE.some((key) => prev[key] !== s[key])) dirty = true;
  document.body.classList.toggle('mini', s.view === 'mini');
}

/* ------------------------------------------------------------------ baking */
function housing(g, x, y, r, T) {
  const gr = g.createLinearGradient(x - r, y - r, x + r, y + r);
  gr.addColorStop(0, T.metal[0]); gr.addColorStop(0.5, T.metal[1]); gr.addColorStop(1, T.metal[2]);
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.fillStyle = '#0b0605'; g.beginPath(); g.arc(x, y, r - 2, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.35, r * 0.26, 0, 7); g.fill();
}
function radial(w, h, col, stops) {
  const c = mk(w * k, h * k), g = c.getContext('2d');
  g.scale(k, k); g.translate(w / 2, h / 2); g.scale(1, h / w);
  const r = w / 2, gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
  stops.forEach(([o, a]) => gr.addColorStop(o, css(col, a)));
  g.fillStyle = gr; g.fillRect(-r, -r, w, w);
  return c;
}
const lampPos = () => G.plate
  ? { am: [G.padX + 10, G.plate.y + 52], pm: [G.padX + 70, G.plate.y + 52] }
  : { am: [22, G.gy + 170], pm: [22, G.gy + 196] };
const sepLamps = () => G.seps.flatMap((x) => [[x, G.gy + 108], [x, G.gy + 148]]);

function drawPlate(g, T, p) {
  const P = T.plate;
  g.save();
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 26 * k; g.shadowOffsetY = 10 * k;
  const gr = g.createLinearGradient(0, p.y, 0, p.y + p.h); gr.addColorStop(0, P.a); gr.addColorStop(1, P.b);
  g.fillStyle = gr; g.beginPath(); g.roundRect(p.x, p.y, p.w, p.h, 16); g.fill();
  g.restore();

  g.save(); g.beginPath(); g.roundRect(p.x, p.y, p.w, p.h, 16); g.clip();
  const r = rng(7);
  if (P.type === 'wood') {
    for (let i = 0; i < 170; i++) {
      const y = p.y + r() * p.h, amp = 1 + r() * 3, f = 0.004 + r() * 0.01, ph = r() * 6;
      g.strokeStyle = r() < 0.5 ? `rgba(255,205,150,${0.025 + r() * 0.06})` : `rgba(0,0,0,${0.05 + r() * 0.1})`;
      g.lineWidth = 0.4 + r() * 1.4; g.beginPath();
      for (let x = p.x; x <= p.x + p.w; x += 14) { const yy = y + Math.sin(x * f + ph) * amp; x === p.x ? g.moveTo(x, yy) : g.lineTo(x, yy); }
      g.stroke();
    }
  } else if (P.type === 'brushed') {
    for (let i = 0; i < 420; i++) {
      g.strokeStyle = r() < 0.5 ? `rgba(255,255,255,${0.03 + r() * 0.07})` : `rgba(0,0,0,${0.03 + r() * 0.07})`;
      g.lineWidth = 0.4 + r() * 0.8; const y = p.y + r() * p.h, x0 = p.x + r() * p.w * 0.4;
      g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + p.w * (0.4 + r() * 0.6), y); g.stroke();
    }
    const sp = g.createLinearGradient(p.x, 0, p.x + p.w, 0);
    sp.addColorStop(0, 'rgba(255,255,255,0)'); sp.addColorStop(0.5, 'rgba(255,255,255,.12)'); sp.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sp; g.fillRect(p.x, p.y, p.w, p.h);
  } else if (P.type === 'carbon') {
    const ps = Math.max(8, Math.round(8 * k)), pc = mk(ps, ps), pg = pc.getContext('2d'), h2 = ps / 2;
    pg.fillStyle = '#16171a'; pg.fillRect(0, 0, ps, ps);
    for (const [cx, cy, light] of [[0, 0, 1], [h2, h2, 1], [h2, 0, 0], [0, h2, 0]]) {
      const cg = pg.createLinearGradient(cx, cy, cx + h2, cy + h2);
      cg.addColorStop(0, light ? '#33363b' : '#1d1f23'); cg.addColorStop(1, light ? '#17181b' : '#0e0f11');
      pg.fillStyle = cg; pg.fillRect(cx, cy, h2, h2);
    }
    const pat = g.createPattern(pc, 'repeat'); pat.setTransform(new DOMMatrix().scale(8 / ps, 8 / ps));
    g.fillStyle = pat; g.fillRect(p.x, p.y, p.w, p.h);
  } else if (P.type === 'copper') { // hammered finish: lots of small dished dimples
    for (let i = 0; i < 420; i++) {
      const x = p.x + r() * p.w, y = p.y + r() * p.h, rad = 3 + r() * 8;
      const dg = g.createRadialGradient(x - rad * 0.3, y - rad * 0.3, 0, x, y, rad);
      dg.addColorStop(0, 'rgba(255,215,180,.16)'); dg.addColorStop(0.6, 'rgba(0,0,0,0)'); dg.addColorStop(1, 'rgba(0,0,0,.2)');
      g.fillStyle = dg; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
    }
  } else if (P.type === 'marble') { // black marble with wandering gold and white veins
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (let i = 0; i < 26; i++) {
      let x = p.x + r() * p.w, y = p.y - 4, ang = Math.PI / 2 + (r() - 0.5) * 1.4;
      const gold = r() < 0.7; g.strokeStyle = gold ? `rgba(212,175,95,${0.26 + r() * 0.42})` : `rgba(235,235,245,${0.05 + r() * 0.12})`;
      g.lineWidth = 0.6 + r() * (gold ? 1.7 : 1.0); g.beginPath(); g.moveTo(x, y);
      while (y < p.y + p.h + 4) { ang += (r() - 0.5) * 0.9; ang = Math.max(0.3, Math.min(Math.PI - 0.3, ang)); x += Math.cos(ang) * 5; y += Math.sin(ang) * 5; g.lineTo(x, y); }
      g.stroke();
    }
  }
  const sh = g.createLinearGradient(0, p.y, 0, p.y + p.h);
  sh.addColorStop(0, 'rgba(255,255,255,.14)'); sh.addColorStop(0.35, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,.35)');
  g.fillStyle = sh; g.fillRect(p.x, p.y, p.w, p.h);
  g.restore();

  g.beginPath(); g.roundRect(p.x + 0.5, p.y + 0.5, p.w - 1, p.h - 1, 15.5);
  g.strokeStyle = T.edge; g.lineWidth = 1; g.stroke();

  // screws
  for (const [sx, sy] of [[p.x + 20, p.y + 18], [p.x + p.w - 20, p.y + 18], [p.x + 20, p.y + p.h - 18], [p.x + p.w - 20, p.y + p.h - 18]]) {
    const sg = g.createRadialGradient(sx - 1.5, sy - 1.5, 0.5, sx, sy, 6);
    sg.addColorStop(0, T.metal[0]); sg.addColorStop(0.6, T.metal[1]); sg.addColorStop(1, T.metal[2]);
    g.fillStyle = sg; g.beginPath(); g.arc(sx, sy, 5.5, 0, 7); g.fill();
    const a = r() * Math.PI; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1.2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(sx - Math.cos(a) * 3.8, sy - Math.sin(a) * 3.8); g.lineTo(sx + Math.cos(a) * 3.8, sy + Math.sin(a) * 3.8); g.stroke();
  }
}

function bakeScene(B) {
  const c = mk(cv.width, cv.height), g = c.getContext('2d');
  g.scale(k, k);
  const { T } = B;
  if (!G.mini && S.bg !== 'transparent') {
    g.save(); g.beginPath(); g.roundRect(0, 0, G.W, G.H, 26); g.clip();
    if (S.bg === 'solid') { g.fillStyle = S.bgColor; g.fillRect(0, 0, G.W, G.H); }
    else {
      const r = g.createRadialGradient(G.W / 2, G.H * 0.42, 20, G.W / 2, G.H * 0.5, Math.max(G.W, G.H) * 0.75);
      r.addColorStop(0, T.bgA); r.addColorStop(1, T.bgB); g.fillStyle = r; g.fillRect(0, 0, G.W, G.H);
    }
    g.restore();
    g.beginPath(); g.roundRect(0.5, 0.5, G.W - 1, G.H - 1, 25.5); g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 1; g.stroke();
  }
  if (G.plate) drawPlate(g, T, G.plate);
  // contact shadows
  for (const x of G.tubes) {
    g.save(); g.translate(x + 48, G.gy + 246); g.scale(1, 0.18);
    const sg = g.createRadialGradient(0, 0, 0, 0, 0, 58); sg.addColorStop(0, 'rgba(0,0,0,.6)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sg; g.fillRect(-60, -60, 120, 120); g.restore();
  }
  // lamp housings
  for (const [x, y] of sepLamps()) housing(g, x, y, 9, T);
  const showAmPm = S.hour12 && S.ampm, lp = lampPos();
  if (showAmPm) {
    housing(g, lp.am[0], lp.am[1], 6, T); housing(g, lp.pm[0], lp.pm[1], 6, T);
    if (G.plate) {
      g.font = '600 11px "Segoe UI Variable Text","Segoe UI",sans-serif'; g.letterSpacing = '1.5px'; g.textBaseline = 'middle'; g.textAlign = 'left';
      for (const [t, [x, y]] of [['AM', lp.am], ['PM', lp.pm]]) {
        g.fillStyle = 'rgba(255,255,255,.18)'; g.fillText(t, x + 13, y + 1);
        g.fillStyle = 'rgba(0,0,0,.6)'; g.fillText(t, x + 13, y);
      }
    }
  }
  if (G.plate) {
    g.font = '600 11px "Segoe UI Variable Text","Segoe UI",sans-serif'; g.letterSpacing = '2px'; g.textBaseline = 'middle'; g.textAlign = 'right';
    const y = G.plate.y + 52, x = G.W - G.padX;
    const label = S.timezone && S.timezone !== 'local' ? S.timezone.split('/').pop().replace(/_/g, ' ').toUpperCase() : 'IN-12';
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillText(label, x, y + 1);
    g.fillStyle = 'rgba(0,0,0,.6)'; g.fillText(label, x, y);
  }
  return c;
}

function bakeSockets(B) {
  const c = mk(cv.width, cv.height), g = c.getContext('2d'), { T } = B;
  g.scale(k, k);
  for (const x of G.tubes) {
    const y = G.gy;
    for (let i = 0; i < 8; i++) { // pins
      const px = x + 14 + i * 10.2, len = 11 + (i % 2) * 2;
      g.fillStyle = T.metal[2]; g.fillRect(px - 1.2, y + 244, 2.4, len);
      g.fillStyle = T.metal[0]; g.fillRect(px - 1.2, y + 244, 0.9, len);
    }
    const gr = g.createLinearGradient(x + 2, 0, x + 94, 0);
    gr.addColorStop(0, T.metal[2]); gr.addColorStop(0.2, T.metal[0]); gr.addColorStop(0.5, T.metal[1]); gr.addColorStop(0.85, T.metal[2]); gr.addColorStop(1, T.metal[2]);
    g.fillStyle = gr; g.beginPath(); g.roundRect(x + 4, y + 214, 88, 32, 5); g.fill();
    g.beginPath(); g.roundRect(x + 2, y + 208, 92, 9, 4); g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + 6, y + 209, 84, 1);
    g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x + 4, y + 217, 88, 3);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 4, y + 243, 88, 3);
  }
  return c;
}

function bake() {
  const T = THEMES[S.theme] || THEMES.brass;
  const glow = hex(S.glow), core = mixc(glow, [255, 255, 255], 0.55), hot = mixc(glow, [255, 255, 255], 0.88);
  G = L.geometry(S.view, S.showSeconds);
  k = Math.min(cv.width / G.W, cv.height / G.H);
  const B = baked = { T, glow, core, hot, cw: TW + 2 * M, ch: TH + 2 * M };
  const px = Math.ceil(B.cw * k), py = Math.ceil(B.ch * k);
  const cell = () => { const c = mk(px, py), g = c.getContext('2d'); g.scale(k, k); g.translate(M, M); return [c, g]; };

  // tube back: dark glass, lead wires, unlit cathode stack
  { const [c, g] = cell(); B.back = c;
    tubePath(g, 0, 0, TW, TH);
    const gr = g.createRadialGradient(48, 120, 10, 48, 120, 130);
    gr.addColorStop(0, 'rgba(40,24,15,.82)'); gr.addColorStop(1, 'rgba(8,5,4,.9)');
    g.fillStyle = gr; g.fill();
    g.save(); tubePath(g, 0, 0, TW, TH); g.clip();
    g.strokeStyle = 'rgba(190,140,80,.35)'; g.lineWidth = 1.1;
    for (let i = 0; i < 9; i++) { const x = 16 + i * 8; g.beginPath(); g.moveTo(x, 204 + (i % 2) * 6); g.lineTo(x, 236); g.stroke(); }
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (let d = 9; d >= 0; d--) {
      g.save(); placeDigit(g, d);
      g.strokeStyle = `rgba(170,126,94,${0.2 + 0.12 * (1 - d / 9)})`; g.lineWidth = 1.2; g.stroke(); g.restore();
    }
    g.restore();
  }

  // lit digit sprites: layered additive strokes = bloom, glow, core, hot wire
  B.digits = [];
  for (let d = 0; d < 10; d++) {
    const [c, g] = cell();
    g.save(); tubePath(g, 0, 0, TW, TH); g.clip();
    g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [lw, al, bl, col] of [[20, 0.3, 10, glow], [11, 0.55, 4.5, glow], [5.2, 0.85, 1.2, core], [2.1, 1, 0, hot]]) {
      g.filter = bl ? `blur(${(bl * k).toFixed(2)}px)` : 'none'; g.globalAlpha = al; g.strokeStyle = css(col);
      g.save(); placeDigit(g, d); g.lineWidth = lw / 1.15; g.stroke(); g.restore();
    }
    g.restore(); B.digits.push(c);
  }

  // tube front: anode mesh + glass
  { const [c, g] = cell(); B.front = c;
    g.save(); tubePath(g, 11, 16, 74, 188, 8); g.clip();
    const sh = g.createLinearGradient(11, 0, 85, 0);
    sh.addColorStop(0, 'rgba(0,0,0,.5)'); sh.addColorStop(0.22, 'rgba(0,0,0,0)'); sh.addColorStop(0.78, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.5)');
    g.fillStyle = sh; g.fillRect(0, 0, TW, TH);
    g.strokeStyle = 'rgba(235,205,160,.17)'; g.lineWidth = 0.7;
    const s = 6.2, w = s * Math.sqrt(3);
    g.beginPath();
    for (let r = 0; r * 1.5 * s < TH + s; r++) for (let cc = -1; cc * w < TW + w; cc++) {
      const cx = cc * w + (r % 2) * w / 2, cy = r * 1.5 * s;
      for (let i = 0; i < 6; i++) { const a = Math.PI / 180 * (60 * i - 30), x = cx + s * Math.cos(a), y = cy + s * Math.sin(a); i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.closePath();
    }
    g.stroke(); g.restore();
    tubePath(g, 11, 16, 74, 188, 8); g.strokeStyle = 'rgba(230,200,150,.24)'; g.lineWidth = 1.1; g.stroke();

    g.save(); tubePath(g, 0, 0, TW, TH); g.clip();
    const vg = g.createRadialGradient(48, 120, 34, 48, 120, 132); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.5)');
    g.fillStyle = vg; g.fillRect(0, 0, TW, TH);
    const bt = g.createLinearGradient(0, 196, 0, TH); bt.addColorStop(0, 'rgba(120,170,150,0)'); bt.addColorStop(1, 'rgba(120,170,150,.15)');
    g.fillStyle = bt; g.fillRect(0, 196, TW, TH - 196);
    const ls = g.createLinearGradient(5, 0, 21, 0); ls.addColorStop(0, 'rgba(255,255,255,0)'); ls.addColorStop(0.5, 'rgba(255,255,255,.24)'); ls.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = ls; g.beginPath(); g.moveTo(13, 50); g.quadraticCurveTo(3, 125, 13, 200); g.lineTo(21, 200); g.quadraticCurveTo(11, 125, 21, 50); g.closePath(); g.fill();
    const rs = g.createLinearGradient(80, 0, 91, 0); rs.addColorStop(0, 'rgba(255,255,255,0)'); rs.addColorStop(0.5, 'rgba(255,255,255,.1)'); rs.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rs; g.fillRect(80, 60, 11, 130);
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 2.4; g.beginPath(); g.arc(48, 48, 36, Math.PI * 1.1, Math.PI * 1.42); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1.4; g.beginPath(); g.arc(48, 48, 30, Math.PI * 1.55, Math.PI * 1.8); g.stroke();
    g.restore();
    tubePath(g, 0, 0, TW, TH); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 2.6; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 1.1; g.stroke();
  }

  // additive light sprites
  B.bloom = radial(236, 330, glow, [[0, 0.34], [0.3, 0.16], [0.65, 0.05], [1, 0]]);
  B.pool = radial(220, 60, glow, [[0, 0.5], [0.5, 0.18], [1, 0]]);
  { const d = radial(44, 44, glow, [[0, 0.9], [0.14, 0.75], [0.35, 0.28], [1, 0]]), g = d.getContext('2d');
    g.setTransform(k, 0, 0, k, 0, 0); const cg = g.createRadialGradient(22, 22, 0, 22, 22, 4.2);
    cg.addColorStop(0, css(mixc(hot, [255, 255, 255], 0.5))); cg.addColorStop(1, css(core, 0));
    g.fillStyle = cg; g.beginPath(); g.arc(22, 22, 4.2, 0, 7); g.fill(); B.dot = d; }

  B.scene = bakeScene(B);
  B.sockets = bakeSockets(B);
  initGL();
}

/* ----------------------------------------------------------- digit logic */
let partsCache = { sec: -1, key: '', v: null };
const fmts = {};
// Clock fields for the chosen time zone (cached once per second).
function tzParts(date) {
  const tz = S.timezone && S.timezone !== 'local' ? S.timezone : undefined, key = tz || 'local';
  const sec = Math.floor(date.getTime() / 1000);
  if (partsCache.sec === sec && partsCache.key === key) return partsCache.v;
  let f = fmts[key];
  if (!f) {
    const o = { hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' };
    try { f = new Intl.DateTimeFormat('en-US', tz ? { ...o, timeZone: tz } : o); } catch (e) { f = new Intl.DateTimeFormat('en-US', o); }
    fmts[key] = f;
  }
  const v = {};
  for (const p of f.formatToParts(date)) if (p.type !== 'literal') v[p.type] = +p.value;
  if (v.hour === 24) v.hour = 0;
  partsCache = { sec, key, v };
  return v;
}

function digitsNow(date) {
  const p = tzParts(date);
  let h = p.hour;
  const pm = h >= 12;
  const showDate = S.dateMode === 'always' || (S.dateMode === 'periodic' && p.second >= 30 && p.second < 35);
  const pair = (n) => [(n / 10) | 0, n % 10];
  let t;
  if (showDate) {
    const M = pair(p.month), D = pair(p.day), Y = pair(p.year % 100);
    let seq = S.dateOrder === 'dmy' ? [D, M, Y] : S.dateOrder === 'ymd' ? [Y, M, D] : [M, D, Y];
    if (!S.showSeconds) seq = S.dateOrder === 'dmy' ? [D, M] : [M, D]; // four tubes: day and month only
    t = seq.flat();
  } else {
    if (S.hour12) { h %= 12; if (h === 0) h = 12; }
    t = [...pair(h), ...pair(p.minute), ...pair(p.second)];
    if (S.hour12 && !S.leadingZero && h < 10) t[0] = null;
  }
  return { t, pm, showDate, p };
}

// 0..1 multiplier from the night-dimming schedule (uses the computer's own clock).
const toMin = (hhmm) => { const [a, b] = String(hhmm).split(':').map(Number); return (a || 0) * 60 + (b || 0); };
function nightTarget(date) {
  if (!S.nightDim) return 1;
  const m = date.getHours() * 60 + date.getMinutes(), a = toMin(S.nightStart), b = toMin(S.nightEnd);
  const night = a === b ? false : a < b ? m >= a && m < b : m >= a || m < b;
  return night ? S.nightLevel : 1;
}

function setTarget(tb, i, tgt, now) {
  if (tb.target === tgt) return;
  const prev = tb.target;
  if (prev === undefined) { // launch sequence: every tube sweeps the wheel before settling
    tb.target = tgt; tb.from = null; tb.t0 = now + 350 + i * 120; tb.step = 42;
    if (tgt == null) { tb.kind = 'none'; return; }
    tb.kind = 'cycle'; tb.seq = []; let d = Math.floor(Math.random() * 10);
    for (let j = 0; j < 18; j++) { d = (d + 1) % 10; tb.seq.push(d); }
    while (d !== tgt) { d = (d + 1) % 10; tb.seq.push(d); }
    return;
  }
  tb.target = tgt; tb.from = prev; tb.t0 = now;
  const mode = S.transition;
  if (mode === 'instant') { tb.kind = 'none'; return; }
  if (prev == null || tgt == null || mode === 'fade' || i >= 4) { tb.kind = 'fade'; return; }
  tb.kind = 'cycle'; tb.seq = []; let d = prev;
  do { d = (d + 1) % 10; tb.seq.push(d); } while (d !== tgt);
  if (tb.seq.length < 7) for (let j = 0; j < 10; j++) { d = (d + 1) % 10; tb.seq.push(d); }
  tb.step = clamp(420 / tb.seq.length, 22, 45);
}

function litList(tb, now) {
  if (tb.target === undefined) return [];
  if (now < tb.t0) return tb.from == null ? [] : [{ d: tb.from, a: 1 }];
  const e = now - tb.t0;
  if (tb.kind === 'cycle') {
    const i = Math.floor(e / tb.step);
    if (i < tb.seq.length) return [{ d: tb.seq[i], a: 1 }];
    tb.kind = 'none';
  } else if (tb.kind === 'fade') {
    const p = clamp(e / FADE_MS);
    if (p < 1) { const o = []; if (tb.from != null) o.push({ d: tb.from, a: 1 - p }); if (tb.target != null) o.push({ d: tb.target, a: p }); return o; }
    tb.kind = 'none';
  }
  return tb.target == null ? [] : [{ d: tb.target, a: 1 }];
}

function flick(i, t) {
  const a = 0.965 + 0.02 * Math.sin(t * 1.7 + i * 2.1) + 0.012 * Math.sin(t * 9.3 + i * 5.7) + 0.008 * Math.sin(t * 23 + i * 1.3);
  const g = Math.sin(t * 0.37 + i * 11.1) * Math.sin(t * 0.91 + i * 3.3);
  return a - (g > 0.93 ? (g - 0.93) * 2.2 : 0);
}
function brightness(i, now) {
  const w = ease(clamp((now - startTs - 300 - i * 130) / 1400));
  const stut = w < 1 ? 0.8 + 0.2 * Math.sin(now * 0.05 + i * 3) : 1;
  return S.brightness * dim * w * stut * (S.flicker ? flick(i, now / 1000) : 1);
}

/* ------------------------------------------------------------ plasma (GL) */
let gl = null, glc = null, prog = null, U = {};
const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FS = `
precision highp float;
uniform vec2 u_res; uniform float u_k; uniform float u_time; uniform float u_mix; uniform float u_mouseOn;
uniform vec3 u_col; uniform vec2 u_mouse; uniform vec2 u_tc[6]; uniform int u_n;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x), mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x), f.y); }
float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return s; }
float sdTube(vec2 q){ return q.y<48. ? length(q-vec2(48.,48.))-43. : max(abs(q.x-48.)-43., q.y-206.); }
void main(){
  vec2 p=vec2(gl_FragCoord.x, u_res.y-gl_FragCoord.y);
  vec2 q=vec2(0.), tc=vec2(0.); float d=1e3;
  for(int i=0;i<6;i++){ if(i>=u_n) break; vec2 qq=(p-u_tc[i])/u_k; float dd=sdTube(qq); if(dd<d){ d=dd; q=qq; tc=u_tc[i]; } }
  if(d>2.){ gl_FragColor=vec4(0.); return; }
  float mask=smoothstep(1.5,-3.,d);
  vec2 uv=q/60.;
  if(u_mouseOn>.5){ vec2 m=(u_mouse-tc)/u_k/60.; vec2 dv=m-uv; float md=length(dv); uv+=dv*.35*exp(-md*md*2.); }
  float t=u_time*.35;
  vec2 w=vec2(fbm(uv*1.4+vec2(0.,t)), fbm(uv*1.4+vec2(5.2,1.3)-t*.7));
  float n=fbm(uv*2.2+2.5*w+vec2(0.,-t*1.3));
  float ridge=pow(1.-abs(n*2.-1.),3.);
  float body=smoothstep(.25,.85,fbm(uv*1.7+w*1.6+t));
  float v=clamp(body*.5+ridge*.75,0.,1.2);
  v*=.75+.25*smoothstep(0.,-14.,d);
  v*=.92+.08*sin(u_time*3.+q.y*.05);
  vec3 col=u_col*(.10+v*.95)+mix(u_col,vec3(1.,.85,.65),.6)*pow(max(v-.7,0.),2.)*.9;
  float a=mask*u_mix;
  gl_FragColor=vec4(col*a,a);
}`;

function initGL() {
  if (gl || glc === false) return;
  try {
    glc = document.createElement('canvas');
    gl = glc.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!gl) throw new Error('no webgl');
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['u_res', 'u_k', 'u_time', 'u_mix', 'u_mouseOn', 'u_col', 'u_mouse', 'u_tc', 'u_n']) U[n] = gl.getUniformLocation(prog, n);
  } catch (e) { console.warn('Plasma shader unavailable, using fallback:', e); gl = null; glc = false; }
}

function drawPlasma(now, amount) {
  const B = baked;
  if (gl) {
    if (glc.width !== cv.width || glc.height !== cv.height) { glc.width = cv.width; glc.height = cv.height; }
    gl.viewport(0, 0, glc.width, glc.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);
    const tc = new Float32Array(12);
    for (let i = 0; i < G.n; i++) { tc[i * 2] = G.tubes[i] * k; tc[i * 2 + 1] = G.gy * k; }
    gl.uniform2f(U.u_res, glc.width, glc.height); gl.uniform1f(U.u_k, k); gl.uniform1f(U.u_time, now / 1000);
    gl.uniform1f(U.u_mix, amount); gl.uniform1f(U.u_mouseOn, S.plasmaMouse && mouse.on ? 1 : 0);
    gl.uniform3f(U.u_col, B.glow[0] / 255, B.glow[1] / 255, B.glow[2] / 255);
    gl.uniform2f(U.u_mouse, mouse.x, mouse.y); gl.uniform2fv(U.u_tc, tc); gl.uniform1i(U.u_n, G.n);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1;
    ctx.drawImage(glc, 0, 0); ctx.restore();
  } else { // simple fallback: pulsing gas glow
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < G.n; i++) {
      const x = G.tubes[i], pulse = 0.7 + 0.3 * Math.sin(now / 400 + i);
      const gr = ctx.createRadialGradient(x + 48, G.gy + 130, 5, x + 48, G.gy + 130, 110);
      gr.addColorStop(0, css(B.core, 0.85 * amount * pulse)); gr.addColorStop(1, css(B.glow, 0));
      ctx.fillStyle = gr; tubePath(ctx, x + 5, G.gy + 5, 86, 200); ctx.fill();
    }
    ctx.restore();
  }
}

/* -------------------------------------------------------------------- draw */
function draw(now, dt) {
  const B = baked, date = new Date();
  const { t: digs, pm: isPM, showDate, p } = digitsNow(date);
  for (let i = 0; i < G.n; i++) setTarget(tubes[i], i, digs[i], now);

  if (!dimInit) { dim = nightTarget(date); dimInit = true; }
  dim += (nightTarget(date) - dim) * (1 - Math.exp(-dt / 1000 * 0.9));
  const eff = S.brightness * dim;
  const burst = S.hourlyBurst && p.minute === 0 && p.second < 8; // plasma flare at the top of the hour
  const goal = S.plasma || burst ? 1 : 0;
  pmix += (goal - pmix) * (1 - Math.exp(-dt / 1000 * 2.6));
  if (Math.abs(goal - pmix) < 0.002) pmix = goal;
  const pe = ease(pmix), vis = 1 - pe;
  mouse.x += (mouse.tx - mouse.x) * 0.2; mouse.y += (mouse.ty - mouse.y) * 0.2;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.drawImage(B.scene, 0, 0);
  ctx.setTransform(k, 0, 0, k, 0, 0);

  for (let i = 0; i < G.n; i++) ctx.drawImage(B.back, G.tubes[i] - M, G.gy - M, B.cw, B.ch);

  const bri = [], inten = [];
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < G.n; i++) {
    const b = brightness(i, now); bri[i] = b;
    let sum = 0;
    for (const l of litList(tubes[i], now)) {
      ctx.globalAlpha = clamp(l.a * b * vis);
      ctx.drawImage(B.digits[l.d], G.tubes[i] - M, G.gy - M, B.cw, B.ch);
      sum += l.a;
    }
    inten[i] = clamp(sum);
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';

  const warmG = ease(clamp((now - startTs - 500) / 1800));
  if (pe > 0.003) {
    const pulse = S.flicker ? 0.94 + 0.06 * Math.sin(now / 260) : 1;
    drawPlasma(now, pe * eff * warmG * pulse);
    ctx.setTransform(k, 0, 0, k, 0, 0);
  }

  for (let i = 0; i < G.n; i++) ctx.drawImage(B.front, G.tubes[i] - M, G.gy - M, B.cw, B.ch);
  ctx.drawImage(B.sockets, 0, 0, B.sockets.width / k, B.sockets.height / k);

  // light spill onto the glass edge, the base plate and the desktop
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < G.n; i++) {
    const a = clamp((inten[i] * vis + pe * 0.9) * bri[i]);
    const cx = G.tubes[i] + 48;
    ctx.globalAlpha = clamp(a * 0.6); ctx.drawImage(B.bloom, cx - 118, G.gy + 118 - 165, 236, 330);
    if (G.plate) { ctx.globalAlpha = clamp(a * 0.7); ctx.drawImage(B.pool, cx - 110, G.gy + 244 - 30, 220, 60); }
  }

  // neon separator lamps
  const ms = date.getMilliseconds();
  const sepA = S.blink && !showDate ? 0.14 + 0.86 * (ms < 500 ? clamp(ms / 50) : clamp(1 - (ms - 500) / 90)) : 1;
  ctx.globalAlpha = clamp(sepA * warmG * eff);
  for (const [x, y] of sepLamps()) ctx.drawImage(B.dot, x - 22, y - 22, 44, 44);

  if (S.hour12 && S.ampm) {
    const lp = lampPos(), a = clamp(warmG * eff);
    ctx.globalAlpha = a * (isPM ? 0.1 : 1); ctx.drawImage(B.dot, lp.am[0] - 15, lp.am[1] - 15, 30, 30);
    ctx.globalAlpha = a * (isPM ? 1 : 0.1); ctx.drawImage(B.dot, lp.pm[0] - 15, lp.pm[1] - 15, 30, 30);
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

/* -------------------------------------------------------------------- loop */
let last = 0;
function loop(ts) {
  requestAnimationFrame(loop);
  if (!S || document.hidden) return;
  const interval = 1000 / (S.fps || 60) - 1.5;
  if (ts - last < interval) return;
  const dt = Math.min(100, last ? ts - last : 16); last = ts;
  if (!startTs) startTs = ts;
  if (dirty) { bake(); dirty = false; }
  // wait for the window to finish resizing so the scene never draws stretched
  const want = G.W / G.H, have = cv.width / cv.height;
  if (Math.abs(want - have) / want > 0.03) {
    mismatchSince = mismatchSince || ts;
    if (ts - mismatchSince < 600) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); return; }
  } else mismatchSince = 0;
  draw(ts, dt);
}

/* ------------------------------------------------------------------- audio */
// Ticks and chimes are scheduled on the second boundary so they land with the visuals,
// and keep working while the window is hidden to the tray.
function onSecond() {
  if (!S) return;
  const p = tzParts(new Date());
  if (S.tick) window.NixieAudio.tick();
  if (S.chime && p.minute === 0 && p.second === 0) window.NixieAudio.chime();
}
(function schedule() { setTimeout(() => { onSecond(); schedule(); }, 1002 - (Date.now() % 1000)); })();
setInterval(() => { if (S) window.NixieAudio.update(S, ease(pmix)); }, 250);

/* ------------------------------------------------------------------ input */
cv.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  cv.setPointerCapture(e.pointerId); api.dragStart();
});
const endDrag = (e) => { if (cv.hasPointerCapture(e.pointerId)) cv.releasePointerCapture(e.pointerId); api.dragEnd(); };
cv.addEventListener('pointerup', endDrag);
cv.addEventListener('pointercancel', endDrag);
cv.addEventListener('pointermove', (e) => { mouse.tx = e.clientX * dpr; mouse.ty = e.clientY * dpr; if (!mouse.on) { mouse.x = mouse.tx; mouse.y = mouse.ty; } mouse.on = true; });
document.documentElement.addEventListener('mouseleave', () => { mouse.on = false; });
cv.addEventListener('dblclick', () => S && api.patch({ plasma: !S.plasma }));
window.addEventListener('contextmenu', (e) => { e.preventDefault(); api.menu(); });
window.addEventListener('wheel', (e) => { e.preventDefault(); api.wheel(e.deltaY); }, { passive: false });
document.getElementById('btn-settings').addEventListener('click', () => api.openSettings());
document.getElementById('btn-min').addEventListener('click', () => api.minimize());
document.getElementById('btn-close').addEventListener('click', () => api.quit());

/* -------------------------------------------------------------------- boot */
resize();
api.onSettings(onSettings);
api.getSettings().then((s) => { onSettings(s); requestAnimationFrame(loop); });
})();
