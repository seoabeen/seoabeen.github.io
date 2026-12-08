// 중앙 광장: 서아·서빈의 집 + 10개 마을 게이트 + 놀이터 + 미션 게시판
import { addFunToPlaza } from './fun.js';
import { addCoopToPlaza } from './coop.js';
import * as THREE from 'three';
import { VILLAGES, PLAZA, SIZES, HOUSE_COLORS, HOUSE_EFFECTS, WEATHER } from './config.js';
import { S, t } from './strings.js';
import * as A from './assets.js';
import { makeDeco } from './layout.js';
import { furnitureCatalog, YARD_SLOTS, FURN_EN } from './interior.js';
import { PLAZA_PROPS } from './data/propkinds.js';
import { TILE_SETS, loadTiles } from './data/tiles.js';
import { World } from './world.js';
import { playBgm } from './audio.js';
import { app } from './app.js';
import { P } from './save.js';
import { state } from './game.js';

const EMO = { fire: '🔥', water: '💧', grass: '🌿', electric: '⚡', ice: '❄️', earth: '🪨', sky: '☁️', light: '✨', night: '🌙', snack: '🍰' };

// 집 외형: 3D 파일이 있으면 고른 디자인, 없으면 색을 입힌 기본 집
const recolorCache = new Map();
function recolorTex(tex, tint, wall, key) {
  const k = key + ':' + tex.uuid; if (recolorCache.has(k)) return recolorCache.get(k);
  const im = tex.image, w = im.width || im.videoWidth, hh = im.height || im.videoHeight;
  const S0 = Math.min(1, 1024 / Math.max(w, hh)), W = Math.max(1, Math.round(w * S0)), H = Math.max(1, Math.round(hh * S0));
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0, W, H); const d = g.getImageData(0, 0, W, H), px = d.data;
  const tr = tint.r * 255, tg = tint.g * 255, tb = tint.b * 255, wr = wall.r * 255, wg = wall.g * 255, wb = wall.b * 255;
  // THREE.Color 값은 선형 → 화면 색(sRGB)으로
  const toS = v => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055) * 255;
  const T = [toS(tint.r), toS(tint.g), toS(tint.b)], Wl = [toS(wall.r), toS(wall.g), toS(wall.b)];
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i], gg = px[i + 1], b = px[i + 2], lum = (0.299 * r + 0.587 * gg + 0.114 * b) / 255;
    const sat = (Math.max(r, gg, b) - Math.min(r, gg, b)) / 255;
    const k2 = Math.min(1, Math.max(0, (lum - 0.62) / 0.33)), hi = k2 * k2 * (3 - 2 * k2); // 아주 밝은 곳(창문·벽)은 벽 색
    const m = 0.35 + lum * 1.25;
    const nr = T[0] * m * (1 - hi) + Wl[0] * hi, ng = T[1] * m * (1 - hi) + Wl[1] * hi, nb = T[2] * m * (1 - hi) + Wl[2] * hi;
    const a = 0.55 + 0.4 * Math.min(1, sat * 2.5); // 색이 진한 부분(지붕·몸통)일수록 더 많이 바뀜, 회색 돌·나무는 조금
    px[i] = Math.min(255, r * (1 - a) + nr * a); px[i + 1] = Math.min(255, gg * (1 - a) + ng * a); px[i + 2] = Math.min(255, b * (1 - a) + nb * a);
  }
  g.putImageData(d, 0, 0);
  const t2 = new THREE.CanvasTexture(cv); t2.colorSpace = THREE.SRGBColorSpace; t2.flipY = tex.flipY; t2.wrapS = tex.wrapS; t2.wrapT = tex.wrapT; t2.anisotropy = 4;
  recolorCache.set(k, t2); return t2;
}
export async function houseModel(owner) {
  const h = P(owner).house;
  const design = h.design || 'default';
  const file = A.designFile(design);
  const c = HOUSE_COLORS.find(x => x.id === h.color) || HOUSE_COLORS[0];
  if (file) { // 회전 없이 정면 고정 + 고른 집 색을 살짝 입힘
    const g = await A.loadFile(file, SIZES.house * 1.25);
    if (g) {
      if (c.id !== 'original') { // 집 전체를 고른 색으로: 그림(텍스처)을 직접 다시 칠함 (무늬의 밝고 어두움은 살림)
        const tint = new THREE.Color(c.roof), wall = new THREE.Color(c.wall);
        g.traverse(o => { if (!o.isMesh) return; o.material = [].concat(o.material).map(m => { const n = m.clone();
          if (n.map?.image) n.map = recolorTex(n.map, tint, wall, design + ':' + c.id); else n.color?.lerp(tint, 0.6);
          return n; }); if (o.material.length === 1) o.material = o.material[0]; });
      }
      return g;
    }
  }
  const g = A.placeholderDesign(design, c.roof, c.wall);
  g.scale.setScalar(1.2);
  g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g);
  g.userData.height = b.max.y; g.userData.radius = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2;
  return g;
}

