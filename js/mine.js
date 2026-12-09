// 광산 안 장면 (굴 미로)
import * as THREE from 'three';
import * as A from './assets.js?v=12100123';
import { World } from './world.js?v=12100123';
import { P, today } from './save.js?v=12100123';
import { save, petInfo } from './game.js?v=12100123';
import { LANG, t } from './strings.js?v=12100123';
import { app } from './app.js?v=12100123';
import { playBgm } from './audio.js?v=12100123';
import { seeded } from './fun.js?v=12100123';
import { mineImg, mineState, ORES_PER_DAY, mineOre, openCart } from './mine_data.js?v=12100123';
const L = (ko, en) => (LANG === 'ko' ? ko : en);

// ---------- 굴 지도 (# 벽 · . 길 · S 입구 · T 보석 수레) ----------
const MAP = [
  '#############',
  '#.....#.....#',
  '#.###.#.###.#',
  '#.#.......#.#',
  '#.#.##.##.#.#',
  '#.....T.....#',
  '#.##.###.##.#',
  '#.....S.....#',
  '#############',
];
const C = 4, W = MAP[0].length, H = MAP.length;
const cx = col => (col - W / 2 + 0.5) * C, cz = row => (row - H / 2 + 0.5) * C;
const cellAt = (x, z) => { const col = Math.floor(x / C + W / 2), row = Math.floor(z / C + H / 2); return MAP[row]?.[col] ?? '#'; };
// 막다른 길 (광석 자리)
const DEAD = []; for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) if (MAP[r][c] !== '#') { const open = [[0, 1], [0, -1], [1, 0], [-1, 0]].filter(([a, b]) => MAP[r + a][c + b] !== '#').length; if (open === 1 || (open === 2 && (r + c) % 3 === 0)) DEAD.push([r, c]); }

function tileTex(name, rep = 1) {
  const u = mineImg(name); if (!u) return null;
  const tx = new THREE.TextureLoader().load(encodeURI(u)); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(rep, rep); tx.anisotropy = 4; return tx;
}

