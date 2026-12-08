// 중앙 광장: 서아·서빈의 집 + 10개 마을 게이트 + 놀이터 + 미션 게시판
import * as THREE from 'three';
import { VILLAGES, PLAZA, SIZES, HOUSE_COLORS, HOUSE_EFFECTS, WEATHER } from './config.js';
import { S, t } from './strings.js';
import * as A from './assets.js';
import { makeDeco } from './layout.js';
import { PLAZA_PROPS } from './data/propkinds.js';
import { TILE_SETS, loadTiles } from './data/tiles.js';
import { World } from './world.js';
import { playBgm } from './audio.js';
import { app } from './app.js';
import { P } from './save.js';
import { state } from './game.js';

const EMO = { fire: '🔥', water: '💧', grass: '🌿', electric: '⚡', ice: '❄️', earth: '🪨', sky: '☁️', light: '✨', night: '🌙', snack: '🍰' };

// 집 외형: 3D 파일이 있으면 고른 디자인, 없으면 색을 입힌 기본 집
export async function houseModel(owner) {
  const h = P(owner).house;
  const design = h.design || 'default';
  const file = A.designFile(design);
  if (file) { const g = await A.loadFile(file, SIZES.house * 1.25); if (g) return g; } // 회전 없이 정면 고정
  const c = HOUSE_COLORS.find(x => x.id === h.color) || HOUSE_COLORS[0];
  const g = A.placeholderDesign(design, c.roof, c.wall);
  g.scale.setScalar(1.2);
  g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g);
  g.userData.height = b.max.y; g.userData.radius = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2;
  return g;
}

// 집 효과: 지붕 주위를 도는 작은 반짝이들
export function houseEffect(scene, pos, effectId, height) {
  const ef = HOUSE_EFFECTS.find(e => e.id === effectId);
  if (!ef || ef.id === 'none') return null;
  const g = new THREE.Group(); g.position.copy(pos); scene.add(g);
  const parts = [];
  for (let i = 0; i < 14; i++) {
    const s = A.textSprite(ef.emoji, { bg: null, emoji: true, font: '64px sans-serif' }); s.scale.set(0.6, 0.6, 1);
    g.add(s); parts.push({ s, a: (i / 14) * Math.PI * 2, r: 3 + (i % 3) * 0.6, y: height * 0.5 + (i % 4) * 0.9, ph: i });
  }
  return { g, parts, id: ef.id };
}
export function animateEffect(e, t) {
  if (!e) return;
  for (const p of e.parts) {
    const a = p.a + t * (e.id === 'lightning' ? 2.2 : 0.9);
    p.s.position.set(Math.cos(a) * p.r, p.y + Math.sin(t * 2.5 + p.ph) * 0.5 + (e.id === 'bubbles' ? ((t * 0.8 + p.ph * 0.3) % 3) : 0), Math.sin(a) * p.r);
    if (e.id === 'fireworks') p.s.material.opacity = 0.4 + 0.6 * Math.abs(Math.sin(t * 3 + p.ph));
    if (e.id === 'lightning') p.s.visible = Math.sin(t * 9 + p.ph * 2) > 0.2;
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

export class Plaza extends World {
  constructor() {
    super({ sky: '#bce8ff', half: PLAZA.radius, round: true });
    this.zone = '🏡 ' + S.zone.plaza;
    this.weather = WEATHER[0];
    this.effectsList = [];
  }

  async build() {
    playBgm('title');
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
      let k = 0;
      for (const [dx, dz] of [[-3.2, -6.8], [3.2, -6.8], [-3.6, -9], [3.6, -9]]) {
        const fl = (await A.namedProp(k++ % 2 ? PLAZA_PROPS.flower : PLAZA_PROPS.bush, k % 2 ? 'flower' : 'bush', 0.8)) || makeDeco('flowers', {}, 1.6);
        fl.rotation.y = k * 1.7; fl.position.set(sx * 12 + dx, 0, dz); this.scene.add(fl);
      }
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

    const from = app.cameFrom;
    let start = new THREE.Vector3(...[PLAZA.spawn[0], 0, PLAZA.spawn[1]]), yaw = Math.PI;
    if (from?.village) { const i = VILLAGES.findIndex(v => v.id === from.village); const th = (i / VILLAGES.length) * Math.PI * 2 - Math.PI / 2; start = new THREE.Vector3(Math.cos(th) * (PLAZA.gateRadius - 5), 0, Math.sin(th) * (PLAZA.gateRadius - 5)); yaw = Math.atan2(-start.x, -start.z); }
    if (from?.house) { const hp = this.houseSpots[from.house]; start = hp.clone().add(new THREE.Vector3(0, 0, 6)); yaw = 0; }
    if (from?.plazaSpot === 'playground') { start = new THREE.Vector3(7, 0, 12); yaw = Math.PI; }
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
