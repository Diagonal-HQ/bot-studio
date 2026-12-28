# Recipe versions

A recipe is a name and what was changed:

```json
{ "v": 1, "seed": "scout", "mix": "k3f9", "o": { "hue": 215, "top": "antenna" } }
```

- `seed`: the bot's name or ID. It alone decides the whole bot.
- `mix`: which roll of that name's dice, once shuffled.
- `o`: changes, by the keys in `js/src/tables.ts`. Numbers out of range are clamped. Keys and options this version doesn't know are kept, so an older app never loses a newer one's.
- `v`: which version of the rules turns the name into a bot.

## What is frozen

Everything `shape` in `js/src/core.ts` gives for `v: 1`: the characters and their order, their parts, the colours' order, how far each number strays, and the names of the traits (each one's name seeds its dice). The test "version 1 never changes" hashes 2,000 bots to guard it. Adding one character would change about half of everyone's bots, as a name picks by position.

How a design is *drawn* isn't frozen: fixing a style changes how bots look, not which bot a name is.

## Safe without a new version

- A new part or option, as long as no version 1 character uses it. Add options at the end of their list.
- A new style.

## Adding characters

`core.ts` knows only version 1, and doesn't look at `v`. For a version 2:

1. Leave the ten characters in `NUMBERS` and `SUITS` where they are, and add the new ones after them.
2. Have `shape` roll among ten when `v` is 1 or missing, and among all of them when it is 2. A bare name has no `v`, so names already in use keep their bots.
3. Have `tidy` in `tables.ts` give new recipes `v: 2`.
4. Add a frozen test for version 2 beside version 1's.
