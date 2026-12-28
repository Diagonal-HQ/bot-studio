// The package's engine in Node: no page, no canvas.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { loadBots } from "../../dist/engine.js";

const bots = await loadBots();
assert.equal(bots.catalog.states.length, 7);
assert.deepEqual(bots.design("scout"), bots.design({ v: 1, seed: "scout" }));
assert.equal(bots.design({ v: 1, seed: "scout", o: { headW: 999, top: "cap" } }).top, "cap");
assert.equal(bots.tidy("{nope"), null);
assert.deepEqual(bots.tidy({ v: 1, seed: "Zoë 🤖\n", o: { hue: 12.34567, later: [1] } }), { v: 1, seed: "Zoë 🤖\n", o: { hue: 12.346, later: [1] } });

const svg = bots.svg("scout", { state: "done", size: 64, id: 'x"><script>' });
assert.match(svg, /^<svg .*<\/svg>$/s);
assert.ok(!/<script|NaN|undefined/.test(svg));

const team = ["scout", "atlas\nsecond line", '{"v":1,"seed":"json"}'];
const next = bots.distinct("helper", team, { hue: 52 });
assert.equal(next.o.hue, 52);
assert.equal(next.seed, "helper");

const a = bots.studio("scout");
const b = bots.studio("atlas");
assert.equal(a.act("pick top cap").recipe.o.top, "cap");
assert.equal(b.read().recipe.o, undefined);
assert.equal(a.act("fly"), null);
a.close();
a.close();
assert.equal(a.act("undo"), null);
assert.equal(b.act("shuffle 1").canUndo, true);
b.close();

const wasm = readFileSync(new URL("../../dist/bots.wasm", import.meta.url));
// One call into a big part of Blood's standard library can double this: see README, "Keeping it small".
assert.ok(gzipSync(wasm, { level: 9 }).length < 62_000, "the module is over 62 KB zipped");
const module = await WebAssembly.compile(wasm);
assert.deepEqual(WebAssembly.Module.imports(module), []);
console.log("ok engine in Node");
