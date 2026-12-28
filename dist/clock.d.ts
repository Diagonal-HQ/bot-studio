/** The frame at a step: a two-frame strip is a blink, a longer one plays round and round. */
export declare function frameAt(frames: number, step: number): number;
/** Plays a strip that `el` shows as its background, until the function it returns is called. */
export declare function playStrip(el: HTMLElement, frames: number, width: number): () => void;
