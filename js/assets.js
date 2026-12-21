// 3D 파일 불러오기 + 파일이 없을 때 쓰는 임시 모형(점토 인형 느낌)
import * as THREE from 'three';
import { GFX, TEX_MAX } from './gfx.js?v=12211619';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';
import { VILLAGE_BY_ID, GRADE_BY_ID, SIZES } from './config.js?v=12211619';
import { petInfo } from './game.js?v=12211619';
import { F, P } from './save.js?v=12211619';
import { packedFile } from './pack.js?v=12211619';
import { PROP_KINDS, DECO_TO_KIND, KIND_HEIGHT } from './data/propkinds.js?v=12211619';

const M = window.ASSET_MANIFEST || { pets: {}, pets2d: {}, files: {}, icons: {}, bgm: {} };
export const manifest = M;
export const files = (folder) => M.files[folder] || [];
export const models = (folder) => files(folder).filter(f => /\.(glb|gltf)$/i.test(f));
export const images = (folder) => files(folder).filter(f => /\.(png|jpe?g|webp)$/i.test(f));
export const firstImage = (folder) => images(folder)[0] || null;
export const petImage = (pid) => M.pets2d[pid] || petInfo(pid)?.img || null;
export const icon = (name) => M.icons[name] || null;
export const hasPet3D = (pid) => !!M.pets[pid];

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); // 줄인 3D 파일(meshopt) 읽기
const cache = new Map();   // url → Promise<gltf>
const lastScene = new Map(); // url → 마지막으로 쓴 장면 번호
let sceneNo = 0;
export const stats = { loaded: 0, failed: 0 };
export const CACHE_MAX = GFX === 'xlow' ? 14 : GFX === 'low' ? 20 : 28; // 아이패드 메모리 보호: 3D 파일 기억 개수 제한

/** 가볍게: 3D 그림(텍스처)을 작게 줄여 메모리 절약. 아주 가볍게는 울퉁불퉁 그림(노멀맵)도 뺌 */
const shrunk = new WeakSet();
function shrinkTextures(root) {
  root?.traverse(o => { if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (!m) continue;
      if (GFX === 'xlow') for (const k of ['normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) if (m[k]) { m[k] = null; m.needsUpdate = true; }
      for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) { const t = m[k], im = t?.image;
        if (!im || shrunk.has(t) || !(im.width > TEX_MAX || im.height > TEX_MAX)) continue;
        try { const sc = TEX_MAX / Math.max(im.width, im.height), c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(im.width * sc)); c.height = Math.max(1, Math.round(im.height * sc));
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); im.close?.(); t.image = c; t.needsUpdate = true; shrunk.add(t);
        } catch { /* 못 줄이면 그대로 */ } } } });
}
function loadGLTF(url) {
  lastScene.set(url, sceneNo);
  if (!cache.has(url)) {
    cache.set(url, new Promise((res) => {
      const ok = g => { stats.loaded++; if (TEX_MAX) shrinkTextures(g.scene); res(g); }, fail = e => { console.warn('GLB load failed', url, e); stats.failed++; res(null); };
      const packed = packedFile(url); // 온라인: 묶음 파일에서 꺼냄
      if (packed) packed.then(buf => loader.parse(buf, '', ok, fail)).catch(fail);
      else loader.load(encodeURI(url), ok, undefined, fail);
    }));
  }
  return cache.get(url);
}
/** 여러 3D 파일을 한꺼번에 미리 불러오기 (하나씩 기다리면 느림) */
export function preload(urls) { return Promise.all([...new Set(urls.filter(Boolean))].map(loadGLTF)); }
export const kidFiles = () => KID_CHOICES.map(kidFile).filter(Boolean);
/** 새 장면을 만들기 시작할 때 호출 */
export function beginScene() { sceneNo++; }
/** 장면이 다 만들어진 뒤: 지금 장면에서 안 쓰는 오래된 3D 파일부터 메모리에서 지움 */
export async function trimCache(max = CACHE_MAX) {
  if (cache.size <= max) return;
  const old = [...lastScene.entries()].filter(([, n]) => n < sceneNo).sort((a, b) => a[1] - b[1]);
  for (const [url] of old) {
    if (cache.size <= max) break;
    const g = await cache.get(url); cache.delete(url); lastScene.delete(url);
    g?.scene.traverse(o => {
      if (!o.isMesh) return;
      o.geometry?.dispose();
      for (const m of [].concat(o.material)) { if (!m) continue; for (const k of ['map', 'normalMap', 'emissiveMap', 'roughnessMap', 'metalnessMap', 'aoMap']) m[k]?.dispose?.(); m.dispose(); }
    });
  }
}

const clay = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.02, ...extra });

// 불러온 모델을 바닥(y=0)에 세우고 가운데 정렬 + 원하는 높이로 크기 맞추기
function normalize(obj, height, yaw = 0) {
  obj.traverse(o => {
    if (o.isMesh) {
      o.castShadow = true; o.receiveShadow = true;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) {
        if (!m) continue;
        if ('metalness' in m) m.metalness = Math.min(m.metalness ?? 0, 0.05);
        if ('roughness' in m) m.roughness = Math.max(m.roughness ?? 0.6, 0.55);
        if (m.map) m.map.anisotropy = 4;
      }
    }
  });
  obj.rotation.y = yaw;
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const s = size.y > 0.0001 ? height / size.y : 1;
  obj.scale.multiplyScalar(s);
  obj.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(obj);
  const c = b2.getCenter(new THREE.Vector3());
  obj.position.x -= c.x; obj.position.z -= c.z; obj.position.y -= b2.min.y;
  const g = new THREE.Group();
  g.add(obj);
  g.updateMatrixWorld(true);
  const fb = new THREE.Box3().setFromObject(g);
  g.userData.height = fb.max.y;
  g.userData.radius = Math.max(fb.max.x - fb.min.x, fb.max.z - fb.min.z) / 2;
  g.userData.box = fb;
  return g;
}

