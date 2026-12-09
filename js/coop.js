// 서아·서빈이 함께 하는 놀이 3가지
//  1) 반쪽 보물지도: 서아는 불마을에서 왼쪽 조각, 서빈은 물마을에서 오른쪽 조각 → 광장에 황금 X → 둘이 함께 파기
//  2) 거대 파티 케이크: 광장 케이크 받침대에 서아는 사과, 서빈은 아이스크림 → 케이크 완성 → 두 아이 펫 모두 친밀도 +5
//  3) 마을 축제 준비: 오늘의 축제 마을에서 등불 3개 켜기 + 마을 펫 3마리에게 초대장 → 하루 종일 폭죽과 꽃가루
import * as THREE from 'three';
import * as A from './assets.js?v=12100123';
import { VILLAGE_BY_ID, VILLAGES, SNACKS } from './config.js?v=12100123';
import { P, F, today } from './save.js?v=12100123';
import { state, me, save, ownedIds, giveEgg, addSnack, friendship, PETS } from './game.js?v=12100123';
import { LANG, S, t } from './strings.js?v=12100123';
import { app } from './app.js?v=12100123';
import { sfx } from './audio.js?v=12100123';
import { ff, billboard, seeded, localKids, pname } from './fun.js?v=12100123';
import { houseEffect, animateEffect } from './plaza.js?v=12100123';

const L = (ko, en) => (LANG === 'ko' ? ko : en);
const h = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs || {})) { if (k.startsWith('on')) e[k] = v; else if (v != null) e.setAttribute(k, v); } for (const c of kids.flat()) if (c != null) e.append(c.nodeType ? c : document.createTextNode(c)); return e; };
const vname = vid => t(S.vname, { v: VILLAGE_BY_ID[vid]?.en || '' });

// ---------- 상태 ----------
export function tmap() { const f = ff(); if (!f.tmap || (f.tmap.dug && f.tmap.dug !== today())) f.tmap = { day: today(), left: null, right: null, dug: null }; return f.tmap; }
// 오늘의 케이크 재료 2가지: 날마다 바뀜 (두 기기 모두 같은 재료)
export function cakeIngredients(d = today()) {
  const ks = Object.keys(SNACKS).filter(k => !SNACKS[k].special), r = seeded('cake' + d);
  const a = ks[Math.floor(r() * ks.length)]; let b = a; while (b === a) b = ks[Math.floor(r() * ks.length)];
  return { seoah: a, seobin: b };
}
export function cake() { const f = ff(); if (!f.cake || f.cake.day !== today()) f.cake = { day: today(), apple: null, ice: null }; return f.cake; }
export function fest() {
  const f = ff(), d = today();
  if (!f.fest || f.fest.day !== d) f.fest = { day: d, vid: VILLAGES[Math.floor(seeded('fest' + d)() * VILLAGES.length)].id, lamps: [], invites: [] };
  return f.fest;
}
export const festDone = (fs = fest()) => fs.lamps.length >= 3 && fs.invites.length >= 3;
// 둘이 같이 있는지: 한 기기에서 둘이 하거나, 다른 기기의 형제가 가까이 있으면
function together(w, pos, r = 6) {
  const ids = new Set(w.kids.filter(k => k.pos.distanceTo(pos) < r).map(k => k.profileId));
  for (const g of w.ghosts?.values?.() || []) if (g.kid && g.kid.pos.distanceTo(pos) < r) ids.add(g.e?.p);
  return ids.has('seoah') && ids.has('seobin');
}
const glowMat = c => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.6, roughness: 0.6 });

