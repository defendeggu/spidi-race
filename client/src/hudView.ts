import { freeRect, viewRect, type Rect } from './splitLayout';

function place(parent: HTMLElement, [x, y, w, h]: Rect, extra = '') {
  const el = document.createElement('div');
  // dividing lines between the views
  el.className = `hud-view${x > 0 ? ' beside' : ''}${y > 0 ? ' below' : ''}${extra}`;
  Object.assign(el.style, { left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` });
  parent.appendChild(el);
  return el;
}

/** HUD container over the view of player k of n. */
export function hudView(parent: HTMLElement, k: number, n: number) {
  return place(parent, viewRect(k, n));
}

/** Container for the quarter without a player (three players), otherwise null. */
export function freeView(parent: HTMLElement, n: number) {
  const r = freeRect(n);
  return r && place(parent, r, ' free-view');
}
