/** Frames as one animated GIF: 255 colours shared by them all, and one that is clear. */

/** One colour of the picture: how many dots have it, its red, green and blue, and its place among 32,768. */
type Colour = [dots: number, red: number, green: number, blue: number, key: number];
/** Colours near enough to be one are 8 apart. */
const near = (d: Uint8ClampedArray, i: number) => ((d[i]! >> 3) << 10) | ((d[i + 1]! >> 3) << 5) | (d[i + 2]! >> 3);

/** Splits the colours in two, again and again, where they differ most and are used most. */
const palette = (colours: Colour[]) => {
  const boxes = [colours];
  while (boxes.length < 255) {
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
    const cut = box.findIndex((c) => c[axis]! > middle);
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
  const boxes = palette([...used.values()].map(([n, r, g, b, key]) => [n, r / n, g / n, b / n, key]));
  /** Each colour's place in the table; 0 is clear. */
  const place = new Map<number, number>();

  text("GIF89a");
  word(width);
  word(height);
  byte(0xf7, 0, 0, 0, 0, 0);
  for (let i = 0; i < 255; i++) {
    const box = boxes[i] || [];
    const dots = box.reduce((sum, c) => sum + c[0], 0) || 1;
    for (const a of [1, 2, 3]) byte(Math.round(box.reduce((sum, c) => sum + c[a]! * c[0], 0) / dots));
    for (const c of box) place.set(c[4], i + 1);
  }
  byte(0x21, 0xff, 11);
  text("NETSCAPE2.0");
  byte(3, 1, 0, 0, 0);

  for (const [d, time] of frames) {
    byte(0x21, 0xf9, 4, 9);
    word(time);
    byte(0, 0, 0x2c, 0, 0, 0, 0);
    word(width);
    word(height);
    byte(0, 8);
    // LZW: each run seen before is written as one code, and codes grow from 9 to 12 bits as the table fills.
    const packed: number[] = [];
    let [bits, held, size, next, was] = [0, 0, 9, 258, -1];
    let runs = new Map<number, number>();
    const put = (code: number) => {
      bits |= code << held;
      for (held += size; held > 7; held -= 8) {
        packed.push(bits & 255);
        bits >>>= 8;
      }
    };
    put(256);
    for (let i = 0; i < d.length; i += 4) {
      const dot = d[i + 3]! < 128 ? 0 : place.get(near(d, i))!;
      const run = (was << 8) | dot;
      if (was < 0) was = dot;
      else if (runs.has(run)) was = runs.get(run)!;
      else {
        put(was);
        was = dot;
        if (next === 1 << size && size < 12) size++;
        if (next < 4096) runs.set(run, next++);
        else {
          put(256);
          runs = new Map();
          [size, next] = [9, 258];
        }
      }
    }
    put(was);
    if (next === 1 << size && size < 12) size++;
    put(257);
    if (held) packed.push(bits);
    for (let i = 0; i < packed.length; i += 255) byte(Math.min(255, packed.length - i), ...packed.slice(i, i + 255));
    byte(0);
  }
  byte(0x3b);
  return new Uint8Array(out);
};
