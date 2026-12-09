// 놀이터: 파트너 1 + 우리 팀 6마리와 교감(쓰다듬기·간식·공놀이·재주), 단체 사진, 펫 재우기
import * as THREE from 'three';
import { chatterUpdate } from './chatter.js?v=12100123';
import { pf, funImg, fishLove } from './fun.js?v=12100123';
import { engine, disposeScene } from './engine.js?v=12100123';
import { SNACKS, RULES } from './config.js?v=12100123';
import { S, t } from './strings.js?v=12100123';
import * as A from './assets.js?v=12100123';
import { TILE_SETS, loadTiles } from './data/tiles.js?v=12100123';
import { Pet } from './actors.js?v=12100123';
import { Effects } from './effects.js?v=12100123';
import { sfx, playBgm } from './audio.js?v=12100123';
import { app } from './app.js?v=12100123';
import { me, rec, friendship, favSnack, petInfo, save, state, tierOf, partnerTier } from './game.js?v=12100123';

export class Playground {
  constructor() {
    this.bg = A.firstImage('images/playground');
    Object.assign(this, engine.makeScene({ sky: '#c9ecff', fog: false, bgTransparent: !!this.bg }));
    this.effects = new Effects(this.scene); this.pets = []; this.ball = null; this.colliders = []; this.zone = '🎠 ' + S.map.playground;
  }
  resolve(p, r) { const L = this.bg ? 3.6 : 7; p.x = Math.max(-L, Math.min(L, p.x)); p.z = Math.max(this.bg ? -2.5 : -5, Math.min(this.bg ? 0.9 : 4, p.z)); p.y = 0; } // 배경 그림이 있으면 그림 속 모래밭 안에서만
  randomSpotNear(c, rad) { return new THREE.Vector3(Math.max(-6, Math.min(6, c.x + (Math.random() - .5) * rad)), 0, Math.max(-4, Math.min(3, c.z + (Math.random() - .5) * rad))); }

