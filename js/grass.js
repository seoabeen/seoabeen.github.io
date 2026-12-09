// 풀마을 놀이: 🦋 잠자리채 곤충 채집 · 🌱 마법 텃밭 · 🍎 우르르 열매 받기
import * as THREE from 'three';
import { LANG, t } from './strings.js?v=12100123';
import { today } from './save.js?v=12100123';
import { me, save, addSnack } from './game.js?v=12100123';
import * as A from './assets.js?v=12100123';
import { sfx } from './audio.js?v=12100123';
import { app } from './app.js?v=12100123';
import { pf, seeded, billboard } from './fun.js?v=12100123';

const L = (ko, en) => (LANG === 'ko' ? ko : en);
// 넓은 빈자리 찾기 (밭·나무처럼 큰 것용)
// 마을 가운데에서 가까운 넓은 빈자리 (놀이끼리 겹치지 않게 자리를 맡아 둠). ok(p) 로 추가 조건
export function wideSpot(v, rnd, need, minR = 8, ok = null) {
  const resv = (v._resv ||= []), cands = [];
  for (let k = 0; k < 140; k++) {
    const p = v.randomFreeSpot(rnd, minR);
    if (!v.free(p.x, p.z, need) || resv.some(r => Math.hypot(p.x - r.x, p.z - r.z) < r.r + need + 1.5)) continue;
    if (ok && !ok(p)) continue;
    cands.push(p);
  }
  cands.sort((a, b) => Math.hypot(a.x - v.center.x, a.z - v.center.z) - Math.hypot(b.x - v.center.x, b.z - v.center.z));
  const p = cands[Math.min(cands.length - 1, Math.floor(rnd() * Math.min(3, cands.length)))] || v.randomFreeSpot(rnd, minR);
  resv.push({ x: p.x, z: p.z, r: need });
  return p;
}
const pickW = list => { let r = Math.random() * list.reduce((s, x) => s + x.w, 0); for (const x of list) if ((r -= x.w) <= 0) return x; return list[0]; };

// ---------- 곤충 ----------
export const BUGS = [
  { id: 'bug_butterfly', ko: '하늘 나비', en: 'Sky Butterfly', w: 30, model: 'butterfly', fly: true },
  { id: 'bug_ladybug', ko: '무당벌레', en: 'Ladybug', w: 25, model: 'ladybug' },
  { id: 'bug_dragonfly', ko: '잠자리', en: 'Dragonfly', w: 20, model: 'dragonfly', fly: true },
  { id: 'bug_beetle', ko: '장수풍뎅이', en: 'Rhino Beetle', w: 12, model: 'beetle' },
  { id: 'bug_firefly', ko: '반딧불이', en: 'Firefly', w: 8, model: 'firefly', fly: true, glow: true },
  { id: 'bug_gold', ko: '황금 나비', en: 'Golden Butterfly', w: 5, model: 'gold_butterfly', fly: true, rare: true },
];
export const BUG_PER_DAY = 5;
export const FARM_PER_DAY = 4;
export const CATCH_GAME_PER_DAY = 3;
const GROW_MS = 30000; // 물 3번 준 뒤 다 자랄 때까지
export const bugName = b => L(b.ko, b.en);
export function bugsLeft(f = pf()) { return f.bugDay === today() ? Math.max(0, BUG_PER_DAY - (f.bugN || 0)) : BUG_PER_DAY; }

const modelCache = {};
export async function model(folder, i, h) {
  // 같은 모델을 여러 번 쓰므로 한 번 읽고 복제
  const key = folder + h;
  if (!modelCache[key]) modelCache[key] = A.fileOr('common/' + folder, i, h, () => null);
  const g = await modelCache[key];
  if (!g) return null;
  const c = g.clone(true); c.userData = { ...g.userData }; return c;
}
const bugModel = b => model('bugs', ['butterfly', 'ladybug', 'beetle', 'dragonfly', 'firefly', 'gold_butterfly'].indexOf(b.model), b.fly ? 0.55 : 0.45);

