// 마을 배치도 → 3D 마을: 바닥 그림(길·광장·물·용암), 못 가는 곳 격자, 장식 만들기
import * as THREE from 'three';
import { TILE_SIZE } from './data/tiles.js?v=12100123';
import { packUrl } from './pack.js?v=12100123';
import { LAYOUTS } from './data/layouts.js?v=12100123';
import { F } from './save.js?v=12100123';

// 그림 비율(16:9)과 같은 크기의 마을. 끝에서 끝까지 걸어서 약 27초
export const MAP_W = 120, MAP_D = 67.5;
export const toX = u => (u / 100 - 0.5) * MAP_W;
export const toZ = v => (v / 100 - 0.5) * MAP_D;
export const toU = x => (x / MAP_W + 0.5) * 100;
export const toV = z => (z / MAP_D + 0.5) * 100;
export const uw = w => w * MAP_W / 100; // u 단위 폭 → 미터
export const villageMapImage = vid => packUrl(`assets/images/village_maps/${vid}.jpg`);

const clone = o => JSON.parse(JSON.stringify(o));
export function defaultLayout(vid) { return clone(LAYOUTS[vid]); }
/** 아빠가 편집기에서 저장한 배치가 있으면 그것, 없으면 기본 배치 */
export function getLayout(vid) {
  const saved = F().layouts?.[vid];
  const base = defaultLayout(vid);
  if (!saved) return base;
  const out = { ...base, ...clone(saved) };
  out.theme = base.theme; // 색은 코드 기본값 사용
  return out;
}

const KIND_COLOR = {
  water: '#3aa8e0', lava: '#ff5a12', choco: '#6b3a22', pool: '#7fcfae', hill: '#f4f9fd', metal: '#6f7884',
  void: '#5ab7ec', ice: '#cfe9f7', dirt: '#8a4f33', flowers: '#8fd36a', sand: '#f3d79a', oasis: '#7cc457', rockfloor: '#c99a6a',
};
const colorOf = (kind, L) => (kind === 'water' && L.theme.water) || (kind === 'void' && L.theme.void) || KIND_COLOR[kind] || '#888';

