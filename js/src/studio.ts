/** `<bot-studio bot="scout">`: the whole editor. Fires `input` while something moves and `change` once it settles, each
 *  with the recipe as `event.detail`. The controls are built from `tables.ts`, so a new part, number or style shows up
 *  here by itself. */
import { draw, POSES, type Bot, type Pose, type Recipe, type State } from "./core.js";
import "./styles.js";
import type { Format } from "./export.js";
import css from "./studio.css";
import { COLOURS, design, fit, GROUPS, HEADS, NUMBERS, PARTS, tidy, TOGGLES } from "./tables.js";

const Base = (globalThis.HTMLElement ?? class {}) as typeof HTMLElement;
const STAGE = 280;
const SIZES = [18, 24, 32, 44];
const LOOKS = "Looks";
const TABS = [LOOKS, ...GROUPS];
const COLOUR = 3;
const STYLE = 4;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k in e) (e as unknown as typeof props)[k] = v;
    else e.setAttribute(k, String(v));
  }
  e.append(...kids);
  return e;
}
const section = (title: string, ...kids: Node[]) => el("div", { className: "section", role: "group", ariaLabel: title }, el("div", { className: "legend" }, title), ...kids);
const choices = (title: string, className: string, kids: Node[]) => el("fieldset", { className: "section" }, el("legend", {}, title), el("div", { className }, ...kids));
const same = (a: Recipe, b: Recipe) => JSON.stringify(a) === JSON.stringify(b);
const chance = (share: number) => Math.random() < share;
const any = (n: number) => Math.floor(Math.random() * n);
/** Ears and horns under a wide hat. Never put together for you; choose both yourself and you get both. */
const clash = (bot: Recipe) => {
  const { top, side } = design(bot);
  return /ears|horns/.test(side as string) && !/none|antenna|fin/.test(top as string);
};
const painted = ([hue, chroma, light]: readonly number[]) => ({ hue, chroma, light });
let made = 0;

export class BotStudio extends Base {
  static observedAttributes = ["bot", "named", "download"];
  #root: ShadowRoot;
  #recipe?: Recipe;
  #past: Recipe[] = [];
  #future: Recipe[] = [];
  /** The recipe before a slider, a drag or a name began, so the whole movement is one step to undo. */
  #before?: Recipe;
  #locks = new Set<number>();
  #variations: Recipe[] = [];
  #state: State = "idle";
  /** What brings the controls up to date with the recipe. */
  #refresh: (() => void)[] = [];
  #tab = LOOKS;
  #built = false;
  #stage?: HTMLCanvasElement;
  #sizes?: HTMLElement;
  /** Where the bot looks, from -1 to 1 each way. */
  #look = [0, 0];
  #pose: number[] = [];
  #step = 0;
  #due = 0;
  #frame = 0;
  #timer = 0;
  #late = 0;
  #id = `bot-studio-${++made}`;
  #motion?: MediaQueryList;
  #wake = () => {
    clearTimeout(this.#timer);
    this.#frame ||= requestAnimationFrame(this.#tick);
  };

  constructor() {
    super();
    this.#root = this.attachShadow({ mode: "open" });
    // The controls' own events stay inside; the element fires its own, with the recipe.
    for (const type of ["input", "change"]) this.#root.addEventListener(type, (e) => e.stopPropagation());
    this.#root.addEventListener("keydown", (e) => this.#key(e as KeyboardEvent));
  }

  /** What to save. */
  get recipe(): Recipe {
    return this.#recipe || tidy(this.getAttribute("bot") || "");
  }
  /** The bot being edited. Setting the one already shown keeps its undo history, so a page may hand `change` back. */
  get bot(): Bot {
    return this.recipe;
  }
  set bot(value: Bot) {
    this.setAttribute("bot", typeof value === "string" ? value : JSON.stringify(value));
  }
  undo() {
    this.#settle();
    this.#travel(this.#past, this.#future);
  }
  redo() {
    this.#settle();
    this.#travel(this.#future, this.#past);
  }

