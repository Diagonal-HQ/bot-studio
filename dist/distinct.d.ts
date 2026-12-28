/** Picking a new bot that nobody will mistake for one of the team. */
import { type Bot, type Recipe } from "./core.js";
/** Closer than this and two bots are hard to tell apart in a list: how near the two most alike of ten plain robot
 *  colours (orange and red) measured. */
export declare const ALIKE = 0.073;
/** How different two bots look when small, from 0. Under `ALIKE` they are hard to tell apart. */
export declare const difference: (a: Bot, b: Bot) => number;
/** What to save for a new bot called `id` so it doesn't look like one of `team`: as its name has it when that is already
 *  distinct, else the most distinct of a few rolls. `keep` is what every bot must share, such as `{ hue: 52 }` for a
 *  product's own colour. Wait for `ready` first. */
export declare const distinct: (id: string, team: Bot[], keep?: Recipe["o"]) => Recipe;
