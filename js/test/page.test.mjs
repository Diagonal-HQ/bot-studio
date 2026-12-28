// The example page in Chrome, used as a person would.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 940, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
await page.goto(process.env.PAGE);
const studio = page.locator("bot-studio");
await studio.getByRole("button", { name: "Shuffle" }).waitFor();
const recipe = () => studio.evaluate((e) => e.recipe);
const design = () => page.evaluate(async () => (await import("/dist/tables.js")).design(document.querySelector("bot-studio").recipe));
const ok = (what) => console.log("ok", what);
const tab = (name) => studio.getByRole("tab", { name }).click();
const button = (name) => studio.getByRole("button", { name, exact: true });
await studio.evaluate((e) => {
  window.heard = [];
  for (const t of ["input", "change"]) document.addEventListener(t, (x) => window.heard.push([t, x.target.localName, x.detail?.seed]));
});
const heard = () => page.evaluate(() => window.heard.splice(0));
mkdirSync("build/shots", { recursive: true });
const shot = (name) => page.screenshot({ path: `build/shots/${name}.png` });

const first = await design();
const box = await studio.locator(".stage").boundingBox();
await page.mouse.move(box.x + box.width * 0.62, box.y + box.height * 0.42);
await page.mouse.down();
await page.mouse.move(box.x + box.width * 0.67, box.y + box.height * 0.44, { steps: 5 });
await page.mouse.up();
const dragged = await recipe();
assert.ok(dragged.o.eyeGap > first.eyeGap);
const events = await heard();
assert.deepEqual([...new Set(events.map(String))], ["input,bot-studio,scout", "change,bot-studio,scout"]);
assert.equal(events.filter((e) => e[0] === "change").length, 1);
await button("Undo").click();
assert.equal((await recipe()).o, undefined);
await button("Redo").click();
assert.deepEqual(await recipe(), dragged);
await page.keyboard.press("Meta+z");
assert.equal((await recipe()).o, undefined);
ok("dragging the eyes is one change, undone and redone");

await tab("Shape");
const slider = studio.getByRole("slider", { name: "Head width" });
await slider.focus();
await page.keyboard.press("ArrowRight");
assert.ok((await recipe()).o.headW > first.headW);
assert.equal(await slider.evaluate((e) => e.getRootNode().activeElement === e), true);
ok("sliders work from the keyboard and keep it");

await tab("Extras");
await studio.getByRole("radio", { name: "cap", exact: true }).focus();
await page.keyboard.press("Space");
assert.equal((await design()).top, "cap");
await page.keyboard.press("ArrowLeft");
assert.equal((await design()).top, "halo");
await shot("extras");
ok("parts are chosen with the arrow keys");

await tab("Looks");
await studio.getByText("Colour", { exact: true }).last().click();
const kept = await design();
for (let i = 0; i < 12; i++) await studio.getByRole("button", { name: `Variation ${(i % 9) + 1}` }).click();
await button("Shuffle").click();
assert.equal((await design()).hue, kept.hue);
ok("the lock holds through variations and Shuffle");

const mine = await recipe();
const name = studio.getByLabel("Name");
await name.fill("atlas");
assert.deepEqual(await recipe(), { v: 1, seed: "atlas" });
await name.press("Tab");
await button("Undo").click();
assert.deepEqual(await recipe(), mine);
assert.equal(await name.inputValue(), "scout");
ok("a new name is a new bot, and Undo brings the old one back");

await heard();
await studio.evaluate((e) => (e.bot = e.recipe));
assert.equal(await button("Undo").getAttribute("aria-disabled"), "false");
await studio.evaluate((e) => (e.bot = "juniper"));
assert.deepEqual(await recipe(), { v: 1, seed: "juniper" });
assert.deepEqual(await heard(), []);
await studio.evaluate((e) => {
  const next = e.nextSibling;
  e.remove();
  next.before(e);
});
await studio.evaluate((e) => e.undo());
ok("a page can hand the recipe back, change it, and move the editor");