// ---------------- 바닥 그림 ----------------
// 각진 다각형을 둥글게 (Chaikin) — 호수·용암·꽃밭 가장자리를 자연스럽게
export function smooth(pts, it = 3) { let p = pts; for (let k = 0; k < it; k++) { const q = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } p = q; } return p; }
function poly(ctx, pts, sx, sy) { ctx.beginPath(); pts.forEach(([u, v], i) => i ? ctx.lineTo(u * sx, v * sy) : ctx.moveTo(u * sx, v * sy)); ctx.closePath(); }
function line(ctx, pts, sx, sy) { ctx.beginPath(); pts.forEach(([u, v], i) => i ? ctx.lineTo(u * sx, v * sy) : ctx.moveTo(u * sx, v * sy)); }
function speckle(ctx, w, h, base, n, a = 0.35, r0 = 2, r1 = 7) {
  const c = new THREE.Color(base);
  for (let i = 0; i < n; i++) {
    ctx.globalAlpha = a; ctx.fillStyle = '#' + c.clone().offsetHSL(0, 0, (Math.random() - 0.5) * 0.12).getHexString();
    ctx.beginPath(); ctx.arc(Math.random() * w, Math.random() * h, r0 + Math.random() * (r1 - r0), 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function noisePattern(ctx, base) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, 128, 128); speckle(x, 128, 128, base, 90, 0.4, 1, 4);
  return ctx.createPattern(c, 'repeat');
}

/** 바닥 그림(색 지도)과 빛나는 부분(용암) 그림을 만듦 */
export function paintGround(L, W = 2048, tiles = null) {
  // tiles = { set: TILE_SETS[마을], imgs: {t1: Image…} } 이 있으면: 기본 땅은 투명(아래 판에 타일을 반복), 길·광장·물 등은 타일 무늬로 칠함
  const T = tiles && tiles.imgs?.[tiles.set?.ground] ? tiles : null;
  if (T) W = 3072;
  const H = Math.round(W * MAP_D / MAP_W), sx = W / 100, sy = H / 100, uw = W / 100;
  const tilePx = W / MAP_W * (T?.set.size || TILE_SIZE), pats = {};
  const tpat = (ctx, name) => { const im = name && T?.imgs[name]; if (!im) return null; if (!pats[name]) { const c = document.createElement('canvas'); c.width = c.height = Math.round(tilePx); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); pats[name] = c; } return ctx.createPattern(pats[name], 'repeat'); };
  const kindPat = (ctx, kind) => tpat(ctx, T?.set.kinds?.[kind]);
  const shore = ctx => kindPat(ctx, 'sand') || kindPat(ctx, 'rockfloor') || (T?.set.kinds?.sand ? 'rgba(243,215,154,.95)' : '#b9b2a6'); // 모래가 없는 마을은 돌 물가
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  const ev = document.createElement('canvas'); ev.width = W / 4; ev.height = H / 4; const e = ev.getContext('2d');
  e.fillStyle = '#000'; e.fillRect(0, 0, ev.width, ev.height); e.scale(0.25, 0.25);
  const th = L.theme;
  g.lineJoin = g.lineCap = 'round';
  // 바탕
  if (T) { // 타일 모드: 바깥(바다·하늘)과 기본 땅은 아래 판이 보여 줌
    if (L.land) {
      for (const p of L.land) { poly(g, p, sx, sy); g.lineWidth = uw * 1.6; g.strokeStyle = L.landKind === 'void' ? 'rgba(255,255,255,.9)' : (kindPat(g, 'sand') || '#f3d79a'); g.stroke(); }
      g.fillStyle = tpat(g, T.set.ground); for (const p of L.land) { poly(g, p, sx, sy); g.fill(); }
    }
  } else if (L.land) {
    g.fillStyle = colorOf(L.landKind, L); g.fillRect(0, 0, W, H);
    if (L.landKind === 'water') { g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 3; for (let i = 0; i < 160; i++) { const x = Math.random() * W, y = Math.random() * H; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 14, y - 6, x + 28, y); g.stroke(); } }
    if (L.landKind === 'void') { g.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 40; i++) { g.beginPath(); g.ellipse(Math.random() * W, Math.random() * H, 30 + Math.random() * 60, 12 + Math.random() * 20, 0, 0, 7); g.fill(); } }
    for (const p of L.land) { // 땅 테두리(모래/구름 가장자리) → 땅
      poly(g, p, sx, sy); g.lineWidth = uw * 1.6; g.strokeStyle = L.landKind === 'void' ? '#ffffff' : '#f3d79a'; g.stroke();
    }
    g.fillStyle = noisePattern(g, th.ground);
    for (const p of L.land) { poly(g, p, sx, sy); g.fill(); }
  } else { g.fillStyle = noisePattern(g, th.ground); g.fillRect(0, 0, W, H); }
  // 무늬 면
  for (const a of L.areas || []) {
    const ap = kindPat(g, a.kind);
    if (ap) { // 타일 모드: 둥근 모양 + 가장자리가 부드럽게 섞이도록
      const lay = document.createElement('canvas'); lay.width = W; lay.height = H; const lg = lay.getContext('2d');
      lg.fillStyle = ap; lg.filter = `blur(${Math.round(uw * 0.6)}px)`; lg.fillStyle = '#000'; poly(lg, smooth(a.pts), sx, sy); lg.fill(); lg.filter = 'none';
      lg.globalCompositeOperation = 'source-in'; lg.fillStyle = kindPat(lg, a.kind); lg.fillRect(0, 0, W, H);
      g.drawImage(lay, 0, 0);
    } else { g.fillStyle = noisePattern(g, colorOf(a.kind, L)); poly(g, a.pts, sx, sy); g.fill(); }
    if (a.kind === 'flowers' && !kindPat(g, a.kind)) for (let i = 0; i < 260; i++) { const [u, v] = randomIn(a.pts); g.fillStyle = ['#ff8fb8', '#fff27a', '#ffffff', '#b98aff', '#ff6b6b'][i % 5]; g.beginPath(); g.arc(u * sx, v * sy, 3 + Math.random() * 2, 0, 7); g.fill(); }
    if (a.kind === 'ice') { g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; for (let i = 0; i < 40; i++) { const [u, v] = randomIn(a.pts); g.beginPath(); g.moveTo(u * sx, v * sy); g.lineTo(u * sx + (Math.random() - .5) * 80, v * sy + (Math.random() - .5) * 60); g.stroke(); } }
  }
  // 길
  for (const p of L.paths || []) {
    const col = p.kind === 'track' ? '#7a8290' : p.kind === 'pink' ? '#f4a8b8' : p.kind === 'stripe' ? '#e8833a' : th.path;
    const pp = T && ((p.kind && kindPat(g, p.kind)) || tpat(g, T.set.path));
    line(g, p.pts, sx, sy); g.strokeStyle = new THREE.Color(col).offsetHSL(0, 0, -0.18).getStyle(); g.globalAlpha = pp ? 0.55 : 1; g.lineWidth = p.w * uw + (pp ? 10 : 6); g.stroke(); g.globalAlpha = 1;
    line(g, p.pts, sx, sy); g.strokeStyle = pp || col; g.lineWidth = p.w * uw; g.stroke();
    if (pp) continue;
    if (p.kind === 'track') { line(g, p.pts, sx, sy); g.strokeStyle = '#5fe0e0'; g.lineWidth = 3; g.setLineDash([18, 14]); g.stroke(); g.setLineDash([]); }
    if (p.kind === 'stripe') { line(g, p.pts, sx, sy); g.strokeStyle = '#3a3a3a'; g.lineWidth = p.w * uw * 0.9; g.setLineDash([16, 16]); g.stroke(); g.setLineDash([]); }
  }
  // 광장
  if (L.fountain) {
    const [cu, cv2] = L.fountain, r = L.plazaR * uw, cx = cu * sx, cy = cv2 * sy, pc = th.plaza;
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip();
    const plp = T && tpat(g, T.set.plaza);
    if (plp) { g.fillStyle = plp; g.fillRect(cx - r, cy - r, r * 2, r * 2); }
    else if (L.plazaStyle === 'tiles' || L.plazaStyle === 'metal') {
      const t = r / 4.5;
      for (let y = -r; y < r; y += t) for (let x = -r; x < r; x += t) { g.fillStyle = pc[(Math.round(x / t) + Math.round(y / t) * 2 + 99) % 3]; g.fillRect(cx + x + 1, cy + y + 1, t - 2, t - 2); }
      if (L.plazaStyle === 'tiles') { g.fillStyle = 'rgba(255,255,255,.75)'; g.font = `${Math.round(t * 0.6)}px sans-serif`; g.textAlign = 'center'; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.fillText('★', cx + Math.cos(a) * r * 0.7, cy + Math.sin(a) * r * 0.7 + t * 0.2); } }
    } else if (L.plazaStyle === 'stone') {
      g.fillStyle = pc[0]; g.fillRect(cx - r, cy - r, r * 2, r * 2);
      for (let i = 0; i < 70; i++) { g.fillStyle = pc[1 + (i % 2)]; g.beginPath(); g.ellipse(cx + (Math.random() - .5) * r * 2, cy + (Math.random() - .5) * r * 2, 14 + Math.random() * 20, 10 + Math.random() * 14, Math.random() * 3, 0, 7); g.fill(); }
    } else if (L.plazaStyle === 'ice') {
      g.fillStyle = '#ffffff'; g.fillRect(cx - r, cy - r, r * 2, r * 2);
      g.strokeStyle = '#dfeaf2'; g.lineWidth = 2; for (let y = -r; y < r; y += 16) { g.beginPath(); g.moveTo(cx - r, cy + y); g.lineTo(cx + r, cy + y); g.stroke(); }
      g.fillStyle = '#9fd8f2'; g.beginPath(); g.ellipse(cx, cy, r * 0.62, r * 0.42, 0, 0, 7); g.fill();
    } else { g.fillStyle = pc[0]; g.fillRect(cx - r, cy - r, r * 2, r * 2); }
    g.restore();
    g.beginPath(); g.arc(cx, cy, r, 0, 7); g.lineWidth = uw * 0.8; g.strokeStyle = L.plazaStyle === 'metal' ? '#f2b934' : 'rgba(255,255,255,.8)'; g.stroke();
  }
  // 막힌 곳 (물·용암·초콜릿·온천·언덕)
  const fillBlock = (kind, draw) => {
    const col = colorOf(kind, L), kp = kindPat(g, kind);
    const wet = kp && /water|pool|oasis/.test(kind);
    if (wet) { draw(); g.strokeStyle = shore(g); g.lineWidth = uw * 1.4; g.lineJoin = 'round'; g.stroke(); } // 모래 물가
    draw(); g.fillStyle = kp || col; g.fill();
    if (wet) { draw(); g.save(); g.clip(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = uw * 0.35; g.setLineDash([uw * 0.8, uw * 0.5]); draw(); g.stroke(); g.setLineDash([]); g.restore(); return; } // 물가 하얀 물결
    if (kind !== 'void' && kind !== 'metal') { draw(); g.lineWidth = uw * 0.7; g.strokeStyle = kind === 'pool' ? '#8a8a8a' : new THREE.Color(col).offsetHSL(0, 0, kind === 'lava' ? -0.25 : 0.12).getStyle(); g.stroke(); }
    if (kind === 'pool' && !kp) { draw(); g.save(); g.clip(); g.fillStyle = 'rgba(255,255,200,.7)'; for (let i = 0; i < 30; i++) { g.beginPath(); g.arc(Math.random() * W, Math.random() * H, 4 + Math.random() * 6, 0, 7); g.fill(); } g.restore(); }
    if (kind === 'lava') { e.save(); draw.call(null, e); e.fillStyle = '#ff7a2a'; e.fill(); e.restore(); }
    if (kind === 'metal' && !kp) { draw(); g.save(); g.clip(); g.strokeStyle = '#4a525c'; g.lineWidth = 3; for (let x = 0; x < W; x += 26) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } g.restore(); }
  };
  for (const b of L.blocks || []) { const pts = T && b.kind !== 'metal' ? smooth(b.pts) : b.pts; fillBlock(b.kind, (c = g) => poly(c, pts, sx, sy)); }
  for (const r of L.rivers || []) {
    const col = colorOf(r.kind, L);
    const rp = kindPat(g, r.kind), wetR = rp && /water|pool/.test(r.kind);
    line(g, r.pts, sx, sy); g.strokeStyle = wetR ? shore(g) : new THREE.Color(col).offsetHSL(0, 0, r.kind === 'lava' ? -0.25 : 0.12).getStyle(); g.lineWidth = r.w * uw + (wetR ? uw * 1.4 : 10); g.stroke();
    line(g, r.pts, sx, sy); g.strokeStyle = rp || col; g.lineWidth = r.w * uw; g.stroke();
    if (wetR) { line(g, r.pts, sx, sy); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = uw * 0.3; g.setLineDash([uw * 0.8, uw * 0.6]); g.stroke(); g.setLineDash([]); } // 물결
    if (r.kind === 'lava') { line(e, r.pts, sx, sy); e.strokeStyle = '#ff7a2a'; e.lineWidth = r.w * uw; e.lineCap = 'round'; e.stroke(); }
  }
  // 절벽 벽 아래 그림자
  for (const w of L.walls || []) { line(g, w.pts, sx, sy); g.strokeStyle = 'rgba(80,40,20,.35)'; g.lineWidth = w.w * uw + 18; g.stroke(); }
  // 다리
  for (const b of L.bridges || []) {
    const ax = b.a[0] * sx, ay = b.a[1] * sy, bx = b.b[0] * sx, by = b.b[1] * sy, len = Math.hypot(bx - ax, by - ay), wpx = b.w * uw;
    g.save(); g.translate(ax, ay); g.rotate(Math.atan2(by - ay, bx - ax));
    const rainbow = L.landKind === 'void';
    for (let x = 0; x < len; x += 14) { g.fillStyle = rainbow ? ['#ff8a8a', '#ffc27a', '#fff07a', '#8fe08f', '#8ac8ff', '#c49bff'][Math.floor(x / 14) % 6] : (Math.floor(x / 14) % 2 ? '#b98552' : '#a8743f'); g.fillRect(x, -wpx / 2, 12, wpx); }
    g.fillStyle = rainbow ? '#ffffff' : '#7a4f2a'; g.fillRect(0, -wpx / 2 - 4, len, 5); g.fillRect(0, wpx / 2 - 1, len, 5);
    g.restore();
  }
  return { color: cv, emissive: ev, tiled: !!T };
}
function randomIn(pts) {
  let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const [u, v] of pts) { u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  for (let i = 0; i < 30; i++) { const u = u0 + Math.random() * (u1 - u0), v = v0 + Math.random() * (v1 - v0); if (inPoly(u, v, pts)) return [u, v]; }
  return [(u0 + u1) / 2, (v0 + v1) / 2];
}
export function inPoly(u, v, pts) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [ui, vi] = pts[i], [uj, vj] = pts[j]; if ((vi > v) !== (vj > v) && u < (uj - ui) * (v - vi) / (vj - vi) + ui) c = !c; }
  return c;
}

