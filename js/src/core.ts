/** Showing bots: `<bot-avatar>`, and drawing one on a canvas. From a name to a robot in under 5 KB zipped, with no images
 *  and nothing to load; `npm test` fails if that stops being true, so everything here is written with its size in mind.
 *  A name gives numbers and parts, those give outlines, and a style puts paint on them. */
export type State = "idle" | "working" | "approval" | "question" | "done" | "failed" | "offline";
/** The `<bot-avatar>` element. */
export interface BotAvatar extends HTMLElement {
  set bot(bot: Bot);
  connectedCallback(): void;
}
declare global {
  interface HTMLElementTagNameMap {
    "bot-avatar": BotAvatar;
  }
}
/** What to save for a bot: its name, and only what was changed. */
export interface Recipe {
  v: number;
  seed: string;
  /** Which roll of the name's dice, once shuffled. */
  mix?: string;
  o?: Record<string, unknown>;
}
/** A bot anywhere one is asked for: a name, a saved recipe, or that recipe as JSON. */
export type Bot = string | Recipe;
/** Changes from standing at rest, in twentieths: bob, squash, tilt, eyes open, eyes wide, brow, gaze x and y, left arm,
 *  right arm, face (1 happy, 2 crossed, 3 shut), washed out. */
export type Pose = (number | undefined)[];

/** Each state's frames. */
export const POSES: Record<State, Pose[]> = {
  idle: [[], [, , , -18, 3]],
  working: [
    [40, 1, , , , , , 30, 7, 7],
    [-20, , -1, , , , 30, , 8, 22],
    [50, 1, 1, , , , -30, 30, 10, 4],
    [-20, , , , , , -30, , 22, 8],
  ],
  approval: [[-20, , , 3, 2, , , , , 40]],
  question: [[, , 3, , , 20, , -24, 18]],
  done: [[-30, , , , , , , , 30, 30, 20]],
  failed: [[40, 1, -2, , , , , , -4, -4, 40]],
  offline: [[50, 1, , , , , , , , , 60, 1]],
};
/** What a recipe may change: numbers, then parts. The names seed each one's dice too, so they are frozen. */
const KEYS = "headW,headH,round,taper,visorW,visorH,visorY,eyeW,eyeH,eyeGap,eyeY,eyeTilt,bodyW,bodyH,arms,topSize,sideSize,hue,chroma,light,glow,top,side,eyes,visor,chest,skin".split(",");
/** Each part's options by their second and third letters, which tell them all apart (`tables.ts` has them in full). */
const OPTIONS = "onntwiinolpralap onodhoarorol ilouquidotla anascrogar igeaartaon lolaenixeois".split(" ");
/** Opt-in head shapes by their first two letters (1-indexed): triangle, inverted, diamond, pentagon, hexagon, arch, star, cloud. */
const HEAD_SHAPES = " trindipehearstcl";
/** Per-head-shape visor fit in twentieths: scale and y shift. */
const HEAD_FIT = [20, 0, 14, 4, 14, -4, 14, 0, 16, 2, 17, 0, 18, 2, 13, 1, 16, 0];

export const read = (bot: Bot): Recipe => {
  try {
    const r = JSON.parse(bot as string);
    if (r.seed) return r;
  } catch {}
  return ((bot as Recipe).seed ? bot : { seed: bot }) as Recipe;
};