// ---------- 마을 ----------
export async function addCoopToVillage(v) {
  const vid = v.vid, upd = [];
  // 1) 보물지도 조각
  const tm = tmap(), side = vid === 'fire' ? 'left' : vid === 'water' ? 'right' : null;
  if (side && !tm[side]) {
    const who = side === 'left' ? 'seoah' : 'seobin';
    const sp = v.randomFreeSpot(seeded('tmap' + side + tm.day), 10);
    const piece = await A.fileOr('common/map_piece', 0, 0.9, () => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.7), new THREE.MeshStandardMaterial({ color: '#f3dfa8' })); m.position.y = 0.6; m.rotation.x = -0.6; g.add(m); return g; });
    piece.position.copy(sp); v.scene.add(piece);
    const glow = billboard('stamp_light', 1); glow.position.copy(sp).setY(1.6); v.scene.add(glow);
    v.label?.('🗺️ ' + (side === 'left' ? L('지도 왼쪽 조각', 'Left map piece') : L('지도 오른쪽 조각', 'Right map piece')) + ` (${pname(who)})`, sp, 2.3, 0.5);
    const it = v.addInteract({ pos: sp, r: 2, label: '🗺️ ' + L('지도 조각 줍기', 'Pick up the map piece'), use: kid => {
      const by = kid?.profileId || state.profile;
      if (by !== who) { app.ui.toast('🗺️ ' + t(L('이 조각은 {n}이(가) 찾아야 해요!', 'This piece is for {n} to find!'), { n: pname(who) }), 3000); return; }
      const m = tmap(); m[side] = by; save('family');
      v.removeInteract(it); v.scene.remove(piece); v.scene.remove(glow); sfx.coin(); v.effects.burst('🗺️', sp.clone().setY(1.2), 14, 0.5);
      app.ui.toast(m.left && m.right ? '✨ ' + L('지도가 완성됐어요! 광장에 황금 X가 나타났어요. 둘이 함께 파 봐요!', 'The map is complete! A golden X appeared in the plaza. Dig it together!')
        : '🗺️ ' + t(L('반쪽 지도를 찾았어요! 나머지 반쪽은 {n}이(가) {v}에서 찾아야 해요.', 'Half a map! {n} must find the other half in {v}.'), { n: pname(side === 'left' ? 'seobin' : 'seoah'), v: vname(side === 'left' ? 'water' : 'fire') }), 4500);
      app.ui.refreshHud();
    } });
    upd.push((dt, time) => { piece.rotation.y += dt; glow.position.y = 1.6 + Math.sin(time * 3) * 0.15; });
  }
  // 3) 축제 준비
  const fs = fest();
  if (fs.vid === vid) {
    const rnd = seeded('festlamp' + fs.day);
    for (let i = 0; i < 3; i++) {
      const sp = v.randomFreeSpot(rnd, 8), lit = () => fest().lamps.includes(i);
      const lp = await A.fileOr('common/lantern', 0, 2.6, () => { const g = new THREE.Group(); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.2, 8), new THREE.MeshStandardMaterial({ color: '#7a4a2a' })); p.position.y = 1.1; const b = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), glowMat('#ffd36b')); b.position.y = 2.3; g.add(p, b); return g; });
      lp.position.copy(sp); v.scene.add(lp); v.addCollider(sp.x, sp.z, 0.4);
      const light = new THREE.PointLight('#ffcf6a', lit() ? 2 : 0, 9); light.position.copy(sp).setY(2.2); v.scene.add(light);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), glowMat('#ffd36b')); bulb.position.copy(sp).setY(2.25); bulb.visible = lit(); v.scene.add(bulb);
      if (!lit()) {
        const it = v.addInteract({ pos: sp.clone().add(new THREE.Vector3(0, 0, 1.1)), r: 2, label: '🏮 ' + L('축제 등불 켜기', 'Light the festival lantern'), use: () => {
          const f2 = fest(); if (!f2.lamps.includes(i)) f2.lamps.push(i); save('family');
          v.removeInteract(it); light.intensity = 2; bulb.visible = true; sfx.coin(); v.effects.sparkle?.(sp.clone().setY(2.2));
          app.ui.toast('🏮 ' + t(L('등불 {n}/3 켰어요!', 'Lanterns {n}/3!'), { n: f2.lamps.length }) + (f2.invites.length < 3 ? ' ' + L('펫들에게 초대장도 전해요.', 'Deliver the invitations too.') : ''), 2600);
          checkFest(v);
        } });
      }
    }
    // 초대장 받을 펫 3마리: 마을 펫이 모자라면 손님 펫을 불러옴
    let pets = v.pets.filter(p => p.pid).slice(0, 3);
    const pool = PETS.filter(p => p.el === vid && (p.grade === 'common' || p.grade === 'rare'));
    while (pets.length < 3 && pool.length) pets.push(await v.addVillagePet(pool[Math.floor(Math.random() * pool.length)].id, { wear: {} }));
    pets.forEach((pet, i) => {
      if (fest().invites.includes(i)) return;
      const mark = billboard('note', 0.6); mark.position.y = (pet.height || 1) + 0.7; pet.root.add(mark);
      const it = v.addInteract({ pos: pet.pos, r: 1.8, label: '💌 ' + L('초대장 주기', 'Give an invitation'), use: () => {
        const f2 = fest(); if (!f2.invites.includes(i)) f2.invites.push(i); save('family');
        v.removeInteract(it); pet.root.remove(mark); pet.say?.('💖', 2); sfx.pop?.(); v.effects.hearts?.(pet.pos.clone().setY(pet.height + 0.3), 6);
        app.ui.toast('💌 ' + t(L('초대장 {n}/3 전했어요!', 'Invitations {n}/3!'), { n: f2.invites.length }) + (f2.lamps.length < 3 ? ' ' + L('등불도 켜야 해요.', 'Light the lanterns too.') : ''), 2600);
        checkFest(v);
      } });
      upd.push(() => { it.pos = pet.pos; });
    });
    v.label?.('🎉 ' + L('오늘의 축제 마을!', "Today's festival village!"), v.center || new THREE.Vector3(), 7, 0.7);
    if (festDone(fs)) startFest(v);
  }
  return (dt, time) => { upd.forEach(u => u(dt, time)); if (v.festFx) v.festFx.forEach(e => animateEffect(e, time)); };
}
function checkFest(v) {
  if (!festDone() || v.festFx) return;
  sfx.coin(); app.ui.toast('🎆 ' + L('축제 준비 완료! 오늘 하루 이 마을에 폭죽과 꽃가루가 흩날려요!', 'The festival is ready! Fireworks and confetti all day!'), 4500);
  for (const id of localKids()) { P(id).dust += 40; addSnack('rainbow', 1, id); } save(...localKids()); app.ui.refreshHud();
  startFest(v);
}
function startFest(v) {
  if (v.festFx) return; const c = v.center || new THREE.Vector3();
  v.festFx = [];
  for (const [dx, dz, kind] of [[0, 0, 'fireworks'], [-9, -6, 'fireworks'], [9, -6, 'fireworks'], [0, 0, 'sparkle'], [-7, 6, 'sparkle'], [7, 6, 'sparkle']]) {
    const e = houseEffect(v.scene, new THREE.Vector3(c.x + dx, 0, c.z + dz), kind, kind === 'fireworks' ? 11 : 6); if (e) v.festFx.push(e);
  }
}