// ---------------- 못 가는 곳 격자 (0.5m 칸) ----------------
export function blockGrid(L, cell = 0.5) {
  const GW = Math.round(MAP_W / cell), GH = Math.round(MAP_D / cell), sx = GW / 100, sy = GH / 100, uw = GW / 100;
  const cv = document.createElement('canvas'); cv.width = GW; cv.height = GH; const g = cv.getContext('2d');
  g.lineCap = g.lineJoin = 'round';
  g.fillStyle = '#fff'; g.fillRect(0, 0, GW, GH);
  g.fillStyle = '#000'; g.strokeStyle = '#000';
  if (L.land) { g.fillRect(0, 0, GW, GH); g.fillStyle = '#fff'; for (const p of L.land) { poly(g, p, sx, sy); g.fill(); } g.fillStyle = '#000'; }
  for (const b of L.blocks || []) { poly(g, b.pts, sx, sy); g.fill(); }
  for (const r of L.rivers || []) { line(g, r.pts, sx, sy); g.lineWidth = r.w * uw; g.stroke(); }
  for (const w of L.walls || []) { line(g, w.pts, sx, sy); g.lineWidth = w.w * uw; g.stroke(); }
  // 다리는 다시 지나갈 수 있게 (양 끝을 조금 늘려서 땅과 이어지게)
  g.strokeStyle = '#fff'; g.lineCap = 'butt';
  for (const b of L.bridges || []) {
    const dx = b.b[0] - b.a[0], dy = b.b[1] - b.a[1], d = Math.hypot(dx, dy) || 1, ex = dx / d * 1.2, ey = dy / d * 1.2;
    g.beginPath(); g.moveTo((b.a[0] - ex) * sx, (b.a[1] - ey) * sy); g.lineTo((b.b[0] + ex) * sx, (b.b[1] + ey) * sy); g.lineWidth = b.w * uw * 0.9; g.stroke();
  }
  const data = g.getImageData(0, 0, GW, GH).data, grid = new Uint8Array(GW * GH);
  for (let i = 0; i < grid.length; i++) grid[i] = data[i * 4] < 128 ? 1 : 0;
  return {
    GW, GH, grid,
    at(x, z) { const gx = Math.floor((x + MAP_W / 2) / cell), gz = Math.floor((z + MAP_D / 2) / cell); if (gx < 0 || gz < 0 || gx >= GW || gz >= GH) return 1; return grid[gz * GW + gx]; },
  };
}

