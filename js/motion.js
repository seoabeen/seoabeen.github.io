// 3번: 코드로 만드는 움직임
// 3D 변환 모델은 관절이 없는 통짜 조각이라, 몸 전체를 통통 튀고(bob) 좌우로 뒤뚱거리고(waddle)
// 발 디딜 때 살짝 눌리게(squash & stretch) 해서 걷는 느낌을 냅니다.
// 뼈대와 Walk/Idle 애니메이션이 들어 있는 3D 파일(자동 리깅한 캐릭터)은 그 애니메이션을 그대로 재생합니다.
import * as THREE from 'three';

const TAU = Math.PI * 2;

export const STYLE = {
  // 몸집이 클수록 느리고 묵직하게, 작을수록 통통 빠르게
  kid:  { stride: 0.55, bob: 0.07, waddle: 0.07, lean: 0.10, squash: 0.05, maxStep: 4.2 },
  pet:  { stride: 0.42, bob: 0.13, waddle: 0.12, lean: 0.12, squash: 0.10 },
  npc:  { stride: 0.6,  bob: 0.05, waddle: 0.05, lean: 0.06, squash: 0.03, maxStep: 3.5 },
  float:{ stride: 1.0,  bob: 0.0,  waddle: 0.05, lean: 0.15, squash: 0.0 }, // 하늘을 나는 펫
};
const FLOATY = /(새|참새|앵무|공작|부엉|올빼미|박쥐|나비|나방|잠자리|벌|모기|파리|반딧불|해파리|고래|상어|붕어|금붕어|제비|독수리|학|구름|풍선|봉황|주작|용|드래곤|영물|천마)/;
export function styleForPet(info) {
  if (info && FLOATY.test(info.motif || '')) return { ...STYLE.float, hover: 0.35 };
  return STYLE.pet;
}

export class Motion {
  /** @param pivot 움직임을 줄 그룹(모델을 감싼 그룹)  @param model 불러온 모델(userData 참고) */
  constructor(pivot, model, style = STYLE.pet, scaleRef = 1) {
    this.pivot = pivot; this.model = model; this.style = style;
    this.size = Math.max(0.3, scaleRef);
    this.phase = Math.random() * TAU; this.t = Math.random() * 10;
    this.speed = 0; this.mode = 'idle'; this.modeT = 0;
    this.lookYaw = 0; this.lookTarget = 0; this.lookTimer = 1 + Math.random() * 3;
    this.blinkT = 2 + Math.random() * 3;
    this.mixer = null; this.actions = {};
    this.trick = null; this.trickT = 0;
    const clips = model.userData.clips || [];
    if (clips.length) {
      this.mixer = new THREE.AnimationMixer(model.userData.inner || model);
      const find = re => clips.find(c => re.test(c.name));
      const walk = find(/walk/i) || clips[0], idle = find(/idle|stand|breath/i), run = find(/run/i);
      if (walk) this.actions.walk = this.mixer.clipAction(walk);
      if (idle) this.actions.idle = this.mixer.clipAction(idle);
      if (run) this.actions.run = this.mixer.clipAction(run);
      this.current = null;
      this.play(this.actions.idle ? 'idle' : 'walk', true);
    }
  }

  play(name, instant = false) {
    const a = this.actions[name] || this.actions.walk;
    if (!a || this.current === a) return;
    a.reset().play();
    if (this.current && !instant) this.current.crossFadeTo(a, 0.25, false);
    else if (this.current) this.current.stop();
    if (name === 'idle' && !this.actions.idle) a.timeScale = 0; else a.timeScale = 1;
    this.current = a;
  }

  setMode(m) { if (this.mode !== m) { this.mode = m; this.modeT = 0; } }
  doTrick(name) { this.trick = name; this.trickT = 0; }

