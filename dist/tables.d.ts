/** What a recipe may change, for an editor: names, ranges and labels. `core.ts` keeps its own shorter copy (`KEYS`,
 *  `OPTIONS`, `NUMBERS`); `npm test` checks that they agree. */
import { COLOURS, type Bot, type Recipe } from "./core.js";
export declare const GROUPS: string[];
/** Each number: its key, label, least, most, the heading it goes under, and its group. */
export declare const NUMBERS: readonly [readonly ["headW", "Head width", 30, 45, "Head", 0], readonly ["headH", "Head height", 24, 38, "Head", 0], readonly ["round", "Boxiness", 2, 7, "Head", 0], readonly ["taper", "Taper", -0.22, 0.22, "Head", 0], readonly ["visorW", "Visor width", 0.55, 0.92, "Visor", 1], readonly ["visorH", "Visor height", 0.34, 0.8, "Visor", 1], readonly ["visorY", "Visor position", -0.15, 0.3, "Visor", 1], readonly ["eyeW", "Eye width", 2.6, 9, "Eyes", 1], readonly ["eyeH", "Eye height", 2.6, 11, "Eyes", 1], readonly ["eyeGap", "Eye spacing", 7, 19, "Eyes", 1], readonly ["eyeY", "Eye position", -0.35, 0.35, "Eyes", 1], readonly ["eyeTilt", "Eye tilt", -0.45, 0.45, "Eyes", 1], readonly ["bodyW", "Body width", 15, 30, "Body", 0], readonly ["bodyH", "Body height", 12, 22, "Body", 0], readonly ["arms", "Arm size", 4, 9, "Body", 0], readonly ["topSize", "Top size", 0.6, 1.5, "Size", 2], readonly ["sideSize", "Side size", 0.6, 1.5, "Size", 2], readonly ["hue", "Hue", 0, 360, "Fine tune", 3], readonly ["chroma", "Strength", 0, 0.24, "Fine tune", 3], readonly ["light", "Lightness", 0.5, 0.92, "Fine tune", 3], readonly ["glow", "Eye glow", 0, 360, "Fine tune", 3]];
/** Each part: its key, label, group and options. Two options of a part may not share their second and third letters. */
export declare const PARTS: [key: string, label: string, group: number, options: string[]][];
export { COLOURS };
/** A number as a recipe keeps it: in its range, to three places. */
export declare const fit: (i: number, x: number) => number;
/** Every value a bot is made with, by key. */
export declare const design: (bot: Bot) => Record<string, string | number>;
/** A recipe fit to save: numbers in range and short, empty things left out. Options and keys this version doesn't know
 *  are kept, so an older app never loses a newer one's. */
export declare const tidy: (bot: Bot) => Recipe;
