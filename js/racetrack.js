// 3D 펫 달리기 경기장: 4개 레인을 진짜 3D 펫들이 달림. 옆에서 따라가며 보는 카메라.
import * as THREE from 'three';
import { engine, disposeScene } from './engine.js?v=12100123';
import * as A from './assets.js?v=12100123';
import { loadTiles, TILE_SETS } from './data/tiles.js?v=12100123';
import { Pet, Kid } from './actors.js?v=12100123';
import { Effects } from './effects.js?v=12100123';
import { sfx, playBgm } from './audio.js?v=12100123';
import { app } from './app.js?v=12100123';
import { petInfo } from './game.js?v=12100123';
import { LANG, t } from './strings.js?v=12100123';
import { PROFILES } from './config.js?v=12100123';

const L = (ko, en) => (LANG === 'ko' ? ko : en);
const X0 = -20, X1 = 20, LANE = 2.6;
const laneZ = i => (i - 1.5) * LANE;
const pname = pid => petInfo(pid)?.en || pid;
const josa = (w, a, b) => { const c = (w || '').charCodeAt(w.length - 1); return w + (c >= 0xac00 && c <= 0xd7a3 ? ((c - 0xac00) % 28 ? a : b) : ''); };

// 달리다 생기는 일 (속도 배수, 펫 말풍선, 화면 위 중계)
const EVENTS = [
  { id: 'nap', ico: '💤', say: ['쿨쿨…', 'Zzz…'], ko: '{pj} 꾸벅꾸벅 졸아요!', en: '{p} dozed off!', dur: 1.1, speed: 0, sleep: true },
  { id: 'sniff', ico: '🌸', say: ['킁킁~', 'Sniff~'], ko: '{pj} 꽃 냄새를 맡아요~', en: '{p} stops to smell a flower~', dur: 0.9, speed: 0.1 },
  { id: 'roll', ico: '🌀', say: ['데굴데굴!', 'Roll roll!'], ko: '{pj} 데굴데굴 굴러요!', en: '{p} is rolling!', dur: 0.9, speed: 1.9, roll: true },
  { id: 'zoom', ico: '💨', say: ['슝~!', 'Zoom!'], ko: '{p} 슝~ 부스터!', en: '{p} zooms ahead!', dur: 0.8, speed: 2.1 },
  { id: 'trip', ico: '💫', say: ['꽈당!', 'Oops!'], ko: '{pj} 꽈당! 그래도 일어나요!', en: '{p} tripped! Back up!', dur: 0.8, speed: 0, trip: true },
];

export class RaceTrack {
  constructor(runners) {
    Object.assign(this, engine.makeScene({ sky: '#bfe8ff' }));
    this.effects = new Effects(this.scene); this.runners = runners; this.pets = []; this.zone = '🏁 ' + L('펫 달리기 경기장', 'Pet Race Track');
    this.phase = 'count'; this.t = 0; this.place = 0; this.finish = []; this.camX = X0 + 2.5;
  }

