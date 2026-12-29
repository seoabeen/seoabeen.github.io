// 알 부화: 둥지 위에 알을 올리고 톡톡 5번. 등급별 연출이 다름
import * as THREE from 'three';
import { engine, disposeScene } from './engine.js?v=12291415';
import { VILLAGE_BY_ID } from './config.js?v=12291415';
import { S } from './strings.js?v=12291415';
import * as A from './assets.js?v=12291415';
import { Pet } from './actors.js?v=12291415';
import { Effects } from './effects.js?v=12291415';
import { sfx, playBgm } from './audio.js?v=12291415';
import { app } from './app.js?v=12291415';
import { me, rollEgg, applyHatch, save, state } from './game.js?v=12291415';
import { TILE_SETS, loadTiles } from './data/tiles.js?v=12291415';

export class Hatchery {
  constructor() {
    this.bg = A.firstImage('images/hatch');
    Object.assign(this, engine.makeScene({ sky: '#ffe9c9', fog: false, bgTransparent: !!this.bg }));
    this.effects = new Effects(this.scene); this.egg = null; this.taps = 0; this.busy = false; this.zone = '🥚 ' + S.zone.nest;
  }
  async build() {
    playBgm('hatch');
    if (this.bg) { app.ui.setBackdrop(this.bg, this); await new Promise(res => { const im = new Image(); im.onload = () => { this.bgSize = [im.naturalWidth, im.naturalHeight]; res(); }; im.onerror = res; im.src = encodeURI(this.bg); }); }
    // 바닥: 광장 잔디 타일(있으면) 위에 아빠가 만든 황금 둥지 3D
    const timgs = await loadTiles('plaza'), grass = timgs[TILE_SETS.plaza.ground];
    let floorMat;
    if (this.bg) floorMat = new THREE.ShadowMaterial({ opacity: 0.25 });
    else if (grass) { const tx = new THREE.Texture(grass); tx.needsUpdate = true; tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(4, 4); floorMat = new THREE.MeshStandardMaterial({ map: tx, color: '#eaeaea', roughness: 1 }); }
    else floorMat = new THREE.MeshStandardMaterial({ color: '#f6dcb0' });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 48), floorMat);
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; this.scene.add(floor);
    const nest = this.bg ? new THREE.Group() : await A.fileOr('common/golden_nest', 0, 0.75, () => { const n = A.placeholderNest(); n.scale.setScalar(0.9); return n; });
    if (nest.userData.fromFile) { nest.scale.multiplyScalar(1); const b = new THREE.Box3().setFromObject(nest); const w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z); if (w > 3) nest.scale.multiplyScalar(3 / w); this.eggY = 0.3; }
    this.scene.add(nest); this.nest = nest;
    this.camera.fov = 40; this.camera.position.set(0, 2.4, 6.2); this.camera.lookAt(0, this.bg ? 1.55 : 0.9, 0); this.camera.updateProjectionMatrix(); // 배경 그림의 둥지(화면 아래쪽)에 알이 앉도록
    this.ready = true;
    app.ui.openHatchPanel(this);
    if (me().eggs.length) { await this.setEgg(0); app.ui.renderEggs(); }
  }

  async setEgg(index) {
    if (this.busy) return;
    this.clear();
    const egg = me().eggs[index]; if (!egg) return;
    this.index = index; this.eggData = egg; this.taps = 0;
    this.result = rollEgg(egg);
    const m = await A.eggModel(egg, 1.3);
    m.position.y = this.bg ? 0.05 : (this.eggY ?? 0.25); this.scene.add(m); this.egg = m; this.fitToNest(); this.shake = 0;
    app.ui.hatchStatus(5);
  }
  // 배경 그림 속 둥지 가운데(그림 높이의 72% 지점)를 화면 크기에 맞춰 계산해서, 그 바닥 위치에 알·펫을 놓음
  nestSpot() {
    if (!this.bg || !this.bgSize) return null;
    const W = innerWidth, H = innerHeight, [iw, ih] = this.bgSize, k = Math.max(W / iw, H / ih);
    this.camera.aspect = W / H; this.camera.updateProjectionMatrix(); this.camera.updateMatrixWorld();
    const sy = (H - ih * k) / 2 + 0.72 * ih * k; // 그림 속 둥지 가운데의 화면 높이
    const ndc = new THREE.Vector3(0, -(sy / H) * 2 + 1, 0.5).unproject(this.camera);
    const dir = ndc.sub(this.camera.position).normalize();
    const t = -this.camera.position.y / dir.y; if (!(t > 0)) return null;
    return this.camera.position.clone().add(dir.multiplyScalar(t));
  }
  fitToNest() {
    const p = this.nestSpot(); if (!p) return;
    if (this.egg) { this.egg.position.x = 0; this.egg.position.z = p.z; }
    if (this.pet && !this.popOut) { this.pet.pos.x = 0; this.pet.pos.z = p.z; }
    this.nestZ = p.z;
  }
  clear() { if (this.egg) this.scene.remove(this.egg); if (this.pet) this.scene.remove(this.pet.root); this.egg = null; this.pet = null; }

  async tapEgg() {
    if (!this.egg || this.busy) return;
    this.taps++; this.shake = 0.5;
    const g = this.result.pet.grade;
    sfx.tap(this.taps);
    if (this.taps >= 3) { // 3번째 탭부터 등급별 예고
      const pos = new THREE.Vector3(0, 1.2, 0.3);
      if (g === 'rare') this.effects.spawn('✨', pos, { n: 2, size: 0.3, spread: 0.6 });
      if (g === 'legend') { this.shake = 1.2; this.effects.spawn('🌟', pos, { n: 2, size: 0.35, spread: 0.8 }); }
      if (g === 'mythic') this.effects.spawn('💨', pos, { n: 3, size: 0.6, spread: 0.8 });
      if (g === 'celestial') this.effects.spawn('💙', pos, { n: 3, size: 0.35, spread: 0.8 });
      sfx.crack();
    }
    app.ui.hatchStatus(5 - this.taps);
    if (this.taps < 5) return;
    this.busy = true;
    const burst = { common: '🤍', rare: '✨', legend: '🌟', mythic: '💨', celestial: '💙' }[g];
    this.effects.burst(burst, new THREE.Vector3(0, 1, 0), g === 'common' ? 8 : 18, 0.5);
    if (g === 'mythic') this.effects.burst('💥', new THREE.Vector3(0, 0.8, 0), 6, 0.9);
    sfx.hatch(g);
    this.scene.remove(this.egg); this.egg = null;
    // 알 사용
    const p = me(); p.eggs.splice(this.index, 1);
    const res = applyHatch(this.eggData, this.result);
    app.ui.renderEggs(); // 깬 알은 아래 목록에서 바로 빼기
    const pet = await new Pet(this.result.pet.id, { shiny: !!this.result.shiny }).load();
    pet.pos.set(0, 0, this.nestZ ?? 0.3); pet.yaw = 0; pet.root.rotation.y = 0; this.scene.add(pet.root); this.pet = pet;
    this.popOut = { t: 0, from: this.nestZ ?? 0.3, to: this.bg ? (this.nestZ ?? 0.3) : 1.9 }; // 알에서 나와 둥지 앞으로 깡충
    pet.motion.setMode('happy');
    if (this.result.shiny) { this.effects.burst('✨', new THREE.Vector3(0, 1.2, 0), 20, 0.4); }
    if (!res.isNew && res.dust) { setTimeout(() => { this.effects.hearts(new THREE.Vector3(0, pet.height + 0.3, 1.9), 5); this.effects.burst('⭐', new THREE.Vector3(0, pet.height, 1.9), 10, 0.35); sfx.coin(); }, 700); }
    app.ui.hatchResult(this.result, res);
    this.busy = false;
  }

  update(dt) {
    if (!this.ready) return;
    if (this.bg && (this._W !== innerWidth || this._H !== innerHeight)) { this._W = innerWidth; this._H = innerHeight; this.fitToNest(); }
    if (this.egg) {
      this.shake = Math.max(0, this.shake - dt * 2);
      this.egg.rotation.z = Math.sin(engine.time * 40) * 0.12 * this.shake;
      this.egg.position.y = (this.bg ? 0.05 : (this.eggY ?? 0.25)) + Math.abs(Math.sin(engine.time * 2)) * 0.04;
    }
    if (this.pet && this.popOut && this.popOut.t < 1) { // 둥지 밖으로 깡충 뛰어나옴
      const o = this.popOut; o.t = Math.min(1, o.t + dt * 1.6);
      this.pet.pos.z = o.from + (o.to - o.from) * o.t; this.pet.root.position.z = this.pet.pos.z;
      this.pet.root.position.y = Math.sin(o.t * Math.PI) * 1.1;
    }
    if (this.pet) { this.pet.moved = 0; this.pet.root.rotation.y = Math.sin(engine.time * 0.8) * 0.5; this.pet.tick(dt); }
    this.effects.update(dt);
  }
  tap(x, y) {
    if (this.egg) { this.tapEgg(); return true; } // 화면 어디를 눌러도 알을 두드림 (휴대폰에서 알이 글씨에 가려도 OK)
    return false;
  }
  dispose() { app.ui.clearBackdrop(this); app.ui.closeHatchPanel(this); disposeScene(this.scene); }
}