async function fromFile(url, height, yaw = 0, shareMat = false) {
  const gltf = await loadGLTF(url);
  if (!gltf) return null;
  const sc = gltf.animations?.length ? skeletonClone(gltf.scene) : gltf.scene.clone(true);
  sc.traverse(o => {
    if (!o.isMesh) return;
    o.userData.sharedGeo = true; // 모양 데이터는 기억(캐시)과 같이 씀 → 장면 바꿀 때 지우지 않음
    if (!shareMat) o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone(); // 반투명 처리가 다른 물체에 번지지 않게
    o.castShadow = true; o.receiveShadow = true;
  });
  const g = normalize(sc, height, yaw);
  g.userData.clips = gltf.animations || [];
  g.userData.inner = sc;
  g.userData.fromFile = true;
  return g;
}

export const loadFile = (url, h, yaw = 0) => fromFile(url, h, yaw);

// ---------- 아빠가 만든 마을 소품 (나무·가로등·벤치…) ----------
const propPath = key => { const [vid, n] = key.split('/'); return models(`villages/${vid}/props`).find(f => f.split('/').pop().replace(/\.[^.]+$/, '') === n) || null; };
/** 종류(kind)에 맞는 소품 파일들: 이 마을 것 먼저, 없으면 다른 마을 것 */
export function propFiles(kind, vid) {
  const own = [], other = [];
  for (const [v, map] of Object.entries(PROP_KINDS)) for (const [n, k] of Object.entries(map)) if (k === kind) { const f = propPath(v + '/' + n); if (f) (v === vid ? own : other).push(f); }
  return own.length ? own : (vid === '*' ? other : []);
}
/** 장식 이름(tree, lamp…) → 소품 3D. 없으면 null (그때는 기존 모형) */
export async function decoModel(type, vid, i = 0, scale = 1, anyVillage = false) {
  for (const kind of DECO_TO_KIND[type] || [type]) {
    let list = propFiles(kind, vid); if (!list.length && anyVillage) list = propFiles(kind, '*');
    if (!list.length) continue;
    const g = await fromFile(list[i % list.length], (KIND_HEIGHT[kind] || 2) * scale, 0, true);
    if (g) { g.userData.kind = kind; return g; }
  }
  return null;
}
/** 광장용: 'grass/p03' 처럼 지정한 소품 */
export async function namedProp(key, kind, scale = 1) { const f = propPath(key); return f ? fromFile(f, (KIND_HEIGHT[kind] || 2) * scale, 0, true) : null; }
export const namedPropFile = key => propPath(key);
export const decoFilesFor = (types, vid) => [...new Set(types.flatMap(t => (DECO_TO_KIND[t] || [t]).flatMap(k => propFiles(k, vid))))];

// ---------- 착탄 지점(모자/얼굴/목) ----------
const ray = new THREE.Raycaster();
export function computeAnchors(g) {
  const h = g.userData.height;
  if (!g.userData.fromFile) return Object.assign({ hat: new THREE.Vector3(0, h, 0), face: new THREE.Vector3(0, h * 0.72, 0.3), neck: new THREE.Vector3(0, h * 0.5, 0.25) }, g.userData.anchors || {});
  const b = g.userData.box;
  const a = { hat: new THREE.Vector3(0, h, 0), face: new THREE.Vector3(0, h * 0.72, b.max.z * 0.9), neck: new THREE.Vector3(0, h * 0.5, b.max.z * 0.7), eyes: null };
  const meshes = []; g.traverse(o => o.isMesh && meshes.push(o));
  const hit = (from, dir) => { ray.set(from, dir); ray.far = 50; const r = ray.intersectObjects(meshes, false)[0]; return r ? g.worldToLocal(r.point.clone()) : null; };
  g.updateMatrixWorld(true);
  const W = (x, y, z) => g.localToWorld(new THREE.Vector3(x, y, z));
  const front = new THREE.Vector3(0, 0, -1).transformDirection(g.matrixWorld);
  const down = new THREE.Vector3(0, -1, 0);
  const top = hit(W(0, h * 2, b.max.z * 0.15), down) || hit(W(0, h * 2, 0), down);
  if (top) a.hat.copy(top);
  const f = hit(W(0, h * 0.72, b.max.z + 5), front); if (f) a.face.copy(f);
  const n = hit(W(0, h * 0.5, b.max.z + 5), front); if (n) a.neck.copy(n);
  return a;
}

// ---------- 임시 모형: 펫 ----------
function hashOf(n) { let x = Math.sin(n * 99.13) * 43758.5453; return x - Math.floor(x); }