  async build() {
    playBgm('playground');
    // 바닥: 잔디 + 흙 트랙 + 흰 줄 + 출발선 + 체크무늬 결승선
    const tiles = await loadTiles('plaza'), grassImg = tiles[TILE_SETS.plaza.ground];
    const tex = (img, rx, ry) => { const t = new THREE.Texture(img); t.needsUpdate = true; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t; };
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), new THREE.MeshStandardMaterial(grassImg ? { map: tex(grassImg, 20, 10), color: '#ececec', roughness: 1 } : { color: '#9fd98a', roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; this.scene.add(ground);
    const trackW = LANE * 4 + 0.8;
    const track = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0 + 10, trackW), new THREE.MeshStandardMaterial({ color: '#d9875a', roughness: 1 }));
    track.rotation.x = -Math.PI / 2; track.position.set((X0 + X1) / 2, 0.01, 0); track.receiveShadow = true; this.scene.add(track);
    const white = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    for (let i = 0; i <= 4; i++) { const ln = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0 + 10, 0.12), white); ln.rotation.x = -Math.PI / 2; ln.position.set((X0 + X1) / 2, 0.02, laneZ(i) - LANE / 2); this.scene.add(ln); }
    const start = new THREE.Mesh(new THREE.PlaneGeometry(0.25, trackW), white); start.rotation.x = -Math.PI / 2; start.position.set(X0, 0.02, 0); this.scene.add(start);
    const ck = document.createElement('canvas'); ck.width = 32; ck.height = 256; const g = ck.getContext('2d');
    for (let y = 0; y < 16; y++) for (let x = 0; x < 2; x++) { g.fillStyle = (x + y) % 2 ? '#222' : '#fff'; g.fillRect(x * 16, y * 16, 16, 16); }
    const ckt = new THREE.CanvasTexture(ck); ckt.colorSpace = THREE.SRGBColorSpace; ckt.magFilter = THREE.NearestFilter;
    const fin = new THREE.Mesh(new THREE.PlaneGeometry(1, trackW), new THREE.MeshBasicMaterial({ map: ckt })); fin.rotation.x = -Math.PI / 2; fin.position.set(X1, 0.025, 0); this.scene.add(fin);
    // 결승 아치 (아빠가 만든 3D가 있으면 그걸로, 없으면 기둥 + 깃발 현수막)
    const arch = await A.fileOr('common/finish_arch', 0, (trackW + 2) * 0.8, () => {
      const gp = new THREE.Group(), pm = new THREE.MeshStandardMaterial({ color: '#f5f0e6' });
      for (const z of [-trackW / 2 - 0.4, trackW / 2 + 0.4]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 4.6, 12), pm); p.position.set(0, 2.3, z); p.castShadow = true; gp.add(p); }
      const ban = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1, trackW + 1.2), [pm, pm, pm, pm, new THREE.MeshBasicMaterial({ map: ckt }), new THREE.MeshBasicMaterial({ map: ckt })]); ban.position.y = 4.4; gp.add(ban);
      gp.userData.ph = true; return gp;
    });
    if (arch) { arch.position.set(X1, 0, 0); if (!arch.userData.ph) arch.rotation.y = Math.PI / 2; this.scene.add(arch); }
    // 뒤쪽 나무·꽃, 앞쪽 울타리 느낌의 꽃줄
    const treeKeys = ['grass/p01', 'grass/p08', 'light/p01', 'grass/p02', 'snack/p01'];
    for (let i = 0; i < 9; i++) {
      const tr = (await A.namedProp(treeKeys[i % treeKeys.length], 'tree', 1.0)) || A.placeholderTree('#7fd18a', i);
      tr.position.set(X0 - 6 + i * 6.2, 0, -trackW / 2 - 5 - (i % 2) * 2); tr.rotation.y = i * 1.3; this.scene.add(tr);
    }
    for (let i = 0; i < 14; i++) { const b = await A.namedProp(i % 2 ? 'light/p02' : 'grass/p07', i % 2 ? 'flower' : 'bush', 0.7); if (b) { b.position.set(X0 - 4 + i * 3.6, 0, -trackW / 2 - 1.6); this.scene.add(b); } }
    // 펫 선수들
    for (let i = 0; i < this.runners.length; i++) {
      const r = this.runners[i];
      const pet = await new Pet(r.pid, { wear: {} }).load(); r.who ||= [];
      pet.pos.set(X0 - 0.6, 0, laneZ(i)); pet.yaw = Math.PI / 2; pet.root.rotation.y = pet.yaw; pet.root.rotation.order = 'YXZ'; pet.root.scale.setScalar(1.35);
      this.scene.add(pet.root);
      const emo = r.who.length ? r.who.map(w => PROFILES.find(p => p.id === w)?.emoji || '⭐').join('') + ' ' : '';
      const tag = A.textSprite(emo + pname(r.pid), { size: 0.6, bg: r.who.length ? 'rgba(255,236,150,0.95)' : 'rgba(255,255,255,0.9)' });
      tag.position.y = pet.height + 0.45; pet.root.add(tag);
      Object.assign(r, { pet, x: X0 - 0.6, v: 0, base: 4, ev: null, evT: 0, roll: 0, done: 0 });
      this.pets.push(pet);
    }
    // 응원하는 아이들: 결승선 옆에서 기다림
    let k = 0;
    for (const who of [...new Set(this.runners.flatMap(x => x.who))]) {
      const kid = await new Kid(who, k).load();
      kid.pos.set(X1 + 2.5, 0, trackW / 2 + 1.6 + k * 1.4); kid.yaw = -0.4; kid.root.rotation.y = kid.yaw;
      this.scene.add(kid.root); (this.kids ||= []).push(kid); k++;
    }
    this.camera.fov = 45; this.camera.updateProjectionMatrix(); this.placeCam(1);
    // 화면 위 중계 글씨
    this.say = Object.assign(document.createElement('div'), { className: 'race-say3d' }); document.body.append(this.say);
    this.say.textContent = L('준비~', 'Ready~');
    this.ready = true;
  }

  placeCam(k) {
    const xs = this.runners.map(r => r.x), lead = Math.max(...xs), mid = xs.reduce((a, b) => a + b, 0) / xs.length;
    const want = THREE.MathUtils.clamp(mid * 0.4 + lead * 0.6, X0 + 2.5, X1 - 3);
    this.camX += (want - this.camX) * k;
    this.camera.position.set(this.camX + 1, 5, 12.5); this.camera.lookAt(this.camX + 1, 0.4, -0.8);
  }

  update(dt) {
    if (!this.ready) return;
    dt = Math.min(dt, 0.1); this.t += dt;
    if (this.phase === 'count') {
      const n = 3 - Math.floor((this.t - 0.6) / 0.7);
      if (this.t > 0.6 && n !== this.lastN) { this.lastN = n; if (n > 0) { this.say.textContent = String(n); sfx.tap(n); } }
      if (this.t > 0.6 + 2.1) { this.phase = 'run'; this.t = 0; this.say.textContent = L('출발!', 'Go!'); sfx.coin(); }
    } else if (this.phase === 'run') this.run(dt);
    for (const r of this.runners) { r.pet.moved = r.done ? 0 : r.v * dt; r.pet.tick(dt); }
    for (const kid of this.kids || []) { kid.tick(dt); }
    this.placeCam(Math.min(1, dt * 2.5));
    this.effects.update(dt);
  }

  run(dt) {
    const tt = this.t;
    if (tt > (this.nextShuffle || 0)) { this.nextShuffle = tt + 0.6; for (const r of this.runners) r.base = 3.4 + Math.random() * 1.5; }
    const lead = Math.max(...this.runners.map(o => o.x));
    for (const r of this.runners) {
      if (r.done) continue;
      const pet = r.pet;
      if (r.ev) {
        r.evT -= dt;
        if (r.ev.roll) { r.roll += dt * 12; pet.root.rotation.x = r.roll; pet.root.position.y = pet.height * 0.35; }
        if (r.ev.trip) pet.root.rotation.z = Math.min(1.2, (r.ev.dur - r.evT) * 6);
        if (r.evT <= 0) { if (r.ev.sleep) pet.sleep(false); r.ev = null; r.roll = 0; pet.root.rotation.x = 0; pet.root.rotation.z = 0; pet.root.position.y = 0; }
      } else if (tt > 0.8 && r.x < X1 - 5 && Math.random() < dt * 0.33) {
        // 뒤처진 펫은 부스터·구르기, 앞선 펫은 딴짓이 조금 더 잘 나와서 역전이 생김
        const pool = r.x < lead - 3 ? ['zoom', 'roll', 'roll', 'zoom', 'sniff'] : ['nap', 'sniff', 'trip', 'roll', 'zoom'];
        const id = pool[Math.floor(Math.random() * pool.length)], e = EVENTS.find(x => x.id === id) || EVENTS[3];
        r.ev = e; r.evT = e.dur;
        pet.say(e.ico + ' ' + e.say[LANG === 'ko' ? 0 : 1], e.dur + 0.4);
        if (e.sleep) pet.sleep(true);
        if (e.speed > 1) { this.effects.spawn('💨', pet.pos.clone().add(new THREE.Vector3(-0.6, 0.4, 0)), { n: 4, size: 0.5, spread: 0.6, rise: 0.3, life: 0.8 }); sfx.whoosh?.(); } else sfx.pop?.();
        this.say.textContent = e.ico + ' ' + t(L(e.ko, e.en), { p: pname(r.pid), pj: josa(pname(r.pid), '이', '가') });
      }
      const mul = r.ev ? r.ev.speed : 1;
      r.v += (r.base * mul - r.v) * Math.min(1, dt * 6);
      r.x = Math.min(X1 + 0.5, r.x + r.v * dt); pet.pos.x = r.x;
      if (r.x >= X1) {
        r.done = ++this.place; this.finish.push(r);
        if (r.ev?.sleep) pet.sleep(false);
        r.ev = null; pet.root.rotation.x = 0; pet.root.rotation.z = 0; pet.root.position.y = 0;
        pet.say(['🥇', '🥈', '🥉', '🎗️'][this.place - 1], 6); pet.motion.setMode('happy');
        if (this.place === 1) {
          sfx.hatch('legend'); this.effects.burst('🎉', pet.pos.clone().setY(1.5), 16, 0.55);
          this.say.textContent = '🏆 ' + t(L('{p} 1등!', '{p} wins!'), { p: pname(r.pid) });
          for (const kid of this.kids || []) kid.motion?.setMode('happy');
        }
      }
    }
    if (this.place >= this.runners.length && this.phase === 'run') {
      this.phase = 'done';
      setTimeout(() => { if (engine.current === this) { this.say.style.display = 'none'; app.ui.raceResult(this.finish); } }, 1500);
    }
  }

  dispose() { this.say?.remove(); disposeScene(this.scene); }
}
