# Bot studio

Little robots drawn from a name, and an editor to customise them. The same name is always the same bot; what you change is saved as a line of JSON.

![The editor](docs/studio.png)

Written in [Blood](https://blood-lang.org) and compiled to WebAssembly, with a thin JavaScript layer for the page. Apps that use it need neither Blood nor a build step: `dist/` is committed.

## Use it in a web app

```sh
npm install github:owenconti/bot-studio
```

```html
<bot-avatar bot="scout" state="working" size="32"></bot-avatar>
<bot-studio bot="scout"></bot-studio>

<script type="module">
  import "bot-studio";
  document.querySelector("bot-studio").addEventListener("change", (e) => {
    save(e.detail); // {"v":1,"seed":"scout","o":{"top":"cap"}}
  });
</script>
```

They are ordinary HTML elements, so they work in any framework. In React 19:

```tsx
import "bot-studio";
import type {} from "bot-studio/react"; // JSX types, once anywhere

<bot-avatar bot={bot} state="working" size={32} />
<bot-studio bot={bot} onchange={(e) => setBot(e.detail)} />
```

`bot` takes a name, a saved recipe, or that recipe as JSON.

| `<bot-avatar>` | |
| --- | --- |
| `state` | `idle` (blinks), `working` (moves), `approval`, `question`, `done`, `failed`, `offline` |
| `size` | Height in pixels, 32 by default. Under 24 only the head is drawn, so the eyes stay readable. |
| `label` | What a screen reader says. Set it to `""` when the bot's name is beside it. |

| `<bot-studio>` | |
| --- | --- |
| `named` | Adds a name field. Leave it out when your app decides the name. |
| `change`, `input` | Events with the recipe as `detail`: once something settles, and while it moves. |
| `recipe`, `undo()`, `redo()` | The current recipe, and the buttons from code. |
| `--bot-accent`, `--bot-radius`, `--bot-font` | CSS variables. Other colours follow the page's text colour, light or dark. |

A strict Content-Security-Policy needs `'wasm-unsafe-eval'` in `script-src`.

### Without the elements

`bot-studio/engine` registers nothing and also runs in Node:

```js
import { loadBots } from "bot-studio/engine";
const bots = await loadBots();

bots.svg("scout", { state: "done", size: 64 });     // an SVG, for a server or an email
bots.draw(canvas.getContext("2d"), "scout", 256);   // on your own canvas
bots.distinct("helper", team, { hue: 52 });         // a new bot that looks like none of the team
```

**Your own editor:** `bots.studio("scout")` is the editor without its page. It takes short commands and answers with everything to show:

```js
const editor = bots.studio("scout");
editor.act("pick top cap").recipe; // {"v":1,"seed":"scout","o":{"top":"cap"}}
editor.act("undo").canRedo;        // true
```

Commands: `pick KEY OPTION`, `colour N`, `set KEY NUMBER` then `settle`, `shuffle ANYTHING`, `use 0-8` (a variation), `more`, `lock GROUP`, `undo`, `redo`, `reset`, `state NAME`, `name TEXT`, `open RECIPE`, and `grab X Y`, `drag X Y`, `drop` or `cancel`. The keys, options and ranges are in `bots.catalog`.

## Use it in a Blood program

```
deps: [Dep { name: "bots", source: .Git { url: "https://github.com/owenconti/bot-studio.git", rev: "SHA", path: "bots" }, caps: [] }]
```

Then `blood pkg lock`, and:

```blood
let r = bots.Recipe.new("scout")
let svg = bots.svg_of(r.design(), bots.pose_of(bots.WORKING, 0), r.seed, 256.0, "scout")
```

`cli/` is an example: `blood run botcli.main -- svg scout working > scout.svg`.

## Work on it

Needs [Blood 0.0.25](https://blood-lang.org), Node 24, and on a Mac `brew install llvm lld` (Apple's compiler has no WebAssembly target).

```sh
npm install
npm test        # builds, then the Blood, Node and Chrome tests
npm run build   # makes dist/; commit it
npm run demo    # http://127.0.0.1:4177
```

| | |
| --- | --- |
| `bots/` | The library, all Blood: names to designs, geometry, colours, the six styles, SVG, look-alikes, and the editor's logic. No access to the machine. |
| `wasm/` | What JavaScript may call. |
| `js/` | Canvas, the shared animation clock, and the two elements. |
| `cli/` | Bots from a terminal. |

**A new part, number or style** is an entry in the tables in `bots/design.blood` and its drawing in `shape.blood` or `skin.blood`. The editor builds its controls from those tables, so it shows up there by itself. Add options at the end of their list.

**Changing what a name gives** needs a new recipe version, or everyone's bots change: see [docs/VERSIONS.md](docs/VERSIONS.md). A test guards it.

**Animating avatars:** each is a strip of frames moved by one timer for the page. Keep it that way: drawing canvases or SVGs every frame cost 6 to 24 times as much in Safari's engine.

**Keeping it small:** the module is about 57 KB zipped, and a test fails if it passes 62. Blood's standard library is exact and fast but not small: its JSON, number parsing and maths alone were half the module, so `words.blood` and `maths.blood` hold small versions. Check the size after calling something new from `std`.

Blood is before 1.0 and changes without notice, so `workspace.blood` pins the compiler. The built `dist/` doesn't depend on it.

MIT
