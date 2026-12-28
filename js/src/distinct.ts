/** Picking a new bot that nobody will mistake for one of the team. */
import { shape, type Bot, type Recipe } from "./core.js";
import { FINE, raster } from "./raster.js";

const COLS = 30;
const ROWS = 32;
/** Closer than this and two bots are hard to tell apart in a list: how near the two most alike of ten plain robot
 *  colours (orange and red) measured. */
export const ALIKE = 0.073;

/** A bot seen small, as lightness and two colour axes for each cell, over a dark page; and how much of it is covered. */
type Glimpse = { lab: Float32Array; cover: Float32Array };
const lab = (l: number, c: number, h: number) => [l, c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)];
const glimpse = (bot: Bot): Glimpse => {
  const [d, parts] = shape(bot);
  const [h, c, l, g] = [d[17]!, d[18]!, d[19]!, d[20]!];
  const colours: Record<number, number[]> = { 0: lab(0.2, 0, 0), 1: lab(l, c, h), 2: lab(l - 0.17, c, h - 8), 6: lab(0.8, 0.15, g), 7: lab(0.17, 0.03, 300), 8: lab(0.15, 0.03, 260), 10: lab(0.93, 0.07, g) };
  const cell = 112 / ROWS;
  const fine = raster(parts, 4, COLS, ROWS, cell, 50 - (COLS / 2) * cell, -3);
  const out = { lab: new Float32Array(COLS * ROWS * 3), cover: new Float32Array(COLS * ROWS) };
  fine.forEach((sample, i) => {
    const at = ((i / COLS / FINE / FINE) | 0) * COLS + (((i % (COLS * FINE)) / FINE) | 0);
    if (sample) out.cover[at]! += 1 / FINE ** 2;
    for (let k = 0; k < 3; k++) out.lab[at * 3 + k]! += colours[sample]![k]! / FINE ** 2;
  });
  return out;
};
/** The average colour difference over the cells either bot covers. */
const between = (a: Glimpse, b: Glimpse) => {
  let sum = 0;
  let n = 0;
  a.cover.forEach((cover, i) => {
    if (cover < 0.3 && b.cover[i]! < 0.3) return;
    sum += Math.hypot(...[0, 1, 2].map((k) => a.lab[i * 3 + k]! - b.lab[i * 3 + k]!));
    n++;
  });
  return n ? sum / n : 0;
};
/** How different two bots look when small, from 0. Under `ALIKE` they are hard to tell apart. */
export const difference = (a: Bot, b: Bot) => between(glimpse(a), glimpse(b));

/** What to save for a new bot called `id` so it doesn't look like one of `team`: as its name has it when that is already
 *  distinct, else the most distinct of a few rolls. `keep` is what every bot must share, such as `{ hue: 52 }` for a
 *  product's own colour. Wait for `ready` first. */
export const distinct = (id: string, team: Bot[], keep?: Recipe["o"]): Recipe => {
  const others = team.map(glimpse);
  let best: Recipe | undefined;
  let far = -1;
  for (let roll = 0; roll < 8 && far < ALIKE * 1.35; roll++) {
    const recipe: Recipe = { v: 1, seed: id, ...(roll && { mix: `${roll}` }), ...(keep && { o: keep }) };
    const seen = glimpse(recipe);
    const nearest = Math.min(...others.map((other) => between(seen, other)));
    if (nearest > far) [far, best] = [nearest, recipe];
  }
  return best!;
};
