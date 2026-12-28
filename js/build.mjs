/** Builds `dist/`: the Blood module, then the JavaScript around it. `node js/build.mjs test` also runs every check,
 *  `demo` serves the example page. Using the built package needs neither this nor Blood. */
import { execFileSync, spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { homedir } from "node:os";
import { delimiter, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";

const root = fileURLToPath(new URL("..", import.meta.url));
process.chdir(root);
const env = { ...process.env, PATH: [process.env.PATH, join(homedir(), ".blood/bin"), join(root, "node_modules/.bin")].join(delimiter) };
// The C compiler and linker Blood uses for WebAssembly: Apple's has no such target, Homebrew's does.
const brew = { BLOOD_CC: "/opt/homebrew/opt/llvm/bin/clang", BLOOD_WASM_LD: "/opt/homebrew/opt/lld/bin/wasm-ld" };
for (const [name, path] of Object.entries(brew)) if (!env[name] && existsSync(path)) env[name] = path;
const run = (command, ...args) => execFileSync(command, args, { stdio: "inherit", env });

async function make() {
  mkdirSync("build", { recursive: true });
  run("blood", "build", "botwasm.root", "-o", "build/bots.wasm", "--emit", "cdylib", "--target", "wasm32-unknown-unknown", "--opt", "z");
  const wasm = readFileSync("build/bots.wasm");
  // The module travels as text inside the JavaScript, so no bundler or server needs to know about it.
  writeFileSync(
    "js/src/wasm.ts",
    `// Made by js/build.mjs: bots.wasm, gzipped.\nconst packed = "${gzipSync(wasm, { level: 9 }).toString("base64")}";\nexport async function compile(): Promise<WebAssembly.Module> {\n  const bytes = Uint8Array.from(atob(packed), (c) => c.charCodeAt(0));\n  const plain = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));\n  return WebAssembly.compile(await new Response(plain).arrayBuffer());\n}\n`,
  );
  rmSync("dist", { recursive: true, force: true });
  await build({
    entryPoints: ["js/src/index.ts", "js/src/engine.ts"],
    outdir: "dist",
    bundle: true,
    splitting: true,
    format: "esm",
    target: "es2022",
    minify: true,
    chunkNames: "[name]-[hash]",
    loader: { ".css": "text" },
    legalComments: "none",
  });
  cpSync("build/bots.wasm", "dist/bots.wasm");
  run("tsc", "-p", "js");
  rmSync("dist/wasm.d.ts", { force: true });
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
    // The library's own tests and the browser's have nothing in common, so they run together.
    const go = (command, args, more = {}) => new Promise((done) => spawn(command, args, { stdio: "inherit", env: { ...env, ...more } }).on("exit", (code) => done(code ?? 1)));
    const server = await serve(0);
    const codes = await Promise.all([go("blood", ["test", "--release"]), go("node", ["js/test/engine.test.mjs"]), go("node", ["js/test/page.test.mjs"], { PAGE: `http://127.0.0.1:${server.address().port}/` })]);
    server.close();
    process.exit(codes.some(Boolean) ? 1 : 0);
  }
}
