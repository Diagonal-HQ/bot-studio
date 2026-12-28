/** Four more ways to draw a bot: pencil, pixel, neon and riso. Importing this is all it takes; without it, bots saved
 *  with one of these are glossy. Each gets the same outlines and paints them its own way. */
import { playing, read, styles, type Part, type Style } from "./core.js";
import { FINE, raster } from "./raster.js";

const line = (p: ArrayLike<number>, open: number, dx = 0, dy = 0) => new Path2D(`M${Array.from(p, (v, i) => v + (i % 2 ? dy : dx))}${open ? "" : "Z"}`);
const box = (p: Float32Array) => {
  const x = p.filter((_, i) => !(i % 2));
  const y = p.filter((_, i) => i % 2);
  return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)] as const;
};
type Ctx = CanvasRenderingContext2D;
const fill = (ctx: Ctx, path: Path2D, colour: string) => {
  ctx.fillStyle = colour;
  ctx.fill(path);
};
const stroke = (ctx: Ctx, path: Path2D, width: number, colour: string) => {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.stroke(path);
};
const plain = (ctx: Ctx, path: Path2D, width: number, colour: string) => (width ? stroke(ctx, path, width, colour) : fill(ctx, path, colour));
/** Dice that fall the same way for the same words, so a bot's wobble is its own. */
const dice = (words: string) => {
  let h = 2166136261;
  for (const c of words) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  return () => {
    let t = (h = (h + 0x9e3779b9) | 0);
    t = Math.imul(t ^ (t >>> 16), 0x21f0aaad);
    t = Math.imul(t ^ (t >>> 15), 0x735a2d97);
    return ((t ^ (t >>> 15)) >>> 0) / 2 ** 32;
  };
};

const PAPER = "#fbf8f0";
const graphite = (alpha: number) => `rgb(38 34 44/${alpha})`;
const pencil: Style = (ctx, parts, colour, size, _, bot) => {
  const fine = size > 31;
  parts.forEach(([role, width, p], i) => {
    const path = line(p, width);
    if (role === 3) return plain(ctx, path, width, PAPER);
    if (width) return stroke(ctx, path, width, graphite(0.9));
    const next = dice(read(bot).seed + i);
    const [x0, y0, x1, y1] = box(p);
    const w = x1 - x0;
    const h = y1 - y0;
    const dark = role < 3 && role > 0;
    fill(ctx, path, dark ? "#3b3742" : PAPER);
    ctx.save();
    ctx.clip(path);
    // The colour is laid on a little out of place, as a hurried crayon would.
    if (!dark) fill(ctx, line(p, 0, 1.2, 1.2), colour(role === 4 ? 5 : 0, 0.42));
    if (fine && role !== 4) {
      let hatch = "";
      for (let x = role === 2 ? 0 : w * 0.62; x < w + h; x += 1.9 + next() * 0.9) hatch += `M${[x0 + x + next() - 0.5, y0, x0 + x - h * 0.55 + (next() - 0.5) * 1.5, y1]}`;
      stroke(ctx, new Path2D(hatch), 0.55, role === 2 ? colour(11, 0.16) : graphite(0.32));
    }
    ctx.restore();
    if (fine) for (let k = 0; k < 3; k++) stroke(ctx, line(p.map((v) => v + (next() - 0.5) * 0.55), 0), 0.9, graphite(0.62));
    else stroke(ctx, path, 3.4, graphite(0.95));
  });
};

const neon: Style = (ctx, parts, colour, size) => {
  for (const [role, width, p] of parts) {
    const path = line(p, width);
    const visor = role === 2;
    if (!width && role !== 3) fill(ctx, path, "rgb(14 8 26/.94)");
    const w = visor ? 1 : size < 32 ? 3.2 : 1.8;
    for (const [ring, alpha] of [[7, 0.1], [4.5, 0.16], [2.4, 0.35], [1, 1]] as const) stroke(ctx, path, w * ring, colour([0, 10, 0, 9, 5, 0][role]!, alpha * (visor ? 0.55 : 1)));
    if (role !== 3 && !visor) stroke(ctx, path, w * 0.4, colour(11, 0.75));
    if (role === 3 && !width) fill(ctx, path, colour(9, 0.9));
  }
};

