// 게임 규칙: 알 부화 확률, 도감, 팀, 별가루, 교환, 미션 보상
import { GRADES, GRADE_BY_ID, RULES, VILLAGES, VILLAGE_BY_ID, SNACKS, FRIEND_NAMES } from './config.js?v=12100123';
import { store, P, F, today } from './save.js?v=12100123';

export const PETS = window.PET_DATA;
export const PET = Object.fromEntries(PETS.map(p => [p.id, p]));

export const state = {
  profile: 'seoah',      // 지금 플레이 중인 아이
  together: false,       // 한 화면 2인 모드
  p2: 'seobin',
};

export const me = () => P(state.profile);
export const sibling = () => (state.profile === 'seoah' ? 'seobin' : state.profile === 'seobin' ? 'seoah' : null);
export const rand = (a) => a[Math.floor(Math.random() * a.length)];
export const save = (...k) => store.touch(...(k.length ? k : [state.profile]));

// 상상 펫(협동)도 PET 목록처럼 다루기
export function petInfo(id) {
  if (PET[id]) return PET[id];
  const d = F().dream.pets.find(x => x.id === id);
  if (d) return { id, ko: d.name, en: d.name, el: d.el || 'sky', grade: 'celestial', motif: 'dream', introKo: '', introEn: d.features.join(', '), size: 1.2, dream: true, img: d.img };
  return null;
}
export function allDexIds() { return PETS.map(p => p.id); }

export function owns(pid, profileId = state.profile) {
  if (F().dream.pets.some(d => d.id === pid)) return true;
  return !!P(profileId).dex[pid]?.own;
}
export function seen(pid, profileId = state.profile) {
  return owns(pid, profileId) || !!P(profileId).dex[pid]?.seen;
}
export function ownedIds(profileId = state.profile) {
  const p = P(profileId);
  const ids = Object.keys(p.dex).filter(k => p.dex[k].own).map(Number);
  return ids.concat(F().dream.pets.map(d => d.id));
}
export function dexCount(profileId = state.profile) {
  return PETS.filter(p => seen(p.id, profileId)).length;
}
export function rec(pid, profileId = state.profile) {
  const p = P(profileId);
  return (p.dex[pid] ??= { own: 0, seen: 0, shiny: 0, fr: 0, ribbon: 0, tricks: 0, spot: rand(['head', 'chin', 'tummy']) });
}

// ---------- 알 ----------
export function giveEgg(egg, profileId = state.profile) {
  P(profileId).eggs.push({ el: egg.el || rand(VILLAGES).id, kind: egg.kind || 'element', shiny: !!egg.shiny, minGrade: egg.minGrade || null });
  save(profileId);
}

function pickFrom(list, profileId) {
  const unseen = list.filter(p => !owns(p.id, profileId));
  return rand(unseen.length ? unseen : list);
}

// 알을 깠을 때 나올 펫 정하기 (도감에 없는 펫이 먼저, 20개 동안 전설 없으면 전설 확정)
export function rollEgg(egg, profileId = state.profile) {
  const p = P(profileId);
  const el = egg.el;
  let grade;
  if (egg.kind === 'ninja') grade = 'mythic';
  else if (egg.kind === 'celestial') grade = 'celestial';
  else {
    const r = Math.random();
    grade = r < GRADES[2].rate ? 'legend' : r < GRADES[2].rate + GRADES[1].rate ? 'rare' : 'common';
    if (egg.minGrade === 'rare' && grade === 'common') grade = 'rare';
    if (p.sinceLegend >= RULES.legendPity - 1) grade = 'legend';
    if (egg.starter) grade = 'common'; // 처음 시작 알은 항상 일반
  }
  const pool = PETS.filter(x => x.el === el && x.grade === grade);
  const pet = pickFrom(pool.length ? pool : PETS.filter(x => x.el === el), profileId);
  const shiny = egg.shiny || (egg.kind === 'element' && Math.random() < RULES.shinyChance);
  return { pet, shiny };
}

export function applyHatch(egg, result, profileId = state.profile) {
  const p = P(profileId);
  const { pet, shiny } = result;
  p.stats.hatched++;
  if (egg.kind === 'element' || egg.kind === 'rainbow' || egg.kind === 'treasure') {
    p.sinceLegend = pet.grade === 'legend' ? 0 : p.sinceLegend + 1;
  }
  const r = rec(pet.id, profileId);
  let isNew = false, dust = 0, newShiny = false;
  if (!r.own) { r.own = 1; r.seen = 1; r.got = Date.now(); isNew = true; }
  else { dust = GRADE_BY_ID[pet.grade].dust; r.fr = Math.min(RULES.friendshipMax, r.fr + 3); }
  if (shiny && !r.shiny) { r.shiny = 1; newShiny = true; if (!isNew) dust = 0; }
  p.dust += dust;
  if (!p.partner) p.partner = pet.id;
  save(profileId);
  return { isNew, dust, newShiny };
}

