// Draws the README's pictures with the bots themselves: `npm run build && npm run pictures`. The backgrounds are clear and
// the words are mid grey, so they read on GitHub's light and dark pages.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { HEADS, PARTS } from "../dist/tables.js";

const dist = (name) => readFileSync(new URL(`../dist/${name}.js`, import.meta.url), "utf8");
const bot = (recipe, state, size, label = "") =>
  `<figure><bot-avatar bot='${JSON.stringify(recipe)}' state="${state}" size="${size}"></bot-avatar><figcaption>${label}</figcaption></figure>`;
const recipe = (seed, o) => ({ v: 1, seed, o });
const colour = (hue, chroma, light) => ({ hue, chroma, light });

const pictures = {
  hero: [
    [recipe("juniper", { ...colour(145, 0.18, 0.72), top: "sprout", side: "none", eyes: "round", visor: "band", head: "cloud" }), "idle", 96],
    [recipe("marlow", { ...colour(25, 0.2, 0.63), top: "cap", side: "phones", eyes: "pill", visor: "band", head: "triangle" }), "question", 112],
    [recipe("atlas", { ...colour(92, 0.17, 0.86), top: "antenna", side: "pods", eyes: "wide", visor: "mask", head: "diamond" }), "approval", 128],
    [recipe("scout"), "done", 152],
    [recipe("mika", { ...colour(315, 0.19, 0.62), top: "none", side: "ears", eyes: "slant", visor: "band", head: "star" }), "idle", 128],
    [recipe("otto", { ...colour(52, 0.17, 0.72), top: "fin", side: "none", eyes: "dot", visor: "goggles", head: "hexagon" }), "idle", 112],
    [recipe("wren", { ...colour(255, 0.16, 0.65), top: "halo", side: "none", eyes: "pill", visor: "screen", body: false, arms: false, feet: false }), "idle", 96],
  ],
  states: ["idle", "working", "approval", "question", "done", "failed", "offline"].map((state) => [recipe("scout"), state, 88, state]),
  styles: PARTS.at(-1)[3].map((skin) => [recipe("scout", { skin }), "idle", 88, skin]),
  shapes: HEADS.map((head) => [recipe("scout", head === "default" ? {} : { head }), "idle", 80, head]),
};

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ deviceScaleFactor: 2, reducedMotion: "reduce" });
await page.setContent(`<style>
  body { margin: 0; }
  #row { display: inline-flex; align-items: flex-end; gap: 22px; padding: 4px; font: 13px system-ui, sans-serif; color: #7d8590; }
  figure { margin: 0; display: grid; justify-items: center; gap: 8px; }
  figcaption:empty { display: none; }
</style><div id="row"></div>`);
// The two files share one copy of the element, so they are served as modules of one page.
await page.route("https://bots.test/*", (route) => route.fulfill({ contentType: "text/javascript", headers: { "access-control-allow-origin": "*" }, body: dist(new URL(route.request().url()).pathname.slice(1, -3)) }));
await page.addScriptTag({ type: "module", url: "https://bots.test/styles.js" });
for (const [name, bots] of Object.entries(pictures)) {
  await page.locator("#row").evaluate((row, html) => (row.innerHTML = html), bots.map((b) => bot(...b)).join(""));
  await page.waitForTimeout(200);
  await page.locator("#row").screenshot({ path: fileURLToPath(new URL(`${name}.png`, import.meta.url)), omitBackground: true, animations: "disabled" });
}
await browser.close();
