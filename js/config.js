// 게임 전체 설정값. 숫자를 바꾸면 바로 게임에 반영됩니다.

export const VILLAGES = [
  { id: 'fire',     ko: '불',   en: 'Fire',     color: '#ff7a4d', ground: '#e8b48a', path: '#f3d2b0', fountain: 'Lava Fountain',      snack: 'yam',       mapPos: [22, 30] },
  { id: 'water',    ko: '물',   en: 'Water',    color: '#4db5ff', ground: '#9fd4e8', path: '#d9f0f7', fountain: 'Seashell Fountain',  snack: 'shellcookie', mapPos: [38, 18] },
  { id: 'grass',    ko: '풀',   en: 'Grass',    color: '#5fcf6a', ground: '#a8d98a', path: '#e3efc4', fountain: 'Flower Fountain',    snack: 'apple',     mapPos: [58, 16] },
  { id: 'electric', ko: '전기', en: 'Electric', color: '#ffd23f', ground: '#e9e0a0', path: '#f7f1cf', fountain: 'Spark Fountain',     snack: 'lemondrop', mapPos: [76, 26] },
  { id: 'ice',      ko: '얼음', en: 'Snow',     color: '#9fe3ff', ground: '#e6f3fa', path: '#ffffff', fountain: 'Ice Fountain',       snack: 'icecream',  mapPos: [84, 46] },
  { id: 'earth',    ko: '땅',   en: 'Earth',    color: '#c58a52', ground: '#d6b98f', path: '#ead9bd', fountain: 'Stone Fountain',     snack: 'potato',    mapPos: [76, 68] },
  { id: 'sky',      ko: '하늘', en: 'Sky',      color: '#8fb8ff', ground: '#cfe3f5', path: '#eef6fc', fountain: 'Cloud Fountain',     snack: 'cottoncandy', mapPos: [58, 80] },
  { id: 'light',    ko: '빛',   en: 'Light',    color: '#ffe680', ground: '#f4ecc2', path: '#fffbe6', fountain: 'Prism Fountain',     snack: 'stardrop',  mapPos: [38, 80] },
  { id: 'night',    ko: '밤',   en: 'Night',    color: '#8a7bd9', ground: '#8f8ab8', path: '#bdb8dc', fountain: 'Moon Fountain',      snack: 'mooncookie', mapPos: [20, 68] },
  { id: 'snack',    ko: '간식', en: 'Snack',    color: '#ff9fc8', ground: '#f6cfd8', path: '#fdeef2', fountain: 'Chocolate Fountain', snack: 'cupcake',   mapPos: [14, 48] },
];
export const VILLAGE_BY_KO = Object.fromEntries(VILLAGES.map(v => [v.ko, v]));
export const VILLAGE_BY_ID = Object.fromEntries(VILLAGES.map(v => [v.id, v]));

export const SNACKS = {
  yam: { en: 'Roasted Sweet Potato', emoji: '🍠' }, shellcookie: { en: 'Cookie', emoji: '🍪' },
  apple: { en: 'Apple', emoji: '🍎' }, lemondrop: { en: 'Lemon Drop', emoji: '🍋' },
  icecream: { en: 'Ice Cream', emoji: '🍦' }, potato: { en: 'Potato', emoji: '🥔' },
  cottoncandy: { en: 'Cotton Candy', emoji: '🍭' }, stardrop: { en: 'Star Candy', emoji: '⭐' },
  mooncookie: { en: 'Moon Cookie', emoji: '🌙' }, cupcake: { en: 'Cupcake', emoji: '🧁' },
  rainbow: { en: 'Rainbow Treat', emoji: '🌈', special: true }, // 간식 2개를 섞어서 만듦
};

// 등급: 테두리 색, 속성 알 확률, 중복 시 별가루
export const GRADES = [
  { id: 'common',    ko: '일반', en: 'Common',    border: '#a9b0b8', rate: 0.70, dust: 5,   scale: 1.0 },
  { id: 'rare',      ko: '희귀', en: 'Rare',      border: '#4fc76a', rate: 0.25, dust: 20,  scale: 1.1 },
  { id: 'legend',    ko: '전설', en: 'Legendary', border: '#f2b632', rate: 0.05, dust: 100, scale: 1.45 },
  { id: 'mythic',    ko: '신화', en: 'Mythic',    border: '#6b3fa0', rate: 0,    dust: 150, scale: 1.25 },
  { id: 'celestial', ko: '천상', en: 'Celestial', border: '#3fa8ff', rate: 0,    dust: 200, scale: 1.8 },
];
export const GRADE_BY_KO = Object.fromEntries(GRADES.map(g => [g.ko, g]));
export const GRADE_BY_ID = Object.fromEntries(GRADES.map(g => [g.id, g]));

