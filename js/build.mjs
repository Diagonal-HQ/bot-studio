/** Builds `dist/`. `node js/build.mjs test` also runs every check, `demo` serves the example page. Using the built package
 *  needs none of this. */
import { execFileSync, spawn } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { delimiter, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { build, transform } from "esbuild";
import { minify } from "terser";

const root = fileURLToPath(new URL("..", import.meta.url));
process.chdir(root);
const env = { ...process.env, PATH: [join(root, "node_modules/.bin"), process.env.PATH].join(delimiter) };
const run = (command, ...args) => execFileSync(command, args, { stdio: "inherit", env });

async function make() {
  rmSync("dist", { recursive: true, force: true });
  const options = { outdir: "dist", bundle: true, format: "esm", target: "es2022", minify: true, loader: { ".css": "text" }, legalComments: "none" };
  await build({ ...options, entryPoints: { index: "js/src/core.ts" } });
  // The file every page loads is worth a second, slower squeeze.
  const { code } = await minify(readFileSync("dist/index.js", "utf8"), { module: true, ecma: 2022, compress: { passes: 6, unsafe_math: true, unsafe_arrows: true, pure_getters: true } });
  writeFileSync("dist/index.js", code);
  // The others share the first file instead of carrying their own copy.
  const extras = ["studio", "styles", "tables", "distinct", "svg", "export"];
  const shared = {
    name: "shared",
    setup(b) {
      b.onResolve({ filter: /^\.\/(core|styles|svg|export)\.js$/ }, ({ path }) => ({ path: path === "./core.js" ? "./index.js" : path, external: true }));
      b.onLoad({ filter: /\.css$/ }, async ({ path }) => ({ contents: (await transform(readFileSync(path, "utf8"), { loader: "css", minify: true })).code, loader: "text" }));
    },
  };
  await build({ ...options, entryPoints: extras.map((name) => `js/src/${name}.ts`), plugins: [shared] });
  const squeezed = await minify(readFileSync("dist/studio.js", "utf8"), { module: true, ecma: 2022, compress: { passes: 4, unsafe_math: true, unsafe_arrows: true, pure_getters: true } });
  writeFileSync("dist/studio.js", squeezed.code);
  run("tsc", "-p", "js");
  for (const name of ["index", ...extras]) console.log(`${name}.js`.padEnd(12), gzipSync(readFileSync(`dist/${name}.js`), { level: 9 }).length, "bytes zipped");
}

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".ts": "text/plain" };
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
    // Node's tests and the browser's have nothing in common, so they run together.
    const go = (command, args, more = {}) => new Promise((done) => spawn(command, args, { stdio: "inherit", env: { ...env, ...more } }).on("exit", (code) => done(code ?? 1)));
    const server = await serve(0);
    const codes = await Promise.all([go("node", ["js/test/bots.test.mjs"]), go("node", ["js/test/page.test.mjs"], { PAGE: `http://127.0.0.1:${server.address().port}/` })]);
    server.close();
    process.exit(codes.some(Boolean) ? 1 : 0);
  }
}