function placeholderPet(pid, height) {
  const info = petInfo(pid);
  const v = VILLAGE_BY_ID[info.el];
  const h1 = hashOf(pid), h2 = hashOf(pid + 7), h3 = hashOf(pid + 13);
  const base = new THREE.Color(v.color).offsetHSL((h1 - 0.5) * 0.12, -0.05, (h2 - 0.5) * 0.15);
  const light = base.clone().lerp(new THREE.Color('#ffffff'), 0.55);
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const r = 0.5;
  const torso = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), clay(base));
  torso.scale.set(1, 0.85 + h2 * 0.2, 0.95); torso.position.y = r * 0.9; body.add(torso);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(r * 0.62, 20, 14), clay(light));
  belly.position.set(0, r * 0.8, r * 0.48); belly.scale.set(1, 1, 0.45); body.add(belly);
  const head = new THREE.Group(); head.position.set(0, r * 1.85, r * 0.1); body.add(head);
  const hm = new THREE.Mesh(new THREE.SphereGeometry(r * 0.72, 28, 20), clay(base)); head.add(hm);
  const eyeM = clay('#2b2233', { roughness: 0.3 }), shine = clay('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.6 });
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(r * 0.13, 16, 12), eyeM);
    e.position.set(s * r * 0.27, r * 0.08, r * 0.62); e.scale.z = 0.6; head.add(e); eyes.push(e);
    const sh = new THREE.Mesh(new THREE.SphereGeometry(r * 0.045, 8, 8), shine);
    sh.position.set(s * r * 0.27 + r * 0.04, r * 0.14, r * 0.7); head.add(sh);
    const ch = new THREE.Mesh(new THREE.SphereGeometry(r * 0.09, 10, 8), clay('#ff9db3', { transparent: true, opacity: 0.7 }));
    ch.position.set(s * r * 0.45, -r * 0.1, r * 0.52); ch.scale.z = 0.4; head.add(ch);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(r * 0.06, 10, 8), eyeM); nose.position.set(0, -r * 0.05, r * 0.71); head.add(nose);
  const earType = Math.floor(h3 * 4);
  for (const s of [-1, 1]) {
    let ear;
    if (earType === 0) { ear = new THREE.Mesh(new THREE.ConeGeometry(r * 0.2, r * 0.42, 12), clay(base)); ear.position.set(s * r * 0.38, r * 0.62, 0); ear.rotation.z = -s * 0.35; }
    else if (earType === 1) { ear = new THREE.Mesh(new THREE.CapsuleGeometry(r * 0.12, r * 0.6, 6, 10), clay(base)); ear.position.set(s * r * 0.25, r * 0.85, -r * 0.05); ear.rotation.z = -s * 0.15; }
    else if (earType === 2) { ear = new THREE.Mesh(new THREE.SphereGeometry(r * 0.2, 12, 10), clay(base)); ear.position.set(s * r * 0.5, r * 0.5, 0); }
    else { ear = new THREE.Mesh(new THREE.SphereGeometry(r * 0.22, 12, 10), clay(base)); ear.scale.set(0.5, 1.2, 0.8); ear.position.set(s * r * 0.66, r * 0.05, 0); ear.rotation.z = s * 0.5; }
    head.add(ear);
  }
  const tail = new THREE.Mesh(new THREE.SphereGeometry(r * 0.2, 12, 10), clay(light)); tail.position.set(0, r * 0.7, -r * 0.9); body.add(tail);
  const feet = [];
  for (const [x, z] of [[-0.25, 0.25], [0.25, 0.25], [-0.25, -0.25], [0.25, -0.25]]) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(r * 0.17, 12, 10), clay(light)); f.position.set(x * r * 1.6, r * 0.12, z * r * 1.6); f.scale.y = 0.6; body.add(f); feet.push(f);
  }
  const grade = info.grade;
  if (grade === 'mythic') { const band = new THREE.Mesh(new THREE.TorusGeometry(r * 0.66, r * 0.07, 8, 28), clay('#2a1d3d')); band.rotation.x = Math.PI / 2; band.position.y = r * 0.2; head.add(band); }
  if (grade === 'legend' || grade === 'celestial') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.35, r * 0.04, 8, 28), new THREE.MeshBasicMaterial({ color: grade === 'legend' ? '#ffd24a' : '#59c2ff' }));
    ring.rotation.x = Math.PI / 2; ring.position.y = r * 1.05; head.add(ring);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const s = height / (r * 2.6);
  g.scale.setScalar(s);
  const out = new THREE.Group(); out.add(g);
  out.userData = { height, radius: r * s, placeholder: true, eyes, head, feet,
    anchors: { hat: new THREE.Vector3(0, (r * 2.55) * s, r * 0.1 * s), face: new THREE.Vector3(0, r * 1.93 * s, r * 0.78 * s), neck: new THREE.Vector3(0, r * 1.3 * s, r * 0.5 * s) } };
  return out;
}

export function petHeight(pid) {
  const info = petInfo(pid);
  return SIZES.petBase * (info?.size || 1) * (GRADE_BY_ID[info?.grade]?.scale || 1);
}

export async function petModel(pid, opts = {}) {
  const h = (opts.height || petHeight(pid)) * (opts.baby ? 0.55 : 1);
  const yaw = ((F().settings?.petYaw || 0) * Math.PI) / 180;
  let g = null;
  if (M.pets[pid]) g = await fromFile(M.pets[pid], h, yaw);
  if (!g) g = placeholderPet(pid, h);
  g.userData.pid = pid;
  g.userData.anchorsCalc = computeAnchors(g);
  return g;
}