for (const t of ["Shape", "Face", "Extras", "Colour", "Style", "Looks"]) {
  await tab(t);
  await shot(t.toLowerCase());
}
// A page's own variables may have any names, so the editor's private ones must not be the usual ones.
const corner = await studio.evaluate((e) => {
  const page = document.createElement("style");
  page.textContent = ":root { --radius: 20px } bot-studio { --bot-radius: var(--radius) }";
  document.head.append(page);
  const seen = getComputedStyle(e.shadowRoot.querySelector(".stagebox")).borderRadius;
  page.remove();
  return seen;
});
assert.equal(corner, "20px");
for (const s of ["working", "approval", "question", "done", "failed", "offline", "idle"]) await studio.locator(".chip", { hasText: s }).click();
await page.locator("#add").click();
assert.equal(await page.locator("bot-avatar").count(), 8);
// Every avatar has a robot on it, once each one's canvas has been filled.
await page.waitForFunction(
  () =>
    [...document.querySelectorAll("bot-avatar")].every((a) => {
      const c = a.shadowRoot.querySelector("canvas");
      return c.getContext("2d").getImageData(0, 0, c.height, c.height).data.some((v) => v);
    }),
  null,
  { timeout: 5000 },
);
const moved = await page.evaluate(async () => {
  const face = document.querySelector("bot-avatar").shadowRoot.querySelector("canvas"), seen = new Set();
  for (let i = 0; i < 30; i++) {
    seen.add(face.style.objectPosition);
    await new Promise((r) => setTimeout(r, 40));
  }
  return seen.size;
});
assert.equal(moved, 4);
ok("every tab and state; avatars play their frames");

await page.emulateMedia({ reducedMotion: "reduce" });
await page.waitForTimeout(300);
const still = () => page.evaluate(() => document.querySelector("bot-avatar").shadowRoot.querySelector("canvas").style.objectPosition);
const held = await still();
await page.waitForTimeout(600);
assert.equal(await still(), held);
await page.emulateMedia({ reducedMotion: null });
await page.setViewportSize({ width: 360, height: 900 });
for (const t of ["Shape", "Face", "Extras", "Colour", "Style", "Looks"]) {
  await tab(t);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 360), `${t} fits 360 px`);
}
await shot("narrow");
await page.setViewportSize({ width: 940, height: 900 });
await page.locator("#theme").click();
await tab("Style");
await shot("light");
ok("still with reduced motion; fits 360 px; light");

// A page that only shows bots: the other styles are a file of their own, and avatars take them up when they arrive.
const alone = `<!doctype html><link rel="icon" href="data:,"><bot-avatar bot='{"seed":"scout","o":{"skin":"neon"}}' state="done" size="60"></bot-avatar><script type="module">import "/dist/index.js";</script>`;
await page.route("**/alone", (r) => r.fulfill({ contentType: "text/html", body: alone }));
await page.goto(new URL("/alone", process.env.PAGE).href);
const picture = () => page.evaluate(() => document.querySelector("bot-avatar").shadowRoot?.querySelector("canvas")?.toDataURL().length ?? 0);
await page.waitForFunction(() => document.querySelector("bot-avatar").shadowRoot?.querySelector("canvas")?.toDataURL().length > 3000, null, { timeout: 5000 });
const plain = await picture();
await page.evaluate((url) => import(url), new URL("/dist/styles.js", process.env.PAGE).href);
await page.waitForTimeout(200);
assert.notEqual(await picture(), plain);
assert.equal(await page.locator("bot-avatar").getByRole("img", { name: "scout, done" }).count(), 1);
const again = await page.evaluate(() => {
  const avatar = document.querySelector("bot-avatar"), seen = [];
  const look = () => ((c) => seen.push([c.ariaLabel, c.style.height, c.width]))(avatar.shadowRoot.querySelector("canvas"));
  avatar.setAttribute("state", "failed");
  look();
  avatar.setAttribute("size", "30");
  look();
  avatar.bot = { v: 1, seed: "atlas" };
  look();
  return seen;
});
assert.deepEqual(again, [["scout, failed", "60px", 56], ["scout, failed", "30px", 28], ["atlas, failed", "30px", 28]]);
ok("avatars alone, then with the other styles, and changed in place");

assert.deepEqual(errors, []);
await browser.close();
