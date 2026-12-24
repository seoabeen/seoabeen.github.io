// 걸어 다니는 3D 장소(광장·마을)의 공통 기능: 충돌, 아이 이동·점프, 카메라(회전·줌), 가림 처리
import * as THREE from 'three';
import { chatterUpdate } from './chatter.js?v=12250825';
import { applyRide, RIDE_SPEED } from './rides.js?v=12250825';
import { engine, disposeScene } from './engine.js?v=12250825';
import { WORLD, VILLAGE_BY_ID } from './config.js?v=12250825';
import * as A from './assets.js?v=12250825';
import { Kid, Pet, morphBlocks } from './actors.js?v=12250825';
import { Effects } from './effects.js?v=12250825';
import { input } from './input.js?v=12250825';
import { sfx } from './audio.js?v=12250825';
import { app } from './app.js?v=12250825';
import { P } from './save.js?v=12250825';
import { state, petInfo } from './game.js?v=12250825';
import { net } from './net.js?v=12250825';
import { setupTrain, trainUpdate } from './fun.js?v=12250825';
import { PROFILES } from './config.js?v=12250825';
import { S, t } from './strings.js?v=12250825';

const UP = new THREE.Vector3(0, 1, 0);

// 시점: 기본 / 멀리 보기(낮게, 앞을 봄) / 위에서 보기 — 기기마다 따로 기억
export const CAM_PRESETS = [{ pitch: 0 }, { pitch: -0.3 }, { pitch: 0.42 }];
export function camMode() { try { return Math.max(0, Math.min(2, +localStorage.getItem('seoabeen.cam') || 0)); } catch { return 0; } }
export function setCamMode(i) { try { localStorage.setItem('seoabeen.cam', String(i)); } catch { /* */ } }
const camPreset = () => CAM_PRESETS[camMode()];

// 몇 개 안 되는 튀어나온 점 때문에 건물이 떠 보이지 않게: 아래쪽 대부분이 닿는 높이에 맞춰 내림
export function groundFix(obj) {
  obj.updateMatrixWorld(true); const ys = [], v = new THREE.Vector3();
  obj.traverse(o => { if (!o.isMesh || !o.geometry?.attributes?.position) return; const pa = o.geometry.attributes.position, st = Math.max(1, Math.floor(pa.count / 4000)); for (let i = 0; i < pa.count; i += st) ys.push(v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld).y); });
  if (ys.length < 50) return; ys.sort((a, b) => a - b);
  const lo = ys[Math.floor(ys.length * 0.01)] - ys[0], hgt = ys[ys.length - 1] - ys[0];
  if (lo > 0.08 && lo < hgt * 0.3) obj.position.y -= lo - 0.03;
}
export class World {
  constructor({ sky = '#bfe6ff', half = WORLD.half, round = false } = {}) {
    Object.assign(this, engine.makeScene({ sky }));
    this.effects = new Effects(this.scene);
    this.colliders = []; this.interact = []; this.kids = []; this.pets = []; this.npcs = []; this.occluders = [];
    this.half = half; this.round = round; this.time = 0; this.ready = false;
    this.rect = { x0: -half, x1: half, z0: -half, z1: half }; // 걸을 수 있는 네모 (마을은 배치도로 바꿈)
    this.center = new THREE.Vector3(); this.blocks = null;      // blocks: 물·용암 등 못 가는 곳 격자
    this.camYaw = 0; this.camZoom = 1; this.camPitch = camPreset().pitch;
    this.ghosts = new Map(); // 다른 기기에서 온 아이들
    this.camPos = new THREE.Vector3(); this.camLook = new THREE.Vector3();
  }

