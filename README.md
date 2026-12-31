<h1 align="center">Bot Studio</h1>

<p align="center">
  <img src="docs/hero.png" alt="Seven robots in different shapes, colours and moods" width="760">
</p>

<p align="center">
  <strong>Robot avatars generated from a name, and an editor to customise them.</strong><br>
  Two web components, plain JavaScript, under 5 KB.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@diagonal-hq/bot-studio"><img alt="npm" src="https://img.shields.io/npm/v/@diagonal-hq/bot-studio?color=0891b2"></a>
  <img alt="4.9 KB zipped" src="https://img.shields.io/badge/size-4.9_KB_zipped-0891b2">
  <img alt="No dependencies" src="https://img.shields.io/badge/dependencies-0-0891b2">
  <img alt="TypeScript types included" src="https://img.shields.io/badge/types-included-0891b2">
  <a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/github/license/Diagonal-HQ/bot-studio?color=0891b2"></a>
</p>

<p align="center">
  <a href="https://engineering.godiagonal.com/lab/bot-studio">Live demo</a> ·
  <a href="#installation">Installation</a> ·
  <a href="#usage">Usage</a> ·
  <a href="#customisation">Customisation</a> ·
  <a href="#api-reference">API reference</a> ·
  <a href="#frameworks">Frameworks</a> ·
  <a href="blood/">Native Blood</a> ·
  <a href="CONTRIBUTING.md">Contributing</a>
</p>

---

Bot Studio turns any text, such as a name or an ID, into a robot. The same text always gives the same robot, so there are no images to make, upload or store. People can then make it their own in a ready-made editor, and what they change is saved as one line of JSON.

```html
<bot-avatar bot="scout" state="working"></bot-avatar>
```

<p align="center">
  <a href="https://engineering.godiagonal.com/lab/bot-studio"><img src="docs/demo.gif" alt="A demo of the editor: typing a name makes a robot, then its eyes are dragged apart and it gets a sprout, a new colour and other drawing styles, while the JSON to save updates below" width="720"></a><br>
  <a href="https://engineering.godiagonal.com/lab/bot-studio">Try the live demo</a>
</p>

## Features

- **Small.** 4.9 KB zipped to show bots. A test fails if it ever passes 5 KB.
- **Drawn in code.** No images, no fonts, no network requests and no dependencies.
- **Repeatable.** What a name gives is fixed for good within a recipe version.
- **Customisable.** 36 parts in six groups, any colour, and 21 numbers to adjust.
- **Expressive.** Seven states, from working to offline, so a bot can show what it is doing.
- **An editor included.** Shuffle, variations, head shapes, body/arms/feet toggles, sliders with number inputs, dragging, undo and redo, from the keyboard too.
- **Downloads.** Save a bot as an SVG, PNG, JPEG or animated GIF, or copy it as a self-contained code snippet, all made in the browser.
- **Works anywhere.** Standard web components for any framework, plus canvas and SVG, in browsers and Node.
- **Native Blood.** [Draw and edit the same recipes in a desktop app](blood/). The Blood packages are separate from the npm bundle.
- **Accessible.** Avatars are named for screen readers and keep still for people who ask for less motion.

## Contents

