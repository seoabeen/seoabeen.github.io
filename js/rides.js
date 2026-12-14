// 탈것: 마을마다 하나씩. 그 마을 미션(도장 · 펫 5마리 · 숨은 알 3개)을 다 하면 받아요.
import * as THREE from 'three';
import * as A from './assets.js?v=12141724';
import { VILLAGE_BY_ID, VILLAGES } from './config.js?v=12141724';
import { P } from './save.js?v=12141724';
import { state, me, ownedIds, petInfo, save } from './game.js?v=12141724';
import { LANG, S, t } from './strings.js?v=12141724';

const L = (ko, en) => (LANG === 'ko' ? ko : en);
export const RIDES = [
  { id: 'dragon', vid: 'fire', ko: '꼬마 드래곤', en: 'Little Dragon' },
  { id: 'crown_turtle', vid: 'water', ko: '왕관 바다거북', en: 'Crown Turtle' },
  { id: 'acorn_buggy', vid: 'grass', ko: '도토리 자동차', en: 'Acorn Buggy' },
  { id: 'windup_duck', vid: 'electric', ko: '태엽 오리', en: 'Wind-up Duck' },
  { id: 'cloud_board', vid: 'ice', ko: '구름 스케이트보드', en: 'Cloud Board' },
  { id: 'triceratops', vid: 'earth', ko: '꼬마 트리케라톱스', en: 'Little Triceratops' },
  { id: 'unicorn', vid: 'light', ko: '무지개 유니콘', en: 'Rainbow Unicorn' },
  { id: 'moon_deer', vid: 'night', ko: '달빛 사슴', en: 'Moon Deer' },
  { id: 'cloud_pony', vid: 'sky', ko: '구름 페가수스', en: 'Cloud Pegasus' },
  { id: 'strawberry_cart', vid: 'snack', ko: '딸기 자동차', en: 'Strawberry Car' },
];
export const RIDE_BY_ID = Object.fromEntries(RIDES.map(r => [r.id, r]));
export const rideName = r => (LANG === 'ko' ? r.ko : r.en);
export const rideIcon = id => (window.ASSET_MANIFEST?.files?.['images/rides'] || []).find(u => u.includes('/' + id + '.')) || null;
const rideFile = r => (r.file ? r.file() : A.models('common/rides').find(f => f.includes('/' + r.id + '.'))) || null;

// ---- 미션 진행 (지금 프로필 기준) ----
export const NEED = { pets: 5, eggs: 3 };
export function rideQuest(vid, pid = state.profile) {
  const p = P(pid), vs = p.villages?.[vid] || {}, stamp = !!p.fun?.stamps?.[vid];
  const pets = ownedIds(pid).filter(id => petInfo(id)?.el === vid).length;
  const eggs = vs.eggTotal || 0;
  return { stamp, pets: Math.min(pets, NEED.pets), eggs: Math.min(eggs, NEED.eggs), done: stamp && pets >= NEED.pets && eggs >= NEED.eggs, owned: (p.rides || []).includes(RIDES.find(r => r.vid === vid)?.id) };
}
export function claimRide(vid, pid = state.profile) {
  const r = RIDES.find(x => x.vid === vid), p = P(pid);
  if (!r || !rideQuest(vid, pid).done) return null;
  p.rides ||= []; if (!p.rides.includes(r.id)) p.rides.push(r.id);
  save(pid); return r;
}

// ---- 타기 ----
// 탈것마다 앞쪽 방향(3D 파일 안에서)과 움직이는 방식
//   quad: 네 다리로 걷기 · wheel: 바퀴가 굴러감 · waddle: 뒤뚱뒤뚱 · hover: 둥실둥실
const FRONT = { acorn_buggy: [-1, 0], cloud_board: [-1, 0], cloud_pony: [-1, 0], crown_turtle: [0, 1], dragon: [0, 1], moon_deer: [0, 1], strawberry_cart: [-1, 0], triceratops: [0, 1], unicorn: [1, 0], windup_duck: [-1, 0] };
const KIND = { acorn_buggy: 'wheel', strawberry_cart: 'wheel', windup_duck: 'waddle', cloud_board: 'hover', crown_turtle: 'quad', dragon: 'fly', moon_deer: 'quad', triceratops: 'quad', unicorn: 'quad', cloud_pony: 'quad' };
export const rideKind = id => KIND[id] || 'quad';

