// Everything that needs no page: sizes, what names give, tables, SVG and look-alikes.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { POSES, shape } from "../../dist/index.js";
import { ALIKE, difference, distinct } from "../../dist/distinct.js";
import { embed } from "../../dist/export.js";
import { svg } from "../../dist/svg.js";
import { COLOURS, design, HEADS, NUMBERS, PARTS, tidy, TOGGLES } from "../../dist/tables.js";
import "../../dist/styles.js";
import "../../dist/studio.js";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url));
const zipped = (...names) => names.reduce((sum, name) => sum + gzipSync(read(`dist/${name}.js`), { level: 9 }).length, 0);
const ok = (what) => console.log("ok", what);

assert.ok(zipped("index") < 5000, `showing bots takes ${zipped("index")} bytes zipped, over 5,000`);
assert.ok(zipped("studio", "styles") < 9500, `the editor takes ${zipped("studio", "styles")} bytes zipped, over 9,500`);
ok("sizes");

// What a name gives in version 1 is frozen: see docs/VERSIONS.md.
const names = Array.from({ length: 2000 }, (_, i) => `bot-${i}`);
const frozen = createHash("sha256").update(JSON.stringify(names.map((name) => design(name)))).digest("hex").slice(0, 16);
assert.equal(frozen, "dac47e663cb70d94");
ok("version 1 never changes");

// `core.ts` keeps its own short copy of the names and ranges, and tells a part's options apart by two of their letters.
assert.deepEqual(read("js/src/core.ts").toString().match(/"(headW,[^"]*)"/)[1].split(","), [...NUMBERS, ...PARTS].map(([key]) => key));
for (const [i, [key, , min, max]] of NUMBERS.entries()) {
  const at = (x) => shape({ v: 1, seed: "scout", o: { [key]: x } })[0][i];
  for (const x of [min, max, (min + max) / 2]) assert.ok(Math.abs(at(x) - x) < 0.001, key);
  // Shapes past their range are pulled back, by its own copy of them.
  if (i < 17) for (const [past, end] of [[max + 9, max], [min - 9, min]]) assert.ok(Math.abs(at(past) - end) < 0.001, key);
}
for (const [i, [key, , , options]] of PARTS.entries()) options.forEach((option, n) => assert.equal(shape({ v: 1, seed: "scout", o: { [key]: option } })[0][21 + i], n, option));
for (const name of names) assert.ok(COLOURS.some(([hue]) => hue === design(name).hue));
ok("the tables agree with each other");

