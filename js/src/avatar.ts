/** `<bot-avatar bot="scout" size="32" state="working">`: one bot, animated, for lists and chats. */
import { playStrip } from "./clock";
import { loadBots, widthOf, type Bot, type Bots, type Recipe, type State } from "./engine";

const Base = (globalThis.HTMLElement ?? class {}) as typeof HTMLElement;

type Sheet = { url: string; frames: number; width: number };
/** Strips already drawn, shared by every avatar showing the same bot; the least recently used go first. */
const drawn = new Map<string, Sheet>();
const KEEP = 300;
function sheetFor(bots: Bots, bot: string, state: State, size: number, density: number): Sheet {
  const key = `${density}|${size}|${state}|${bot}`;
  let sheet = drawn.get(key);
  drawn.delete(key);
  if (!sheet) {
    const strip = bots.strip(bot, state, size, density);
    sheet = { url: strip.canvas.toDataURL(), frames: strip.frames, width: strip.width };
    // Frees the pixels now instead of at the next collection.
    strip.canvas.width = strip.canvas.height = 0;
  }
  drawn.set(key, sheet);
  if (drawn.size > KEEP) drawn.delete(drawn.keys().next().value!);
  return sheet;
}

export class BotAvatar extends Base {
  static observedAttributes = ["bot", "state", "size", "label"];
  #stop = () => {};
  #face: HTMLElement;
  #queued = false;

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>:host{display:inline-block;vertical-align:middle;line-height:0}:host([hidden]){display:none}span{display:block;background-repeat:no-repeat}</style><span></span>`;
    this.#face = root.querySelector("span")!;
  }
  /** A name, a recipe, or a recipe's JSON. */
  get bot(): Bot {
    return this.getAttribute("bot") ?? "";
  }
  set bot(value: Bot) {
    this.setAttribute("bot", typeof value === "string" ? value : JSON.stringify(value));
  }
  get state(): State {
    return (this.getAttribute("state") ?? "idle") as State;
  }
  set state(value: State) {
    this.setAttribute("state", value);
  }
  get size(): number {
    const n = Number(this.getAttribute("size"));
    return n > 0 ? Math.min(n, 1024) : 32;
  }
  set size(value: number) {
    this.setAttribute("size", String(value));
  }
  /** What a screen reader says: the bot's name and state unless given; empty hides it, when text beside it says so. */
  get label(): string | null {
    return this.getAttribute("label");
  }
  set label(value: string | null) {
    if (value === null) this.removeAttribute("label");
    else this.setAttribute("label", value);
  }

  connectedCallback() {
    this.#later();
  }
  disconnectedCallback() {
    this.#stop();
    this.#stop = () => {};
  }
  attributeChangedCallback() {
    if (this.isConnected) this.#later();
  }
  /** Several attributes set together draw once. */
  #later() {
    const { style } = this.#face;
    style.width = `${widthOf(this.size)}px`;
    style.height = `${this.size}px`;
    if (this.#queued) return;
    this.#queued = true;
    void loadBots().then(
      (bots) => {
        this.#queued = false;
        if (this.isConnected) this.#show(bots);
      },
      (error) => {
        this.#queued = false;
        console.error(error);
      },
    );
  }
  #show(bots: Bots) {
    const bot = this.getAttribute("bot") ?? "";
    const sheet = sheetFor(bots, bot, this.state, this.size, Math.min(3, Math.max(1, Math.ceil(globalThis.devicePixelRatio || 1))));
    this.#stop();
    const { style } = this.#face;
    style.backgroundImage = `url(${sheet.url})`;
    style.backgroundSize = `${sheet.width * sheet.frames}px ${this.size}px`;
    style.backgroundPosition = "0 0";
    this.#stop = playStrip(this.#face, sheet.frames, sheet.width);
    const label = this.label ?? `${nameOf(bot)}, ${this.state}`;
    this.#face.toggleAttribute("aria-hidden", false);
    if (label) {
      this.#face.setAttribute("role", "img");
      this.#face.setAttribute("aria-label", label);
    } else {
      this.#face.removeAttribute("role");
      this.#face.removeAttribute("aria-label");
      this.#face.setAttribute("aria-hidden", "true");
    }
  }
}
function nameOf(bot: string): string {
  if (!bot.trimStart().startsWith("{")) return bot || "Bot";
  try {
    return (JSON.parse(bot) as Recipe).seed || "Bot";
  } catch {
    return "Bot";
  }
}