  /** @param dt 초  @param moved 이번 프레임에 실제로 이동한 거리(m) */
  update(dt, moved = 0) {
    const s = this.style, p = this.pivot;
    this.t += dt; this.modeT += dt;
    const spd = moved / Math.max(dt, 1e-4);
    this.speed += (spd - this.speed) * Math.min(1, dt * 10);
    const walking = this.speed > 0.25 && this.mode !== 'sleep';
    const amt = Math.min(1, this.speed / 4);
    // 걸음 박자: 작은 펫도 너무 빨리 떨지 않게 보폭 최소값 + 1초에 최대 2.6걸음
    this.phase += Math.min((moved / (s.stride * Math.max(this.size, 0.75))) * Math.PI, dt * Math.PI * (s.maxStep || 2.6));
    this.walkW = (this.walkW ?? 0) + ((walking ? 1 : 0) - (this.walkW ?? 0)) * Math.min(1, dt * 6); // 걷기 동작을 서서히 켜고 끔

    if (this.mixer) {
      if (walking) this.play(this.speed > 5 && this.actions.run ? 'run' : 'walk');
      else this.play('idle');
      if (this.current) this.current.timeScale = walking ? Math.max(0.6, this.speed / 3) : (this.actions.idle ? 1 : 0);
      this.mixer.update(dt);
    }

    let y = s.hover ? s.hover + Math.sin(this.t * 2.2) * 0.08 : 0, rz = 0, rx = 0, sy = 1, sxz = 1, ry = 0;
    const animatedRig = this.mixer && this.current && this.actions.walk;
    if ((walking || this.walkW > 0.05) && !animatedRig) {
      const k = (0.4 + amt * 0.6) * this.walkW;
      y += Math.abs(Math.sin(this.phase)) * s.bob * this.size * k;
      rz = Math.sin(this.phase) * s.waddle * k;
      rx = s.lean * amt;
      const sq = Math.cos(this.phase * 2) * s.squash * k;
      sy = 1 - sq; sxz = 1 + sq * 0.5;
    } else if (!walking) {
      // 숨쉬기 + 두리번거리기
      sy = 1 + Math.sin(this.t * 2.4) * 0.018; sxz = 1 - Math.sin(this.t * 2.4) * 0.009;
      if (this.mode === 'idle') {
        this.lookTimer -= dt;
        if (this.lookTimer <= 0) { this.lookTarget = (Math.random() - 0.5) * 1.1; this.lookTimer = 1.5 + Math.random() * 3; }
      } else this.lookTarget = 0;
    }
    if (walking) this.lookTarget = 0;
    this.lookYaw += (this.lookTarget - this.lookYaw) * Math.min(1, dt * 3);
    ry = this.lookYaw;

    if (this.mode === 'sleep') { // 엎드려 자기
      const k = Math.min(1, this.modeT * 1.5);
      sy = 1 - 0.18 * k + Math.sin(this.t * 1.6) * 0.02; sxz = 1 + 0.08 * k; rx = 0.12 * k; y = (s.hover ? 0.05 : 0);
    }
    if (this.mode === 'happy') { y += Math.abs(Math.sin(this.modeT * 9)) * 0.25 * this.size; if (this.modeT > 1.2) this.setMode('idle'); }
    if (this.mode === 'eat') { rx = 0.25 + Math.sin(this.modeT * 14) * 0.08; if (this.modeT > 2) this.setMode('idle'); }

    // 재주 부리기
    if (this.trick) {
      this.trickT += dt; const q = this.trickT;
      if (this.trick === 'Sit') { sy = 1 - 0.15 * Math.min(1, q * 4); rx = -0.15; }
      if (this.trick === 'Paw') { rz = Math.sin(q * 10) * 0.15; rx = -0.2; }
      if (this.trick === 'Spin') { ry += Math.min(1, q / 0.8) * TAU; }
      if (this.trick === 'Jump') { y += Math.max(0, Math.sin(Math.min(1, q / 0.7) * Math.PI)) * 0.9 * this.size; }
      if (q > 1.2) this.trick = null;
    }

    // 뼈대 없는 사람 모형: 다리·팔 흔들기 (assets.addWalkRig)
    const rig = this.model.userData.walkRig;
    if (rig) { rig.uWalkPhase.value = this.phase; rig.uWalkAmt.value = (this.walkW || 0) * (0.55 + amt * 0.45); rz *= 0.35; }
    p.position.y = y; p.rotation.set(rx, ry, rz);
    p.scale.set(sxz, sy, sxz);

    // 관절이 있는 임시 모형(아이·NPC)은 팔다리도 흔들기
    const L = this.model.userData.limbs;
    if (L) {
      const sw = walking ? Math.sin(this.phase) * 0.7 * (0.5 + amt * 0.5) : 0;
      const ease = (o, v) => { o.rotation.x += (v - o.rotation.x) * Math.min(1, dt * 12); };
      ease(L.legL, sw); ease(L.legR, -sw); ease(L.armL, -sw * 0.8); ease(L.armR, sw * 0.8);
      p.rotation.z *= 0.5;
    }
    // 임시 펫 모형: 눈 깜빡임
    const eyes = this.model.userData.eyes;
    if (eyes) {
      this.blinkT -= dt;
      const closed = this.mode === 'sleep' || (this.blinkT < 0.12 && this.blinkT > 0);
      for (const e of eyes) e.scale.y = closed ? 0.15 : 1;
      if (this.blinkT <= 0) this.blinkT = 2 + Math.random() * 4;
    }
  }
}

// 파트너 펫 따라다니기: 아이가 지나간 길을 0.5초 뒤에서 따라감 (멈추면 그 자리에서 멈춤, 떨림 없음)
export class Follower {
  constructor(delay = 0.5) { this.trail = []; this.delay = delay; this.idleT = 0; }
  record(t, pos) {
    const last = this.trail[this.trail.length - 1];
    if (!last || last.p.distanceToSquared(pos) > 0.0025) this.trail.push({ t, p: pos.clone() });
    while (this.trail.length > 2 && t - this.trail[1].t > 4) this.trail.shift();
  }
  target(t, leaderPos) {
    const want = t - this.delay;
    let best = this.trail[0]?.p || leaderPos;
    for (const e of this.trail) { if (e.t <= want) best = e.p; else break; }
    return best;
  }
}