// ---------- 광장 ----------
export async function addCoopToPlaza(pl) {
  const upd = [];
  // 1) 황금 X 흙더미
  const XP = new THREE.Vector3(5, 0, 6.5), tm = tmap();
  if (tm.left && tm.right && !tm.dug) {
    const g = new THREE.Group(); g.position.copy(XP);
    const mound = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 10), new THREE.MeshStandardMaterial({ color: '#a87545', roughness: 1, flatShading: true })); mound.scale.set(1.4, 0.4, 1.2); g.add(mound);
    for (const s of [1, -1]) { const bar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.28), glowMat('#ffcc33')); bar.position.y = 0.42; bar.rotation.y = s * Math.PI / 4; g.add(bar); }
    pl.scene.add(g); pl.addCollider(XP.x, XP.z, 1.1);
    pl.label?.('✨ ' + L('보물 X (둘이 함께!)', 'Treasure X (together!)'), XP, 1.6, 0.55);
    const it = pl.addInteract({ pos: XP.clone().add(new THREE.Vector3(0, 0, 1.7)), r: 2.6, label: '⛏️ ' + L('함께 파기', 'Dig together'), use: () => {
      if (!together(pl, XP)) { app.ui.toast('👫 ' + L('서아와 서빈이가 둘 다 X 옆에 있어야 파낼 수 있어요!', 'Seoah and Seobin both need to be next to the X!'), 3500); return; }
      const m = tmap(); m.dug = today(); save('family');
      for (const id of ['seoah', 'seobin']) { const p = P(id); if (!p) continue; p.dust += 100; giveEgg({ el: VILLAGES[Math.floor(Math.random() * VILLAGES.length)].id, shiny: Math.random() < 0.3 }, id); addSnack('rainbow', 1, id); }
      save('seoah', 'seobin'); pl.removeInteract(it); pl.scene.remove(g); pl.colliders = pl.colliders.filter(c => !(c.x === XP.x && c.z === XP.z));
      pl.effects.burst('💰', XP.clone().setY(1.4), 30, 0.9); sfx.coin(); app.ui.refreshHud();
      app.ui.open('💰 ' + L('보물을 찾았어요!', 'Treasure found!'), h('div', { class: 'center' }, h('div', { style: 'font-size:72px' }, '🎁'),
        h('p', { class: 'big' }, L('서아와 서빈이 모두 받았어요: 별가루 100 · 알 1개 · 무지개 간식 1개', 'Both got: 100 stardust · 1 egg · 1 Rainbow Treat')),
        h('p', { class: 'small' }, L('내일 새 보물지도 조각이 또 숨겨져요!', 'New map pieces will be hidden tomorrow!')),
        h('button', { class: 'btn', onclick: () => app.ui.close() }, L('야호!', 'Yay!'))), { color: 'gold' });
    } });
    upd.push((dt, time) => { g.children.slice(1).forEach(b => b.material.emissiveIntensity = 0.5 + Math.sin(time * 4) * 0.35); });
  }
  // 2) 거대 파티 케이크 받침대
  const CP = new THREE.Vector3(0, 0, 0); // 광장 한가운데 (서아·서빈 집 사이)
  const stand = new THREE.Group(); stand.position.copy(CP); pl.scene.add(stand); pl.addCollider(CP.x, CP.z, 1.9);
  const table = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.6, 0.7, 40), new THREE.MeshStandardMaterial({ color: '#ffd9e6', roughness: 0.6 })); table.position.y = 0.35; stand.add(table);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.06, 40), new THREE.MeshStandardMaterial({ color: '#ffffff' })); plate.position.y = 0.73; stand.add(plate);
  let bigCake = null;
  const showCake = async () => { if (bigCake) return; bigCake = await A.fileOr('common/cake', 0, 3.4, () => null); if (bigCake) { bigCake.position.y = 0.75; stand.add(bigCake); } };
  if (cake().apple && cake().ice) showCake();
  pl.label?.('🎂 ' + L('거대 파티 케이크', 'Giant Party Cake'), CP, 4, 0.6);
  pl.addInteract({ pos: CP.clone().add(new THREE.Vector3(0, 0, 2.6)), r: 2.6, label: '🎂 ' + L('파티 케이크 만들기', 'Make the party cake'), use: () => openCake(pl, showCake) });
  return (dt, time) => upd.forEach(u => u(dt, time));
}

