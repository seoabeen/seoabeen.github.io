// 마을별 놀이: 🌙 밤 가로등 켜기 · ✨ 빛 프리즘 잇기 · 💧 물총 과녁 · ⚡ 네온 트랙 · 🔥 용암 징검다리
import * as THREE from 'three';
import { LANG, t } from './strings.js?v=12100123';
import { today } from './save.js?v=12100123';
import { me, save, addSnack, randomSnack } from './game.js?v=12100123';
import { SNACKS } from './config.js?v=12100123';
import * as A from './assets.js?v=12100123';
import { sfx } from './audio.js?v=12100123';
import { app } from './app.js?v=12100123';
import { engine } from './engine.js?v=12100123';
import { pf, seeded, billboard } from './fun.js?v=12100123';
import { model, wideSpot, holdTool } from './grass.js?v=12100123';
import { loadTiles, TILE_SETS } from './data/tiles.js?v=12100123';

const L = (ko, en) => (LANG === 'ko' ? ko : en);
/** 하루 횟수: key 별로 n번 */
function daily(key, max) {
  const f = pf(), d = today(); f.day2 ||= {};
  if (f.day2[key]?.d !== d) f.day2[key] = { d, n: 0 };
  return { left: max - f.day2[key].n, use() { f.day2[key].n++; save(); return max - f.day2[key].n; } };
}
function banner() { const b = Object.assign(document.createElement('div'), { className: 'race-say3d' }); document.body.append(b); return b; }
function reward(v, dust, snackN = 0, where) {
  me().dust += dust; let s = '';
  for (let i = 0; i < snackN; i++) { const k = randomSnack(); addSnack(k, 1); s += SNACKS[k].emoji; }
  save(); app.ui.refreshHud();
  if (where) v.effects.burst('🎉', where.clone().setY(1.6), 16, 0.5);
  sfx.hatch('legend');
  return `✨${dust}${s ? ' ' + s : ''}`;
}
const glowTex = (() => { let tx; return () => { if (tx) return tx; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return (tx = new THREE.CanvasTexture(c)); }; })();
function glow(color, size) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); s.scale.setScalar(size); return s; }

export async function addVillageFun(v) {
  const vid = v.vid;
  if (vid === 'night') return addLanterns(v);
  if (vid === 'light') return addPrism(v);
  if (vid === 'water') return addWaterGun(v);
  if (vid === 'electric') return addNeonTrack(v);
  if (vid === 'fire') return addLavaHop(v);
  if (vid === 'sky') return addUpdraft(v);
  return null;
}

