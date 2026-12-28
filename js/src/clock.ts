/** One shared clock for every avatar: a single timer moves each strip's background only when its frame is due, so a
 *  page full of bots costs a few style writes a second, and nothing while hidden or with reduced motion. Don't swap it
 *  for CSS `steps()` animations or canvases drawn each frame: in WebKit those cost 6 to 24 times as much. */
const STEP = 170;
/** An idle bot blinks (its second frame) once in this many steps. */
const BLINK = 20;

type Entry = { el: HTMLElement; frames: number; width: number; offset: number; shown: number };
const entries = new Set<Entry>();
let timer: ReturnType<typeof setTimeout> | undefined;
let reduced: MediaQueryList | undefined;

/** The frame at a step: a two-frame strip is a blink, a longer one plays round and round. */
export function frameAt(frames: number, step: number): number {
  return frames === 2 ? (step % BLINK === BLINK - 2 ? 1 : 0) : step % frames;
}
function show(e: Entry, frame: number) {
  if (e.shown === frame) return;
  e.shown = frame;
  e.el.style.backgroundPositionX = `${-frame * e.width}px`;
}
function tick() {
  timer = undefined;
  if (!entries.size) return;
  const still = document.hidden || reduced?.matches;
  const step = Math.floor(performance.now() / STEP);
  for (const e of entries) show(e, still ? 0 : frameAt(e.frames, step + e.offset));
  if (still) return;
  // The next step at which any of them changes.
  let next = step + 1;
  while (next < step + BLINK && ![...entries].some((e) => frameAt(e.frames, next + e.offset) !== e.shown)) next++;
  timer = setTimeout(tick, Math.max(1, next * STEP - performance.now() + 1));
}
function restart() {
  clearTimeout(timer);
  tick();
}
/** Plays a strip that `el` shows as its background, until the function it returns is called. */
export function playStrip(el: HTMLElement, frames: number, width: number): () => void {
  if (frames < 2) return () => {};
  if (!reduced) {
    reduced = matchMedia("(prefers-reduced-motion: reduce)");
    reduced.addEventListener("change", restart);
    document.addEventListener("visibilitychange", restart);
  }
  // Idle bots blink at their own times.
  const e: Entry = { el, frames, width, offset: frames === 2 ? Math.floor(Math.random() * BLINK) : 0, shown: 0 };
  entries.add(e);
  restart();
  return () => {
    entries.delete(e);
    if (!entries.size) clearTimeout(timer);
  };
}
