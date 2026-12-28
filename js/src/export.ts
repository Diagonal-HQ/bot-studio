/** A bot as a file: SVG, PNG, JPEG or an animated GIF. For browsers; on a server there is `svg`. */
import { draw, POSES, read, type Bot, type Pose, type State } from "./core.js";
import { embed } from "./embed.js";
import { gif } from "./gif.js";
import { png } from "./png.js";
import { svg } from "./svg.js";

export { embed };
export type { EmbedOptions } from "./embed.js";

export type Format = "svg" | "png" | "jpeg" | "gif";
export interface Options {
  /** `idle` unless said. A GIF moves when the state does: `working` goes round, and `idle` blinks. */
  state?: State;
  /** Height in pixels, 512 unless said. */
  size?: number;
  /** Any CSS colour. Clear unless said, and white for a JPEG, which can't be clear. */
  background?: string;
}

/** The bot as a file's contents, to upload, copy or show. */
export const picture = async (bot: Bot, format: Format = "png", { state = "idle", size = 512, background = "" }: Options = {}): Promise<Blob> => {
  const height = Math.max(1, Math.round(size));
  const frames = POSES[state] || POSES.idle;
  const sheet = (pose?: Pose) => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(height / 1.08));
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    // A colour the browser doesn't know leaves the one before it.
    ctx.fillStyle = format === "jpeg" ? "#fff" : "transparent";
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, height);
    return [canvas, ctx, () => draw(ctx, bot, height, pose)] as const;
  };
  if (format === "svg") {
    // As the browser writes it, so it is always a colour and nothing else.
    const colour = sheet()[1].fillStyle as string;
    const text = svg(bot, { state, size: height });
    return new Blob([background ? text.replace(/<\/defs>|(?=<g )/, (m) => `${m}<rect width="100%" height="100%" fill="${colour}"/>`) : text], { type: "image/svg+xml" });
  }
  if (format === "gif") {
    // As the avatars move: a step is 0.17 s, and a blink is one step in twenty.
    const times = frames[2] ? frames.map(() => 17) : [323, 17];
    let width = 0;
    const dots = frames.map((pose, i): [Uint8ClampedArray, number] => {
      const [canvas, ctx, paint] = sheet(pose);
      paint();
      return [ctx.getImageData(0, 0, (width = canvas.width), height).data, times[i]!];
    });
    return new Blob([gif(dots, width, height)], { type: "image/gif" });
  }
  const [canvas, ctx, paint] = sheet(frames[0]);
  paint();
  if (format === "png" && typeof CompressionStream !== "undefined") {
    try {
      const data = ctx.getImageData(0, 0, canvas.width, height).data;
      return new Blob([await png(data, canvas.width, height)], { type: "image/png" });
    } catch {}
  }
  return new Promise((done, fail) => canvas.toBlob((file) => (file ? done(file) : fail(new Error(`${height} pixels is too big for this browser`))), `image/${format}`, 0.82));
};

/** Saves the bot to the person's downloads, as `scout-working.gif` unless `name` says otherwise. */
export const download = async (bot: Bot, format: Format = "png", { name, ...options }: Options & { name?: string } = {}): Promise<void> => {
  const { state = "idle" } = options;
  const seed = `${read(bot).seed}`.replace(/[^\p{L}\p{N}_-]+/gu, "-").replace(/^-+|-+$/g, "");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(await picture(bot, format, options));
  link.download = `${name ?? [[...seed].slice(0, 60).join("") || "bot", ...(state === "idle" ? [] : [state])].join("-")}.${format === "jpeg" ? "jpg" : format}`;
  link.click();
  // Safari is still reading it when `click` returns.
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
};
