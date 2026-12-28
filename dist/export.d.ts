/** A bot as a file: SVG, PNG, JPEG or an animated GIF. For browsers; on a server there is `svg`. */
import { type Bot, type State } from "./core.js";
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
export declare const picture: (bot: Bot, format?: Format, { state, size, background }?: Options) => Promise<Blob>;
/** Saves the bot to the person's downloads, as `scout-working.gif` unless `name` says otherwise. */
export declare const download: (bot: Bot, format?: Format, { name, ...options }?: Options & {
    name?: string;
}) => Promise<void>;