/** 아이 손에 잠깐 도구를 들려 주기 (잠자리채·물뿌리개·바구니) */
export async function holdTool(kid, folder, h, ms = 1100, swing = true, icon = null) {
  const m = (folder && await model(folder, 0, h)) || (icon && billboard(icon, h)); if (!m) return;
  const g = new THREE.Group(); g.add(m); m.rotation.set(0, Math.PI / 2, -0.4);
  g.position.set(0.38, kid.height * 0.45, 0.25); kid.root.add(g);
  const t0 = performance.now();
  const anim = () => { const k = (performance.now() - t0) / ms; if (k >= 1 || !g.parent) { kid.root.remove(g); return; } if (swing) g.rotation.x = -Math.sin(k * Math.PI) * 1.3; requestAnimationFrame(anim); };
  requestAnimationFrame(anim);
}

export async function addGrassFun(v) {
  const upd = [];
  upd.push(await addBugs(v));
  upd.push(await addFarm(v));
  upd.push(await addFruitCatch(v));
  return (dt, time) => { for (const u of upd) u?.(dt, time); };
}

// 1) 곤충: 마을 곳곳에 6마리. 날아다니는 친구는 둥실, 기어다니는 친구는 아장아장. 다가가서 잠자리채로 잡기
async function addBugs(v) {
  const bugs = [];
  const spawnOne = async (bug) => {
    const b = bug || pickW(BUGS.filter(x => !x.rare));
    const m = await bugModel(b); if (!m) return;
    const home = v.randomFreeSpot(Math.random, 6);
    const g = new THREE.Group(); g.add(m); g.position.copy(home); v.scene.add(g);
    let glow = null;
    if (b.glow || b.rare) { glow = A.textSprite('✨', { bg: null, emoji: true, font: '64px sans-serif' }); glow.scale.set(0.5, 0.5, 1); glow.position.y = 0.6; g.add(glow); }
    const o = { b, g, m, home, pos: g.position, t: Math.random() * 10, dir: Math.random() * 6.28, glow };
    o.it = v.addInteract({ pos: o.pos, r: 1.7, label: '🦋 ' + t(L('{n} 잡기', 'Catch the {n}'), { n: bugName(b) }), radar: false, use: kid => catchBug(o, kid) });
    bugs.push(o);
  };
  const remove = o => { v.scene.remove(o.g); v.removeInteract(o.it); bugs.splice(bugs.indexOf(o), 1); };
  const catchBug = async (o, kid) => {
    const f = pf(), d = today();
    if (f.bugDay !== d) { f.bugDay = d; f.bugN = 0; }
    if (f.bugN >= BUG_PER_DAY) { app.ui.toast('🦋 ' + L('오늘 곤충 채집은 끝! 내일 또 만나요.', 'No more bug catching today!'), 2800); return; }
    holdTool(kid, 'bug_net', 0.9);
    kid.face?.(o.pos);
    // 날아다니는 곤충은 가끔 휙 도망가요 (다시 쫓아가면 돼요)
    if (o.b.fly && !o.b.rare && Math.random() < 0.25) {
      sfx.pop?.(); o.home = v.randomFreeSpot(Math.random, 6); o.flee = 1.2;
      app.ui.toast('💨 ' + L('앗, 휙 날아갔어요! 다시 쫓아가 봐요.', 'Whoosh! It flew away. Chase it!'), 2200); return;
    }
    remove(o); sfx.coin(); v.effects.sparkle(o.pos.clone().setY(0.8), 10);
    setTimeout(() => app.ui.gotBug(o.b), 500);
    setTimeout(() => spawnOne(), 15000); // 조금 뒤 다른 곤충이 와요
  };
  for (let i = 0; i < 6; i++) await spawnOne();
  if (Math.random() < 0.35) await spawnOne(BUGS.find(b => b.rare)); // 가끔 황금 나비가 찾아와요
  return (dt, time) => {
    for (const o of bugs) {
      o.t += dt;
      if (o.b.fly) {
        // 집 근처를 8자로 둥실둥실, 도망칠 땐 빠르게
        const sp = o.flee > 0 ? 4 : 1; if (o.flee > 0) o.flee -= dt;
        const tx = o.home.x + Math.sin(o.t * 0.7) * 2.2, tz = o.home.z + Math.sin(o.t * 1.4) * 1.3;
        o.pos.x += (tx - o.pos.x) * Math.min(1, dt * sp); o.pos.z += (tz - o.pos.z) * Math.min(1, dt * sp);
        o.pos.y = 1.1 + Math.sin(o.t * 2.3) * 0.35;
        o.m.rotation.z = Math.sin(o.t * 18) * 0.25; // 날갯짓
        o.g.rotation.y = Math.atan2(tx - o.pos.x, tz - o.pos.z) * 0.3;
      } else {
        // 바닥을 천천히 기어다님
        o.dir += (Math.random() - 0.5) * dt * 2;
        const nx = o.pos.x + Math.sin(o.dir) * dt * 0.35, nz = o.pos.z + Math.cos(o.dir) * dt * 0.35;
        if (Math.hypot(nx - o.home.x, nz - o.home.z) < 2.5 && v.free(nx, nz, 0.3)) { o.pos.x = nx; o.pos.z = nz; } else o.dir += Math.PI * 0.7;
        o.g.rotation.y = o.dir; o.pos.y = Math.abs(Math.sin(o.t * 8)) * 0.03;
      }
      if (o.glow) { o.glow.material.opacity = 0.5 + Math.sin(o.t * 4) * 0.4; }
    }
  };
}

