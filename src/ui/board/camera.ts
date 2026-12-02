// Camera math of v3's board: fit a set of Unsaids on screen, zoom around a point.
import type { Unsaid } from '../../domain/types.ts';
import { clamp } from '../../domain/rules.ts';

export const ZMIN = 0.3, ZMAX = 2.6;
export type Cam = { x: number; y: number; z: number };

/** the header and the tab bar cover the board's top and bottom */
export const TOP = 118, BOTTOM = 92;

function bbox(list: Unsaid[]) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const e of list) { x0 = Math.min(x0, e.pos.x - 70); y0 = Math.min(y0, e.pos.y - 60); x1 = Math.max(x1, e.pos.x + 70); y1 = Math.max(y1, e.pos.y + 95); }
  return { x0, y0, x1, y1 };
}
export function fitCam(W: number, H: number, list: Unsaid[], minZ = ZMIN, top = TOP): Cam {
  const w = W, h = H - top - BOTTOM; const b = bbox(list);
  const bw = b.x1 - b.x0 + 170, bh = b.y1 - b.y0 + 130;
  const z = clamp(Math.min(w / bw, h / bh, 1.15), minZ, ZMAX);
  return { z, x: w / 2 - ((b.x0 + b.x1) / 2) * z, y: top + h / 2 - ((b.y0 + b.y1) / 2) * z };
}
/** everything, unless that would be too small: then the five newest */
export function defaultCam(W: number, H: number, list: Unsaid[], top = TOP): Cam {
  const c = fitCam(W, H, list, ZMIN, top);
  if (c.z >= 0.66) return c;
  const latest = [...list].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5);
  return fitCam(W, H, latest, 0.66, top);
}
/** how big your galaxy is drawn behind the board */
export const galaxyScale = (list: Unsaid[]) => Math.max(460, ...list.map(e => Math.hypot(e.pos.x, e.pos.y) + 190)) / 1430;