// ---------- 팀 ----------
export function setPartner(pid) {
  const p = me();
  p.team = p.team.filter(x => x !== pid);
  p.partner = pid;
  save();
}
export function addToTeam(pid) {
  const p = me();
  if (p.partner === pid || p.team.includes(pid)) return 'already';
  if (p.team.length >= RULES.teamSize) return 'full';
  p.team.push(pid); save(); return 'ok';
}
export function removeFromTeam(pid) { const p = me(); p.team = p.team.filter(x => x !== pid); save(); }

// ---------- 친밀도 5단계 (하트 2개마다 한 단계) ----------
// 1(❤️2): 첫 재주 + 신나서 깡충 / 2(❤️4): 별명 + 같이 걸으면 12% 빨라짐 / 3(❤️6): 탐험 레이더 + 발자국
// 4(❤️8): 산책 선물 + 사진 하트 포즈·사진 미션 +20 / 5(❤️10): 단짝 오라·왕관 + 첫 달성 선물
export const tierOf = fr => Math.min(5, Math.floor((fr || 0) / 20));
export const partnerTier = (profileId = state.profile) => { const p = P(profileId); return p?.partner ? tierOf(rec(p.partner, profileId).fr) : 0; };
export const hooks = {}; // ui가 채움: hooks.tierUp(pid, tier), hooks.bestie(pid)
export const nick = (pid, profileId = state.profile) => P(profileId)?.dex[pid]?.nick || '';

export function friendship(pid, n, profileId = state.profile) {
  const r = rec(pid, profileId);
  const before = trickLevel(r.fr), tierBefore = tierOf(r.fr);
  r.fr = Math.min(RULES.friendshipMax, r.fr + n);
  const tierAfter = tierOf(r.fr);
  if (tierAfter >= 5 && !r.bestie) { // 단짝 첫 달성 선물: 그 속성 알 + 별가루 50 + 단짝 리본
    const p = P(profileId), info = petInfo(pid);
    r.bestie = 1; r.aura = 1; p.dust += 50;
    p.eggs.push({ el: info.el, kind: 'element' });
    if (!p.acc.owned.includes('friend_ribbon')) p.acc.owned.push('friend_ribbon');
    setTimeout(() => hooks.bestie?.(pid), 600);
  } else if (tierAfter > tierBefore) setTimeout(() => hooks.tierUp?.(pid, tierAfter), 600);
  save(profileId);
  const after = trickLevel(r.fr);
  return after > before ? after : 0; // 새 재주를 배웠으면 번호 반환
}
export const trickLevel = fr => (fr >= 80 ? 4 : fr >= 60 ? 3 : fr >= 40 ? 2 : fr >= 20 ? 1 : 0); // 첫 재주는 하트 2개
export const favSnack = pid => VILLAGE_BY_ID[petInfo(pid).el]?.snack || 'cupcake';

// ---------- 교환 ----------
export function tradable(pid, profileId = state.profile) {
  const p = P(profileId);
  return p.partner !== pid && !petInfo(pid)?.dream && owns(pid, profileId);
}
export function doTrade(fromId, give, toId, get) {
  // 받는 쪽이 이미 가진 펫이면 별가루로
  const a = P(fromId), b = toId ? P(toId) : null;
  a.dex[give].own = 0; a.team = a.team.filter(x => x !== give);
  const ra = rec(get, fromId);
  const dupA = ra.own; ra.own = 1; ra.seen = 1;
  if (dupA) a.dust += GRADE_BY_ID[PET[get].grade].dust;
  if (b) {
    b.dex[get].own = 0; b.team = b.team.filter(x => x !== get);
    const rb = rec(give, toId); const dupB = rb.own; rb.own = 1; rb.seen = 1;
    if (dupB) b.dust += GRADE_BY_ID[PET[give].grade].dust;
    b.trades.push({ day: today(), gave: get, got: give, with: fromId });
  }
  a.trades.push({ day: today(), gave: give, got: get, with: toId || 'npc' });
  save(fromId, ...(toId ? [toId] : []));
}
export function undoableTrade(pid) {
  return me().trades.find(t => t.got === pid && t.day === today() && !t.undone);
}
export function undoTrade(tr) {
  const a = me();
  a.dex[tr.got].own = 0; a.team = a.team.filter(x => x !== tr.got);
  if (a.partner === tr.got) a.partner = tr.gave;
  rec(tr.gave).own = 1;
  tr.undone = true;
  if (tr.with !== 'npc') {
    const b = P(tr.with);
    if (b.dex[tr.got]) b.dex[tr.got].own = 1;
    if (b.dex[tr.gave]) b.dex[tr.gave].own = 0;
    const tb = b.trades.find(x => x.day === tr.day && x.got === tr.gave && !x.undone); if (tb) tb.undone = true;
    save(state.profile, tr.with);
  } else save();
}