// ---------- 🌙 밤마을: 꺼진 가로등 5개를 찾아 불 켜기 → 모두 켜면 오로라 ----------
async function addLanterns(v) {
  const rnd = seeded('lamps' + v.vid), lamps = [];
  let lit = 0, aurora = null, auroraT = 0;
  for (let i = 0; i < 5; i++) {
    const sp = wideSpot(v, rnd, 1.2, 6 + i * 4);
    const m = await model('lantern', 0, 2.6); if (!m) continue;
    const mats = [];
    m.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); mats.push({ m: o.material, c: o.material.color?.clone(), e: o.material.emissive?.clone(), ei: o.material.emissiveIntensity }); o.material.color?.multiplyScalar(0.35); if (o.material.emissive) o.material.emissive.set(0); } });
    await v.place(m, sp.x, sp.z, { collide: 0.4 });
    const gl = glow('#ffd36b', 2.4); gl.position.set(sp.x, 2.4, sp.z); gl.visible = false; v.scene.add(gl);
    const L1 = { sp, m, mats, gl, on: false };
    L1.it = v.addInteract({ pos: sp.clone().add(new THREE.Vector3(0, 0, 0.9)), r: 1.9, radar: true, label: '🏮 ' + L('가로등 불 켜기', 'Light the lamp'), use: () => {
      if (L1.on) return; L1.on = true; lit++; v.removeInteract(L1.it);
      for (const x of mats) { if (x.c) x.m.color.copy(x.c); if (x.m.emissive) { x.m.emissive.set('#ffcf6b'); x.m.emissiveIntensity = 0.9; } }
      gl.visible = true; sfx.coin(); v.effects.sparkle(sp.clone().setY(2.3), 10);
      if (lit < lamps.length) app.ui.toast(`🏮 ${lit}/${lamps.length} ` + L('불이 켜졌어요! 다른 가로등도 찾아봐요.', 'lit! Find the other lamps.'), 2400);
      else finish();
    } });
    lamps.push(L1);
  }
  if (!lamps.length) return null;
  v.label?.('🏮 ' + L('꺼진 가로등 5개를 찾아요!', 'Find 5 dark lamps!'), lamps[0].sp, 3.4, 0.45);
  const finish = () => {
    // 오로라: 하늘에 넘실대는 빛 커튼
    aurora = new THREE.Group();
    const cols = ['#7dffb0', '#7fd4ff', '#d18cff'];
    for (let k = 0; k < 3; k++) {
      const geo = new THREE.PlaneGeometry(90, 14, 60, 1);
      const ac = document.createElement('canvas'); ac.width = 64; ac.height = 64; const ag = ac.getContext('2d');
      const gy = ag.createLinearGradient(0, 0, 0, 64); gy.addColorStop(0, '#000'); gy.addColorStop(0.55, '#fff'); gy.addColorStop(1, '#000'); ag.fillStyle = gy; ag.fillRect(0, 0, 64, 64);
      ag.globalCompositeOperation = 'multiply'; const gx = ag.createLinearGradient(0, 0, 64, 0); gx.addColorStop(0, '#000'); gx.addColorStop(0.2, '#fff'); gx.addColorStop(0.8, '#fff'); gx.addColorStop(1, '#000'); ag.fillStyle = gx; ag.fillRect(0, 0, 64, 64);
      const mat = new THREE.MeshBasicMaterial({ color: cols[k], alphaMap: new THREE.CanvasTexture(ac), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
      const m = new THREE.Mesh(geo, mat); m.position.set(v.center.x, 26 + k * 4, v.center.z - 30 - k * 6); m.userData.base = geo.attributes.position.array.slice(); aurora.add(m);
    }
    v.scene.add(aurora); auroraT = 0;
    const dl = daily('lamps', 1);
    if (dl.left > 0) { dl.use(); app.ui.toast('🌌 ' + L('모든 가로등이 켜졌어요! 오로라가 펼쳐져요! ', 'All lamps lit! An aurora appears! ') + reward(v, 40, 2, v.kids[0]?.pos), 4500); }
    else app.ui.toast('🌌 ' + L('오로라가 펼쳐져요! (오늘 선물은 이미 받았어요)', 'An aurora! (Today\'s prize already claimed)'), 3500);
    for (let i = 0; i < 6; i++) setTimeout(() => v.effects.burst(['🎆', '🎇', '✨'][i % 3], v.kids[0].pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 8, 6 + Math.random() * 3, -4)), 14, 0.6), i * 450);
  };
  return (dt, time) => {
    for (const l of lamps) if (l.on) l.gl.material.opacity = 0.75 + Math.sin(time * 3 + l.sp.x) * 0.2;
    if (aurora) {
      auroraT += dt;
      aurora.children.forEach((m, k) => {
        m.material.opacity = Math.min(0.6, auroraT * 0.15);
        const p = m.geometry.attributes.position, b = m.userData.base;
        for (let i = 0; i < p.count; i++) { const x = b[i * 3]; p.array[i * 3 + 2] = Math.sin(x * 0.08 + time * 0.6 + k) * 4; p.array[i * 3 + 1] = b[i * 3 + 1] + Math.sin(x * 0.05 + time * 0.4 + k * 2) * 2; }
        p.needsUpdate = true;
      });
    }
  };
}

