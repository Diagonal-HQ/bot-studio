# Bot Studio for Blood

Generate a robot from a name, draw it as SVG or RGBA pixels, or embed the native editor in a desktop app. A [version 1 recipe](../docs/VERSIONS.md) works in both the native editor and the [web components](../README.md).

![Bot Studio in a native window, showing Finch and the Shape controls](editor.png)

## Try the editor

Install [Blood](https://blood-lang.org) 0.0.25. From this directory, run the following.

```sh
blood pkg fetch --frozen
blood run demo.main -- --dark Finch
```

The example uses Blood’s native UI toolkit. On Linux, use a desktop with Vulkan support. The renderer itself needs no window, JavaScript or Node.

Type a name, change the sliders and use the arrows under the preview to inspect each pose. **Reset** redraws the current name from scratch. **Revert** restores the recipe you opened. **Copy recipe** and **Paste recipe** move JSON between editors. **Save avatar** prints the recipe to standard output and closes the example. **Cancel** closes it without writing anything.

Pass a saved recipe in place of a name. To render the editor without opening a window, add `--snapshot` and a PNG path.

```sh
blood run demo.main -- '{"v":1,"seed":"Scout","o":{"top":"sprout","skin":"flat"}}'
blood run demo.main -- --dark --snapshot editor.png Finch
```

## Render from an application

The [botstudio package](botstudio/) depends on Blood’s `svg` and `color` packages. It has no host capabilities. Add this folder’s `botstudio` directory as a workspace member and declare `Dep { name: "botstudio" }` in your application’s `package.blood`. See [the demo manifest](demo/package.blood) for a path dependency.

```blood
let bot = botstudio.Recipe.new("Scout")
let _ = bot.choose("top", "sprout")
let _ = bot.set_number("hue", 215.0)
let _ = bot.show("feet", false)
let saved = bot.json()
let artwork = bot.svg(.Done)
let image = bot.render(108, .Working, 2)
```

- `Recipe.parse(json)` returns an optional recipe. Missing `v` means version 1. Unsupported versions and malformed recipes are rejected. Unknown overrides survive edits.
- `recipe.design().json()` returns all resolved traits. Save `recipe.json()` to keep only the seed, optional shuffle and overrides.
- `recipe.render(height, state, tick)` returns an optional `Avatar` with `width`, `height` and straight RGBA8 `pixels`. Heights from 2 through 2,048 are accepted. At 108 pixels tall the image is 100 pixels wide.
- `recipe.svg(state, tick)` returns the vector drawing. The pixel finish uses nearest-neighbour scaling in `render`. The vector output keeps its underlying paths.
- Both methods default to `.Idle` at tick zero. Idle alternates between open eyes and a blink. Working has four frames. Approval, Question, Done, Failed and Offline each have one. Cache the images by recipe, size and pose and use a shared clock to select frames.
- The same seed resolves to the same traits across clients. Native gradients, outlines and stylised finishes can look different from their browser counterparts.

## Embed the editor

The [studio package](editor/) uses `botstudio` and Blood’s `ui` package. The [example window](demo/src/main.blood) shows the complete lifecycle.

1. Create `studio.Editor.new(recipe)` for the draft. Keep it alive as long as the editor is open.
2. Call `editor.prepare(mut window)` before drawing. Invalidate the scene when it returns true. The preview is uploaded only after a change.
3. Give `editor.view(mut view, width, height, dark)` at least 700 × 500 points. Use `view.scope` to map `studio.Msg` into your parent message type.
4. Pass events to `editor.update(move msg)`. The host handles the returned `studio.Request`. Copy or save with `editor.recipe().json()`, supply clipboard text with `editor.paste(text)`, and discard the draft on Cancel.
5. Call `editor.release(mut window)` before dropping the editor or closing the window.

## Checks

```sh
blood check
blood lint
blood test
blood build demo.main --release -o target/studio
```

The [cross-language check](../js/test/blood.test.mjs) also compares the resolved traits against the web package. From the repository root, run `npm test` and then `node js/test/blood.test.mjs`.
