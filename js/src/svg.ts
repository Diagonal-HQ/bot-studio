/** A bot as an SVG, for a server, an email or a README. Works without a page. */
import { draw, POSES, read, type Bot, type Pose, type State } from "./core.js";

/** A colour as every program knows it: sRGB, weakened just enough for a screen to show it. */
const hex = (l: number, c: number, h: number): string => {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const z = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z, -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z, -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z];
  if (c > 0 && rgb.some((v) => v < -0.0005 || v > 1.0005)) return hex(l, Math.max(0, c - 0.004), h);
  return shortHex(rgb.map((v) => Math.round(255 * (v < 0.0031308 ? 12.92 * Math.max(0, v) : 1.055 * Math.min(1, v) ** (1 / 2.4) - 0.055))));
};
const shortHex = (rgb: number[]) => {
  const full = rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  return `#${full[0] === full[1] && full[2] === full[3] && full[4] === full[5] ? full[0]! + full[2] + full[4] : full}`;
};
const round = (n: number, dp = 1) => Math.round(n * 10 ** dp) / 10 ** dp || 0;
const fmt = (n: number, dp = 1) => `${round(n, dp)}`.replace(/^(-?)0\./, "$1.");
const seq = (nums: number[], dp = 1) => nums.reduce((s, n) => ((t) => s + (s && t[0] !== "-" ? ` ${t}` : t))(fmt(n, dp)), "");
const colour = (raw: string): [value: string, alpha: number] => {
  const [l, c, h, alpha] = (raw.match(/[\d.e-]+/g) || []).map(Number);
  if (raw.startsWith("oklch")) return [hex(l!, c!, h!), round(alpha ?? 1, 2)];
  if (raw.startsWith("rgb")) return [shortHex([l!, c!, h!]), round(alpha ?? 1, 2)];
  if (/^#[0-9a-f]{6}$/i.test(raw)) return [shortHex([0, 2, 4].map((i) => parseInt(raw.slice(i + 1, i + 3), 16))), 1];
  return [raw, 1];
};
const ink = (name: string, [value, a]: [string, number], solid = `${name}-opacity`) => ` ${name}="${value}"${a < 1 ? ` ${solid}="${fmt(a, 2)}"` : ""}`;
/** @internal */
export const escapeXml = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`).replace(/[^\t\n\r\x20-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, "");

/** Fits a closed smooth polygon with `k` tangent-aligned cubic Béziers (Schneider's 2-parameter least squares). */
const fitClosed = (pts: number[], k: number, limit: number) => {
  const count = pts.length / 2;
  const at = (j: number) => (((j % count) + count) % count) * 2;
  const tan = (j: number, sign: number) => {
    const dx = (pts[at(j + 1)]! - pts[at(j - 1)]!) * sign;
    const dy = (pts[at(j + 1) + 1]! - pts[at(j - 1) + 1]!) * sign;
    const m = Math.hypot(dx, dy) || 1;
    return [dx / m, dy / m] as const;
  };
  const segs: number[][] = [];
  for (let s = 0; s < k; s++) {
    const i0 = Math.round((s * count) / k);
    const i1 = Math.round(((s + 1) * count) / k);
    const n = i1 - i0;
    const [p0x, p0y, p3x, p3y] = [pts[at(i0)]!, pts[at(i0) + 1]!, pts[at(i1)]!, pts[at(i1) + 1]!];
    const [t0x, t0y] = tan(i0, 1);
    const [t3x, t3y] = tan(i1, -1);
    const dist = [0];
    for (let j = 1; j <= n; j++) dist.push(dist[j - 1]! + Math.hypot(pts[at(i0 + j)]! - pts[at(i0 + j - 1)]!, pts[at(i0 + j) + 1]! - pts[at(i0 + j - 1) + 1]!));
    const len = dist[n] || 1;
    let [c11, c12, c22, x1, x2] = [0, 0, 0, 0, 0];
    for (let j = 1; j < n; j++) {
      const u = dist[j]! / len;
      const v = 1 - u;
      const [b0, b1, b2, b3] = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u];
      const [a1x, a1y, a2x, a2y] = [b1 * t0x, b1 * t0y, b2 * t3x, b2 * t3y];
      const rx = pts[at(i0 + j)]! - (b0 + b1) * p0x - (b2 + b3) * p3x;
      const ry = pts[at(i0 + j) + 1]! - (b0 + b1) * p0y - (b2 + b3) * p3y;
      c11 += a1x * a1x + a1y * a1y;
      c12 += a1x * a2x + a1y * a2y;
      c22 += a2x * a2x + a2y * a2y;
      x1 += a1x * rx + a1y * ry;
      x2 += a2x * rx + a2y * ry;
    }
    const det = c11 * c22 - c12 * c12 || 1;
    const a = (c22 * x1 - c12 * x2) / det;
    const b = (c11 * x2 - c12 * x1) / det;
    if (a <= 0 || b <= 0 || a > len || b > len) return;
    const [c1x, c1y, c2x, c2y] = [p0x + a * t0x, p0y + a * t0y, p3x + b * t3x, p3y + b * t3y];
    for (let j = 1; j < n; j++) {
      const u = dist[j]! / len;
      const v = 1 - u;
      const bx = v * v * v * p0x + 3 * v * v * u * c1x + 3 * v * u * u * c2x + u * u * u * p3x;
      const by = v * v * v * p0y + 3 * v * v * u * c1y + 3 * v * u * u * c2y + u * u * u * p3y;
      if (Math.hypot(bx - pts[at(i0 + j)]!, by - pts[at(i0 + j) + 1]!) > limit) return;
    }
    segs.push([c1x, c1y, c2x, c2y, p3x, p3y]);
  }
  return segs;
};

/** Ramer-Douglas-Peucker simplification for noisy polylines (pencil outlines). */
const simplify = (pts: number[], eps: number) => {
  const n = pts.length / 2;
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const walk = (a: number, b: number) => {
    if (b - a < 2) return;
    const [x1, y1, x2, y2] = [pts[a * 2]!, pts[a * 2 + 1]!, pts[b * 2]!, pts[b * 2 + 1]!];
    const [dx, dy] = [x2 - x1, y2 - y1];
    const len = Math.hypot(dx, dy) || 1;
    let [far, at] = [0, a];
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * pts[i * 2]! - dx * pts[i * 2 + 1]! + x2 * y1 - y2 * x1) / len;
      if (d > far) [far, at] = [d, i];
    }
    if (far > eps) {
      keep[at] = 1;
      walk(a, at);
      walk(at, b);
    }
  };
  const mid = n >> 1;
  keep[mid] = 1;
  walk(0, mid);
  walk(mid, n - 1);
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(pts[i * 2]!, pts[i * 2 + 1]!);
  return out;
};

/** Shrinks a path from `core.ts` or `styles.ts`: fits cubics to 72-point blobs and emits compact relative commands. */
const compactPath = (d: string): string => {
  let [cx, cy, out] = [0, 0, ""];
  for (const part of d.split("M").slice(1)) {
    const closed = /[Zz]$/.test(part);
    let pts = (closed ? part.slice(0, -1) : part).split(",").map(Number);
    if (pts.length < 2) continue;
    const [sx, sy] = [round(pts[0]!), round(pts[1]!)];
    out += out ? `m${seq([sx - cx, sy - cy])}` : `M${seq([sx, sy])}`;
    [cx, cy] = [sx, sy];
    if (closed && pts.length >= 48) {
      const fitted = fitClosed(pts, 4, 0.08) || fitClosed(pts, 8, 0.08) || fitClosed(pts, 12, 0.08);
      if (fitted) {
        let [prevC2x, prevC2y, cmd] = [cx, cy, ""];
        fitted.forEach(([c1x, c1y, c2x, c2y, p3x, p3y], i) => {
          const [ex, ey] = i === fitted.length - 1 ? [sx, sy] : [round(p3x!), round(p3y!)];
          const [r1x, r1y, r2x, r2y] = [round(c1x!), round(c1y!), round(c2x!), round(c2y!)];
          const smooth = i > 0 && Math.hypot(r1x - (2 * cx - prevC2x), r1y - (2 * cy - prevC2y)) <= 0.06;
          const next = smooth ? "s" : "c";
          const vals = smooth ? [r2x - cx, r2y - cy, ex - cx, ey - cy] : [r1x - cx, r1y - cy, r2x - cx, r2y - cy, ex - cx, ey - cy];
          out += (next === cmd ? (vals[0]! < 0 ? "" : " ") : (cmd = next)) + seq(vals);
          [prevC2x, prevC2y, cx, cy] = [r2x, r2y, ex, ey];
        });
        out += "z";
        continue;
      }
      pts = simplify([...pts, pts[0]!, pts[1]!], 0.2).slice(0, -2);
    }
    const args: number[] = [];
    for (let i = 2; i < pts.length; i += 2) {
      const [px, py] = [round(pts[i]!), round(pts[i + 1]!)];
      if (px === cx && py === cy) continue;
      args.push(px - cx, py - cy);
      [cx, cy] = [px, py];
    }
    if (args.length) out += `l${seq(args)}`;
    if (closed) {
      out += "z";
      [cx, cy] = [sx, sy];
    }
  }
  return out;
};

class Outline {
  constructor(readonly d: string) {}
}

/** @internal */
export type Stop = [at: number, colour: string, alpha: number];
/** @internal */
export class Shade {
  stops: Stop[] = [];
  constructor(
    readonly kind: "linear" | "radial",
    readonly coords: number[],
  ) {}
  addColorStop(at: number, raw: string) {
    const [val, a] = colour(raw);
    this.stops.push([round(at, 2), val, a]);
  }
}
/** @internal */
export type Paint = [value: string, alpha: number] | Shade;
/** @internal */
export type Group = { t: "g"; tf?: ("s" | "t")[]; scale?: number; tx?: number; ty?: number; clip?: string; kids: Op[] };
/** @internal */
export type Op = Group | { t: "f"; d: string; fill: Paint; stroke?: Paint; w?: number } | { t: "s"; d: string; stroke: Paint; w: number };

class Sheet {
  fillStyle: string | Shade = "";
  strokeStyle: string | Shade = "";
  lineWidth = 1;
  lineCap = "";
  lineJoin = "";
  #stack: Group[] = [{ t: "g", kids: [] }];
  #frames: number[] = [];
  #at = [1, 0, 0];
  #was: number[][] = [];
  #cache = new Map<string, string>();
  get root() {
    return this.#stack[0]!;
  }
  #d(path: Outline) {
    let c = this.#cache.get(path.d);
    if (c === undefined) this.#cache.set(path.d, (c = compactPath(path.d)));
    return c;
  }
  #paint(style: string | Shade): Paint {
    return typeof style === "string" ? colour(style) : style;
  }
  #push(group: Group) {
    this.#stack.push(group);
    this.#frames[this.#frames.length - 1]!++;
  }
  save() {
    this.#stack.push({ t: "g", kids: [] });
    this.#frames.push(1);
    this.#was.push([...this.#at]);
  }
  restore() {
    this.#at = this.#was.pop()!;
    for (let n = this.#frames.pop()!; n--; ) {
      const top = this.#stack.pop()!;
      if (!top.kids.length) continue;
      const parent = this.#stack.at(-1)!;
      if (top.scale === undefined && top.tx === undefined && !top.clip) parent.kids.push(...top.kids);
      else parent.kids.push(top);
    }
  }
  scale(x: number) {
    this.#at[0]! *= x;
    const top = this.#stack.at(-1)!;
    if (top.kids.length || top.scale !== undefined) this.#push({ t: "g", tf: ["s"], scale: x, kids: [] });
    else {
      top.scale = x;
      (top.tf ||= []).push("s");
    }
  }
  translate(x: number, y: number) {
    this.#at[1]! += x * this.#at[0]!;
    this.#at[2]! += y * this.#at[0]!;
    const top = this.#stack.at(-1)!;
    if (top.kids.length || top.tx !== undefined) this.#push({ t: "g", tf: ["t"], tx: x, ty: y, kids: [] });
    else {
      [top.tx, top.ty] = [x, y];
      (top.tf ||= []).push("t");
    }
  }
  getTransform() {
    const [a, e, f] = this.#at;
    return { a, e, f };
  }
  clip(path: Outline) {
    this.#stack.at(-1)!.clip = this.#d(path);
  }
  fill(path: Outline) {
    const paint = this.#paint(this.fillStyle);
    // Pixel runs sit on an even cell grid; expressing them in integer cell units halves their size with zero rounding error.
    if (path.d.includes("h")) {
      let [x0, y0, cell, cx, cy, d] = [0, 0, 0, 0, 0, ""];
      for (const [, xs, ys, ws, hs] of path.d.matchAll(/M([^,]+),([^h]+)h([^v]+)v([^h]+)h[^z]+z/g)) {
        if (!cell) [x0, y0, cell] = [+xs!, +ys!, +hs!];
        const [gx, gy, gw] = [Math.round((+xs! - x0) / cell), Math.round((+ys! - y0) / cell), Math.round(+ws! / cell)];
        d += `${d ? `m${seq([gx - cx, gy - cy], 0)}` : "M0 0"}h${gw}v1h-${gw}z`;
        [cx, cy] = [gx, gy];
      }
      this.#stack.at(-1)!.kids.push({ t: "g", tf: ["t", "s"], tx: x0, ty: y0, scale: cell, kids: [{ t: "f", d, fill: paint }] });
      return;
    }
    // Riso halftone dots arrive as filled circle arcs; grouping them by radius as round-capped dots is 5x smaller.
    if (path.d.includes("a")) {
      const buckets = new Map<number, [number, number][]>();
      for (const [, xs, ys, rs] of path.d.matchAll(/M([^,]+),([^a]+)a([^,]+),[^M]+/g)) {
        const r = round(+rs!);
        const list = buckets.get(r) || [];
        list.push([round(+xs! + +rs!), round(+ys!)]);
        buckets.set(r, list);
      }
      const kids = this.#stack.at(-1)!.kids;
      for (const [r, pts] of buckets) {
        let [cx, cy, d] = [0, 0, ""];
        for (const [x, y] of pts) {
          d += `${d ? `m${seq([x - cx, y - cy])}` : `M${seq([x, y])}`}h0`;
          [cx, cy] = [x, y];
        }
        kids.push({ t: "s", d, stroke: paint, w: round(r * 2) });
      }
      return;
    }
    this.#stack.at(-1)!.kids.push({ t: "f", d: this.#d(path), fill: paint });
  }
  stroke(path: Outline) {
    const d = this.#d(path);
    const stroke = this.#paint(this.strokeStyle);
    const w = round(this.lineWidth, 2);
    const kids = this.#stack.at(-1)!.kids;
    const prev = kids.at(-1);
    if (prev && prev.t === "f" && prev.d === d && !prev.stroke) {
      prev.stroke = stroke;
      prev.w = w;
    } else kids.push({ t: "s", d, stroke, w });
  }
  createLinearGradient(x1: number, y1: number, x2: number, y2: number) {
    return new Shade("linear", [x1, y1, x2, y2]);
  }
  createRadialGradient(fx: number, fy: number, _: number, cx: number, cy: number, r: number) {
    return new Shade("radial", [cx, cy, r, fx, fy]);
  }
}

/** @internal Records one frame of drawing operations without needing a DOM canvas. */
export const record = (bot: Bot, size: number, pose: Pose) => {
  const sheet = new Sheet();
  const real = globalThis.Path2D;
  globalThis.Path2D = Outline as never;
  let frame: readonly [number, number, number];
  try {
    frame = draw(sheet as never, bot, size, pose, size);
  } finally {
    globalThis.Path2D = real;
  }
  return { root: sheet.root, frame };
};

/** The bot as SVG text, `size` pixels tall (64 unless said). */
export function svg(bot: Bot, { state = "idle" as State, size = 64 } = {}): string {
  const width = Math.round((size / 1.08) * 100) / 100;
  const label = `${read(bot).seed}, ${state}`;
  // The same picture always has the same IDs, so two of it on a page can share them and two others never clash.
  let hash = 5381;
  for (const c of JSON.stringify([read(bot), state, size])) hash = (Math.imul(hash, 33) ^ c.charCodeAt(0)) >>> 0;
  const prefix = `b${(hash % 46656).toString(36)}`;
  const { root } = record(bot, size, (POSES[state] || POSES.idle)[0]!);

  const uses = new Map<string, number>();
  const count = (ops: Op[]) => {
    for (const op of ops) {
      if (op.t === "g") {
        if (op.clip) uses.set(op.clip, (uses.get(op.clip) || 0) + 1);
        count(op.kids);
      } else uses.set(op.d, (uses.get(op.d) || 0) + 1);
    }
  };
  count(root.kids);

  let made = 0;
  const nextId = () => `${prefix}${(made++).toString(36)}`;
  let defs = "";
  const pathIds = new Map<string, string>();
  const gradIds = new Map<string, string>();
  const stopIds = new Map<string, string>();

  const shapeTag = (d: string, attrs: string) => {
    if ((uses.get(d) || 0) < 2) return `<path d="${d}"${attrs}/>`;
    let id = pathIds.get(d);
    if (!id) {
      pathIds.set(d, (id = nextId()));
      defs += `<path id="${id}" d="${d}"/>`;
    }
    return `<use href="#${id}"${attrs}/>`;
  };
  const paintAttr = (name: string, p: Paint) => {
    if (Array.isArray(p)) return ink(name, p);
    const coords = p.coords.map((n) => fmt(n, 2));
    const place = p.kind === "linear" ? `x1="${coords[0]}" y1="${coords[1]}" x2="${coords[2]}" y2="${coords[3]}"` : `cx="${coords[0]}" cy="${coords[1]}" r="${coords[2]}" fx="${coords[3]}" fy="${coords[4]}"`;
    const stops = p.stops.map(([at, val, a]) => `<stop offset="${fmt(at, 2)}"${ink("stop-color", [val, a], "stop-opacity")}/>`).join("");
    const key = `${p.kind}:${place}:${stops}`;
    let id = gradIds.get(key);
    if (!id) {
      gradIds.set(key, (id = nextId()));
      const base = stopIds.get(stops);
      if (base) defs += `<${p.kind}Gradient id="${id}" href="#${base}" ${place}/>`;
      else {
        stopIds.set(stops, id);
        defs += `<${p.kind}Gradient id="${id}" gradientUnits="userSpaceOnUse" ${place}>${stops}</${p.kind}Gradient>`;
      }
    }
    return ` ${name}="url(#${id})"`;
  };

  const emit = (ops: Op[]): string => {
    let out = "";
    for (const op of ops) {
      if (op.t === "g") {
        const tf = (op.tf || []).map((k) => (k === "s" ? `scale(${+op.scale!.toFixed(5)})` : `translate(${fmt(op.tx!, 2)},${fmt(op.ty!, 2)})`)).join(" ");
        const attrs = [tf ? `transform="${tf}"` : ""];
        if (op.clip) {
          const cid = nextId();
          defs += `<clipPath id="${cid}">${shapeTag(op.clip, "")}</clipPath>`;
          attrs.push(`clip-path="url(#${cid})"`);
        }
        const a = attrs.filter(Boolean).join(" ");
        // A group with only a transform around a single shape can put that transform right on the shape.
        if (a && !op.clip && op.kids.length === 1 && op.kids[0]!.t !== "g") out += emitOne(op.kids[0]!, ` ${a}`);
        else out += a ? `<g ${a}>${emit(op.kids)}</g>` : emit(op.kids);
      } else out += emitOne(op, "");
    }
    return out;
  };
  const emitOne = (op: Exclude<Op, Group>, extra: string) => {
    if (op.t === "f") {
      let a = paintAttr("fill", op.fill);
      if (op.stroke) a += `${paintAttr("stroke", op.stroke)} stroke-width="${fmt(op.w!, 2)}"`;
      return shapeTag(op.d, a + extra);
    }
    return shapeTag(op.d, ` fill="none"${paintAttr("stroke", op.stroke)} stroke-width="${fmt(op.w, 2)}"${extra}`);
  };

  const body = emit(root.kids);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${size}" viewBox="0 0 ${width} ${size}" role="img" aria-label="${escapeXml(label)}">${defs ? `<defs>${defs}</defs>` : ""}<g stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`;
}
