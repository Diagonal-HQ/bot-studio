/** A bot as an SVG, for a server, an email or a README. Works without a page. */
import { draw, POSES, read, type Bot, type State } from "./core.js";

/** A colour as every program knows it: sRGB, weakened just enough for a screen to show it. */
const hex = (l: number, c: number, h: number): string => {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const z = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z, -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z, -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z];
  if (c > 0 && rgb.some((v) => v < -0.0005 || v > 1.0005)) return hex(l, Math.max(0, c - 0.004), h);
  return `#${rgb.map((v) => Math.round(255 * (v < 0.0031308 ? 12.92 * Math.max(0, v) : 1.055 * Math.min(1, v) ** (1 / 2.4) - 0.055)).toString(16).padStart(2, "0")).join("")}`;
};
const short = (text: string | number) => `${text}`.replace(/-?\d*\.\d+(e-?\d+)?/g, (n) => `${+(+n).toFixed(2)}`);
/** A colour as attributes: its value, and how solid it is when it isn't quite. */
const ink = (name: string, colour: string, solid = `${name}-opacity`) => {
  const [l, c, h, alpha] = (colour.match(/[\d.e-]+/g) || []).map(Number);
  const [value, a] = colour.startsWith("oklch") ? [hex(l!, c!, h!), alpha!] : colour.startsWith("rgb") ? [`rgb(${l},${c},${h})`, alpha!] : [colour, 1];
  return ` ${name}="${value}"${a < 1 ? ` ${solid}="${a}"` : ""}`;
};
const escape = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`).replace(/[^\t\n\r\x20-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, "");

class Outline {
  constructor(readonly d: string) {}
}
/** Just enough of a canvas for the styles, which writes down what they do. */
class Sheet {
  out = "";
  defs = "";
  fillStyle: string | Shade = "";
  strokeStyle: string | Shade = "";
  lineWidth = 1;
  lineCap = "";
  lineJoin = "";
  #made = 0;
  /** Outlines are drawn several times over, so each is written once and used by its ID. */
  #paths = new Map<string, string>();
  #open = [0];
  #at = [1, 0, 0];
  #was: number[][] = [];
  constructor(readonly id: string) {}
  save() {
    this.#open.push(0);
    this.#was.push([...this.#at]);
  }
  restore() {
    this.out += "</g>".repeat(this.#open.pop()!);
    this.#at = this.#was.pop()!;
  }
  #group(attributes: string) {
    this.out += `<g ${attributes}>`;
    this.#open[this.#open.length - 1]!++;
  }
  scale(x: number) {
    this.#at[0]! *= x;
    this.#group(`transform="scale(${+x.toFixed(5)})"`);
  }
  translate(x: number, y: number) {
    this.#at[1]! += x * this.#at[0]!;
    this.#at[2]! += y * this.#at[0]!;
    this.#group(`transform="translate(${short(x)} ${short(y)})"`);
  }
  getTransform() {
    const [a, e, f] = this.#at;
    return { a, e, f };
  }
  #use({ d }: Outline) {
    let id = this.#paths.get(d);
    if (!id) {
      this.#paths.set(d, (id = `${this.id}-${this.#made++}`));
      this.defs += `<path id="${id}" d="${short(d)}"/>`;
    }
    return `<use href="#${id}"`;
  }
  clip(path: Outline) {
    const use = this.#use(path);
    const id = `${this.id}-${this.#made++}`;
    this.defs += `<clipPath id="${id}">${use}/></clipPath>`;
    this.#group(`clip-path="url(#${id})"`);
  }
  #paint(name: string, style: string | Shade) {
    if (typeof style === "string") return ink(name, style);
    if (!style.id) {
      style.id = `${this.id}-${this.#made++}`;
      this.defs += `<${style.kind}Gradient id="${style.id}" gradientUnits="userSpaceOnUse" ${short(style.place)}>${style.stops}</${style.kind}Gradient>`;
    }
    return ` ${name}="url(#${style.id})"`;
  }
  fill(path: Outline) {
    this.out += `${this.#use(path)}${this.#paint("fill", this.fillStyle)}/>`;
  }
  stroke(path: Outline) {
    this.out += `${this.#use(path)} fill="none"${this.#paint("stroke", this.strokeStyle)} stroke-width="${short(this.lineWidth)}"/>`;
  }
  createLinearGradient(x1: number, y1: number, x2: number, y2: number) {
    return new Shade("linear", `x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"`);
  }
  createRadialGradient(fx: number, fy: number, _: number, cx: number, cy: number, r: number) {
    return new Shade("radial", `cx="${cx}" cy="${cy}" r="${r}" fx="${fx}" fy="${fy}"`);
  }
}
class Shade {
  id = "";
  stops = "";
  constructor(
    readonly kind: string,
    readonly place: string,
  ) {}
  addColorStop(at: number, colour: string) {
    this.stops += `<stop offset="${short(at)}"${ink("stop-color", colour, "stop-opacity")}/>`;
  }
}

/** The bot as SVG text, `size` pixels tall (64 unless said). Wait for `ready` first. */
export function svg(bot: Bot, { state = "idle" as State, size = 64 } = {}): string {
  const width = Math.round((size / 1.08) * 100) / 100;
  const label = `${read(bot).seed}, ${state}`;
  // The same picture always has the same IDs, so two of it on a page can share them and two others never clash.
  let id = 5381;
  for (const c of JSON.stringify([read(bot), state, size])) id = (Math.imul(id, 33) ^ c.charCodeAt(0)) >>> 0;
  const sheet = new Sheet(`bot${id.toString(36)}`);
  const real = globalThis.Path2D;
  globalThis.Path2D = Outline as never;
  try {
    draw(sheet as never, bot, size, (POSES[state] || POSES.idle)[0], size);
  } finally {
    globalThis.Path2D = real;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${size}" viewBox="0 0 ${width} ${size}" role="img" aria-label="${escape(label)}"><defs>${sheet.defs}</defs><g stroke-linecap="round" stroke-linejoin="round">${sheet.out}</g></svg>`;
}
