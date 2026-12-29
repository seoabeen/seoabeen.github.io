// 아이, 펫, NPC
import * as THREE from 'three';
import { Motion, Follower, STYLE, styleForPet } from './motion.js?v=12291415';
import { petModel, kidModel, npcModel, textSprite } from './assets.js?v=12291415';
import { dressPet } from './accessories.js?v=12291415';
import { petInfo, me } from './game.js?v=12291415';
import { WORLD, VILLAGE_BY_ID } from './config.js?v=12291415';
import { attachIcon } from './effects.js?v=12291415';
import { tierOf } from './game.js?v=12291415';
import { P } from './save.js?v=12291415';
import { app } from './app.js?v=12291415';
import { LANG } from './strings.js?v=12291415';
import { GFX } from './gfx.js?v=12291415';

/** 반짝이 펫 효과: 몸 뒤 은은한 금빛 + 주위에 떠오르는 반짝임 (그림은 코드로 한 번만 만들어 같이 씀) */
let SHINY_TEX = null;
function shinyTex() {
  if (SHINY_TEX) return SHINY_TEX;
  const mk = draw => { const c = document.createElement('canvas'); c.width = c.height = 64; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const glow = mk(g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,246,190,.85)'); r.addColorStop(.45, 'rgba(255,214,90,.35)'); r.addColorStop(1, 'rgba(255,200,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const star = mk(g => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 10); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,230,120,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#fffbe6'; g.beginPath(); g.moveTo(32, 2); g.quadraticCurveTo(35, 29, 62, 32); g.quadraticCurveTo(35, 35, 32, 62); g.quadraticCurveTo(29, 35, 2, 32); g.quadraticCurveTo(29, 29, 32, 2); g.fill();
  });
  return (SHINY_TEX = { glow, star });
}
const SHINY_SPARKS = GFX === 'xlow' ? 4 : GFX === 'low' ? 6 : 9;

/** 펫 변신: app.morph[아이] = 펫 번호 (이번 접속 동안만) */
export const morphOf = id => (app.morph || {})[id] || null;
const TOOL = /^(🎣|⛏️|🦋|🧺|💦|🔫)/;
/** 변신 중에는 도구를 못 써요 → true 면 막힘 */
export function morphBlocks(kid, it) {
  if (!kid?.morph || !TOOL.test(it?.label || '')) return false;
  app.ui?.toast(LANG === 'ko' ? '🙋 도구는 사람으로 돌아와야 쓸 수 있어요!' : '🙋 Turn back into yourself to use tools!', 2600);
  return true;
}

const tmp = new THREE.Vector3();

export class Actor {
  constructor() {
    this.root = new THREE.Group();     // 위치 + 방향
    this.pivot = new THREE.Group();    // 통통/뒤뚱 움직임
    this.root.add(this.pivot);
    this.yaw = 0; this.radius = 0.35; this.height = 1; this.motion = null; this.moved = 0;
    this.bubble = null; this.bubbleT = 0;
  }
  setModel(m, style) {
    this.model = m; this.pivot.add(m);
    this.height = m.userData.height || 1; this.radius = Math.max(0.25, Math.min(0.9, (m.userData.radius || 0.4) * 0.8));
    this.motion = new Motion(this.pivot, m, style, this.height);
    this.root.userData.actor = this;
  }
  get pos() { return this.root.position; }