// ---------- 임시 모형: 사람 ----------
export function placeholderKid({ shirt = '#ff8fb8', hair = '#3b2a20', pants = '#4a5a8a', height = SIZES.kid, hat = null, bag = null } = {}) {
  const g = new THREE.Group();
  const u = height / 1.25;
  const skin = clay('#ffd9c0');
  const hips = new THREE.Group(); hips.position.y = 0.45 * u; g.add(hips);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2 * u, 0.25 * u, 6, 14), clay(shirt)); torso.position.y = 0.22 * u; hips.add(torso);
  const headPivot = new THREE.Group(); headPivot.position.y = 0.55 * u; hips.add(headPivot);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22 * u, 24, 18), skin); head.position.y = 0.12 * u; headPivot.add(head);
  const hairM = new THREE.Mesh(new THREE.SphereGeometry(0.235 * u, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.6), clay(hair)); hairM.position.y = 0.14 * u; hairM.rotation.x = -0.25; headPivot.add(hairM);
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.03 * u, 10, 8), clay('#2b2233')); e.position.set(s * 0.08 * u, 0.13 * u, 0.2 * u); headPivot.add(e);
  }
  if (hat) { const hm = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * u, 0.24 * u, 0.12 * u, 18), clay(hat)); hm.position.y = 0.33 * u; headPivot.add(hm); }
  if (bag) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.28 * u, 0.3 * u, 0.14 * u), clay(bag)); b.position.set(0, 0.25 * u, -0.22 * u); hips.add(b); }
  const limbs = {};
  for (const [name, s] of [['armL', -1], ['armR', 1]]) {
    const p = new THREE.Group(); p.position.set(s * 0.25 * u, 0.42 * u, 0); hips.add(p);
    const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.06 * u, 0.22 * u, 4, 8), clay(shirt)); a.position.y = -0.15 * u; p.add(a);
    const hnd = new THREE.Mesh(new THREE.SphereGeometry(0.065 * u, 10, 8), skin); hnd.position.y = -0.3 * u; p.add(hnd);
    limbs[name] = p;
  }
  for (const [name, s] of [['legL', -1], ['legR', 1]]) {
    const p = new THREE.Group(); p.position.set(s * 0.1 * u, 0.02 * u, 0); hips.add(p);
    const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.075 * u, 0.22 * u, 4, 8), clay(pants)); l.position.y = -0.18 * u; p.add(l);
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.085 * u, 10, 8), clay('#ffffff')); f.position.set(0, -0.36 * u, 0.04 * u); f.scale.set(1, 0.6, 1.4); p.add(f);
    limbs[name] = p;
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData = { height, radius: 0.3 * u, placeholder: true, limbs, hips, headPivot };
  return g;
}