// 2) 마법 텃밭: 4칸. 씨앗 심기 → 물 3번 → 바로 쑥쑥 → 수확 (하루 4번)
const CROPS = [
  { id: 'apple', folder: 'farm_apple', icon: 'crop_apple', ko: '사과', en: 'Apple' },
  { id: 'yam', folder: 'farm_sweetpotato', icon: 'crop_sweetpotato', ko: '고구마', en: 'Sweet Potato' },
  { id: 'potato', folder: 'farm_potato', icon: 'crop_potato', ko: '감자', en: 'Potato' },
];
async function addFarm(v) {
  const rnd = seeded('farm' + v.vid);
  const spot = wideSpot(v, rnd, 3);
  const plot = await model('farm_plot', 0, 0.35);
  const P = new THREE.Group(); P.position.copy(spot); v.scene.add(P);
  if (plot) { const b = new THREE.Box3().setFromObject(plot), s = b.getSize(new THREE.Vector3()), k = 4.2 / Math.max(s.x, s.z); plot.scale.set(plot.scale.x * k, plot.scale.y * k * 0.4, plot.scale.z * k); P.add(plot); } // 납작하게 (밭 테두리가 너무 높지 않게)
  v.addCollider(spot.x, spot.z, 1.6);
  v.label('🌱 ' + L('마법 텃밭', 'Magic Garden'), spot, 2.4, 0.55);
  const f = pf(), d = today();
  if (!f.farm || f.farm.day !== d) f.farm = { day: d, n: 0, cells: [{}, {}, {}, {}] };
  const cells = [];
  const offs = [[-0.95, -0.95], [0.95, -0.95], [-0.95, 0.95], [0.95, 0.95]];
  const show = async (i) => {
    const c = cells[i], st = f.farm.cells[i];
    const wait = st.crop && st.water >= 3 ? Math.ceil(((st.readyAt || 0) - Date.now()) / 1000) : 0;
    c.it.label = !st.crop ? '🌱 ' + L('씨앗 심기', 'Plant a seed') : st.water < 3 ? '💦 ' + t(L('물 주기 ({n}/3)', 'Water ({n}/3)'), { n: st.water }) : wait > 0 ? '⏳ ' + t(L('자라는 중… {n}초', 'Growing… {n}s'), { n: wait }) : '🧺 ' + L('수확하기!', 'Harvest!');
    if (c.obj) { P.remove(c.obj); c.obj = null; }
    if (st.crop && st.water >= 3 && Date.now() >= (st.readyAt || 0)) { const cr = CROPS.find(x => x.id === st.crop); c.obj = await model(cr.folder, 0, 1.0); }
    else if (st.crop) { c.obj = await model('farm_sprout', 0, 0.45 + st.water * 0.18 + (st.water >= 3 ? 0.2 : 0)); }
    if (c.obj) { c.obj.position.set(offs[i][0], 0.12, offs[i][1]); P.add(c.obj); }
  };
  const use = async (i, kid) => {
    const st = f.farm.cells[i];
    if (f.farm.day !== today()) { f.farm = { day: today(), n: 0, cells: [{}, {}, {}, {}] }; for (let k = 0; k < 4; k++) await show(k); return; }
    if (!st.crop) {
      if (f.farm.n >= FARM_PER_DAY) { app.ui.toast('🌱 ' + L('오늘은 밭도 쉬어요. 내일 또 심어요!', 'The garden is resting. Plant again tomorrow!'), 2800); return; }
      st.crop = CROPS[Math.floor(Math.random() * CROPS.length)].id; st.water = 0; sfx.pop?.();
      v.effects.spawn('🌰', P.position.clone().add(new THREE.Vector3(offs[i][0], 0.8, offs[i][1])), { n: 3, size: 0.3, rise: -0.5, life: 0.8 });
      app.ui.toast('🌱 ' + L('씨앗을 심었어요! 물을 3번 주세요.', 'Planted! Water it 3 times.'), 2200);
    } else if (st.water < 3) {
      st.water++; holdTool(kid, null, 0.6, 900, false, 'tool_can');
      v.effects.spawn('💧', P.position.clone().add(new THREE.Vector3(offs[i][0], 1.3, offs[i][1])), { n: 5, size: 0.28, rise: -1.2, spread: 0.5, life: 0.9 });
      sfx.pop?.();
      if (st.water >= 3) { st.readyAt = Date.now() + GROW_MS; sfx.coin(); v.effects.sparkle(P.position.clone().add(new THREE.Vector3(offs[i][0], 0.9, offs[i][1])), 12); app.ui.toast('🌿 ' + L('쑥쑥 자라는 중! 30초 뒤에 수확해요.', 'Growing! Harvest in 30 seconds.'), 2600); }
    } else if (Date.now() < (st.readyAt || 0)) {
      app.ui.toast('⏳ ' + t(L('아직 자라는 중이에요! {n}초만 기다려요.', 'Still growing! Wait {n}s.'), { n: Math.ceil((st.readyAt - Date.now()) / 1000) }), 1800); return;
    } else {
      const cr = CROPS.find(x => x.id === st.crop);
      f.farm.cells[i] = {}; f.farm.n++;
      addSnack(cr.id, 2); me().dust += 5; save(); app.ui.refreshHud();
      v.effects.burst('🧺', P.position.clone().add(new THREE.Vector3(offs[i][0], 1, offs[i][1])), 8, 0.4); sfx.coin();
      app.ui.toast(`🧺 ${L(cr.ko, cr.en)} ×2 · ✨5  (${L('오늘', 'today')} ${f.farm.n}/${FARM_PER_DAY})`, 3000);
    }
    save(); await show(i);
  };
  for (let i = 0; i < 4; i++) {
    const pos = spot.clone().add(new THREE.Vector3(offs[i][0], 0, offs[i][1]));
    cells.push({ obj: null, tag: null, shown: '', it: v.addInteract({ pos, r: 1.15, label: '', radar: false, use: kid => use(i, kid) }) });
    await show(i);
  }
  // 자라는 칸 위에 남은 시간 표시, 다 자라면 작물로 바뀜
  let acc = 1;
  return (dt) => {
    acc += dt; if (acc < 0.5) return; acc = 0;
    cells.forEach((c, i) => {
      const st = f.farm.cells[i];
      const wait = st.crop && st.water >= 3 ? Math.ceil(((st.readyAt || 0) - Date.now()) / 1000) : 0;
      const txt = wait > 0 ? `⏳ ${wait}` : st.crop && st.water >= 3 ? '🧺!' : '';
      if (txt !== c.shown) {
        if (c.tag) { P.remove(c.tag); c.tag = null; }
        if (txt) { c.tag = A.textSprite(txt, { size: 0.42, bg: wait > 0 ? 'rgba(30,45,58,0.85)' : 'rgba(255,190,60,0.95)', color: '#fff' }); c.tag.position.set(offs[i][0], 1.7, offs[i][1]); P.add(c.tag); }
        if (c.shown.startsWith('⏳') && !wait) { sfx.coin(); v.effects.sparkle(P.position.clone().add(new THREE.Vector3(offs[i][0], 0.9, offs[i][1])), 12); }
        c.shown = txt; show(i);
      } else if (wait > 0) {
        c.it.label = '⏳ ' + t(L('자라는 중… {n}초', 'Growing… {n}s'), { n: wait });
      }
    });
  };
}

