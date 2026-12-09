// 언어 바꾸기: 화면 문구(strings.js) + 펫·마을·등급·상점 이름을 한국어/영어로 갈아 끼움
import { setLang, LANG } from './strings.js?v=12100123';
import { VILLAGES, GRADES, SNACKS, SHOP_ITEMS, HOUSE_COLORS, HOUSE_EFFECTS, HOUSE_SURFACES, HOUSE_DESIGNS, WEATHER, PROFILES, FRIEND_NAMES, BUILDINGS } from './config.js?v=12100123';

const KO = {
  villages: { fire: '불', water: '물', grass: '풀', electric: '전기', ice: '눈', earth: '땅', sky: '하늘', light: '빛', night: '밤', snack: '간식' },
  snacks: { yam: '군고구마', shellcookie: '쿠키', apple: '사과', lemondrop: '레몬 사탕', icecream: '아이스크림', potato: '감자', cottoncandy: '솜사탕', stardrop: '별사탕', mooncookie: '달 모양 쿠키', cupcake: '컵케이크', rainbow: '특제 무지개 간식' },
  shop: { party_hat: '파티 모자', beanie: '포근 비니', flower: '꽃 핀', crown: '별 왕관', tophat: '마법 실크햇', round_glasses: '동그란 안경', heart_glasses: '하트 안경', blush: '발그레 볼', scarf: '따뜻한 목도리', bowtie: '나비넥타이', bell: '황금 방울', friend_ribbon: '단짝 리본' },
  colors: { original: '원래 색', pink: '딸기 핑크', sky: '하늘 블루', lemon: '레몬 옐로우', lavender: '라벤더 보라', mint: '민트 그린', gold: '로열 골드' },
  designs: { default: '기본집', fairy: '요정성', candy: '과자집', ninja: '닌자성', bunny: '토끼집', puppy: '강아지집', cat: '고양이집', dragon: '드래곤집' },
  surfaces: { wood: '나무 바닥', stripe: '버터 줄무늬', plaid: '분홍 체크', stone: '돌바닥', flower: '꽃무늬', cloud: '꿈나라 구름', grass: '클로버 잔디', brick: '빨간 벽돌', bluetile: '별 타일', hearts: '하트 하트', candy: '사탕 뿌리기', nightsky: '밤하늘' },
  effects: { none: '기본 효과', fireworks: '팡팡 폭죽', lightning: '번쩍 번개', sparkle: '반짝 별가루', bubbles: '무지개 비눗방울' },
  weather: { sunny: '맑음', cloudy: '흐림', rain: '비 온 뒤' },
  profiles: { seoah: '서아', seobin: '서빈', guest: '게스트' },
  friends: ['미나', '레오', '하나', '준', '소라', '테오'],
  buildings: ['쉼터', '펫 카페', '도서관', '소품 가게', '빵집', '우체국', '장난감 집', '꽃집'],
};

function swap(list, keyOf, koName) {
  for (const o of list) {
    o._en ??= o.en;
    const k = koName(o, keyOf(o));
    o.en = LANG === 'ko' && k ? k : o._en;
  }
}
function swapArray(arr, koArr, store) {
  store.en ??= [...arr];
  arr.forEach((_, i) => { arr[i] = LANG === 'ko' ? koArr[i] : store.en[i]; });
}
const saved = { friends: {}, buildings: {} };

export function applyLang(lang) {
  setLang(lang); document.documentElement.lang = lang; import('./audio.js?v=12100123').then(m => m.replayBgm?.());
  swap(VILLAGES, o => o.id, (o, k) => KO.villages[k]);
  swap(GRADES, o => o.id, o => o.ko);
  swap(Object.entries(SNACKS).map(([k, v]) => Object.assign(v, { _k: k })), o => o._k, (o, k) => KO.snacks[k]);
  swap(SHOP_ITEMS, o => o.id, (o, k) => KO.shop[k]);
  swap(HOUSE_COLORS, o => o.id, (o, k) => KO.colors[k]);
  swap(HOUSE_EFFECTS, o => o.id, (o, k) => KO.effects[k]);
  swap(HOUSE_SURFACES, o => o.id, (o, k) => KO.surfaces[k]);
  swap(HOUSE_DESIGNS, o => o.id, (o, k) => KO.designs[k]);
  swap(WEATHER, o => o.id, (o, k) => KO.weather[k]);
  swap(PROFILES, o => o.id, (o, k) => KO.profiles[k]);
  swapArray(FRIEND_NAMES, KO.friends, saved.friends);
  swapArray(BUILDINGS, KO.buildings, saved.buildings);
  // 펫 200마리: 한국어 이름·소개는 도감 스프레드시트에 이미 있음
  for (const p of window.PET_DATA) {
    p._en ??= p.en; p._introEn ??= p.introEn;
    p.en = LANG === 'ko' ? p.ko : p._en;
    p.introEn = LANG === 'ko' ? (p.introKo || p._introEn) : p._introEn;
  }
}
export const otherName = p => (LANG === 'ko' ? p._en || '' : p.ko || '');
