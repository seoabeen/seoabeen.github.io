// 크리스마스 편지 — 12월 24~25일에 게임을 시작하면 아이마다 한 번 아빠 편지를 띄움
import { P, store } from './save.js?v=12141742';

export function isXmas(d = new Date()) { return d.getMonth() === 11 && (d.getDate() === 24 || d.getDate() === 25); }

/** ids 중 올해 아직 편지를 못 본 아이가 있으면 편지를 띄우고 본 것으로 표시 */
export function maybeXmasLetter(ids) {
  if (!isXmas()) return false;
  const y = String(new Date().getFullYear());
  const kids = ids.filter(id => (id === 'seoah' || id === 'seobin') && P(id).xmasSeen !== y);
  if (!kids.length) return false;
  kids.forEach(id => { P(id).xmasSeen = y; store.touch(id); });
  setTimeout(() => showXmasLetter(), 900);
  return true;
}

const LINES = [
  '사랑하는 우리 서아, 서빈아.',
  '아빠가 우리 아가들에게 무슨 선물을 주면 좋아할까 고민을 하면서 열심히 만든, 세상 어디에도 없는 게임이야.',
  '서아 서빈이가 싸우지 않고 같이 즐겁게 하길 원하면서 만들었어.',
  '재밌게 하고, 궁금한 거 있으면 아빠가 만들었으니까 얼마든지 모두 해결해 줄게~',
  '세상에서 제일 사랑해!',
];

export function showXmasLetter() {
  document.querySelector('.xmas-wrap')?.remove();
  const wrap = document.createElement('div'); wrap.className = 'xmas-wrap';
  let snow = ''; for (let i = 0; i < 40; i++) snow += `<i style="left:${Math.random() * 100}%;animation-delay:${(-Math.random() * 8).toFixed(2)}s;animation-duration:${(6 + Math.random() * 6).toFixed(2)}s;font-size:${(10 + Math.random() * 16).toFixed(0)}px">❄</i>`;
  wrap.innerHTML = `<div class="xmas-snow">${snow}</div>
    <div class="xmas-card">
      <div class="xmas-top">🎄🎁⭐🎁🎄</div>
      <h2>메리크리스마스!</h2>
      ${LINES.map(l => `<p>${l}</p>`).join('')}
      <h2 class="xmas-end">메리크리스마스! 🎅</h2>
      <div class="xmas-from">— 서아 서빈이를 세상에서 제일 사랑하는 아빠가 ❤️</div>
      <button class="btn pink xmas-ok">고마워요 아빠! 🎄</button>
    </div>`;
  wrap.querySelector('.xmas-ok').onclick = () => { wrap.classList.add('bye'); setTimeout(() => wrap.remove(), 400); };
  document.body.appendChild(wrap);
}
