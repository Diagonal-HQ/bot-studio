/** `<bot-studio bot="scout">`: the whole editor. Fires `input` while something moves and `change` once it settles, each
 *  with the recipe as `event.detail`. What every control means is decided in `bots/studio.blood`; the controls
 *  themselves are built from the module's catalogue, so a new part, number or style shows up here by itself. */
import { loadBots, widthOf, type Bot, type Bots, type Recipe, type Snapshot, type State, type StudioSession } from "./engine";
import css from "./studio.css";

const Base = (globalThis.HTMLElement ?? class {}) as typeof HTMLElement;
const STAGE = 280;
const SIZES = [18, 24, 32, 44];
const LOOKS = "Looks";

type Props = Record<string, unknown>;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k in e) (e as unknown as Props)[k] = v;
    else e.setAttribute(k, String(v));
  }
  e.append(...kids);
  return e;
}
const density = () => Math.min(3, Math.max(2, globalThis.devicePixelRatio || 2));
let made = 0;

export class BotStudio extends Base {
  static observedAttributes = ["bot", "named"];
  #root: ShadowRoot;
  #bots?: Bots;
  #session?: StudioSession;
  #now?: Snapshot;
  /** Bring what's on show up to date with a snapshot. */
  #refresh: ((s: Snapshot) => void)[] = [];
  #tab = LOOKS;
  #stage?: CanvasRenderingContext2D;
  #sizes?: HTMLElement;
  #look = { x: 0, y: 0 };
  #dragging = false;
  #frame = 0;
  #timer = 0;
  #late = 0;
  #id = `bot-studio-${++made}`;
  #motion?: MediaQueryList;
  #wake = () => {
    clearTimeout(this.#timer);
    if (!this.#frame && this.#session) this.#frame = requestAnimationFrame(this.#tick);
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
    return this.#now?.recipe ?? { v: 1, seed: this.getAttribute("bot") || "bot" };
  }
  /** The bot being edited. Setting the one already shown keeps its undo history, so a page may hand `change` back. */
  get bot(): Bot {
    return this.recipe;
  }
  set bot(value: Bot) {
    this.setAttribute("bot", typeof value === "string" ? value : JSON.stringify(value));
  }
  undo() {
    this.#act("undo");
  }
  redo() {
    this.#act("redo");
  }

  connectedCallback() {
    this.#motion ??= matchMedia("(prefers-reduced-motion: reduce)");
    this.#motion.addEventListener("change", this.#wake);
    if (this.#session) return this.#wake();
    void this.#start();
  }
  disconnectedCallback() {
    this.#motion?.removeEventListener("change", this.#wake);
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    clearTimeout(this.#timer);
    // Moving the element in the page takes it out and puts it back at once; only a real removal ends the session.
    queueMicrotask(() => {
      if (this.isConnected) return;
      this.#session?.close();
      this.#session = undefined;
    });
  }
  attributeChangedCallback(name: string, _: string | null, value: string | null) {
    if (!this.#session || !this.#bots) return;
    if (name === "named") return this.#build();
    const next = this.#bots.tidy(value || "bot");
    if (!next || JSON.stringify(next) === JSON.stringify(this.#session.read().recipe)) return;
    this.#show(this.#session.act(`open ${JSON.stringify(next)}`));
  }

  async #start() {
    try {
      this.#bots = await loadBots();
    } catch (error) {
      console.error(error);
      this.#root.replaceChildren(el("style", {}, css), el("div", { className: "failed", role: "alert" }, "The bot editor didn’t load.", el("button", { className: "btn", onclick: () => void this.#start() }, "Try again")));
      return;
    }
    if (!this.isConnected || this.#session) return;
    // What was being edited, if the element was taken out and put back.
    this.#session = this.#bots.studio(this.#now?.recipe ?? (this.getAttribute("bot") || "bot"));
    this.#build();
  }

  // ---------- what the controls do ----------
  #emit(type: "input" | "change", recipe: Recipe) {
    this.dispatchEvent(new CustomEvent<Recipe>(type, { detail: recipe, bubbles: true }));
  }
  #act(command: string) {
    const before = this.#settled;
    const next = this.#session?.act(command) ?? null;
    this.#show(next);
    if (next && JSON.stringify(next.recipe) !== before) this.#emit("change", next.recipe);
  }
  /** The recipe `change` last told of, so choosing the same thing again says nothing. */
  #settled = "";
  #move(command: string) {
    const recipe = this.#session?.move(command);
    if (!recipe || !this.#now) return;
    this.#now = { ...this.#now, recipe };
    this.#preview();
    this.#emit("input", recipe);
  }
  #show(s: Snapshot | null) {
    if (!s) return;
    this.#now = s;
    this.#settled = JSON.stringify(s.recipe);
    this.#preview();
    for (const f of this.#refresh) f(s);
  }
  #key(e: KeyboardEvent) {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || e.key.toLowerCase() !== "z") return;
    if ((e.target as HTMLElement).matches("input:not([type=range]):not([type=radio]):not([type=checkbox])")) return;
    e.preventDefault();
    e.stopPropagation();
    this.#act(e.shiftKey ? "redo" : "undo");
  }

  // ---------- drawing ----------
  #preview() {
    this.#wake();
    const { recipe, state } = this.#now!;
    this.#sizes?.querySelectorAll("canvas").forEach((c, i) => this.#paint(c, recipe, SIZES[i]!, state));
  }
  #paint(canvas: HTMLCanvasElement, bot: Recipe, size: number, state: State = "idle") {
    const d = density();
    canvas.width = Math.round(widthOf(size) * d);
    canvas.height = Math.round(size * d);
    canvas.style.width = `${widthOf(size)}px`;
    canvas.style.height = `${size}px`;
    this.#bots!.draw(canvas.getContext("2d")!, bot, canvas.height, { state, size });
  }
  #tick = (time: number) => {
    this.#frame = 0;
    if (!this.#session || !this.#stage) return;
    const wait = this.#session.tick(this.#stage, { time, ...this.#look, still: this.#motion?.matches ?? false, size: STAGE });
    if (wait === 0) this.#wake();
    else if (wait > 0) this.#timer = window.setTimeout(this.#wake, wait);
  };

  // ---------- the page ----------
  #build() {
    const { catalog } = this.#bots!;
    this.#refresh = [];
    const tabs = [LOOKS, ...catalog.groups];
    const list = el("div", { className: "tabs", role: "tablist", ariaLabel: "What to change" });
    const panels = tabs.map((name) => {
      const panel = el("div", { className: "panel", role: "tabpanel", id: `${this.#id}-${name}`, "aria-label": name });
      const updates = name === LOOKS ? this.#looks(panel) : this.#group(panel, name);
      // Only the panel on show is drawn.
      this.#refresh.push((s) => {
        panel.hidden = this.#tab !== name;
        if (!panel.hidden) for (const f of updates) f(s);
      });
      const tab = el("button", { role: "tab", "aria-controls": panel.id, onclick: () => this.#open(name) }, name);
      this.#refresh.push(() => {
        const on = this.#tab === name;
        tab.setAttribute("aria-selected", String(on));
        tab.tabIndex = on ? 0 : -1;
      });
      list.append(tab);
      return panel;
    });
    list.onkeydown = (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      const to = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : step ? (tabs.indexOf(this.#tab) + step + tabs.length) % tabs.length : -1;
      if (to < 0) return;
      e.preventDefault();
      this.#open(tabs[to]!);
      (list.children[to] as HTMLElement).focus();
    };
    this.#root.replaceChildren(el("style", {}, css), el("div", { className: "studio" }, el("div", { className: "left" }, ...this.#left()), el("div", { className: "right" }, list, ...panels)));
    this.#show(this.#session!.read());
  }
  #open(tab: string) {
    this.#tab = tab;
    if (this.#now) this.#show(this.#now);
  }

  #left(): Node[] {
    const out: Node[] = [];
    if (this.hasAttribute("named")) {
      const field = el("input", { className: "name", type: "text", spellcheck: false, autocomplete: "off", maxLength: 200 });
      field.oninput = () => {
        this.#move(`name ${field.value || "bot"}`);
        clearTimeout(this.#late);
        this.#late = window.setTimeout(() => this.#session && this.#act("settle"), 600);
      };
      field.onchange = () => this.#act("settle");
      this.#refresh.push((s) => {
        if (this.#root.activeElement !== field) field.value = s.recipe.seed;
      });
      out.push(el("label", { className: "field" }, "Name", field));
    }
    const canvas = el("canvas", { className: "stage", role: "img" });
    canvas.width = Math.round(widthOf(STAGE) * density());
    canvas.height = Math.round(STAGE * density());
    this.#stage = canvas.getContext("2d")!;
    this.#refresh.push((s) => canvas.setAttribute("aria-label", `${s.recipe.seed}, ${s.state}`));
    const box = el("div", { className: "stagebox" }, canvas);
    this.#pointer(canvas, box);
    out.push(box, el("div", { className: "hint" }, "Drag the eyes or the head"));

    const states = this.#bots!.catalog.states.map(({ name }) => this.#choice("state", name, () => this.#act(`state ${name}`), (s) => s.state === name, "chip", name));
    out.push(el("fieldset", { className: "chips" }, el("legend", { className: "sr" }, "State"), ...states));
    this.#sizes = el("div", { className: "sizes", ariaHidden: "true" }, ...SIZES.map((s) => el("span", {}, el("canvas"), `${s}`)));
    out.push(this.#sizes);

    const button = (text: string, run: () => void, can?: (s: Snapshot) => boolean, extra = "") => {
      const b = el("button", { className: `btn ${extra}`, onclick: () => b.getAttribute("aria-disabled") === "true" || run() }, text);
      // Still focusable when there is nothing to do, so the keyboard keeps its place.
      if (can) this.#refresh.push((s) => b.setAttribute("aria-disabled", String(!can(s))));
      return b;
    };
    out.push(
      el(
        "div",
        { className: "bar" },
        button("Shuffle", () => this.#act(`shuffle ${crypto.getRandomValues(new Uint32Array(1))[0]!.toString(36)}`), undefined, "solid"),
        button("Undo", () => this.undo(), (s) => s.canUndo),
        button("Redo", () => this.redo(), (s) => s.canRedo),
        button("Reset", () => this.#act("reset"), (s) => s.canReset),
      ),
    );
    return out;
  }
  #pointer(canvas: HTMLCanvasElement, box: HTMLElement) {
    const at = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
    };
    box.addEventListener("pointermove", (e) => {
      const { x, y } = at(e);
      if (this.#dragging) this.#move(`drag ${x} ${y}`);
      else {
        this.#look = { x: (x - 0.5) * 2, y: (y - 0.4) * 2.5 };
        this.#wake();
      }
    });
    box.addEventListener("pointerleave", () => {
      this.#look = { x: 0, y: 0 };
      this.#wake();
    });
    canvas.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const { x, y } = at(e);
      this.#dragging = true;
      this.#look = { x: 0, y: 0 };
      canvas.setPointerCapture(e.pointerId);
      this.#session!.move(`grab ${x} ${y}`);
    });
    const end = (command: string) => () => {
      if (!this.#dragging) return;
      this.#dragging = false;
      this.#act(command);
    };
    canvas.addEventListener("pointerup", end("drop"));
    canvas.addEventListener("pointercancel", end("cancel"));
  }

  /** One of several, as a real radio button: arrow keys and screen readers work by themselves. */
  #choice(group: string, label: string, choose: () => void, on: (s: Snapshot) => boolean, className: string, ...inside: (Node | string)[]) {
    const input = el("input", { type: "radio", name: `${this.#id}-${group}`, ariaLabel: label, className: "sr", onchange: choose });
    this.#refresh.push((s) => (input.checked = on(s)));
    return el("label", { className, title: label }, input, ...inside);
  }
  #looks(panel: HTMLElement) {
    const cells = Array.from({ length: 9 }, (_, i) => {
      const canvas = el("canvas");
      return { canvas, button: el("button", { className: "tile", ariaLabel: `Variation ${i + 1}`, onclick: () => this.#act(`use ${i}`) }, canvas) };
    });
    const locks = this.#bots!.catalog.groups.slice(0, -1).map((g) => {
      const box = el("input", { type: "checkbox", className: "sr", onchange: () => this.#act(`lock ${g}`) });
      this.#refresh.push((s) => (box.checked = s.locks.includes(g)));
      return el("label", { className: "chip" }, box, g);
    });
    panel.append(
      section("Variations of this bot", el("div", { className: "tiles three" }, ...cells.map((c) => c.button)), el("div", { className: "bar" }, el("button", { className: "btn", onclick: () => this.#act("more") }, "More variations"))),
      el("fieldset", { className: "section" }, el("legend", {}, "Keep when shuffling"), el("div", { className: "chips" }, ...locks)),
    );
    return [(s: Snapshot) => cells.forEach((c, i) => this.#paint(c.canvas, s.variations[i]!, 76))];
  }
  #group(panel: HTMLElement, group: string) {
    const { colours, picks, numbers } = this.#bots!.catalog;
    const updates: ((s: Snapshot) => void)[] = [];
    const numbersHere = numbers.filter((n) => n.group === group);
    if (numbersHere.some((n) => n.key === "hue")) {
      const swatches = colours.map((c, i) => {
        const swatch = this.#choice("colour", `Colour ${i + 1}`, () => this.#act(`colour ${i}`), (s) => s.design.hue === c.hue && s.design.chroma === c.chroma && s.design.light === c.light, "swatch");
        swatch.style.setProperty("--swatch", c.css);
        return swatch;
      });
      panel.append(el("fieldset", { className: "section" }, el("legend", {}, "Body"), el("div", { className: "swatches" }, ...swatches)));
    }
    const sliders = (name: string) => {
      const rows = numbersHere.filter((n) => n.section === name).map((n) => {
        const said = el("output");
        const input = el("input", { type: "range", min: n.min, max: n.max, step: (n.max - n.min) / 200, ariaLabel: n.label });
        const turn = n.max === 360;
        if (turn) input.className = "hue";
        const say = (v: number) => {
          said.textContent = turn ? `${Math.round(v)}°` : `${Math.round(((v - n.min) / (n.max - n.min)) * 100)}`;
          input.setAttribute("aria-valuetext", said.textContent);
        };
        input.oninput = () => {
          say(+input.value);
          this.#move(`set ${n.key} ${input.value}`);
        };
        input.onchange = () => this.#act("settle");
        updates.push((s) => {
          input.value = String(s.design[n.key]);
          say(s.design[n.key] as number);
        });
        return el("label", { className: "row" }, el("span", {}, n.label), input, said);
      });
      return rows;
    };
    const left = new Set(numbersHere.map((n) => n.section));
    for (const p of picks.filter((x) => x.group === group)) {
      const size = group === "Style" ? 76 : 54;
      const tiles = p.options.map((option) => {
        const canvas = el("canvas");
        updates.push((s) => this.#paint(canvas, { ...s.recipe, o: { ...s.recipe.o, [p.key]: option } }, size));
        return this.#choice(p.key, option, () => this.#act(`pick ${p.key} ${option}`), (s) => s.design[p.key] === option, "tile", canvas, el("span", {}, option));
      });
      // The eyes' own sliders go under the choice of eyes, and so on.
      const own = left.delete(p.label) ? [el("div", { className: "rows" }, ...sliders(p.label))] : [];
      panel.append(el("fieldset", { className: "section" }, el("legend", {}, p.label), el("div", { className: "tiles" }, ...tiles), ...own));
    }
    for (const name of left) panel.append(section(name, ...sliders(name)));
    return updates;
  }
}
function section(title: string, ...kids: Node[]) {
  return el("div", { className: "section", role: "group", ariaLabel: title }, el("div", { className: "legend" }, title), ...kids);
}
