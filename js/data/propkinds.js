// 아빠가 만든 마을 소품 3D 파일이 무엇인지 (나무·가로등·벤치…) 적어 둔 표
// 새 소품을 넣으면 여기에 "파일이름: 종류"만 추가하면 마을 장식에 자동으로 쓰임
// 종류: tree bush lamp bench fence crystal rock chest sign nest + 특별 장식(robot windmill balloon umbrella snowman sled firepit stove boat rainbow kite donut macaron jelly coral starfish arch battery vending flower)
export const PROP_KINDS = {
  earth: { p01: 'tree', p02: 'tree', p03: 'fence', p04: 'cart', p05: 'crystal' },
  electric: { p01: 'lamp', p02: 'battery', p03: 'windmill', p04: 'sign', p05: 'vending', p06: 'robot', p07: 'bench', p08: 'chest', p09: 'fence' },
  fire: { p01: 'tree', p02: 'crystal', p03: 'fence', p04: 'rock', p05: 'crystal', p06: 'bush', p07: 'lamp', p08: 'sign', p09: 'chest', p10: 'firepit', p11: 'stove', p12: 'nest' },
  grass: { p01: 'tree', p02: 'tree', p03: 'fence', p04: 'chest', p05: 'nest', p06: 'sign', p07: 'bush', p08: 'tree', p09: 'mushroom' },
  ice: { p01: 'tree', p02: 'tree', p03: 'snowman', p04: 'bush', p05: 'rock', p06: 'sled', p07: 'sled', p08: 'crystal', p09: 'sign', p10: 'fence', p11: 'chest' },
  light: { p01: 'tree', p02: 'flower', p03: 'lamp', p04: 'crystal', p05: 'sign', p06: 'chest', p07: 'rainbow', p08: 'bush' },
  night: { p01: 'lamp', p02: 'tree', p03: 'crystal' },
  sky: { p01: 'tree', p02: 'balloon', p03: 'sign', p04: 'balloon', p05: 'tree', p06: 'windmill', p07: 'kite', p08: 'sign', p09: 'chest', p10: 'bush', p11: 'rainbow', p12: 'nest' },
  snack: { p01: 'tree', p02: 'crystal', p03: 'donut', p04: 'macaron', p05: 'jelly', p06: 'sign', p07: 'lamp' },
  water: { p01: 'tree', p02: 'coral', p03: 'sign', p04: 'tree', p05: 'coral', p06: 'rock', p07: 'umbrella', p08: 'sign', p09: 'chest', p10: 'starfish', p11: 'boat', p12: 'bush', p13: 'chest' },
};
// 지도(레이아웃)의 장식 이름 → 쓸 수 있는 소품 종류 (앞에 있는 것부터 찾음)
export const DECO_TO_KIND = {
  tree: ['tree'], palm: ['tree'], lollipop: ['tree', 'donut'], mushroom: ['mushroom', 'bush', 'jelly'], bush: ['bush', 'coral', 'flower'], flowers: ['flower', 'bush'],
  coral: ['coral', 'bush'], lamp: ['lamp'], crystal: ['crystal'], rock: ['rock', 'crystal', 'jelly', 'starfish'], mound: ['rock'], logs: ['rock', 'fence'],
  chest: ['chest'], balloon: ['balloon'], windmill: ['windmill'], robot: ['robot', 'vending', 'battery'], gear: ['battery', 'vending'], coil: ['battery'],
  umbrella: ['umbrella'], snowman: ['snowman'], cart: ['cart', 'sled', 'boat'], firepit: ['firepit'], flame: ['firepit', 'stove', 'crystal'], volcano: ['rock', 'crystal'],
};
// 높이(m): 3D 파일을 이 키에 맞춰 크기 조절
export const KIND_HEIGHT = {
  tree: 4.6, bush: 1.5, mushroom: 1.7, flower: 1.6, lamp: 3.3, bench: 1.15, fence: 1.1, crystal: 2.3, cart: 1.5, rock: 1.3, chest: 1.1, sign: 2.2, nest: 0.8,
  robot: 1.8, windmill: 4.5, balloon: 4.2, umbrella: 2.6, snowman: 2.0, sled: 1.2, firepit: 1.0, stove: 1.8, boat: 1.0, rainbow: 2.6, kite: 3.2,
  donut: 2.6, macaron: 1.4, jelly: 1.3, coral: 1.6, starfish: 0.6, battery: 2.0, vending: 2.4,
};
// 광장에 쓸 소품 (마을 이름/파일)
export const PLAZA_PROPS = { bench: 'electric/p07', /* 광장 벤치는 common/bench 가 있으면 그걸 씀 */ lamp: 'light/p03', sign: 'sky/p08', fence: 'grass/p03', bush: 'grass/p07', flower: 'light/p02', tree: ['grass/p01', 'grass/p02', 'light/p01', 'sky/p05', 'snack/p01'] };