// The README lists everything a recipe can change, and its examples work as written.
const readme = read("README.md").toString();
const row = (...cells) => assert.match(readme, new RegExp(`^\\| ${cells.map((c) => `${c}`.replaceAll(".", "\\.")).join(" \\| ")} \\|$`, "m"), `the README has no row for ${cells[0]}`);
for (const [key, , , options] of PARTS) row(`\`${key}\``, "[^|]+", options.map((x) => `\`${x}\``).join(" "));
for (const [key, , min, max] of NUMBERS) row(`\`${key}\``, "[^|]+", min, max);
for (const colour of COLOURS) row("[^|]+", ...colour);
for (const state in POSES) assert.ok(readme.includes(`<bot-avatar bot="scout" state="${state}">`), state);
const examples = [...readme.matchAll(/bot='(\{.*?\})'/g)].map(([, json]) => json);
assert.ok(examples.length > 3);
for (const json of examples) {
  assert.deepEqual(tidy(json), JSON.parse(json));
  for (const [key, value] of Object.entries(JSON.parse(json).o)) assert.equal(design(json)[key], value, key);
}
for (const [name, size] of [...readme.matchAll(/^\| `@diagonal-hq\/bot-studio(?:\/(\w+))?` \| ([\d.]+) KB/gm)].map(([, name = "index", size]) => [name, size])) assert.ok(Math.abs(zipped(name) / 1000 - size) < 0.1, `the README says ${name} is ${size} KB, and it is ${zipped(name)} bytes`);
assert.ok(readme.includes(`${PARTS.reduce((sum, [, , , options]) => sum + options.length, 0)} parts in six groups`));
const { name: home, version } = JSON.parse(read("package.json"));
assert.deepEqual([...new Set(readme.match(/bot-studio@[\d.]+\//g))], [`${home.split("/")[1]}@${version}/`]);
ok("the README lists every option, the right sizes and this version");

const parts = Object.fromEntries(PARTS.map(([key, , , options]) => [key, options]));
for (const bot of ["", "__proto__", "null", "5", "{nope", "é🤖\n".repeat(50), "x".repeat(9000), { v: 9, seed: "a", o: { headW: "wide", top: 7, hue: NaN, eyes: "xou", later: {} } }])
  for (const poses of Object.values(POSES)) for (const pose of poses) for (const [, , p] of shape(bot, pose)[1]) assert.ok(p.every(Number.isFinite));
ok("odd names are bots too");

assert.deepEqual(tidy({ v: 1, seed: "Zoë 🤖\n", o: { hue: 12.34567, headW: 999, top: "cap", later: [1] } }), { v: 1, seed: "Zoë 🤖\n", o: { hue: 12.346, headW: 45, top: "cap", later: [1] } });
assert.deepEqual(tidy('{"v":1,"seed":"json","mix":"k3","o":{}}'), { v: 1, seed: "json", mix: "k3" });
assert.deepEqual(tidy({}), { v: 1, seed: "bot" });
assert.equal(design({ v: 1, seed: "scout", o: { skin: "neon" } }).skin, "neon");
assert.deepEqual(tidy({ v: 1, seed: "scout", o: { body: false, arms: false, feet: false } }), { v: 1, seed: "scout", o: { body: false, arms: false, feet: false } });
assert.deepEqual(tidy({ v: 1, seed: "scout", o: { body: true, arms: true, feet: true } }), { v: 1, seed: "scout" });
const full = shape("scout")[1].length;
assert.equal(shape({ v: 1, seed: "scout", o: { body: false, arms: false, feet: false } })[1].length, shape("scout", [], true)[1].length);
for (const key of TOGGLES) {
  const bot = { v: 1, seed: "scout", o: { [key]: false } };
  assert.equal(design(bot)[key], false, key);
  assert.ok(shape(bot)[1].length < full, `${key} off draws fewer parts`);
  for (const poses of Object.values(POSES)) for (const pose of poses) for (const [, , p] of shape(bot, pose)[1]) assert.ok(p.every(Number.isFinite));
}
for (const body of [true, false])
  for (const arms of [true, false])
    for (const feet of [true, false]) {
      const o = { ...(body ? {} : { body: false }), ...(arms ? {} : { arms: false }), ...(feet ? {} : { feet: false }) };
      assert.match(svg({ v: 1, seed: "scout", o }), /^<svg .*<\/svg>$/s);
    }
ok("turning off body, arms and feet");

assert.deepEqual(tidy({ v: 1, seed: "scout", o: { head: "default" } }), { v: 1, seed: "scout" });
assert.deepEqual(tidy({ v: 1, seed: "scout", o: { head: "nope" } }), { v: 1, seed: "scout" });
const baseHead = JSON.stringify(shape("scout")[1]);
for (const head of HEADS) {
  const bot = { v: 1, seed: "scout", o: { head } };
  assert.equal(design(bot).head, head === "default" ? undefined : head, head);
  const [, pts] = shape(bot);
  if (head !== "default") assert.notEqual(JSON.stringify(pts), baseHead, head);
  for (const [, , p] of pts) assert.ok(p.every(Number.isFinite), head);
  assert.match(svg(bot), /^<svg .*<\/svg>$/s, head);
}
ok("head shape presets");

for (const skin of parts.skin)
  for (const size of [18, 64]) {
    const drawn = svg({ v: 1, seed: 'x"><script>&', o: { skin } }, { state: "offline", size });
    assert.match(drawn, /^<svg [^>]*aria-label="x&#34;&#62;&#60;script&#62;&#38;, offline">.*<\/svg>$/s);
    assert.ok(!/<script|NaN|undefined|oklch|Infinity/.test(drawn), skin);
    assert.equal(drawn.match(/<g[ >]/g).length, drawn.match(/<\/g>/g).length);
    for (const [, id] of drawn.matchAll(/(?:url\(|href=")#([^)"]+)/g)) assert.ok(drawn.includes(`id="${id}"`));
  }
assert.equal(typeof Path2D, "undefined");
assert.ok(svg("scout", { size: 512 }).length < 10000, "512px gloss SVG stays compact");
ok("SVG in every style");

for (const skin of parts.skin)
  for (const size of [18, 64]) {
    const snippet = embed({ v: 1, seed: 'x"><script>&', o: { skin } }, { state: "offline", size, background: "</script><script>alert(1)" });
    assert.match(snippet, /^<canvas [^>]*aria-label="x&#34;&#62;&#60;script&#62;&#38;, offline"><\/canvas><script>.*<\/script>$/s);
    assert.equal(snippet.match(/<\/script>/g).length, 1, "background cannot break out of script");
    assert.ok(!/setInterval|NaN|undefined|Infinity/.test(snippet), skin);
  }
const idleSnippet = embed("scout");
assert.ok(idleSnippet.includes("setInterval") && idleSnippet.length < 6500, `idle embed is ${idleSnippet.length} bytes`);
assert.equal(typeof Path2D, "undefined");
ok("self-contained code embed in every style");

assert.equal(difference("scout", "scout"), 0);
const team = [];
for (let i = 0; i < 8; i++) team.push(distinct(`helper-${i}`, team, { glow: 95 }));
assert.ok(team.every((r) => r.o.glow === 95));
let near = 1;
team.forEach((a, i) => team.slice(i + 1).forEach((b) => (near = Math.min(near, difference(a, b)))));
assert.ok(near > ALIKE, `${near}`);
ok("a team of eight, none alike");
