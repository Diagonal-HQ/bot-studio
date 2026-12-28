/** A bot as an SVG, for a server, an email or a README. Works without a page. */
import { type Bot, type State } from "./core.js";
/** The bot as SVG text, `size` pixels tall (64 unless said). Wait for `ready` first. */
export declare function svg(bot: Bot, { state, size }?: {
    size?: number | undefined;
    state?: State | undefined;
}): string;
