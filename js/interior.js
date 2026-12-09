// 건물 내부(2.5D): 마을당 빈 방 그림 1장 + 3D 가구·러그·NPC·펫, 그리고 '내 집 꾸미기'
import { makeFrames } from './fun.js?v=12100123';
import { chatterUpdate } from './chatter.js?v=12100123';
import * as THREE from 'three';
import { engine, disposeScene } from './engine.js?v=12100123';
import { VILLAGE_BY_ID, WORLD, SIZES, FURNITURE_PRICE, HOUSE_COLORS, BUILDINGS, HOUSE_SIZES } from './config.js?v=12100123';
import { S, t, LANG } from './strings.js?v=12100123';
import * as A from './assets.js?v=12100123';
import { Kid, Pet, Npc } from './actors.js?v=12100123';
import { Effects } from './effects.js?v=12100123';
import { input } from './input.js?v=12100123';
import { sfx, playBgm } from './audio.js?v=12100123';
import { app } from './app.js?v=12100123';
import { P } from './save.js?v=12100123';
import { state, me, giveEgg, save } from './game.js?v=12100123';

let ROOM_W = 12, ROOM_D = 9; // 내 집은 평수에 따라 바뀜

// 가구가 없을 때 쓰는 임시 가구
const PH_FURNITURE = [
  ['Chair', c => A.placeholderChair(c)], ['Table', c => A.placeholderTable(c)],
  ['Plant', c => { const g = A.placeholderTree(c, 1); g.scale.setScalar(0.45); return g; }],
  ['Shelf', c => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.8, 0.5), new THREE.MeshStandardMaterial({ color: '#b98a5a' })); m.position.y = 0.9; g.add(m); for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.35, 0.3), new THREE.MeshStandardMaterial({ color: ['#ff8a8a', '#8ad0ff', '#ffe08a'][i] })); b.position.set(0, 0.4 + i * 0.55, 0.12); g.add(b); } return g; }],
  ['Bed', c => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 2.2), new THREE.MeshStandardMaterial({ color: c })); m.position.y = 0.25; g.add(m); const p = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.25, 0.5), new THREE.MeshStandardMaterial({ color: '#ffffff' })); p.position.set(0, 0.6, -0.75); g.add(p); return g; }],
  ['Lamp', c => { const g = new THREE.Group(); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.15, 1.4, 8), new THREE.MeshStandardMaterial({ color: '#8a7a6a' })); s.position.y = 0.7; g.add(s); const h = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.45, 16, 1, true), new THREE.MeshStandardMaterial({ color: c, emissive: '#fff2b0', emissiveIntensity: 0.4, side: THREE.DoubleSide })); h.position.y = 1.5; g.add(h); return g; }],
  ['Cushion', c => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 0.25, 20), new THREE.MeshStandardMaterial({ color: c })); m.position.y = 0.12; const g = new THREE.Group(); g.add(m); return g; }],
];

