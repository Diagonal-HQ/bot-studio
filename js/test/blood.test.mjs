// Optional cross-language check. Run after npm run build with Blood installed.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { design, HEADS, NUMBERS, PARTS, TOGGLES, tidy } from "../../dist/tables.js";

const cwd = fileURLToPath(new URL("../../blood/", import.meta.url));
const temp = mkdtempSync(join(tmpdir(), "bot-studio-test-"));
const binary = join(temp, "design");
const names = Array.from({ length: 2000 }, (_, i) => ({ v: 1, seed: "bot-" + i }));
const recipes = [
  ...names,
  ...["👨‍💻", "Zoë 🤖\n", " 東京 ", "a\0b", "ø", "👩🏿‍🚀"].map(seed => ({ v: 1, seed, mix: "a/b" })),
  ...HEADS.map(head => ({ v: 1, seed: "Scout", o: { head } })),
  ...TOGGLES.map(key => ({ v: 1, seed: "Scout", o: { [key]: false } })),
  ...PARTS.flatMap(([key, , , options]) => options.map(value => ({ v: 1, seed: "scout", o: { [key]: value } }))),
  ...NUMBERS.flatMap(([key, , min, max]) =>
    [min - 1, min, (min + max) / 2, max, max + 1].map(x => tidy({ v: 1, seed: "Scout", o: { [key]: x } })),
  ),
];

try {
  execFileSync("blood", ["build", "demo.design.main", "--release", "-o", binary], { cwd, stdio: "inherit" });
  for (let i = 0; i < recipes.length; i += 100) {
    const group = recipes.slice(i, i + 100);
    const lines = execFileSync(binary, group.map(r => JSON.stringify(r)), { encoding: "utf8" }).trimEnd().split("\n");
    assert.equal(lines.length, group.length);
    // Compare saved JSON values, just as the frozen test does. JSON represents -0 as 0.
    group.forEach((r, j) => assert.deepEqual(JSON.parse(lines[j]), JSON.parse(JSON.stringify(design(r))), JSON.stringify(r)));
  }
  console.log("ok", recipes.length, "Blood designs match the web package");
} finally {
  rmSync(temp, { recursive: true, force: true });
}