// 집 효과: 그림 글자(이모지) 대신 빛나는 입자로 — 별 반짝이 · 불꽃놀이 · 전기 스파크 · 무지개 비눗방울
const fxTex = {};
function glowTex(kind) {
  if (fxTex[kind]) return fxTex[kind];
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  if (kind === 'star') { // 네 갈래 반짝 별
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.15, 'rgba(255,255,255,.9)'); gr.addColorStop(0.4, 'rgba(255,255,255,.15)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.fillStyle = 'rgba(255,255,255,.95)'; for (const r of [0, Math.PI / 2]) { g.save(); g.translate(64, 64); g.rotate(r); g.beginPath(); g.moveTo(-60, 0); g.quadraticCurveTo(0, 6, 60, 0); g.quadraticCurveTo(0, -6, -60, 0); g.fill(); g.restore(); }
  } else if (kind === 'bubble') { // 비눗방울: 가장자리만 빛나는 동그라미 + 하이라이트
    const gr = g.createRadialGradient(64, 64, 30, 64, 64, 62); gr.addColorStop(0, 'rgba(255,255,255,0.05)'); gr.addColorStop(0.75, 'rgba(255,255,255,0.25)'); gr.addColorStop(0.92, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(44, 40, 14, 8, -0.7, 0, 7); g.fill();
  } else { // 둥근 빛
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (fxTex[kind] = t);
}
function fxSprite(kind, color, size, additive = true) {
  const m = new THREE.SpriteMaterial({ map: glowTex(kind), color, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
  const s = new THREE.Sprite(m); s.scale.setScalar(size); return s;
}
export function houseEffect(scene, pos, effectId, height) {
  const ef = HOUSE_EFFECTS.find(e => e.id === effectId);
  if (!ef || ef.id === 'none') return null;
  const g = new THREE.Group(); g.position.copy(pos); scene.add(g);
  const e = { g, id: ef.id, parts: [], h: height, rnd: Math.random };
  const R = 3.2, top = height * 0.95;
  if (ef.id === 'sparkle') for (let i = 0; i < 26; i++) {
    const s = fxSprite('star', ['#fff6c0', '#ffffff', '#ffe27a', '#ffd1f0'][i % 4], 0.5 + Math.random() * 0.5); g.add(s);
    e.parts.push({ s, a: Math.random() * 7, r: R * (0.6 + Math.random() * 0.7), y: height * (0.3 + Math.random() * 0.85), ph: Math.random() * 7, sp: 0.2 + Math.random() * 0.4, base: s.scale.x });
  }
  if (ef.id === 'bubbles') for (let i = 0; i < 18; i++) {
    const s = fxSprite('bubble', new THREE.Color().setHSL(i / 18, 0.7, 0.8), 0.5 + Math.random() * 0.6, false); g.add(s);
    e.parts.push({ s, a: Math.random() * 7, r: R * (0.5 + Math.random() * 0.8), ph: Math.random() * 10, sp: 0.5 + Math.random() * 0.5, base: s.scale.x, hue: i / 18 });
  }
  if (ef.id === 'fireworks') { // 불꽃 3개가 번갈아 터짐
    for (let k = 0; k < 3; k++) {
      const burst = { t: -k * 0.9, sparks: [], c: new THREE.Vector3() };
      for (let i = 0; i < 40; i++) { const s = fxSprite('glow', '#ffffff', 0.32, false); s.visible = false; g.add(s); burst.sparks.push({ s, v: new THREE.Vector3() }); }
      burst.rocket = fxSprite('glow', '#ffb300', 0.5, false); burst.rocket.visible = false; g.add(burst.rocket);
      burst.trail = []; for (let i = 0; i < 8; i++) { const s = fxSprite('glow', '#ff9800', 0.28, false); s.visible = false; g.add(s); burst.trail.push(s); }
      burst.flash = new THREE.PointLight('#ffffff', 0, 18); g.add(burst.flash);
      e.parts.push(burst);
    }
  }
  if (ef.id === 'lightning') { // 하늘에서 지붕으로 번쩍! 내리치는 번개 + 번쩍 빛 + 지붕 위 전기 불꽃
    e.lines = [];
    for (let k = 0; k < 3; k++) {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3));
      const core = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: '#fffde7', transparent: true, depthWrite: false }));
      const glow = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#ffe23a', transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }));
      g.add(core, glow); e.lines.push({ core, glow, life: 0 });
    }
    for (let i = 0; i < 16; i++) { const s = fxSprite('glow', i % 2 ? '#29b6f6' : '#ffd600', 0.35 + Math.random() * 0.3, false); g.add(s); e.parts.push({ s, a: Math.random() * 7, r: 1 + Math.random() * 2.2, y: top * (0.85 + Math.random() * 0.3), ph: Math.random() * 7 }); }
    e.cloud = []; for (let i = 0; i < 7; i++) { const c = fxSprite('glow', '#5a6a8a', 2.6 + Math.random() * 1.4, false); c.material.opacity = 0.55; c.position.set((i - 3) * 1.0, top + 1.5 + Math.random() * 0.3, (Math.random() - 0.5) * 1.5); g.add(c); e.cloud.push(c); }
    e.boom = fxSprite('glow', '#fff59d', 2.2); g.add(e.boom);
    e.flash = new THREE.PointLight('#cfe9ff', 0, 25); e.flash.position.set(0, top + 2, 0); g.add(e.flash);
    e.top = top;
  }
  return e;
}
export function animateEffect(e, t) {
  if (!e) return;
  if (e.id === 'sparkle') for (const p of e.parts) {
    const a = p.a + t * p.sp, tw = Math.max(0, Math.sin(t * 3 + p.ph));
    p.s.position.set(Math.cos(a) * p.r, p.y + Math.sin(t * 0.8 + p.ph) * 0.3, Math.sin(a) * p.r);
    p.s.scale.setScalar(p.base * (0.3 + tw)); p.s.material.opacity = 0.2 + tw * 0.8;
  }
  if (e.id === 'bubbles') for (const p of e.parts) {
    const k = ((t * p.sp * 0.25 + p.ph) % 1); // 0→1 올라가다 톡
    const a = p.a + t * 0.3;
    p.s.position.set(Math.cos(a) * p.r + Math.sin(t * 1.3 + p.ph) * 0.3, 0.5 + k * (e.h + 3), Math.sin(a) * p.r);
    p.s.scale.setScalar(p.base * (k > 0.93 ? 1 + (k - 0.93) * 12 : 1)); p.s.material.opacity = k > 0.93 ? Math.max(0, 1 - (k - 0.93) * 14) : 0.9;
    p.s.material.color.setHSL((p.hue + t * 0.05) % 1, 0.7, 0.82);
  }
  if (e.id === 'fireworks') { // 지붕에서 슝 올라가서 → 펑! 터지고 → 반짝이며 떨어짐
    const dt = e.last ? Math.min(0.1, t - e.last) : 0; e.last = t;
    const UPT = 0.7, BOOM = 1.6, CYCLE = 2.7;
    for (const b of e.parts) {
      b.t += dt;
      if (b.t >= CYCLE || (b.t >= 0 && !b.c.lengthSq())) {
        b.t = 0; b.from = new THREE.Vector3((Math.random() - 0.5) * 2, e.h * 0.9, (Math.random() - 0.5) * 2);
        b.c.set(b.from.x + (Math.random() - 0.5) * 4, e.h + 1.8 + Math.random() * 1.6, b.from.z + (Math.random() - 0.5) * 3);
        const hue = Math.random(), two = Math.random() < 0.5;
        b.sparks.forEach((sp, i) => { sp.v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(2.4 + Math.random() * 0.8); sp.s.material.color.setHSL(two && i % 2 ? (hue + 0.5) % 1 : hue, 1, 0.55); });
      }
      const up = b.t >= 0 && b.t < UPT, k = Math.min(1, Math.max(0, b.t / UPT));
      b.rocket.visible = up;
      if (b.from) {
        const rp = b.from.clone().lerp(b.c, 1 - (1 - k) * (1 - k)); b.rocket.position.copy(rp);
        b.trail.forEach((s, i) => { s.visible = up; const kk = Math.max(0, k - (i + 1) * 0.04); s.position.copy(b.from.clone().lerp(b.c, 1 - (1 - kk) * (1 - kk))); s.material.opacity = 0.7 * (1 - i / b.trail.length); });
      }
      const bt = b.t - UPT;
      for (const sp of b.sparks) {
        const on = bt > 0 && bt < BOOM; sp.s.visible = on; if (!on) continue;
        const ease = 1 - Math.exp(-bt * 3); // 처음엔 빠르게 퍼지고 점점 느려짐
        sp.s.position.copy(b.c).addScaledVector(sp.v, ease * 1.1).add(new THREE.Vector3(0, -0.9 * bt * bt, 0));
        const f = 1 - bt / BOOM; sp.s.material.opacity = f * (bt > BOOM * 0.6 ? (Math.sin(t * 40 + sp.v.x * 9) > 0 ? 1 : 0.3) : 1); sp.s.scale.setScalar(0.35 + 0.35 * f);
      }
      if (b.flash) { b.flash.intensity = bt > 0 && bt < 0.25 ? 30 * (1 - bt / 0.25) : 0; b.flash.position.copy(b.c); }
    }
  }
  if (e.id === 'lightning') {
    const dt = e.last ? Math.min(0.1, t - e.last) : 0; e.last = t;
    for (const p of e.parts) { const a = p.a + t * 2.2; p.s.position.set(Math.cos(a) * p.r, p.y + Math.abs(Math.sin(t * 9 + p.ph)) * 0.3, Math.sin(a) * p.r); p.s.visible = Math.sin(t * 17 + p.ph * 3) > -0.2; }
    for (const c of e.cloud) c.position.x += Math.sin(t * 0.5 + c.position.z) * dt * 0.2;
    if (!e.nextStrike || t > e.nextStrike) { // 번개 한 번 (가끔 두 번 연달아)
      e.nextStrike = t + (Math.random() < 0.35 ? 0.16 : 0.7 + Math.random() * 1.1);
      const L = e.lines.find(l => l.life <= 0) || e.lines[0]; L.life = 0.35;
      const start = new THREE.Vector3((Math.random() - 0.5) * 3, e.top + 1.4, (Math.random() - 0.5) * 2), side = Math.random() < 0.5 ? -1 : 1, end = new THREE.Vector3(side * (2.6 + Math.random() * 1.2), 0.1, 1 + Math.random() * 1.5); // 집 옆 땅으로 꽝!
      const pts = []; for (let i = 0; i < 16; i++) { const q = start.clone().lerp(end, i / 15); if (i && i < 15) q.add(new THREE.Vector3((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.8)); pts.push(q); }
      L.core.geometry.attributes.position.array.set(pts.flatMap(q => [q.x, q.y, q.z])); L.core.geometry.attributes.position.needsUpdate = true; L.core.geometry.computeBoundingSphere();
      const v = [], w = 0.24; for (let i = 0; i < 15; i++) { const a = pts[i], b2 = pts[i + 1]; v.push(a.x - w, a.y, a.z, a.x + w, a.y, a.z, b2.x - w, b2.y, b2.z, a.x + w, a.y, a.z, b2.x + w, b2.y, b2.z, b2.x - w, b2.y, b2.z); }
      L.glow.geometry.dispose(); L.glow.geometry = new THREE.BufferGeometry(); L.glow.geometry.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      e.flashT = 0.22; e.flash.position.copy(end).setY(end.y + 1.5); e.boom.position.copy(end).setY(0.4);
    }
    for (const L of e.lines) { L.life -= dt; const on = L.life > 0; L.core.visible = L.glow.visible = on && (L.life > 0.2 || Math.sin(t * 60) > 0); L.glow.material.opacity = Math.min(1, L.life / 0.15); }
    e.flashT = (e.flashT || 0) - dt; e.flash.intensity = e.flashT > 0 ? 40 * e.flashT / 0.22 : 0; e.boom.visible = e.flashT > 0; e.boom.material.opacity = Math.max(0, e.flashT / 0.22);
    for (const c of e.cloud) c.material.color.set(e.flashT > 0 ? '#c8d6f5' : '#4a5672');
  }
}

// ---------- 광장 꾸미기 ----------
function paintPlazaGround(SPAN, imgs = {}) {
  // 아빠 타일이 있으면: 잔디는 아래 판(반복), 이 그림에는 길·광장만 타일 무늬로 (나머지는 투명)
  const set = TILE_SETS.plaza, tiled = !!imgs[set.ground];
  const N = tiled ? 3072 : 2048, k = N / (SPAN * 2), cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d');
  const X = x => (x + SPAN) * k, Z = z => (z + SPAN) * k;
  const tpx = Math.round(k * (set.size || 6));
  const pat = name => { const im = imgs[name]; if (!im) return null; const c = document.createElement('canvas'); c.width = c.height = tpx; c.getContext('2d').drawImage(im, 0, 0, tpx, tpx); return g.createPattern(c, 'repeat'); };
  const pathPat = pat(set.path), plazaPat = pat(set.plaza);
  if (!tiled) {
    g.fillStyle = '#93d36f'; g.fillRect(0, 0, N, N);
    for (let i = 0; i < 2600; i++) { g.fillStyle = ['#86c862', '#a3dd7d', '#7fbf5c', '#b2e38c'][i % 4]; g.globalAlpha = 0.5; g.beginPath(); g.arc(Math.random() * N, Math.random() * N, 3 + Math.random() * 9, 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }
  g.lineCap = 'round'; g.lineJoin = 'round';
  const edge = 'rgba(120,96,64,.55)';
  const path = (pts, w) => { for (const [c, ww] of [[edge, w + 0.6], [pathPat || '#e7cd98', w]]) { g.strokeStyle = c; g.lineWidth = ww * k; g.beginPath(); pts.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.stroke(); } };
  // 둥근 산책로 + 관문 10곳으로 가는 길 + 집·놀이터 길
  for (const [c, ww] of [[edge, 3.4], [pathPat || '#e7cd98', 2.8]]) { g.strokeStyle = c; g.lineWidth = ww * k; g.beginPath(); g.arc(X(0), Z(0), 25 * k, 0, 7); g.stroke(); }
  for (let i = 0; i < 10; i++) { const th = (i / 10) * Math.PI * 2 - Math.PI / 2; path([[Math.cos(th) * 13, Math.sin(th) * 13], [Math.cos(th) * 33, Math.sin(th) * 33]], 3.2); }
  for (const sx of [-1, 1]) path([[sx * 7, -6], [sx * 12, -8.5]], 2.6);
  path([[4, 4], [7, 9.5]], 2.4);
  // 분수 둘레 돌바닥 광장
  g.fillStyle = edge; g.beginPath(); g.arc(X(0), Z(0), 14.4 * k, 0, 7); g.fill();
  if (plazaPat) { g.fillStyle = plazaPat; g.beginPath(); g.arc(X(0), Z(0), 14 * k, 0, 7); g.fill(); }
  else {
    g.fillStyle = '#e9e1d2'; g.beginPath(); g.arc(X(0), Z(0), 14 * k, 0, 7); g.fill();
    for (let ring = 3; ring < 14; ring += 1.1) { const n = Math.floor(ring * 6.2); for (let i = 0; i < n; i++) { const a = (i + (ring % 2) * 0.5) / n * Math.PI * 2; g.fillStyle = ['#d8cdb9', '#e2d8c6', '#cfc2ab', '#efe7d8'][(i + Math.floor(ring)) % 4]; g.beginPath(); g.ellipse(X(Math.cos(a) * ring), Z(Math.sin(a) * ring), 0.45 * k, 0.33 * k, a, 0, 7); g.fill(); } }
  }
  g.strokeStyle = 'rgba(247,168,196,.85)'; g.lineWidth = 0.5 * k; g.beginPath(); g.arc(X(0), Z(0), 8 * k, 0, 7); g.stroke();
  return { canvas: cv, tiled };
}
function plazaForest(R) {
  const grp = new THREE.Group(), cols = ['#5fae62', '#7cc66a', '#3f9a5a', '#f4a7c4', '#ffcf6b', '#a8d86a'];
  const crowns = cols.map(c => new THREE.InstancedMesh(new THREE.SphereGeometry(1.5, 14, 10), new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }), 60));
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.35, 2, 8), new THREE.MeshStandardMaterial({ color: '#9a6a44' }), 360);
  const cnt = cols.map(() => 0); let tc = 0; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 70; i++) {
    const a = (i / 70) * Math.PI * 2 + ring * 0.04, r = R + 2.5 + ring * 3.2 + (i % 3) * 0.6, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const s = 0.8 + ((i * 7 + ring) % 5) * 0.12, ci = (i * 3 + ring * 5) % cols.length;
    m4.compose(new THREE.Vector3(x, 1, z), q, new THREE.Vector3(s, s, s)); trunks.setMatrixAt(tc++, m4);
    m4.compose(new THREE.Vector3(x, 2.4 * s + 0.8, z), q, new THREE.Vector3(s, s * 1.1, s)); crowns[ci].setMatrixAt(cnt[ci]++, m4);
  }
  crowns.forEach((c, i) => { c.count = cnt[i]; c.castShadow = true; grp.add(c); }); trunks.count = tc; grp.add(trunks);
  return grp;
}
async function fenceLine(len, color) { // 아빠가 만든 울타리 3D를 길이만큼 이어 붙임
  const one = await A.namedProp(PLAZA_PROPS.fence, 'fence');
  if (!one) return makeFence(len, color);
  const w = new THREE.Box3().setFromObject(one).getSize(new THREE.Vector3()).x || 1.5;
  const g = new THREE.Group(), n = Math.max(1, Math.round(len / w));
  for (let i = 0; i < n; i++) { const f = i ? one.clone() : one; f.position.x = -len / 2 + w * (i + 0.5) * (len / (n * w)); g.add(f); }
  return g;
}
function makeFence(len, color) {
  const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
  for (let x = -len / 2; x <= len / 2 + 0.01; x += 0.7) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.9, 0.12), mat); p.position.set(x, 0.45, 0); p.castShadow = true; g.add(p); }
  for (const y of [0.3, 0.68]) { const r = new THREE.Mesh(new THREE.BoxGeometry(len, 0.1, 0.08), mat); r.position.y = y; g.add(r); }
  return g;
}
function makeBench() {
  const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: '#c68a52' }), iron = new THREE.MeshStandardMaterial({ color: '#4a4a5a' });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.6), wood); seat.position.y = 0.5; g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.5, 0.1), wood); back.position.set(0, 0.85, -0.28); g.add(back);
  for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.55), iron); l.position.set(s * 0.8, 0.25, 0); g.add(l); }
  g.traverse(o => o.isMesh && (o.castShadow = true)); g.userData.radius = 1; g.userData.height = 1.1;
  return g;
}
function makeSignpost() {
  const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: '#b07a48' });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.2, 8), wood); post.position.y = 1.1; g.add(post);
  for (const [y, r, c] of [[1.8, 0.25, '#ffd1e1'], [1.35, -0.2, '#cfe8ff']]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.32, 0.08), new THREE.MeshStandardMaterial({ color: c })); b.position.set(0, y, 0.08); b.rotation.z = r * 0.3; g.add(b); }
  g.traverse(o => o.isMesh && (o.castShadow = true));
  return g;
}