  /** 목표 지점으로 이동 (충돌 처리 포함) */
  moveDir(dx, dz, speed, dt, world) {
    const before = tmp.copy(this.pos);
    const m = Math.hypot(dx, dz);
    if (m > 0.001) {
      this.pos.x += (dx / m) * speed * dt; this.pos.z += (dz / m) * speed * dt;
      const want = Math.atan2(dx, dz);
      let d = want - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * Math.min(1, dt * 10);
    }
    world?.resolve(this.pos, this.radius, before);
    this.root.rotation.y = this.yaw;
    this.moved = before.distanceTo(this.pos);
    return this.moved;
  }
  moveTo(target, speed, dt, world, stop = 0.1) {
    const dx = target.x - this.pos.x, dz = target.z - this.pos.z, d = Math.hypot(dx, dz);
    if (d <= stop) { this.moved = 0; return true; }
    this.moveDir(dx, dz, Math.min(speed, (d - stop) / dt), dt, world);
    return false;
  }
  face(target, dt = 1) {
    const want = Math.atan2(target.x - this.pos.x, target.z - this.pos.z);
    let d = want - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * Math.min(1, dt * 6); this.root.rotation.y = this.yaw;
  }
  say(text, sec = 3) {
    if (this.bubble) this.root.remove(this.bubble);
    this.bubble = textSprite(text, { size: 0.55 });
    this.bubble.position.y = this.height + 0.7; this.root.add(this.bubble); this.bubbleT = sec;
  }
  tick(dt) {
    if (this.rideObj) {
      // 탈것을 타면 아이는 걷지 않고 앉아 있음: 대신 탈것이 통통 뛰며 달려요
      const go = this.moved > 0.001, k = this.rideKind; this.rideT = (this.rideT || 0) + dt;
      this.rideGo = (this.rideGo || 0) + ((go ? 1 : 0) - (this.rideGo || 0)) * Math.min(1, dt * 8); // 부드럽게 출발·멈춤
      const amt = this.rideGo, speed = this.moved / Math.max(dt, 1e-3);
      if (this.rideRig) { if (k === 'fly') { this.rideRig.uRideAmt.value = 0.45 + 0.55 * amt; this.rideRig.uRidePhase.value += dt * (5 + 7 * amt); } else { this.rideRig.uRideAmt.value = amt; this.rideRig.uRidePhase.value += dt * (k === 'wheel' ? speed * 2.2 : 9) * (k === 'wheel' ? 1 : amt); } }
      let b = 0; this.rideObj.rotation.z = 0; this.rideObj.rotation.x = 0;
      if (k === 'hover') { b = 0.12 + Math.sin(this.rideT * 2.2) * 0.06; this.rideObj.rotation.x = -0.08 * amt; }          // 구름 보드: 둥실
      else if (k === 'fly') { b = 0.1 + amt * 0.35 + Math.sin(this.rideT * 3) * 0.08; this.rideObj.rotation.x = -0.1 * amt; } // 드래곤: 날개로 살짝 날아요
      else if (k === 'waddle') { b = Math.abs(Math.sin(this.rideT * 8)) * 0.05 * amt; this.rideObj.rotation.z = Math.sin(this.rideT * 8) * 0.14 * amt; } // 뒤뚱뒤뚱
      else if (k === 'wheel') { b = Math.sin(this.rideT * 40) * 0.008 * amt; }                                              // 바퀴: 살짝 덜덜
      else { b = Math.abs(Math.sin(this.rideT * 9)) * 0.07 * amt; this.rideObj.rotation.x = Math.sin(this.rideT * 9) * 0.04 * amt; } // 네 발: 통통
      this.rideObj.position.y = b; if (this.model && this.seatY != null) { this.model.position.y = this.seatY + b; this.model.rotation.z = this.rideObj.rotation.z; }
      this.motion?.update(dt, 0);
    } else this.motion?.update(dt, this.moved);
    this.moved = 0;
    if (this.bubble && (this.bubbleT -= dt) <= 0) { this.root.remove(this.bubble); this.bubble = null; }
  }
}

export class Kid extends Actor {
  constructor(profileId, index = 0) { super(); this.profileId = profileId; this.index = index; this.follower = new Follower(0.5); }
  async load() {
    const pid = morphOf(this.profileId);
    if (pid) { this.morph = pid; this.setModel(await petModel(pid, {}), styleForPet(petInfo(pid))); }
    else this.setModel(await kidModel(this.profileId), STYLE.kid);
    return this;
  }
  /** 펫으로 변신하거나(pid) 사람으로 돌아오기(null) */
  async remodel(pid) {
    const m = pid ? await petModel(pid, {}) : await kidModel(this.profileId);
    if (this.model) this.pivot.remove(this.model);
    this.morph = pid || null;
    this.setModel(m, pid ? styleForPet(petInfo(pid)) : STYLE.kid);
  }
}