// What version 1 gives a name is frozen (docs/VERSIONS.md): these ten characters in this order, and the colours in theirs.
/** The first 17 of `KEYS`. */
const NUMBERS = [
  [1.6, 1.5, 0.35, 0.03, 0.03, 0.03, 0.03, 0.4, 0.6, 0.9, 0.05, 0.05, 1.3, 1, 0.5, 0.1, 0.1], // how far a name strays
  [30, 24, 2, -0.22, 0.55, 0.34, -0.15, 2.6, 2.6, 7, -0.35, -0.45, 15, 12, 4, 0.6, 0.6], // least
  [45, 38, 7, 0.22, 0.92, 0.8, 0.3, 9, 11, 19, 0.35, 0.45, 30, 22, 9, 1.5, 1.5], // most
  [40, 33, 2.6, 0, 0.76, 0.5, 0.1, 4.4, 6.8, 12, 0, 0, 22, 17, 6, 1, 1], // Classic
  [41, 29, 5.6, 0, 0.8, 0.68, 0.02, 4.4, 6, 12, 0, 0, 20, 17, 6, 1, 1], // Telly
  [33, 36, 2.2, 0.13, 0.84, 0.42, 0.12, 4.4, 6.8, 10, 0, 0, 19, 17, 6, 1, 1], // Egg
  [38, 32, 2.8, 0.17, 0.72, 0.46, 0.16, 4.4, 6.8, 12, 0, 0, 25, 17, 6, 1, 1], // Bell
  [37, 34, 2.1, 0, 0.7, 0.7, 0.06, 4.8, 5.2, 10, 0, 0, 22, 17, 6, 1, 1], // Diver
  [41, 29, 2.7, 0.05, 0.78, 0.52, 0.12, 4.4, 6.8, 13, 0, 0.12, 19, 17, 6, 1, 1], // Cat
  [41, 26, 4.2, 0.1, 0.82, 0.42, 0.05, 6.4, 4, 14, 0, 0, 29, 16, 8, 1, 1], // Tank
  [38, 32, 3, -0.08, 0.84, 0.5, 0.02, 4.4, 5.2, 15, 0, 0, 22, 17, 6, 1, 1], // Goggles
  [31, 34, 4.6, 0, 0.8, 0.36, -0.02, 4.4, 7, 9.5, 0, 0, 21, 17, 6, 1, 1], // Tower
  [36, 34, 2.3, -0.15, 0.8, 0.46, 0.04, 5.4, 7.6, 11, 0, 0, 22, 17, 6, 1, 1], // Peanut
];
/** The tops, sides, eyes and visors that suit each character, by their places in `OPTIONS`. */
const SUITS = [
  "01", "01", "01", "0", // Classic
  "210", "05", "20", "2", // Telly
  "50", "01", "14", "01", // Egg
  "46", "04", "30", "0", // Bell
  "73", "25", "14", "1", // Diver
  "0", "3", "05", "0", // Cat
  "04", "51", "32", "0", // Tank
  "35", "02", "14", "3", // Goggles
  "17", "52", "02", "02", // Tower
  "20", "04", "10", "0", // Peanut
];
/** Body colours far enough apart to name: hue, strength, lightness. */
export const COLOURS = [
  [52, 0.17, 0.72],
  [25, 0.2, 0.63],
  [350, 0.18, 0.72],
  [315, 0.19, 0.62],
  [285, 0.17, 0.58],
  [255, 0.16, 0.65],
  [215, 0.13, 0.75],
  [178, 0.13, 0.78],
  [145, 0.18, 0.72],
  [118, 0.19, 0.83],
  [92, 0.17, 0.86],
  [80, 0.012, 0.9],
  [270, 0.03, 0.55],
];
/** The small parts, in eighths. Each: whose it is (1 on: tops, 8 on: sides, 16 on: chests, 24 on: faces, 28 on: visors, plus
 *  the option), what it is, its line's width, and how many points follow. With none it is a `blob`: x, y, half its width,
 *  half its height, squareness and turn. */
