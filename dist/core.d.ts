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
export declare const POSES: Record<State, Pose[]>;
export declare const read: (bot: Bot) => Recipe;
/** Body colours far enough apart to name: hue, strength, lightness. */
export declare const COLOURS: number[][];
/** One outline: what it is (0 shell, 1 dark, 2 visor, 3 glow, 4 accent, 5 head), its line's width (0 when filled), and
 *  its points as x, y, x, y… */
export type Part = [role: number, line: number, points: number[]];
/** Every value a bot is made with, and its outlines from back to front, in a box 100 wide with its neck at 74 and its feet
 *  at 106. */
export declare const shape: (bot: Bot, pose?: Pose, bust?: boolean) => [values: number[], parts: Part[]];
/** A colour of the bot's: 0 body, 1 its shade, 2 deep, 3 light, 4 rim, 5 accent, 6 ink, 7 visor, 8 the visor's light,
 *  9 glow, 10 halo, 11 white. OKLCH, so bots of any hue have the same depth. */
export type Colour = (which: number, alpha?: number) => string;
/** What a style is given: a canvas already in the bot's own units, its outlines and colours, its height on screen in CSS
 *  pixels, how thick an outline should be there, and the bot. */
export type Style = (ctx: CanvasRenderingContext2D, parts: Part[], colour: Colour, size: number, ink: number, bot: Bot, flat?: boolean) => void;
/** The styles that aren't in this file, by number, once `styles.ts` is loaded. Until then such a bot is glossy. */
export declare const styles: Record<number, Style>;
/** Draws a bot `height` canvas pixels tall at the canvas's origin (move it with `ctx.translate`), as wide as
 *  `height / 1.08`. `size` is that height in CSS pixels, which picks how much detail to draw. Answers how it was framed:
 *  the picture's height in the bot's own units, and the top and bottom of what is centred in it. */
export declare const draw: (ctx: CanvasRenderingContext2D, bot: Bot, height: number, pose?: Pose, size?: number) => readonly [number, number, number];
/** The avatars on the page, and how each shows a step. One timer moves them all, and only by sliding a strip of frames
 *  drawn once: in WebKit, CSS `steps()` animations and canvases drawn each frame cost 6 to 24 times as much. */
export declare const playing: Map<BotAvatar, (step: number) => void>;