// ---------- ✨ 빛마을: 무지개 프리즘 빛 잇기 (반짝이는 순서 기억해서 기둥 찾아가기) ----------
async function addPrism(v) {
  const rnd = seeded('prism' + v.vid), C = wideSpot(v, rnd, 5, 7);
  const COLS = ['#ff6b6b', '#ffb347', '#ffe066', '#6bdc8b', '#6bb8ff'];
  const pillars = [];
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 - Math.PI / 2, p = C.clone().add(new THREE.Vector3(Math.cos(a) * 4, 0, Math.sin(a) * 4));
    const m = await model('crystal_pillar', 0, 2.2); if (!m) continue;
    const mats = []; m.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color?.lerp(new THREE.Color(COLS[i]), 0.45); o.material.emissive = new THREE.Color(COLS[i]); o.material.emissiveIntensity = 0.05; mats.push(o.material); } });
    await v.place(m, p.x, p.z, { collide: 0.45 });
    const gl = glow(COLS[i], 3); gl.position.set(p.x, 1.4, p.z); gl.material.opacity = 0; v.scene.add(gl);
    pillars.push({ p, m, mats, gl, k: 0 });
  }
  if (pillars.length < 5) return null; // 3D를 못 읽었으면 놀이를 놓지 않음
  const pad = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: '#fff3a0', transparent: true, opacity: 0.8 }));
  pad.rotation.x = -Math.PI / 2; pad.position.copy(C).setY(0.04); v.scene.add(pad);
  v.label('🌈 ' + L('프리즘 빛 잇기', 'Prism Light Path'), C, 2.4, 0.5);
  const beams = new THREE.Group(); v.scene.add(beams);
  const flash = (i, on = 1) => { const P = pillars[i]; P.k = on; sfx.tap?.(i + 1); };
  const beam = (a, b, col) => {
    const pa = pillars[a].p.clone().setY(1.5), pb = pillars[b].p.clone().setY(1.5), len = pa.distanceTo(pb);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, len, 8), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.copy(pa).lerp(pb, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pb.clone().sub(pa).normalize()); beams.add(m);
  };
  const g = { on: false, round: 0, seq: [], step: 0, phase: 'idle', t: 0, near: -1 };
  let hud = null;
  const newRound = () => {
    g.round++; g.seq = []; for (let i = 0; i < g.round + 2; i++) { let n; do n = Math.floor(Math.random() * pillars.length); while (n === g.seq[i - 1]); g.seq.push(n); }
    g.step = 0; g.phase = 'show'; g.t = -0.8; beams.clear();
    hud.textContent = t(L('{r}단계: 반짝이는 순서를 잘 봐요! 👀', 'Round {r}: watch the order! 👀'), { r: g.round });
  };
  const replay = () => { g.step = 0; g.phase = 'show'; g.t = -0.8; beams.clear(); hud.textContent = L('괜찮아요! 다시 한 번 볼까요? 👀', "That's okay! Watch again 👀"); };
  v.addInteract({ pos: C, r: 1.5, label: '🌈 ' + L('빛 잇기 시작', 'Start the light path'), use: () => {
    if (g.on) return;
    const dl = daily('prism', 3);
    if (dl.left <= 0) { app.ui.toast('🌈 ' + L('오늘 빛 잇기는 끝! 내일 또 해요.', 'No more light paths today!'), 2800); return; }
    dl.use(); g.on = true; g.round = 0; hud = banner(); newRound(); sfx.button();
  } });
  const win = () => {
    g.on = false; g.phase = 'idle'; hud.remove(); hud = null;
    const msg = reward(v, 40, 1, C);
    v.effects.burst('🌈', C.clone().setY(2), 20, 0.6);
    app.ui.toast('🌈 ' + L('무지개 빛이 다 이어졌어요! 보물 상자 도착! ', 'The rainbow is complete! Treasure! ') + msg, 4000);
    setTimeout(() => beams.clear(), 4000);
  };
  return (dt, time) => {
    pad.material.opacity = 0.5 + Math.sin(time * 4) * 0.3;
    for (const P of pillars) { P.k = Math.max(0, P.k - dt * 1.6); for (const m of P.mats) m.emissiveIntensity = 0.05 + P.k * 1.2; P.gl.material.opacity = P.k * 0.9; P.m.scale.setScalar(1 + P.k * 0.08); }
    if (!g.on) return;
    g.t += dt;
    if (g.phase === 'show') {
      const i = Math.floor(g.t / 0.85);
      if (g.t >= 0 && i < g.seq.length && i !== g.lastShow) { g.lastShow = i; flash(g.seq[i]); }
      if (i >= g.seq.length) { g.phase = 'input'; g.lastShow = -1; hud.textContent = L('이제 같은 순서로 기둥에 다가가요! 🏃', 'Now walk to the pillars in that order! 🏃'); }
      return;
    }
    // 입력: 기둥에 가까이 가면 "닿음"
    let near = -1;
    for (const kid of v.kids) pillars.forEach((P, i) => { if (Math.hypot(kid.pos.x - P.p.x, kid.pos.z - P.p.z) < 1.5) near = i; });
    if (near !== g.near) {
      g.near = near;
      if (near >= 0) {
        flash(near);
        if (near === g.seq[g.step]) {
          if (g.step > 0) beam(g.seq[g.step - 1], near, ['#ff6b6b', '#ffb347', '#ffe066', '#6bdc8b', '#6bb8ff', '#b78cff'][g.step % 6]);
          g.step++;
          hud.textContent = `🌈 ${g.step}/${g.seq.length}`;
          if (g.step >= g.seq.length) { sfx.coin(); if (g.round >= 3) win(); else setTimeout(() => g.on && newRound(), 1200); g.phase = 'wait'; }
        } else { sfx.error?.(); replay(); }
      }
    }
  };
}