// ---------- 하루 처리 ----------
export function dailyLogin(profileId = state.profile) {
  const p = P(profileId);
  const d = today();
  let eggs = 0;
  if (p.lastLogin !== d) {
    const gap = p.lastLogin ? Math.max(1, Math.round((new Date(d) - new Date(p.lastLogin)) / 86400000)) : 1;
    eggs = p.lastLogin ? Math.min(RULES.loginGiftMaxStack, gap) : 0; // 맨 처음 날은 시작 알 1개만 (매일 선물 알은 다음 날부터)
    for (let i = 0; i < eggs; i++) giveEgg({}, profileId);
    p.lastLogin = d;
    for (const v of VILLAGES) { // 다 찾은 마을은 숨은 알 다시 채우기
      const vs = p.villages[v.id];
      if (vs.found.length >= RULES.hiddenEggsPerVillage && vs.refillDay !== d) { vs.found = []; vs.refillDay = d; }
    }
  }
  const away = p.lastSeen ? (Date.now() - p.lastSeen) / 86400000 : 0;
  p.lastSeen = Date.now();
  save(profileId);
  return { eggs, longAway: away >= 3 };
}

export function addSnack(k, n = 1, profileId = state.profile) { const p = P(profileId); p.snacks[k] = (p.snacks[k] || 0) + n; save(profileId); }
export const randomSnack = () => rand(Object.keys(SNACKS).filter(k => !SNACKS[k].special));

export function addCoopStar() {
  const f = F();
  f.coopN = Math.min(RULES.coopStarsNeeded, f.coopN + 1);
  save('family');
  return f.coopN;
}
// 별이 다 찼고 마지막 큰 알 이후 7일이 지났으면 큰 알 떨어뜨리기
export function maybeDropBigEgg() {
  const f = F();
  if (f.bigEgg || f.coopN < RULES.coopStarsNeeded) return null;
  if (f.lastBigEggDay && (new Date(today()) - new Date(f.lastBigEggDay)) / 86400000 < RULES.bigEggMinDays) return null;
  f.bigEgg = { village: rand(VILLAGES).id, seed: Math.random() };
  save('family');
  return f.bigEgg;
}

// ---------- 트레이너(친구 NPC) 6명: 매일 데리고 다니는 펫이 바뀜 ----------
function seeded(str) { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
let trainerCache = null;
export function trainers() {
  const d = today();
  if (trainerCache?.day === d) return trainerCache.list;
  const pool = PETS.filter(p => p.grade !== 'celestial' && p.grade !== 'mythic');
  const weight = { common: 6, rare: 3, legend: 1 };
  const weighted = pool.flatMap(p => Array(weight[p.grade]).fill(p));
  const list = FRIEND_NAMES.map((name, i) => {
    const r = seeded('trainer' + i + d);
    return { i, get name() { return FRIEND_NAMES[i]; }, favEl: VILLAGES[(i * 3 + 1 + Math.floor(r() * 10)) % 10].id, petIds: (() => { const ids = []; for (let k = 0; ids.length < 5 && k < 200; k++) { const id = weighted[Math.floor(r() * weighted.length)].id; if (!ids.includes(id)) ids.push(id); } return ids; })() }; // 같은 펫이 두 번 나오지 않게
  });
  trainerCache = { day: d, list };
  return list;
}
export function meetTrainer(i, profileId = state.profile) {
  const p = P(profileId);
  if (p.met?.day !== today()) p.met = { day: today(), ids: [] };
  if (!p.met.ids.includes(i) && !(p.met.done || []).includes(i)) { p.met.ids.push(i); save(profileId); }
}
export function metTrainers(profileId = state.profile) {
  const p = P(profileId);
  return p.met?.day === today() ? p.met.ids.filter(i => !(p.met.done || []).includes(i)).map(i => trainers()[i]) : []; // 오늘 교환을 마친 트레이너는 목록에서 빠짐
}
// 교환 수락 확률: 내 펫 등급이 상대 펫보다 낮을수록 잘 안 받아줌
export function acceptChance(myPid, theirPid) {
  const gi = id => GRADES.findIndex(g => g.id === petInfo(id).grade);
  const diff = gi(theirPid) - gi(myPid);
  // 더 좋은 펫을 주면 잘 받아 주고, 같은 등급은 반반 아래, 더 좋은 걸 달라고 하면 잘 안 받아 줌
  return diff < 0 ? 0.75 : diff === 0 ? 0.4 : diff === 1 ? 0.18 : 0.06;
}
