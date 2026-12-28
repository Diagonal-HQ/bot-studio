# Recipe versions

A recipe is a name and what was changed:

```json
{ "v": 1, "seed": "scout", "mix": "k3f9", "o": { "hue": 215, "top": "antenna" } }
```

- `seed`: the bot's name or ID. It alone decides the whole bot.
- `mix`: which roll of that name's dice, once shuffled.
- `o`: changes, by the keys in `bots/design.blood`. Numbers out of range are clamped. Keys and options this version doesn't know are kept, so an older app never loses a newer one's.
- `v`: which version of the rules turns the name into a bot.

## What is frozen

Everything `design_of` gives for `v: 1`: the characters and their order, their parts, the colours' order, and each number's `drift`. The test "version 1 never changes" hashes 2,000 bots to guard it. Adding one character to version 1 would change about half of everyone's bots, as a name picks by position.

How a design is *drawn* isn't frozen: fixing a style changes how bots look, not which bot a name is.

## Safe without a new version

- A new part, option or number, as long as no version 1 character uses it. Add options at the end of their list.
- A new style.

## Adding characters

1. Leave `character_v1` alone and write `character_v2` with the full new list.
2. Have `design_of` take the version and pick the list by it; `Recipe.design` passes `v`.
3. Set `VERSION` to 2 in `bots/recipe.blood`. New recipes get it; saved ones keep theirs.
4. Add a frozen test for version 2 beside version 1's.
