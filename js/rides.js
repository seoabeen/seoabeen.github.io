// 탈것: 마을마다 하나씩. 그 마을 미션(도장 · 펫 5마리 · 숨은 알 3개)을 다 하면 받아요.
import * as THREE from 'three';
import * as A from './assets.js';
import { VILLAGE_BY_ID, VILLAGES } from './config.js';
import { P } from './save.js';
import { state, me, ownedIds, petInfo, save } from './game.js';
import { LANG, S, t } from './strings.js';

const L = (ko, en) => (LANG === 'ko' ? ko : en);
export const RIDES = [
  { id: 'dragon', vid: 'fire', ko: '꼬마 드래곤', en: 'Little Dragon' },
  { id: 'crown_turtle', vid: 'water', ko: '왕관 바다거북', en: 'Crown Turtle' },
  { id: 'acorn_buggy', vid: 'grass', ko: '도토리 자동차', en: 'Acorn Buggy' },
  { id: 'windup_duck', vid: 'electric', ko: '태엽 오리', en: 'Wind-up Duck' },
  { id: 'cloud_board', vid: 'ice', ko: '구름 스케이트보드', en: 'Cloud Board' },
  { id: 'mine_cart', vid: 'earth', ko: '광산 수레', en: 'Mine Cart', file: () => A.models('villages/earth/props').find(f => /p04\./.test(f)) },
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
async function rideModel(r) {
  const f = rideFile(r); if (!f) return null;
  return A.loadFile(f, r.id === 'cloud_board' ? 0.7 : r.id === 'mine_cart' ? 1.2 : 1.5);
}
/** 아이에게 탈것을 태우거나 내림 (P(kid).riding 기준) */
export async function applyRide(kid) {
  const id = P(kid.profileId)?.riding, r = id && RIDE_BY_ID[id];
  if (kid.rideObj) { kid.root.remove(kid.rideObj); kid.rideObj = null; }
  if (kid.model) kid.model.position.y = 0;
  if (!r) return;
  const m = await rideModel(r); if (!m || P(kid.profileId)?.riding !== id) return;
  m.traverse(o => { if (o.isMesh) o.castShadow = true; });
  kid.root.add(m); kid.rideObj = m;
  const hgt = m.userData.height || 1.4;
  if (kid.model) kid.model.position.y = r.id === 'cloud_board' ? hgt * 0.8 : r.id === 'mine_cart' ? hgt * 0.45 : hgt * 0.55; // 안장 높이
}
export const RIDE_SPEED = 1.5;
export { VILLAGES };
