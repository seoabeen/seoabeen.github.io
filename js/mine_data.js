// 땅마을 광산 탐험: 어두운 굴 미로를 등불(내 펫)과 함께 걸으며 광석을 캐서 보석을 모아요.
//  - 입구: 땅마을 탐험가 아저씨가 있던 자리
//  - 안: 길이 이어진 굴. 아이 주변만 밝고, 불·빛 속성 짝꿍과 함께면 더 넓게 보여요
//  - 광석: 하루 6개까지 캘 수 있고, 맨 안쪽 보석 수레는 하루 한 번 선물
import * as THREE from 'three';
import * as A from './assets.js?v=12100123';
import { P, today } from './save.js?v=12100123';
import { state, me, save, giveEgg, petInfo } from './game.js?v=12100123';
import { LANG, S, t } from './strings.js?v=12100123';
import { app } from './app.js?v=12100123';
import { sfx, playBgm } from './audio.js?v=12100123';
import { pf, seeded } from './fun.js?v=12100123';

const L = (ko, en) => (LANG === 'ko' ? ko : en);
const h = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs || {})) { if (k.startsWith('on')) e[k] = v; else if (v != null) e.setAttribute(k, v); } for (const c of kids.flat()) if (c != null) e.append(c.nodeType ? c : document.createTextNode(c)); return e; };
export const mineImg = name => (window.ASSET_MANIFEST?.files?.['images/mine'] || []).find(u => u.includes('/' + name + '.')) || null;

// 보석 8가지 (w: 나올 확률 무게, 작을수록 귀함)
export const GEMS = [
  { id: 'gem_ruby', ko: '루비', en: 'Ruby', w: 26 },
  { id: 'gem_sapphire', ko: '사파이어', en: 'Sapphire', w: 22 },
  { id: 'gem_emerald', ko: '에메랄드', en: 'Emerald', w: 18 },
  { id: 'gem_amethyst', ko: '자수정', en: 'Amethyst', w: 12 },
  { id: 'gem_topaz', ko: '황금 토파즈', en: 'Golden Topaz', w: 9 },
  { id: 'gem_aqua', ko: '아쿠아마린', en: 'Aquamarine', w: 7 },
  { id: 'gem_rose', ko: '장미 수정', en: 'Rose Quartz', w: 4 },
  { id: 'gem_diamond', ko: '다이아몬드', en: 'Diamond', w: 2 },
];
export const gemName = g => (LANG === 'ko' ? g.ko : g.en);
export const gemPrice = g => ({ 26: 6, 22: 8, 18: 10, 12: 16, 9: 22, 7: 30, 4: 45, 2: 80 })[g.w] || 10;
const pickGem = (bonus = 0) => { const list = GEMS.map(g => ({ g, w: g.w + (g.w < 10 ? bonus : 0) })); let r = Math.random() * list.reduce((a, b) => a + b.w, 0); for (const x of list) { r -= x.w; if (r <= 0) return x.g; } return GEMS[0]; };
export const ORES_PER_DAY = 6;
export function mineState(p = me()) { const f = pf(p); if (!f.mine || f.mine.day !== today()) f.mine = { day: today(), mined: [], cart: false }; f.gems ||= {}; return f.mine; }