export const RULES = {
  legendPity: 20,          // 20개를 까는 동안 전설이 없으면 다음은 전설 확정
  shinyChance: 0.02,       // 속성 알 반짝이 확률
  rainbowShinyChance: 0.25,// 무지개 알 반짝이 확률
  loginGiftMaxStack: 3,    // 안 들어온 날 몫은 최대 3개
  hiddenEggsPerVillage: 3, // 마을마다 숨은 알 수 (다 찾으면 다음 날 다시 채워짐)
  ninjaTracesNeeded: 3,
  mapPiecesNeeded: 4,
  coopStarsNeeded: 5,
  bigEggMinDays: 7,        // 큰 알 최소 간격
  teamSize: 6,
  villagePetsShown: 8,
  moreDrawDailyLimit: 3,
  defaultPin: '4173',
  photoAlbumMax: 24,
  friendshipMax: 100,
};

// 크기 (미터). 3D 파일은 불러올 때 이 높이에 맞춰 자동으로 크기가 조정됩니다.
export const SIZES = {
  kid: 1.25, npc: 1.35, petBase: 0.75, house: 5.5, portal: 4.2, fountain: 2.6,
  prop: 1.4, furniture: 1.1, egg: 0.45, bigEgg: 1.6, snack: 0.35, nest: 1.0, board: 1.8,
};

// 마을 크기: 끝에서 끝까지 걸어서 약 22~25초
export const WORLD = {
  half: 52,          // 마을 반지름(정사각형 반쪽 길이)
  walkSpeed: 4.4,    // 아이 걷기 속도 (m/s)
  runSpeed: 6.2,
  camDist: 9.5, camHeight: 6.2,
  petStopDist: 1.8,
};

export const SHOP_ITEMS = [
  { id: 'party_hat',  slot: 'hat',  en: 'Party Hat',    price: 50,  shape: 'cone',   color: '#ff6fa8' },
  { id: 'beanie',     slot: 'hat',  en: 'Cozy Beanie',  price: 50,  shape: 'beanie', color: '#5aa9ff' },
  { id: 'flower',     slot: 'hat',  en: 'Flower Clip',  price: 50,  shape: 'flower', color: '#ffd23f' },
  { id: 'crown',      slot: 'hat',  en: 'Star Crown',   price: 150, shape: 'crown',  color: '#ffc93c' },
  { id: 'tophat',     slot: 'hat',  en: 'Magic Top Hat',price: 150, shape: 'tophat', color: '#3b3355' },
  { id: 'round_glasses', slot: 'face', en: 'Round Glasses', price: 50, shape: 'glasses', color: '#333333' },
  { id: 'heart_glasses', slot: 'face', en: 'Heart Glasses', price: 150, shape: 'hearts', color: '#ff4f8b' },
  { id: 'blush',      slot: 'face', en: 'Rosy Cheeks',  price: 50,  shape: 'blush',  color: '#ff9eb5' },
  { id: 'scarf',      slot: 'neck', en: 'Warm Scarf',   price: 50,  shape: 'scarf',  color: '#e94e4e' },
  { id: 'bowtie',     slot: 'neck', en: 'Bow Tie',      price: 50,  shape: 'bowtie', color: '#7b5cff' },
  { id: 'bell',       slot: 'neck', en: 'Golden Bell',  price: 150, shape: 'bell',   color: '#ffcc33' },
  { id: 'friend_ribbon', slot: 'neck', en: 'Bestie Ribbon', price: 0, shape: 'bowtie', color: '#ff7eb6', gift: true }, // 단짝 선물 (가게에서 안 팜)
];

export const FRIEND_NAMES = ['Mina', 'Leo', 'Hana', 'Jun', 'Sora', 'Theo'];

export const PROFILES = [
  { id: 'seoah',  en: 'Seoah',  emoji: '👧', color: '#ff8fb8', grad: 'linear-gradient(135deg,#ff9a9e,#fecfef)', btn: 'linear-gradient(180deg,#ff758c,#e91e63)' },
  { id: 'seobin', en: 'Seobeen', emoji: '👦', color: '#6fb8ff', grad: 'linear-gradient(135deg,#89f7fe,#66a6ff)', btn: 'linear-gradient(180deg,#42a5f5,#1565c0)' },
  { id: 'guest',  en: 'Guest',  emoji: '🎈', color: '#ffa726', grad: 'linear-gradient(135deg,#f6d365,#fda085)', btn: 'linear-gradient(180deg,#ffa726,#ef6c00)' },
];

export const DEFAULT_PROMISES = [
  'Brushed my teeth', 'Finished my homework', 'Played nicely together',
  'Cleaned up my toys', 'Ate all my vegetables',
];

export const BUILDINGS = ['Rest House', 'Pet Cafe', 'Library', 'Accessory Shop', 'Bakery', 'Post Office', 'Toy House', 'Flower House'];

