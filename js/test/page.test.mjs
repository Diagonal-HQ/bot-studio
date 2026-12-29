// The example page in Chrome, used as a person would.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { chromium } from "playwright-core";

const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({ viewport: { width: 940, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });
const page = await context.newPage();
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
await studio.getByRole("radio", { name: "triangle", exact: true }).click({ force: true });
assert.equal((await recipe()).o.head, "triangle");
await shot("head-triangle");
await studio.getByRole("radio", { name: "star", exact: true }).click({ force: true });
assert.equal((await recipe()).o.head, "star");
await shot("head-star");
await studio.getByRole("radio", { name: "cloud", exact: true }).click({ force: true });
assert.equal((await recipe()).o.head, "cloud");
await shot("head-cloud");
await studio.getByRole("radio", { name: "default", exact: true }).click({ force: true });
assert.equal((await recipe()).o, undefined);
const slider = studio.getByRole("slider", { name: "Head width" });
await slider.focus();
await page.keyboard.press("ArrowRight");
assert.ok((await recipe()).o.headW > first.headW);
assert.equal(await slider.evaluate((e) => e.getRootNode().activeElement === e), true);
const num = studio.getByRole("spinbutton", { name: "Head width value" });
await num.fill("100");
await num.press("Enter");
assert.equal((await recipe()).o.headW, 45);
assert.equal(await num.inputValue(), "100");
await num.fill("999");
await num.blur();
assert.equal((await recipe()).o.headW, 45);
assert.equal(await num.inputValue(), "100");
await num.fill("");
await num.blur();
assert.equal((await recipe()).o.headW, 45);
assert.equal(await num.inputValue(), "100");
await tab("Colour");
const hueNum = studio.getByRole("spinbutton", { name: "Hue value" });
await hueNum.fill("180");
await hueNum.press("Enter");
assert.equal((await recipe()).o.hue, 180);
await button("Undo").click();
assert.equal((await recipe()).o.hue, undefined);
await tab("Shape");
for (const part of ["body", "arms", "feet"]) {
  const box = studio.getByRole("checkbox", { name: part, exact: true });
  await box.click({ force: true });
  assert.equal((await recipe()).o[part], false, `${part} off`);
}
assert.equal(await studio.getByRole("slider", { name: "Body width" }).isDisabled(), true);
assert.equal(await studio.getByRole("spinbutton", { name: "Body width value" }).isDisabled(), true);
assert.equal(await studio.getByRole("slider", { name: "Arm size" }).isDisabled(), true);
await shot("head-only");
await studio.getByRole("checkbox", { name: "feet", exact: true }).click({ force: true });
await studio.getByRole("checkbox", { name: "arms", exact: true }).click({ force: true });
assert.equal((await recipe()).o.body, false);
assert.equal((await recipe()).o.arms, undefined);
assert.equal((await recipe()).o.feet, undefined);
assert.equal(await studio.getByRole("slider", { name: "Arm size" }).isDisabled(), false);
await shot("head-arms-feet");
await studio.getByRole("checkbox", { name: "body", exact: true }).click({ force: true });
assert.equal((await recipe()).o.body, undefined);
assert.equal(await studio.getByRole("slider", { name: "Body width" }).isDisabled(), false);
ok("sliders, number inputs, and body/arms/feet toggles work");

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

// Every file is opened again and set against what the canvas draws.
const files = await page.evaluate(async () => {
  const { picture } = await import("/dist/export.js");
  const { draw, POSES } = await import("/dist/index.js");
  const sheet = () => new OffscreenCanvas(237, 256).getContext("2d", { willReadFrequently: true });
  const dots = (ctx) => ctx.getImageData(0, 0, 237, 256).data;
  /** The furthest apart two pictures are on average, from 0 to 255, over the dots that are solid in both, and how many are solid in one only. */
  const apart = (a, b) => {
    let [sum, n, odd] = [0, 0, 0];
    for (let i = 0; i < a.length; i += 4) {
      if (a[i + 3] > 250 && b[i + 3] > 250) n++, (sum += Math.max(...[0, 1, 2].map((k) => Math.abs(a[i + k] - b[i + k]))));
      else if (a[i + 3] > 250 ? b[i + 3] < 5 : a[i + 3] < 5 && b[i + 3] > 250) odd++;
    }
    return [sum / n, odd];
  };
  const out = [];
  for (const skin of ["gloss", "flat", "pencil", "pixel", "neon", "riso"])
    for (const state of ["working", "idle", "done"]) {
      const bot = { v: 1, seed: "scout", o: { skin } };
      const file = await picture(bot, "gif", { state, size: 256 });
      const decoder = new ImageDecoder({ data: file.stream(), type: file.type });
      await decoder.completed;
      const track = decoder.tracks.selectedTrack;
      const times = [];
      let [most, odd] = [0, 0];
      for (let i = 0; i < track.frameCount; i++) {
        const { image } = await decoder.decode({ frameIndex: i });
        const [seen, real] = [sheet(), sheet()];
        seen.drawImage(image, 0, 0);
        draw(real, bot, 256, POSES[state][i]);
        const [far, some] = apart(dots(seen), dots(real));
        [most, odd] = [Math.max(most, far), Math.max(odd, some)];
        times.push(image.duration / 1000);
      }
      out.push(["gif", skin, state, times, most, odd, `${track.repetitionCount}`]);
    }
  for (const format of ["svg", "png", "jpeg"])
    for (const background of [undefined, "tomato", "nonsense"]) {
      const file = await picture("scout", format, { size: 256, background });
      const image = new Image();
      image.src = URL.createObjectURL(file);
      await image.decode();
      const [seen, real] = [sheet(), sheet()];
      seen.drawImage(image, 0, 0, 237, 256);
      draw(real, "scout", 256);
      out.push([format, background ?? "none", file.type, [...dots(seen).slice(0, 4)], ...apart(dots(seen), dots(real).map((v, i, all) => (all[i | 3] > 250 ? v : 0)))]);
    }
  return out;
});
for (const [format, a, b, c, far, odd, loops] of files) {
  const what = `${format} ${a} ${b}: ${far}, ${odd}`;
  // Backgrounds fill what was clear, so only the bot itself is compared there.
  // A JPEG blurs colour across edges.
  assert.ok(far < (format === "jpeg" ? 9 : 6), what);
  if (format === "gif") {
    assert.equal(odd, 0, what);
    assert.deepEqual(c, { working: [170, 170, 170, 170], idle: [3230, 170], done: [3230] }[b], what);
    if (b !== "done") assert.equal(loops, "Infinity");
  } else {
    assert.equal(b, { svg: "image/svg+xml", png: "image/png", jpeg: "image/jpeg" }[format]);
    const corner = a === "tomato" ? [255, 99, 71, 255] : format === "jpeg" ? [255, 255, 255, 255] : [0, 0, 0, 0];
    assert.ok(corner.every((v, i) => Math.abs(v - c[i]) < 4), `${what} ${c}`);
  }
}
ok("SVG, PNG, JPEG and GIF, opened again and compared");

await studio.evaluate((e) => (e.bot = { v: 1, seed: "../Zoë 🤖 & co.", o: { skin: "neon" } }));
await studio.getByRole("radio", { name: "working" }).focus();
await page.keyboard.press("Space");
const saved = [];
for (const [format, start] of [["SVG", "<svg "], ["PNG", "\x89PNG"], ["JPEG", "\xff\xd8\xff"], ["GIF", "GIF89a"]]) {
  const [file] = await Promise.all([page.waitForEvent("download"), button(`Download ${format}`).click()]);
  assert.ok(readFileSync(await file.path()).toString("latin1").startsWith(start), format);
  saved.push(file.suggestedFilename());
}
assert.deepEqual(saved, ["svg", "png", "jpg", "gif"].map((end) => `Zoë-co-working.${end}`));
await button("Copy code").click();
await studio.getByRole("status").filter({ hasText: /Copied code/ }).waitFor();
const copied = await page.evaluate(() => navigator.clipboard.readText());
assert.match(copied, /^<canvas [^>]*aria-label=".*working"><\/canvas><script>.*<\/script>$/s);
await studio.evaluate((e) => e.removeAttribute("download"));
assert.equal(await button("Download PNG").count(), 0);
assert.equal(await button("Copy code").count(), 0);
ok("the editor's downloads and code copy, by name, and gone without the attribute");

// Compact exported file sizes at default 512px, plus offline self-contained code embed rendering & animation.
const compact = await page.evaluate(async () => {
  const { picture, embed } = await import("/dist/export.js");
  const sizes = {};
  for (const fmt of ["svg", "png", "jpeg", "gif"]) sizes[fmt] = (await picture("scout", fmt)).size;
  return { sizes, idle: embed("scout"), working: embed("scout", { state: "working", size: 64 }), bg: embed("scout", { state: "done", size: 64, background: "tomato" }) };
});
assert.ok(compact.sizes.svg < 10000, `svg ${compact.sizes.svg}`);
assert.ok(compact.sizes.png < 30000, `png ${compact.sizes.png}`);
assert.ok(compact.sizes.jpeg < 32000, `jpeg ${compact.sizes.jpeg}`);
assert.ok(compact.sizes.gif < 25000, `gif ${compact.sizes.gif}`);
await page.route("**/offline-embed", (r) =>
  r.fulfill({ contentType: "text/html", body: `<!doctype html><link rel="icon" href="data:,">${compact.working}${compact.bg.replace('height="64"', 'height="128"')}` }),
);
await page.goto(new URL("/offline-embed", process.env.PAGE).href);
const embedded = await page.evaluate(async () => {
  const [a, b] = [...document.querySelectorAll("canvas")];
  const seen = new Set();
  for (let i = 0; i < 12; i++) {
    seen.add(a.toDataURL());
    await new Promise((r) => setTimeout(r, 90));
  }
  const corner = [...b.getContext("2d").getImageData(0, 0, 1, 1).data];
  return { frames: seen.size, aHeight: a.style.height, bHeight: b.style.height, corner };
});
assert.ok(embedded.frames >= 2, `working embed animated (${embedded.frames} frames)`);
assert.equal(embedded.aHeight, "64px");
assert.equal(embedded.bHeight, "128px");
assert.ok([255, 99, 71, 255].every((v, i) => Math.abs(v - embedded.corner[i]) < 4), `embed bg ${embedded.corner}`);
ok("compact export sizes and self-contained offline code embeds");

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