// ---------------- 장식 (3D 파일이 없을 때의 기본 모양) ----------------
const clay = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; return m; };
const TREE_STYLE = {
  round: ['#5fae4f', '#8b5e3c'], night: ['#4a3f8f', '#3b2f4a'], puff: ['#f7c6dc', '#d9b48a'], cupcake: ['#ffd1e1', '#d89a5a'],
  snowpine: ['#2f6f6a', '#6b4a33'], dead: ['#3a2c28', '#3a2c28'], cactus: ['#5aa04a', '#5aa04a'], palm: ['#4caf50', '#a8794d'],
};
export function makeDeco(type, theme = {}, s = 1) {
  const g = new THREE.Group(); let collide = 0.6, block = true;
  const tree = type === 'tree' ? (theme.tree || 'round') : type;
  const [leaf, trunk] = TREE_STYLE[tree] || TREE_STYLE.round;
  switch (tree) {
    case 'round': case 'night': case 'puff':
      g.add(mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.5, 8), clay(trunk), 0, 0.75));
      for (let k = 0; k < 3; k++) g.add(mesh(new THREE.SphereGeometry(1.05 - k * 0.15, 16, 12), clay(new THREE.Color(leaf).offsetHSL(0, 0, k * 0.04)), (k - 1) * 0.5, 2 + (k % 2) * 0.5, (k % 2) * 0.3));
      if (tree === 'night') for (let k = 0; k < 6; k++) g.add(mesh(new THREE.SphereGeometry(0.07, 6, 4), clay('#bff7ff', { emissive: '#8ff', emissiveIntensity: 1.5 }), Math.cos(k) * 1.1, 2 + Math.sin(k * 3) * 0.6, Math.sin(k) * 1.1));
      break;
    case 'snowpine': case 'pine':
      g.add(mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.8, 8), clay(trunk), 0, 0.4));
      for (let k = 0; k < 3; k++) { g.add(mesh(new THREE.ConeGeometry(1.3 - k * 0.3, 1.4, 9), clay(leaf), 0, 1.2 + k * 0.85)); if (tree === 'snowpine') g.add(mesh(new THREE.ConeGeometry(0.9 - k * 0.25, 0.6, 9), clay('#ffffff'), 0, 1.7 + k * 0.85)); }
      break;
    case 'cupcake':
      g.add(mesh(new THREE.CylinderGeometry(0.75, 0.55, 0.9, 14), clay('#e0a66a'), 0, 0.45));
      g.add(mesh(new THREE.SphereGeometry(0.9, 16, 10, 0, 7, 0, Math.PI / 2), clay(leaf), 0, 0.9));
      g.add(mesh(new THREE.SphereGeometry(0.2, 10, 8), clay('#ff3b5c'), 0, 1.85));
      break;
    case 'dead':
      g.add(mesh(new THREE.CylinderGeometry(0.12, 0.3, 2.6, 6), clay(trunk), 0, 1.3));
      for (let k = 0; k < 3; k++) { const b = mesh(new THREE.CylinderGeometry(0.05, 0.1, 1.1, 5), clay(trunk), (k - 1) * 0.35, 1.8 + k * 0.25); b.rotation.z = (k - 1) * 0.8 + 0.2; g.add(b); }
      collide = 0.4; break;
    case 'cactus':
      g.add(mesh(new THREE.CapsuleGeometry(0.32, 1.6, 6, 10), clay(leaf), 0, 1.1));
      for (const sd of [-1, 1]) { const a = mesh(new THREE.CapsuleGeometry(0.18, 0.6, 4, 8), clay(leaf), sd * 0.5, 1.2 + sd * 0.2); g.add(a); }
      collide = 0.45; break;
    case 'palm': {
      for (let k = 0; k < 6; k++) { const seg = mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.55, 8), clay(trunk), k * 0.06, 0.28 + k * 0.5); g.add(seg); }
      for (let k = 0; k < 6; k++) { const lf = mesh(new THREE.ConeGeometry(0.35, 2, 4), clay(leaf), 0.4, 3.1); lf.rotation.set(Math.PI / 2.6, k / 6 * Math.PI * 2, 0); lf.position.add(new THREE.Vector3(Math.sin(k / 6 * 6.28) * 0.7, 0, Math.cos(k / 6 * 6.28) * 0.7)); g.add(lf); }
      collide = 0.45; break;
    }
    case 'bush': for (let k = 0; k < 3; k++) g.add(mesh(new THREE.SphereGeometry(0.55 - k * 0.08, 12, 10), clay(new THREE.Color(TREE_STYLE[theme.tree]?.[0] || '#5fae4f').offsetHSL(0, 0, 0.05)), (k - 1) * 0.45, 0.4, (k % 2) * 0.2)); block = false; break;
    case 'rock': { const m = mesh(new THREE.DodecahedronGeometry(0.85, 0), clay(theme.rock || '#9a9a9a', { flatShading: true }), 0, 0.45); m.scale.y = 0.7; g.add(m); collide = 0.8; break; }
    case 'crystal': for (let k = 0; k < 4; k++) { const c = mesh(new THREE.OctahedronGeometry(0.35 + (k % 2) * 0.15, 0), clay(['#c9a8ff', '#9fe8ff', '#ffb0e0', '#ffe07a'][k], { emissive: ['#7a4fff', '#2fbfff', '#ff5fbf', '#ffb02f'][k], emissiveIntensity: 0.45, flatShading: true }), (k - 1.5) * 0.3, 0.6 + (k % 2) * 0.3); c.scale.y = 2; g.add(c); } collide = 0.5; break;
    case 'lamp': g.add(mesh(new THREE.CylinderGeometry(0.07, 0.1, 2.2, 8), clay('#4a4a5a'), 0, 1.1)); g.add(mesh(new THREE.SphereGeometry(0.28, 12, 10), clay('#fff3b0', { emissive: '#ffd36a', emissiveIntensity: 1.4 }), 0, 2.35)); collide = 0.25; break;
    case 'chest': g.add(mesh(new THREE.BoxGeometry(0.9, 0.55, 0.6), clay('#a8642f'), 0, 0.28)); { const _m = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 12, 1, false, 0, Math.PI), clay('#c27a3a'), 0, 0.55); _m.rotation.z = Math.PI / 2; g.add(_m); } g.add(mesh(new THREE.BoxGeometry(0.15, 0.2, 0.05), clay('#ffd23f'), 0, 0.45, 0.31)); collide = 0.5; break;
    case 'mushroom': g.add(mesh(new THREE.CylinderGeometry(0.3, 0.38, 0.9, 12), clay('#f6ecd8'), 0, 0.45)); g.add(mesh(new THREE.SphereGeometry(0.75, 16, 10, 0, 7, 0, Math.PI / 2), clay('#e8413c'), 0, 0.85)); for (let k = 0; k < 5; k++) g.add(mesh(new THREE.SphereGeometry(0.1, 8, 6), clay('#ffffff'), Math.cos(k * 1.3) * 0.5, 1.2, Math.sin(k * 1.3) * 0.5)); collide = 0.55; break;
    case 'flowers': for (let k = 0; k < 9; k++) g.add(mesh(new THREE.SphereGeometry(0.12, 8, 6), clay(['#ff8fb8', '#fff27a', '#ffffff', '#b98aff'][k % 4]), Math.cos(k * 2.4) * (0.2 + k * 0.08), 0.2, Math.sin(k * 2.4) * (0.2 + k * 0.08))); block = false; break;
    case 'lollipop': g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 2, 6), clay('#ffffff'), 0, 1)); { const d = mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.15, 20), clay(['#ff8fb8', '#7fd4ff', '#ffe066'][Math.floor(Math.random() * 3)]), 0, 2.2); d.rotation.x = Math.PI / 2; g.add(d); } collide = 0.3; break;
    case 'snowman': g.add(mesh(new THREE.SphereGeometry(0.5, 14, 10), clay('#ffffff'), 0, 0.45)); g.add(mesh(new THREE.SphereGeometry(0.35, 14, 10), clay('#ffffff'), 0, 1.1)); { const _m = mesh(new THREE.ConeGeometry(0.06, 0.3, 6), clay('#ff8a3a'), 0, 1.12, 0.38); _m.rotation.x = Math.PI / 2; g.add(_m); } collide = 0.5; break;
    case 'flame': { const f = mesh(new THREE.ConeGeometry(0.7, 1.8, 8), clay('#ff8a2a', { emissive: '#ff5a00', emissiveIntensity: 0.9 }), 0, 0.9); g.add(f); g.add(mesh(new THREE.ConeGeometry(0.4, 1.1, 8), clay('#ffd24a', { emissive: '#ffb000', emissiveIntensity: 1 }), 0, 0.8)); collide = 0.5; break; }
    case 'volcano': g.add(mesh(new THREE.ConeGeometry(1.8, 1.8, 10, 1, true), clay('#4a3a36', { flatShading: true }), 0, 0.9)); { const _m = mesh(new THREE.CircleGeometry(0.5, 12), clay('#ff6a1f', { emissive: '#ff4a00', emissiveIntensity: 1.2 }), 0, 1.6); _m.rotation.x = -Math.PI / 2; g.add(_m); } collide = 1.6; break;
    case 'robot': g.add(mesh(new THREE.BoxGeometry(0.5, 0.6, 0.4), clay('#b8c0c8'), 0, 0.6)); g.add(mesh(new THREE.BoxGeometry(0.4, 0.35, 0.35), clay('#d8dde2'), 0, 1.1)); g.add(mesh(new THREE.BoxGeometry(0.3, 0.08, 0.02), clay('#5fe0e0', { emissive: '#2fd0d0' }), 0, 1.12, 0.18)); collide = 0.4; break;
    case 'gear': { const m = mesh(new THREE.TorusGeometry(0.35, 0.12, 6, 10), clay('#8a929c', { metalness: 0.4 }), 0, 0.4); g.add(m); block = false; break; }
    case 'coil': for (let k = 0; k < 5; k++) { const _m = mesh(new THREE.TorusGeometry(0.4, 0.07, 6, 16), clay('#5fe0e0', { emissive: '#2fc0d0', emissiveIntensity: 0.8 }), 0, 0.3 + k * 0.35); _m.rotation.x = Math.PI / 2; g.add(_m); } collide = 0.6; break;
    case 'balloon': g.add(mesh(new THREE.SphereGeometry(1, 16, 12), clay(['#f9b8d0', '#bfe1fb', '#fbe7a6'][Math.floor(Math.random() * 3)]), 0, 3.2)); g.add(mesh(new THREE.BoxGeometry(0.6, 0.45, 0.6), clay('#c08a5a'), 0, 1.4)); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 4), clay('#8a6a4a'), a * 0.28, 2.1, b * 0.28)); collide = 0.6; break;
    case 'windmill': { g.add(mesh(new THREE.CylinderGeometry(0.6, 0.9, 3, 10), clay('#c9c0d8'), 0, 1.5)); const hub = new THREE.Group(); hub.position.set(0, 3, 0.7); for (let k = 0; k < 4; k++) { const b = mesh(new THREE.BoxGeometry(0.3, 1.8, 0.05), clay(['#ff9ab8', '#ffd36a', '#9be37a', '#8ac8ff'][k]), 0, 0.9); const arm = new THREE.Group(); arm.rotation.z = k * Math.PI / 2; arm.add(b); hub.add(arm); } g.add(hub); g.userData.spin = hub; collide = 1; break; }
    case 'umbrella': g.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 2, 6), clay('#ffffff'), 0, 1)); g.add(mesh(new THREE.ConeGeometry(1.1, 0.5, 10), clay(['#ff6b6b', '#6bb8ff'][Math.floor(Math.random() * 2)]), 0, 2.1)); block = false; break;
    case 'coral': for (let k = 0; k < 4; k++) { const c = mesh(new THREE.CapsuleGeometry(0.1, 0.6, 4, 6), clay('#ff7a8a'), (k - 1.5) * 0.18, 0.4); c.rotation.z = (k - 1.5) * 0.4; g.add(c); } block = false; break;
    case 'cart': { // 광산 수레: 나무 몸통 + 쇠 테두리 + 바퀴 4개 + 보라 광물 더미, 아래엔 짧은 레일
      const wood = clay('#9a6234'), iron = clay('#4d4f57', { metalness: 0.3 }), ore = clay('#b06bff', { emissive: '#7a3fff', emissiveIntensity: 0.45, flatShading: true });
      for (const sx of [-0.32, 0.32]) { g.add(mesh(new THREE.BoxGeometry(0.07, 0.05, 2.4), iron, sx, 0.03)); }
      for (let k = -2; k <= 2; k++) g.add(mesh(new THREE.BoxGeometry(0.95, 0.06, 0.16), clay('#7a4f2c'), 0, 0.01, k * 0.5));
      const body = mesh(new THREE.BoxGeometry(0.95, 0.5, 1.15), wood, 0, 0.55); g.add(body);
      for (const y of [0.34, 0.78]) g.add(mesh(new THREE.BoxGeometry(1.0, 0.06, 1.2), iron, 0, y));
      for (const sx of [-0.52, 0.52]) for (const sz of [-0.38, 0.38]) { const w = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 14), iron, sx, 0.2, sz); w.rotation.z = Math.PI / 2; g.add(w); }
      for (let k = 0; k < 6; k++) { const c = mesh(new THREE.OctahedronGeometry(0.16 + (k % 3) * 0.05, 0), ore, Math.cos(k * 2.1) * 0.25, 0.85 + (k % 2) * 0.08, Math.sin(k * 2.1) * 0.35); c.rotation.set(k, k * 0.7, 0); c.scale.y = 1.6; g.add(c); }
      collide = 0.7; break; }
    case 'logs': for (let k = 0; k < 2; k++) { const l = mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.6, 8), clay('#9a6a44'), 0, 0.2 + k * 0.32, (k - 0.5) * 0.2); l.rotation.z = Math.PI / 2; g.add(l); } collide = 0.5; break;
    case 'firepit': for (let k = 0; k < 8; k++) g.add(mesh(new THREE.DodecahedronGeometry(0.15, 0), clay('#8a8a8a'), Math.cos(k / 8 * 6.28) * 0.45, 0.1, Math.sin(k / 8 * 6.28) * 0.45)); g.add(mesh(new THREE.ConeGeometry(0.25, 0.5, 6), clay('#ff9a3a', { emissive: '#ff6a00', emissiveIntensity: 1 }), 0, 0.3)); collide = 0.5; break;
    case 'mound': { const m = mesh(new THREE.SphereGeometry(0.8, 12, 8, 0, 7, 0, Math.PI / 2), clay('#b8794a'), 0, 0); m.scale.y = 0.5; g.add(m); block = false; break; }
    default: g.add(mesh(new THREE.SphereGeometry(0.4, 10, 8), clay('#999'), 0, 0.4)); block = false;
  }
  g.scale.setScalar(s);
  g.userData.radius = collide * s; g.userData.block = block; g.userData.height = 2 * s;
  return g;
}