  connectedCallback() {
    this.#motion ??= matchMedia("(prefers-reduced-motion:reduce)");
    this.#motion.addEventListener("change", this.#wake);
    if (this.#built) return this.#wake();
    this.#built = true;
    this.#recipe ||= this.recipe;
    this.#build();
  }
  disconnectedCallback() {
    this.#motion?.removeEventListener("change", this.#wake);
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    clearTimeout(this.#timer);
  }
  attributeChangedCallback(name: string) {
    if (!this.#built) return;
    if (name !== "bot") return this.#build();
    const next = tidy(this.getAttribute("bot") || "");
    if (same(next, this.#recipe!)) return;
    this.#before = undefined;
    this.#past = [];
    this.#future = [];
    this.#show(next);
  }

  // ---------- changing the bot ----------
  /** Shows a recipe that has settled, and tells the page when `tell` is set. */
  #show(recipe: Recipe, tell = false) {
    this.#recipe = recipe;
    this.#vary();
    this.#update();
    if (tell) this.#emit("change");
  }
  #emit(type: "input" | "change") {
    this.dispatchEvent(new CustomEvent<Recipe>(type, { detail: this.#recipe, bubbles: true }));
  }
  /** One finished change: a step to undo. */
  #commit(next: Recipe) {
    this.#settle();
    const now = this.#recipe!;
    next = tidy(next);
    if (same(next, now)) return this.#update();
    this.#past = [...this.#past, now].slice(-100);
    this.#future = [];
    this.#show(next, true);
  }
  /** A movement that ends with `settle`, or on its own after a pause. */
  #move(next: Recipe, later = false) {
    this.#before ||= this.#recipe;
    this.#recipe = tidy(next);
    this.#preview();
    this.#emit("input");
    if (later) {
      clearTimeout(this.#late);
      this.#late = window.setTimeout(() => this.#settle(), 600);
    }
  }
  #settle(keep = true) {
    const [from, to] = [this.#before, this.#recipe!];
    if (!from) return;
    clearTimeout(this.#late);
    this.#before = undefined;
    this.#recipe = from;
    if (keep) this.#commit(to);
    else this.#show(from, true);
  }
  #travel(from: Recipe[], to: Recipe[]) {
    const next = from.pop();
    if (!next) return;
    to.push(this.#recipe!);
    this.#show(next, true);
  }
  #with(changes: Record<string, unknown>, base = this.#recipe!): Recipe {
    return { ...base, o: { ...base.o, ...changes } };
  }
  /** Another roll of the dice, keeping what is locked, the style, and anything this version doesn't know. */
  #shuffle() {
    const now = design(this.#recipe!);
    const o = { ...this.#recipe!.o };
    for (const [key, , , , , group] of NUMBERS) this.#locks.has(group) ? (o[key] = now[key]) : delete o[key];
    if (!this.#locks.has(0)) for (const key of [...TOGGLES, "head"]) delete o[key];
    for (const [key, , group] of PARTS) if (group !== STYLE) this.#locks.has(group) ? (o[key] = now[key]) : delete o[key];
    const { v, seed } = this.#recipe!;
    this.#commit({ v, seed, mix: crypto.getRandomValues(new Uint32Array(1))[0]!.toString(36), o });
  }
  /** Nine bots near this one: a few numbers nudged, sometimes a part or the colour changed. */
  #vary() {
    const now = design(this.#recipe!);
    const { o = {} } = this.#recipe!;
    this.#variations = SIZES.concat(SIZES, 0).map(() => {
      const changes: Record<string, unknown> = {};
      NUMBERS.forEach(([key, , min, max, , group], i) => {
        if (group !== COLOUR && !this.#locks.has(group) && typeof now[key] === "number" && (o.body !== false || !key.startsWith("body")) && chance(0.6)) changes[key] = fit(i, (now[key] as number) + (Math.random() - 0.5) * (max - min) * 0.42);
      });
      for (const [key, , group, options] of PARTS) if (group !== STYLE && !this.#locks.has(group) && chance(0.35)) changes[key] = options[any(options.length)];
      if (!this.#locks.has(COLOUR) && chance(0.45)) Object.assign(changes, painted(COLOURS[any(COLOURS.length)]!));
      for (const key of ["side", "top"]) if (clash(this.#with(changes))) changes[key] = o[key];
      return tidy(this.#with(changes));
    });
  }
  #key(e: KeyboardEvent) {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || e.key.toLowerCase() !== "z") return;
    if ((e.target as HTMLElement).matches("[type=text],[type=number]")) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.shiftKey) this.redo();
    else this.undo();
  }

  // ---------- drawing ----------
  #update() {
    if (!this.#built) return;
    this.#preview();
    for (const f of this.#refresh) f();
  }
  #preview() {
    this.#wake();
    this.#sizes?.querySelectorAll("canvas").forEach((c, i) => this.#paint(c, this.#recipe!, SIZES[i]!, POSES[this.#state][0]));
  }
  #paint(canvas: HTMLCanvasElement, bot: Recipe, size: number, pose?: Pose) {
    const density = Math.min(3, Math.max(2, devicePixelRatio));
    const wide = Math.round(size / 1.08);
    canvas.width = wide * density;
    canvas.height = size * density;
    if (size !== STAGE) canvas.style.cssText = `width:${wide}px;height:${size}px`;
    return draw(canvas.getContext("2d")!, bot, canvas.height, pose, size);
  }
  /** The live preview: poses ease into each other, and the eyes follow the pointer. */
  #tick = (time: number) => {
    this.#frame = 0;
    if (!this.#recipe || !this.#stage) return;
    const still = this.#motion!.matches;
    const frames = POSES[this.#state];
    const plays = !still && frames.length > 1;
    if (plays && time >= this.#due) {
      this.#step = this.#due ? (this.#step + 1) % frames.length : 0;
      // A blink is short, and the wait before the next one isn't regular.
      this.#due = time + (frames.length > 2 ? 230 : this.#step ? 130 : 2600 + Math.random() * 2600);
    }
    const goal = frames[plays ? this.#step : 0]!;
    const looks = this.#state === "idle" || this.#state === "approval";
    let moving = false;
    this.#pose = Array.from({ length: 12 }, (_, i) => {
      const to = (goal[i] || 0) + (looks && i === 6 ? this.#look[0]! * 60 : looks && i === 7 ? this.#look[1]! * 50 : 0);
      const from = this.#pose[i] || 0;
      // Eyes open and shut faster than anything else moves, and faces change at once.
      const next = from + (to - from) * (i === 3 ? 0.6 : 0.24);
      if (still || i > 9 || Math.abs(to - next) < 0.08) return to;
      moving = true;
      return next;
    });
    this.#paint(this.#stage, this.#recipe, STAGE, this.#pose);
    if (moving) this.#wake();
    else if (plays) this.#timer = window.setTimeout(this.#wake, Math.max(4, this.#due - time));
  };

  // ---------- the page ----------
  #build() {
    this.#refresh = [];
    const list = el("div", { className: "tabs", role: "tablist", ariaLabel: "What to change" });
    const open = (tab: string) => {
      this.#tab = tab;
      this.#update();
    };
    const panels = TABS.map((name, i) => {
      const panel = el("div", { className: "panel", role: "tabpanel", id: `${this.#id}-${name}`, ariaLabel: name });
      const tab = el("button", { role: "tab", "aria-controls": panel.id, onclick: () => open(name) }, name);
      list.append(tab);
      const updates = i ? this.#group(panel, i - 1) : this.#looks(panel);
      this.#refresh.push(() => {
        const on = this.#tab === name;
        tab.ariaSelected = `${on}`;
        tab.tabIndex = on ? 0 : -1;
        panel.hidden = !on;
        // Only the panel on show is drawn.
        if (on) for (const f of updates) f();
      });
      return panel;
    });
    list.onkeydown = ({ key }) => {
      const at = TABS.indexOf(this.#tab);
      const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: -1 }[key];
      if (to === undefined) return;
      const tab = (to + TABS.length) % TABS.length;
      open(TABS[tab]!);
      (list.children[tab] as HTMLElement).focus();
    };
    this.#root.replaceChildren(el("style", {}, css), el("div", { className: "studio" }, el("div", { className: "left" }, ...this.#left()), el("div", { className: "right" }, list, ...panels)));
    this.#show(this.#recipe!);
  }

  #left(): Node[] {
    const out: Node[] = [];
    if (this.hasAttribute("named")) {
      const field = el("input", { className: "name", type: "text", spellcheck: false, autocomplete: "off", maxLength: 200 });
      field.oninput = () => this.#move({ v: this.#recipe!.v, seed: field.value }, true);
      field.onchange = () => this.#settle();
      this.#refresh.push(() => {
        if (this.#root.activeElement !== field) field.value = this.#recipe!.seed;
      });
      out.push(el("label", { className: "field" }, "Name", field));
    }
    this.#stage = el("canvas", { className: "stage", role: "img" });
    this.#refresh.push(() => (this.#stage!.ariaLabel = `${this.#recipe!.seed}, ${this.#state}`));
    const box = el("div", { className: "stagebox" }, this.#stage);
    this.#pointer(this.#stage, box);
    const states = (Object.keys(POSES) as State[]).map((name) => {
      const choose = () => {
        this.#state = name;
        this.#due = 0;
        this.#update();
      };
      return this.#choice("state", name, choose, () => this.#state === name, "chip", name);
    });
    this.#sizes = el("div", { className: "sizes", ariaHidden: "true" }, ...SIZES.map((s) => el("span", {}, el("canvas"), `${s}`)));
    const button = (text: string, run: () => void, can = () => true, more = "") => {
      const b = el("button", { className: `btn ${more}`, onclick: () => can() && run() }, text);
      // Still focusable when there is nothing to do, so the keyboard keeps its place.
      this.#refresh.push(() => (b.ariaDisabled = `${!can()}`));
      return b;
    };
    out.push(
      box,
      el("div", { className: "hint" }, "Drag the eyes or the head"),
      el("fieldset", { className: "chips" }, el("legend", { className: "sr" }, "State"), ...states),
      this.#sizes,
      el(
        "div",
        { className: "bar" },
        button("Shuffle", () => this.#shuffle(), undefined, "solid"),
        button("Undo", () => this.undo(), () => !!this.#past.length),
        button("Redo", () => this.redo(), () => !!this.#future.length),
        button("Reset", () => this.#commit({ v: this.#recipe!.v, seed: this.#recipe!.seed }), () => !!(this.#recipe!.o || this.#recipe!.mix)),
      ),
    );
    if (this.hasAttribute("download")) out.push(this.#files());
    return out;
  }
  /** The bot as it stands in the preview, as a file or embeddable code. What makes them is fetched on the first click. */
  #files(): Node {
    const said = el("div", { className: "said", role: "status" });
    const buttons = (["svg", "png", "jpeg", "gif"] as Format[]).map((format) => {
      const save = async () => {
        said.textContent = "";
        try {
          await (await import("./export.js")).download(this.#recipe!, format, { state: this.#state });
        } catch {
          said.textContent = "That didn't download. Try again.";
        }
      };
      return el("button", { className: "btn", ariaLabel: `Download ${format.toUpperCase()}`, onclick: save }, format.toUpperCase());
    });
    const copy = async () => {
      said.textContent = "";
      try {
        const snippet = (await import("./export.js")).embed(this.#recipe!, { state: this.#state });
        try {
          await navigator.clipboard.writeText(snippet);
        } catch {
          const area = el("textarea", { value: snippet, className: "sr" });
          this.#root.append(area);
          area.select();
          const ok = document.execCommand("copy");
          area.remove();
          if (!ok) throw 0;
        }
        said.textContent = `Copied code (${(snippet.length / 1000).toFixed(1)} KB).`;
      } catch {
        said.textContent = "That didn't copy. Try again.";
      }
    };
    buttons.push(el("button", { className: "btn", ariaLabel: "Copy code", onclick: copy }, "Code"));
    return el("div", { role: "group", ariaLabel: "Download" }, el("div", { className: "legend" }, "Download"), el("div", { className: "bar" }, ...buttons), said);
  }
  #pointer(canvas: HTMLCanvasElement, box: HTMLElement) {
    let pull: ((x: number, y: number) => void) | undefined;
    /** Shares of the picture's width and height from its top left. */
    const at = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height] as const;
    };
    const look = (x: number, y: number) => {
      this.#look = [x, y].map((v) => Math.min(1, Math.max(-1, v)));
      this.#wake();
    };
    box.onpointermove = (e) => {
      const [x, y] = at(e);
      if (pull) pull(x, y);
      else look((x - 0.5) * 2, (y - 0.4) * 2.5);
    };
    box.onpointerleave = () => look(0, 0);
    canvas.onpointerdown = (e) => {
      if (e.button) return;
      this.#settle();
      canvas.setPointerCapture(e.pointerId);
      look(0, 0);
      const d = design(this.#recipe!) as Record<string, number>;
      const n = (key: string) => d[key]!;
      const [x0, y0] = at(e);
      const [span, top, bottom] = this.#paint(canvas, this.#recipe!, STAGE, this.#pose);
      const wide = span / 1.08;
      const x = (x0 - 0.5) * wide;
      // From the middle of the visor, which sits on a head standing at 74.
      const y = y0 * span - (span - bottom - top) / 2 - 74 + n("headH") * (1 - n("visorY"));
      const eyes = Math.abs(x) < n("headW") * n("visorW") && Math.abs(y) < n("headH") * n("visorH");
      const side = x < 0 ? -wide : wide;
      pull = (x, y) => {
        const dx = (x - x0) * side;
        const dy = (y - y0) * span;
        this.#move(this.#with(eyes ? { eyeGap: n("eyeGap") + dx, eyeY: n("eyeY") + dy / (n("headH") * n("visorH") * 0.6) } : { headW: n("headW") + dx, headH: n("headH") - dy / 2 }));
      };
    };
    const end = (keep: boolean) => () => {
      if (!pull) return;
      pull = undefined;
      this.#settle(keep);
    };
    canvas.onpointerup = end(true);
    canvas.onpointercancel = end(false);
  }

  /** One of several, as a real radio button: arrow keys and screen readers work by themselves. */
  #choice(group: string, label: string, choose: () => void, on: () => boolean, className: string, ...inside: (Node | string)[]) {
    const input = el("input", { type: "radio", name: `${this.#id}-${group}`, ariaLabel: label, className: "sr", onchange: choose });
    this.#refresh.push(() => (input.checked = on()));
    return el("label", { className, title: label }, input, ...inside);
  }
  #toggle(label: string, on: () => boolean, flip: (checked: boolean) => void, list = this.#refresh) {
    const box = el("input", { type: "checkbox", className: "sr" });
    box.onchange = () => flip(box.checked);
    list.push(() => (box.checked = on()));
    return el("label", { className: "chip" }, box, label);
  }
  #looks(panel: HTMLElement) {
    const again = () => {
      this.#vary();
      this.#update();
    };
    const cells = Array.from({ length: 9 }, () => el("canvas"));
    const tiles = cells.map((canvas, i) => el("button", { className: "tile", ariaLabel: `Variation ${i + 1}`, onclick: () => this.#commit(this.#variations[i]!) }, canvas));
    const locks = GROUPS.slice(0, STYLE).map((name, i) =>
      this.#toggle(name, () => this.#locks.has(i), (on) => {
        on ? this.#locks.add(i) : this.#locks.delete(i);
        again();
      }),
    );
    panel.append(section("Variations of this bot", el("div", { className: "tiles three" }, ...tiles), el("div", { className: "bar" }, el("button", { className: "btn", onclick: again }, "More variations"))), choices("Keep when shuffling", "chips", locks));
    return [() => cells.forEach((c, i) => this.#paint(c, this.#variations[i]!, 76))];
  }
  #group(panel: HTMLElement, group: number) {
    const updates: (() => void)[] = [];
    const now = (key: string) => design(this.#recipe!)[key];
    if (group === COLOUR) {
      const swatches = COLOURS.map((c, i) => {
        const swatch = this.#choice("colour", `Colour ${i + 1}`, () => this.#commit(this.#with(painted(c))), () => now("hue") === c[0] && now("chroma") === c[1] && now("light") === c[2], "swatch");
        swatch.style.setProperty("--_swatch", `oklch(${c[2]} ${c[1]} ${c[0]})`);
        return swatch;
      });
      panel.append(choices("Body", "swatches", swatches));
    }
    const sliders = (title: string) =>
      NUMBERS.flatMap(([key, label, min, max, heading, own]) => {
        if (own !== group || heading !== title) return [];
        const top = max === 360 ? 360 : 100;
        const input = el("input", { type: "range", min, max, step: (max - min) / 200, ariaLabel: label });
        const num = el("input", { type: "number", className: "num", min: 0, max: top, ariaLabel: `${label} value` });
        const say = (sync = true) => {
          const n = Math.round(((+input.value - min) / (max - min)) * top);
          input.ariaValueText = max === 360 ? `${n}°` : `${n}`;
          if (sync) num.value = `${n}`;
        };
        input.oninput = () => {
          say();
          this.#move(this.#with({ [key]: +input.value }));
        };
        input.onchange = () => this.#settle();
        num.oninput = () => {
          clearTimeout(this.#late);
          const n = num.valueAsNumber;
          if (!Number.isFinite(n)) return;
          input.value = `${min + (Math.min(top, Math.max(0, n)) / top) * (max - min)}`;
          say(false);
          this.#move(this.#with({ [key]: +input.value }), true);
        };
        num.onchange = num.onblur = () => {
          this.#settle(Number.isFinite(num.valueAsNumber));
          say();
        };
        num.onkeydown = (e) => e.key === "Enter" && num.blur();
        updates.push(() => {
          const v = now(key);
          if (v !== false) input.value = `${v}`;
          input.disabled = num.disabled = v === false || (key.startsWith("body") && this.#recipe!.o?.body === false);
          say(this.#root.activeElement !== num);
        });
        return el("div", { className: "row" }, el("span", {}, label), input, num);
      });
    const left = new Set<string>(NUMBERS.filter((n) => n[5] === group).map((n) => n[4]));
    for (const [key, label, own, options] of [...PARTS, ["head", "Head", 0, HEADS] as const]) {
      if (own !== group) continue;
      const tiles = options.map((option) => {
        const canvas = el("canvas");
        updates.push(() => this.#paint(canvas, this.#with({ [key]: option }), group === STYLE ? 76 : 54));
        return this.#choice(key, option, () => this.#commit(this.#with({ [key]: option })), () => (now(key) || "default") === option, "tile", canvas, el("span", {}, option));
      });
      const field = choices(label, "tiles", tiles);
      // The eyes' own sliders go under the choice of eyes, and so on.
      if (left.delete(label)) field.append(el("div", { className: "rows" }, ...sliders(label)));
      panel.append(field);
    }
    for (const title of left) {
      const rows = sliders(title);
      if (group || title !== "Body") {
        panel.append(section(title, ...rows));
        continue;
      }
      const chips = TOGGLES.map((key) =>
        this.#toggle(
          key,
          () => this.#recipe!.o?.[key] !== false,
          (on) => {
            const o = { ...this.#recipe!.o };
            on ? delete o[key] : (o[key] = false);
            this.#commit({ ...this.#recipe!, o });
          },
          updates,
        ),
      );
      panel.append(section(title, el("div", { className: "chips" }, ...chips), el("div", { className: "rows" }, ...rows)));
    }
    return updates;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "bot-studio": BotStudio;
  }
}
if (globalThis.customElements && !customElements.get("bot-studio")) customElements.define("bot-studio", BotStudio);