const SHAPES = [
  1, 1, 24, 2, 0, 40, 0, -88,
  1, 4, 0, 0, 0, -88, 34, 34, 16, 0,
  2, 1, 24, 2, 0, 40, 40, -88,
  2, 4, 0, 0, 40, -88, 34, 34, 16, 0,
  3, 0, 0, 10, -24, 53, -48, 31, -43, -9, -29, -45, -10, -70, 10, -70, 29, -45, 43, -9, 48, 31, 24, 53,
  4, 1, 0, 0, 0, -4, 40, 32, 32, 0,
  4, 4, 0, 0, 0, -40, 64, 28, 24, 0,
  5, 4, 0, 0, 52, -40, 56, 30, 14, -4,
  6, 3, 20, 0, 0, -52, 120, 30, 16, 0,
  7, 0, 0, 0, 0, 12, 126, 48, 26, 0,
  9, 0, 0, 0, 0, 24, 37, 64, 21, 0,
  10, 1, 0, 0, 12, 24, 43, 84, 22, 0,
  10, 4, 0, 0, 32, 24, 21, 51, 21, 0,
  11, 0, 0, 8, -36, 72, -60, 20, -20, -41, 14, -71, 33, -63, 57, -11, 80, 71, 46, 101,
  12, 4, 0, 8, -24, 9, -26, -33, 14, -77, 46, -103, 62, -104, 64, -62, 52, 12, 20, 38,
  13, 4, 0, 0, 14, 16, 32, 37, 40, 0,
  16, 3, 0, 0, 0, 0, 27, 27, 16, 0,
  17, 3, 0, 16, 0, -11, 2, -17, 12, -25, 27, -22, 35, -9, 27, 7, 12, 21, 2, 32, 0, 37, -2, 32, -12, 21, -27, 7, -35, -9, -27, -22, -12, -25, -2, -17,
  18, 3, 0, 0, -37, 0, 11, 26, 32, 0,
  18, 3, 0, 0, 0, 0, 11, 26, 32, 0,
  18, 3, 0, 0, 37, 0, 11, 26, 32, 0,
  19, 3, 0, 10, 0, -40, 10, -14, 38, -12, 17, 5, 24, 32, 0, 18, -24, 32, -17, 5, -38, -12, -10, -14,
  25, 3, 27, 9, -37, 18, -34, 1, -26, -13, -14, -22, 0, -26, 14, -22, 26, -13, 34, 1, 37, 18,
  26, 3, 26, 2, -34, 34, 34, -34,
  26, 3, 26, 2, -34, -34, 34, 34,
  27, 3, 19, 3, -40, 12, 0, 24, 40, 12,
  28, 2, 0, 0, 0, 0, 64, 64, 25, 0,
  29, 2, 0, 0, 0, 0, 64, 64, 17, 0,
  30, 2, 0, 0, 0, 0, 64, 64, 48, 0,
  31, 2, 0, 0, 30, 0, 32, 59, 18, 0,
];

/** A list of exactly so many numbers. */
type Numbers<Length, List extends number[] = []> = List["length"] extends Length ? List : Numbers<Length, [...List, number]>;
/** One outline: what it is (0 shell, 1 dark, 2 visor, 3 glow, 4 accent, 5 head), its line's width (0 when filled), and
 *  its points as x, y, x, y… */
export type Part = [role: number, line: number, points: number[]];
/** Every value a bot is made with, and its outlines from back to front, in a box 100 wide with its neck at 74 and its feet
 *  at 106. */
