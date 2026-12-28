/** Cuts a release: `npm run release -- patch`, or `minor`, `major` or a version such as `1.2.3`. It sets the version, runs
 *  every test, commits, tags and pushes; the tag has GitHub publish to npm. With `--dry-run` it stops before the commit and
 *  puts everything back. */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const run = (command, ...args) => execFileSync(command, args, { stdio: "inherit" });
const ask = (command, ...args) => execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const stop = (why) => {
  console.error(`\nNot released: ${why}`);
  process.exit(1);
};
const FILES = ["package.json", "package-lock.json", "README.md"];
const pack = () => JSON.parse(readFileSync("package.json", "utf8"));

const args = process.argv.slice(2);
const dry = args.includes("--dry-run");
const [kind, ...rest] = args.filter((arg) => arg !== "--dry-run");
if (rest.length || !/^(patch|minor|major|\d+\.\d+\.\d+)$/.test(kind ?? "")) stop("say which: npm run release -- patch | minor | major | 1.2.3 [--dry-run]");

if (ask("git", "branch", "--show-current") !== "main") stop("releases are cut from main.");
if (ask("git", "status", "--porcelain")) stop("there are changes that aren't committed.");
ask("git", "fetch", "--tags", "origin", "main");
if (ask("git", "rev-list", "--count", "HEAD..origin/main") !== "0") stop("origin/main has commits you don't: git pull first.");

const { name, version: old } = pack();
const parts = old.split(".").map(Number);
const at = ["major", "minor", "patch"].indexOf(kind);
const version = at < 0 ? kind : parts.map((n, i) => (i < at ? n : i === at ? n + 1 : 0)).join(".");
const tag = `v${version}`;
const [is, was] = [version.split(".").map(Number), parts];
const first = is.findIndex((n, i) => n !== was[i]);
if (first < 0 || is[first] < was[first]) stop(`${version} isn't after ${old}.`);
if (ask("git", "tag", "--list", tag)) stop(`${tag} already exists.`);

console.log(`${name} ${old} → ${version}\n`);
const back = () => ask("git", "checkout", "--", ...FILES);
try {
  ask("npm", "version", version, "--no-git-tag-version");
  const readme = readFileSync("README.md", "utf8");
  writeFileSync("README.md", readme.replaceAll(`${name}@${old}/`, `${name}@${version}/`));
  run("npm", "test");
} catch (error) {
  back();
  stop(error.stderr || "the tests failed. The version is as it was.");
}
const since = ask("git", "log", "--format=  %s", `v${old}..HEAD`);
console.log(`\nSince ${old}:\n${since || "  nothing"}`);
if (dry) {
  back();
  console.log(`\nA dry run: ${tag} is ready to release, and nothing was committed or pushed.`);
  process.exit();
}
run("git", "commit", "--quiet", "--message", `Release ${version}`, "--", ...FILES);
run("git", "tag", "--annotate", tag, "--message", `${name} ${version}`);
try {
  run("git", "push", "--quiet", "--atomic", "origin", "main", tag);
} catch {
  stop(`the push failed. The commit and tag are here, so try again with: git push --atomic origin main ${tag}`);
}
console.log(`\nPushed ${tag}. GitHub is testing it and then publishes to npm:\nhttps://github.com/Diagonal-HQ/bot-studio/actions/workflows/publish.yml`);
