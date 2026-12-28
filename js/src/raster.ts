/** Paints outlines on a small grid with no canvas: for the pixel style, and for seeing a bot from across the room. */
import type { Part } from "./core.js";

/** Samples along each side of a cell. */
export const FINE = 3;
/** Each sample's colour as `Colour` numbers them, plus one; 0 where nothing is drawn. The grid's top left is at `x0`,
 *  `y0` in the bot's units, and a cell is `cell` of them. */
export function raster(parts: Part[], ink: number, cols: number, rows: number, cell: number, x0: number, y0: number): Uint8Array {
  const across = cols * FINE;
  const down = rows * FINE;
  const grid = new Uint8Array(across * down);
  const step = cell / FINE;
  for (const [role, line, p] of parts) {
    const n = p.length / 2;
    const X = (i: number) => (p[(i % n) * 2]! - x0) / step - 0.5;
    const Y = (i: number) => (p[(i % n) * 2 + 1]! - y0) / step - 0.5;
    const reach = (from: number, to: number, most: number) => [Math.max(0, Math.ceil(from)), Math.min(most - 1, Math.floor(to))] as const;
    const fill = (colour: number) => {
      for (let y = 0; y < down; y++) {
        const cuts: number[] = [];
        for (let i = 0; i < n; i++) if (Y(i) > y !== Y(i + 1) > y) cuts.push(X(i) + ((X(i + 1) - X(i)) * (y - Y(i))) / (Y(i + 1) - Y(i)));
        cuts.sort((a, b) => a - b);
        for (let k = 0; k + 1 < cuts.length; k += 2) {
          const [from, to] = reach(cuts[k]!, cuts[k + 1]!, across);
          for (let x = from; x <= to; x++) grid[y * across + x] = colour + 1;
        }
      }
    };
    const stroke = (width: number, colour: number) => {
      const r = width / step / 2;
      for (let i = 0; i < (line ? n - 1 : n); i++) {
        const x1 = X(i);
        const y1 = Y(i);
        const ex = X(i + 1) - x1;
        const ey = Y(i + 1) - y1;
        const [left, right] = reach(Math.min(x1, x1 + ex) - r, Math.max(x1, x1 + ex) + r, across);
        const [top, bottom] = reach(Math.min(y1, y1 + ey) - r, Math.max(y1, y1 + ey) + r, down);
        for (let y = top; y <= bottom; y++)
          for (let x = left; x <= right; x++) {
            const t = Math.min(1, Math.max(0, ((x - x1) * ex + (y - y1) * ey) / (ex * ex + ey * ey || 1)));
            if (Math.hypot(x - x1 - ex * t, y - y1 - ey * t) <= r) grid[y * across + x] = colour + 1;
          }
      }
    };
    if (role === 3) line ? stroke(line, 9) : fill(9);
    else if (role === 1) {
      stroke(line + ink, 6);
      line ? stroke(2.4, 1) : fill(6);
    } else {
      if (role !== 2) stroke(ink * 2, 6);
      fill([0, 0, 7, 0, 5, 0][role]!);
    }
  }
  return grid;
}