function openCake(pl, showCake) {
  const ck = cake(), ui = app.ui, ko = LANG === 'ko', ci = cakeIngredients(), ING = { seoah: SNACKS[ci.seoah], seobin: SNACKS[ci.seobin] };
  const slot = (key, who, snack, emoji, label) => {
    const done = ck[key], can = !done && localKids().includes(who), have = (P(who)?.snacks?.[snack] || 0) > 0;
    return h('div', { class: 'cake-slot' + (done ? ' done' : '') }, h('div', { class: 'cs-emo' }, emoji), h('b', {}, label), h('small', {}, t(L('{n}이(가) 넣어요', '{n} adds it'), { n: pname(who) })),
      done ? h('div', { class: 'cs-ok' }, '✅ ' + L('넣었어요!', 'Added!'))
        : can ? h('button', { class: 'btn tiny ' + (have ? 'pink' : 'gray'), onclick: () => {
            if (!have) return ui.toast(t(L('{s}가 없어요. 마을에서 간식을 모아 와요!', 'No {s}. Collect snacks in the villages!'), { s: label }), 3000);
            P(who).snacks[snack]--; const c2 = cake(); c2[key] = who; save('family', who); sfx.pop?.();
            if (c2.apple && c2.ice) finishCake(pl, showCake); else openCake(pl, showCake);
          } }, '➕ ' + L('넣기', 'Add')) : h('small', {}, '⏳ ' + L('기다리는 중…', 'Waiting…')));
  };
  if (ck.apple && ck.ice) { ui.open('🎂 ' + L('거대 파티 케이크', 'Giant Party Cake'), h('div', { class: 'center' }, h('div', { style: 'font-size:70px' }, '🎂'), h('p', { class: 'big' }, L('오늘의 축하 케이크가 완성됐어요! 내일 또 만들 수 있어요.', "Today's cake is done! Make another tomorrow.")))); return; }
  ui.open('🎂 ' + L('거대 파티 케이크 만들기', 'Make the Giant Party Cake'), h('div', { class: 'center' },
    h('p', {}, t(L('오늘의 재료: 서아는 {a}, 서빈이는 {b}! 둘 다 넣으면 거대한 케이크가 완성돼요. 완성되면 두 사람 펫 모두 친밀도가 쑥 올라요. (재료는 날마다 바뀌어요)', "Today: Seoah adds {a}, Seobin adds {b}! Then a giant cake appears and all pets get friendlier. (New ingredients every day)"), { a: ING.seoah.emoji + ' ' + ING.seoah.en, b: ING.seobin.emoji + ' ' + ING.seobin.en })),
    h('div', { class: 'cake-slots' }, slot('apple', 'seoah', ci.seoah, ING.seoah.emoji, ING.seoah.en), h('div', { class: 'cs-plus' }, '+'), slot('ice', 'seobin', ci.seobin, ING.seobin.emoji, ING.seobin.en))), { color: 'pink' });
}
function finishCake(pl, showCake) {
  let n = 0;
  for (const id of ['seoah', 'seobin']) { if (!P(id)) continue; for (const pid of ownedIds(id)) { friendship(pid, 5, id); n++; } }
  save('seoah', 'seobin'); showCake(); sfx.coin();
  pl.effects.burst('🎉', new THREE.Vector3(0, 2.5, 0), 30, 1);
  app.ui.open('🎂 ' + L('거대 파티 케이크 완성!', 'Giant cake complete!'), h('div', { class: 'center' }, h('div', { style: 'font-size:80px' }, '🎂🎉'),
    h('p', { class: 'big' }, t(L('서아와 서빈이 펫 {n}마리 모두 친밀도가 5점씩 올랐어요!', 'All {n} pets got +5 friendship!'), { n })),
    h('button', { class: 'btn pink', onclick: () => app.ui.close() }, L('축하해!', 'Hooray!'))), { color: 'pink' });
}