// 3) 우르르 열매 받기: 큰 사과나무 아래 발판을 밟으면 30초 동안 열매가 떨어져요. 그림자를 보고 받기! (둘이 같이 하면 목표 합산)
async function addFruitCatch(v) {
  const rnd = seeded('appletree' + v.vid);
  const spot = wideSpot(v, rnd, 4.5, 10);
  const tree = await model('apple_tree', 0, 5.2);
  if (tree) await v.place(tree, spot.x, spot.z, { collide: 0.35 });
  const front = spot.clone().add(new THREE.Vector3(0, 0, 3.6));
  const pad = new THREE.Mesh(new THREE.CircleGeometry(0.9, 32), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.8 }));
  pad.rotation.x = -Math.PI / 2; pad.position.copy(front).setY(0.04); v.scene.add(pad);
  v.label('🍎 ' + L('열매 받기 놀이', 'Fruit Catch'), front, 2.2, 0.55);
  const items = [];
  const game = { on: false, t: 0, n: 0, gold: 0, next: 0, goal: 15 };
  let hud = null;
  const fruitMat = {};
  const fruitSprite = (k) => { const s = A.textSprite(k === 'gold' ? '🌟' : k === 'acorn' ? '🌰' : '🍎', { bg: null, emoji: true, font: '96px sans-serif' }); s.scale.set(0.7, 0.7, 1); return s; };
  const start = kid => {
    if (game.on) return;
    const f = pf(), d = today(); if (f.fruitDay !== d) { f.fruitDay = d; f.fruitN = 0; }
    if (f.fruitN >= CATCH_GAME_PER_DAY) { app.ui.toast('🍎 ' + L('오늘 열매 받기는 끝! 내일 또 해요.', 'No more fruit catching today!'), 2800); return; }
    f.fruitN++; save(); startIt.hidden = true; pad.visible = false;
    Object.assign(game, { on: true, t: -2.2, n: 0, gold: 0, next: 0, goal: v.kids.length > 1 ? 25 : 15 });
    for (const k of v.kids) holdTool(k, 'basket', 0.55, 33000, false);
    hud = Object.assign(document.createElement('div'), { className: 'race-say3d' }); document.body.append(hud);
    hud.textContent = L('준비~ 나무 아래로!', 'Ready~ get under the tree!'); sfx.button();
  };
  const startIt = v.addInteract({ pos: front, r: 1.6, label: '🧺 ' + L('열매 받기 시작 (30초)', 'Start Fruit Catch (30s)'), use: start });
  const end = () => {
    game.on = false; for (const it of items) v.scene.remove(it.s, it.sh); items.length = 0;
    hud?.remove(); hud = null;
    const ok = game.n >= game.goal;
    const apples = Math.max(1, Math.floor(game.n / 5)), dust = game.n * 2 + game.gold * 20 + (ok ? 20 : 0);
    for (const id of v.kids.map(k => k.profileId)) { addSnack('apple', apples, id); }
    me().dust += dust; save(); app.ui.refreshHud();
    v.effects.burst(ok ? '🎉' : '🍎', front.clone().setY(1.5), 18, 0.5); sfx.hatch(ok ? 'legend' : 'common');
    startIt.hidden = false; pad.visible = true;
    const left = CATCH_GAME_PER_DAY - (pf().fruitN || 0);
    const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = txt; return e; };
    const box = document.createElement('div'); box.className = 'center';
    box.append(el('div', 'qe-big', ok ? '🎉' : '🍎'), el('div', 'qe-title', L('열매 받기 놀이가 끝났어요!', 'Fruit Catch is over!')),
      el('p', 'big', t(L('받은 열매 {n}개 (목표 {g}개)', 'Caught {n} (goal {g})'), { n: game.n, g: game.goal }) + (ok ? ' · ' + L('목표 성공!', 'Goal reached!') : '')),
      el('p', '', `🍎 ×${apples}  ·  ✨ ${dust}` + (game.gold ? `  ·  🌟 ×${game.gold}` : '')),
      el('p', 'small', left > 0 ? t(L('오늘 {n}번 더 할 수 있어요.', '{n} more today.'), { n: left }) : L('오늘 열매 받기는 끝! 내일 또 해요.', 'All done for today!')));
    const okb = el('button', 'btn', L('좋아!', 'Yay!')); okb.onclick = () => app.ui.close(); box.append(okb);
    app.ui.open('🍎 ' + L('열매 받기 결과', 'Fruit Catch Results'), box, { color: 'green' });
  };
  return (dt, time) => {
    pad.material.opacity = 0.5 + Math.sin(time * 4) * 0.3;
    if (!game.on) return;
    game.t += dt;
    if (game.t < 0) return;
    if (game.t >= 30) { end(); return; }
    hud.textContent = `🍎 ${game.n}/${game.goal}  ·  ⏱ ${Math.ceil(30 - game.t)}`;
    // 새 열매: 나무 둘레 반지름 4.5m 안에서
    game.next -= dt;
    if (game.next <= 0) {
      game.next = Math.max(0.35, 0.9 - game.t * 0.015);
      const a = Math.PI * (0.1 + Math.random() * 0.8), r = 1.2 + Math.random() * 3.3; // 나무 앞쪽(카메라 쪽)에만
      const x = spot.x + Math.cos(a) * r, z = spot.z + Math.sin(a) * r;
      if (v.free(x, z, 0.3)) {
        const k = Math.random() < 0.06 ? 'gold' : Math.random() < 0.25 ? 'acorn' : 'apple';
        const s = fruitSprite(k); s.position.set(x, 6, z); v.scene.add(s);
        const sh = new THREE.Mesh(new THREE.CircleGeometry(0.45, 20), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.15, depthWrite: false }));
        sh.rotation.x = -Math.PI / 2; sh.position.set(x, 0.05, z); sh.scale.setScalar(0.3); v.scene.add(sh);
        items.push({ s, sh, k, vy: 0, life: 0 });
      }
    }
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i]; it.life += dt;
      if (it.life < 0.8) { it.sh.scale.setScalar(0.3 + it.life); continue; } // 처음엔 그림자만 커짐 (어디 떨어질지 알려 줌)
      it.vy -= 9 * dt; it.s.position.y += it.vy * dt; it.sh.material.opacity = 0.15 + (6 - it.s.position.y) * 0.04;
      const kid = v.kids.find(k => Math.hypot(k.pos.x - it.s.position.x, k.pos.z - it.s.position.z) < 1.05);
      if (it.s.position.y < 1.4 && kid) {
        if (it.k === 'gold') { game.gold++; sfx.hatch('legend'); v.effects.burst('🌟', it.s.position.clone(), 8, 0.4); }
        else { game.n++; sfx.coin(); v.effects.spawn('+1', it.s.position.clone(), { size: 0.4, life: 0.7 }); }
        v.scene.remove(it.s, it.sh); items.splice(i, 1);
      } else if (it.s.position.y < 0.1) { v.effects.spawn('💫', it.s.position.clone().setY(0.3), { size: 0.3, life: 0.6 }); v.scene.remove(it.s, it.sh); items.splice(i, 1); }
    }
  };
}
