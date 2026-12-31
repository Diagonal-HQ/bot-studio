# Contributing

Issues and pull requests are welcome. For a bot that looks wrong, include its recipe and the browser you saw it in.

## Setup

You need Node 22 or later, and Chrome for the tests.

```sh
npm install
npm test           # builds, then the Node and Chrome tests
npm run build      # makes dist/
npm run demo       # http://127.0.0.1:4177
npm run pictures   # draws the README's pictures again
npm run demo-gif   # records the README's demo again; needs ffmpeg
```

`dist/` isn't in git. `npm install` builds it, and so does installing a branch straight from GitHub.

## Layout

| File | Contents |
| --- | --- |
| `js/src/core.ts` | From a name to outlines to paint, and `<bot-avatar>` |
| `js/src/tables.ts` | What can be changed, with labels, for editors |
| `js/src/studio.ts` | The editor |
| `js/src/styles.ts` | Pencil, pixel, neon and riso |
| `js/src/svg.ts` | A bot as an SVG |
| `js/src/export.ts`, `gif.ts`, `png.ts`, `embed.ts` | A bot as a file or code snippet, plus the GIF and PNG writers |
| `js/src/distinct.ts` | A bot unlike the others |
| `js/test/` | Tests for Node and for Chrome |

## Adding to it

**A new part** is a row in `SHAPES` and its second and third letters in `OPTIONS`, both in `core.ts`, and its name in `tables.ts`. The editor builds its controls from `tables.ts`. Add options at the end of their list.

**A new style** is a function in `styles.ts` and a name at the end of `skin` in `tables.ts`, with its two letters in `OPTIONS`.

Tests check that `core.ts` and `tables.ts` agree, and that the README lists every option.

## Rules to keep

**What a name gives never changes.** Changing it needs a new recipe version, or everyone's bots change: see [recipe versions](docs/VERSIONS.md). A test guards it.

**Showing bots stays under 5,000 bytes zipped.** A test fails past that. Small parts are rows in one table, not code, and anything only an editor needs stays out of `core.ts`.

**One timer moves every avatar.** Each is a strip of frames, moved along together. Drawing canvases or SVGs every frame cost 6 to 24 times as much in Safari's engine.

## Native Blood packages

The [Blood workspace](blood/) shares version 1 recipes with the web components. When changing a field, option or pose, update the native tables too. Keep the npm build independent of the Blood toolchain.

For native changes, use Blood 0.0.25 and run the following from the repository root.

```sh
npm test
(cd blood && blood pkg fetch --frozen && blood check && blood lint && blood test)
node js/test/blood.test.mjs
```

The last command compares the resolved native design with the built JavaScript package for the 2,000 frozen names and for recipes with overrides. Rendering tests run in Blood because the two drawing backends can vary in their antialiasing and finishes.

## Background

Bot Studio began in [Blood](https://blood-lang.org), compiled to WebAssembly. Plain JavaScript draws the same bots in 600 bytes less, starts sooner, and works on sites that don't allow WebAssembly.

## Releasing

From `main`, with everything committed:

```sh
npm run release -- patch             # or minor, major, or a version such as 1.2.3
npm run release -- patch --dry-run   # runs the tests and changes nothing
```

It sets the version in `package.json`, the lockfile and the README, runs the tests, commits, tags and pushes. The tag starts the [Publish](.github/workflows/publish.yml) action, which runs every test and publishes to npm. It stops if the tag and `package.json` disagree.

To try the action without publishing, run it by hand from the Actions tab on a branch.

There is no npm token. npm trusts the action itself, as a [trusted publisher](https://docs.npmjs.com/trusted-publishers) in the package's settings: organisation `Diagonal-HQ`, repository `bot-studio`, workflow `publish.yml`, with `npm publish` allowed. Renaming the file or the repository means setting that up again.
