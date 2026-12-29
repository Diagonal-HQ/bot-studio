// Records docs/demo.gif, the editor being used: `npm run build && npm run demo-gif`. Needs Chrome and ffmpeg. The page's
// clock is stopped and moved on one frame at a time, so it comes out smooth, and the same, on any computer.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const FRAME = 50;
const [WIDTH, HEIGHT] = [800, 740];
const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const shots = at("../build/demo");
rmSync(shots, { recursive: true, force: true });
mkdirSync(shots, { recursive: true });

const html = `<!doctype html><meta charset="utf-8"><style>
  body { margin: 0; height: ${HEIGHT}px; box-sizing: border-box; padding: 20px; background: #151518; color: #ececef; font: 14px/1.4 system-ui, sans-serif; overflow: hidden; display: grid; grid-template-rows: minmax(0, 1fr) 76px; gap: 14px; }
  #editor { overflow: hidden; margin: -4px; padding: 4px; }
  #saved { display: flex; align-items: center; gap: 14px; padding: 0 16px; border-radius: 10px; background: #1f1f23; }
  code { font: 12px/1.45 ui-monospace, monospace; word-break: break-all; } small { display: block; color: #a0a0a8; font-size: 11.5px; }
  #hand { position: fixed; left: 0; top: 0; z-index: 9; pointer-events: none; transform-origin: 3px 3px; filter: drop-shadow(0 1px 2px #0009); }
</style>
<div id="editor"><bot-studio named bot="scout"></bot-studio></div>
<div id="saved"><bot-avatar bot="scout" state="working" size="44"></bot-avatar><div><small>What your app saves</small><code></code></div></div>
<svg id="hand" width="22" height="26" viewBox="0 0 22 26"><path d="M3 2v18l4.6-4.2 3 7 3.4-1.5-3-6.8H17z" fill="#fff" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/></svg>
<script type="module">
  import "/studio.js";
  const studio = document.querySelector("bot-studio"), avatar = document.querySelector("bot-avatar"), code = document.querySelector("code");
  const show = () => { avatar.bot = studio.recipe; code.textContent = JSON.stringify(studio.recipe); };
  studio.addEventListener("input", show); studio.addEventListener("change", show); show();
</script>`;

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 2, colorScheme: "dark" });
page.on("pageerror", (e) => { throw e; });
await page.route("https://bots.test/**", (route) => {
  const { pathname } = new URL(route.request().url());
  return route.fulfill(pathname === "/" ? { contentType: "text/html", body: html } : { contentType: "text/javascript", body: readFileSync(at(`../dist${pathname}`)) });
});
await page.addInitScript(() => {
  let n = 7;
  Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647;
});
await page.clock.install({ time: 0 });
await page.goto("https://bots.test/");
const studio = page.locator("bot-studio");
await studio.getByRole("button", { name: "Shuffle" }).waitFor();
await page.clock.pauseAt(1000);

let count = 0;
let hand = [WIDTH * 0.62, HEIGHT * 0.62];
const place = (scale = 1) => page.evaluate(([x, y, s]) => (document.querySelector("#hand").style.transform = `translate(${x - 3}px,${y - 3}px) scale(${s})`), [...hand, scale]);
const wait = async (ms) => {
  for (let t = 0; t < ms; t += FRAME) {
    await page.clock.runFor(FRAME);
    await page.screenshot({ path: `${shots}/${String(count++).padStart(4, "0")}.png` });
  }
};
const move = async (x, y, ms = 450) => {
  const [x0, y0] = hand;
  for (let t = FRAME; t <= ms; t += FRAME) {
    const k = t / ms;
    const ease = k * k * (3 - 2 * k);
    hand = [x0 + (x - x0) * ease, y0 + (y - y0) * ease];
    await page.mouse.move(...hand);
    await place();
    await wait(FRAME);
  }
};
const middle = async (what) => {
  const box = await what.boundingBox();
  return [box.x + box.width / 2, box.y + box.height / 2];
};
const click = async (what, after = 500) => {
  await move(...(await middle(what)));
  await place(0.85);
  await page.mouse.down();
  await wait(FRAME * 2);
  await page.mouse.up();
  await place();
  await wait(after);
};
const tab = (name) => click(studio.getByRole("tab", { name }), 300);
const option = (name) => studio.locator("label", { has: page.getByRole("radio", { name, exact: true }) });
const toggle = (name) => studio.locator("label", { has: page.getByRole("checkbox", { name, exact: true }) });

await place();
await wait(700);
// A name is a robot, letter by letter.
const name = studio.getByLabel("Name");
await click(name, 0);
await name.selectText();
await wait(150);
for (const letter of "juniper") {
  await page.keyboard.type(letter);
  await wait(150);
}
await wait(700);
// Its eyes, moved on the robot itself.
const stage = await studio.locator(".stage").boundingBox();
const eye = [stage.x + stage.width * 0.6, stage.y + stage.height * 0.42];
await move(...eye);
await page.mouse.down();
await move(eye[0] + 9, eye[1] + 3, 500);
await page.mouse.up();
await wait(350);
await tab("Shape");
await click(option("triangle"), 400);
await click(option("star"), 400);
await click(toggle("feet"), 400);
await tab("Extras");
await click(option("sprout"));
await tab("Colour");
await click(option("Colour 5"));
await tab("Style");
await click(option("pixel"));
await click(option("neon"));
await click(option("gloss"), 300);
await click(option("working"), 1900);
await browser.close();

execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(1000 / FRAME), "-i", `${shots}/%04d.png`, "-vf", "scale=1200:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle", "-loop", "0", at("demo.gif")], { stdio: "inherit" });
console.log(`docs/demo.gif: ${count} frames, ${(count * FRAME) / 1000} s, ${(readFileSync(at("demo.gif")).length / 1e6).toFixed(1)} MB`);