// 놀이터 (그네 + 미끄럼틀)
export function makePlayground() {
  const g = new THREE.Group();
  const pink = clay('#ff8fb8'), blue = clay('#6fb8ff'), yel = clay('#ffd36a');
  for (const s of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.8, 8), pink, -2 + s * 1.3, 1.4, 0));
  const bar = mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.9, 8), pink, -2, 2.8, 0); bar.rotation.z = Math.PI / 2; g.add(bar);
  g.add(mesh(new THREE.BoxGeometry(0.8, 0.1, 0.4), blue, -2, 0.7, 0));
  g.add(mesh(new THREE.BoxGeometry(1.2, 1.6, 1.2), yel, 1.6, 0.8, -0.6));
  const slide = mesh(new THREE.BoxGeometry(0.8, 0.1, 2.6), blue, 1.6, 0.85, 1.1); slide.rotation.x = 0.55; g.add(slide);
  g.userData.radius = 3; g.userData.height = 2.9;
  return g;
}

// 마을 가장자리 (그림 테두리 느낌: 나무숲 / 바위 절벽 / 구름 / 벽)
export function makeEdge(L, rect) {
  const th = L.theme, style = th.edgeStyle || 'trees', grp = new THREE.Group();
  const pts = [];
  const step = style === 'wall' ? 3.2 : 2.6;
  for (let x = rect.x0 - 2; x <= rect.x1 + 2; x += step) pts.push([x, rect.z0 - 2.2], [x, rect.z1 + 2.2]);
  for (let z = rect.z0; z <= rect.z1; z += step) pts.push([rect.x0 - 2.2, z], [rect.x1 + 2.2, z]);
  let geo, mat;
  if (style === 'trees' || style === 'palms' || style === 'snowtrees') { geo = new THREE.ConeGeometry(1.7, 4.8, 8); mat = clay(style === 'snowtrees' ? '#2f6f6a' : th.edge); }
  else if (style === 'clouds') { geo = new THREE.SphereGeometry(2.4, 14, 10); mat = clay('#ffffff'); }
  else if (style === 'wall') { geo = new THREE.BoxGeometry(3.2, 2.2, 1.2); mat = clay(th.edge, { metalness: 0.3 }); }
  else if (style === 'choco') { geo = new THREE.SphereGeometry(2.3, 12, 8); mat = clay(th.edge); }
  else { geo = new THREE.DodecahedronGeometry(2.2, 0); mat = clay(th.edge, { flatShading: true }); }
  const inst = new THREE.InstancedMesh(geo, mat, pts.length * 2), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  let k = 0;
  pts.forEach(([x, z], i) => {
    for (const out of [0, 1]) {
      const s = 0.8 + ((i * 7 + out * 3) % 5) * 0.12;
      const ox = x < rect.x0 ? -out * 2.6 : x > rect.x1 ? out * 2.6 : 0, oz = z < rect.z0 ? -out * 2.6 : z > rect.z1 ? out * 2.6 : 0;
      const y = style === 'trees' || style === 'palms' || style === 'snowtrees' ? 2.3 * s : style === 'wall' ? 1.1 : 0.8 * s;
      if (style === 'wall' && out) continue;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), style === 'wall' ? (z < rect.z0 || z > rect.z1 ? 0 : Math.PI / 2) : i);
      m4.compose(new THREE.Vector3(x + ox, y, z + oz), q, new THREE.Vector3(s, style === 'wall' ? 1 : s * (style === 'rocks' || style === 'cliffs' ? 1.4 : 1), s)); inst.setMatrixAt(k++, m4);
    }
  });
  inst.count = k; inst.castShadow = true; grp.add(inst);
  return grp;
}

