# Bot studio

Little robots drawn from a name, in under 5 KB, and an editor to customise them. The same name is always the same bot; what you change is saved as a line of JSON.

![The editor](docs/studio.png)

No images and no dependencies: every bot is drawn in code. Apps need no build step either, as `dist/` is committed.

| | Zipped | |
| --- | --- | --- |
| `bot-studio` | 4.4 KB | `<bot-avatar>`, and drawing on your own canvas |
| `bot-studio/studio` | 6.5 KB more | `<bot-studio>`, the editor. Brings `styles` with it |
| `bot-studio/styles` | 2.3 KB more | Pencil, pixel, neon and riso, beside gloss and flat |
| `bot-studio/svg` | 1.8 KB more | A bot as an SVG, for a server or an email |
| `bot-studio/distinct` | 1.1 KB more | A new bot that looks like none of the team |
| `bot-studio/tables` | 1.0 KB more | Every option, range and colour, for an editor of your own |

[Install](#install) · [Names and recipes](#names-and-recipes) · [Everything you can change](#everything-you-can-change) · [`<bot-avatar>`](#bot-avatar) · [`<bot-studio>`](#bot-studio-1) · [Frameworks](#frameworks) · [Without the elements](#without-the-elements) · [Good to know](#good-to-know) · [Work on it](#work-on-it)

## Install

```sh
npm install github:owenconti/bot-studio#v0.2.0
```

```html
<bot-avatar bot="scout" state="working" size="32"></bot-avatar>

<script type="module">
  import "bot-studio";
</script>
```

Without npm or a bundler, load it from a CDN:

```html
<script type="module" src="https://cdn.jsdelivr.net/gh/owenconti/bot-studio@v0.2.0/dist/index.js"></script>
```

## Names and recipes

Anywhere a bot is asked for, give one of these:

| | |
| --- | --- |
| A name | `scout` |
| A recipe: the name, and only what was changed | `{ v: 1, seed: "scout", o: { top: "cap" } }` |
| That recipe as JSON | `'{"v":1,"seed":"scout","o":{"top":"cap"}}'` |

A recipe is all you need to save. `seed` is the name, `mix` is there once someone has pressed Shuffle, `o` holds the changes, and `v` is the version of the rules ([docs/VERSIONS.md](docs/VERSIONS.md)).

**Use an ID that never changes as the name.** The name decides the whole robot, so renaming a bot gives it a new face. If yours can be renamed, seed them with an ID and show the name beside it:

```html
<bot-avatar bot="bot_a1b2c3" aria-hidden="true"></bot-avatar> Scout
```

Names are taken exactly: `scout`, `Scout` and `scout ` are three different robots. Any text works, emoji included.

**Two names can look alike.** There are ten base characters and 13 colours, so it happens as a team grows. See [`distinct`](#a-bot-unlike-the-others).

## Everything you can change

All of it goes in the recipe's `o`. Set as much or as little as you like: the name fills in the rest, and once everything is set it no longer affects the look.

In HTML, put the JSON in single quotes:

```html
<!-- One part -->
<bot-avatar bot='{"v":1,"seed":"scout","o":{"top":"halo"}}'></bot-avatar>

<!-- Several parts, and a style -->
<bot-avatar bot='{"v":1,"seed":"scout","o":{"top":"cap","side":"phones","eyes":"wide","visor":"mask","chest":"heart","skin":"flat"}}'></bot-avatar>

<!-- Sizes -->
<bot-avatar bot='{"v":1,"seed":"scout","o":{"headW":45,"eyeH":11,"arms":9}}'></bot-avatar>

<!-- A colour, and the colour of the eyes -->
<bot-avatar bot='{"v":1,"seed":"scout","o":{"hue":285,"chroma":0.17,"light":0.58,"glow":95}}'></bot-avatar>
```

In JavaScript, give the object itself:

```js
avatar.bot = { v: 1, seed: "scout", o: { top: "cap", skin: "flat" } };
```

**Parts**

| Key | | Options |
| --- | --- | --- |
| `top` | On the head | `none` `antenna` `twin` `fin` `bolt` `sprout` `halo` `cap` |
| `side` | Beside the head | `none` `pods` `phones` `ears` `horns` `bolts` |
| `eyes` | Eyes | `pill` `round` `square` `wide` `dot` `slant` |
| `visor` | The dark glass around the eyes | `band` `mask` `screen` `goggles` `bare` |
| `chest` | On the body | `light` `heart` `bars` `star` `none` |
| `skin` | The style it is drawn in | `gloss` `flat` `pencil` `pixel` `neon` `riso` |

`pencil`, `pixel`, `neon` and `riso` need `import "bot-studio/styles"` too; without it they are drawn glossy.

**Numbers**

| Key | | Least | Most |
| --- | --- | --- | --- |
| `headW` | Head width | 30 | 45 |
| `headH` | Head height | 24 | 38 |
| `round` | How boxy the head is: 2 is an oval, 7 nearly a box | 2 | 7 |
| `taper` | Below 0 is wider at the top, above 0 wider at the bottom | -0.22 | 0.22 |
| `visorW` | Visor width, as a share of the head | 0.55 | 0.92 |
| `visorH` | Visor height, as a share of the head | 0.34 | 0.8 |
| `visorY` | Visor position, higher to lower | -0.15 | 0.3 |
| `eyeW` | Eye width | 2.6 | 9 |
| `eyeH` | Eye height | 2.6 | 11 |
| `eyeGap` | Space between the eyes | 7 | 19 |
| `eyeY` | Eye position, higher to lower | -0.35 | 0.35 |
| `eyeTilt` | Eye tilt | -0.45 | 0.45 |
| `bodyW` | Body width | 15 | 30 |
| `bodyH` | Body height | 12 | 22 |
| `arms` | Arm size | 4 | 9 |
| `topSize` | Size of the top part | 0.6 | 1.5 |
| `sideSize` | Size of the side parts | 0.6 | 1.5 |
| `hue` | Body hue | 0 | 360 |
| `chroma` | Strength of the body colour: 0 is grey | 0 | 0.24 |
| `light` | Lightness of the body colour | 0.5 | 0.92 |
| `glow` | Hue of the eyes | 0 | 360 |

**Colours**

Any colour works. These are the 13 that names pick from, and the editor's swatches:

| | `hue` | `chroma` | `light` |
| --- | --- | --- | --- |
| Orange | 52 | 0.17 | 0.72 |
| Red | 25 | 0.2 | 0.63 |
| Pink | 350 | 0.18 | 0.72 |
| Magenta | 315 | 0.19 | 0.62 |
| Purple | 285 | 0.17 | 0.58 |
| Blue | 255 | 0.16 | 0.65 |
| Cyan | 215 | 0.13 | 0.75 |
| Teal | 178 | 0.13 | 0.78 |
| Green | 145 | 0.18 | 0.72 |
| Lime | 118 | 0.19 | 0.83 |
| Yellow | 92 | 0.17 | 0.86 |
| White | 80 | 0.012 | 0.9 |
| Grey | 270 | 0.03 | 0.55 |

- **Always include `seed`.** A recipe without one isn't read as a recipe, so its changes are lost and you get some other bot. With no name to give, make an ID once and save it: `{ v: 1, seed: crypto.randomUUID() }`.
- **Set `hue`, `chroma` and `light` together.** With `hue` alone the name still picks the other two, and a name that gives a white or grey body stays that way.
- **Numbers are numbers:** `40`, not `"40"`. Text there, or an option that doesn't exist, is ignored and the name decides.
- **Sizes past their range** are drawn at its end. Colours aren't held to theirs, so pass values you didn't make through [`tidy`](#your-own-editor).
- **An apostrophe in the name** ends a single-quoted attribute early. Write it as `&#39;`, or set the `bot` property.
- The ten base characters aren't an option. The name picks one, and the numbers above change its shape.

## `<bot-avatar>`

```html
<bot-avatar bot="scout"></bot-avatar>           <!-- idle, 32 pixels tall -->
<bot-avatar bot="scout" size="64"></bot-avatar>

<bot-avatar bot="scout" state="idle"></bot-avatar>
<bot-avatar bot="scout" state="working"></bot-avatar>
<bot-avatar bot="scout" state="approval"></bot-avatar>
<bot-avatar bot="scout" state="question"></bot-avatar>
<bot-avatar bot="scout" state="done"></bot-avatar>
<bot-avatar bot="scout" state="failed"></bot-avatar>
<bot-avatar bot="scout" state="offline"></bot-avatar>
```

| Attribute | |
| --- | --- |
| `bot` | A name or a recipe as JSON. The `bot` property also takes a recipe as an object: `avatar.bot = recipe`. |
| `state` | `idle` (the default, blinks), `working` (moves), `approval`, `question`, `done`, `failed` or `offline`. The last five hold still. |
| `size` | Height in pixels, a plain number, 32 by default. The width is the height divided by 1.08. Under 24 only the head is drawn, so the eyes stay readable. |

Change any of them and it draws itself again. It has a clear background and stands still for people who ask for less motion.

- A screen reader says the name and state, as "scout, working". Add `aria-hidden="true"` when they are written beside it, or when the name is an ID.
- Resize it with `size`. CSS `width` and `height` don't change the picture.
- `bot` can be set as a property but not read back.
- It takes no room until the script has loaded. To stop the page from jumping, hold its place: `bot-avatar:not(:defined) { display: inline-block; width: 30px; height: 32px; }`

## `<bot-studio>`

```html
<bot-studio bot="scout"></bot-studio>

<script type="module">
  import "bot-studio/studio";
  document.querySelector("bot-studio").addEventListener("change", (e) => {
    save(e.detail); // {"v":1,"seed":"scout","o":{"top":"cap"}}
  });
</script>
```

With a name field, and to match your app:

```html
<bot-studio bot="scout" named></bot-studio>
<bot-studio bot="scout" style="--bot-accent: tomato; --bot-radius: 4px; --bot-font: Georgia"></bot-studio>
```

To carry on with a saved bot, give it the recipe: `studio.bot = recipe`.

People can shuffle, pick from nine variations, choose parts, colours and one of six styles, move sliders, and drag the eyes or head on the robot itself. "Keep when shuffling" locks its shape, face, extras or colour. Undo goes back 100 steps, with ⌘Z or Ctrl+Z too (add Shift to redo). It fits from 360 pixels wide and follows a light or dark page.

| | |
| --- | --- |
| `bot` | The bot to edit, as for an avatar. As a property it can also be read. |
| `named` | An attribute that adds a name field. Leave it out when your app decides the name. |
| `change` event | The recipe, as `event.detail`, once something settles: save on this one. Undo and redo fire it too. |
| `input` event | The same while a slider, a drag or typing is still moving: for a live preview. |
| `recipe` | The current recipe. |
| `undo()`, `redo()` | The buttons, from code. |
| `--bot-accent`, `--bot-radius`, `--bot-font` | CSS variables to match your app. Other colours follow the page's text colour. |

- Your app saves the recipe; the editor stores nothing.
- Setting `bot` from code fires no event. Setting a different bot also clears the undo history, while handing back the recipe from `change` leaves it alone.
- Typing a new name starts a new bot and drops the changes made to the old one. Undo brings them back.
- The state buttons only change the preview. They aren't part of the recipe.
- Recipes from a newer version keep the options this one doesn't know.

**Pencil, pixel, neon and riso are a file of their own.** The editor offers them, so import `bot-studio/styles` on every page that shows bots, not just the editor's. Without it they are drawn glossy.

## Frameworks

They are ordinary HTML elements, so they work anywhere. In React 19:

```tsx
import "bot-studio";
import "bot-studio/studio";
import type {} from "bot-studio/react"; // JSX types, once anywhere

<bot-avatar bot={bot} state="working" size={32} />
<bot-studio bot={bot} onchange={(e) => setBot(e.detail)} />
```

- **React:** the event is `onchange`, all lower case. React 18 and older pass only text to custom elements: give `bot={JSON.stringify(recipe)}`, and listen with `addEventListener` through a ref.
- **Vue:** tell the compiler they aren't Vue components: `isCustomElement: (tag) => tag.startsWith("bot-")`.
- **Import it before setting the `bot` property.** One set while the script is still loading is ignored. The attribute works at any time, so use that if you load the script late.
- **Server rendering:** importing it on a server is safe, but the elements stay empty until the page's script runs. Use [`svg`](#svg) for a bot in the HTML itself.

## Without the elements

### On a canvas

```js
import { draw, POSES } from "bot-studio";

const ratio = devicePixelRatio;
canvas.width = Math.round((64 / 1.08) * ratio);
canvas.height = 64 * ratio;
draw(canvas.getContext("2d"), "scout", canvas.height, POSES.done[0], 64);
```

`draw(ctx, bot, height, pose, size)` draws one frame from the canvas's top left. `height` is in the canvas's own pixels, and `size` is the height it shows at, which decides how much detail to draw. It doesn't clear the canvas first; use `ctx.translate` to move the bot. `POSES` has each state's frames: four for `working`, two for `idle`, one for the rest.

### SVG

```js
import { svg } from "bot-studio/svg";
import "bot-studio/styles"; // only if your bots use them

svg("scout", { state: "done", size: 64 }); // "<svg …>"
```

Works in Node and in browsers. It is a still picture: the first frame of the state, `idle` and 64 pixels tall unless you say. Names are escaped, so the result is safe to put in a page. Some email programs don't show SVGs; turn it into a PNG for those.

### A bot unlike the others

```js
import { distinct } from "bot-studio/distinct";

const recipe = distinct("bot_a1b2c3", team, { hue: 52, chroma: 0.17, light: 0.72 }); // save this
```

`team` is a list of the bots to differ from. It returns the name's own robot when that is different enough, and otherwise the most different of eight rolls, so a big team can still end up with two alike. The last argument is for what every bot should share: here, orange bodies.

Save what it returns. It depends on the team it was given, so asking again later may give another robot. The bots already in the team never change. A team of 60 takes about 50 ms.

`difference(a, b)` says how different two bots look when small; under `ALIKE` (0.073) they are hard to tell apart. Neither looks at the style a bot is drawn in.

### Your own editor

```js
import { NUMBERS, PARTS, COLOURS, design, tidy } from "bot-studio/tables";

design("scout").top;                                      // "twin"
tidy({ seed: "scout", o: { headW: 99 } });                // {"v":1,"seed":"scout","o":{"headW":45}}
```

| | |
| --- | --- |
| `PARTS` | Each part's key, label, group and options: `top`, `side`, `eyes`, `visor`, `chest` and `skin` (the style). |
| `NUMBERS` | Each number's key, label, least, most, heading and group: sizes, positions, and the colours below. |
| `COLOURS` | The 13 body colours, as hue, strength and lightness: the keys `hue`, `chroma` and `light`. `glow` is the hue of the eyes. |
| `GROUPS` | The names of the groups, which the others give by position. |
| `design(bot)` | Every value a bot ends up with, by key. |
| `tidy(bot)` | A recipe fit to save: numbers in range, empty things left out, unknown options kept. |

## Good to know

- **Browsers:** Chrome and Edge 111, Safari 16.2 and Firefox 121 (December 2023) or later, going by the features it uses. Its tests run in Chrome. On a server, Node 20 or later.
- **Content-Security-Policy:** avatars need nothing special. The editor puts its styles in a `<style>` element, so `style-src` must allow `'unsafe-inline'`, or it shows up without any styling.
- **Any text is a bot.** A misspelt or broken recipe isn't an error: it is taken as a name, and gives a robot you didn't expect. An unknown state stands idle.
- **Updating:** npm keeps the version you installed. Change the tag to get another.
- **Installing from GitHub** makes npm fetch this project's build tools for a moment. They don't end up in your app.
- **What a name gives never changes** within a recipe version. How a bot is painted may improve between releases.

### Coming from 0.1

Saved recipes and names give the same bots. In code:

| 0.1 | Now |
| --- | --- |
| `import "bot-studio"` for the editor | `import "bot-studio/studio"` |
| `await loadBots()`, then `bots.draw`, `bots.svg`, `bots.distinct` | Import `draw`, `svg` or `distinct` directly; nothing to wait for |
| `bots.draw(ctx, bot, 256, { state })` | `draw(ctx, bot, 256, POSES[state][0])` |
| `bots.catalog`, `bots.design`, `bots.tidy` | `bot-studio/tables` |
| `<bot-avatar label="">` | `<bot-avatar aria-hidden="true">` |
| `bots.studio()`, the Blood library, the command line, `bots.wasm` | Gone |
| `'wasm-unsafe-eval'` in your security policy | Not needed |

## Work on it

Needs Node 22 or later, and Chrome for the tests.

```sh
npm install
npm test        # builds, then the Node and Chrome tests
npm run build   # makes dist/; commit it
npm run demo    # http://127.0.0.1:4177
```

| | |
| --- | --- |
| `js/src/core.ts` | From a name to outlines to paint, and `<bot-avatar>`. |
| `js/src/tables.ts` | What can be changed, with labels, for editors. |
| `js/src/studio.ts` | The editor. |
| `js/src/styles.ts` | Pencil, pixel, neon and riso. |

**A new part** is a row in `SHAPES` and its second and third letters in `OPTIONS`, both in `core.ts`, and its name in `tables.ts`. The editor builds its controls from `tables.ts`, and a test checks that the two files agree. Add options at the end of their list.

**A new style** is a function in `styles.ts` and a name at the end of `skin` in `tables.ts`, with its two letters in `OPTIONS`.

**Changing what a name gives** needs a new recipe version, or everyone's bots change: see [docs/VERSIONS.md](docs/VERSIONS.md). A test guards it.

**Animating avatars:** each is a strip of frames moved by one timer for the page. Keep it that way: drawing canvases or SVGs every frame cost 6 to 24 times as much in Safari's engine.

**Keeping it small:** a test fails when showing bots passes 5,000 bytes zipped. Small parts are rows in one table, not code, and anything only an editor needs stays out of `core.ts`. This began in [Blood](https://blood-lang.org), compiled to WebAssembly; plain JavaScript draws the same bots in 600 bytes less, starts sooner, and works on sites that don't allow WebAssembly.

MIT
