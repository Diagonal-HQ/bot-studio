/** Frames as one animated GIF: 255 colours shared by them all, and one that is clear. */
/** Each frame is its dots, four numbers each, and how long it shows in hundredths of a second. It plays for ever. */
export declare const gif: (frames: [dots: Uint8ClampedArray, time: number][], width: number, height: number) => Uint8Array<ArrayBuffer>;