const NAVY = "#26305e";
const CREAM = "#fff6e0";
const riso: Style = (ctx, parts, colour, size) => {
  const off = size > 31 ? 1.5 : 0;
  for (const [role, width, p] of parts) {
    const path = line(p, width);
    if (role === 3 || width) {
      plain(ctx, path, width, role === 3 ? CREAM : NAVY);
      continue;
    }
    fill(ctx, path, CREAM);
    // Each colour is its own print, never quite lined up.
    const shell = !(role % 5);
    fill(ctx, line(p, 0, off, off * 0.7), shell ? colour(0) : role === 4 ? colour(5) : NAVY);
    if (shell && size > 47) {
      const [x0, y0, x1, y1] = box(p);
      let dots = "";
      let odd = 0;
      for (let y = y0; y < y1; y += 2.7, odd ^= 1)
        for (let x = x0 + odd * 1.35; x < x1; x += 2.7) {
          const r = Math.min(1.5, ((((x - x0) / (x1 - x0)) * 0.55 + ((y - y0) / (y1 - y0)) * 0.75 - 0.62) * 2.2));
          if (r > 0) dots += `M${x - r},${y}a${r},${r} 0 1 0 ${r * 2},0a${r},${r} 0 1 0 ${-r * 2},0`;
        }
      ctx.save();
      ctx.clip(path);
      fill(ctx, new Path2D(dots), "rgb(38 48 94/.75)");
      ctx.restore();
    }
    stroke(ctx, path, size < 32 ? 3.6 : 1.7, NAVY);
  }
};

/** Painted on a small grid, then every cell takes the colour most of it has. */
const pixel: Style = (ctx, parts, colour, size) => {
  const { a: scale, e: left, f: top } = ctx.getTransform();
  const rows = Math.min(44, Math.max(16, Math.round(size < 60 ? size * 0.8 : 44)));
  // Cells are whole pixels of the canvas, and their edges lie between them, so nothing is blurred.
  const cell = Math.max(1, Math.round((scale * (size < 24 ? 84 : 112)) / rows)) / scale;
  // An odd number across, so the middle bar of three has a cell to itself.
  const cols = 2 * Math.ceil(58 / cell) + 1;
  const x0 = (Math.round(50 * scale + left - (cols / 2) * cell * scale) - left) / scale;
  const deep = Math.ceil(122 / cell);
  const y0 = (Math.round(108 * scale + top - deep * cell * scale) - top) / scale;
  /** The run of whole cells nearest to one from `from` to `to`, about its own middle. */
  const whole = (from: number, to: number, origin: number) => {
    const n = Math.max(1, Math.round((to - from) / cell));
    return [origin + Math.round((from + to) / 2 / cell - origin / cell - n / 2) * cell, n * cell] as const;
  };
  // Eyes, visors and lights sit on whole cells, so a pair comes out as twins.
  const snapped = parts.map(([role, width, p]): Part => {
    if (width || role < 2 || role > 4) return [role, width, p];
    const [bx, by, right, bottom] = box(p);
    const [x, w] = whole(bx, right, x0);
    const [y, h] = whole(by, bottom, y0);
    return [role, 0, p.map((v, i) => (i % 2 ? y + ((v - by) / (bottom - by)) * h : x + ((v - bx) / (right - bx)) * w))];
  });
  const fine = raster(snapped, 2.9, cols, deep, cell, x0, y0);
  const grid = Array.from({ length: cols * deep }, (_, i) => {
    const votes = new Array<number>(13).fill(0);
    for (let k = 0; k < FINE * FINE; k++) votes[fine[(((i / cols) | 0) * FINE + ((k / FINE) | 0)) * cols * FINE + (i % cols) * FINE + (k % FINE)]!]! += 4;
    // Mostly empty is empty; and eyes a cell wide survive.
    if (votes[0]! > 18) return 0;
    votes[0] = 0;
    votes[10]! *= 1.25;
    return votes.indexOf(Math.max(...votes));
  });
  // A lit edge along the top of each shell and a shaded one along the bottom.
  const lit = grid.map((c, i) => (c !== 1 ? c : grid[i + cols] === 7 ? 2 : grid[i - cols] === 7 ? 4 : 1));
  for (const c of new Set(lit)) {
    if (!c) continue;
    let path = "";
    for (let i = 0; i < lit.length; i++) {
      if (lit[i] !== c) continue;
      const from = i;
      while (lit[i + 1] === c && (i + 1) % cols) i++;
      path += `M${x0 + (from % cols) * cell},${y0 + ((from / cols) | 0) * cell}h${(i - from + 1) * cell}v${cell}h${(from - i - 1) * cell}z`;
    }
    fill(ctx, new Path2D(path), colour(c - 1));
  }
};

Object.assign(styles, { 2: pencil, 3: pixel, 4: neon, 5: riso });
// Avatars drawn before this arrived.
playing.forEach((_, avatar) => void avatar.connectedCallback());