export const shape = (bot: Bot, pose: Pose = [], bust = false): [values: number[], parts: Part[]] => {
  const { seed, mix, o = {} } = read(bot);
  /** Each trait has dice of its own, so changing one never moves another: FNV-1a, then SplitMix32, from 0 to 1. */
  const dice = (trait: string) => {
    let h = 2166136261;
    for (const c of new TextEncoder().encode(trait + "\0" + seed + (mix ? "/" + mix : ""))) h = Math.imul(h ^ c, 16777619);
    return () => {
      let t = (h += 0x9e3779b9);
      t = Math.imul(t ^ (t >>> 16), 0x21f0aaad);
      t = Math.imul(t ^ (t >>> 15), 0x735a2d97);
      return ((t ^ (t >>> 15)) >>> 0) / 2 ** 32;
    };
  };
  const one = <T>(trait: string, list: ArrayLike<T>) => list[Math.floor(dice(trait)() * list.length)]!;
  const who = +one("archetype", "0123456789");
  const paint = one("colour", COLOURS);
  const d: number[] = [];
  KEYS.forEach((key, i) => {
    const own = o[key] as number;
    const set = own === +own;
    let x = own;
    if (i > 20) {
      x = OPTIONS[i - 21]!.indexOf(`${own}`.slice(1, 3)) >> 1;
      if (x < 0 && i < 26) {
        x = +one(key, i > 24 ? "00123" : SUITS[who * 4 + i - 21]!);
        // Ears and horns only suit no hat, an antenna or a fin.
        if (i === 22 && (x === 3 || x === 4) && d[21]! > 1 && d[21] !== 3) x = 0;
      }
    } else if (i > 16) {
      if (!set) x = i > 19 ? one(key, [215, 215, 215, 175, 95, 330]) : paint[i - 17]!;
    } else {
      const roll = dice(key);
      const n = (row: number) => NUMBERS[row]![i]!;
      const clamp = (v: number, least: number, most: number) => Math.min(most, Math.max(least, v));
      // The character's own number, strayed from by a bell curve no further than two of its steps.
      x = clamp(set ? own : n(3 + who) + clamp(Math.sqrt(-2 * Math.log(roll() + 2 ** -30)) * Math.cos(6.2831853 * roll()), -2, 2) * n(0), n(1), n(2));
    }
    d[i] = Math.round(x * 1000) / 1000;
  });
  const [headW, headH, round, taper, visorW, visorH, visorY, eyeW, eyeH, eyeGap, eyeY, eyeTilt, bodyW, bodyH, arms, topSize, sideSize, , , , , top, side, eyes, visor, chest] = d as Numbers<27>;
  const [bob, squash, tilt, open, wide, brow, gazeX, gazeY, armL, armR, face] = Array.from({ length: 11 }, (_, i) => pose[i]! / 20 || 0) as Numbers<11>;

  const parts: Part[] = [];
  let points: number[];
  /** 1 while drawing what moves with the head. */
  let tipped = 0;
  const part = (role: number, line: number) => parts.push([role, line, (points = [])]);
  const turned = (x: number, y: number, by: number) => [x * Math.cos(by) - y * Math.sin(by), x * Math.sin(by) + y * Math.cos(by)] as const;
  const dot = (x: number, y: number) => {
    [x, y] = turned(x - 50, (y - 74) * (1 - squash * tipped), tilt * tipped);
    points.push(50 + x, 74 + y + bob * tipped);
  };
  const bend = (v: number, n: number) => Math.sign(v) * Math.abs(v) ** (2 / n);
  /** What nearly everything is: an ellipse at `n` 2, squarer the higher it goes, narrower at the top with `taper`. */
  const blob = (role: number, cx: number, cy: number, w: number, h: number, n: number, taper = 0, turn = 0, line = 0) => {
    part(role, line);
    for (let i = 0; i < 6.25; i += Math.PI / 36) {
      const v = bend(Math.sin(i), n);
      const [x, y] = turned(w * bend(Math.cos(i), n) * (1 + taper * v), h * v, turn);
      dot(cx + x, cy + y);
    }
  };
  /** Every shape in `SHAPES` that belongs to one option, at a place and a size. */
  const stamp = (code: number, x: number, y: number, sx: number, sy: number, taper = 0) => {
    const at = (k: number) => SHAPES[i + k]! / 8;
    let i = 0;
    while (i < SHAPES.length) {
      const on = SHAPES[i] === code;
      const role = SHAPES[i + 1]!;
      const line = at(2);
      let n = SHAPES[i + 3]!;
      i += 4;
      if (on) n ? part(role, line) : blob(role, x + sx * at(0), y + sy * at(1), sx * at(2), sy * at(3), at(4), taper, sx * at(5), line);
      if (!n) i += 6;
      for (; n--; i += 2) on && dot(x + sx * at(0), y + sy * at(1));
    }
  };

  const sides = [-1, 1];
  const head = (HEAD_SHAPES.indexOf(`${o.head}`.slice(0, 2)) + 1) >> 1;
  const cy = 74 - headH;
  // Build preset head outline first (x relative to 50) so arms, tops and sides attach to its exact contour.
  const hp: number[] = [];
  if (head) {
    const b = round - 2;
    for (let i = 0; i < 6.25; i += Math.PI / 36) {
      const c = Math.cos(i);
      const s = Math.sin(i);
      if (head === 6) {
        const n = s < 0 ? 2 : 3 + round * 1.4;
        hp.push(bend(c, n), bend(s, n));
      } else {
        const n = head < 3 ? 3 : head + 1;
        const star = head === 7;
        const amp = (star ? 0.14 : 0.09) + b * 0.02;
        const r =
          head < 6
            ? 1 / Math.cos(Math.acos(-(0.7 + b * 0.05) * Math.cos(n * (i + (Math.PI / 2) * (head === 2 ? -1 : head === 5 ? 0 : 1)))) / n)
            : 1 - amp + amp * (star ? Math.cos(5 * (i + Math.PI / 2)) : Math.abs(Math.cos(4 * i)) ** 0.7);
        hp.push(r * c, r * s);
      }
    }
    const [, y0, x1, y1] = bounds(hp);
    for (let i = 0; i < hp.length; i += 2) {
      const uy = ((hp[i + 1]! - y0) / (y1 - y0)) * 2 - 1;
      hp[i] = (headW * hp[i]! * (1 + taper * uy)) / x1;
      hp[i + 1] = cy + headH * uy;
    }
  }
  /** Topmost `y` (`k=0`) or rightmost `x` from 50 (`k=1`) on the preset head contour. */
  const edge = (val: number, k: number) => {
    let best = k ? 0 : cy;
    for (let i = 0; i < hp.length; i += 2) {
      const j = (i + 2) % hp.length;
      const a = hp[i + k]!;
      const b = hp[j + k]!;
      if ((a - val) * (b - val) <= 0) {
        const v = hp[i + 1 - k]! + ((hp[j + 1 - k]! - hp[i + 1 - k]!) * (val - a)) / (b - a || 1);
        best = k ? Math.max(best, v) : Math.min(best, v);
      }
    }
    return best;
  };
  const showBody = !bust && o.body !== false;
  const showArms = !bust && o.arms !== false;
  const showFeet = !bust && o.feet !== false;
  const body = bodyW * (1 + squash);
  const hx = head ? edge(74 - headH * 0.45, 1) : headW * (1 - 0.55 ** round) ** (1 / round) * (1 + taper * 0.55);
  /** The arms are behind the head, or in front of it once raised. */
  const hands = (front: boolean) =>
    sides.forEach((s, i) => {
      const lift = i ? armR : armL;
      const x = (showBody ? body : hx) + arms * 0.375;
      // Raised high, a hand comes out past the head so the wave can be seen.
      if (showArms && lift > 0.75 === front) blob(0, 50 + s * (showBody ? x + (headW * 0.875 - x) * lift * 0.5 : x), (showBody ? 103 - bodyH : 74 - headH * 0.45 + bob) - lift * 11, arms * 0.875, arms * (1.25 - Math.abs(lift) * 0.1875), 2.25, 0, -s * lift * 0.5);
    });
  if (showFeet) for (const s of sides) blob(1, 50 + s * (showBody ? body * 0.5 : headW * 0.3), showBody ? 102.5 : 76, 7, 3.5, 2.5);
  if (showBody) {
    blob(0, 50, 100 - bodyH + bob * 0.25, body, bodyH - bob * 0.25, 3.5, 0.09375);
    stamp(16 + chest, 50, 100 - bodyH * 0.75 + bob * 0.375, 1, 1);
  }
  hands(false);

  tipped = 1;
  const cap = top === 7;
  const ears = side === 3;
  const horns = side === 4;
  const crown = ears || horns;
  const topX = top === 2 ? headW * 0.4375 : 0;
  const topY = !head || top === 6 ? cy - headH : edge(topX || (top > 3 ? 6 : 0), 0);
  const midY = head === 7 ? cy - headH * 0.24 : cy;
  const baseX = headW * (ears ? 0.625 : horns ? 0.6875 : 1);
  const sideX = !head ? baseX : Math.min(baseX, edge((crown ? cy - headH * 0.55 : midY) + 2, 1));
  const sideY = !head ? cy - headH * (ears ? 1 : horns ? 0.625 : 0) : crown ? edge(sideX, 0) + (horns ? 4 : 0) : midY;
  for (const s of sides) {
    // Tops in the middle come once; twins and sprouts are a pair.
    if (s > 0 || top === 2 || top === 5) stamp(top, 50 + s * topX, topY, s * topSize * (cap ? headW * 0.03125 : 1), topSize, cap ? 0.1875 : 0);
    stamp(8 + side, 50 + s * sideX, sideY, s * sideSize, sideSize);
  }
  if (!head) blob(5, 50, cy, headW, headH, round, taper);
  else {
    part(5, 0);
    for (let i = 0; i < hp.length; i += 2) dot(50 + hp[i]!, hp[i + 1]!);
  }
  const fs = HEAD_FIT[head * 2]! / 20;
  const vw = headW * visorW * fs;
  const vh = headH * visorH * fs;
  const vy = cy + headH * (visorY + HEAD_FIT[head * 2 + 1]! / 20);
  const goggles = visor === 3;
  if (goggles) stamp(31, 50, vy, -vw / 8, vh / 8);
  stamp(28 + visor, 50, vy, vw / 8, vh / 8, visor ? 0 : taper * 0.625);
  for (const s of sides) {
    const x = 50 + s * (goggles ? vw * 0.46875 : Math.min(eyeGap, vw - eyeW - 2.5)) + gazeX;
    const y = vy + eyeY * vh * 0.6255 + gazeY * 0.75;
    if (face) stamp(24 + face, x, y, Math.max(1, eyeW / 4), 1);
    else {
      const [w, h, n] = [
        [eyeW, eyeH, 2.25],
        [eyeW, eyeW * 1.125, 2.25],
        [eyeW, eyeH, 6],
        [eyeW * 1.25, eyeW * 0.8125, 3],
        [eyeW * 0.875, eyeW * 0.875, 2.25],
        [eyeW, eyeH, 2.25],
      ][eyes] as Numbers<3>;
      blob(3, x, y, w * (1 + wide), Math.max(1.125, Math.min(h * (1 + brow * (s > 0 ? 0.1875 : -0.25)) * (1 + open), vh * 0.875)), n, 0, s * (eyeTilt + (eyes === 5 ? 0.375 : 0)));
    }
  }
  tipped = 0;
  hands(true);
  return [d, parts];
};