export class Mine extends World {
  constructor() {
    super({ sky: '#1c130d', half: 40 });
    this.zone = '⛏️ ' + L('땅마을 광산', 'Earth Village Mine');
    this.rect = { x0: cx(0) - C / 2, x1: cx(W - 1) + C / 2, z0: cz(0) - C / 2, z1: cz(H - 1) + C / 2 };
    this.blocks = { at: (x, z) => cellAt(x, z) === '#' };
  }
  inside(x, z) { return cellAt(x, z) !== '#'; }
  async build() {
    playBgm('earth');
    // 어둡게: 하늘빛·햇빛을 낮추고 안개
    this.scene.traverse(o => { if (o.isHemisphereLight) o.intensity = 0.32; if (o.isDirectionalLight) { o.intensity = 0.35; o.castShadow = false; } });
    this.scene.environmentIntensity = 0.12; this.scene.fog = new THREE.Fog('#1c130d', 10, 30);
    // 바닥: 돌길 / 레일 / 부스러기 칸
    const fl = { stone: tileTex('floor_stone'), rail: tileTex('floor_rail'), debris: tileTex('floor_debris') };
    const fm = Object.fromEntries(Object.entries(fl).map(([k, tx]) => [k, new THREE.MeshStandardMaterial({ map: tx, color: tx ? '#ffffff' : '#8a6a4a', roughness: 1 })]));
    const wt = ['wall_crystal', 'wall_timber', 'wall_crystal2'].map(n => tileTex(n));
    const wm = wt.map(tx => new THREE.MeshStandardMaterial({ map: tx, color: tx ? '#ffffff' : '#7a5a3a', roughness: 1 }));
    const top = new THREE.MeshStandardMaterial({ color: '#3a2a1e', roughness: 1 });
    const pg = new THREE.PlaneGeometry(C, C), wg = new THREE.BoxGeometry(C, 2.6, C), rnd = seeded('mine-tiles');
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const ch = MAP[r][c];
      if (ch !== '#') {
        const kind = r === H - 2 || c === Math.floor(W / 2) ? 'rail' : rnd() < 0.3 ? 'debris' : 'stone';
        const m = new THREE.Mesh(pg, fm[kind]); m.rotation.x = -Math.PI / 2; if (kind === 'rail' && r !== H - 2) m.rotation.z = Math.PI / 2; m.position.set(cx(c), 0, cz(r)); m.receiveShadow = true; this.scene.add(m);
      } else {
        const near = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([a, b]) => MAP[r + a]?.[c + b] && MAP[r + a][c + b] !== '#');
        if (!near) continue;
        const mi = (r * 7 + c * 3) % 3, wall = new THREE.Mesh(wg, [wm[mi], wm[mi], top, top, wm[mi], wm[mi]]);
        wall.position.set(cx(c), 1.3, cz(r)); wall.userData.radius = C * 0.45; this.scene.add(wall); this.occluders.push(wall);
      }
    }
    // 입구 쪽 등불 몇 개
    for (const [r, c] of [[7, 5], [7, 7], [5, 6], [1, 1], [1, 11], [3, 6]]) { const pl = new THREE.PointLight('#ffb45a', 3, 9, 1.4); pl.position.set(cx(c), 2.2, cz(r)); this.scene.add(pl); }
    const st = mineState();
    // 광석: 막다른 길·구석 (하루 6개)
    const spots = DEAD.filter(([r, c]) => MAP[r][c] === '.').sort((a, b) => seeded('ore' + today() + a)() - seeded('ore' + today() + b)()).slice(0, ORES_PER_DAY);
    let idx = 0;
    for (const [r, c] of spots) {
      const i = idx++; if (st.mined.includes(i)) continue;
      const ore = await A.fileOr('common/mine_ore', 0, 1.3, () => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7, 0), new THREE.MeshStandardMaterial({ color: '#7a6a5a', flatShading: true })); m.position.y = 0.5; g.add(m); return g; });
      const p = new THREE.Vector3(cx(c) + (seeded('o' + i)() - 0.5), 0, cz(r) + (seeded('p' + i)() - 0.5)); ore.position.copy(p); ore.rotation.y = i * 1.7; this.scene.add(ore); this.addCollider(p.x, p.z, 0.75);
      const glow = new THREE.PointLight(['#ff5a7a', '#5a9aff', '#5aff9a'][i % 3], 2.2, 4.5, 1.5); glow.position.copy(p).setY(1.2); this.scene.add(glow);
      const it = this.addInteract({ pos: p, r: 2, label: '⛏️ ' + L('광석 캐기', 'Mine the ore'), use: kid => mineOre(kid, () => {
        mineState().mined.push(i); save(); this.removeInteract(it); this.scene.remove(glow);
        this.colliders = this.colliders.filter(c2 => !(c2.x === p.x && c2.z === p.z));
        let k = 0; const iv = setInterval(() => { k++; ore.scale.multiplyScalar(0.82); ore.rotation.y += 0.3; if (k > 12) { clearInterval(iv); this.scene.remove(ore); } }, 35);
        this.effects.burst('💎', p.clone().setY(1), 12, 0.5);
      }) });
    }
    // 맨 가운데 보석 수레 (하루 한 번)
    const tr = MAP.findIndex(row => row.includes('T')), tc = MAP[tr].indexOf('T'), tp = new THREE.Vector3(cx(tc), 0, cz(tr));
    const cart = await A.fileOr('common/mine_cart', 0, 1.6, () => null);
    if (cart) { cart.position.copy(tp); cart.rotation.y = 0.4; this.scene.add(cart); this.addCollider(tp.x, tp.z, 1); }
    const cl = new THREE.PointLight('#ffd36b', 4, 8, 1.2); cl.position.copy(tp).setY(2); this.scene.add(cl);
    this.label('💎 ' + L('보석 수레', 'Gem cart'), tp, 2.6, 0.5);
    this.addInteract({ pos: tp.clone().add(new THREE.Vector3(0, 0, 1.8)), r: 2.2, label: '💎 ' + L('보석 수레 열기', 'Open the gem cart'), use: () => openCart() });
    // 출구
    const sr = MAP.findIndex(row => row.includes('S')), sc = MAP[sr].indexOf('S'), sp = new THREE.Vector3(cx(sc), 0, cz(sr));
    this.label('🚪 ' + L('밖으로 나가기', 'Exit'), sp.clone().add(new THREE.Vector3(0, 0, 1.4)), 2.2, 0.55);
    this.addInteract({ pos: sp.clone().add(new THREE.Vector3(0, 0, 1.2)), r: 1.6, label: '🚪 ' + L('광산 밖으로', 'Leave the mine'), use: () => app.go.village('earth', 'mine') });
    await this.spawnKids(sp.clone().add(new THREE.Vector3(0, 0, -1.5)), Math.PI);
    // 아이 머리 위 등불 (불·빛 짝꿍이면 더 넓게)
    for (const k of this.kids) {
      const el = petInfo(P(k.profileId).partner || '')?.el, big = el === 'fire' || el === 'light';
      const lamp = new THREE.PointLight('#ffd9a0', big ? 9 : 6, big ? 15 : 10, 1.2); lamp.position.y = 2.6; k.root.add(lamp);
      if (big && !this._told) { this._told = true; setTimeout(() => app.ui.toast('🔥 ' + L('짝꿍 펫 덕분에 더 밝게 보여요!', 'Your partner lights the way!'), 2600), 800); }
    }
    this.autoCooldown = 2; this.camZoom = 0.85;
    this.ready = true;
    setTimeout(() => app.ui.toast('⛏️ ' + t(L('광석을 캐서 보석을 모아요! 오늘 남은 광석 {n}개', 'Mine ores for gems! {n} left today'), { n: ORES_PER_DAY - mineState().mined.length }), 3500), 600);
  }
}

