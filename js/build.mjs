/** Builds `dist/`: the Blood module, then the JavaScript around it. `node js/build.mjs test` also runs every check,
 *  `demo` serves the example page. Using the built package needs neither this nor Blood. */
import { execFileSync, spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { homedir } from "node:os";
import { delimiter, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { deflateAsync } from "@gfx/zopfli";
import { build } from "esbuild";
import { minify } from "terser";

const root = fileURLToPath(new URL("..", import.meta.url));
process.chdir(root);
const env = { ...process.env, PATH: [process.env.PATH, join(homedir(), ".blood/bin"), join(root, "node_modules/.bin")].join(delimiter) };
// The C compiler and linker Blood uses for WebAssembly: Apple's has no such target, Homebrew's does.
const brew = { BLOOD_CC: "/opt/homebrew/opt/llvm/bin/clang", REAL_WASM_LD: "/opt/homebrew/opt/lld/bin/wasm-ld" };
for (const [name, path] of Object.entries(brew)) if (!env[name] && existsSync(path)) env[name] = path;
env.BLOOD_WASM_LD = join(root, "js/wasm-ld");
const run = (command, ...args) => execFileSync(command, args, { stdio: "inherit", env });

/** Everything the module may use that a browser from 2021 on understands. */
const FEATURES = ["--enable-bulk-memory", "--enable-sign-ext", "--enable-nontrapping-float-to-int", "--enable-mutable-globals"];
async function make() {
  mkdirSync("build", { recursive: true });
  run("blood", "build", "bots.bot", "-o", "build/raw.wasm", "--emit", "cdylib", "--target", "wasm32-unknown-unknown", "--opt", "z", "--symbols");
  // Keeps the drawing function and the memory, and drops the rest of Blood's runtime. `-tnh` also drops the checks that
  // would stop the module on a bad index: what reaches it is always numbers and lengths `core.ts` made.
  writeFileSync("build/keep.json", JSON.stringify([{ name: "page", root: true, reaches: ["bot", "memory"] }, ...["bot", "memory"].map((name) => ({ name, export: name }))]));
  const small = ["-Oz", "--converge", "-tnh", "-lmu", ...FEATURES];
  // Blood wraps an exported function in the clean-up of its heap. This one has no heap, so the page may call straight in.
  run("wasm-dis", "build/raw.wasm", "-o", "build/raw.wat", ...FEATURES);
  const wat = readFileSync("build/raw.wat", "utf8");
  const inner = wat.match(/\(func (\$\S*\bdraw_bot\S*) /)?.[1];
  if (!inner) throw new Error("The module has no draw_bot to export");
  writeFileSync("build/raw.wat", wat.replace(/\(export "bot" \(func [^)]*\)\)/, () => `(export "bot" (func ${inner}))`));
  run("wasm-opt", "build/raw.wat", "-o", "build/a.wasm", "--flatten", "--rereloop", ...small);
  execFileSync("wasm-metadce", ["build/a.wasm", "-o", "build/b.wasm", "--graph-file", "build/keep.json", ...FEATURES], { env, stdio: ["ignore", "ignore", "inherit"] });
  run("wasm-opt", "build/b.wasm", "-o", "build/bots.wasm", ...small, "--strip-producers", "--strip-target-features", "--strip-debug");
  // The module travels as text inside the JavaScript, so no bundler or server needs to know about it.
  const packed = Buffer.from(await deflateAsync(readFileSync("build/bots.wasm"), { numiterations: 200 })).toString("base64").replace(/=+$/, "");
  writeFileSync("js/src/wasm.ts", `// Made by js/build.mjs: bots.wasm, deflated.\nexport const packed = "${packed}";\n`);
  rmSync("dist", { recursive: true, force: true });
  const options = { outdir: "dist", bundle: true, format: "esm", target: "es2022", minify: true, loader: { ".css": "text" }, legalComments: "none" };
  const shared = { name: "shared", setup: (b) => b.onResolve({ filter: /^\.\/(core|wasm|styles)\.js$/ }, ({ path }) => ({ path: path === "./core.js" ? "./index.js" : path, external: true })) };
  await build({ ...options, entryPoints: { index: "js/src/core.ts", wasm: "js/src/wasm.ts" }, plugins: [shared] });
  const { code } = await minify(readFileSync("dist/index.js", "utf8"), { module: true, ecma: 2022, compress: { passes: 4, unsafe_math: false, unsafe_arrows: true, booleans_as_integers: false } });
  writeFileSync("dist/index.js", code);
  // The others share the first file instead of carrying their own copy.
  const extras = ["studio", "styles", "tables", "distinct", "svg"];
  await build({ ...options, entryPoints: extras.map((name) => `js/src/${name}.ts`), plugins: [shared] });
  if (process.argv[2] !== "size") run("tsc", "-p", "js");
  for (const name of ["index", "wasm", ...extras]) console.log(`${name}.js`.padEnd(12), gzipSync(readFileSync(`dist/${name}.js`), { level: 9 }).length, "bytes zipped");
}

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".wasm": "application/wasm", ".ts": "text/plain" };
function serve(port) {
  const server = createServer((req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^(\.\.[/\\])+/, "");
    const file = join(root, path === "/" ? "examples/index.html" : path);
    if (!/^\/(examples|dist)\//.test(path) && path !== "/") return res.writeHead(404).end();
    try {
      const body = readFileSync(file);
      res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((done) => server.listen(port, "127.0.0.1", () => done(server)));
}

const task = process.argv[2];
if (task === "demo") {
  const server = await serve(Number(process.env.PORT ?? 4177));
  console.log(`http://127.0.0.1:${server.address().port}/`);
} else {
  await make();
  if (task === "test") {
    run("blood", "lint");
    // Node's tests and the browser's have nothing in common, so they run together.
    const go = (command, args, more = {}) => new Promise((done) => spawn(command, args, { stdio: "inherit", env: { ...env, ...more } }).on("exit", (code) => done(code ?? 1)));
    const server = await serve(0);
    const codes = await Promise.all([go("node", ["js/test/bots.test.mjs"]), go("node", ["js/test/page.test.mjs"], { PAGE: `http://127.0.0.1:${server.address().port}/` })]);
    server.close();
    process.exit(codes.some(Boolean) ? 1 : 0);
  }
}