/** Left, top, right and bottom. */
const bounds = (p: number[]) => {
  const x = p.filter((_, i) => !(i % 2));
  const y = p.filter((_, i) => i % 2);
  return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)] as const;
};

/** A colour of the bot's: 0 body, 1 its shade, 2 deep, 3 light, 4 rim, 5 accent, 6 ink, 7 visor, 8 the visor's light,
 *  9 glow, 10 halo, 11 white. OKLCH, so bots of any hue have the same depth. */
export type Colour = (which: number, alpha?: number) => string;
/** What a style is given: a canvas already in the bot's own units, its outlines and colours, its height on screen in CSS
 *  pixels, how thick an outline should be there, and the bot. */
export type Style = (ctx: CanvasRenderingContext2D, parts: Part[], colour: Colour, size: number, ink: number, bot: Bot, flat?: boolean) => void;
/** The styles that aren't in this file, by number, once `styles.ts` is loaded. Until then such a bot is glossy. */
export const styles: Record<number, Style> = {};

const paint: Style = (ctx, parts, colour, size, ink, _, flat) => {
  const fine = size > 31;
  for (const [role, line, p] of parts) {
    const [x, y, right, bottom] = bounds(p);
    const w = right - x;
    const h = bottom - y;
    const path = new Path2D(`M${p}${line ? "" : "Z"}`);
    const put = (style: string | CanvasGradient, width = 0, on = path) => {
      ctx.fillStyle = ctx.strokeStyle = style;
      ctx.lineWidth = width;
      if (width) ctx.stroke(on);
      else ctx.fill(on);
    };
    const plain = (c: string, extra = 0) => {
      if (!line) put(c);
      if (line + extra) put(c, line + extra);
    };
    /** Evenly spaced colours along a line, or out from a point. */
    const blend = (g: CanvasGradient, width: number, ...colours: string[]) => {
      colours.forEach((c, i) => g.addColorStop(i / (colours.length - 1), c));
      put(g, width);
    };
    /** A white streak. */
    const shine = (fromX: number, fromY: number, toX: number, toY: number, width: number, alpha: number) => put(colour(11, alpha), h * width, new Path2D(`M${[x + w * fromX, y + h * fromY, x + w * toX, y + h * toY]}`));
    if (role === 3) {
      if (fine && !flat) {
        plain(colour(10, 0.22), 5);
        plain(colour(10, 0.4), 2.4);
      }
      plain(colour(9));
    } else if (role === 1) {
      plain(colour(6), ink);
      if (line) put(colour(1), 2.4);
    } else {
      if (role !== 2) put(colour(6), ink * 2);
      if (flat) put(colour([0, , 7, , 5, 0][role]!));
      else blend(ctx.createLinearGradient(0, y, 0, bottom), 0, ...[[3, 0, 0, 1], , [8, 7, 7], , [9, 5, 10], [3, 0, 0, 1]][role]!.map((c) => colour(c)));
      if (role === 2) put(colour(6), ink * 0.9);
      ctx.save();
      ctx.clip(path);
      if (!flat && size > 23)
        if (role === 2) fine && shine(0.1, 0.1, 0.5, 0, 0.5, 0.1);
        else if (role !== 4) {
          if (role === 5) {
            blend(ctx.createRadialGradient(x + w * 0.33, y + h * 0.12, 1, x + w * 0.36, y + h * 0.2, w * 0.42), 0, colour(11, 0.6), colour(11, 0));
            shine(0.21, 0.19, 0.32, 0.12, 0.08, 0.88);
            shine(0.14, 0.27, 0.13, 0.3, 0.05, 0.88);
          }
          // Warm light along the lower right, and shade along the lower left, where the outline moved up and right shows.
          blend(ctx.createLinearGradient(x + w * 0.7, y + h * 0.35, right, bottom), w * 0.1, colour(4, 0), colour(4, 0.85));
          ctx.translate(1.5, -2.5);
          put(colour(2, 0.35), w * 0.1);
        }
      ctx.restore();
    }
  }
};

