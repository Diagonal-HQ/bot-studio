/** An RGBA image as a small indexed PNG (`PLTE` + full 8-bit `tRNS`), using the browser's built-in deflate stream. */

type Bin = [dots: number, r: number, g: number, b: number, a: number, key: number];

/** Median-cut in 4D RGBA space, weighting each box by spread and pixel count. */
const split = (bins: Bin[], limit: number): Bin[][] => {
  if (!bins.length || limit < 1) return [];
  const boxes = [bins];
  while (boxes.length < limit) {
    let [most, at, axis] = [0, -1, 1];
    boxes.forEach((box, i) => {
      if (box.length < 2) return;
      const weight = box.reduce((sum, c) => sum + c[0], 0) ** 0.35;
      for (const a of [1, 2, 3, 4]) {
        let [lo, hi] = [255, 0];
        for (const c of box) {
          if (c[a]! < lo) lo = c[a]!;
          if (c[a]! > hi) hi = c[a]!;
        }
        const worth = (hi - lo) * weight;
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

const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (bytes: Uint8Array, from: number, to: number) => {
  let c = 0xffffffff;
  for (let i = from; i < to; i++) c = crcTable[(c ^ bytes[i]!) & 255]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const chunk = (type: string, body: Uint8Array): Uint8Array => {
  const out = new Uint8Array(body.length + 12);
  const view = new DataView(out.buffer);
  view.setUint32(0, body.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(body, 8);
  view.setUint32(body.length + 8, crc32(out, 4, body.length + 8));
  return out;
};

const deflate = async (raw: Uint8Array<ArrayBuffer>): Promise<Uint8Array> => {
  const stream = new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
};

/** Encodes RGBA pixel data as a compact indexed PNG (lossless when <= 256 colours, 256-colour RGBA with full alpha otherwise). */
export const png = async (data: Uint8ClampedArray, width: number, height: number): Promise<Uint8Array<ArrayBuffer>> => {
  const pixels = width * height;
  const exact = new Map<number, number>();
  let lossless = true;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]!;
    const key = a ? (((data[i]! << 24) | (data[i + 1]! << 16) | (data[i + 2]! << 8) | a) >>> 0) : 0;
    if (!exact.has(key)) {
      if (exact.size === 256) {
        lossless = false;
        break;
      }
      exact.set(key, exact.size);
    }
  }

  let palette: [number, number, number, number][];
  const indices = new Uint8Array(pixels);

  if (lossless) {
    const entries = [...exact.keys()].map((k): [number, number, number, number, number] => [(k >>> 24) & 255, (k >>> 16) & 255, (k >>> 8) & 255, k & 255, k]);
    entries.sort((a, b) => a[3] - b[3] || a[0] * 3 + a[1] * 6 + a[2] - (b[0] * 3 + b[1] * 6 + b[2]));
    const remap = new Map<number, number>();
    entries.forEach((e, i) => remap.set(e[4], i));
    palette = entries.map(([r, g, b, a]) => [r, g, b, a]);
    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      const a = data[i + 3]!;
      const key = a ? (((data[i]! << 24) | (data[i + 1]! << 16) | (data[i + 2]! << 8) | a) >>> 0) : 0;
      indices[p] = remap.get(key)!;
    }
  } else {
    let hasClear = false;
    const solid = new Map<number, Bin>();
    const semi = new Map<number, Bin>();
    const keyOf = (r: number, g: number, b: number, a: number) =>
      a === 255 ? ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3) : ((r >> 4) << 12) | ((g >> 4) << 8) | ((b >> 4) << 4) | (a >> 4);
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3]!;
      if (!a) {
        hasClear = true;
        continue;
      }
      const [r, g, b] = [data[i]!, data[i + 1]!, data[i + 2]!];
      const key = keyOf(r, g, b, a);
      const map = a === 255 ? solid : semi;
      const bin = map.get(key) || [0, 0, 0, 0, 0, key];
      bin[0]++;
      bin[1] += r;
      bin[2] += g;
      bin[3] += b;
      bin[4] += a;
      map.set(key, bin);
    }
    const avg = (m: Map<number, Bin>): Bin[] => [...m.values()].map(([n, r, g, b, a, key]) => [n, r / n, g / n, b / n, a / n, key]);
    const budget = 256 - (hasClear ? 1 : 0);
    const semiBudget = semi.size ? Math.min(semi.size, Math.min(64, Math.max(24, Math.round((budget * semi.size) / (semi.size + solid.size))))) : 0;
    const solidBoxes = split(avg(solid), budget - semiBudget);
    const semiBoxes = split(avg(semi), budget - solidBoxes.length);
    const toColour = (box: Bin[], opaque: boolean): [number, number, number, number, Bin[]] => {
      const dots = box.reduce((s, c) => s + c[0], 0) || 1;
      const mean = (k: number) => Math.round(box.reduce((s, c) => s + c[k]! * c[0], 0) / dots);
      return [mean(1), mean(2), mean(3), opaque ? 255 : Math.max(1, Math.min(254, mean(4))), box];
    };
    const luma = (c: [number, number, number, number, ...unknown[]]) => c[0] * 3 + c[1] * 6 + c[2];
    const semiList = semiBoxes.map((b) => toColour(b, false)).sort((a, b) => a[3] - b[3] || luma(a) - luma(b));
    const solidList = solidBoxes.map((b) => toColour(b, true)).sort((a, b) => luma(a) - luma(b));

    palette = [];
    const semiMap = new Map<number, number>();
    const solidMap = new Map<number, number>();
    if (hasClear) palette.push([0, 0, 0, 0]);
    for (const [r, g, b, a, box] of semiList) {
      const idx = palette.length;
      palette.push([r, g, b, a]);
      for (const c of box) semiMap.set(c[5], idx);
    }
    for (const [r, g, b, a, box] of solidList) {
      const idx = palette.length;
      palette.push([r, g, b, a]);
      for (const c of box) solidMap.set(c[5], idx);
    }
    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      const a = data[i + 3]!;
      if (!a) continue;
      const key = keyOf(data[i]!, data[i + 1]!, data[i + 2]!, a);
      indices[p] = (a === 255 ? solidMap.get(key) : semiMap.get(key))!;
    }
  }

  const depth = palette.length <= 2 ? 1 : palette.length <= 4 ? 2 : palette.length <= 16 ? 4 : 8;
  const rowBytes = Math.ceil((width * depth) / 8);
  const raw = new Uint8Array(height * (rowBytes + 1));

  if (depth < 8) {
    const perByte = 8 / depth;
    for (let y = 0; y < height; y++) {
      const dst = y * (rowBytes + 1) + 1;
      const src = y * width;
      for (let x = 0; x < width; x++) raw[dst + ((x / perByte) | 0)]! |= indices[src + x]! << (8 - depth - (x % perByte) * depth);
    }
  } else {
    // Pick between None, Sub and Up per scanline; with a luminance-sorted palette, deltas compress much better.
    const cand = [new Uint8Array(width), new Uint8Array(width), new Uint8Array(width)];
    for (let y = 0; y < height; y++) {
      const src = y * width;
      let [best, bestScore] = [0, Infinity];
      for (let f = 0; f < 3; f++) {
        const buf = cand[f]!;
        let score = 0;
        for (let x = 0; x < width; x++) {
          const cur = indices[src + x]!;
          const v = (f === 0 ? cur : f === 1 ? cur - (x ? indices[src + x - 1]! : 0) : cur - (y ? indices[src - width + x]! : 0)) & 255;
          buf[x] = v;
          score += v < 128 ? v : 256 - v;
        }
        if (score < bestScore) [best, bestScore] = [f, score];
      }
      const dst = y * (width + 1);
      raw[dst] = best;
      raw.set(cand[best]!, dst + 1);
    }
  }

  const ihdr = new Uint8Array(13);
  const view = new DataView(ihdr.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  ihdr[8] = depth;
  ihdr[9] = 3; // indexed colour

  const plte = new Uint8Array(palette.length * 3);
  let alphaEnd = 0;
  palette.forEach(([r, g, b, a], i) => {
    plte[i * 3] = r;
    plte[i * 3 + 1] = g;
    plte[i * 3 + 2] = b;
    if (a < 255) alphaEnd = i + 1;
  });

  const parts: Uint8Array[] = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("PLTE", plte)];
  if (alphaEnd) parts.push(chunk("tRNS", Uint8Array.from({ length: alphaEnd }, (_, i) => palette[i]![3])));
  parts.push(chunk("IDAT", await deflate(raw)), chunk("IEND", new Uint8Array(0)));

  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
};