  // ---------- 충돌 ----------
  addCollider(x, z, r, tag) { const c = { x, z, r, tag }; this.colliders.push(c); return c; }
  isBlocked(x, z, r = 0.3) {
    const b = this.blocks; if (!b) return false;
    return b.at(x, z) || b.at(x + r, z) || b.at(x - r, z) || b.at(x, z + r) || b.at(x, z - r);
  }
  /** prev: 움직이기 전 위치 (물가에서는 미끄러지듯 따라 걷게) */
  resolve(p, r, prev = null) {
    for (const c of this.colliders) {
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), min = c.r + r;
      if (d < min && d > 1e-5) { p.x = c.x + (dx / d) * min; p.z = c.z + (dz / d) * min; }
      else if (d <= 1e-5) p.x += min;
    }
    const h = this.half - 1, R = this.rect;
    if (this.round) { const d = Math.hypot(p.x, p.z); if (d > h) { p.x *= h / d; p.z *= h / d; } }
    else { p.x = Math.max(R.x0 + 1, Math.min(R.x1 - 1, p.x)); p.z = Math.max(R.z0 + 1, Math.min(R.z1 - 1, p.z)); }
    if (prev && this.isBlocked(p.x, p.z, r * 0.8)) {
      if (!this.isBlocked(p.x, prev.z, r * 0.8)) p.z = prev.z;
      else if (!this.isBlocked(prev.x, p.z, r * 0.8)) p.x = prev.x;
      else { p.x = prev.x; p.z = prev.z; }
    }
    p.y = 0;
  }
  inside(x, z, m = 3) { const R = this.rect; return this.round ? Math.hypot(x, z) < this.half - m : x > R.x0 + m && x < R.x1 - m && z > R.z0 + m && z < R.z1 - m; }
  free(x, z, r) { return this.inside(x, z) && !this.isBlocked(x, z, r + 0.3) && this.colliders.every(c => Math.hypot(x - c.x, z - c.z) > c.r + r); }
  randomSpotNear(center, radius) {
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.random() * radius;
      const x = center.x + Math.cos(a) * d, z = center.z + Math.sin(a) * d;
      if (this.free(x, z, 0.6)) return new THREE.Vector3(x, 0, z);
    }
    return center.clone();
  }
  randomFreeSpot(rnd = Math.random, minR = 10) {
    const R = this.rect, c = this.center;
    for (let i = 0; i < 120; i++) {
      const x = R.x0 + 5 + rnd() * (R.x1 - R.x0 - 10), z = R.z0 + 5 + rnd() * (R.z1 - R.z0 - 10);
      if (Math.hypot(x - c.x, z - c.z) > minR && this.free(x, z, 1.2)) return new THREE.Vector3(x, 0, z);
    }
    return c.clone().add(new THREE.Vector3(minR, 0, 2));
  }
  async place(obj, x, z, { rotY = 0, collide = 0.9, tag, occlude = true } = {}) {
    obj.position.set(x, 0, z); obj.rotation.y = rotY; this.scene.add(obj);
    if (tag === 'house') groundFix(obj);
    if (collide) this.addCollider(x, z, (obj.userData.radius || 1) * collide, tag);
    if (occlude && (obj.userData.height || 0) > 1.2) this.occluders.push(obj);
    return obj;
  }
  label(text, pos, height, size = 0.7) {
    const s = A.textSprite(text, { size, bg: 'rgba(30,45,58,0.88)', color: '#ffffff' });
    s.position.set(pos.x, height, pos.z); this.scene.add(s); return s;
  }
  addInteract(o) { if (o.radar === undefined) o.radar = /^(🥚|🐾|🗺️|⛏️|💎)/.test(o.label || ''); this.interact.push(o); return o; }
  removeInteract(o) { this.interact = this.interact.filter(x => x !== o); }

  // ---------- 아이들 ----------
  async spawnKids(start, yaw = Math.PI) {
    const ids = state.together ? [state.profile, state.p2] : [state.profile];
    for (let i = 0; i < ids.length; i++) {
      const kid = await new Kid(ids[i], i).load();
      const side = new THREE.Vector3((i - (ids.length - 1) / 2) * 2, 0, 0).applyAxisAngle(UP, yaw);
      kid.pos.copy(start).add(side); kid.yaw = yaw; kid.root.rotation.y = yaw;
      kid.jumpY = 0; kid.vy = 0;
      this.scene.add(kid.root); this.kids.push(kid); applyRide(kid);
      const pid = P(ids[i]).partner;
      if (pid) {
        const pet = await new Pet(pid, { owner: ids[i] }).load();
        pet.pos.copy(kid.pos).add(new THREE.Vector3(0, 0, 1.6).applyAxisAngle(UP, yaw + Math.PI)); pet.yaw = yaw;
        this.scene.add(pet.root); kid.partner = pet;
        if (app.ui.longAway) pet.motion.setMode('happy');
      }
    }
    this.camYaw = yaw - Math.PI; // 아이 등 뒤에서 시작
    const mk = this.kids.find(k => k.morph); if (mk) this.camZoom = Math.max(0.45, Math.min(1, mk.height * 0.55)); // 작은 펫으로 변신했으면 가까이
    await setupTrain(this);
  }
  setupTrain() { return setupTrain(this); }

  updateKids(dt, time) {
    const stop = app.ui.modalOpen ? 0 : 1;
    const cs = Math.cos(this.camYaw), sn = Math.sin(this.camYaw);
    for (const kid of this.kids) {
      const ax = input.axis(kid.index);
      // 화면 기준 방향 → 카메라가 돌아간 만큼 돌려서 실제 방향
      const wx = (ax.x * cs + ax.z * sn) * stop, wz = (-ax.x * sn + ax.z * cs) * stop;
      let speed = (ax.run ? WORLD.runSpeed : WORLD.walkSpeed) * ax.mag;
      if ((kid.partner?.tier || 0) >= 2) speed *= 1.12; // 하트 4개: 단짝과 함께면 조금 더 빨라짐
      if (kid.rideObj) speed *= RIDE_SPEED; // 탈것을 타면 빨라짐
      if (kid.boostT > 0) { speed *= 1.8; kid.boostT -= dt; } // 가속 발판
      kid.lastMove = new THREE.Vector3(wx, 0, wz);
      if (state.together && this.kids.length === 2) {
        const other = this.kids[1 - kid.index];
        const next = kid.pos.clone().add(new THREE.Vector3(wx, 0, wz).multiplyScalar(speed * dt));
        if (next.distanceTo(other.pos) > 16 && next.distanceTo(other.pos) > kid.pos.distanceTo(other.pos)) speed = 0;
      }
      if (speed * stop > 0.01) kid.moveDir(wx, wz, speed, dt, this); else kid.moved = 0;
      // 점프
      if (kid.vy || kid.jumpY > 0) { kid.jumpY += kid.vy * dt; kid.vy -= 18 * dt; if (kid.jumpY <= 0) { kid.jumpY = 0; kid.vy = 0; } }
      kid.root.position.y = kid.jumpY;
      kid.follower.record(time, kid.pos);
      kid.stepMoved = kid.moved || 0; kid.walked = (kid.walked || 0) + kid.stepMoved;
      kid.tick(dt);
      if (kid.partner) { kid.partner.followUpdate(dt, kid, this, time); this.bondUpdate(kid, dt); kid.partner.tick(dt); }
      if (input.takeAction(kid.index) && !app.ui.modalOpen) { const it = this.nearestFor(kid); if (it && !morphBlocks(kid, it)) { sfx.button(); it.use(kid); } }
      for (const it of this.interact) if (it.auto && !app.ui.modalOpen && (this.autoCooldown || 0) <= 0 && kid.pos.distanceTo(it.pos) < it.auto) { this.autoCooldown = 2; it.use(kid); }
    }
    this.autoCooldown = Math.max(0, (this.autoCooldown || 0) - dt);
  }

  // ---------- 카메라: 아이 뒤에서 따라가기, 오른쪽 끌기로 회전, 휠로 확대 ----------
  updateCamera(dt) {
    const cam = input.takeCam();
    if (!app.ui.modalOpen) { this.camYaw -= cam.d * 0.006; this.camPitch = Math.max(-0.36, Math.min(0.6, this.camPitch + cam.dy * 0.004)); this.camZoom = Math.max(0.16, Math.min(2.2, this.camZoom * Math.exp(cam.z * 0.0011))); }
    const c = this.kids.reduce((a, k) => a.add(k.pos), new THREE.Vector3()).multiplyScalar(1 / Math.max(1, this.kids.length));
    const spread = this.kids.length === 2 ? this.kids[0].pos.distanceTo(this.kids[1].pos) : 0;
    const zoom = this.camZoom * (1 + Math.min(0.9, spread / 14));
    // 위아래 시점: 각도를 낮추면 카메라가 내려와서 먼 곳(하늘 쪽)을 보고, 올리면 위에서 내려다봄
    const R = Math.hypot(WORLD.camHeight, WORLD.camDist) * zoom * (1 + Math.min(0, this.camPitch) * 0.8), a0 = Math.atan2(WORLD.camHeight, WORLD.camDist);
    const close = Math.max(0, (0.5 - this.camZoom) / 0.34); // 아주 가까이 오면 눈높이 쪽으로 살짝 내려옴
    const ang = Math.max(0.22 - close * 0.1, Math.min(1.3, a0 + this.camPitch - close * 0.25));
    const off = new THREE.Vector3(0, Math.sin(ang) * R, Math.cos(ang) * R).applyAxisAngle(UP, this.camYaw);
    const lookY = 0.8 - close * 0.15 + Math.max(0, a0 - ang - close * 0.35) * 7;
    const lift = this.camLift || 0; // 하늘을 날 때 카메라도 같이 올라감
    const wantPos = c.clone().add(off); wantPos.y += lift;
    if (!this.camInit) { this.camPos.copy(wantPos); this.camLook.copy(c).setY(lookY); this.camInit = true; }
    this.camPos.lerp(wantPos, Math.min(1, dt * 5)); this.camLook.lerp(c.clone().setY(lookY + lift), Math.min(1, dt * 6));
    this.camera.position.copy(this.camPos); this.camera.lookAt(this.camLook);
    this.sun.position.copy(c).add(new THREE.Vector3(12, 20, 8)); this.sun.target.position.copy(c);
  }

  // 카메라와 아이 사이를 가리는 집·나무·관문은 반투명하게
  updateOcclusion() {
    const cam = this.camera.position;
    for (const o of this.occluders) {
      const r = (o.userData.radius || 1) + 0.6;
      const hide = this.kids.some(k => {
        const ax = cam.x - k.pos.x, az = cam.z - k.pos.z, L2 = ax * ax + az * az || 1;
        const t = ((o.position.x - k.pos.x) * ax + (o.position.z - k.pos.z) * az) / L2;
        if (t < 0.02 || t > 1.1) return false;
        const px = k.pos.x + ax * t, pz = k.pos.z + az * t;
        return Math.hypot(o.position.x - px, o.position.z - pz) < r;
      });
      if (hide === !!o.userData.faded) continue;
      o.userData.faded = hide;
      o.traverse(m => {
        if (!m.isMesh) return;
        if (!m.userData.ownMat) { m.material = Array.isArray(m.material) ? m.material.map(x => x.clone()) : m.material.clone(); m.userData.ownMat = true; }
        for (const mt of [].concat(m.material)) { mt.transparent = hide; mt.opacity = hide ? 0.28 : 1; mt.depthWrite = !hide; mt.needsUpdate = true; }
        m.castShadow = !hide;
      });
    }
  }

  nearestFor(kid) {
    let best = null, bd = 1e9;
    for (const it of this.interact) {
      if (it.hidden) continue;
      const pos = it.follow ? it.follow.pos : it.pos;
      const d = pos.distanceTo(kid.pos);
      if (d < it.r && d < bd) { best = it; bd = d; }
    }
    return best;
  }

  // ---------- 친밀도 혜택 (파트너 펫) ----------
  bondUpdate(kid, dt) {
    const pet = kid.partner, tier = pet.tier || 0;
    if (tier >= 3) { // 하트 6개: 레이더 + 발자국
      let best = null, bd = 7;
      for (const it of this.interact) { if (!it.radar) continue; const p = it.follow ? it.follow.pos : it.pos; const d = p.distanceTo(pet.pos); if (d < bd) { bd = d; best = p; } }
      pet.setRadar(best, dt);
      if (pet.moved > 0) { pet.footDist = (pet.footDist || 0) + pet.moved; if (pet.footDist > 0.5) { pet.footDist = 0; this.footstep(pet); } }
    }
    if (tier >= 4 && this.walkGift) { // 하트 8개: 산책 중 선물 물어오기
      kid.giftWalk = (kid.giftWalk || 0) + (kid.stepMoved || 0);
      if (kid.giftWalk > 90) { kid.giftWalk = 0; this.walkGift(kid); }
    }
  }
  footstep(pet) {
    this.feet ??= [];
    if (!this._footGeo) { this._footGeo = new THREE.CircleGeometry(0.11, 10); this._footGeo.rotateX(-Math.PI / 2); }
    const col = VILLAGE_BY_ID[petInfo(pet.pid)?.el]?.color || '#ffffff';
    pet.footSide = -(pet.footSide || 1);
    const m = new THREE.Mesh(this._footGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.75, depthWrite: false }));
    const side = new THREE.Vector3(Math.cos(pet.yaw), 0, -Math.sin(pet.yaw)).multiplyScalar(0.15 * pet.footSide);
    m.position.copy(pet.pos).add(side).setY(0.03); m.userData.life = 1.8;
    this.scene.add(m); this.feet.push(m);
    if (this.feet.length > 40) { const o = this.feet.shift(); this.scene.remove(o); o.material.dispose(); }
  }
  updateFeet(dt) {
    if (!this.feet?.length) return;
    this.feet = this.feet.filter(m => { m.userData.life -= dt; m.material.opacity = Math.max(0, m.userData.life / 1.8) * 0.75; if (m.userData.life > 0) return true; this.scene.remove(m); m.material.dispose(); return false; });
  }

  makeButterfly() { const b = A.textSprite('🦋', { bg: null, emoji: true, font: '64px sans-serif' }); b.scale.set(0.45, 0.45, 1); this.scene.add(b); return b; }

  tick() {}

  update(dt, time) {
    if (!this.ready) return;
    this.time = time;
    this.updateKids(dt, time);
    this.netUpdate(dt, time);
    trainUpdate(this, dt, time); this.funUpd?.(dt, time);
    for (const p of this.pets) { p.wanderUpdate(dt, this, this.kids, this.effects); p.tick(dt); }
    for (const n of this.npcs) {
      n.update(dt, this, this.kids); n.tick(dt);
      if (n.partner) { if (n.partner.pos.distanceTo(n.pos) > 2.2) n.partner.moveTo(n.pos, WORLD.walkSpeed * 0.6, dt, this, 1.6); else n.partner.moved = 0; n.partner.tick(dt); }
    }
    this.tick(dt, time);
    chatterUpdate(this, dt, [...this.pets, ...this.kids.flatMap(k => [k.partner, ...(k.train || [])])]);
    this.effects.update(dt);
    this.updateFeet(dt);
    this.updateCamera(dt);
    this.updateOcclusion();
    app.ui.updatePrompts(this);
  }

  tap(x, y) {
    const objs = [...this.pets, ...this.kids.map(k => k.partner).filter(Boolean)].map(p => p.root);
    const hit = engine.pick(x, y, this.camera, objs);
    if (!hit) return false;
    let o = hit.object; while (o && !o.userData.actor) o = o.parent;
    const pet = o?.userData.actor;
    if (pet?.pid) { pet.motion.setMode('happy'); this.effects.hearts(pet.pos.clone().setY(pet.height + 0.2), 2); sfx.heart(); app.ui.openCard(pet.pid, state.profile); return true; }
    return false;
  }

  dispose() {
    net.publish({ sc: 'away', k: this.kids.map(k => ({ p: k.profileId })), eg: null, be: null }, true);
    disposeScene(this.scene); app.ui.clearPrompts();
  }

  // ---------- 실시간 같이 놀기: 다른 기기의 아이를 이 마을에 보여 주기 ----------
  netKey() { return this.vid ? 'v:' + this.vid : (this.constructor.name === 'Plaza' ? 'plaza' : 'x:' + this.constructor.name); }
  netExtra() { return { eg: null, be: null }; }
  ghostKids() { return [...this.ghosts.values()].map(g => g.kid).filter(Boolean); }
  friendHere() { return this.ghostKids().length > 0; }
  netUpdate(dt, time) {
    if (!net.room) return;
    const key = this.netKey(), r2 = v => Math.round(v * 100) / 100;
    if (net.here !== key) { net.here = key; net.renderPill(); }
    net.publish({ sc: key, ...this.netExtra(), k: this.kids.map(k => ({ p: k.profileId, x: r2(k.pos.x), z: r2(k.pos.z), y: r2(k.yaw), mx: r2(k.lastMove?.x || 0), mz: r2(k.lastMove?.z || 0), j: r2(k.jumpY || 0), pet: k.partner?.pid || null })) });
    const mine = new Set(this.kids.map(k => k.profileId)), want = new Map();
    for (const r of net.remoteKids()) if (r.sc === key) want.set(r.peer + '/' + r.kid.p, r.kid); // 같은 아이를 골랐어도 다른 기기면 보여요
    for (const [id, g] of this.ghosts) if (!want.has(id)) { this.removeGhost(g); this.ghosts.delete(id); }
    for (const [id, e] of want) {
      let g = this.ghosts.get(id);
      if (!g) { g = { e, kid: null, pet: null }; this.ghosts.set(id, g); this.loadGhost(g); continue; }
      g.e = e; const kid = g.kid; if (!kid) continue;
      const tgt = new THREE.Vector3(e.x, 0, e.z), d = kid.pos.distanceTo(tgt), before = kid.pos.clone();
      if (d > 8) kid.pos.copy(tgt); else kid.pos.lerp(tgt, Math.min(1, dt * 10));
      kid.moved = before.distanceTo(kid.pos);
      let dy = e.y - kid.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); kid.yaw += dy * Math.min(1, dt * 10); kid.root.rotation.y = kid.yaw;
      kid.jumpY = e.j; kid.root.position.y = e.j;
      kid.lastMove = new THREE.Vector3(e.mx, 0, e.mz);
      kid.follower.record(time, kid.pos); kid.tick(dt);
      if ((g.pet?.pid || null) !== e.pet && !g.petLoading) this.loadGhostPet(g);
      if (g.pet) { g.pet.followUpdate(dt, kid, this, time); g.pet.tick(dt); }
    }
  }
  async loadGhost(g) {
    const kid = await new Kid(g.e.p, 2).load();
    if (![...this.ghosts.values()].includes(g)) return; // 그사이 나감
    kid.pos.set(g.e.x, 0, g.e.z); kid.yaw = g.e.y; kid.root.rotation.y = g.e.y; kid.jumpY = 0;
    const prof = PROFILES.find(p => p.id === g.e.p);
    const tag = A.textSprite((prof?.emoji || '') + ' ' + (prof?.en || ''), { size: 0.45, bg: prof?.color || 'rgba(30,45,58,0.88)', color: '#ffffff' });
    tag.position.y = kid.height + 0.45; kid.root.add(tag);
    this.scene.add(kid.root); g.kid = kid;
    kid.say('👋', 2.5); app.ui.toast('👋 ' + t(S.net.here, { name: prof?.en || '' }), 2500); sfx.sparkle?.();
    this.loadGhostPet(g);
  }
  async loadGhostPet(g) {
    g.petLoading = true; const want = g.e.pet;
    if (g.pet) { this.scene.remove(g.pet.root); g.pet = null; }
    if (want && petInfo(want)) {
      const pet = await new Pet(want, { owner: g.e.p }).load();
      if (g.kid && this.ghosts.size && [...this.ghosts.values()].includes(g)) { pet.pos.copy(g.kid.pos).add(new THREE.Vector3(0, 0, 1.4)); this.scene.add(pet.root); g.pet = pet; }
    }
    g.petLoading = false;
  }
  removeGhost(g) { if (g.kid) this.scene.remove(g.kid.root); if (g.pet) this.scene.remove(g.pet.root); g.kid = g.pet = null; }
}
