// 화질 설정 (이 기기에만 저장): high 예쁘게 · mid 보통 · low 가볍게 — 바꾸면 다시 불러와 적용
const KEY = 'seoabeen.gfx';
let v = 'high'; try { v = localStorage.getItem(KEY) || 'high'; } catch { /* 저장 불가 */ }
export const GFX = ['high', 'mid', 'low', 'xlow'].includes(v) ? v : 'high';
export const LIGHT = GFX === 'low' || GFX === 'xlow';
export const GFX_LABEL = { high: '🌟 예쁘게', mid: '🙂 보통', low: '🪶 가볍게', xlow: '🐢 아주 가볍게' };
export const GFX_KEYS = ['high', 'mid', 'low', 'xlow'];
/** 멀리 있는 것 안 그리기: 아주 가볍게에서는 안개를 가까이 */
export const FOG = GFX === 'xlow' ? [20, 46] : [45, 95];
/** 3D 그림(텍스처) 최대 크기: 메모리 절약 */
export const TEX_MAX = GFX === 'xlow' ? 512 : GFX === 'low' ? 1024 : 0;
let fps = false; try { fps = localStorage.getItem('seoabeen.fps') === '1'; } catch { /* */ }
export const SHOW_FPS = fps;
export function setShowFps(on) { try { localStorage.setItem('seoabeen.fps', on ? '1' : '0'); } catch { /* */ } }
export function setGfx(x, beforeReload) {
  if (x === GFX) return;
  try { localStorage.setItem(KEY, x); } catch { /* 저장 불가 */ }
  try { beforeReload?.(); } catch { /* 무시 */ }
  setTimeout(() => location.reload(), 250);
}