const PH_EMOJI = ['🪑', '🍵', '🪴', '📚', '🛏️', '💡', '🛋️'];
// 아빠가 만든 3D 가구 30종 (assets/myhouse/furniture/f01~f30.glb, 그림: images/furniture/fNN.webp)
// [영어 이름, 한글 이름, 값, 돌리는 각도]
const FURN_INFO = [
  ['Kitchen Sink', '싱크대', 30], ['Stove', '가스레인지', 30], ['Fridge', '냉장고', 35, Math.PI / 2], ['Dining Table', '식탁', 30], ['Chair', '의자', 20],
  ['Kitchen Shelf', '주방 선반', 30, Math.PI / 2], ['Cat Tower', '캣타워', 35], ['Pet House', '펫 하우스', 40], ['Slide', '미끄럼틀', 45], ['Toy Box', '장난감 정리함', 30],
  ['Play Desk', '놀이 책상', 30], ['Teddy Bear', '곰 인형', 25], ['Bed', '침대', 40], ['Sofa', '소파', 40], ['Tea Table', '티 테이블', 30],
  ['Bookshelf', '책장', 35], ['Floor Lamp', '스탠드 조명', 25], ['Wardrobe', '옷장', 40], ['Piano', '피아노', 50], ['Bean Bag', '빈백 쿠션', 25],
  ['Vanity Table', '화장대', 35], ['Flower Pot', '화분', 20], ['Bathtub', '욕조', 45], ['TV', '텔레비전', 40, -Math.PI / 2], ['Fountain', '분수', 60],
  ['Flower Stand', '꽃 가판대', 40], ['Flower Bed', '꽃밭', 35], ['Rose Arch', '장미 아치', 45], ['Street Lamp', '가로등', 30], ['Wishing Well', '소원 우물', 55],
];
// 집 안이 아니라 마당에 놓는 것들 (분수·꽃밭·가로등…)
const YARD_ITEMS = new Set(['Fountain', 'Flower Stand', 'Flower Bed', 'Rose Arch', 'Street Lamp', 'Wishing Well']);
export const YARD_SLOTS = [[-3.2, 4.2], [3.2, 4.2], [-3.6, 2], [3.6, 2], [-6, -0.8], [6, -0.8]]; // 집 가운데 기준 마당 자리 (앞쪽 가운데는 현관길)
// 예전 기본 가구(네모 모양) → 같은 종류의 3D 가구로
export const FURN_EN = Object.fromEntries(FURN_INFO.map((x, i) => ['f' + i, x[0]]));
export const OLD_FURN = { p0: 'f4', p1: 'f3', p2: 'f21', p3: 'f15', p4: 'f12', p5: 'f16', p6: 'f19' };
export function furnitureCatalog() {
  const files = A.models('myhouse/furniture'), pics = window.ASSET_MANIFEST?.files?.['images/furniture'] || [];
  const ko = document.documentElement.lang === 'ko' || /[가-힣]/.test(S.house?.title || '');
  return files.map((f, i) => {
    const inf = FURN_INFO[i] || [t(S.ui.furnFile, { n: i + 1 }), t(S.ui.furnFile, { n: i + 1 }), FURNITURE_PRICE.file];
    const num = String(i + 1).padStart(2, '0');
    return { id: 'f' + i, file: f, en: ko ? inf[1] : inf[0], emoji: '🎁', price: inf[2], yaw: inf[3] || 0, yard: YARD_ITEMS.has(inf[0]), img: pics.find(u => u.includes('/f' + num + '.')) || null };
  });
}
async function makeFurniture(item, color) {
  if (item.file) {
    const g0 = await A.loadFile(item.file, SIZES.furniture * 1.3);
    let g = g0;
    if (g0 && item.yaw) { g = new THREE.Group(); g0.rotation.y += item.yaw; g.add(g0); g.userData = { ...g0.userData }; } // 옆을 보는 가구는 앞으로 돌림
    if (g) { // 납작한 가구(밥그릇·둥지·러그)가 너무 커지지 않게: 바닥 크기를 2m 안쪽으로 맞춤
      g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g), w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z), MAXW = 2.0;
      if (w > MAXW) { const k = MAXW / w; g.scale.multiplyScalar(k); g.userData.radius = (g.userData.radius || w / 2) * k; g.userData.height = (g.userData.height || b.max.y) * k; }
      return g;
    }
  }
  const i = Number(String(item.id).slice(1)) % PH_FURNITURE.length;
  const g = PH_FURNITURE[i][1](color); g.traverse(o => o.isMesh && (o.castShadow = true));
  g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g); g.userData.radius = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2;
  return g;
}