// 놀이판 안내용 한 줄 요약
export function coopSummary() {
  const tm = tmap(), ck = cake(), fs = fest();
  return [
    '🗺️ ' + (tm.left && tm.right ? (tm.dug ? L('보물 찾기 완료!', 'Treasure found!') : L('광장의 황금 X를 함께 파요!', 'Dig the golden X together!')) : t(L('보물지도: 서아(불마을 왼쪽 조각) {a} · 서빈(물마을 오른쪽 조각) {b}', 'Map: Seoah (Fire, left) {a} · Seobin (Water, right) {b}'), { a: tm.left ? '✅' : '⬜', b: tm.right ? '✅' : '⬜' })),
    '🎂 ' + (ck.apple && ck.ice ? L('오늘의 파티 케이크 완성!', "Today's cake is done!") : t(L('파티 케이크: 서아 {ea} {a} · 서빈 {eb} {b} (광장 케이크 받침대)', 'Cake: Seoah {ea} {a} · Seobin {eb} {b}'), { ea: SNACKS[cakeIngredients().seoah].emoji, eb: SNACKS[cakeIngredients().seobin].emoji, a: ck.apple ? '✅' : '⬜', b: ck.ice ? '✅' : '⬜' })),
    '🎉 ' + (festDone(fs) ? t(L('{v} 축제 중! 🎆', '{v} festival is on! 🎆'), { v: vname(fs.vid) }) : t(L('오늘의 축제 마을: {v} · 등불 {a}/3 · 초대장 {b}/3', "Today's festival: {v} · lanterns {a}/3 · invitations {b}/3"), { v: vname(fs.vid), a: fs.lamps.length, b: fs.invites.length })),
  ];
}
