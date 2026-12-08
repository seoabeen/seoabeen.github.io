// 아빠가 만든 마을별 바닥 타일 (assets/images/tiles/<마을>/t1~t6.webp, 타일 그림 한 장을 6칸으로 자른 것)
//  t1 t2 t3   ← 원본 그림 윗줄
//  t4 t5 t6   ← 아랫줄
// ground: 기본 땅, path: 길, plaza: 분수 광장, land: 섬/구름 바깥(바다·하늘), kinds: 지도 위 특별한 곳(물·용암·초콜릿…)
// size: 타일 한 장이 땅에서 몇 m 인지 (클수록 무늬가 큼)
export const TILE_SETS = {
  snack:    { ground: 't3', path: 't4', plaza: 't6', kinds: { choco: 't1', water: 't5', pink: 't2', pool: 't5', dirt: 't1' } },
  night:    { ground: 't1', path: 't2', plaza: 't3', kinds: { water: 't6', dirt: 't5', hill: 't4' } },
  light:    { ground: 't1', path: 't5', plaza: 't2', kinds: { flowers: 't4', water: 't6', sand: 't5', dirt: 't3' } },
  ice:      { ground: 't1', path: 't3', plaza: 't6', kinds: { ice: 't2', water: 't2', dirt: 't5', hill: 't4' } },
  sky:      { ground: 't1', path: 't5', plaza: 't6', land: 't4', kinds: { pink: 't5', dirt: 't2', void: 't4' } },
  fire:     { ground: 't3', path: 't4', plaza: 't6', kinds: { lava: 't5', rockfloor: 't2', dirt: 't1', hill: 't1' } },
  electric: { ground: 't4', path: 't1', plaza: 't3', kinds: { metal: 't6', track: 't3', stripe: 't1', dirt: 't2' } },
  grass:    { ground: 't1', path: 't3', plaza: 't2', kinds: { water: 't5', flowers: 't2', dirt: 't4', sand: 't3', pool: 't5' } },
  earth:    { ground: 't2', path: 't4', plaza: 't6', kinds: { oasis: 'grass/t1', water: 'water/t2', pool: 'water/t2', rockfloor: 't3', dirt: 't1', hill: 't5', sand: 'water/t1' } },
  water:    { ground: 't3', path: 't4', plaza: 't5', land: 't6', kinds: { water: 't6', pool: 't2', sand: 't1', dirt: 't1' } },
  plaza:    { ground: 't3', path: 't4', plaza: 't1', size: 6 },
};
// 물 타일이 없는 마을(전기·불·밤 등)은 물의마을 물 타일을 빌려 씀 → 수로·연못·온천이 단색으로 나오지 않게
for (const [vid, set] of Object.entries(TILE_SETS)) {
  if (vid === 'plaza') continue;
  set.kinds ||= {};
  set.kinds.water ||= 'water/t2';
  set.kinds.pool ||= set.kinds.water;
}
export const TILE_SIZE = 5; // m

const cache = {};
/** 마을 타일 + 다른 마을에서 빌려 쓰는 타일('water/t2' 같은 이름)까지 불러옴 */
export async function loadTileSet(vid) {
  const own = await loadTiles(vid), set = TILE_SETS[vid] || {}, out = { ...own };
  const refs = [set.ground, set.path, set.plaza, set.land, ...Object.values(set.kinds || {})].filter(n => n && n.includes('/'));
  for (const r of refs) { const [v, n] = r.split('/'); const o = await loadTiles(v); if (o[n]) out[r] = o[n]; }
  return out;
}
/** 마을 타일 그림들을 불러옴 → { t1: Image, ... } (없으면 빈 객체) */
export function loadTiles(vid) {
  if (cache[vid]) return cache[vid];
  const f = window.ASSET_MANIFEST?.files?.[`images/tiles/${vid}`] || [];
  return (cache[vid] = Promise.all(f.map(url => new Promise(res => { const im = new Image(); im.onload = () => res([url.split('/').pop().replace(/\.[^.]+$/, ''), im]); im.onerror = () => res(null); im.src = encodeURI(url); })))
    .then(list => Object.fromEntries(list.filter(Boolean))));
}