// ---------- 방 꾸밈 모형 ----------
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function rugTexture(col) {
  return canvasTex(512, 512, (g, w) => {
    g.fillStyle = col; g.beginPath(); g.arc(256, 256, 254, 0, 7); g.fill();
    const c2 = new THREE.Color(col).offsetHSL(0, 0, -0.12).getStyle(), c3 = '#ffffff';
    for (const [r, c, lw] of [[236, c2, 14], [200, c3, 8], [150, c2, 18], [96, c3, 8], [50, c2, 30]]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(256, 256, r, 0, 7); g.stroke(); }
    g.fillStyle = c3; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; g.beginPath(); g.arc(256 + Math.cos(a) * 176, 256 + Math.sin(a) * 176, 7, 0, 7); g.fill(); }
  });
}
function doormatTexture(label) {
  return canvasTex(512, 320, (g, w, h) => {
    g.fillStyle = '#b8794a'; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 40); g.fill();
    g.strokeStyle = '#8a5530'; g.lineWidth = 10; g.setLineDash([22, 14]); g.beginPath(); g.roundRect(28, 28, w - 56, h - 56, 26); g.stroke(); g.setLineDash([]);
    for (let y = 50; y < h - 40; y += 16) { g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(40, y, w - 80, 7); }
    const txt = label.replace(/^[^\w가-힣]+/u, ''); let fs = 84; g.font = `bold ${fs}px system-ui, sans-serif`; while (g.measureText(txt).width > w - 110 && fs > 30) { fs -= 4; g.font = `bold ${fs}px system-ui, sans-serif`; }
    g.fillStyle = '#fff3dc'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 4); // 매트 안에 들어가게 글자 크기 맞춤
  });
}
function makeWindow() {
  const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: '#b07a4a', roughness: 0.8 });
  const sky = canvasTex(256, 192, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6fc3ff'); gr.addColorStop(1, '#d8f1ff'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff6a8'; c.beginPath(); c.arc(196, 46, 22, 0, 7); c.fill();
    c.fillStyle = '#ffffff'; for (const [x, y, s] of [[60, 60, 1], [150, 110, 0.8], [40, 140, 0.7]]) { for (const [dx, dy, r] of [[0, 0, 18], [18, -8, 22], [38, 0, 18], [20, 8, 18]]) { c.beginPath(); c.arc(x + dx * s, y + dy * s, r * s, 0, 7); c.fill(); } }
    c.fillStyle = '#7fcf6a'; c.beginPath(); c.moveTo(0, h); c.quadraticCurveTo(70, h - 40, 140, h - 18); c.quadraticCurveTo(200, h - 34, 256, h - 12); c.lineTo(256, h); c.fill();
  });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.4), new THREE.MeshStandardMaterial({ map: sky, emissive: '#ffffff', emissiveMap: sky, emissiveIntensity: 0.55 })); g.add(glass);
  for (const [w, h, x, y] of [[2.3, 0.14, 0, 0.77], [2.3, 0.14, 0, -0.77], [0.14, 1.68, -1.08, 0], [0.14, 1.68, 1.08, 0], [0.08, 1.4, 0, 0], [2.0, 0.08, 0, 0]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), wood); b.position.set(x, y, 0.04); b.castShadow = true; g.add(b); }
  const sill = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.1, 0.35), wood); sill.position.set(0, -0.86, 0.15); g.add(sill);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.18, 12), new THREE.MeshStandardMaterial({ color: '#e07a5a' })); pot.position.set(0.8, -0.72, 0.15); g.add(pot);
  for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: ['#ff8fb8', '#fff27a', '#ffffff', '#b98aff', '#ff6b6b'][i] })); f.position.set(0.8 + Math.cos(i * 1.3) * 0.08, -0.56 + (i % 2) * 0.05, 0.15 + Math.sin(i * 1.3) * 0.08); g.add(f); }
  const cloth = new THREE.MeshStandardMaterial({ color: '#ffc2d6', roughness: 0.9, side: THREE.DoubleSide });
  const curtains = [-1, 1].map(s => { const c = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.75, 0.05, 6, 1, 1), cloth); const pos = c.geometry.attributes.position; for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) + Math.sin(pos.getX(i) * 14) * 0.03); c.geometry.computeVertexNormals(); c.position.set(s * 1.15, 0.02, 0.14); c.userData.side = s; g.add(c); return c; });
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.9, 8), wood); rod.rotation.z = Math.PI / 2; rod.position.set(0, 0.95, 0.16); g.add(rod);
  g.userData.curtains = curtains; g.userData.open = true;
  return g;
}

export class Interior {
  /** kind: 'building' | 'myhouse' */
  constructor({ kind = 'building', village = null, houseIdx = 0, owner = null } = {}) {
    this.kind = kind; this.village = village; this.houseIdx = houseIdx; this.owner = owner;
    this.zone = kind === 'hideout' ? '🌳 ' + (LANG === 'ko' ? '비밀기지' : 'Secret Hideout') : kind === 'myhouse' ? '🏠 ' + (owner === 'seobin' ? S.zone.seobinHouse : S.zone.seoahHouse) : '🚪 ' + (BUILDINGS[houseIdx] || '');
    this.vid = village?.vid || 'snack'; this.v = VILLAGE_BY_ID[this.vid];
    const sz = kind === 'myhouse' ? HOUSE_SIZES.find(z => z.id === P(owner)?.house?.size) : null;
    ROOM_W = sz?.w || (kind === 'hideout' ? 10 : 12); ROOM_D = sz?.d || (kind === 'hideout' ? 8 : 9); this.roomScale = ROOM_W / 12;
    this.room = kind === 'hideout' ? null : A.firstImage('images/rooms/' + this.vid);
    const s = engine.makeScene({ sky: '#fdf3e7', fog: false, bgTransparent: !!this.room });
    Object.assign(this, s);
    this.effects = new Effects(this.scene);
    this.colliders = []; this.interact = []; this.kids = []; this.pets = []; this.npcs = []; this.furn = [];
    this.half = 30; this.decorating = null;
    this._decoKey = e => { if (!this.decorating?.sel || app.ui.modalOpen) return; const k = e.key.toLowerCase();
      if (k === 'q' || k === '[') { this.rotateSelected(Math.PI / 4); e.preventDefault(); } else if (k === 'e' || k === ']' || k === 'r') { this.rotateSelected(-Math.PI / 4); e.preventDefault(); }
      else if (k === 'delete' || k === 'backspace') { this.putAwaySelected(); e.preventDefault(); } };
    window.addEventListener('keydown', this._decoKey);
  }
  // Village와 같은 충돌 규칙 (방 안)
  resolve(p, r) {
    for (const c of this.colliders) { const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + r; if (d < m && d > 1e-5) { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; } }
    p.x = Math.max(-ROOM_W / 2 + r, Math.min(ROOM_W / 2 - r, p.x)); p.z = Math.max(-ROOM_D / 2 + r, Math.min(ROOM_D / 2 - r, p.z)); p.y = 0;
  }
  randomSpotNear(c, rad) { for (let i = 0; i < 20; i++) { const x = c.x + (Math.random() - .5) * rad * 2, z = c.z + (Math.random() - .5) * rad * 2; if (Math.abs(x) < ROOM_W / 2 - 1 && Math.abs(z) < ROOM_D / 2 - 1 && this.colliders.every(k => Math.hypot(x - k.x, z - k.z) > k.r + .5)) return new THREE.Vector3(x, 0, z); } return c.clone(); }
  addInteract(o) { this.interact.push(o); return o; }
  async refreshFrames() { if (this.frames) this.scene.remove(this.frames); this.frames = await makeFrames(this.owner); this.frames.position.z = -ROOM_D / 2 + 4.5; this.scene.add(this.frames); }
  removeInteract(o) { this.interact = this.interact.filter(x => x !== o); }

