// 화질 설정 (이 기기에만 저장): high 예쁘게 · mid 보통 · low 가볍게 — 바꾸면 다시 불러와 적용
const KEY = 'seoabeen.gfx';
let v = 'high'; try { v = localStorage.getItem(KEY) || 'high'; } catch { /* 저장 불가 */ }
export const GFX = ['high', 'mid', 'low'].includes(v) ? v : 'high';
export const GFX_LABEL = { high: '🌟 예쁘게', mid: '🙂 보통', low: '🪶 가볍게' };
export function setGfx(x, beforeReload) {
  if (x === GFX) return;
  try { localStorage.setItem(KEY, x); } catch { /* 저장 불가 */ }
  try { beforeReload?.(); } catch { /* 무시 */ }
  setTimeout(() => location.reload(), 250);
}