// ---------- 캐기 · 수레 ----------
export function mineOre(kid, done) {
  const st = mineState(); if (st.mined.length >= ORES_PER_DAY) { app.ui.toast(L('오늘 캘 광석은 다 캤어요. 내일 또 와요!', 'All ores mined today!'), 2600); return; }
  app.ui.timingGame({ title: L('광석 캐기', 'Mining'), icon: '⛏️', hint: L('곡괭이가 초록 칸에 오면 "지금!"', 'Press "Now!" in the green zone'), onDone: good => {
    const g = pickGem(good ? 4 : 0); const f = pf(); f.gems ||= {}; f.gems[g.id] = (f.gems[g.id] || 0) + 1;
    if (good && Math.random() < 0.25) { const g2 = pickGem(); f.gems[g2.id] = (f.gems[g2.id] || 0) + 1; }
    save(); sfx.coin(); done?.();
    showGem(g, good);
  } });
}
function showGem(g, good) {
  const left = ORES_PER_DAY - mineState().mined.length, src = mineImg(g.id);
  app.ui.open('💎 ' + L('보석을 캤어요!', 'You found a gem!'), h('div', { class: 'center' },
    src ? h('img', { src: encodeURI(src), style: 'width:140px;height:140px;object-fit:contain' }) : null,
    h('p', { class: 'big' }, gemName(g) + (g.w <= 4 ? ' ✨ ' + L('아주 귀한 보석!', 'Super rare!') : '')),
    good ? null : h('p', { class: 'small' }, L('다음엔 초록 칸에서 누르면 더 귀한 보석이 잘 나와요.', 'Hit the green zone for rarer gems!')),
    h('p', {}, left > 0 ? t(L('⛏️ 오늘 남은 광석: {n}개', '⛏️ Ores left today: {n}'), { n: left }) : L('⛏️ 오늘 광석은 다 캤어요!', '⛏️ All ores mined today!')),
    h('button', { class: 'btn', onclick: () => app.ui.close() }, L('좋아!', 'Yay!'))), { color: 'violet' });
}
export function openCart() {
  const st = mineState();
  if (st.cart) return app.ui.toast('💎 ' + L('오늘 보석 수레 선물은 받았어요. 내일 또!', 'Cart already opened today!'), 2600);
  st.cart = true; const f = pf(); f.gems ||= {};
  const a = pickGem(3), b = pickGem(3); f.gems[a.id] = (f.gems[a.id] || 0) + 1; f.gems[b.id] = (f.gems[b.id] || 0) + 1; me().dust += 50;
  if (Math.random() < 0.3) giveEgg({ el: 'earth' });
  save(); sfx.coin(); app.ui.refreshHud();
  app.ui.open('💎 ' + L('보석 수레 선물!', 'Gem cart treasure!'), h('div', { class: 'center' },
    h('div', { class: 'row center-row' }, ...[a, b].map(g => h('img', { src: encodeURI(mineImg(g.id) || ''), style: 'width:100px;height:100px;object-fit:contain' }))),
    h('p', { class: 'big' }, `${gemName(a)} · ${gemName(b)} · ✨ 50`),
    h('button', { class: 'btn', onclick: () => app.ui.close() }, L('야호!', 'Yay!'))), { color: 'gold' });
}

// ---------- 땅마을 입구 ----------
export async function addMineEntrance(v) {
  const N = v.L?.npcs?.explorer; if (!N) return;
  const { toX, toZ } = await import('./layout.js?v=12100123');
  const pos = new THREE.Vector3(toX(N[0]), 0, toZ(N[1]));
  const ex = v.npcs.find(n => n.kind === 'explorer'); // 아저씨는 입구 옆으로
  const face = Math.atan2(v.center.x - pos.x, v.center.z - pos.z);
  const side = new THREE.Vector3(Math.cos(face) * 3.2, 0, -Math.sin(face) * 3.2);
  if (ex) { ex.pos.copy(pos).add(side).add(new THREE.Vector3(Math.sin(face) * 2, 0, Math.cos(face) * 2)); ex.home.copy(ex.pos); ex.roam = 2; }
  const ent = await A.fileOr('common/mine', 0, 4.2, () => null); if (!ent) return;
  ent.position.copy(pos); ent.rotation.y = face; v.scene.add(ent); v.addCollider(pos.x, pos.z, 2); v.occluders.push(ent);
  const front = pos.clone().add(new THREE.Vector3(Math.sin(face) * 3, 0, Math.cos(face) * 3));
  v.label?.('⛏️ ' + L('광산 탐험', 'Mine Adventure'), pos, 5, 0.6);
  v.addInteract({ pos: front, r: 2.4, label: '⛏️ ' + L('광산 들어가기', 'Enter the mine'), use: () => app.go.mine() });
  v.minePos = front;
  if (v.fromSpot === 'mine') for (const [i, k] of v.kids.entries()) { k.pos.copy(front).add(new THREE.Vector3(Math.sin(face) * 1.5 + i * 1.2, 0, Math.cos(face) * 1.5)); k.partner?.pos.copy(k.pos).add(new THREE.Vector3(0.8, 0, 0.8)); }
}