// ---------- 💧 물마을: 물총 과녁 맞히기 (뿅 튀어나온 오리·조개를 눌러서 쏘기) ----------
async function addWaterGun(v) {
  const rnd = seeded('gun' + v.vid);
  const arc = (C, i) => { const a = -0.7 + i * 0.35; return C.clone().add(new THREE.Vector3(Math.sin(a) * 6.5, 0, -Math.cos(a) * 6.5)); };
  const C = wideSpot(v, rnd, 2, 7, p => [0, 1, 2, 3, 4].every(i => { const q = arc(p, i); return v.free(q.x, q.z, 0.8); }) && v.free(p.x, p.z - 3.2, 2.5));
  const stand = C.clone(), slots = [];
  for (let i = 0; i < 5; i++) {
    const p = arc(C, i);
    const duck = i % 2 === 0;
    const m = await model(duck ? 'target_duck' : 'target_shell', 0, 1.1); if (!m) continue;
    const holder = new THREE.Group(); holder.position.copy(p); holder.add(m); m.rotation.y = Math.atan2(C.x - p.x, C.z - p.z); m.position.y = -1.3; v.scene.add(holder);
    slots.push({ p, m, duck, up: 0, t: 0 });
  }
  if (!slots.length) return null;
  const pad = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: '#7fd4ff', transparent: true, opacity: 0.8 }));
  pad.rotation.x = -Math.PI / 2; pad.position.copy(stand).setY(0.04); v.scene.add(pad);
  const sign = billboard('tool_watergun', 1); sign.position.copy(stand).setY(2.2); v.scene.add(sign);
  v.label('💦 ' + L('물총 과녁 놀이', 'Water Gun Targets'), stand, 2.9, 0.5);
  const g = { on: false, t: 0, score: 0, next: 0 }; let hud = null;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const shootAt = (s) => {
    const kid = v.kids[0]; kid.face?.(s.p);
    // 물줄기: 물방울이 날아감
    const from = kid.pos.clone().setY(1), to = s.p.clone().setY(0.7);
    for (let k = 0; k < 6; k++) setTimeout(() => v.effects.spawn('💧', from.clone().lerp(to, k / 6), { size: 0.3, life: 0.4, rise: 0, spread: 0.1 }), k * 40);
    sfx.pop?.();
    if (s.up > 0.5 && s.t > 0) {
      g.score += s.duck ? 1 : 2; s.t = -1; sfx.coin();
      setTimeout(() => v.effects.burst('💦', to, 10, 0.45), 240);
      hud.textContent = `💦 ${g.score}${L('점', ' pts')}  ·  ⏱ ${Math.ceil(30 - g.t)}`;
    }
  };
  const cleanup = () => { engine.renderer.domElement.removeEventListener('pointerdown', onDown); removeEventListener('keydown', onKey); };
  const onDown = e => {
    if (engine.current !== v) { cleanup(); return; }
    if (!g.on || app.ui.modalOpen) return;
    const r = engine.renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, v.camera);
    const hits = ray.intersectObjects(slots.map(s => s.m), true);
    if (hits.length) { const s = slots.find(s => { let o = hits[0].object; while (o) { if (o === s.m) return true; o = o.parent; } return false; }); if (s) shootAt(s); }
  };
  const onKey = e => { if (engine.current !== v) { cleanup(); return; } if (!g.on || !(e.code === 'Space' || e.code === 'KeyE')) return; const up = slots.filter(s => s.up > 0.5 && s.t > 0); if (up.length) { e.preventDefault(); shootAt(up[0]); } };
  v.addInteract({ pos: stand, r: 1.6, label: '🔫 ' + L('물총 놀이 시작 (30초)', 'Start water gun (30s)'), use: kid => {
    if (g.on) return;
    const dl = daily('gun', 3);
    if (dl.left <= 0) { app.ui.toast('💦 ' + L('오늘 물총 놀이는 끝! 내일 또 해요.', 'No more water gun today!'), 2800); return; }
    dl.use(); Object.assign(g, { on: true, t: -2, score: 0, next: 0 }); hud = banner();
    hud.textContent = L('튀어나오는 오리·조개를 눌러요! (조개는 2점)', 'Tap the ducks & shells! (shells = 2)');
    kid.pos.copy(stand); kid.yaw = Math.PI; kid.root.rotation.y = Math.PI; v.camYaw = 0;
    holdTool(kid, null, 0.55, 32000, false, 'tool_watergun');
    engine.renderer.domElement.addEventListener('pointerdown', onDown); addEventListener('keydown', onKey);
  } });
  const end = () => {
    g.on = false; hud.remove(); hud = null; engine.renderer.domElement.removeEventListener('pointerdown', onDown); removeEventListener('keydown', onKey);
    for (const s of slots) s.t = -1;
    const msg = reward(v, 10 + g.score * 3, g.score >= 12 ? 2 : g.score >= 6 ? 1 : 0, stand);
    if (g.score >= 6) addSnack('shellcookie', 1);
    app.ui.toast(`💦 ${g.score}${L('점!', ' points!')} ${msg}${g.score >= 6 ? ' 🐚' : ''}`, 4000);
  };
  return (dt, time) => {
    pad.material.opacity = 0.5 + Math.sin(time * 4) * 0.3; sign.position.y = 2.2 + Math.sin(time * 2) * 0.1;
    for (const s of slots) { s.up += (((g.on ? s.t > 0 : true) ? 1 : 0) - s.up) * Math.min(1, dt * 10); /* 쉬는 동안엔 과녁이 다 서 있어요 */ s.m.position.y = -1.3 + s.up * 1.3; if (s.t > 0) { s.t -= dt; if (s.t <= 0) s.t = -1; } }
    if (!g.on) return;
    g.t += dt; if (g.t < 0) return;
    if (g.t >= 30) { end(); return; }
    hud.textContent = `💦 ${g.score}${L('점', ' pts')}  ·  ⏱ ${Math.ceil(30 - g.t)}`;
    g.next -= dt;
    if (g.next <= 0) { g.next = Math.max(0.6, 1.3 - g.t * 0.02); const free = slots.filter(s => s.t <= 0 && s.up < 0.1); if (free.length) free[Math.floor(Math.random() * free.length)].t = 1.8 - Math.min(0.6, g.t * 0.02); }
  };
}

