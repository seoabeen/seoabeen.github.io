// 펫끼리 꽁냥꽁냥: 두 마리가 가까이 있으면 속성 조합에 맞는 짧은 수다 말풍선
import { petInfo } from './game.js?v=12100123';
import { LANG } from './strings.js?v=12100123';

// [첫 펫 대사, 둘째 펫 대사] — 키는 속성 두 개를 가나다(영문)순으로
const PAIRS = {
  'fire|ice':      [['앗 차가워!', '녹겠다~'], ['Brr, so cold!', "I'm melting~"]],
  'fire|water':    [['물 튀기지 마~', '불 꺼진다?'], ["Don't splash me~", "I'll put you out!"]],
  'fire|grass':    [['따뜻하지?', '잎이 바삭해질라~'], ['Toasty, right?', 'My leaves are crisping~']],
  'fire|snack':    [['마시멜로 구워 줄까?', '좋아좋아!'], ['Roast a marshmallow?', 'Yes please!']],
  'fire|night':    [['내가 밤을 밝혀 줄게!', '눈부셔~'], ["I'll light up the night!", 'Too bright~']],
  'electric|water':[['찌릿!', '으앗 간지러워!'], ['Zap!', 'Hehe, that tickles!']],
  'electric|grass':[['충전 완료!', '나는 햇빛 충전~'], ['Fully charged!', 'I charge with sunshine~']],
  'electric|sky':  [['번개 놀이 할래?', '구름 타고 갈게!'], ['Lightning game?', "I'll ride a cloud!"]],
  'grass|water':   [['물 좀 줄래?', '쑥쑥 자라라~'], ['Some water please?', 'Grow, grow~']],
  'earth|grass':   [['흙이 폭신해~', '뿌리가 좋아해!'], ['Soft soil~', 'My roots love it!']],
  'earth|sky':     [['넌 너무 높이 있어!', '내려가기 무서워~'], ["You're way up high!", 'Scared to come down~']],
  'earth|water':   [['진흙 놀이 하자!', '첨벙첨벙!'], ["Let's play in mud!", 'Splish splash!']],
  'ice|water':     [['얼려 버린다~', '미끄럼 타자!'], ["I'll freeze you~", "Let's slide!"]],
  'ice|snack':     [['아이스크림 만들까?', '딸기 맛으로!'], ['Make ice cream?', 'Strawberry flavor!']],
  'light|night':   [['안녕, 잘 잤어?', '이제 일어났어~'], ['Morning, sleepyhead!', 'Just woke up~']],
  'light|sky':     [['무지개 만들자!', '하늘에 걸어 줄게!'], ["Let's make a rainbow!", "I'll hang it in the sky!"]],
  'night|sky':     [['별 보러 갈래?', '달님한테 인사!'], ['Stargazing?', 'Say hi to the moon!']],
  'night|snack':   [['밤에 먹으면 안 돼~', '딱 한 입만!'], ['No snacks at night~', 'Just one bite!']],
};
const SAME = [['우리 같은 마을이다!', '반가워 친구야!'], ['Same village as me!', 'Hi, friend!']];
const SNACK = [['한 입만!', '음~ 달콤한 냄새!'], ['Just one bite!', 'Mmm, smells sweet!']];
const ANY = [
  [['안녕!', '같이 놀자~'], ['Hi!', "Let's play~"]],
  [['너 털 예쁘다!', '헤헤 고마워~'], ['Nice fur!', 'Hehe, thanks~']],
  [['술래잡기 할래?', '나 잡아 봐라~'], ['Play tag?', 'Catch me~']],
  [['오늘 날씨 좋다~', '산책하기 딱이야!'], ['Nice day~', 'Perfect for a walk!']],
  [['배고프다~', '나도나도!'], ["I'm hungry~", 'Me too!']],
];

function lineFor(a, b) {
  const L = LANG === 'ko' ? 0 : 1;
  const ea = petInfo(a.pid)?.el, eb = petInfo(b.pid)?.el;
  if (ea && eb && ea !== eb) {
    const [x, y] = [ea, eb].sort(); const p = PAIRS[`${x}|${y}`];
    if (p && Math.random() < 0.75) return ea === x ? [a, b, p[L]] : [b, a, p[L]];
  }
  if ((ea === 'snack' || eb === 'snack') && ea !== eb && Math.random() < 0.6) return ea === 'snack' ? [b, a, SNACK[L]] : [a, b, SNACK[L]];
  if (ea && ea === eb && Math.random() < 0.5) return [a, b, SAME[L]];
  const g = ANY[Math.floor(Math.random() * ANY.length)][L];
  return [a, b, g];
}

/** pets: 지금 장면에 있는 펫들. 몇 초마다 한 번, 가까운 둘을 골라 수다 */
export function chatterUpdate(w, dt, pets) {
  w._chatT = (w._chatT ?? 3) - dt;
  if (w._chatQ) { w._chatQ.t -= dt; if (w._chatQ.t <= 0) { const q = w._chatQ; w._chatQ = null; if (q.pet.root.parent) q.pet.say(q.text, 2.6); } }
  if (w._chatT > 0) return;
  w._chatT = 5 + Math.random() * 4;
  const now = performance.now() / 1000;
  const list = pets.filter(p => p && p.root?.parent && p.pid && !p.zzz && (p._chatAt || 0) < now - 25 && !p.bubble);
  const pairs = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const d = list[i].pos.distanceTo(list[j].pos);
    if (d < 3.2 && list[i].pid !== list[j].pid) pairs.push([list[i], list[j]]);
  }
  if (!pairs.length || Math.random() < 0.25) return;
  const [a, b] = pairs[Math.floor(Math.random() * pairs.length)];
  const [first, second, txt] = lineFor(a, b);
  first.say(txt[0], 2.6); first.face?.(second.pos); first.motion?.setMode('happy');
  w._chatQ = { pet: second, text: txt[1], t: 1.3 };
  second.face?.(first.pos);
  a._chatAt = b._chatAt = now;
}
