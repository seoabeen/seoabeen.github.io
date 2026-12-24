// 화면 그리기(렌더러), 조명, 장면 전환
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GFX, FOG, SHOW_FPS } from './gfx.js?v=12250825';

export const engine = {
  renderer: null, current: null, clock: new THREE.Clock(), env: null, time: 0,

  init(canvas) {
    // 화질: 예쁘게(그대로) · 보통(해상도↓, 단순 그림자) · 가볍게(해상도↓↓, 그림자·매끈처리 끔)
    const r = new THREE.WebGLRenderer({ canvas, antialias: GFX === 'high', alpha: true, preserveDrawingBuffer: true, powerPreference: GFX === 'high' ? 'default' : 'high-performance' });
    const dpr = window.devicePixelRatio || 1;
    r.setPixelRatio(GFX === 'high' ? Math.min(dpr, 1.6) : GFX === 'mid' ? Math.min(dpr, 1.1) : GFX === 'low' ? Math.min(dpr, 1) * 0.75 : Math.min(dpr, 1) * 0.55);
    r.setSize(innerWidth, innerHeight);
    r.shadowMap.enabled = GFX !== 'low'; r.shadowMap.type = GFX === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    r.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer = r;
    // 3D 변환 모델이 시커멓게 보이지 않도록 주변 반사광(환경광) 설정
    const pm = new THREE.PMREMGenerator(r);
    this.env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    window.addEventListener('resize', () => this.resize());
    // 아주 가볍게: 1초에 30번만 그림 / FPS 표시(아빠 확인용)
    const cap = GFX === 'xlow' ? 1000 / 30 - 2 : 0; let lastDraw = 0, frames = 0, fpsT = performance.now(), fpsEl = null;
    if (SHOW_FPS) { fpsEl = document.createElement('div'); fpsEl.id = 'fps-meter'; document.body.appendChild(fpsEl); }
    const loop = (now = performance.now()) => {
      requestAnimationFrame(loop);
      if (cap && now - lastDraw < cap) return;
      lastDraw = now;
      if (fpsEl) { frames++; if (now - fpsT >= 1000) { const f = Math.round(frames * 1000 / (now - fpsT)); fpsEl.textContent = `FPS ${f} · ${GFX}`; fpsEl.className = f < 20 ? 'bad' : f < 40 ? 'mid' : ''; frames = 0; fpsT = now; } }
      const dt = Math.min(0.05, this.clock.getDelta());
      this.time += dt;
      const c = this.current;
      if (c && !this.paused) {
        // 한 부분에서 오류가 나도 화면이 멈추지 않게: 오류는 기록만 하고 그리기는 계속
        try { c.update?.(dt, this.time); } catch (e) { reportError(e); }
        try { r.render(c.scene, c.camera); } catch (e) { reportError(e); }
      } // 불러오는 동안은 멈춤(로딩 화면이 가림) → 더 빨리 불러옴
    };
    loop();
  },

  resize() {
    this.renderer.setSize(innerWidth, innerHeight);
    const c = this.current?.camera;
    if (c) { c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); }
  },

  set(sceneObj, disposeOld = true) {
    const old = this.current;
    this.current = sceneObj;
    if (sceneObj?.camera) { sceneObj.camera.aspect = innerWidth / innerHeight; sceneObj.camera.updateProjectionMatrix(); }
    if (old && old !== sceneObj) { old.onLeave?.(); if (disposeOld) old.dispose?.(); }
    sceneObj?.onEnter?.();
  },

  makeScene({ sky = '#bfe6ff', fog = true, bgTransparent = false } = {}) {
    const scene = new THREE.Scene();
    if (!bgTransparent) scene.background = new THREE.Color(sky);
    if (fog && !bgTransparent) scene.fog = new THREE.Fog(sky, FOG[0], FOG[1]);
    scene.environment = this.env;
    scene.environmentIntensity = 0.55;
    const hemi = new THREE.HemisphereLight('#ffffff', '#b9a68f', 1.1); scene.add(hemi);
    const sun = new THREE.DirectionalLight('#fff4e0', 1.9);
    sun.position.set(12, 20, 8); sun.castShadow = GFX !== 'low';
    sun.shadow.mapSize.set(GFX === 'high' ? 1024 : 512, GFX === 'high' ? 1024 : 512);
    const s = sun.shadow.camera; s.left = -22; s.right = 22; s.top = 22; s.bottom = -22; s.near = 1; s.far = 70;
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
    scene.add(sun, sun.target);
    const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, GFX === 'xlow' && fog && !bgTransparent ? FOG[1] + 12 : 200);
    return { scene, camera, sun, hemi };
  },

  pick(x, y, camera, objects) {
    const rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1), camera);
    return rc.intersectObjects(objects, true)[0] || null;
  },

  toScreen(v3, camera) {
    const p = v3.clone().project(camera);
    return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight, visible: p.z < 1 };
  },

  snapshot(type = 'image/jpeg') { return this.renderer.domElement.toDataURL(type, 0.8); }, // 배경 그림과 합칠 때는 png (투명 부분이 검게 되지 않게)
};

// 오류 기록: 같은 오류는 한 번만 알리고, 최근 10개를 저장 (아빠가 설정에서 볼 수 있게)
const seenErr = new Set();
export function reportError(e, toast = true) {
  const msg = (e?.message || String(e)).slice(0, 160), where = (e?.stack || '').split('\n').slice(1, 3).map(x => x.trim().replace(/^at /, '').replace(/https?:\/\/[^/]+\//, '').replace(/\?v=\d+/, '')).join(' ← ');
  if (seenErr.has(msg)) return; seenErr.add(msg);
  console.error(e);
  try { const k = 'seoabeen.errlog', a = JSON.parse(localStorage.getItem(k) || '[]'); a.push({ t: new Date().toISOString().slice(5, 16), msg, where }); localStorage.setItem(k, JSON.stringify(a.slice(-10))); } catch {}
  if (toast) window.__app?.ui?.toast?.('⚠️ ' + msg, 6000);
}
window.addEventListener('error', ev => reportError(ev.error || ev.message, false));
window.addEventListener('unhandledrejection', ev => reportError(ev.reason, false));

export function disposeScene(scene) {
  scene.traverse(o => {
    if (o.isMesh || o.isSprite) {
      if (o.userData.sharedGeo) return;
      o.geometry?.dispose?.();
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach(m => { if (m?.map && m.map.isCanvasTexture) m.map.dispose(); });
    }
  });
}