// 절벽 벽 (땅 마을)
// 벽(절벽): 네모 상자 대신 울퉁불퉁한 바위들을 줄지어 쌓아서 돌담·절벽처럼
function rockGeo(seed) {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position;
  let s = seed * 9301 + 49297; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const seen = new Map();
  for (let i = 0; i < p.count; i++) { // 같은 꼭짓점은 같은 만큼 움직여서 틈이 안 생기게
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!seen.has(key)) seen.set(key, 0.78 + rnd() * 0.4);
    const k = seen.get(key); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.85, p.getZ(i) * k);
  }
  g.computeVertexNormals(); return g;
}
export function makeWalls(L) {
  const grp = new THREE.Group(), base = new THREE.Color(L.theme.rock || '#b5764b');
  const geos = [0, 1, 2, 3, 4].map(rockGeo);
  const mats = [-0.08, -0.03, 0.02, 0.06].map(d => clay(base.clone().offsetHSL(0, -0.05, d).getStyle(), { flatShading: true }));
  let n = 0;
  for (const w of L.walls || []) {
    const W = uw(w.w);
    for (let i = 0; i < w.pts.length - 1; i++) {
      const ax = toX(w.pts[i][0]), az = toZ(w.pts[i][1]), bx = toX(w.pts[i + 1][0]), bz = toZ(w.pts[i + 1][1]);
      const len = Math.hypot(bx - ax, bz - az), steps = Math.max(1, Math.round(len / (W * 0.75)));
      const nx = -(bz - az) / (len || 1), nz = (bx - ax) / (len || 1);
      for (let k = 0; k <= steps; k++, n++) {
        const t = k / steps, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        const r = W * (0.55 + ((n * 37) % 10) / 30), off = (((n * 53) % 7) - 3) / 3 * W * 0.15;
        const m = mesh(geos[n % 5], mats[n % 4], x + nx * off, r * 0.6, z + nz * off);
        m.scale.set(r, r * (1.05 + ((n * 17) % 5) / 10), r); m.rotation.y = n * 1.7; m.receiveShadow = true; grp.add(m);
        if (n % 3 === 0) { // 작은 돌을 위에 하나 더 얹어서 들쭉날쭉하게
          const m2 = mesh(geos[(n + 2) % 5], mats[(n + 1) % 4], x - nx * off, r * 1.35, z - nz * off);
          m2.scale.setScalar(r * 0.5); m2.rotation.y = n; grp.add(m2);
        }
      }
    }
  }
  return grp;
}