  async build() {
    playBgm('playground');
    if (this.bg) app.ui.setBackdrop(this.bg, this);
    // 바닥: 광장 잔디 타일 + 펫들이 노는 자리에 부드러운 모래밭
    const tiles = await loadTiles('plaza'), sandT = (await loadTiles('water')).t1, grass = tiles[TILE_SETS.plaza.ground];
    const tileTex = (img, rep) => { const t = new THREE.Texture(img); t.needsUpdate = true; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep * 0.75); t.anisotropy = 8; return t; };
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(48, 36), this.bg ? new THREE.ShadowMaterial({ opacity: 0.25 })
      : new THREE.MeshStandardMaterial(grass ? { map: tileTex(grass, 8), color: '#ececec', roughness: 1 } : { map: (() => { const t = A.groundTexture('#a8dd8f', '#e9f5c9'); t.repeat.set(8, 8); return t; })() }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; this.scene.add(ground);
    if (!this.bg) {
      if (sandT) { // 가장자리가 흐린 모래밭
        const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
        const pat = g.createPattern((() => { const k = document.createElement('canvas'); k.width = k.height = 128; k.getContext('2d').drawImage(sandT, 0, 0, 128, 128); return k; })(), 'repeat');
        g.filter = 'blur(18px)'; g.fillStyle = '#000'; g.beginPath(); g.ellipse(256, 256, 200, 200, 0, 0, 7); g.fill(); g.filter = 'none';
        g.globalCompositeOperation = 'source-in'; g.fillStyle = pat; g.fillRect(0, 0, 512, 512);
        const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
        const sand = new THREE.Mesh(new THREE.PlaneGeometry(13, 8), new THREE.MeshStandardMaterial({ map: tx, transparent: true, depthWrite: false, roughness: 1 }));
        sand.rotation.x = -Math.PI / 2; sand.position.set(0, 0.01, 0.6); sand.receiveShadow = true; this.scene.add(sand);
      }
      // 뒤쪽: 아빠가 만든 놀이터 3D + 나무·벤치·가로등
      const pgm = await A.fileOr('common/playground', 0, 5.2, () => null);
      if (pgm) { pgm.position.set(0.5, 0, -9.5); pgm.rotation.y = -0.35; this.scene.add(pgm); }
      const treeKeys = ['grass/p01', 'grass/p08', 'light/p01', 'grass/p02', 'sky/p05', 'snack/p01', 'grass/p01', 'grass/p08'];
      const spots = [[-13, -12], [-9, -14], [10, -13], [14, -11], [-16, -6], [17, -5], [-5, -15], [6, -16]];
      let k = 0;
      for (const [x, z] of spots) { const tr = (await A.namedProp(treeKeys[k++], 'tree', 1.05)) || A.placeholderTree('#7fd18a', k); tr.position.set(x, 0, z); tr.rotation.y = k * 1.9; this.scene.add(tr); }
      const bench = await A.fileOr('common/bench', 0, 1.15, () => null); if (bench) { bench.position.set(-8.5, 0, -3.5); bench.rotation.y = 0.6; this.scene.add(bench); }
      const lamp = await A.namedProp('light/p03', 'lamp'); if (lamp) { lamp.position.set(8.5, 0, -4); this.scene.add(lamp); }
      for (const [x, z, key] of [[-7, -2, 'grass/p07'], [7.5, -1.5, 'light/p02'], [-10.5, 0.5, 'light/p08']]) { const b = await A.namedProp(key, key.endsWith('p02') ? 'flower' : 'bush', 0.85); if (b) { b.position.set(x, 0, z); this.scene.add(b); } }
    }
    const ids = [me().partner, ...me().team].filter(Boolean);
    const n = ids.length;
    for (let i = 0; i < n; i++) {
      const pet = await new Pet(ids[i]).load();
      // 화면 가운데에 나란히 (한 마리면 정가운데), 가운데 쪽에서만 놀게
      const gap = this.bg ? 1.6 : 2.2, off = i - (n - 1) / 2;
      pet.pos.set(off * gap, 0, (this.bg ? -1.3 : 0.5) - Math.abs(off) * 0.35);
      pet.home.copy(pet.pos); pet.wanderR = this.bg ? 1.4 : 2.2; pet.yaw = 0; pet.root.rotation.y = 0;
      this.scene.add(pet.root); this.pets.push(pet);
      if (i === 0) { const crown = A.textSprite('💗', { bg: null, emoji: true, font: '64px sans-serif' }); crown.scale.set(0.35, 0.35, 1); crown.position.y = pet.height + 0.35; pet.root.add(crown); }
    }
    this.camera.fov = 45; if (this.bg) { this.camera.position.set(0, 3.6, 7.5); this.camera.lookAt(0, 1.4, -0.5); } else { this.camera.position.set(0, 6.5, 11); this.camera.lookAt(0, 0.8, 0); } this.camera.updateProjectionMatrix();
    this.ready = true;
    app.ui.openPlayPanel(this);
  }

  pickPet(x, y) {
    const hit = engine.pick(x, y, this.camera, this.pets.map(p => p.root));
    if (!hit) return null;
    let o = hit.object; while (o && !o.userData.actor) o = o.parent;
    const pet = o?.userData.actor; if (!pet) return null;
    const local = hit.point.y / Math.max(0.1, pet.height);
    pet.hitSpot = local > 0.7 ? 'head' : local > 0.45 ? 'chin' : 'tummy';
    return pet;
  }

  async tap(x, y) {
    const pet = this.pickPet(x, y);
    if (!pet) return false;
    this.selected = pet;
    app.ui.playSelect(pet);
    return true;
  }