const YARD_SIZE = { Fountain: 2.4, 'Wishing Well': 2.3, 'Rose Arch': 2.6, 'Street Lamp': 2.8, 'Flower Stand': 1.9, 'Flower Bed': 1.7 };
export class Plaza extends World {
  // 내 집 마당: 상점에서 산 마당 소품 (빈자리엔 꽃·덤불)
  async buildYard(owner) {
    if (!owner || !this.houseSpots?.[owner]) return;
    this.yards ||= {}; const old = this.yards[owner]; if (old) this.scene.remove(old);
    this.colliders = this.colliders.filter(c => c.tag !== 'yard-' + owner);
    const g = new THREE.Group(); this.yards[owner] = g; this.scene.add(g);
    const base = this.houseSpots[owner], ids = P(owner).house.yard || [], cat = furnitureCatalog();
    for (let i = 0; i < YARD_SLOTS.length; i++) {
      const [dx, dz] = YARD_SLOTS[i], x = base.x + dx, z = base.z + dz, item = cat.find(f => f.id === ids[i]);
      if (item) {
        const name = FURN_EN[item.id] || '', m = await A.loadFile(item.file, YARD_SIZE[name] || 2);
        if (this.yards[owner] !== g) return; // 그 사이에 다시 그렸으면 그만
        if (m) { m.position.set(x, 0, z); m.rotation.y = (dx < 0 ? 0.5 : -0.5) + (item.yaw || 0); m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); g.add(m); this.addCollider(x, z, Math.min(1.2, (m.userData.radius || 0.8) * 0.8), 'yard-' + owner); }
      } else if (i < 4) {
        const fl = (await A.namedProp(i % 2 ? PLAZA_PROPS.flower : PLAZA_PROPS.bush, i % 2 ? 'flower' : 'bush', 0.8)) || makeDeco('flowers', {}, 1.6);
        if (this.yards[owner] !== g) return; fl.rotation.y = i * 1.7; fl.position.set(x, 0, z); g.add(fl);
      }
    }
  }
  constructor() {
    super({ sky: '#bce8ff', half: PLAZA.radius, round: true });
    this.zone = '🏡 ' + S.zone.plaza;
    this.weather = WEATHER[0];
    this.effectsList = [];
  }

  async build() {
    playBgm('plaza');
    const R = PLAZA.radius;
    await A.preload([...A.models('common/plaza_fountain'), ...Object.values(PLAZA_PROPS).flat().map(A.namedPropFile), ...A.models('common/bench'), ...A.models('common/playground'), ...VILLAGES.map(v => A.models(`villages/${v.id}/portal`)[0])]);
    // 바닥: 잔디 + 돌바닥 광장 + 관문·집·놀이터로 이어지는 흙길 (캔버스 한 장에 그림)
    const SPAN = R + 30;
    const timgs = await loadTiles('plaza'), art = paintPlazaGround(SPAN, timgs);
    const tex = new THREE.CanvasTexture(art.canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(SPAN * 2, SPAN * 2), new THREE.MeshStandardMaterial({ map: tex, color: '#ececec', roughness: 1, transparent: art.tiled, depthWrite: !art.tiled }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.position.y = art.tiled ? 0.012 : 0; this.scene.add(ground);
    if (art.tiled) { // 잔디 타일을 선명하게 반복
      const bt = new THREE.Texture(timgs[TILE_SETS.plaza.ground]); bt.needsUpdate = true; bt.colorSpace = THREE.SRGBColorSpace; bt.wrapS = bt.wrapT = THREE.RepeatWrapping; bt.anisotropy = 8;
      bt.repeat.set(SPAN * 2 / (TILE_SETS.plaza.size || 6), SPAN * 2 / (TILE_SETS.plaza.size || 6));
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(SPAN * 2, SPAN * 2), new THREE.MeshStandardMaterial({ map: bt, color: '#e4e4e4', roughness: 1 }));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; this.scene.add(floor);
    }
    // 색이 다양한 외곽 나무숲 (3겹)
    this.scene.add(plazaForest(R));
    for (let i = 0; i < 20; i++) { // 숲 앞줄: 아빠가 만든 나무 3D
      const a = (i / 20) * Math.PI * 2 + 0.08, r = R + 0.8, key = PLAZA_PROPS.tree[i % PLAZA_PROPS.tree.length];
      const tr = await A.namedProp(key, 'tree', 0.9 + (i % 3) * 0.12); if (!tr) continue;
      tr.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); tr.rotation.y = i * 2.3; this.scene.add(tr);
    }
    // 서아·서빈 집 마당: 울타리 + 꽃밭
    for (const sx of [-1, 1]) {
      const fence = await fenceLine(9, sx < 0 ? '#ffd1e1' : '#cfe8ff'); fence.position.set(sx * 12, 0, -15.6); this.scene.add(fence);
      for (const fx of [-4.2, 4.2]) { const f = await fenceLine(4.4, sx < 0 ? '#ffd1e1' : '#cfe8ff'); f.rotation.y = Math.PI / 2; f.position.set(sx * 12 + fx, 0, -13.4); this.scene.add(f); }
    }
    // 광장 벤치·가로등·나무 표지판·화분 덤불
    for (let i = 0; i < 10; i++) {
      const th = ((i + 0.5) / VILLAGES.length) * Math.PI * 2 - Math.PI / 2;
      const r = 15.2, x = Math.cos(th) * r, z = Math.sin(th) * r;
      if (Math.hypot(x - 12, z + 11) < 6 || Math.hypot(x + 12, z + 11) < 6 || Math.hypot(x - 7, z - 8) < 4) continue;
      if (i % 2 === 0) {
        const bench = (await A.fileOr('common/bench', 0, 1.15, () => null)) || (await A.namedProp(PLAZA_PROPS.bench, 'bench')) || makeBench();
        bench.position.set(x, 0, z); bench.lookAt(0, 0, 0); this.scene.add(bench); this.addCollider(x, z, 0.8);
      } else { const lamp = (await A.namedProp(PLAZA_PROPS.lamp, 'lamp')) || makeDeco('lamp', {}, 1.2); lamp.position.set(x, 0, z); lamp.lookAt(0, 0, 0); this.scene.add(lamp); this.addCollider(x, z, 0.3); }
      const bush = (await A.namedProp(i % 3 ? PLAZA_PROPS.bush : PLAZA_PROPS.flower, i % 3 ? 'bush' : 'flower', 0.9)) || makeDeco('bush', { tree: 'round' }, 1.1); bush.rotation.y = i; bush.position.set(Math.cos(th) * 22, 0, Math.sin(th) * 22); this.scene.add(bush);
    }
    for (const [x, z, label] of [[-4.5, 12.5, '⬅ ' + S.zone.seoahHouse], [4.5, 12.5, S.zone.seobinHouse + ' ➡']]) {
      const sign = (await A.namedProp(PLAZA_PROPS.sign, 'sign')) || makeSignpost(); sign.position.set(x, 0, z); sign.rotation.y = Math.PI; this.scene.add(sign); this.addCollider(x, z, 0.3);
    }
    // 분수
    const fountain = await A.fileOr('common/plaza_fountain', 0, SIZES.fountain * 1.25, () => { const f = A.placeholderFountain('#6fc8ff'); f.userData.radius = 2.6; f.userData.height = 2.8; return f; });
    await this.place(fountain, 0, 0, { collide: 1 }); this.fountain = fountain;

    // 서아·서빈의 집
    this.houseSpots = { seoah: new THREE.Vector3(-12, 0, -11), seobin: new THREE.Vector3(12, 0, -11) };
    for (const owner of ['seoah', 'seobin']) {
      const pos = this.houseSpots[owner];
      const house = await houseModel(owner);
      await this.place(house, pos.x, pos.z, { collide: 0.75 });
      const door = new THREE.Vector3(pos.x, 0, pos.z + house.userData.radius * 0.8 + 1);
      const name = owner === 'seoah' ? S.zone.seoahHouse : S.zone.seobinHouse;
      this.label('🏠 ' + name, pos, house.userData.height + 1);
      this.addInteract({ pos: door, r: 2.6, label: '🏠 ' + name, use: () => app.go.house(owner) });
      this.effectsList.push(houseEffect(this.scene, pos, P(owner).house.effect, house.userData.height));
      await this.buildYard(owner);
    }
    // 10개 마을 게이트 (가까이 가면 바로 이동)
    await Promise.all(VILLAGES.map(async (v, i) => {
      const th = (i / VILLAGES.length) * Math.PI * 2 - Math.PI / 2;
      const pos = new THREE.Vector3(Math.cos(th) * PLAZA.gateRadius, 0, Math.sin(th) * PLAZA.gateRadius);
      const gate = await A.fileOr(`villages/${v.id}/portal`, 0, SIZES.portal, () => A.placeholderPortal(v.color));
      gate.position.copy(pos); gate.lookAt(0, 0, 0); this.scene.add(gate); this.occluders.push(gate);
      for (const s of [-1, 1]) { const side = new THREE.Vector3(s * gate.userData.radius * 0.85, 0, 0).applyQuaternion(gate.quaternion); this.addCollider(pos.x + side.x, pos.z + side.z, 0.6); }
      this.label(`${EMO[v.id]} ${t(S.vname, { v: v.en })}`, pos, SIZES.portal + 1.1);
      this.addInteract({ pos, r: 3.2, auto: 1.6, label: `${EMO[v.id]} ${t(S.vname, { v: v.en })}`, use: () => app.go.village(v.id) });
      (this.gates ??= []).push(gate);
    }));
    // 놀이터, 게시판 (알 부화는 가방에서. 알 둥지는 광장에 두지 않음)
    let swing = await A.fileOr('common/playground', 0, 3.0, () => null); // 아빠가 만든 놀이터 3D
    if (swing) { swing.rotation.y = -0.6; await this.place(swing, 7, 8, { collide: 0 }); this.addCollider(7, 8, (swing.userData.radius || 3) * 0.6); }
    else {
      swing = new THREE.Group();
      for (const s of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.8, 8), new THREE.MeshStandardMaterial({ color: '#ff8fb8' })); post.position.set(s * 1.4, 1.4, 0); swing.add(post); }
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3, 8), new THREE.MeshStandardMaterial({ color: '#ff8fb8' })); bar.rotation.z = Math.PI / 2; bar.position.y = 2.8; swing.add(bar);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 0.4), new THREE.MeshStandardMaterial({ color: '#6fb8ff' })); seat.position.y = 0.7; swing.add(seat);
      swing.traverse(o => o.isMesh && (o.castShadow = true));
      swing.userData.radius = 1.6; swing.userData.height = 2.9;
      await this.place(swing, 7, 8, { collide: 0.8 });
    }
    this.label('🎠 ' + S.map.playground, new THREE.Vector3(7, 0, 8), (swing.userData.height || 3) + 0.7, 0.6);
    this.addInteract({ pos: new THREE.Vector3(7, 0, 8 + (swing.userData.fromFile ? (swing.userData.radius || 3) * 0.6 + 1.2 : 1.5)), r: 3, label: '🎠 ' + S.map.playground, use: () => { app.cameFrom = { plazaSpot: 'playground' }; app.go.playground(); } });

    const board = await A.fileOr('common/board', 0, SIZES.board, A.placeholderBoard);
    await this.place(board, 0, -6, { collide: 0.7 });
    this.addInteract({ pos: new THREE.Vector3(0, 0, -4.8), r: 2.2, label: '📋 ' + S.board.title, use: () => app.ui.openMissions() });
    { const f1 = await addFunToPlaza(this), f2 = await addCoopToPlaza(this); this.funUpd = (dt, tm) => { f1(dt, tm); f2(dt, tm); }; }

    const from = app.cameFrom;
    let start = new THREE.Vector3(...[PLAZA.spawn[0], 0, PLAZA.spawn[1]]), yaw = Math.PI;
    if (from?.village) { const i = VILLAGES.findIndex(v => v.id === from.village); const th = (i / VILLAGES.length) * Math.PI * 2 - Math.PI / 2; start = new THREE.Vector3(Math.cos(th) * (PLAZA.gateRadius - 5), 0, Math.sin(th) * (PLAZA.gateRadius - 5)); yaw = Math.atan2(-start.x, -start.z); }
    if (from?.house) { const hp = this.houseSpots[from.house]; start = hp.clone().add(new THREE.Vector3(0, 0, 6)); yaw = 0; }
    if (from?.plazaSpot === 'playground') { start = new THREE.Vector3(7, 0, 12); yaw = Math.PI; }
    if (from?.plazaSpot === 'treehouse') { start = new THREE.Vector3(-10.5, 0, 13.5); yaw = Math.PI; }
    app.cameFrom = null;
    await this.spawnKids(start, yaw);
    if (from?.house) this.camYaw = 0; // 집에서 나오면 카메라는 남쪽에서 집을 바라봄
    this.autoCooldown = 2;
    this.ready = true;
  }

  tick(dt, t) {
    if (this.fountain.userData.water) this.fountain.userData.water.position.y = 2.5 + Math.sin(t * 3) * 0.08;
    this.gates?.forEach(g => { if (g.userData.swirl) g.userData.swirl.rotation.z += dt; });
    this.effectsList.forEach(e => animateEffect(e, t));
  }
}