// ---------- 집 꾸미기 (색 · 효과 · 가구) ----------
export const HOUSE_COLORS = [
  { id: 'original', en: 'Original Colors', price: 0,  roof: '#d9a066', wall: '#fff6e8' },
  { id: 'pink',     en: 'Strawberry Pink', price: 0,  roof: '#ff6f91', wall: '#fff0f5' },
  { id: 'sky',      en: 'Sky Blue',        price: 0,  roof: '#4fc3f7', wall: '#e8f6ff' },
  { id: 'lemon',    en: 'Lemon Yellow',    price: 30, roof: '#ffca28', wall: '#fffde7' },
  { id: 'lavender', en: 'Lavender',        price: 30, roof: '#9575cd', wall: '#f3e5f5' },
  { id: 'mint',     en: 'Mint Green',      price: 30, roof: '#26c6da', wall: '#e0f7fa' },
  { id: 'gold',     en: 'Royal Gold',      price: 50, roof: '#ffb300', wall: '#fff8e1' },
];
// 집 안 바닥·벽지 (아빠가 그린 무늬: assets/images/house_tiles/<id>.webp). 어떤 무늬든 바닥에도 벽에도 쓸 수 있음
export const HOUSE_SURFACES = [
  { id: 'wood', en: 'Wooden Boards', price: 0 }, { id: 'stripe', en: 'Butter Stripes', price: 0 },
  { id: 'plaid', en: 'Pink Plaid', price: 30 }, { id: 'stone', en: 'Cobblestone', price: 30 }, { id: 'flower', en: 'Tiny Flowers', price: 30 },
  { id: 'cloud', en: 'Dreamy Clouds', price: 40 }, { id: 'grass', en: 'Clover Grass', price: 30 }, { id: 'brick', en: 'Red Bricks', price: 30 },
  { id: 'bluetile', en: 'Star Tiles', price: 40 }, { id: 'hearts', en: 'Love Hearts', price: 30 }, { id: 'candy', en: 'Candy Sprinkles', price: 30 }, { id: 'nightsky', en: 'Night Sky', price: 50 },
];
// 집 평수: 넓힐수록 가구를 더 많이 놓을 수 있어요
export const HOUSE_SIZES = [
  { id: 's', en: 'Cozy Room',   ko: '아늑한 방',  w: 12, d: 9,  price: 0 },
  { id: 'm', en: 'Big Room',    ko: '넓은 방',    w: 15, d: 11, price: 200 },
  { id: 'l', en: 'Huge Room',   ko: '아주 넓은 방', w: 18, d: 13, price: 500 },
  { id: 'xl', en: 'Castle Hall', ko: '궁전 거실',  w: 22, d: 15, price: 1000 },
];
export const HOUSE_EFFECTS = [
  { id: 'none',      en: 'No Effect',        emoji: '⭕', price: 0 },
  { id: 'fireworks', en: 'Fireworks',        emoji: '🎆', price: 60 },
  { id: 'lightning', en: 'Lightning Sparks', emoji: '⚡', price: 70 },
  { id: 'sparkle',   en: 'Star Sparkles',    emoji: '✨', price: 50 },
  { id: 'bubbles',   en: 'Rainbow Bubbles',  emoji: '🫧', price: 50 },
];
// 내 집 외형 8종 (assets/myhouse/exterior/<id>.glb 가 있으면 3D 파일, 없으면 특징을 살린 기본 모양)
export const HOUSE_DESIGNS = [
  { id: 'default', en: 'Cozy House',    emoji: '🏡', price: 0 },
  { id: 'fairy',   en: 'Fairy Castle',  emoji: '🏰', price: 80 },
  { id: 'candy',   en: 'Candy House',   emoji: '🍭', price: 80 },
  { id: 'ninja',   en: 'Ninja Castle',  emoji: '🥷', price: 100 },
  { id: 'bunny',   en: 'Bunny House',   emoji: '🐰', price: 80 },
  { id: 'puppy',   en: 'Puppy House',   emoji: '🐶', price: 80 },
  { id: 'cat',     en: 'Kitty House',   emoji: '🐱', price: 80 },
  { id: 'dragon',  en: 'Dragon House',  emoji: '🐉', price: 120 },
];
export const FURNITURE_PRICE = { placeholder: 20, file: 25 };

// ---------- 날씨 (마을마다 하루 한 번 정해짐) ----------
export const WEATHER = [
  { id: 'sunny',  en: 'Sunny',      emoji: '☀️', chance: 0.55 },
  { id: 'cloudy', en: 'Cloudy',     emoji: '⛅', chance: 0.25 },
  { id: 'rain',   en: 'After Rain', emoji: '🌦️', chance: 0.20 }, // 비 온 뒤에만 무지개가 떠요
];

// ---------- 중앙 광장 ----------
export const PLAZA = { radius: 44, gateRadius: 34, spawn: [0, 17] };