  petIt(pet) {
    const r = rec(pet.pid); const love = pet.hitSpot === r.spot;
    pet.motion.setMode('happy'); sfx.heart(); this.effects.hearts(pet.pos.clone().setY(pet.height + 0.2), love ? 6 : 2);
    if (love && !r.spotKnown) { r.spotKnown = 1; save(); app.ui.toast(t(S.play.loveSpot, { pet: petInfo(pet.pid).en, spot: r.spot })); }
    this.learn(pet, friendship(pet.pid, love ? 3 : 1));
  }
  feedFish(pet, x) { // 낚시로 잡은 물고기를 간식으로
    const f = pf(); if (!f.fish[x.id]) return;
    f.fish[x.id]--; (f.seen ||= {})[x.id] = 1; save();
    pet.motion.setMode('eat'); sfx.munch();
    const src = funImg(x.id); let food;
    if (src) { const tx = new THREE.TextureLoader().load(src.startsWith('blob:') ? src : encodeURI(src)); tx.colorSpace = THREE.SRGBColorSpace; food = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false })); food.scale.set(0.6, 0.6, 1); }
    else { food = A.textSprite('🐟', { bg: null, emoji: true, font: '64px sans-serif' }); food.scale.set(0.45, 0.45, 1); }
    food.position.set(0, pet.height * 0.55, pet.radius + 0.35); pet.root.add(food);
    let bites = 0; const iv = setInterval(() => { bites++; food.scale.multiplyScalar(0.72); if (bites >= 3) { clearInterval(iv); pet.root.remove(food); this.effects.hearts(pet.pos.clone().setY(pet.height + 0.2), 8); } }, 600);
    this.learn(pet, friendship(pet.pid, fishLove(x)));
  }
  feed(pet, snack) {
    const p = me();
    if (!p.snacks[snack]) { app.ui.toast(S.play.noSnack); sfx.error(); return; }
    p.snacks[snack]--; save();
    const fav = favSnack(pet.pid) === snack;
    pet.motion.setMode('eat'); sfx.munch();
    const fsrc = (window.ASSET_MANIFEST?.files?.['images/snacks'] || []).find(n => n.split('/').pop().startsWith(snack + '.'));
    let food;
    if (fsrc) { const tx = new THREE.TextureLoader().load(encodeURI(fsrc)); tx.colorSpace = THREE.SRGBColorSpace; food = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false })); food.scale.set(0.55, 0.55, 1); } // 아빠가 그린 간식 그림
    else { food = A.textSprite(SNACKS[snack].emoji, { bg: null, emoji: true, font: '64px sans-serif' }); food.scale.set(0.45, 0.45, 1); }
    food.position.set(0, pet.height * 0.55, pet.radius + 0.35); pet.root.add(food);
    let bites = 0; const iv = setInterval(() => { bites++; food.scale.multiplyScalar(0.72); this.effects.spawn('·', pet.pos.clone().setY(0.4), { n: 3, size: 0.2, rise: -0.3 }); if (bites >= 3) { clearInterval(iv); pet.root.remove(food); this.effects.hearts(pet.pos.clone().setY(pet.height + 0.2), fav ? 7 : 3); } }, 600);
    this.learn(pet, friendship(pet.pid, snack === 'rainbow' ? 12 : fav ? 6 : 3)); // 무지개 간식은 하트 듬뿍
  }
  throwBall() {
    if (this.ball) return;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshStandardMaterial({ color: '#ff5a5a', roughness: 0.5 }));
    b.position.set(0, 1.5, 5); b.castShadow = true; this.scene.add(b);
    this.ball = { m: b, v: new THREE.Vector3((Math.random() - 0.5) * 6, 5, -6 - Math.random() * 2), t: 0, chaser: this.pets[Math.floor(Math.random() * this.pets.length)] };
    sfx.whoosh();
  }
  trick(pet) {
    const lvl = Math.max(0, ...[12, 30, 55, 80].map((v, i) => (rec(pet.pid).fr >= v ? i + 1 : 0)));
    if (!lvl) { pet.motion.setMode('happy'); pet.say('?', 1.5); return; }
    const name = S.play.tricks[Math.floor(Math.random() * lvl)];
    pet.motion.doTrick(name); pet.say(name + '!', 1.6); sfx.sparkle();
    this.learn(pet, friendship(pet.pid, 1));
  }
  learn(pet, lvl) { if (lvl) { setTimeout(() => { app.ui.toast(t(S.play.learned, { pet: petInfo(pet.pid).en, trick: S.play.tricks[lvl - 1] }), 3000); this.effects.sparkle(pet.pos.clone().setY(pet.height)); }, 900); } app.ui.refreshPlay?.(); }

  photo() {
    app.ui.hideForPhoto(true);
    this.pets.forEach(p => { p.face(this.camera.position, 1); p.motion.setMode('happy'); if (tierOf(rec(p.pid).fr) >= 4) this.effects.spawn('💗', p.pos.clone().setY(p.height + 0.3), { n: 5, size: 0.45, spread: 0.9, rise: 0.4, life: 1.6 }); }); // 하트 8개: 하트 포즈
    setTimeout(() => {
      this.update(0.016, engine.time); engine.renderer.render(this.scene, this.camera);
      const img = engine.snapshot(this.bg ? 'image/png' : 'image/jpeg');
      const c = document.createElement('canvas'), ctx = c.getContext('2d'), im = new Image();
      im.onload = () => {
        const w = 640, h = Math.round(im.height * w / im.width); c.width = w; c.height = h;
        if (this.bg) { const bgi = new Image(); const put = () => { const k = Math.max(w / bgi.width, h / bgi.height), bw = bgi.width * k, bh = bgi.height * k; ctx.drawImage(bgi, (w - bw) / 2, (h - bh) / 2, bw, bh); ctx.drawImage(im, 0, 0, w, h); done(); }; bgi.onload = put; bgi.onerror = () => { ctx.drawImage(im, 0, 0, w, h); done(); }; bgi.src = encodeURI(this.bg); } // 화면처럼 꽉 채워(cover) 배경을 깔고 그 위에 3D else { ctx.drawImage(im, 0, 0, w, h); done(); }
      };
      const done = () => {
        const p = me(); const stamp = this.checkRequest();
        p.album.push({ img: c.toDataURL('image/jpeg', 0.72), t: Date.now(), stamp });
        if (p.album.length > RULES.photoAlbumMax) p.album.shift();
        save(); sfx.coin(); app.ui.hideForPhoto(false); app.ui.flash(); app.ui.toast(stamp ? S.album.stamp + ' ✅' : S.album.saved);
      };
      im.src = img;
    }, 350);
  }
  checkRequest() {
    const p = me(), req = p.photoReq; if (!req) return false;
    const n = this.pets.filter(x => petInfo(x.pid).el === req.el).length;
    if (n >= req.n) { p.photoReq = null; p.dust += 30 + (partnerTier() >= 4 ? 20 : 0); return true; } // 하트 8개 파트너: +20
    return false;
  }
  bedtime() {
    this.pets.forEach((p, i) => setTimeout(() => p.sleep(true), i * 250));
    sfx.hatch('common');
    setTimeout(() => app.ui.goodnight(), 2600);
  }

  update(dt, time) {
    if (!this.ready) return;
    if (this.ball) {
      const b = this.ball; b.t += dt; b.v.y -= 12 * dt; b.m.position.addScaledVector(b.v, dt);
      if (b.m.position.y < 0.22) { b.m.position.y = 0.22; b.v.y *= -0.5; b.v.x *= 0.8; b.v.z *= 0.8; }
      this.resolve(b.m.position, 0); b.m.position.y = Math.max(0.22, b.m.position.y);
      const c = b.chaser;
      if (c) { if (c.moveTo(b.m.position, 5, dt, this, 0.4) && b.t > 1) { c.motion.setMode('happy'); this.effects.hearts(c.pos.clone().setY(c.height)); friendship(c.pid, 2); this.scene.remove(b.m); this.ball = null; c.target = c.home.clone(); c.state = 'walk'; c.stateT = 0; } }
    }
    for (const p of this.pets) { if (this.ball?.chaser === p) { p.tick(dt); continue; } if (p.motion.mode === 'sleep') { p.moved = 0; p.tick(dt); continue; } p.wanderUpdate(dt, this, [], this.effects); p.tick(dt); }
    chatterUpdate(this, dt, this.pets);
    this.effects.update(dt);
  }
  dispose() { app.ui.clearBackdrop(this); app.ui.closePlayPanel(this); disposeScene(this.scene); }
}