/** 한 덩어리 3D라도 다리/바퀴가 움직이게: 정점 셰이더에서 아래쪽 부분만 움직임 */
function addRideRig(g, id) {
  const kind = rideKind(id); if (kind !== 'quad' && kind !== 'wheel' && kind !== 'fly') return null;
  const [fx, fz] = FRONT[id] || [0, 1];
  const U = { uRidePhase: { value: 0 }, uRideAmt: { value: 0 } };
  g.traverse(m => {
    if (!m.isMesh || !m.geometry?.attributes?.position) return;
    m.geometry.computeBoundingBox(); const bb = m.geometry.boundingBox;
    const uni = { uBMin: { value: bb.min.clone() }, uBMax: { value: bb.max.clone() }, uFwd: { value: new THREE.Vector2(fx, fz) } };
    // 바퀴: 옆쪽 아래 정점들을 앞/뒤로 나눠서 바퀴 중심과 크기를 찾음
    if (kind === 'wheel') {
      const P = m.geometry.attributes.position, sz = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
      const halfL = (fx ? sz.x : sz.z) / 2, halfW = (fx ? sz.z : sz.x) / 2, acc = [[0, 0, 0], [0, 0, 0]], pts = [[], []];
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i) - c.x, y = P.getY(i), z = P.getZ(i) - c.z;
        const f = (x * fx + z * fz) / halfL, lat = (x * -fz + z * fx) / halfW, hN = (y - bb.min.y) / sz.y;
        if (hN < 0.48 && Math.abs(lat) > 0.6 && Math.abs(f) > 0.2) { const k = f > 0 ? 0 : 1; acc[k][0] += f * halfL; acc[k][1] += y; acc[k][2]++; pts[k].push([f * halfL, y]); }
      }
      const W = acc.map((a, k) => { if (!a[2]) return [k ? -halfL * 0.6 : halfL * 0.6, bb.min.y + sz.y * 0.2, sz.y * 0.2];
        const cf = a[0] / a[2], cy = a[1] / a[2]; const d = pts[k].map(([pf, py]) => Math.hypot(pf - cf, py - cy)).sort((p, q) => p - q); return [cf, cy, d[Math.floor(d.length * 0.9)] || sz.y * 0.2]; });
      uni.uW0 = { value: new THREE.Vector3(...W[0]) }; uni.uW1 = { value: new THREE.Vector3(...W[1]) };
    }
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) {
      mat.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, U, uni);
        const head = 'uniform float uRidePhase; uniform float uRideAmt; uniform vec3 uBMin; uniform vec3 uBMax; uniform vec2 uFwd;' + (kind === 'wheel' ? ' uniform vec3 uW0; uniform vec3 uW1;' : '') + '\n';
        const quad = `{
            vec3 sz = max(uBMax - uBMin, vec3(1e-4)); vec2 c = vec2((uBMin.x + uBMax.x) * 0.5, (uBMin.z + uBMax.z) * 0.5);
            vec2 q = vec2(transformed.x, transformed.z) - c; vec2 side = vec2(-uFwd.y, uFwd.x);
            float halfL = abs(uFwd.x) > 0.5 ? sz.x * 0.5 : sz.z * 0.5;
            float f = dot(q, uFwd) / halfL, lat = dot(q, side);
            float hN = (transformed.y - uBMin.y) / sz.y;
            float leg = clamp((0.30 - hN) / 0.30, 0.0, 1.0);
            float diag = sign(f + 1e-3) * sign(lat + 1e-3);            // 앞왼발+뒷오른발이 같이 (대각선 걸음)
            float sw = sin(uRidePhase) * diag * uRideAmt;
            vec2 mv = uFwd * sw * leg * sz.y * 0.10;
            transformed.x += mv.x; transformed.z += mv.y;
            transformed.y += max(0.0, sw) * leg * leg * sz.y * 0.035;  // 앞으로 내딛는 발은 살짝 들림
          }`;
        const wheel = `{
            vec2 c = vec2((uBMin.x + uBMax.x) * 0.5, (uBMin.z + uBMax.z) * 0.5);
            vec2 q = vec2(transformed.x, transformed.z) - c; vec2 side = vec2(-uFwd.y, uFwd.x);
            float halfW = abs(uFwd.x) > 0.5 ? (uBMax.z - uBMin.z) * 0.5 : (uBMax.x - uBMin.x) * 0.5;
            float f = dot(q, uFwd), lat = dot(q, side) / halfW;
            vec3 W = f > 0.0 ? uW0 : uW1;
            vec2 d = vec2(f - W.x, transformed.y - W.y);
            if (abs(lat) > 0.55 && length(d) < W.z * 1.05) {             // 바퀴 부분만 축을 중심으로 돌림
              float a = -uRidePhase; vec2 r = vec2(d.x * cos(a) - d.y * sin(a), d.x * sin(a) + d.y * cos(a));
              float nf = W.x + r.x; transformed.y = W.y + r.y;
              vec2 base = c + side * dot(q, side); vec2 np = base + uFwd * nf;
              transformed.x = np.x; transformed.z = np.y;
            }
          }`;
        const fly = `{
            vec3 sz = max(uBMax - uBMin, vec3(1e-4)); vec2 c = vec2((uBMin.x + uBMax.x) * 0.5, (uBMin.z + uBMax.z) * 0.5);
            vec2 q = vec2(transformed.x, transformed.z) - c; vec2 side = vec2(-uFwd.y, uFwd.x);
            float halfW = abs(uFwd.x) > 0.5 ? sz.z * 0.5 : sz.x * 0.5;
            float lat = dot(q, side), hN = (transformed.y - uBMin.y) / sz.y;
            float root = halfW * 0.28, yr = uBMin.y + sz.y * 0.5;
            float wing = smoothstep(root, root + halfW * 0.25, abs(lat)) * smoothstep(0.35, 0.5, hN); // 몸통 옆 높은 곳 = 날개
            if (wing > 0.0) {                                             // 날개 뿌리를 축으로 위아래 파닥
              float sgn = sign(lat), a = sin(uRidePhase) * 0.8 * uRideAmt * wing * sgn;
              float dl = lat - sgn * root, dy = transformed.y - yr;
              float nl = sgn * root + dl * cos(a) - dy * sin(a), ny = yr + dl * sin(a) + dy * cos(a);
              vec2 np = c + uFwd * dot(q, uFwd) + side * nl; transformed.x = np.x; transformed.z = np.y; transformed.y = ny;
            }
          }`;
        sh.vertexShader = head + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (kind === 'wheel' ? wheel : kind === 'fly' ? fly : quad));
      };
      mat.customProgramCacheKey = () => 'riderig-' + id;
      mat.needsUpdate = true;
    }
  });
  return U;
}
async function rideModel(r) {
  const f = rideFile(r); if (!f) return null;
  return A.loadFile(f, r.id === 'cloud_board' ? 0.7 : 1.5);
}
/** 아이에게 탈것을 태우거나 내림 (P(kid).riding 기준) */
export async function applyRide(kid) {
  const id = P(kid.profileId)?.riding, r = id && RIDE_BY_ID[id];
  if (kid.rideObj) { kid.root.remove(kid.rideObj); kid.rideObj = null; }
  kid.rideRig = null; kid.rideKind = null;
  if (kid.model) { kid.model.position.y = 0; kid.model.rotation.z = 0; } kid.seatY = null;
  if (!r || kid.morph) return;
  const m = await rideModel(r); if (!m || P(kid.profileId)?.riding !== id) return;
  m.traverse(o => { if (o.isMesh) o.castShadow = true; });
  // 탈것의 앞쪽이 아이가 보는 쪽(+z)을 보게 돌리기
  const [fx, fz] = FRONT[r.id] || [0, 1]; const yaw = Math.atan2(fx, fz);
  const holder = new THREE.Group(); m.rotation.y = -yaw; holder.add(m);
  // 아이를 몸통 가운데(안장)에 앉히기: 둥둥 뜬 구름 조각 같은 것 때문에 상자 가운데가 어긋나는 걸 정점 평균으로 바로잡음
  { m.updateMatrixWorld(true); const sum = new THREE.Vector3(); let n = 0; const v = new THREE.Vector3();
    // 네 발 탈것은 다리(아래쪽) 정점들의 가운데 = 앞다리와 뒷다리 사이 = 안장 자리
    const bb = new THREE.Box3().setFromObject(m), lowY = bb.min.y + (bb.max.y - bb.min.y) * (rideKind(r.id) === 'quad' ? 0.22 : 1.01);
    m.traverse(o => { if (!o.isMesh) return; const P = o.geometry.attributes.position, st = Math.max(1, Math.floor(P.count / 6000)); for (let i = 0; i < P.count; i += st) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); if (v.y > lowY) continue; sum.add(v); n++; } });
    if (n) { sum.divideScalar(n); const inv = new THREE.Matrix4().copy(holder.matrixWorld).invert(); sum.applyMatrix4(inv); m.position.x -= sum.x; m.position.z -= sum.z; } }
  kid.rideRig = addRideRig(m, r.id); kid.rideKind = rideKind(r.id); kid.rideT = 0;
  kid.root.add(holder); kid.rideObj = holder; holder.userData.height = m.userData.height;
  const hgt = m.userData.height || 1.4;
  if (kid.model) kid.model.position.y = kid.seatY = r.id === 'cloud_board' ? hgt * 0.8 : hgt * 0.55; // 안장 높이
}
export const RIDE_SPEED = 1.5;
export { VILLAGES };
