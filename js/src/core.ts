/** Showing bots: `<bot-avatar>`, and drawing one on a canvas. All of it, with the Blood module inside, is under 5 KB
 *  zipped, and `npm test` fails if that stops being true: everything here is written with its size in mind. The module
 *  (`bots/bot.blood`) turns a name and a pose into outlines; this puts paint on them. */
import { packed } from "./wasm.js";

export type State = "idle" | "working" | "approval" | "question" | "done" | "failed" | "offline";
/** The `<bot-avatar>` element. */
export interface BotAvatar extends HTMLElement {
  set bot(bot: Bot);
  connectedCallback(): Promise<void>;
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
/** What a recipe may change, as the module keeps it: numbers, then parts. The names seed each one's dice too. */
const KEYS =
  "headW,headH,round,taper,visorW,visorH,visorY,eyeW,eyeH,eyeGap,eyeY,eyeTilt,bodyW,bodyH,arms,topSize,sideSize,hue,chroma,light,glow,top,side,eyes,visor,chest,skin,archetype,colour,";
const NAMES = KEYS.split(",");
/** Each part's options by their second and third letters, which tell them all apart (`tables.ts` has them in full). */
const OPTIONS = "onntwiinolpralap onodhoarorol ilouquidotla anascrogar igeaartaon lolaenixeois".split(" ");

export const read = (bot: Bot): Recipe => {
  try {
    const r = JSON.parse(bot as string);
    if (r.seed) return r;
  } catch {}
  return ((bot as Recipe).seed ? bot : { seed: bot }) as Recipe;
};

// From here on the module's memory is one block, `Bot` in `bots/bot.blood`: 72 numbers, the outlines, then the text.
const AT = 8192;
const OUT = 72;
const TEXT = 20480;
let run: (at: number, length: number, bust: boolean) => number;
let numbers: Float32Array;
let text: Uint8Array;
/** Settles once bots can be drawn. */
export const ready = new Response(new Blob([Uint8Array.from(atob(packed), (c) => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream("deflate-raw")))
  .arrayBuffer()
  .then((bytes) => WebAssembly.instantiate(bytes, { env: Math as never }))
  .then(({ instance: { exports } }) => {
    const { buffer } = exports.memory as WebAssembly.Memory;
    numbers = new Float32Array(buffer, AT);
    text = new Uint8Array(buffer, TEXT);
    run = exports.bot as typeof run;
  });

/** One outline: what it is (0 shell, 1 dark, 2 visor, 3 glow, 4 accent, 5 head), its line's width (0 when filled), and
 *  its points as x, y, x, y… */
export type Part = [role: number, line: number, points: Float32Array];
/** Every value a bot is made with, and its outlines from back to front, in a box 100 wide with its feet at 106. */
export const shape = (bot: Bot, pose: Pose = [], bust = false): [values: Float32Array, parts: Part[]] => {
  const { seed, mix, o = {} } = read(bot);
  for (let i = 0; i < 38; i++) numbers[i] = i > 26 ? pose[i - 27]! / 20 || 0 : i > 20 ? OPTIONS[i - 21]!.indexOf(`${o[NAMES[i]!]}`.slice(1, 3)) / 2 : (o[NAMES[i]!] as number);
  const parts: Part[] = [];
  const end = OUT + run(AT, new TextEncoder().encodeInto(KEYS + seed + (mix ? "/" + mix : ""), text).written, bust);
  for (let i = OUT, from; i < end; ) parts.push([numbers[i]!, numbers[i + 1]!, numbers.slice((from = i + 3), (i = from + numbers[i + 2]! * 2))]);
  return [numbers.slice(0, 27), parts];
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
    const [x, y, right, bottom] = bounds([...p]);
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
  let [left, top, right, bottom] = bounds(shape(bot, [], bust)[1].flatMap((part) => [...part[2]]));
  top -= 5;
  if (!bust) top = Math.min(4, top);
  bottom += bust ? 5 : 1;
  const span = Math.max(bottom - top, Math.max(50 - left, right - 50) * 2.16 + 16);
  const [d, parts] = shape(bot, pose, bust);
  const [h, c, l, g] = d.slice(17) as unknown as [number, number, number, number];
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
        if (this.isConnected) void this.connectedCallback();
      }
      async connectedCallback() {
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
        await ready;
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
