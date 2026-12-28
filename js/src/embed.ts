/** A bot as a self-contained HTML+JS snippet: draws directly on a `<canvas>` with no files or network requests. */
import { POSES, read, type Bot, type State } from "./core.js";
import { escapeXml, record, type Group, type Op, type Paint } from "./svg.js";

const round = (n: number, dp = 2) => Math.round(n * 10 ** dp) / 10 ** dp || 0;
const rgbaHex = ([hex, a]: [string, number]) => {
  if (a >= 1) return hex;
  const full = hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
  return `${full}${Math.round(a * 255).toString(16).padStart(2, "0")}`;
};
const safeJson = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");

export interface EmbedOptions {
  /** `idle` unless said. `working` moves and `idle` blinks; the others hold still. */
  state?: State;
  /** Height in CSS pixels, 64 unless said. Changing `height` on the `<canvas>` resizes it cleanly. */
  size?: number;
  /** Any CSS colour. Clear unless said. */
  background?: string;
}

/** A self-contained HTML snippet (`<canvas>` + `<script>`) that draws the bot offline, with animation and HiDPI support. */
export const embed = (bot: Bot, { state = "idle", size = 64, background = "" }: EmbedOptions = {}): string => {
  const height = Math.max(1, Math.round(size));
  const width = Math.max(1, Math.round(height / 1.08));
  const frames = POSES[state] || POSES.idle;
  const label = `${read(bot).seed}, ${state}`;

  const paths: string[] = [];
  const pathIndex = new Map<string, number>();
  const pathOf = (d: string) => {
    let i = pathIndex.get(d);
    if (i === undefined) pathIndex.set(d, (i = paths.push(d) - 1));
    return i;
  };

  const stops: (number | string)[][] = [];
  const stopIndex = new Map<string, number>();
  const stopOf = (list: (number | string)[]) => {
    const k = JSON.stringify(list);
    let i = stopIndex.get(k);
    if (i === undefined) stopIndex.set(k, (i = stops.push(list) - 1));
    return i;
  };

  const paints: (string | number[])[] = [];
  const paintIndex = new Map<string, number>();
  const paintOf = (p: Paint) => {
    const val: string | number[] = Array.isArray(p)
      ? rgbaHex(p)
      : [...p.coords.map((n) => round(n, 2)), stopOf(p.stops.flatMap(([at, col, a]) => [at, rgbaHex([col, a])]))];
    const k = typeof val === "string" ? val : JSON.stringify(val);
    let i = paintIndex.get(k);
    if (i === undefined) paintIndex.set(k, (i = paints.push(val) - 1));
    return i;
  };

  let span = 100;
  const encodedFrames = frames.map((pose) => {
    const { root, frame } = record(bot, height, pose);
    span = round(frame[0], 4);
    const ops: number[][] = [];
    const emit = (list: Op[], isRoot = false) => {
      for (const op of list) {
        if (op.t === "g") {
          // The outermost `draw()` group sets `scale(height / span)`, which the player applies from `canvas.height / span`.
          const tf = (op.tf || []).filter((k) => !(isRoot && k === "s"));
          const hasTf = tf.length > 0;
          const wrap = !isRoot && (hasTf || !!op.clip);
          if (op.clip) ops.push([3, pathOf(op.clip)]);
          else if (wrap) ops.push([4]);
          for (const k of tf) {
            if (k === "s") ops.push([7, round(op.scale!, 5)]);
            else ops.push([6, round(op.tx!, 2), round(op.ty!, 2)]);
          }
          emit(op.kids, false);
          if (wrap || op.clip) ops.push([5]);
        } else if (op.t === "f") {
          if (op.stroke) ops.push([2, pathOf(op.d), paintOf(op.fill), paintOf(op.stroke), op.w!]);
          else ops.push([0, pathOf(op.d), paintOf(op.fill)]);
        } else {
          ops.push([1, pathOf(op.d), paintOf(op.stroke), op.w]);
        }
      }
    };
    const first = root.kids.length === 1 && root.kids[0]!.t === "g" ? (root.kids[0] as Group) : undefined;
    if (first && first.scale !== undefined) emit([first], true);
    else emit(root.kids, false);
    return ops;
  });

  // Share any common leading ops across frames (e.g. `idle` only changes the eyes at the end).
  const sameOp = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i]);
  let shared = 0;
  if (encodedFrames.length > 1) {
    const first = encodedFrames[0]!;
    while (shared < first.length && encodedFrames.every((f) => shared < f.length && sameOp(f[shared]!, first[shared]!))) shared++;
  }
  const base = shared > 3 ? encodedFrames[0]!.slice(0, shared).flat() : [];
  const deltas = encodedFrames.map((f) => (base.length ? f.slice(shared) : f).flat());

  const hasGrads = stops.length > 0;
  const paintInit = hasGrads
    ? `S=${safeJson(stops)},C=${safeJson(paints)}.map(v=>{if(typeof v=="string")return v;let g=v.length>5?x.createRadialGradient(v[3],v[4],1,v[0],v[1],v[2]):x.createLinearGradient(v[0],v[1],v[2],v[3]);for(let j=0,s=S[v.at(-1)];j<s.length;j+=2)g.addColorStop(s[j],s[j+1]);return g})`
    : `C=${safeJson(paints)}`;
  const bgStep = background ? `x.fillStyle="transparent";x.fillStyle=${safeJson(background)};x.fillRect(0,0,c.width,c.height);` : "";
  const play =
    deltas.length > 1
      ? `let t=0,m=matchMedia("(prefers-reduced-motion:reduce)"),k=setInterval(()=>{if(!c.isConnected)return clearInterval(k);d(m.matches?0:F[2]?++t%F.length:++t%20?0:1)},170);`
      : "";
  const runBody = `for(let i=0;i<f.length;){let o=f[i++];if(o==4)x.save();else if(o==5)x.restore();else if(o==6)x.translate(f[i++],f[i++]);else if(o==7){let s=f[i++];x.scale(s,s)}else if(o==3){x.save();x.clip(P[f[i++]])}else{let p=P[f[i++]];if(o!=1){x.fillStyle=C[f[i++]];x.fill(p)}if(o){x.strokeStyle=C[f[i++]];x.lineWidth=f[i++];x.stroke(p)}}}`;
  const drawFn = base.length
    ? `B=${safeJson(base)},F=${safeJson(deltas)},r0=f=>{${runBody}},d=n=>{x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,c.width,c.height);${bgStep}x.scale(c.height/${span},c.height/${span});x.lineCap=x.lineJoin="round";r0(B);r0(F[n])}`
    : `F=${safeJson(deltas)},d=n=>{x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,c.width,c.height);${bgStep}x.scale(c.height/${span},c.height/${span});x.lineCap=x.lineJoin="round";let f=F[n];${runBody}}`;

  const script = `(()=>{let c=document.currentScript.previousElementSibling,h=+c.getAttribute("height")||${height},w=Math.round(h/1.08),r=Math.ceil(devicePixelRatio||1),x=c.getContext("2d"),P=${safeJson(paths)}.map(p=>new Path2D(p)),${paintInit},${drawFn};c.style.cssText="vertical-align:middle;width:"+w+"px;height:"+h+"px";c.width=w*r;c.height=h*r;d(0);${play}})()`;

  return `<canvas width="${width}" height="${height}" role="img" aria-label="${escapeXml(label)}"></canvas><script>${script}</script>`;
};
