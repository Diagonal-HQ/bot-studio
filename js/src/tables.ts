/** What a recipe may change, for an editor: names, ranges and labels. The module keeps its own shorter copy
 *  (`bots/tables.blood`, and `KEYS` and `OPTIONS` in `core.ts`); `npm test` checks that they agree. */
import { read, shape, type Bot, type Recipe } from "./core.js";

export const GROUPS = ["Shape", "Face", "Extras", "Colour", "Style"];
/** Each number: its key, label, least, most, the heading it goes under, and its group. */
export const NUMBERS = [
  ["headW", "Head width", 30, 45, "Head", 0],
  ["headH", "Head height", 24, 38, "Head", 0],
  ["round", "Boxiness", 2, 7, "Head", 0],
  ["taper", "Taper", -0.22, 0.22, "Head", 0],
  ["visorW", "Visor width", 0.55, 0.92, "Visor", 1],
  ["visorH", "Visor height", 0.34, 0.8, "Visor", 1],
  ["visorY", "Visor position", -0.15, 0.3, "Visor", 1],
  ["eyeW", "Eye width", 2.6, 9, "Eyes", 1],
  ["eyeH", "Eye height", 2.6, 11, "Eyes", 1],
  ["eyeGap", "Eye spacing", 7, 19, "Eyes", 1],
  ["eyeY", "Eye position", -0.35, 0.35, "Eyes", 1],
  ["eyeTilt", "Eye tilt", -0.45, 0.45, "Eyes", 1],
  ["bodyW", "Body width", 15, 30, "Body", 0],
  ["bodyH", "Body height", 12, 22, "Body", 0],
  ["arms", "Arm size", 4, 9, "Body", 0],
  ["topSize", "Top size", 0.6, 1.5, "Size", 2],
  ["sideSize", "Side size", 0.6, 1.5, "Size", 2],
  ["hue", "Hue", 0, 360, "Fine tune", 3],
  ["chroma", "Strength", 0, 0.24, "Fine tune", 3],
  ["light", "Lightness", 0.5, 0.92, "Fine tune", 3],
  ["glow", "Eye glow", 0, 360, "Fine tune", 3],
] as const;
/** Each part: its key, label, group and options. Two options of a part may not share their second and third letters. */
export const PARTS = [
  ["top", "Top", 2, "none antenna twin fin bolt sprout halo cap"],
  ["side", "Sides", 2, "none pods phones ears horns bolts"],
  ["eyes", "Eyes", 1, "pill round square wide dot slant"],
  ["visor", "Visor", 1, "band mask screen goggles bare"],
  ["chest", "Chest", 2, "light heart bars star none"],
  ["skin", "Drawn as", 4, "gloss flat pencil pixel neon riso"],
].map(([key, label, group, options]) => [key, label, group, (options as string).split(" ")] as [key: string, label: string, group: number, options: string[]]);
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
] as const;

/** A number as a recipe keeps it: in its range, to three places. */
export const fit = (i: number, x: number) => {
  const [, , min, max] = NUMBERS[i]!;
  return Math.round(Math.min(max, Math.max(min, x)) * 1000) / 1000;
};
/** Every value a bot is made with, by key. Wait for `ready` first. */
export const design = (bot: Bot): Record<string, string | number> => {
  const [values] = shape(bot);
  return Object.fromEntries([...NUMBERS.map(([key], i) => [key, fit(i, values[i]!)]), ...PARTS.map(([key, , , options], i) => [key, options[values[21 + i]!] || options[0]!])]);
};
/** A recipe fit to save: numbers in range and short, empty things left out. Options and keys this version doesn't know
 *  are kept, so an older app never loses a newer one's. */
export const tidy = (bot: Bot): Recipe => {
  const { v, seed, mix, o } = read(bot);
  const out: Recipe = { v: v || 1, seed: typeof seed === "string" && seed ? seed : "bot" };
  if (mix) out.mix = `${mix}`;
  const kept = Object.entries(o || {}).flatMap(([key, value]) => {
    const i = NUMBERS.findIndex((n) => n[0] === key);
    return i < 0 ? [[key, value]] : Number.isFinite(value) ? [[key, fit(i, value as number)]] : [];
  });
  if (kept.length) out.o = Object.fromEntries(kept);
  return out;
};