/** Draws a bot `height` canvas pixels tall at the canvas's origin (move it with `ctx.translate`), as wide as
 *  `height / 1.08`. `size` is that height in CSS pixels, which picks how much detail to draw. Answers how it was framed:
 *  the picture's height in the bot's own units, and the top and bottom of what is centred in it. */
export const draw = (ctx: CanvasRenderingContext2D, bot: Bot, height: number, pose: Pose = [], size = height) => {
  const bust = size < 24;
  // Framed as it stands at rest, with room to move, so every frame lines up.
  let [left, top, right, bottom] = bounds(shape(bot, [], bust)[1].flatMap((part) => part[2]));
  top -= 5;
  if (bottom > 85) top = Math.min(4, top);
  bottom += bottom < 101 ? 5 : 1;
  const span = Math.max(bottom - top, Math.max(50 - left, right - 50) * 2.16 + 16);
  const [d, parts] = shape(bot, pose, bust);
  const [h, c, l, g] = d.slice(17) as Numbers<10>;
  const colours = [[l, c, h], [l - 0.17, c, h - 8], [l - 0.3, c, h - 12], [Math.min(l + 0.13, 1), c * 0.75, h], [0.88, 0.1, 75], [0.8, 0.15, g], [0.17, 0.03, 300], [0.15, 0.03, 260], [0.32, 0.04, 260], [0.93, 0.07, g], [0.75, 0.14, g], [1, 0, 0]] as [number, number, number][];
  const dim = pose[11] ? 0.75 : 1;
  const colour: Colour = (i, alpha = 1) => `oklch(${colours[i]![0] * dim} ${colours[i]![1] * dim ** 8} ${colours[i]![2]}/${alpha})`;
  ctx.save();
  ctx.scale(height / span, height / span);
  ctx.translate(span / 2.16 - 50, (span - bottom - top) / 2);
  ctx.lineCap = ctx.lineJoin = "round";
  (styles[d[26]!] || paint)(ctx, parts, colour, size, Math.min(4, Math.max(2.3, (1.5 * span) / size)), bot, d[26] === 1);
  ctx.restore();
  return [span, top, bottom] as const;
};

