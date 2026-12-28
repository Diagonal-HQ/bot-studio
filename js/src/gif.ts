/** Frames as one animated GIF: minimal shared palette, cropped frames, and delta overlays when nothing turns clear. */

/** One colour of the picture: how many dots have it, its red, green and blue, and its place among 32,768. */
type Colour = [dots: number, red: number, green: number, blue: number, key: number];
/** Colours near enough to be one are 8 apart. */
const near = (d: Uint8ClampedArray, i: number) => ((d[i]! >> 3) << 10) | ((d[i + 1]! >> 3) << 5) | (d[i + 2]! >> 3);

/** Splits the colours in two, again and again, where they differ most and are used most. */
const palette = (colours: Colour[], limit: number) => {
  if (!colours.length) return [];
  const boxes = [colours];
  while (boxes.length < limit) {
    let [most, at, axis] = [0, -1, 1];
    boxes.forEach((box, i) => {
      if (box.length < 2) return;
      const dots = box.reduce((sum, c) => sum + c[0], 0) ** 0.35;
      for (const a of [1, 2, 3]) {
        const all = box.map((c) => c[a]!);
        const worth = (Math.max(...all) - Math.min(...all)) * dots;
        if (worth > most) [most, at, axis] = [worth, i, a];
      }
    });
    if (at < 0) break;
    const box = boxes[at]!.sort((a, b) => a[axis]! - b[axis]!);
    const middle = (box[0]![axis]! + box.at(-1)![axis]!) / 2;
    const cut = Math.max(1, box.findIndex((c) => c[axis]! > middle));
    boxes.splice(at, 1, box.slice(0, cut), box.slice(cut));
  }
  return boxes;
};

/** Each frame is its dots, four numbers each, and how long it shows in hundredths of a second. It plays for ever. */
export const gif = (frames: [dots: Uint8ClampedArray, time: number][], width: number, height: number): Uint8Array<ArrayBuffer> => {
  const out: number[] = [];
  const byte = (...n: number[]) => out.push(...n);
  const word = (n: number) => byte(n & 255, n >> 8);
  const text = (s: string) => byte(...[...s].map((c) => c.charCodeAt(0)));

  const used = new Map<number, Colour>();
  for (const [d] of frames)
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3]! < 128) continue;
      const key = near(d, i);
      const c = used.get(key) || [0, 0, 0, 0, key];
      c[0]++;
      for (let a = 0; a < 3; a++) c[a + 1]! += d[i + a]!;
      used.set(key, c);
    }
  // 63 colours (+1 clear = 64 = 6-bit table) stays well under visual error while dramatically shortening LZW runs.
  const boxes = palette([...used.values()].map(([n, r, g, b, key]) => [n, r / n, g / n, b / n, key]), 63);
  const bits = Math.max(2, Math.ceil(Math.log2(boxes.length + 1)));
  const tableSize = 1 << bits;
  /** Each colour's place in the table; 0 is clear. */
  const place = new Map<number, number>();

  text("GIF89a");
  word(width);
  word(height);
  byte(0x80 | ((bits - 1) << 4) | (bits - 1), 0, 0, 0, 0, 0);
  for (let i = 0; i < tableSize - 1; i++) {
    const box = boxes[i] || [];
    const dots = box.reduce((sum, c) => sum + c[0], 0) || 1;
    for (const a of [1, 2, 3]) byte(Math.round(box.reduce((sum, c) => sum + c[a]! * c[0], 0) / dots));
    for (const c of box) place.set(c[4], i + 1);
  }
  if (frames.length > 1) {
    byte(0x21, 0xff, 11);
    text("NETSCAPE2.0");
    byte(3, 1, 0, 0, 0);
  }

  const grids = frames.map(([d]) => {
    const g = new Uint8Array(width * height);
    for (let i = 0, p = 0; i < d.length; i += 4, p++) g[p] = d[i + 3]! < 128 ? 0 : place.get(near(d, i))!;
    return g;
  });

  // Incremental delta frames (disposal=1) work cleanly whenever no pixel turns transparent between consecutive frames or on loop.
  let delta = frames.length > 1;
  if (delta) {
    for (let f = 0; f < grids.length && delta; f++) {
      const prev = grids[f]!;
      const next = grids[(f + 1) % grids.length]!;
      for (let p = 0; p < prev.length; p++)
        if (prev[p] && !next[p]) {
          delta = false;
          break;
        }
    }
  }

  const clear = 1 << bits;
  const eoi = clear + 1;

  for (let f = 0; f < grids.length; f++) {
    const cur = grids[f]!;
    const prev = delta && f > 0 ? grids[f - 1]! : undefined;
    let [x0, y0, x1, y1] = [width, height, -1, -1];
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const p = y * width + x;
        const active = prev ? cur[p] !== prev[p] : cur[p] !== 0;
        if (active) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    if (x1 < x0) [x0, y0, x1, y1] = [0, 0, 0, 0];
    const [fw, fh] = [x1 - x0 + 1, y1 - y0 + 1];

    // Disposal 1 (keep) for delta overlays; disposal 2 (restore to clear) when silhouettes move.
    byte(0x21, 0xf9, 4, delta ? 5 : 9);
    word(frames[f]![1]);
    byte(0, 0, 0x2c);
    word(x0);
    word(y0);
    word(fw);
    word(fh);
    byte(0, bits);

    // LZW: each run seen before is written as one code, and codes grow from `bits + 1` to 12 bits as the table fills.
    const packed: number[] = [];
    let [buf, held, size, next, was] = [0, 0, bits + 1, eoi + 1, -1];
    let runs = new Map<number, number>();
    const put = (code: number) => {
      buf |= code << held;
      for (held += size; held > 7; held -= 8) {
        packed.push(buf & 255);
        buf >>>= 8;
      }
    };
    put(clear);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const p = y * width + x;
        const dot = prev && cur[p] === prev[p] ? 0 : cur[p]!;
        const run = (was << 8) | dot;
        if (was < 0) was = dot;
        else if (runs.has(run)) was = runs.get(run)!;
        else {
          put(was);
          was = dot;
          if (next === 1 << size && size < 12) size++;
          if (next < 4096) runs.set(run, next++);
          else {
            put(clear);
            runs = new Map();
            [size, next] = [bits + 1, eoi + 1];
          }
        }
      }
    put(was);
    if (next === 1 << size && size < 12) size++;
    put(eoi);
    if (held) packed.push(buf);
    for (let i = 0; i < packed.length; i += 255) byte(Math.min(255, packed.length - i), ...packed.slice(i, i + 255));
    byte(0);
  }
  byte(0x3b);
  return new Uint8Array(out);
};