// ---------- ⚡ 전기마을: 네온 부스터 트랙 (빛나는 관문을 순서대로 통과해서 한 바퀴) ----------
async function addNeonTrack(v) {
  const rnd = seeded('neon' + v.vid);
  let C = null, R = 10;
  for (let k = 0; k < 40 && !C; k++) { const c = v.randomFreeSpot(rnd, 6); for (const r of [11, 9.5, 8]) { let ok = 0; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; if (v.free(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r, 1)) ok++; } if (ok >= 11) { C = c; R = r; break; } } }
  if (!C) { C = v.randomFreeSpot(rnd, 6); R = 8; }
  (v._resv ||= []).push({ x: C.x, z: C.z, r: R + 1.5 });
  const N = 6, gates = [];
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2, p = C.clone().add(new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R));
    const m = await model('neon_gate', 0, 2.6); if (!m) continue;
    m.position.copy(p); m.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a)); v.scene.add(m);
    const gl = glow('#7ff9ff', 3.2); gl.position.copy(p).setY(1.4); gl.material.opacity = 0.2; v.scene.add(gl);
    gates.push({ p, m, gl, a });
    // 관문 사이에 가속 발판
    const a2 = (i + 0.5) / N * Math.PI * 2, p2 = C.clone().add(new THREE.Vector3(Math.cos(a2) * R, 0, Math.sin(a2) * R));
    const pad = await model('boost_pad', 0, 0.18);
    if (pad) { pad.scale.multiplyScalar(1.4 / Math.max(0.2, (pad.userData.radius || 0.5) * 2)); pad.position.copy(p2); pad.rotation.y = Math.atan2(-Math.sin(a2), Math.cos(a2)) + Math.PI; v.scene.add(pad); }
    gates[gates.length - 1].pad = p2;
  }
  if (gates.length < N) return null;
  const arrow = A.textSprite('⬇️', { bg: null, emoji: true, font: '96px sans-serif' }); arrow.scale.set(1, 1, 1); arrow.visible = false; v.scene.add(arrow);
  v.label('⚡ ' + L('네온 트랙', 'Neon Track'), gates[0].p, 3.4, 0.55);
  const g = { on: false, t: 0, next: 1 }; let hud = null;
  v.addInteract({ pos: gates[0].p, r: 1.8, label: '⚡ ' + L('네온 트랙 출발! (탈것 타면 더 빨라요)', 'Start the Neon Track! (faster on a ride)'), use: () => {
    if (g.on) return;
    Object.assign(g, { on: true, t: 0, next: 1 }); hud = banner(); sfx.coin();
    hud.textContent = L('반짝이는 관문을 차례로 통과해요! ⚡', 'Run through the glowing gates! ⚡');
  } });
  const fin = () => {
    g.on = false; arrow.visible = false; hud.remove(); hud = null;
    const f = pf(), best = (f.neonBest ||= {}), id = v.kids[0].profileId, tm = Math.round(g.t * 10) / 10;
    const rec = !best[id] || tm < best[id]; if (rec) best[id] = tm; save();
    const dl = daily('neon', 3);
    let msg = '';
    if (dl.left > 0) { dl.use(); msg = reward(v, Math.max(10, 60 - Math.floor(tm)), 0, gates[0].p); }
    app.ui.toast(`🏁 ${tm}${L('초', 's')}${rec ? ' 🏆 ' + L('새 기록!', 'New record!') : ' · ' + L('최고', 'best') + ' ' + best[id] + L('초', 's')} ${msg}`, 4500);
  };
  return (dt, time) => {
    for (const G of gates) G.gl.material.opacity = 0.18 + Math.sin(time * 3 + G.a) * 0.08;
    for (const kid of v.kids) for (const G of gates) if (G.pad && Math.hypot(kid.pos.x - G.pad.x, kid.pos.z - G.pad.z) < 0.9 && !(kid.boostT > 0.8)) { kid.boostT = 1.3; sfx.pop?.(); v.effects.spawn('⚡', kid.pos.clone().setY(0.6), { n: 4, size: 0.35, spread: 0.6, life: 0.7 }); }
    if (!g.on) return;
    g.t += dt;
    const G = gates[g.next % gates.length];
    G.gl.material.opacity = 0.6 + Math.sin(time * 10) * 0.3;
    arrow.visible = true; arrow.position.copy(G.p).setY(3.4 + Math.sin(time * 5) * 0.2);
    hud.textContent = `⚡ ${Math.min(g.next, N)}/${N}  ·  ⏱ ${g.t.toFixed(1)}`;
    // 1번 → … → 5번 → 다시 출발 관문(0번)이면 한 바퀴 끝
    if (v.kids.some(k => Math.hypot(k.pos.x - G.p.x, k.pos.z - G.p.z) < 1.8)) {
      sfx.coin(); v.effects.sparkle(G.p.clone().setY(1.4), 8);
      if (g.next >= N) { fin(); return; }
      g.next++;
    }
    if (g.t > 120) { g.on = false; arrow.visible = false; hud.remove(); hud = null; }
  };
}

