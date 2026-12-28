/** Calls the Blood module (`wasm/wasm.blood`). Everything about bots is decided there; this only carries text and
 *  numbers across, and draws on canvases. */
import { play } from "./canvas";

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
  states: { name: State; frames: number }[];
  groups: string[];
  numbers: { key: string; min: number; max: number; label: string; section: string; group: string }[];
  picks: { key: string; label: string; group: string; options: string[] }[];
  colours: { hue: number; chroma: number; light: number; css: string }[];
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
export const ASPECT = 100 / 108;
export const widthOf = (size: number) => Math.round(size * ASPECT);

const TRAPS = ["", "a number too large", "a division by zero", "a bad shift", "reading past the end", "a broken requirement"];
const utf8 = new TextEncoder();
const text = new TextDecoder();
const write = (bot: Bot) => (typeof bot === "string" ? bot : JSON.stringify(bot));

type Exports = Record<string, (...a: (number | bigint)[]) => number> & { memory: WebAssembly.Memory; bot_open(p: number, n: number): bigint };

export class Bots {
  readonly catalog: Catalog;
  #x: Exports;
  #handle: bigint;

  constructor(module: WebAssembly.Module) {
    this.#x = new WebAssembly.Instance(module, {}).exports as unknown as Exports;
    this.#x.__wasm_call_ctors?.();
    this.#handle = this.#open("bot");
    this.catalog = JSON.parse(this.#say(this.#handle, "bot_catalog", []));
  }
  #open(bot: string): bigint {
    return this.#send([bot], (a) => this.#x.bot_open(a[0]!, a[1]!)) as unknown as bigint;
  }
  /** Puts texts in the module's memory for one call, and takes them away again. */
  #send<T>(texts: string[], call: (args: number[]) => T): T {
    const held: number[] = [];
    for (const t of texts) {
      const bytes = utf8.encode(t);
      const at = this.#x.blood_alloc!(Math.max(1, bytes.length), 16) >>> 0;
      new Uint8Array(this.#x.memory.buffer, at, bytes.length).set(bytes);
      held.push(at, bytes.length);
    }
    try {
      return call(held);
    } catch (error) {
      const at = this.#x.__blood_last_trap_ptr?.() ?? 0;
      const kind = at ? new DataView(this.#x.memory.buffer).getUint32(at >>> 0, true) : 0;
      throw new Error(`bot-studio stopped: ${TRAPS[kind] || `trap ${kind}`}`, { cause: error });
    } finally {
      for (let i = 0; i < held.length; i += 2) this.#x.blood_free!(held[i]!, held[i + 1]!);
    }
  }
  /** The answer waiting in a handle, copied out. */
  #take(handle: bigint, length: number): Uint8Array<ArrayBuffer> {
    const at = this.#x.blood_alloc!(Math.max(1, length), 16) >>> 0;
    this.#x.bot_take!(handle, at, length);
    const out = new Uint8Array(this.#x.memory.buffer, at, length).slice() as Uint8Array<ArrayBuffer>;
    this.#x.blood_free!(at, length);
    return out;
  }
  #ask(handle: bigint, name: string, texts: string[], ...rest: number[]): Uint8Array<ArrayBuffer> {
    return this.#take(handle, this.#send(texts, (a) => this.#x[name]!(handle, ...a, ...rest)));
  }
  #say(handle: bigint, name: string, texts: string[], ...rest: number[]): string {
    return text.decode(this.#ask(handle, name, texts, ...rest));
  }
  #ops(handle: bigint, name: string, texts: string[], ...rest: number[]): Float32Array {
    return new Float32Array(this.#ask(handle, name, texts, ...rest).buffer);
  }
  #state(state: State = "idle"): number {
    return Math.max(0, this.catalog.states.findIndex((s) => s.name === state));
  }

  frames(state: State): number {
    return this.catalog.states[this.#state(state)]!.frames;
  }
  /** Draws a bot `height` canvas pixels tall with its top left at (x, y). `size` is that height in CSS pixels. */
  draw(ctx: CanvasRenderingContext2D, bot: Bot, height: number, look: Look = {}, x = 0, y = 0) {
    play(ctx, this.#ops(this.#handle, "bot_draw", [write(bot)], this.#state(look.state), look.frame ?? 0, height, look.size ?? height), x, y);
  }
  /** Every frame of a state side by side: cheap to animate by moving a background (see `<bot-avatar>`). */
  strip(bot: Bot, state: State, size: number, density = 2): Strip {
    const frames = this.frames(state);
    const width = widthOf(size);
    const canvas = document.createElement("canvas");
    const step = Math.round(width * density);
    canvas.width = step * frames;
    canvas.height = Math.round(size * density);
    play(canvas.getContext("2d")!, this.#ops(this.#handle, "bot_strip", [write(bot)], this.#state(state), canvas.height, size, step), 0, 0);
    return { canvas, frames, width, height: size };
  }
  /** `id` must differ between bots in one page, as an SVG's gradients are named by it. */
  svg(bot: Bot, look: Look & { id?: string } = {}): string {
    const { size = 128, id = "bot" } = look;
    return text.decode(this.#take(this.#handle, this.#send([write(bot), id], (a) => this.#x.bot_svg!(this.#handle, a[0]!, a[1]!, this.#state(look.state), look.frame ?? 0, size, a[2]!, a[3]!))));
  }
  /** A saved recipe with its known values put in range, or null when it isn't one. */
  tidy(bot: Bot): Recipe | null {
    const json = this.#say(this.#handle, "bot_tidy", [write(bot)]);
    return json ? JSON.parse(json) : null;
  }
  /** Every value a bot is drawn with, its name's and yours together. */
  design(bot: Bot): Record<string, number | string> {
    return JSON.parse(this.#say(this.#handle, "bot_design", [write(bot)]));
  }
  /** A recipe for a new bot that doesn't look like any of `team`. `keep` is what it must have, such as a brand colour. */
  distinct(id: string, team: Bot[], keep: Record<string, unknown> = {}): Recipe {
    // One recipe a line, so names that hold line breaks go as recipes.
    const lines = team.map((b) => JSON.stringify(typeof b === "string" && !b.trimStart().startsWith("{") ? { v: this.catalog.version, seed: b } : typeof b === "string" ? JSON.parse(b) : b));
    return JSON.parse(this.#say(this.#handle, "bot_distinct", [id, lines.join("\n"), JSON.stringify({ v: this.catalog.version, seed: "", o: keep })]));
  }
  /** The editor's logic without its page, for building your own around it. Close it when done. */
  studio(bot: Bot): StudioSession {
    const handle = this.#open(write(bot));
    let open = true;
    const answer = (name: string, command: string) => {
      if (!open) return null;
      const json = this.#say(handle, name, [command]);
      return json ? JSON.parse(json) : null;
    };
    return {
      act: (command) => answer("bot_act", command),
      move: (command) => answer("bot_move", command),
      read: () => answer("bot_act", "")!,
      tick: (ctx, m) => {
        if (!open) return -1;
        const ops = this.#ops(handle, "bot_tick", [], m.time, m.x, m.y, m.still ? 1 : 0, ctx.canvas.height, m.size);
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        play(ctx, ops, 0, 0, 1);
        return ops[0]!;
      },
      close: () => {
        if (open) this.#x.bot_close!(handle);
        open = false;
      },
    };
  }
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
  tick(ctx: CanvasRenderingContext2D, m: { time: number; x: number; y: number; still: boolean; size: number }): number;
  close(): void;
}

let loading: Promise<Bots> | undefined;
/** The engine, loaded once. The module comes with the package; pass a URL or its bytes to load `bots.wasm` yourself. */
export function loadBots(from?: string | URL | BufferSource): Promise<Bots> {
  loading ??= (async () => {
    if (from === undefined) return new Bots(await (await import("./wasm")).compile());
    const bytes = typeof from === "string" || from instanceof URL ? await (await fetch(from)).arrayBuffer() : from;
    return new Bots(await WebAssembly.compile(bytes));
  })().catch((error) => {
    loading = undefined;
    throw error;
  });
  return loading;
}