// 다리 (나무 판 + 난간; 하늘 마을은 무지개)
export function makeBridges(L) {
  const grp = new THREE.Group(), rainbow = L.landKind === 'void';
  for (const b of L.bridges || []) {
    const ax = toX(b.a[0]), az = toZ(b.a[1]), bx = toX(b.b[0]), bz = toZ(b.b[1]), len = Math.hypot(bx - ax, bz - az), w = uw(b.w);
    const g = new THREE.Group(); g.position.set((ax + bx) / 2, 0, (az + bz) / 2); g.rotation.y = -Math.atan2(bz - az, bx - ax);
    const nPl = Math.max(3, Math.round(len / 0.55)); // 발판 (나무 판자 / 무지개)
    for (let i = 0; i < nPl; i++) {
      const col = rainbow ? ['#ff8a8a', '#ffc27a', '#fff07a', '#8fe08f', '#8ac8ff', '#c49bff'][i % 6] : (i % 2 ? '#c08a55' : '#ad7845');
      const pl = mesh(new THREE.BoxGeometry(len / nPl * 0.9, 0.1, w), clay(col), -len / 2 + (i + 0.5) * len / nPl, 0.05, 0); pl.receiveShadow = true; g.add(pl);
    }
    for (const s of [-1, 1]) {
      g.add(mesh(new THREE.BoxGeometry(len, 0.12, 0.12), clay(rainbow ? '#ffffff' : '#7a4f2a'), 0, 0.75, s * w / 2));
      for (let x = -len / 2; x <= len / 2 + 0.01; x += Math.max(1.2, len / 5)) g.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.8, 6), clay(rainbow ? '#ffd1e6' : '#6a4322'), x, 0.4, s * w / 2));
    }
    grp.add(g);
  }
  return grp;
}

