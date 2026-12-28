// Everything that needs no page: sizes, what names give, tables, SVG and look-alikes.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { POSES, ready, shape } from "../../dist/index.js";
import { ALIKE, difference, distinct } from "../../dist/distinct.js";
import { svg } from "../../dist/svg.js";
import { COLOURS, design, NUMBERS, PARTS, tidy } from "../../dist/tables.js";
import "../../dist/styles.js";
import "../../dist/studio.js";

await ready;
const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url));
const zipped = (...names) => names.reduce((sum, name) => sum + gzipSync(read(`dist/${name}.js`), { level: 9 }).length, 0);
const ok = (what) => console.log("ok", what);

assert.ok(zipped("index", "wasm") < 5000, `showing bots takes ${zipped("index", "wasm")} bytes zipped, over 5,000`);
assert.ok(zipped("studio", "styles") < 9500, `the editor takes ${zipped("studio", "styles")} bytes zipped, over 9,500`);
ok("sizes");

// What a name gives in version 1 is frozen: see docs/VERSIONS.md.
const names = Array.from({ length: 2000 }, (_, i) => `bot-${i}`);
const frozen = createHash("sha256").update(JSON.stringify(names.map((name) => design(name)))).digest("hex").slice(0, 16);
assert.equal(frozen, "dac47e663cb70d94");
ok("version 1 never changes");

// The module and `core.ts` keep the names in one string; the module skips it by its length and finds each part's options
// by two of their letters.
const core = read("js/src/core.ts").toString();
const keys = core.match(/"(headW,[^"]*,)"/)[1];
assert.match(read("bots/bot.blood").toString(), new RegExp(`let j: u32 = ${keys.length}\\n`));
assert.deepEqual(keys.split(",").slice(0, 27), [...NUMBERS, ...PARTS].map(([key]) => key));
for (const [i, [key, , min, max]] of NUMBERS.entries()) {
  const at = (x) => shape({ v: 1, seed: "scout", o: { [key]: x } })[0][i];
  for (const x of [min, max, (min + max) / 2]) assert.ok(Math.abs(at(x) - x) < 0.001, key);
  // Shapes past their range are pulled back, by the module's own copy of it. (Under -0.48 counts as not set.)
  if (i < 17) for (const [past, end] of [[max + 9, max], [min - 0.02, min]]) assert.ok(Math.abs(at(past) - end) < 0.001, key);
}
for (const [i, [key, , , options]] of PARTS.entries()) options.forEach((option, n) => assert.equal(shape({ v: 1, seed: "scout", o: { [key]: option } })[0][21 + i], n, option));
for (const name of names) assert.ok(COLOURS.some(([hue]) => hue === design(name).hue));
ok("the tables agree with the module");

// Its memory holds 3,000 numbers of outlines; the busiest bot must fit, whatever it wears.
let most = 0;
const parts = Object.fromEntries(PARTS.map(([key, , , options]) => [key, options]));
for (const top of parts.top) for (const side of parts.side) for (const eyes of parts.eyes) for (const visor of parts.visor) for (const chest of parts.chest)
  most = Math.max(most, shape({ v: 1, seed: "x", o: { top, side, eyes, visor, chest } })[1].reduce((n, part) => n + 3 + part[2].length, 0));
assert.ok(most <= 3000, `${most} numbers`);
for (const bot of ["", "__proto__", "null", "5", "{nope", "é🤖\n".repeat(50), "x".repeat(9000), { v: 9, seed: "a", o: { headW: "wide", top: 7, hue: NaN, later: {} } }])
  for (const poses of Object.values(POSES)) for (const pose of poses) for (const [, , p] of shape(bot, pose)[1]) assert.ok(p.every(Number.isFinite));
ok(`every mix of parts fits (${most} of 3,000), and odd names are bots too`);

assert.deepEqual(tidy({ v: 1, seed: "Zoë 🤖\n", o: { hue: 12.34567, headW: 999, top: "cap", later: [1] } }), { v: 1, seed: "Zoë 🤖\n", o: { hue: 12.346, headW: 45, top: "cap", later: [1] } });
assert.deepEqual(tidy('{"v":1,"seed":"json","mix":"k3","o":{}}'), { v: 1, seed: "json", mix: "k3" });
assert.deepEqual(tidy({}), { v: 1, seed: "bot" });
assert.equal(design({ v: 1, seed: "scout", o: { skin: "neon" } }).skin, "neon");

for (const skin of parts.skin)
  for (const size of [18, 64]) {
    const drawn = svg({ v: 1, seed: 'x"><script>&', o: { skin } }, { state: "offline", size });
    assert.match(drawn, /^<svg [^>]*aria-label="x&#34;&#62;&#60;script&#62;&#38;, offline">.*<\/svg>$/s);
    assert.ok(!/<script|NaN|undefined|oklch|Infinity/.test(drawn), skin);
    assert.equal(drawn.match(/<g[ >]/g).length, drawn.match(/<\/g>/g).length);
    for (const [, id] of drawn.matchAll(/(?:url\(|href=")#([^)"]+)/g)) assert.ok(drawn.includes(`id="${id}"`));
  }
assert.equal(typeof Path2D, "undefined");
ok("SVG in every style");

assert.equal(difference("scout", "scout"), 0);
const team = [];
for (let i = 0; i < 8; i++) team.push(distinct(`helper-${i}`, team, { glow: 95 }));
assert.ok(team.every((r) => r.o.glow === 95));
let near = 1;
team.forEach((a, i) => team.slice(i + 1).forEach((b) => (near = Math.min(near, difference(a, b)))));
assert.ok(near > ALIKE, `${near}`);
ok("a team of eight, none alike");