  // 바닥·벽지: 내 집은 고른 무늬, 마을 건물은 건물마다 다른 무늬
  surfaceTex(id, w, h) {
    const f = (A.files('images/house_tiles') || []).find(n => n.split('/').pop().startsWith(id + '.'));
    if (!f) return null;
    const tx = (this._tx ??= {})[id] ??= new THREE.TextureLoader().load(encodeURI(f));
    const t = tx.clone(); t.needsUpdate = true; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(w, h);
    return t;
  }
  applySurfaces() {
    if (this.room || !this.floor) return;
    const B = ['wood', 'stone', 'bluetile', 'brick', 'grass', 'plaid'], Wl = ['stripe', 'flower', 'cloud', 'hearts', 'candy', 'nightsky'];
    const hs = this.kind === 'myhouse' ? P(this.owner).house : null;
    if (this.kind === 'hideout') { const ft = this.surfaceTex('hideout_floor', ROOM_W / 2.5, ROOM_D / 2.5); if (ft) this.floor.material = new THREE.MeshStandardMaterial({ map: ft, roughness: 0.9 });
      for (const w of this.walls || []) { const wt = this.surfaceTex('hideout_wall', (w.geometry.parameters.width || ROOM_W) / 3, 4 / 3); if (wt) w.material = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.95 }); } return; }
    const fl = hs?.floor || B[(this.houseIdx || 0) % B.length], wl = hs?.wall || Wl[(this.houseIdx || 0) % Wl.length];
    const ft = this.surfaceTex(fl, ROOM_W / 2.5, ROOM_D / 2.5);
    if (ft) { this.floor.material = new THREE.MeshStandardMaterial({ map: ft, color: '#ffffff', roughness: 0.85 }); }
    for (const w of this.walls || []) {
      const len = w.geometry.parameters.width, wt = this.surfaceTex(wl, len / 2.5, 4 / 2.5);
      if (wt) w.material = new THREE.MeshStandardMaterial({ map: wt, color: '#ffffff', roughness: 0.95 });
    }
  }

  async build() {
    const v = this.v;
    playBgm('interior');
    if (this.room) { app.ui.setBackdrop(this.room, this); }
    // 바닥: 그림이 있으면 그림자만 받는 투명 바닥 판
    const floorMat = this.room ? new THREE.ShadowMaterial({ opacity: 0.25 }) : new THREE.MeshStandardMaterial({ color: new THREE.Color(v.path).lerp(new THREE.Color('#e9d3b5'), 0.5), roughness: 0.9 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), floorMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; this.scene.add(floor); this.floor = floor;
    if (!this.room) {
      const wallM = new THREE.MeshStandardMaterial({ color: new THREE.Color(v.color).lerp(new THREE.Color('#ffffff'), 0.75), roughness: 0.95 });
      const back = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, 4), wallM); back.position.set(0, 2, -ROOM_D / 2); this.scene.add(back);
      const left = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_D, 4), wallM); left.rotation.y = Math.PI / 2; left.position.set(-ROOM_W / 2, 2, 0); this.scene.add(left);
      this.walls = [back, left]; this.applySurfaces();
      // 창문: 나무 틀 + 하늘 그림 + 커튼 (가까이 가서 누르면 커튼이 열리고 닫힘)
      const win = makeWindow(); win.position.set(1.5, 2.3, -ROOM_D / 2 + 0.06); this.scene.add(win); this.window = win;
      this.addInteract({ pos: new THREE.Vector3(1.5, 0, -ROOM_D / 2 + 1.4), r: 1.8, label: '🪟 ' + S.house.window, use: () => { win.userData.open = !win.userData.open; sfx.whoosh?.(); } });
      if (this.kind === 'myhouse') { // 사진 액자: 사진첩 사진을 벽에
        await this.refreshFrames();
        for (const fx of [-3.1, 4.2]) this.addInteract({ pos: new THREE.Vector3(fx, 0, -ROOM_D / 2 + 1.4), r: 1.9, label: '🖼️ ' + (LANG === 'ko' ? '사진 액자' : 'Photo frames'), use: () => app.ui.openFrames(this.owner) });
      }
    }
    // 러그: 아빠가 만든 러그 3D (없으면 무늬 러그)
    const rugFiles = this.kind === 'hideout' ? [] : A.models('common/rugs'); // 비밀기지는 러그 없음
    let rug = rugFiles.length ? await A.loadFile(rugFiles[(this.houseIdx || 0) % rugFiles.length], 0.4) : null;
    if (rug) {
      rug.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(rug), w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) || 1;
      rug.scale.multiplyScalar(4.2 / w); rug.position.set(-0.6, 0.01, 0.4); this.scene.add(rug);
    } else if (this.kind !== 'hideout') {
      rug = new THREE.Mesh(new THREE.CircleGeometry(2.2, 48), new THREE.MeshStandardMaterial({ map: rugTexture(['#ffb3c7', '#b3d9ff', '#c7f0b3', '#ffe0a3', '#d9c2ff', '#ffd1a3'][(this.houseIdx || 0) % 6]), roughness: 1 }));
      rug.rotation.x = -Math.PI / 2; rug.position.set(-0.6, 0.012, 0.4); rug.scale.x = 1.3; rug.receiveShadow = true; this.scene.add(rug);
    }
    this.rugPos = new THREE.Vector3(-0.6, 0, 0.4); // 펫들이 좋아하는 쉼터
    // 출구 (오른쪽 아래 문)
    const exit = new THREE.Vector3(ROOM_W / 2 - 1, 0, ROOM_D / 2 - 0.8);
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.1), new THREE.MeshStandardMaterial({ map: doormatTexture(S.house.out), roughness: 1, transparent: true })); mat.rotation.x = -Math.PI / 2; mat.position.copy(exit).setY(0.02); this.scene.add(mat);
    const sign = A.textSprite('🚪 ' + S.house.out + ' ⬇', { size: 0.5 }); sign.position.copy(exit).setY(1.6); this.scene.add(sign); this.exitSign = sign;
    this.exitPos = exit;

    if (this.kind === 'building') await this.furnishBuilding(); else if (this.kind === 'hideout') await this.furnishHideout(); else await this.furnishHouse();
    await this.spawnKids();
    // 카메라: 방 그림과 같은 대각선 시점으로 고정
    const cs = this.roomScale || 1; this.camera.fov = 42; this.camera.position.set(7.5 * cs, 9 * cs, 11 * cs); this.camera.lookAt(0, 0.6, 0); this.camera.updateProjectionMatrix();
    this.sun.position.set(4, 10, 6); this.sun.target.position.set(0, 0, 0);
    this.ready = true;
  }

  async furnishBuilding() {
    const v = this.v, i = this.houseIdx, name = this.village.houses[i]?.name || '';
    const files = A.models(`villages/${v.id}/furniture`);
    const spots = [[-4.2, -3], [-1.5, -3.2], [3.8, -3], [-4.6, 0.5], [4.2, 0.8], [-3, 2.8]];
    if (files.length) await A.preload(spots.map((_, k) => files[(i * 3 + k) % files.length])); // 한꺼번에 미리 불러오기
    for (let k = 0; k < spots.length; k++) {
      const [x, z] = spots[k];
      const item = files.length ? { file: files[(i * 3 + k) % files.length] } : { id: 'p' + ((i + k) % PH_FURNITURE.length) };
      const f = await makeFurniture(item, v.color);
      f.position.set(x, 0, z); f.rotation.y = z < 0 ? 0 : (x < 0 ? Math.PI / 2 : -Math.PI / 2); this.scene.add(f);
      this.colliders.push({ x, z, r: Math.min(1.2, (f.userData.radius || 0.6) * 0.8) });
      this.furn.push(f);
    }
    if (i === 3) { // 소품 가게
      const npc = await new Npc('shopkeeper').load(); npc.pos.set(0, 0, -2.4); this.scene.add(npc.root); this.npcs.push(npc);
      this.colliders.push({ x: 0, z: -2.4, r: 0.6 });
      this.addInteract({ follow: npc, pos: npc.pos, r: 2.4, label: '🛍️ ' + S.menu.shop, use: () => { npc.say(S.shop.hello, 2.5); app.ui.openShop(); } });
    }
    if (i === 0 || i === 1) { // 마을 펫 몇 마리가 놀러 와 있음
      const vis = this.village.pets.slice(0, 2);
      for (const p of vis) { const pet = await new Pet(p.pid, { owner: state.profile }).load(); pet.pos.copy(this.randomSpotNear(new THREE.Vector3(), 3)); pet.home.copy(pet.pos); this.scene.add(pet.root); this.pets.push(pet); pet.pick(this); }
    }
    // 숨은 알 (집 안)
    const sp = this.village.indoorEgg(i);
    if (sp) {
      const egg = await A.eggModel({ el: this.vid, kind: 'element' });
      const behind = this.furn[Math.floor(Math.random() * this.furn.length)].position;
      egg.position.set(behind.x + (behind.x > 0 ? 0.9 : -0.9) * 0.5, 0, behind.z - 0.6);
      this.scene.add(egg);
      const it = this.addInteract({ pos: egg.position, r: 1.4, label: '🥚 ' + S.village.pick, use: (kid) => { this.scene.remove(egg); this.removeInteract(it); this.village.foundEgg(sp, kid); } });
    }
  }

  async furnishHouse() {
    const p = P(this.owner);
    const hc = HOUSE_COLORS.find(c => c.id === p.house.color);
    if (hc && !this.room && !A.files('images/house_tiles').length) this.scene.traverse(o => { if (o.isMesh && o.geometry.type === 'PlaneGeometry' && o.position.y === 2) o.material.color.set(hc.wall); });
    const team = [p.partner, ...p.team].filter(Boolean).slice(1, 4);
    const cat = furnitureCatalog();
    await A.preload([...p.house.items.map(it => cat.find(x => x.id === it.f)?.file), ...team.map(pid => A.manifest.pets[pid])]); // 한꺼번에 미리 불러오기
    for (const it of p.house.items) await this.addFurniture(it, false);
    for (const pid of team) { const pet = await new Pet(pid).load(); pet.pos.copy(this.randomSpotNear(new THREE.Vector3(), 3)); pet.home.copy(pet.pos); this.scene.add(pet.root); this.pets.push(pet); pet.pick(this); }
  }
  // 비밀기지: 둘이 같이 쓰는 아지트 (나중에 꾸미기·비밀 상자 등을 더 넣을 자리)
  async furnishHideout() {
    const lamp = new THREE.PointLight('#ffcf7a', 1.4, 12); lamp.position.set(-1, 2.8, -1); this.scene.add(lamp);
    for (const [x, z] of [[-3.6, -2.6], [3.2, -2.8]]) { // 따뜻한 등불 (아빠가 만든 3D 가로등이 있으면 그걸로)
      const lm = await A.fileOr('common/lantern', 0, 2.1, () => null);
      if (lm) { lm.position.set(x, 0, z); this.scene.add(lm); this.colliders.push({ x, z, r: 0.35 }); const pl = new THREE.PointLight('#ffcf7a', 0.8, 6); pl.position.set(x, 1.9, z + 0.3); this.scene.add(pl); continue; }
      const g = new THREE.Group(), glow = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), new THREE.MeshStandardMaterial({ color: '#ffe08a', emissive: '#ffb347', emissiveIntensity: 1.2 }));
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 1.1, 8), new THREE.MeshStandardMaterial({ color: '#7a4a2a' })); pole.position.y = 0.55; glow.position.y = 1.2; g.add(pole, glow); g.position.set(x, 0, z); this.scene.add(g); this.colliders.push({ x, z, r: 0.3 });
    }
    // 쿠션 두 개 (서아·서빈 자리)
    for (const [x, c] of [[-1.2, '#ff9ab5'], [0.4, '#8fc3ff']]) { const cu = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.28, 20), new THREE.MeshStandardMaterial({ color: c, roughness: 1 })); cu.position.set(x + 0.6, 0.14, -2.6); cu.castShadow = true; this.scene.add(cu); }
    const sign = A.textSprite('🌳 ' + (LANG === 'ko' ? '서아·서빈 비밀기지' : 'Our Secret Hideout'), { size: 0.55 }); sign.position.set(0, 3.2, -ROOM_D / 2 + 0.3); this.scene.add(sign);
  }
  async addFurniture(rec, persist = true) {
    if (OLD_FURN[rec.f]) rec.f = OLD_FURN[rec.f];
    const item = furnitureCatalog().find(x => x.id === rec.f) || { id: rec.f };
    const f = await makeFurniture(item, '#ffb3c7');
    f.position.set(rec.x, 0, rec.z); f.rotation.y = rec.r || 0; f.userData.rec = rec; this.scene.add(f); this.furn.push(f);
    this.colliders.push({ x: rec.x, z: rec.z, r: Math.min(1, (f.userData.radius || 0.5) * 0.7), rec });
    if (persist) { const h = P(this.owner).house; h.items.push(rec); h.furniture[rec.f] = Math.max(0, (h.furniture[rec.f] || 0) - 1); save(this.owner); }
    return f;
  }
  // ---- 가구 고르기 · 돌리기 · 옮기기 (꾸미기 모드) ----
  selectFurniture(f) {
    const d = this.decorating; if (!d) return;
    if (this.selRing) { this.selRing.parent?.remove(this.selRing); }
    d.sel = f || null;
    if (f) {
      const r = Math.max(0.6, (f.userData.radius || 0.6) * 1.05);
      if (!this.selRing) { this.selRing = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })); this.selRing.rotation.x = -Math.PI / 2; }
      this.selRing.scale.setScalar(r); this.selRing.position.set(f.position.x, 0.04, f.position.z); this.scene.add(this.selRing);
      // 화살표: 가구 앞쪽이 어디를 보는지
      if (!this.selArrow) { const sh = new THREE.Shape(); sh.moveTo(0, 0.35); sh.lineTo(0.28, 0); sh.lineTo(0.1, 0); sh.lineTo(0.1, -0.25); sh.lineTo(-0.1, -0.25); sh.lineTo(-0.1, 0); sh.lineTo(-0.28, 0); sh.closePath();
        this.selArrow = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: '#ff7a3d', side: THREE.DoubleSide, depthWrite: false })); }
      this.scene.add(this.selArrow); this.placeArrow();
    } else this.selArrow?.parent?.remove(this.selArrow);
    app.ui.renderDecoTray?.();
  }
  placeArrow() {
    const f = this.decorating?.sel; if (!f || !this.selArrow) return;
    const r = Math.max(0.6, (f.userData.radius || 0.6) * 1.05) + 0.35, a = f.rotation.y + (f.userData.frontYaw || 0);
    this.selArrow.position.set(f.position.x + Math.sin(a) * r, 0.05, f.position.z + Math.cos(a) * r);
    this.selArrow.rotation.set(-Math.PI / 2, 0, a + Math.PI);
  }
  rotateSelected(step) {
    const f = this.decorating?.sel; if (!f) return;
    const rec = f.userData.rec; rec.r = +(((rec.r || 0) + step) % (Math.PI * 2)).toFixed(4);
    f.userData.targetYaw = rec.r; this.decorating.rot = rec.r; save(this.owner); sfx.button();
  }
  moveFurniture(f, x, z) {
    const rec = f.userData.rec, r = 0.6;
    rec.x = +Math.max(-ROOM_W / 2 + r, Math.min(ROOM_W / 2 - r, x)).toFixed(2); rec.z = +Math.max(-ROOM_D / 2 + r, Math.min(ROOM_D / 2 - r, z)).toFixed(2);
    f.position.set(rec.x, 0, rec.z); const c = this.colliders.find(k => k.rec === rec); if (c) { c.x = rec.x; c.z = rec.z; }
    this.selRing?.position.set(rec.x, 0.04, rec.z); this.placeArrow(); save(this.owner);
  }
  putAwaySelected() {
    const f = this.decorating?.sel; if (!f) return;
    this.selectFurniture(null); this.removeFurniture(f); sfx.pop(); app.ui.renderDecoTray?.();
  }
  removeFurniture(f) {
    this.scene.remove(f); this.furn = this.furn.filter(x => x !== f);
    this.colliders = this.colliders.filter(c => c.rec !== f.userData.rec);
    const h = P(this.owner).house; h.items = h.items.filter(r => r !== f.userData.rec);
    h.furniture[f.userData.rec.f] = (h.furniture[f.userData.rec.f] || 0) + 1; save(this.owner);
  }

  async spawnKids() {
    const ids = state.together ? [state.profile, state.p2] : [state.profile];
    for (let i = 0; i < ids.length; i++) {
      const kid = await new Kid(ids[i], i).load();
      kid.pos.copy(this.exitPos).add(new THREE.Vector3(-1.2 - i, 0, -0.8)); kid.yaw = Math.PI * 1.25;
      this.scene.add(kid.root); this.kids.push(kid);
      const pid = P(ids[i]).partner;
      if (pid) { const pet = await new Pet(pid, { owner: ids[i] }).load(); pet.pos.copy(kid.pos).add(new THREE.Vector3(0.8, 0, 0.6)); this.scene.add(pet.root); kid.partner = pet; }
    }
  }

  update(dt, time) {
    if (!this.ready) return;
    if (this.window) for (const c of this.window.userData.curtains) { const tx = c.userData.side * (this.window.userData.open ? 1.15 : 0.55); c.position.x += (tx - c.position.x) * Math.min(1, dt * 5); c.scale.x += ((this.window.userData.open ? 1 : 1.9) - c.scale.x) * Math.min(1, dt * 5); }
    if (this.exitSign) this.exitSign.position.y = 1.6 + Math.sin(time * 3) * 0.1;
    const stop = app.ui.modalOpen || this.decorating;
    for (const f of this.furn) if (f.userData.targetYaw != null) { // 부드럽게 돌기
      let df = f.userData.targetYaw - f.rotation.y; df = Math.atan2(Math.sin(df), Math.cos(df));
      if (Math.abs(df) < 0.01) { f.rotation.y = f.userData.targetYaw; f.userData.targetYaw = null; } else f.rotation.y += df * Math.min(1, dt * 12);
      if (f === this.decorating?.sel) this.placeArrow();
    }
    if (this.selRing) this.selRing.material.opacity = 0.6 + Math.sin(time * 6) * 0.3;
    for (const kid of this.kids) {
      const ax = input.axis(kid.index);
      if (!stop && ax.mag > 0.05) kid.moveDir(ax.x, ax.z, WORLD.walkSpeed * 0.7 * ax.mag, dt, this); else kid.moved = 0;
      kid.follower.record(time, kid.pos); kid.tick(dt);
      if (kid.partner) { kid.partner.followUpdate(dt, kid, this, time); kid.partner.tick(dt); }
      if (input.takeAction(kid.index) && !app.ui.modalOpen) { const it = this.nearestFor(kid); if (it) it.use(kid); }
      if (kid.pos.distanceTo(this.exitPos) < 0.9 && !this.leaving) { this.leaving = true; this.leave(); }
    }
    for (const p of this.pets) { p.wanderUpdate(dt, this, this.kids, this.effects); p.tick(dt); }
    for (const n of this.npcs) { n.update(dt, this, this.kids); n.tick(dt); }
    chatterUpdate(this, dt, [...this.pets, ...this.kids.map(k => k.partner)]);
    this.effects.update(dt);
    app.ui.updatePrompts(this);
  }
  nearestFor(kid) {
    let best = null, bd = 1e9;
    for (const it of this.interact) { const pos = it.follow ? it.follow.pos : it.pos; const d = pos.distanceTo(kid.pos); if (d < it.r && d < bd) { best = it; bd = d; } }
    return best;
  }

  leave() {
    sfx.whoosh(); app.ui.setBackdrop(null);
    if (this.kind === 'hideout') { app.cameFrom = { plazaSpot: 'treehouse' }; app.go.plaza(); }
    else if (this.kind === 'myhouse') { app.cameFrom = { house: this.owner }; app.go.plaza(); } else app.go.backToVillage(this.village, this.houseIdx);
  }

  async tap(x, y) {
    if (this.decorating) {
      const d = this.decorating;
      const hitF = engine.pick(x, y, this.camera, this.furn);
      if (hitF) { let o = hitF.object; while (o && !this.furn.includes(o)) o = o.parent; if (o) { this.selectFurniture(d.sel === o ? null : o); sfx.button(); return true; } }
      const hit = engine.pick(x, y, this.camera, [this.floor]);
      if (hit && d.sel) { this.moveFurniture(d.sel, hit.point.x, hit.point.z); sfx.pop(); return true; } // 고른 가구는 누른 곳으로 옮김
      const it = d.item, have = it && (P(this.owner).house.furniture[it.id] || 0);
      if (hit && it && have > 0) { const pt = hit.point; const f = await this.addFurniture({ f: it.id, x: +pt.x.toFixed(2), z: +pt.z.toFixed(2), r: d.rot || 0 }); sfx.pop(); this.selectFurniture(f); return true; }
      if (hit && it && !have) { app.ui.toast(S.house.noneLeft); sfx.error(); }
      return true;
    }
    const objs = [...this.pets, ...this.kids.map(k => k.partner).filter(Boolean)].map(p => p.root);
    const hit = engine.pick(x, y, this.camera, objs);
    if (!hit) return false;
    let o = hit.object; while (o && !o.userData.actor) o = o.parent;
    const pet = o?.userData.actor; if (pet?.pid) { pet.motion.setMode('happy'); this.effects.hearts(pet.pos.clone().setY(pet.height + 0.2)); sfx.heart(); app.ui.openCard(pet.pid, state.profile); return true; }
    return false;
  }
  dispose() { window.removeEventListener('keydown', this._decoKey); app.ui.clearBackdrop(this); disposeScene(this.scene); app.ui.clearPrompts(); }
}
