# Bot studio

Little robots drawn from a name, in under 5 KB, and an editor to customise them. The same name is always the same bot; what you change is saved as a line of JSON.

![The editor](docs/studio.png)

No images: every bot is drawn in code. The shapes come from a small [Blood](https://blood-lang.org) module compiled to WebAssembly, and JavaScript paints them. Apps that use it need neither Blood nor a build step: `dist/` is committed.

| | Zipped | |
| --- | --- | --- |
| `bot-studio` | 5.0 KB | `<bot-avatar>`, and drawing on your own canvas |
| `bot-studio/studio` | 6.7 KB more | `<bot-studio>`, the editor. Brings `styles` with it |
| `bot-studio/styles` | 2.3 KB more | Pencil, pixel, neon and riso, beside gloss and flat |
| `bot-studio/svg` | 1.8 KB more | A bot as an SVG, for a server or an email |
| `bot-studio/distinct` | 1.1 KB more | A new bot that looks like none of the team |
| `bot-studio/tables` | 1.1 KB more | Every option, range and colour, for an editor of your own |

## Use it in a web app

```sh
npm install github:owenconti/bot-studio
```

```html
<bot-avatar bot="scout" state="working" size="32"></bot-avatar>

<script type="module">
  import "bot-studio";
</script>
```

And on the page where people customise theirs:

```html
<bot-studio bot="scout"></bot-studio>

<script type="module">
  import "bot-studio/studio";
  document.querySelector("bot-studio").addEventListener("change", (e) => {
    save(e.detail); // {"v":1,"seed":"scout","o":{"top":"cap"}}
  });
</script>
```

They are ordinary HTML elements, so they work in any framework. In React 19:

```tsx
import "bot-studio";
import "bot-studio/studio";
import type {} from "bot-studio/react"; // JSX types, once anywhere

<bot-avatar bot={bot} state="working" size={32} />
<bot-studio bot={bot} onchange={(e) => setBot(e.detail)} />
```

`bot` takes a name, a saved recipe, or that recipe as JSON.

| `<bot-avatar>` | |
| --- | --- |
| `state` | `idle` (blinks), `working` (moves), `approval`, `question`, `done`, `failed`, `offline` |
| `size` | Height in pixels, 32 by default. Under 24 only the head is drawn, so the eyes stay readable. |

A screen reader says the bot's name and state. Add `aria-hidden="true"` when the name is beside it.

| `<bot-studio>` | |
| --- | --- |
| `named` | Adds a name field. Leave it out when your app decides the name. |
| `change`, `input` | Events with the recipe as `detail`: once something settles, and while it moves. |
| `recipe`, `undo()`, `redo()` | The current recipe, and the buttons from code. |
| `--bot-accent`, `--bot-radius`, `--bot-font` | CSS variables. Other colours follow the page's text colour, light or dark. |

If people can choose pencil, pixel, neon or riso, import `bot-studio/styles` wherever bots show. Without it those bots are glossy.

Needs a browser from mid-2023 or later, or Node 22. A strict Content-Security-Policy needs `'wasm-unsafe-eval'` in `script-src`.

### Without the elements

```js
import { draw, POSES, ready } from "bot-studio";
import { distinct } from "bot-studio/distinct";
import { svg } from "bot-studio/svg";
await ready;

draw(canvas.getContext("2d"), "scout", 256, POSES.done[0]);
svg("scout", { state: "done", size: 64 });     // works in Node too
distinct("helper", team, { hue: 52 });         // `team` is a list of bots; every new one is orange
```

For an editor of your own, `bot-studio/tables` lists what there is to change (`NUMBERS`, `PARTS`, `COLOURS`), tells you what a bot has (`design(bot)`) and makes a recipe fit to save (`tidy(bot)`).

## Work on it

Needs [Blood 0.0.25](https://blood-lang.org), Node 24, and on a Mac `brew install llvm lld` (Apple's compiler has no WebAssembly target).

```sh
npm install
npm test        # builds, then the Node and Chrome tests
npm run build   # makes dist/; commit it
npm run demo    # http://127.0.0.1:4177
```

| | |
| --- | --- |
| `bots/bot.blood` | From a name and a pose to outlines. |
| `bots/tables.blood` | The characters, parts and colours it does that with. |
| `js/src/core.ts` | Painting the outlines, and `<bot-avatar>`. |
| `js/src/studio.ts` | The editor. |

**A new part or colour** goes in `bots/tables.blood` and `js/src/tables.ts`, and a part's second and third letters in `OPTIONS` in `core.ts`. The editor builds its controls from the tables, and a test checks that all three agree. Add options at the end of their list.

**A new style** is a function in `js/src/styles.ts` and a name at the end of `skin` in `js/src/tables.ts`, with its two letters in `OPTIONS`.

**Changing what a name gives** needs a new recipe version, or everyone's bots change: see [docs/VERSIONS.md](docs/VERSIONS.md). A test guards it.

**Animating avatars:** each is a strip of frames moved by one timer for the page. Keep it that way: drawing canvases or SVGs every frame cost 6 to 24 times as much in Safari's engine.

**Keeping it small:** a test fails when showing bots passes 5,000 bytes zipped, and there are about 40 left. What got it there:

- The module works in one fixed block of memory. One string or list would bring Blood's heap along, at several KB.
- `sin`, `cos`, `pow` and `log` are the page's own.
- Small parts are rows in one table, not code.
- Numbers in the code are ones that floating point holds exactly (0.4375, not 0.44): they zip to almost nothing.
- The build exports the inner function, without the clean-up Blood wraps around an exported one.

Blood is before 1.0 and changes without notice, so `workspace.blood` pins the compiler. The built `dist/` doesn't depend on it.

MIT