// ---------- 🔥 불마을: 용암 징검다리 (바위만 밟고 건너서 가운데 섬의 보물 열기) ----------
async function addLavaHop(v) {
  const rnd = seeded('lava' + v.vid), C = wideSpot(v, rnd, 8.8, 8);
  const R1 = 7.6; // 바위 6개를 건너야 하는 넓은 용암
  const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 128, 128); gr.addColorStop(0, '#ff7a1a'); gr.addColorStop(0.5, '#ffb347'); gr.addColorStop(1, '#ff4d1a'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,${200 + Math.random() * 55},80,${0.3 + Math.random() * 0.4})`; g.beginPath(); g.arc(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 7, 0, 7); g.fill(); } const t2 = new THREE.CanvasTexture(c); t2.wrapS = t2.wrapT = THREE.RepeatWrapping; t2.repeat.set(4, 4); t2.colorSpace = THREE.SRGBColorSpace; return t2; })();
  const lava = new THREE.Mesh(new THREE.CircleGeometry(R1, 64), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  lava.rotation.x = -Math.PI / 2; lava.position.copy(C).setY(0.03); v.scene.add(lava);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R1, 0.18, 8, 64), new THREE.MeshStandardMaterial({ color: '#4a3a35', roughness: 1 })); rim.rotation.x = -Math.PI / 2; rim.position.copy(C).setY(0.05); v.scene.add(rim);
  // 가운데도 용암: 마지막엔 큰 징검다리 바위 위에 보물상자가 있어요
  // 바위 길: 바깥 → 섬, 지그재그
  const A0 = rnd() * Math.PI * 2, dirX = Math.cos(A0), dirZ = Math.sin(A0), sideX = -dirZ, sideZ = dirX;
  const stones = [];
  const rockMade = () => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.35, 9), new THREE.MeshStandardMaterial({ color: '#5b5552', roughness: 1, flatShading: true })); m.position.y = 0.17; m.castShadow = m.receiveShadow = true; g.add(m); return g; };
  const STONES = 6, gap = (R1 - 0.75 - 2.1) / (STONES - 1); // 6개를 밟고 가운데 큰 바위로
  for (let i = 0; i < STONES; i++) {
    const r = R1 - 0.75 - i * gap, side = (i % 2 ? 1 : -1) * 0.45;
    const p = C.clone().add(new THREE.Vector3(dirX * r + sideX * side, 0, dirZ * r + sideZ * side));
    const m = (await A.fileOr('common/lava_rock', 0, 0.55, rockMade)); m.scale.y *= 0.55; m.position.copy(p); m.rotation.y = i; v.scene.add(m);
    stones.push({ x: p.x, z: p.z, r: 0.78 });
  }
  const big = await A.fileOr('common/lava_rock', 0, 0.55, rockMade); // 마지막 큰 바위
  { const b0 = new THREE.Box3().setFromObject(big), sz = b0.getSize(new THREE.Vector3()), k = 2.6 / Math.max(sz.x, sz.z); big.scale.set(big.scale.x * k, big.scale.y * k * 0.3, big.scale.z * k); }
  big.position.copy(C); v.scene.add(big);
  const topY = new THREE.Box3().setFromObject(big).max.y;
  stones.push({ x: C.x, z: C.z, r: 1.35 });
  const startPt = C.clone().add(new THREE.Vector3(dirX * (R1 + 1.2), 0, dirZ * (R1 + 1.2)));
  v.label('🔥 ' + L('용암 징검다리', 'Lava Stepping Stones'), startPt, 2.4, 0.5);
  const chest = (await A.decoModel('chest', 'fire', 1, 1.1, true)) || await A.fileOr('common/treasure', 0, 1.1, () => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(1, 0.7, 0.7), new THREE.MeshStandardMaterial({ color: '#c58a3a' })); b.position.y = 0.35; g.add(b); return g; }); // 불마을 보물상자
  chest.scale.multiplyScalar(0.8); chest.position.copy(C).setY(topY - 0.02); chest.rotation.y = Math.atan2(Math.cos(A0), Math.sin(A0)); v.scene.add(chest);
  const gl = glow('#ffd36b', 2.2); gl.position.copy(C).setY(topY + 1.2); v.scene.add(gl);
  v.addInteract({ pos: C, r: 1.6, label: '🔥 ' + L('화산 보물 열기', 'Open the volcano treasure'), use: () => {
    const dl = daily('lava', 3);
    if (dl.left <= 0) { app.ui.toast('🔥 ' + L('오늘 보물은 다 열었어요! 내일 또 건너요.', 'No more treasure today!'), 2800); return; }
    dl.use(); app.ui.toast('🔥 ' + L('용암을 건넜어요! ', 'You crossed the lava! ') + reward(v, 30, 1, C), 3500);
    for (let i = 0; i < 4; i++) setTimeout(() => v.effects.burst(['🎆', '🔥', '✨', '🎇'][i], C.clone().add(new THREE.Vector3(0, 4 + i, 0)), 14, 0.55), i * 400);
  } });
  let cool = 0;
  return (dt, time) => {
    tex.offset.x = time * 0.03; tex.offset.y = time * 0.02; gl.material.opacity = 0.6 + Math.sin(time * 3) * 0.3;
    if (Math.random() < dt * 2) { const a = Math.random() * 6.28, r = 1.6 + Math.random() * (R1 - 2.2); v.effects.spawn('🫧', C.clone().add(new THREE.Vector3(Math.cos(a) * r, 0.2, Math.sin(a) * r)), { size: 0.3, life: 0.8, rise: 0.4 }); }
    cool -= dt;
    for (const kid of v.kids) {
      const d = Math.hypot(kid.pos.x - C.x, kid.pos.z - C.z);
      if (d < R1 - 0.1 && cool <= 0 && !stones.some(s => Math.hypot(kid.pos.x - s.x, kid.pos.z - s.z) < s.r)) {
        cool = 1; sfx.error?.(); v.effects.burst('💥', kid.pos.clone().setY(0.6), 8, 0.45);
        kid.say?.(L('앗 뜨거!', 'Hot hot!'), 1.6);
        kid.pos.copy(startPt); kid.motion?.setMode('happy');
        app.ui.toast('🔥 ' + L('앗 뜨거! 바위만 밟고 건너요~', 'Hot! Step only on the rocks~'), 2000);
      }
    }
  };
}

// ---------- ☁️ 하늘마을: 상승 기류 타고 별 먹기 (회오리 바람에 들어가면 붕 떠올라서, 천천히 내려오며 별을 먹어요) ----------
async function addUpdraft(v) {
  const rnd = seeded('wind' + v.vid), C = wideSpot(v, rnd, 5, 7);
  const TOP = 12, FALL = 1.15; // 올라가는 높이, 내려오는 속도
  // 회오리 바람: 빙글빙글 도는 반투명 고리들 + 빛
  const swirl = new THREE.Group(); swirl.position.copy(C); v.scene.add(swirl);
  const rings = [];
  for (let i = 0; i < 7; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.7 + i * 0.12, 0.05, 8, 40, Math.PI * 1.4), new THREE.MeshBasicMaterial({ color: i % 2 ? '#bfe8ff' : '#ffffff', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    r.rotation.x = Math.PI / 2; r.position.y = 0.3 + i * 0.55; swirl.add(r); rings.push(r);
  }
  const gl = glow('#bfe8ff', 2.4); gl.material.opacity = 0.45; gl.position.y = 1.6; swirl.add(gl);
  v.label('🌪️ ' + L('상승 기류 타기', 'Ride the Updraft'), C, 4.6, 0.5);
  const g = { on: false, phase: '', stars: [], n: 0, rb: 0, ct: 0, kid: null }; let hud = null;
  // 하늘 간식: ⭐ 별(3) · 🌈 무지개 별(15) · 🍭 솜사탕(간식 1개 + 5)
  const KIND = { star: { f: 'sky_star', h: 1.0, dust: 3 }, rainbow: { f: 'sky_rainbow_star', h: 1.15, dust: 15 }, cotton: { f: 'sky_cotton', h: 1.2, dust: 5 } };
  const star = async (pos, kind) => {
    const k = KIND[kind];
    let s = await model(k.f, 0, k.h);
    if (!s) { s = A.textSprite(kind === 'rainbow' ? '🌈' : kind === 'cotton' ? '🍭' : '⭐', { bg: null, emoji: true, font: '96px sans-serif' }); s.scale.setScalar(0.8); }
    const holder = new THREE.Group(); holder.position.copy(pos); holder.add(s); s.position.y = -k.h / 2; v.scene.add(holder);
    const halo = glow(kind === 'cotton' ? '#ffc4ee' : kind === 'rainbow' ? '#d9b8ff' : '#fff1a0', k.h * 2); holder.add(halo); halo.material.opacity = 0.45;
    g.stars.push({ s: holder, kind, ph: Math.random() * 6, y0: pos.y });
  };
  const it = v.addInteract({ pos: C, r: 1.6, label: '🌪️ ' + L('바람 타고 날아오르기!', 'Fly up on the wind!'), use: kid => {
    if (g.on) return;
    const dl = daily('wind', 3);
    if (dl.left <= 0) { app.ui.toast('🌪️ ' + L('오늘 바람 타기는 끝! 내일 또 날아요.', 'No more flying today!'), 2800); return; }
    dl.use(); Object.assign(g, { on: true, phase: 'up', n: 0, rb: 0, ct: 0, kid, zoom0: v.camZoom }); it.hidden = true; v.camZoom = Math.min(v.camZoom, 0.7); // 날 때는 가까이서 보기
    kid.pos.set(C.x, 0, C.z); sfx.whoosh?.() || sfx.coin();
    // 별: 바람 둘레 하늘에 흩어 놓기 (위로 갈수록 조금 더 멀리)
    for (let i = 0; i < 24; i++) {
      const h = 1.5 + (i / 24) * (TOP - 2), a = Math.random() * Math.PI * 2, r = 1 + Math.random() * (2 + h * 0.3);
      const x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r;
      star(new THREE.Vector3(x, h, z), i % 9 === 4 ? 'rainbow' : i % 8 === 6 ? 'cotton' : 'star');
    }
    hud = banner(); hud.textContent = L('슝~ 날아올라요!', 'Whoosh~ up we go!');
  } });
  const end = () => {
    for (const st of g.stars) v.scene.remove(st.s); g.stars = [];
    g.on = false; it.hidden = false; v.camLift = 0; v.camZoom = g.zoom0 ?? 1; hud?.remove(); hud = null;
    const dust = g.n * 3 + g.rb * 15 + g.ct * 5;
    if (g.ct) addSnack('cottoncandy', g.ct);
    me().dust += dust; save(); app.ui.refreshHud(); sfx.hatch(g.n >= 12 ? 'legend' : 'common');
    v.effects.burst('⭐', g.kid.pos.clone().setY(1.4), 14, 0.45);
    app.ui.toast(`☁️ ${L('사뿐히 착지!', 'Soft landing!')} ⭐×${g.n}${g.rb ? ' 🌈×' + g.rb : ''}${g.ct ? ' 🍭×' + g.ct : ''} · ✨${dust}`, 4500);
  };
  return (dt, time) => {
    swirl.rotation.y += dt * 2.4; rings.forEach((r, i) => { r.rotation.z += dt * (1.5 + i * 0.3); r.material.opacity = 0.35 + Math.sin(time * 3 + i) * 0.2; });
    for (const st of g.stars) { if (st.got) continue; st.s.position.y = st.y0 + Math.sin(time * 2 + st.ph) * 0.15; st.s.rotation.y += dt * 1.5; }
    // 먹은 것: 아이에게 쏙 빨려 들어가며 작아짐
    for (let i = (g.fly || []).length - 1; i >= 0; i--) { const f = g.fly[i]; f.t += dt * 3; const k = g.kid; if (!k || f.t >= 1) { v.scene.remove(f.s); g.fly.splice(i, 1); continue; } f.s.position.lerp(new THREE.Vector3(k.pos.x, k.jumpY + 0.8, k.pos.z), f.t); f.s.scale.setScalar(Math.max(0.05, (1 + Math.sin(f.t * Math.PI) * 0.6) * (1 - f.t))); }
    if (!g.on) return;
    const kid = g.kid;
    if (g.phase === 'up') {
      kid.vy = 7; kid.pos.x += (C.x - kid.pos.x) * Math.min(1, dt * 3); kid.pos.z += (C.z - kid.pos.z) * Math.min(1, dt * 3);
      if (Math.random() < dt * 8) v.effects.spawn('💨', kid.pos.clone().setY(kid.jumpY), { size: 0.4, life: 0.6, rise: -1 });
      if (kid.jumpY >= TOP) { g.phase = 'fall'; hud.textContent = L('천천히 내려가며 별을 먹어요! ⭐', 'Drift down and grab the stars! ⭐'); }
    } else {
      kid.vy = (kid.jumpY > 0.05) ? -FALL : 0;
      if (kid.jumpY <= 0.05) { kid.jumpY = 0; kid.vy = 0; kid.root.position.y = 0; end(); return; }
      hud.textContent = `⭐ ${g.n}${g.rb ? '  🌈 ' + g.rb : ''}${g.ct ? '  🍭 ' + g.ct : ''}  ·  ☁️ ${Math.ceil(kid.jumpY)}m`;
    }
    v.camLift = Math.max(0, kid.jumpY - 0.5) * 0.9;
    // 별 먹기
    const ky = kid.jumpY + 0.6;
    for (let i = g.stars.length - 1; i >= 0; i--) {
      const st = g.stars[i], p = st.s.position;
      if (Math.hypot(p.x - kid.pos.x, p.z - kid.pos.z) < 1.3 && Math.abs(p.y - ky) < 1.2) {
        if (st.kind === 'rainbow') { g.rb++; sfx.hatch('legend'); } else if (st.kind === 'cotton') { g.ct++; sfx.heart?.() || sfx.coin(); } else { g.n++; sfx.coin(); }
        const plus = st.kind === 'rainbow' ? '+15' : st.kind === 'cotton' ? '🍭+1' : '+3';
        v.effects.spawn(plus, p.clone().add(new THREE.Vector3(0, 0.6, 0)), { size: 0.55, life: 0.9, rise: 1.6, spread: 0 });
        v.effects.spawn(st.kind === 'rainbow' ? '🌈' : '✨', p.clone(), { n: 6, size: 0.4, life: 0.7, spread: 0.6 });
        st.got = true; g.stars.splice(i, 1); (g.fly ||= []).push({ s: st.s, t: 0 });
        if (hud) { hud.classList.remove('bump'); void hud.offsetWidth; hud.classList.add('bump'); }
      }
    }
  };
}