/** The avatars on the page, and how each shows a step. One timer moves them all, and only by sliding a strip of frames
 *  drawn once: in WebKit, CSS `steps()` animations and canvases drawn each frame cost 6 to 24 times as much. */
export const playing = new Map<BotAvatar, (step: number) => void>();
// Skipped on a server, and when another copy of this file got here first.
if (globalThis.customElements && !customElements.get("bot-avatar")) {
  customElements.define(
    "bot-avatar",
    class extends HTMLElement {
      static observedAttributes = ["bot", "state", "size"];
      /** The attribute, but a recipe may be given as it is. */
      set bot(bot: Bot) {
        this.setAttribute("bot", (bot as Recipe).seed ? JSON.stringify(bot) : (bot as string));
      }
      attributeChangedCallback() {
        // Nothing is drawn until it is on the page, so attributes set before that cost nothing.
        if (this.isConnected) this.connectedCallback();
      }
      connectedCallback() {
        const recipe = read(this.getAttribute("bot") || "");
        const state = this.getAttribute("state") || "idle";
        const tall = +this.getAttribute("size")! || 32;
        const wide = Math.round(tall / 1.08);
        const frames = POSES[state as State] || POSES.idle;
        const scale = Math.ceil(devicePixelRatio);
        const canvas = document.createElement("canvas");
        canvas.role = "img";
        canvas.ariaLabel = `${recipe.seed}, ${state}`;
        canvas.style.cssText = `vertical-align:middle;object-fit:cover;object-position:0;width:${wide}px;height:${tall}px`;
        canvas.width = wide * scale * frames.length;
        canvas.height = tall * scale;
        (this.shadowRoot || this.attachShadow({ mode: "open" })).replaceChildren(canvas);
        const ctx = canvas.getContext("2d")!;
        for (const pose of frames) {
          draw(ctx, recipe, canvas.height, pose, tall);
          ctx.translate(wide * scale, 0);
        }
        const late = playing.size;
        // A working bot goes round; an idle one blinks once in twenty steps, each at its own time.
        playing.set(this, (step) => (canvas.style.objectPosition = `${-wide * (frames[2] ? step % 4 : (step + late) % 20 ? 0 : frames.length - 1)}px`));
      }
    },
  );
  let step = 0;
  setInterval(() => {
    step++;
    if (!matchMedia("(prefers-reduced-motion:reduce)").matches) playing.forEach((play, bot) => (bot.isConnected ? play(step) : playing.delete(bot)));
  }, 170);
}