const KID_LOOK = {
  seoah: { shirt: '#ff8fb8', hair: '#3b2a20', pants: '#7a5ab8' },
  seobin: { shirt: '#5aa9ff', hair: '#2a1d14', pants: '#3a4a7a' },
  guest: { shirt: '#9be37a', hair: '#6b4a2a', pants: '#4a6a4a' },
};
/** 아이 캐릭터 8명 (남1~4, 여1~4). 서아·서빈이 처음에 직접 고름 */
export const KID_CHOICES = ['b1', 'b2', 'b3', 'b4', 'g1', 'g2', 'g3', 'g4'];
const kidFile = key => models('characters/kids').find(f => f.split('/').pop().replace(/\.[^.]+$/, '') === key);
export const kidImage = key => images('images/kids').find(f => f.split('/').pop().replace(/\.[^.]+$/, '') === key) || null;
export const takenKids = () => ['seoah', 'seobin', 'guest'].map(id => P(id)?.avatar).filter(Boolean);
// ---------- 걷는 동작 (뼈대 없는 3D 사람 모형용) ----------
// 모형을 높이로 나눠서 다리(아래쪽)는 좌우 번갈아 앞뒤로, 팔(옆쪽 가운데 높이)은 반대로 흔듦. 그래픽카드에서 계산해서 가벼움
export function addWalkRig(g) {
  const meshes = []; g.traverse(o => o.isMesh && o.geometry?.attributes?.position && meshes.push(o));
  if (!meshes.length) return;
  const U = { uWalkPhase: { value: 0 }, uWalkAmt: { value: 0 } };
  for (const m of meshes) {
    m.geometry.computeBoundingBox(); const bb = m.geometry.boundingBox;
    const min = { value: bb.min.clone() }, max = { value: bb.max.clone() };
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) {
      mat.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, U, { uBMin: min, uBMax: max });
        sh.vertexShader = 'uniform float uWalkPhase; uniform float uWalkAmt; uniform vec3 uBMin; uniform vec3 uBMax;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          {
            vec3 sz = max(uBMax - uBMin, vec3(1e-4));
            float hN = (transformed.y - uBMin.y) / sz.y;                 // 0 = 발, 1 = 머리
            float xN = (transformed.x - (uBMin.x + uBMax.x) * 0.5) / (sz.x * 0.5);
            float side = clamp(xN * 5.0, -1.0, 1.0);                     // 왼쪽(-1) / 오른쪽(+1)
            float sw = sin(uWalkPhase) * side * uWalkAmt;
            float leg = clamp((0.40 - hN) / 0.40, 0.0, 1.0);             // 엉덩이 0 → 발 1
            transformed.z += sw * leg * sz.y * 0.13;
            transformed.y += max(0.0, sw) * leg * leg * sz.y * 0.045;     // 앞으로 나가는 발은 살짝 들림
            float cx = (uBMin.x + uBMax.x) * 0.5, cz = (uBMin.z + uBMax.z) * 0.5;
            // 팔: 아주 살짝만 (옷이 늘어나지 않게) — 바깥쪽 끝부분만, 다리와 반대로
            float armM = smoothstep(0.66, 0.90, abs(xN)) * smoothstep(0.28, 0.42, hN) * (1.0 - smoothstep(0.62, 0.72, hN));
            transformed.z -= sw * armM * sz.y * 0.035;
            // 상체 비틀기: 어깨가 엉덩이와 반대로 살짝 돌아감 → 팔을 흔드는 느낌 (상체 전체가 같이 돌아서 옷이 안 늘어남)
            float tw = -sin(uWalkPhase) * uWalkAmt * 0.16 * smoothstep(0.40, 0.70, hN);
            vec2 q = vec2(transformed.x - cx, transformed.z - cz);
            transformed.x = cx + q.x * cos(tw) - q.y * sin(tw);
            transformed.z = cz + q.x * sin(tw) + q.y * cos(tw);
          }`);
      };
      mat.customProgramCacheKey = () => 'walkrig';
      mat.needsUpdate = true;
    }
  }
  g.userData.walkRig = U;
}
export async function kidModel(id) {
  const av = P(id)?.avatar;
  const f = (av && kidFile(av)) || models('characters/' + id)[0];
  const yaw = ((F().settings?.charYaw || 0) * Math.PI) / 180;
  if (f) { const g = await fromFile(f, SIZES.kid, yaw); if (g) { addWalkRig(g); return g; } }
  return placeholderKid(KID_LOOK[id] || KID_LOOK.guest);
}
const NPC_LOOK = {
  shopkeeper: { shirt: '#ff9f6b', hair: '#5a3a2a', pants: '#ffffff', height: SIZES.npc * 1.2 },
  explorer: { shirt: '#8a7a4a', hair: '#2a1a10', pants: '#5a4a3a', hat: '#c9a66b', bag: '#7a5a3a', height: SIZES.npc * 1.25 },
  postman: { shirt: '#4a7aff', hair: '#1a1a1a', pants: '#2a3a6a', hat: '#3a5adf', bag: '#b5743a', height: SIZES.npc * 1.2 },
  elder: { shirt: '#b98fd9', hair: '#e8e8e8', pants: '#6a5a8a', height: SIZES.npc * 1.1 },
};
const FRIEND_COLORS = ['#ffcc4d', '#ff6b6b', '#6be0c0', '#c38bff', '#ff9ad5', '#7ad1ff'];
export async function npcModel(kind, i = 0) {
  const yaw = ((F().settings?.charYaw || 0) * Math.PI) / 180;
  if (kind === 'friend') {
    const taken = takenKids();
    const list = [...models('characters/friends'), ...KID_CHOICES.filter(k => !taken.includes(k)).map(kidFile).filter(Boolean)];
    if (list.length) { const g = await fromFile(list[i % list.length], SIZES.kid, yaw); if (g) { addWalkRig(g); return g; } }
    return placeholderKid({ shirt: FRIEND_COLORS[i % 6], hair: ['#2a1d14', '#6b4a2a', '#1a1a1a'][i % 3], pants: '#4a5a7a' });
  }
  const f = models('characters/' + kind)[0];
  if (f) { const g = await fromFile(f, NPC_LOOK[kind].height, yaw); if (g) { addWalkRig(g); return g; } }
  return placeholderKid(NPC_LOOK[kind]);
}

// ---------- 임시 모형: 마을 ----------
export async function fileOr(folder, i, height, makePlaceholder, yaw = 0) {
  const list = models(folder);
  if (list.length) { const g = await fromFile(list[i % list.length], height, yaw); if (g) return g; }
  const g = makePlaceholder();
  if (!g) return null;
  g.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(g);
  g.userData.height = b.max.y; g.userData.radius = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2; g.userData.placeholder = true;
  return g;
}

export function placeholderHouse(color, i = 0, wallColor = null) {
  const g = new THREE.Group();
  const w = 4 + (i % 3) * 0.6, d = 3.6, h = 2.8 + (i % 2) * 0.6;
  const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), clay(wallColor || new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.6)));
  wall.position.y = h / 2; g.add(wall);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 2.2, 4), clay(color)); roof.position.y = h + 1.1; roof.rotation.y = Math.PI / 4; g.add(roof);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1, 1.7, 0.1), clay('#8a5a3a')); door.position.set(0, 0.85, d / 2 + 0.05); g.add(door);
  for (const s of [-1, 1]) { const win = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.1), clay('#bfe8ff', { emissive: '#fff2b0', emissiveIntensity: 0.15 })); win.position.set(s * w * 0.3, h * 0.6, d / 2 + 0.05); g.add(win); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
// 내 집 디자인 8종 기본 모양 (3D 파일이 없을 때). 각 디자인의 특징이 보이게
export function placeholderDesign(id, roof = '#ff6f91', wall = '#fff0f5') {
  const M = (geo, c, x, y, z, extra) => { const m = new THREE.Mesh(geo, clay(c, extra)); m.position.set(x, y, z); return m; };
  const g = new THREE.Group();
  const W = 4.2, D = 3.8, H = 3;
  const body = (c = wall, w = W, h = H, d = D) => { const b = M(new THREE.BoxGeometry(w, h, d), c, 0, h / 2, 0); g.add(b); return b; };
  const door = (c = '#8a5a3a', z = D / 2) => g.add(M(new THREE.BoxGeometry(1, 1.7, 0.12), c, 0, 0.85, z + 0.06));
  const windows = (h = H, z = D / 2) => { for (const s of [-1, 1]) g.add(M(new THREE.BoxGeometry(0.75, 0.75, 0.1), '#bfe8ff', s * 1.25, h * 0.62, z + 0.06, { emissive: '#fff2b0', emissiveIntensity: 0.15 })); };
  const roundRoof = c => { const r = M(new THREE.SphereGeometry(2.7, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), c, 0, H, 0); r.scale.set(1, 0.8, 0.9); g.add(r); return r; };
  const pyramid = (c, y = H, s = 1) => { const r = M(new THREE.ConeGeometry(3.3 * s, 2.2 * s, 4), c, 0, y + 1.1 * s, 0); r.rotation.y = Math.PI / 4; g.add(r); };
  switch (id) {
    case 'fairy': { // 요정성: 둥근 탑 + 뾰족 첨탑들
      body(wall, 3.6, 3.2, 3.2);
      for (const [x, z, h] of [[-2, -1.4, 4.6], [2, -1.4, 4.6], [-2, 1.4, 3.8], [2, 1.4, 3.8], [0, -1.6, 5.6]]) {
        g.add(M(new THREE.CylinderGeometry(0.75, 0.8, h, 16), wall, x, h / 2, z));
        g.add(M(new THREE.ConeGeometry(0.95, 1.9, 16), roof, x, h + 0.95, z));
        g.add(M(new THREE.SphereGeometry(0.16, 10, 8), '#ffd54f', x, h + 2, z, { emissive: '#ffb300', emissiveIntensity: 0.6 }));
      }
      door('#c48bd9', 1.6); windows(3.2, 1.6); break;
    }
    case 'candy': { // 과자집: 생크림 지붕 + 사탕 기둥 + 체리
      body('#d8955a'); pyramid('#8a4a2a');
      for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; g.add(M(new THREE.SphereGeometry(0.42, 12, 10), '#ffffff', Math.cos(a) * 2.2, H + 0.15, Math.sin(a) * 2)); }
      g.add(M(new THREE.SphereGeometry(0.35, 12, 10), '#ff2e4c', 0, H + 2.4, 0));
      for (const s of [-1, 1]) { const c = M(new THREE.CylinderGeometry(0.2, 0.2, H, 12), '#ffffff', s * 2.3, H / 2, D / 2 + 0.2); g.add(c); for (let k = 0; k < 4; k++) { const _m = M(new THREE.TorusGeometry(0.21, 0.06, 6, 14), '#ff4d6d', s * 2.3, 0.4 + k * 0.7, D / 2 + 0.2); _m.rotation.x = Math.PI / 2; g.add(_m); } }
      for (let k = 0; k < 5; k++) g.add(M(new THREE.SphereGeometry(0.15, 8, 6), ['#ff6b6b', '#6bd0ff', '#ffe066', '#9be37a', '#c38bff'][k], -1.6 + k * 0.8, H - 0.2, D / 2 + 0.1));
      door('#ff8fb8'); windows(); break;
    }
    case 'ninja': { // 닌자성: 두 단 기와 지붕
      body('#3d3a44', W, 2.6, D);
      const tier = (y, w, c) => { const r = M(new THREE.ConeGeometry(w, 1.2, 4), c, 0, y, 0); r.rotation.y = Math.PI / 4; r.scale.set(1, 1, 0.8); g.add(r); };
      tier(3.1, 3.6, '#22252e'); g.add(M(new THREE.BoxGeometry(2.6, 1.4, 2.3), '#ece3d0', 0, 4.2, 0)); tier(5.3, 2.5, '#22252e');
      g.add(M(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 6), '#333', 0, 6.4, 0)); g.add(M(new THREE.BoxGeometry(0.6, 0.35, 0.02), '#d32f2f', 0.3, 6.9, 0));
      door('#5a3a2a'); windows(2.6); break;
    }
    case 'bunny': { // 토끼집: 둥근 지붕 + 긴 토끼 귀 + 당근
      body(wall); roundRoof('#ffcf9e');
      for (const s of [-1, 1]) { const e = M(new THREE.CapsuleGeometry(0.42, 2.2, 8, 14), '#fff4e6', s * 0.9, H + 3, 0); e.rotation.z = s * -0.15; g.add(e); const inner = M(new THREE.CapsuleGeometry(0.22, 1.8, 6, 10), '#ffb3c6', s * 0.9, H + 3, 0.25); inner.rotation.z = s * -0.15; g.add(inner); }
      const c = M(new THREE.ConeGeometry(0.3, 1.2, 10), '#ff8a3d', 1.7, H + 1.3, 0.8); c.rotation.z = Math.PI * 0.85; g.add(c);
      door('#a8743f'); windows(); break;
    }
    case 'puppy': { // 강아지집: 둥근 지붕 + 처진 귀 + 뼈다귀
      body('#fff1dc'); roundRoof('#e0a060');
      for (const s of [-1, 1]) { const e = M(new THREE.SphereGeometry(1, 16, 12), '#9a6235', s * 2.7, H + 0.3, 0.3); e.scale.set(0.45, 1.3, 0.8); e.rotation.z = s * 0.3; g.add(e); }
      { const _m = M(new THREE.CapsuleGeometry(0.15, 1, 6, 10), '#ffffff', 0, H + 0.6, D / 2 + 0.3); _m.rotation.z = Math.PI / 2; g.add(_m); }
      for (const s of [-1, 1]) for (const t of [-1, 1]) g.add(M(new THREE.SphereGeometry(0.2, 10, 8), '#ffffff', s * 0.65, H + 0.6 + t * 0.12, D / 2 + 0.3));
      door('#a8743f'); windows(); break;
    }
    case 'cat': { // 고양이집: 둥근 몸 + 뾰족 고양이 귀 + 수염
      const b = M(new THREE.SphereGeometry(2.6, 28, 20), '#ffc2d6', 0, 2.1, 0); b.scale.set(1, 0.85, 0.9); g.add(b);
      for (const s of [-1, 1]) { const e = M(new THREE.ConeGeometry(0.75, 1.5, 4), '#ff8fb8', s * 1.4, 4.2, 0); e.rotation.z = s * -0.35; g.add(e); { const _m = M(new THREE.ConeGeometry(0.4, 0.9, 4), '#fff0f5', s * 1.38, 4.05, 0.25); _m.rotation.z = s * -0.35; g.add(_m); } }
      for (const s of [-1, 1]) for (const k of [0, 1]) { const w = M(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 4), '#6a4a5a', s * 1.6, 2.6 + k * 0.25, 2.05); w.rotation.z = Math.PI / 2 + s * (k ? 0.15 : -0.1); g.add(w); }
      { const _m = M(new THREE.TorusGeometry(2.2, 0.15, 8, 30, Math.PI), '#c97aa0', 0, 0.5, 0); _m.rotation.y = Math.PI; g.add(_m); }
      door('#d0608e', 1.9); break;
    }
    case 'dragon': { // 드래곤집: 비늘 지붕 + 날개 + 뿔
      body('#e9d8c4'); pyramid('#c0392b');
      for (const s of [-1, 1]) {
        const wing = new THREE.Shape(); wing.moveTo(0, 0); wing.lineTo(2.6, 1.8); wing.lineTo(2.2, 0.6); wing.lineTo(3, 0.3); wing.lineTo(1.8, -0.4); wing.lineTo(0, -0.6);
        const wm = new THREE.Mesh(new THREE.ShapeGeometry(wing), clay('#e74c3c', { side: THREE.DoubleSide })); wm.position.set(s * 2.1, H + 0.4, -0.6); wm.scale.x = s; wm.rotation.y = s * -0.4; g.add(wm);
        { const _m = M(new THREE.ConeGeometry(0.22, 0.9, 8), '#f5d76e', s * 0.5, H + 2.4, 0.3); _m.rotation.z = s * -0.4; g.add(_m); }
      }
      g.add(M(new THREE.SphereGeometry(0.5, 16, 12), '#c0392b', 0, H + 2.2, 0.7));
      door('#7a2a1a'); windows(); break;
    }
    default: body(wall); pyramid(roof); door(); windows();
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
export const designFile = id => models('myhouse/exterior').find(f => f.split('/').pop().replace(/\.[^.]+$/, '') === id) || null;
export function placeholderTree(color, i = 0) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.4, 10), clay('#9a6a44')); trunk.position.y = 0.7; g.add(trunk);
  const leafC = new THREE.Color(color).lerp(new THREE.Color('#5fbf5f'), 0.55);
  const n = 2 + (i % 2);
  for (let k = 0; k < n; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(1 - k * 0.2, 18, 14), clay(leafC)); b.position.set((k - 1) * 0.35, 1.9 + k * 0.55, (k % 2) * 0.2); g.add(b); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
export function placeholderBush(color) {
  const g = new THREE.Group();
  const c = new THREE.Color(color).lerp(new THREE.Color('#6fcf6f'), 0.6);
  for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.55 + (k % 2) * 0.15, 14, 10), clay(c)); b.position.set(Math.cos(k * 1.7) * 0.5, 0.45, Math.sin(k * 1.7) * 0.5); g.add(b); }
  return g;
}
export function placeholderRock(color) {
  const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.8, 0), clay(new THREE.Color(color).lerp(new THREE.Color('#9a9a9a'), 0.6), { flatShading: true }));
  m.position.y = 0.5; m.scale.y = 0.75; const g = new THREE.Group(); g.add(m); m.castShadow = true; return g;
}
export function placeholderFountain(color) {
  const g = new THREE.Group();
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.6, 0.6, 32), clay('#e9e2d6')); basin.position.y = 0.3; g.add(basin);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.15, 0.1, 32), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.25, transparent: true, opacity: 0.85, roughness: 0.2 })); water.position.y = 0.58; g.add(water);
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 1.6, 16), clay('#e9e2d6')); pillar.position.y = 1.2; g.add(pillar);
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.9, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), clay('#e9e2d6', { side: THREE.DoubleSide })); bowl.position.y = 2.2; g.add(bowl);
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 12), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.4, transparent: true, opacity: 0.8 })); top.position.y = 2.5; g.add(top);
  g.userData.water = top;
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
export function placeholderPortal(color) {
  const g = new THREE.Group();
  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.35, 12, 32, Math.PI), clay('#d9cbb8')); arch.position.y = 1.6; g.add(arch);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 1.6, 12), clay('#d9cbb8')); p.position.set(s * 1.6, 0.8, 0); g.add(p); }
  const swirl = new THREE.Mesh(new THREE.CircleGeometry(1.4, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, side: THREE.DoubleSide })); swirl.position.y = 1.55; g.add(swirl);
  g.userData.swirl = swirl;
  return g;
}
export function placeholderEgg(color, big = false, kind = 'element') {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(0.5, 28, 20); geo.scale(1, 1.3, 1);
  const c = kind === 'ninja' ? '#3a2d52' : kind === 'celestial' ? '#5ab8ff' : kind === 'dream' ? '#b7a6ff' : big ? '#fff3c4' : color;
  const m = new THREE.Mesh(geo, clay(c, kind === 'dream' || kind === 'celestial' ? { emissive: c, emissiveIntensity: 0.25 } : {}));
  m.position.y = 0.65; g.add(m);
  const spots = new THREE.MeshStandardMaterial({ color: kind === 'ninja' ? '#c33' : '#ffffff', roughness: 0.6 });
  for (let k = 0; k < 6; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), spots); const a = k * 1.05, y = 0.4 + (k % 3) * 0.3; s.position.set(Math.cos(a) * 0.47, y, Math.sin(a) * 0.47); s.scale.set(1, 1, 0.3); s.lookAt(0, y, 0); g.add(s); }
  if (kind === 'ninja') { const band = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.06, 8, 24), clay('#c33')); band.rotation.x = Math.PI / 2; band.position.y = 0.85; g.add(band); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData.body = m;
  return g;
}
export async function eggModel(egg, height = SIZES.egg) {
  const folder = egg.big ? 'eggs/big' : egg.kind === 'element' || egg.kind === 'rainbow' || egg.kind === 'treasure' ? 'eggs/' + egg.el : 'eggs/' + egg.kind;
  return fileOr(folder, 0, height, () => { const g = placeholderEgg(VILLAGE_BY_ID[egg.el]?.color || '#ffffff', egg.big, egg.kind); g.scale.setScalar(height / 1.3); return g; });
}
export function placeholderNest() {
  const g = new THREE.Group();
  const n = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.4, 10, 28), clay('#e8b84a')); n.rotation.x = Math.PI / 2; n.position.y = 0.3; g.add(n);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.15, 24), clay('#d9a63a')); base.position.y = 0.1; g.add(base);
  return g;
}
export function placeholderBoard() {
  const g = new THREE.Group();
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.8, 8), clay('#8a5a3a')); p.position.set(s * 0.7, 0.9, 0); g.add(p); }
  const b = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.1, 0.12), clay('#c9925a')); b.position.y = 1.4; g.add(b);
  for (let k = 0; k < 3; k++) { const n = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.45, 0.02), clay(['#fff7c2', '#ffd6e8', '#d6f0ff'][k])); n.position.set(-0.5 + k * 0.5, 1.4, 0.07); n.rotation.z = (k - 1) * 0.08; g.add(n); }
  return g;
}
export function placeholderChair(color) {
  const g = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 0.9), clay(color)); seat.position.y = 0.5; g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.15), clay(color)); back.position.set(0, 0.95, -0.38); g.add(back);
  for (const [x, z] of [[-.35, -.35], [.35, -.35], [-.35, .35], [.35, .35]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), clay('#8a5a3a')); l.position.set(x, 0.25, z); g.add(l); }
  return g;
}
export function placeholderTable(color) {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.12, 24), clay(color)); top.position.y = 0.75; g.add(top);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.25, 0.75, 10), clay('#8a5a3a')); leg.position.y = 0.37; g.add(leg);
  return g;
}

// 바닥 무늬 (이미지 없이 코드로)
export function groundTexture(base, path) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  const col = new THREE.Color(base);
  for (let i = 0; i < 900; i++) {
    const t = col.clone().offsetHSL(0, 0, (Math.random() - 0.5) * 0.08);
    x.fillStyle = '#' + t.getHexString(); x.globalAlpha = 0.5;
    const r = 1 + Math.random() * 4; x.beginPath(); x.arc(Math.random() * 256, Math.random() * 256, r, 0, 7); x.fill();
  }
  x.globalAlpha = 0.25; x.fillStyle = path;
  for (let i = 0; i < 40; i++) { x.beginPath(); x.arc(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 3, 0, 7); x.fill(); }
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 글씨/이모지 말풍선 스프라이트
export function textSprite(text, { size = 0.6, bg = 'rgba(255,255,255,0.95)', color = '#4a3a5a', font = 'bold 44px "Baloo 2", system-ui, sans-serif', pad = 24, emoji = false } = {}) {
  const c = document.createElement('canvas'); const x = c.getContext('2d');
  x.font = font; const w = Math.ceil(x.measureText(text).width) + pad * 2; const h = 72 + pad;
  c.width = w; c.height = h + (emoji ? 0 : 18);
  x.font = font;
  if (bg) {
    x.fillStyle = bg; x.strokeStyle = 'rgba(120,90,140,0.25)'; x.lineWidth = 4;
    const r = 30; x.beginPath(); x.roundRect(2, 2, w - 4, h - 4, r); x.fill(); x.stroke();
    if (!emoji) { x.beginPath(); x.moveTo(w / 2 - 14, h - 4); x.lineTo(w / 2, h + 14); x.lineTo(w / 2 + 14, h - 4); x.fill(); }
  }
  x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h / 2 + 2);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sp.scale.set(size * (c.width / c.height), size, 1); sp.renderOrder = 10;
  return sp;
}
