/** Plays the drawing commands of `bots/pen.blood` (listed there) on a canvas. */
export function play(ctx: CanvasRenderingContext2D, ops: Float32Array, left: number, top: number, from = 0) {
  let i = from;
  let scale = 1;
  let x0 = 0;
  let y0 = 0;
  /** Lines and outlines: many hatch lines or dots are one path, stroked or filled at once. */
  const ink = () => `rgb(${ops[i++]!} ${ops[i++]!} ${ops[i++]!} / ${ops[i++]!})`;
  const stops = (g: CanvasGradient) => {
    for (let n = ops[i++]!; n > 0; n--) g.addColorStop(ops[i++]!, ink());
    return g;
  };
  ctx.save();
  ctx.lineCap = ctx.lineJoin = "round";
  while (i < ops.length) {
    switch (ops[i++]) {
      case 0:
        scale = ops[i++]!;
        x0 = left + ops[i++]!;
        y0 = top + ops[i++]!;
        ctx.setTransform(scale, 0, 0, scale, x0, y0);
        break;
      case 1: {
        const join = ops[i++]!;
        const n = ops[i++]!;
        ctx.beginPath();
        if (join) for (let k = 0; k < n; k++) ctx.lineTo(ops[i + k * 2]!, ops[i + k * 2 + 1]!);
        else {
          // Through the middle of each edge, bending at the points.
          const mid = (k: number, a: number) => (ops[i + (k % n) * 2 + a]! + ops[i + ((k + 1) % n) * 2 + a]!) / 2;
          ctx.moveTo(mid(0, 0), mid(0, 1));
          for (let k = 1; k <= n; k++) ctx.quadraticCurveTo(ops[i + (k % n) * 2]!, ops[i + (k % n) * 2 + 1]!, mid(k, 0), mid(k, 1));
        }
        if (join !== 1) ctx.closePath();
        i += n * 2;
        break;
      }
      case 2:
        ctx.beginPath();
        ctx.ellipse(ops[i++]!, ops[i++]!, ops[i++]!, ops[i++]!, ops[i++]!, 0, Math.PI * 2);
        break;
      case 3:
        ctx.beginPath();
        for (let n = ops[i++]!; n > 0; n--, i += 3) {
          ctx.moveTo(ops[i]! + ops[i + 2]!, ops[i + 1]!);
          ctx.arc(ops[i]!, ops[i + 1]!, ops[i + 2]!, 0, Math.PI * 2);
        }
        break;
      case 4:
        ctx.beginPath();
        for (let n = ops[i++]!; n > 0; n--) {
          ctx.moveTo(ops[i++]!, ops[i++]!);
          ctx.lineTo(ops[i++]!, ops[i++]!);
        }
        break;
      case 5:
        ctx.fillStyle = ink();
        ctx.fill();
        break;
      case 6:
        ctx.lineWidth = ops[i++]!;
        ctx.strokeStyle = ink();
        ctx.stroke();
        break;
      case 7:
        ctx.fillStyle = stops(ctx.createLinearGradient(ops[i++]!, ops[i++]!, ops[i++]!, ops[i++]!));
        ctx.fill();
        break;
      case 8:
        ctx.lineWidth = ops[i++]!;
        ctx.strokeStyle = stops(ctx.createLinearGradient(ops[i++]!, ops[i++]!, ops[i++]!, ops[i++]!));
        ctx.stroke();
        break;
      case 9:
        ctx.fillStyle = stops(ctx.createRadialGradient(ops[i++]!, ops[i++]!, ops[i++]!, ops[i++]!, ops[i++]!, ops[i++]!));
        ctx.fill();
        break;
      case 10:
        ctx.save();
        ctx.clip();
        break;
      case 11:
        ctx.restore();
        break;
      case 12: {
        // Edges on whole canvas pixels, so neighbours meet without a seam.
        ctx.fillStyle = ink();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        for (let n = ops[i++]!; n > 0; n--, i += 4) {
          const x = Math.round(x0 + ops[i]! * scale);
          const y = Math.round(y0 + ops[i + 1]! * scale);
          ctx.fillRect(x, y, Math.round(x0 + (ops[i]! + ops[i + 2]!) * scale) - x, Math.round(y0 + (ops[i + 1]! + ops[i + 3]!) * scale) - y);
        }
        ctx.setTransform(scale, 0, 0, scale, x0, y0);
        break;
      }
      default:
        throw new Error(`Unknown drawing command ${ops[i - 1]}`);
    }
  }
  ctx.restore();
}
