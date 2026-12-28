export type State = "idle" | "working" | "approval" | "question" | "done" | "failed" | "offline";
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
export interface Catalog {
    version: number;
    states: {
        name: State;
        frames: number;
    }[];
    groups: string[];
    numbers: {
        key: string;
        min: number;
        max: number;
        label: string;
        section: string;
        group: string;
    }[];
    picks: {
        key: string;
        label: string;
        group: string;
        options: string[];
    }[];
    colours: {
        hue: number;
        chroma: number;
        light: number;
        css: string;
    }[];
}
export interface Look {
    state?: State;
    frame?: number;
    /** Its height on screen in CSS pixels, which picks how much detail to draw. */
    size?: number;
}
export interface Snapshot {
    recipe: Recipe;
    bytes: number;
    character: string;
    design: Record<string, number | string>;
    state: State;
    canUndo: boolean;
    canRedo: boolean;
    canReset: boolean;
    locks: string[];
    variations: Recipe[];
}
export interface Strip {
    canvas: HTMLCanvasElement;
    frames: number;
    /** One frame's size in CSS pixels. */
    width: number;
    height: number;
}
/** A bot's width for each unit of its height. */
export declare const ASPECT: number;
export declare const widthOf: (size: number) => number;
export declare class Bots {
    #private;
    readonly catalog: Catalog;
    constructor(module: WebAssembly.Module);
    frames(state: State): number;
    /** Draws a bot `height` canvas pixels tall with its top left at (x, y). `size` is that height in CSS pixels. */
    draw(ctx: CanvasRenderingContext2D, bot: Bot, height: number, look?: Look, x?: number, y?: number): void;
    /** Every frame of a state side by side: cheap to animate by moving a background (see `<bot-avatar>`). */
    strip(bot: Bot, state: State, size: number, density?: number): Strip;
    /** `id` must differ between bots in one page, as an SVG's gradients are named by it. */
    svg(bot: Bot, look?: Look & {
        id?: string;
    }): string;
    /** A saved recipe with its known values put in range, or null when it isn't one. */
    tidy(bot: Bot): Recipe | null;
    /** Every value a bot is drawn with, its name's and yours together. */
    design(bot: Bot): Record<string, number | string>;
    /** A recipe for a new bot that doesn't look like any of `team`. `keep` is what it must have, such as a brand colour. */
    distinct(id: string, team: Bot[], keep?: Record<string, unknown>): Recipe;
    /** The editor's logic without its page, for building your own around it. Close it when done. */
    studio(bot: Bot): StudioSession;
}
/** One open editor. Commands are short texts: `pick top cap`, `set headW 40`, `undo` (README, "Your own editor"). */
export interface StudioSession {
    /** Does a command. Null when it made no sense, which leaves everything as it was. */
    act(command: string): Snapshot | null;
    /** The same for a slider or a drag, answering only the recipe. */
    move(command: string): Recipe | null;
    read(): Snapshot;
    /** Draws the live preview; answers the milliseconds until the next (0 the next frame, -1 when nothing moves).
     *  `x` and `y` say where the pointer is, from -1 to 1 each way. */
    tick(ctx: CanvasRenderingContext2D, m: {
        time: number;
        x: number;
        y: number;
        still: boolean;
        size: number;
    }): number;
    close(): void;
}
/** The engine, loaded once. The module comes with the package; pass a URL or its bytes to load `bots.wasm` yourself. */
export declare function loadBots(from?: string | URL | BufferSource): Promise<Bots>;
