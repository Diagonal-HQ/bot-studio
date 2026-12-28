/** Paints outlines on a small grid with no canvas: for the pixel style, and for seeing a bot from across the room. */
import type { Part } from "./core.js";
/** Samples along each side of a cell. */
export declare const FINE = 3;
/** Each sample's colour as `Colour` numbers them, plus one; 0 where nothing is drawn. The grid's top left is at `x0`,
 *  `y0` in the bot's units, and a cell is `cell` of them. */
export declare function raster(parts: Part[], ink: number, cols: number, rows: number, cell: number, x0: number, y0: number): Uint8Array;