export class Pet extends Actor {
  constructor(pid, opts = {}) { super(); this.pid = pid; this.opts = opts; this.state = 'idle'; this.stateT = 0; this.target = null; this.zzz = null; this.home = new THREE.Vector3(); }
  async load() {
    const m = await petModel(this.pid, this.opts);
    this.setModel(m, styleForPet(petInfo(this.pid)));
    const wear = this.opts.wear ?? P(this.opts.owner || me().id)?.acc?.wear?.[this.pid];
    // 반짝이: 직접 알려 주면 그대로, 아니면 주인 도감에 반짝이로 등록돼 있을 때 (NPC 펫처럼 옷을 따로 정한 펫은 제외)
    const shiny = this.opts.shiny ?? (this.opts.wear === undefined && !!P(this.opts.owner || me()?.id)?.dex?.[this.pid]?.shiny);
    if (shiny) this.setShiny(true);
    if (wear) await dressPet(m, wear);
    if (this.opts.owner) this.setBond();
    return this;
  }
  setShiny(on) {
    if (this.shinyFx) { this.root.remove(this.shinyFx.g); this.shinyFx.g.traverse(o => o.material?.dispose?.()); this.shinyFx = null; }
    if (!on) return;
    const T = shinyTex(), g = new THREE.Group(), h = this.height, r = this.radius;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 }));
    glow.scale.setScalar(Math.max(h, r * 2) * 1.9); glow.position.y = h * 0.5; glow.renderOrder = -1; g.add(glow);
    const sparks = [];
    for (let i = 0; i < SHINY_SPARKS; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.star, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: i % 3 === 0 ? 0xfff3a0 : 0xffffff }));
      sp.userData = { a: (i / SHINY_SPARKS) * Math.PI * 2, t: Math.random(), sp: 0.35 + Math.random() * 0.3, d: r * (1.05 + Math.random() * 0.45) };
      g.add(sp); sparks.push(sp);
    }
    this.root.add(g); this.shinyFx = { g, glow, sparks };
  }
  tickShiny(dt) {
    const fx = this.shinyFx; if (!fx) return;
    const now = performance.now() / 1000, h = this.height;
    fx.glow.material.opacity = 0.42 + Math.sin(now * 2.4) * 0.14;
    for (const sp of fx.sparks) {
      const u = sp.userData; u.t += dt * u.sp; if (u.t > 1) { u.t -= 1; u.a += 1.7; }
      const a = u.a + now * 0.6;
      sp.position.set(Math.cos(a) * u.d, h * (0.1 + u.t * 1.05), Math.sin(a) * u.d);
      const tw = Math.sin(u.t * Math.PI); sp.material.opacity = tw; sp.scale.setScalar(0.12 + tw * 0.2 + Math.max(0, Math.sin(now * 9 + u.a * 3)) * 0.06);
    }
  }
  /** 파트너 펫의 친밀도 단계: 별명 이름표, 단짝 오라 */
  setBond() {
    const owner = this.opts.owner; if (!owner) return;
    const r = P(owner)?.dex?.[this.pid] || {};
    this.tier = tierOf(r.fr);
    if (this.nameTag) { this.root.remove(this.nameTag); this.nameTag = null; }
    if (r.nick && this.tier >= 2) { this.nameTag = textSprite(r.nick, { size: 0.42 }); this.nameTag.position.y = this.height + 0.55; this.root.add(this.nameTag); }
    if (this.aura) { this.root.remove(this.aura); this.aura = null; }
    if (this.tier >= 5 && r.aura !== 0) {
      const col = VILLAGE_BY_ID[petInfo(this.pid)?.el]?.color || '#ffd54f';
      this.aura = new THREE.Mesh(new THREE.RingGeometry(this.radius * 1.3, this.radius * 1.3 + 0.28, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide }));
      this.aura.rotation.x = -Math.PI / 2; this.aura.position.y = 0.04; this.root.add(this.aura);
    }
  }
  /** 탐험 레이더: 근처에 숨은 것이 있으면 머리 위 ❗ + 그쪽을 쳐다봄 (길은 안 알려 줌) */
  setRadar(target, dt) {
    if (target && !this.radar) this.radar = attachIcon(this.root, '❗', this.height, 0.5);
    if (!target && this.radar) { this.root.remove(this.radar); this.radar = null; }
    if (target && this.state !== 'follow') this.face(target, dt * 0.6);
  }
  async redress(wear) { await dressPet(this.model, wear || {}); }
  sleep(on) {
    this.motion.setMode(on ? 'sleep' : 'idle');
    if (on && !this.zzz) this.zzz = attachIcon(this.root, '💤', this.height, 0.4);
    if (!on && this.zzz) { this.root.remove(this.zzz); this.zzz = null; }
  }
  tick(dt) {
    super.tick(dt);
    if (this.shinyFx) this.tickShiny(dt);
    if (this.zzz) this.zzz.position.y = this.height + 0.3 + Math.sin(performance.now() / 400) * 0.08;
    if (this.hopT > 0) { this.hopT -= dt; this.root.position.y = Math.max(0, Math.sin((0.45 - this.hopT) / 0.45 * Math.PI)) * 0.55; if (this.hopT <= 0) this.root.position.y = 0; }
    if (this.radar) this.radar.position.y = this.height + 0.45 + Math.abs(Math.sin(performance.now() / 180)) * 0.15;
    if (this.aura) { this.aura.rotation.z += dt * 0.8; this.aura.material.opacity = 0.5 + Math.sin(performance.now() / 300) * 0.2; }
  }

  /** 파트너: 아이가 지나간 길을 따라오고, 멀어지면 달려오고, 멈추면 두리번 → 10초 뒤 졸기 */
  followUpdate(dt, kid, world, time) {
    const goal = kid.follower.target(time, kid.pos);
    const dist = this.pos.distanceTo(kid.pos);
    const stopAt = WORLD.petStopDist + this.radius;
    if (dist > 18) { // 너무 멀어지면 아이 옆으로 순간이동
      this.pos.copy(kid.pos).add(new THREE.Vector3(-Math.sin(kid.yaw) * 1.5, 0, -Math.cos(kid.yaw) * 1.5));
      world?.resolve(this.pos, this.radius, kid.pos);
    }
    // 출발/멈춤 거리를 다르게(여유 0.8m) → 멈출 듯 말 듯 매 순간 떨리지 않게
    const going = this.state === 'follow' ? dist > stopAt : dist > stopAt + 0.8;
    if (going) {
      if (this.state === 'nap') this.sleep(false);
      if (this.state !== 'follow' && (this.tier || 0) >= 1 && this.stateT > 2) this.hopT = 0.45; // 하트 2개: 아이가 출발하면 신나서 깡충 (잠깐 쉬었다 출발할 때만)
      if (this.state !== 'follow') this.stateT = 0;
      this.state = 'follow';
      // 거리에 따라 부드럽게 빨라짐 (걷기 ↔ 달리기 갑자기 바뀌지 않게)
      const want = THREE.MathUtils.lerp(WORLD.walkSpeed * 0.95, WORLD.runSpeed * 1.15, THREE.MathUtils.clamp((dist - stopAt) / 5, 0, 1));
      this.followSpeed = (this.followSpeed ?? want) + (want - (this.followSpeed ?? want)) * Math.min(1, dt * 3);
      const speed = this.followSpeed;
      const g = this.pos.distanceTo(goal) > 0.3 ? goal : kid.pos;
      this.moveTo(g, speed, dt, world, 0.05);
    } else {
      this.moved = 0;
      if (this.state === 'follow') { this.state = 'idle'; this.stateT = 0; }
      this.stateT += dt;
      if (this.state === 'idle' && this.stateT > 1.2) this.face(kid.pos, dt * 0.5);
      if (this.state === 'idle' && this.stateT > 10) { this.state = 'nap'; this.sleep(true); }
    }
  }

  /** 마을 펫: 산책 / 쉬기 / 낮잠 / 간식 / 친구랑 놀기 / 나비 쫓기 */
  wanderUpdate(dt, world, kids, effects) {
    this.stateT += dt;
    const near = kids.find(k => k.pos.distanceTo(this.pos) < 3.2);
    if (near && this.state !== 'greet' && this.state !== 'nap' && !this.greeted) {
      this.state = 'greet'; this.stateT = 0; this.greeted = true; this.motion.setMode('happy'); effects?.hearts(this.pos.clone().setY(this.height + 0.3), 2);
    }
    if (!near && this.greeted && this.stateT > 6) this.greeted = false;
    switch (this.state) {
      case 'greet': this.face(near?.pos || this.pos, dt); this.moved = 0; if (this.stateT > 2.2) this.pick(world); break;
      case 'walk': if (this.moveTo(this.target, WORLD.walkSpeed * 0.45, dt, world, 0.3) || this.stateT > 12) this.pick(world); break;
      case 'chase': {
        if (this.butterfly) { this.butterfly.position.set(this.pos.x + Math.sin(this.stateT * 2.2) * 1.2, this.height + 0.6 + Math.sin(this.stateT * 5) * 0.3, this.pos.z + Math.cos(this.stateT * 1.7) * 1.2); this.moveTo(this.butterfly.position, WORLD.walkSpeed * 0.6, dt, world, 0.5); }
        if (this.stateT > 7) { this.butterfly?.parent?.remove(this.butterfly); this.butterfly = null; this.pick(world); }
        break;
      }
      case 'nap': this.moved = 0; if (this.stateT > 14 || near) { this.sleep(false); this.pick(world); } break;
      case 'eat': this.moved = 0; if (this.stateT > 3) this.pick(world); break;
      default: this.moved = 0; if (this.stateT > 3 + Math.random() * 2) this.pick(world);
    }
  }
  pick(world) {
    this.stateT = 0;
    const r = Math.random();
    if (r < 0.45) { this.state = 'walk'; this.target = world.randomSpotNear(this.home, this.wanderR || 9); }
    else if (r < 0.6) { this.state = 'rest'; }
    else if (r < 0.72) { this.state = 'nap'; this.sleep(true); }
    else if (r < 0.84) { this.state = 'eat'; this.motion.setMode('eat'); world.effects?.spawn('🍪', this.pos.clone().setY(this.height * 0.6), { size: 0.3, rise: 0.2 }); }
    else if (r < 0.92 && world.makeButterfly) { this.state = 'chase'; this.butterfly = world.makeButterfly(); }
    else { this.state = 'rest'; this.motion.setMode('happy'); }
  }
}

export class Npc extends Actor {
  constructor(kind, i = 0) { super(); this.kind = kind; this.i = i; this.state = 'idle'; this.stateT = 0; this.home = new THREE.Vector3(); this.roam = 0; }
  async load() { this.setModel(await npcModel(this.kind, this.i), STYLE.npc); return this; }
  update(dt, world, kids) {
    this.stateT += dt;
    const near = kids.find(k => k.pos.distanceTo(this.pos) < 3);
    if (near) { this.face(near.pos, dt); this.moved = 0; return; }
    if (!this.roam) { this.moved = 0; return; }
    if (this.state === 'walk') {
      if (this.moveTo(this.target, WORLD.walkSpeed * 0.4, dt, world, 0.4) || this.stateT > 15) { this.state = 'idle'; this.stateT = 0; }
    } else { this.moved = 0; if (this.stateT > 3 + Math.random() * 3) { this.state = 'walk'; this.stateT = 0; this.target = world.randomSpotNear(this.home, this.roam); } }
  }
}