- [Installation](#installation)
- [Usage](#usage): [names](#names) · [recipes](#recipes) · [states](#states) · [the editor](#the-editor) · [downloads](#downloads)
- [Customisation](#customisation): [parts](#parts) · [numbers](#numbers) · [colours](#colours)
- [API reference](#api-reference): [`<bot-avatar>`](#bot-avatar) · [`<bot-studio>`](#bot-studio-1) · [`draw`](#draw) · [`svg`](#svg) · [`export`](#export) · [`distinct`](#distinct) · [`tables`](#tables)
- [Frameworks](#frameworks): [React](#react) · [Vue](#vue) · [server rendering](#server-rendering)
- [Modules and sizes](#modules-and-sizes)
- [Compatibility](#compatibility)
- [Contributing](#contributing)
- [Licence](#licence)

## Installation

With npm:

```sh
npm install @diagonal-hq/bot-studio
```

```js
import "@diagonal-hq/bot-studio";
```

Or from a CDN, with nothing to install or build:

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@diagonal-hq/bot-studio@1.2.0/dist/index.js"></script>
```

## Usage

### Names

Give `<bot-avatar>` any text and it draws that text's robot:

```html
<bot-avatar bot="scout"></bot-avatar>
```

> [!IMPORTANT]
> The name decides the whole robot, so renaming a bot gives it a new face. If yours can be renamed, use an ID that never changes and show the name beside it:
>
> ```html
> <bot-avatar bot="bot_a1b2c3" aria-hidden="true"></bot-avatar> Scout
> ```

Names are taken exactly: `scout`, `Scout` and `scout ` are three different robots. Any text works, emoji included.

Two names can look alike. There are ten base characters and 13 colours, so it happens as a team grows. [`distinct`](#distinct) makes a new bot that stands out from the others.

### Recipes

A bot that has been customised is saved as a recipe: its name, and only what was changed.

```json
{ "v": 1, "seed": "scout", "o": { "top": "cap" } }
```

| Key | Description |
| --- | --- |
| `v` | The version of the rules, `1`. See [recipe versions](docs/VERSIONS.md). |
| `seed` | The bot's name. Required. |
| `o` | The changes. See [Customisation](#customisation). |
| `mix` | Added by the editor's Shuffle button. Keep it when you save. |

Anywhere a bot is asked for, you can give a name, a recipe, or that recipe as a JSON string.

> [!WARNING]
> Always include `seed`. A recipe without one isn't read as a recipe, so its changes are lost and you get some other bot. With no name to give, make an ID once and save it: `{ v: 1, seed: crypto.randomUUID() }`.

### States

<p align="center">
  <img src="docs/states.png" alt="One robot in each state: idle, working, approval, question, done, failed and offline" width="700">
</p>

```html
<bot-avatar bot="scout" state="idle"></bot-avatar>
<bot-avatar bot="scout" state="working"></bot-avatar>
<bot-avatar bot="scout" state="approval"></bot-avatar>
<bot-avatar bot="scout" state="question"></bot-avatar>
<bot-avatar bot="scout" state="done"></bot-avatar>
<bot-avatar bot="scout" state="failed"></bot-avatar>
<bot-avatar bot="scout" state="offline"></bot-avatar>
```

`idle` blinks and `working` moves. The others hold still. The state is your app's to set; it isn't part of the recipe.

### The editor

![The editor: a robot to drag and shuffle on the left, and its variations on the right](docs/studio.png)

```html
<bot-studio bot="scout"></bot-studio>

<script type="module">
  import "@diagonal-hq/bot-studio/studio";
  document.querySelector("bot-studio").addEventListener("change", (e) => {
    save(e.detail); // {"v":1,"seed":"scout","o":{"top":"cap"}}
  });
</script>
```

People can shuffle, pick from nine variations, choose parts, colours and one of six styles, move sliders, and drag the eyes or head on the robot itself. "Keep when shuffling" locks its shape, face, extras or colour. Undo goes back 100 steps, with ⌘Z or Ctrl+Z too (add Shift to redo). It fits from 360 pixels wide and follows a light or dark page.

Your app saves the recipe; the editor stores nothing. To carry on with a saved bot, hand it back: `studio.bot = recipe`.

> [!IMPORTANT]
> The editor offers all six styles, but pencil, pixel, neon and riso are a file of their own. Add `import "@diagonal-hq/bot-studio/styles"` on every page that shows bots, not just the editor's. Without it they are drawn glossy.

### Downloads

Add `download` to the editor for buttons that save the bot as an SVG, PNG, JPEG or GIF, or copy it as a self-contained HTML snippet:

```html
<bot-studio bot="scout" download></bot-studio>
```

The files save the state shown in the preview, 512 pixels tall; **Code** copies a `<canvas>` + `<script>` snippet that draws and animates the bot with no files or network requests. The code behind them loads on the first click.

Or do it from a button of your own:

```js
import { download, embed } from "@diagonal-hq/bot-studio/export";

button.onclick = () => download("scout", "gif", { state: "working" }); // scout-working.gif
const html = embed("scout", { state: "working" });                     // "<canvas …></canvas><script>…</script>"
```

GIFs and code snippets move when the state does: `working` goes round and `idle` blinks. The other states hold still. See [`export`](#export) for sizes and backgrounds.

## Customisation

Everything here goes in a recipe's `o`. Set as much or as little as you like: the name fills in the rest, and once everything is set it no longer affects the look.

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

<!-- Turning off the body, arms or feet -->
<bot-avatar bot='{"v":1,"seed":"scout","o":{"body":false,"arms":false,"feet":false}}'></bot-avatar>

<!-- A head shape preset -->
<bot-avatar bot='{"v":1,"seed":"scout","o":{"head":"triangle"}}'></bot-avatar>
```

In JavaScript, give the object itself:

```js
avatar.bot = { v: 1, seed: "scout", o: { top: "cap", skin: "flat" } };
```

An apostrophe in the name ends a single-quoted attribute early. Write it as `&#39;`, or set the `bot` property.

### Parts

| Key | Description | Options |
| --- | --- | --- |
| `top` | On the head | `none` `antenna` `twin` `fin` `bolt` `sprout` `halo` `cap` |
| `side` | Beside the head | `none` `pods` `phones` `ears` `horns` `bolts` |
| `eyes` | Eyes | `pill` `round` `square` `wide` `dot` `slant` |
| `visor` | The dark glass around the eyes | `band` `mask` `screen` `goggles` `bare` |
| `chest` | On the body | `light` `heart` `bars` `star` `none` |
| `skin` | The style it is drawn in | `gloss` `flat` `pencil` `pixel` `neon` `riso` |

<p align="center">
  <img src="docs/styles.png" alt="One robot in each style: gloss, flat, pencil, pixel, neon and riso" width="600">
</p>

`pencil`, `pixel`, `neon` and `riso` need `import "@diagonal-hq/bot-studio/styles"`. An option that doesn't exist is ignored, and the name decides.

Set `body`, `arms` or `feet` to `false` to hide them. When `body` is `false`, any arms or feet left on attach to the head.

Set `head` to `triangle`, `inverted`, `diamond`, `pentagon`, `hexagon`, `arch`, `star` or `cloud` for a preset head shape (refined by `headW`, `headH`, `round` and `taper`). Omit it or use `default` for the standard head.

<p align="center">
  <img src="docs/shapes.png" alt="One robot in each head shape: default, triangle, inverted, diamond, pentagon, hexagon, arch, star and cloud" width="700">
</p>

The ten base characters aren't an option. The name picks one, and the numbers below change its shape.

### Numbers

<details>
<summary><strong>All 21 numbers and their ranges</strong></summary>

| Key | Description | Least | Most |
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

</details>

Give numbers, not text: `40` works and `"40"` is ignored. Sizes past their range are drawn at its end. Colours aren't held to theirs, so pass values you didn't make through [`tidy`](#tables).

### Colours

A colour is three numbers: `hue`, `chroma` (its strength) and `light`. Any will do.

<details>
<summary><strong>The 13 colours that names pick from, and the editor's swatches</strong></summary>

| Colour | `hue` | `chroma` | `light` |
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

</details>

> [!TIP]
> Set all three together. With `hue` alone the name still picks the other two, and a name that gives a white or grey body stays that way.

## API reference

### `<bot-avatar>`

```html
<bot-avatar bot="scout" state="working" size="64"></bot-avatar>
```

| Attribute | Default | Description |
| --- | --- | --- |
| `bot` | | A name, or a recipe as JSON. The `bot` property also takes a recipe as an object: `avatar.bot = recipe`. |
| `state` | `idle` | `idle`, `working`, `approval`, `question`, `done`, `failed` or `offline`. Anything else stands idle. |
| `size` | `32` | Height in pixels, a plain number. The width is the height divided by 1.08. Under 24 only the head is drawn, so the eyes stay readable. |

Change any of them and it draws itself again. The background is clear.

- **Labels:** a screen reader says the name and state, as "scout, working". Add `aria-hidden="true"` when they are written beside it, or when the name is an ID.
- **Resizing:** use `size`. CSS `width` and `height` don't change the picture.
- **Reading it back:** `bot` can be set as a property but not read.
- **Mistakes:** any text is a bot. A misspelt or broken recipe isn't an error: it is taken as a name, and gives a robot you didn't expect.
- **While loading:** it takes no room until the script has loaded. To stop the page from jumping, hold its place:

  ```css
  bot-avatar:not(:defined) { display: inline-block; width: 30px; height: 32px; }
  ```

### `<bot-studio>`

```html
<bot-studio bot="scout" named></bot-studio>
<bot-studio bot="scout" style="--bot-accent: tomato; --bot-radius: 4px; --bot-font: Georgia"></bot-studio>
```

| Attribute or property | Description |
| --- | --- |
| `bot` | The bot to edit, as for an avatar. As a property it can also be read. |
| `named` | An attribute that adds a name field. Leave it out when your app decides the name. |
| `download` | An attribute that adds the [download](#downloads) buttons. |
| `recipe` | The current recipe. |
| `undo()`, `redo()` | The buttons, from code. |

| Event | Description |
| --- | --- |
| `change` | The recipe, as `event.detail`, once something settles: save on this one. Undo and redo fire it too. |
| `input` | The same while a slider, a drag or typing is still moving: for a live preview. |

| CSS variable | Default |
| --- | --- |
| `--bot-accent` | `#5b8cff` |
| `--bot-radius` | `10px` |
| `--bot-font` | The page's font |

Other colours follow the page's text colour.

- Setting `bot` from code fires no event. Setting a different bot also clears the undo history, while handing back the recipe from `change` leaves it alone.
- Typing a new name starts a new bot and drops the changes made to the old one. Undo brings them back.
- The state buttons only change the preview.
- Recipes from a newer version keep the options this one doesn't know.

### `draw`

Draws a bot on a canvas of your own.

```js
import { draw, POSES } from "@diagonal-hq/bot-studio";

const ratio = devicePixelRatio;
canvas.width = Math.round((64 / 1.08) * ratio);
canvas.height = 64 * ratio;
draw(canvas.getContext("2d"), "scout", canvas.height, POSES.done[0], 64);
```

`draw(ctx, bot, height, pose, size)` draws one frame from the canvas's top left. `height` is in the canvas's own pixels, and `size` is the height it shows at, which decides how much detail to draw. It doesn't clear the canvas first; use `ctx.translate` to move the bot. `POSES` has each state's frames: four for `working`, two for `idle`, one for the rest.

### `svg`

Returns a bot as an SVG string, in Node or a browser.

```js
import { svg } from "@diagonal-hq/bot-studio/svg";
import "@diagonal-hq/bot-studio/styles"; // only if your bots use them

svg("scout", { state: "done", size: 64 }); // "<svg …>"
```

It is a still picture: the first frame of the state, `idle` and 64 pixels tall unless you say. Names are escaped, so the result is safe to put in a page. Some email programs don't show SVGs; turn it into a PNG for those.

### `export`

Turns a bot into a file or a self-contained code snippet. Nothing is sent anywhere.

```js
import { download, embed, picture } from "@diagonal-hq/bot-studio/export";

await download("scout", "png");                                         // saves scout.png
await download("scout", "png", { size: 1024, name: "profile" });        // saves profile.png
await download("scout", "jpeg", { background: "#0891b2" });             // saves scout.jpg
await download("scout", "gif", { state: "working", size: 256 });        // saves scout-working.gif

const file = await picture("scout", "png", { size: 256 });              // a Blob, to upload or copy
const html = embed("scout", { state: "working", size: 64 });            // self-contained <canvas> + <script>
```

| Option | Default | Description |
| --- | --- | --- |
| `state` | `idle` | The state to draw. |
| `size` | `512` (`64` for `embed`) | Height in pixels. The width is the height divided by 1.08. |
| `background` | Clear | Any CSS colour. A JPEG can't be clear, so it is white unless you say. |
| `name` | The bot's name and state | For `download`: the file's name, without its ending. |

- **Code snippets (`embed`):** returns a self-contained `<canvas>` + `<script>` string with no external files or network requests. It scales for high-DPI screens, animates `idle` and `working` (respecting `prefers-reduced-motion`), and can be resized by changing `height` on the `<canvas>`. Works in browsers and Node.
- **GIF edges:** each dot of a GIF is solid or clear, so a clear one has slightly rough edges, and the glow of `neon` is cut short. Give it a `background` to smooth them.
- **Styles:** import `@diagonal-hq/bot-studio/styles` if your bots use them, as for avatars. The editor already does.
- **Where downloads are blocked:** a sandboxed frame needs `allow-downloads`, and some apps with a web view inside ignore downloads. Use `picture` there and save the file your own way.
- **On a server,** use [`svg`](#svg) or `embed`. The raster formats need a browser's canvas.

### `distinct`

Makes a bot that looks like none of the others.

```js
import { distinct } from "@diagonal-hq/bot-studio/distinct";

const recipe = distinct("bot_a1b2c3", team, { hue: 52, chroma: 0.17, light: 0.72 }); // save this
```

`team` is a list of the bots to differ from. It returns the name's own robot when that is different enough, and otherwise the most different of eight rolls, so a big team can still end up with two alike. The last argument is optional, for what every bot should share: here, orange bodies.

> [!IMPORTANT]
> Save what it returns. It depends on the team it was given, so asking again later may give another robot.

The bots already in the team never change. A team of 60 takes about 50 ms.

`difference(a, b)` says how different two bots look when small; under `ALIKE` (0.073) they are hard to tell apart. Neither looks at the style a bot is drawn in.

### `tables`

Every option, range and colour, for an editor of your own.

```js
import { NUMBERS, PARTS, COLOURS, design, tidy } from "@diagonal-hq/bot-studio/tables";

design("scout").top;                                      // "twin"
tidy({ seed: "scout", o: { headW: 99 } });                // {"v":1,"seed":"scout","o":{"headW":45}}
```

| Export | Description |
| --- | --- |
| `PARTS` | Each part's key, label, group and options: `top`, `side`, `eyes`, `visor`, `chest` and `skin` (the style). |
| `TOGGLES` | The parts that can be turned off with `false`: `body`, `arms` and `feet`. |
| `HEADS` | The head shape presets (`head` in `o`): `default`, `triangle`, `inverted`, `diamond`, `pentagon`, `hexagon`, `arch`, `star` and `cloud`. |
| `NUMBERS` | Each number's key, label, least, most, heading and group. |
| `COLOURS` | The 13 body colours, as hue, chroma and light. |
| `GROUPS` | The names of the groups, which the others give by position. |
| `design(bot)` | Every value a bot ends up with, by key. |
| `tidy(bot)` | A recipe fit to save: numbers in range, empty things left out, unknown options kept. |

## Frameworks

Both elements are standard HTML, so they work in any framework. Import them before setting the `bot` property: one set while the script is still loading is ignored. The attribute works at any time, so use that if you load the script late.

### React

```tsx
import "@diagonal-hq/bot-studio";
import "@diagonal-hq/bot-studio/studio";
import type {} from "@diagonal-hq/bot-studio/react"; // JSX types, once anywhere

<bot-avatar bot={bot} state="working" size={32} />
<bot-studio bot={bot} onchange={(e) => setBot(e.detail)} />
```

This is for React 19. The event is `onchange`, all lower case. React 18 and older pass only text to custom elements: give `bot={JSON.stringify(recipe)}`, and listen with `addEventListener` through a ref.

### Vue

Tell the compiler they aren't Vue components:

```js
vue({ template: { compilerOptions: { isCustomElement: (tag) => tag.startsWith("bot-") } } });
```

### Server rendering

Importing Bot Studio on a server is safe, but the elements stay empty until the page's script runs. Use [`svg`](#svg) for a bot in the HTML itself.

## Modules and sizes

Import only what a page needs. Sizes are zipped, and each is on top of the first.

| Module | Size | Contents |
| --- | --- | --- |
| `@diagonal-hq/bot-studio` | 4.9 KB | `<bot-avatar>` and `draw` |
| `@diagonal-hq/bot-studio/studio` | 7.2 KB | `<bot-studio>`, the editor. Brings `styles` with it |
| `@diagonal-hq/bot-studio/styles` | 2.3 KB | Pencil, pixel, neon and riso, beside gloss and flat |
| `@diagonal-hq/bot-studio/svg` | 4.2 KB | `svg` |
| `@diagonal-hq/bot-studio/export` | 5.3 KB | `download`, `picture` and `embed`. Brings `svg` with it |
| `@diagonal-hq/bot-studio/distinct` | 1.1 KB | `distinct` and `difference` |
| `@diagonal-hq/bot-studio/tables` | 1.2 KB | Options, ranges and colours |

## Compatibility

| Platform | Oldest version |
| --- | --- |
| Chrome and Edge | 111 |
| Safari | 16.2 |
| Firefox | 121 |
| Node, for `svg`, `distinct` and `tables` | 20 |

The browser versions go by the features it uses; its tests run in current Chrome.

**Content-Security-Policy:** avatars need nothing special. The editor puts its styles in a `<style>` element, so `style-src` must allow `'unsafe-inline'`, or it shows up without any styling.

**Stability:** names and saved recipes keep giving the same bots within a [recipe version](docs/VERSIONS.md). How a bot is painted may improve between releases.

## Contributing

Issues and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) has the setup, how the code is laid out, and how to add a part or a style.

## Licence

[MIT](LICENSE) © Diagonal