/** 다리 난간 자리 (아이가 난간을 뚫고 나가지 않게 막을 점들) */
export function bridgeRails(L) {
  const out = [];
  for (const b of L.bridges || []) {
    const ax = toX(b.a[0]), az = toZ(b.a[1]), bx = toX(b.b[0]), bz = toZ(b.b[1]), len = Math.hypot(bx - ax, bz - az), w = uw(b.w);
    const dx = (bx - ax) / len, dz = (bz - az) / len, nx = -dz, nz = dx;
    for (let d = 0.4; d <= len - 0.4; d += 0.5) for (const s of [-1, 1]) out.push([ax + dx * d + nx * s * (w / 2 + 0.15), az + dz * d + nz * s * (w / 2 + 0.15)]);
  }
  return out;
}

// 막힌 면 위의 입체 (언덕은 볼록하게, 물은 반짝이게)
export function makeBlockMeshes(L) {
  const grp = new THREE.Group();
  for (const b of L.blocks || []) {
    if (b.kind !== 'hill' && b.kind !== 'metal') continue;
    const shape = new THREE.Shape(b.pts.map(([u, v]) => new THREE.Vector2(toX(u), -toZ(v))));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: b.kind === 'hill' ? 2.2 : 0.35, bevelEnabled: true, bevelSize: b.kind === 'hill' ? 1.6 : 0.1, bevelThickness: b.kind === 'hill' ? 1.4 : 0.1, bevelSegments: 4, curveSegments: 6 });
    const m = new THREE.Mesh(geo, clay(b.kind === 'hill' ? '#f6fbff' : '#3f6fa0', b.kind === 'metal' ? { metalness: 0.4, roughness: 0.4 } : {}));
    m.rotation.x = -Math.PI / 2; m.castShadow = m.receiveShadow = true; grp.add(m);
  }
  return grp;
}
