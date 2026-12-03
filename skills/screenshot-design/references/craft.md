# Craft: what makes a set look made by a person

Use this when judging a rendered set, when writing a new theme, and whenever something "looks
generated" and you cannot say why. Most of these are general interface-design rules applied to
store screenshots; several are adapted from the UI/UX Pro Max design skill (MIT licence, credited
in the plugin's NOTICE file).

## Why things look machine-made

It is rarely one element. It is the absence of decisions:

| tell | what a designer would have done |
|---|---|
| Objects spread evenly over the whole canvas | Grouped them where they would rest, and left the rest empty |
| Every object a different size | Chosen three sizes and stuck to them |
| Tilts at any angle | Tilted a few degrees, as a hand would place them |
| Line weight changing with object size | Drawn everything with the same pen |
| Outline icons floating with no body or shadow | Given each a body, and one light source for all |
| Six or seven colours | Used the brand colour, its shades, and one accent |
| Perfect edges and perfect symmetry | Let edges and spacing be slightly irregular |
| Decoration unrelated to the app | Drawn only what the app is about |
| Everything equally loud | Made one thing the subject and the rest support |

## Objects (fruit, tools, coins, any subject motif)

The renderer applies these; keep to them when you write `art.custom` or `art.svg`.

1. **One visual family per set.** All objects share a construction: the same line weight, corner
   softness and level of detail. Never mix outline icons with filled illustrations, or two icon
   sets, in one layer.
2. **One pen.** Line weight is constant on the canvas whatever the object's size. Custom motifs are
   drawn in a 24 x 24 box with round caps and joins, stroke only; the renderer supplies the weight.
3. **A body, not just an outline.** The default `cutout` finish gives every object a paper body with
   ink detail on it. Use `line` only for quiet wallpaper patterns.
4. **One light.** Every shadow has the same direction, offset and softness. No glows, no coloured
   shadows, no objects lit from different sides.
5. **Three sizes.** Large (one or two), medium, small. Size shows importance: the object that
   names the app's subject is the large one.
6. **Grouped and grounded.** Objects sit in two groups against the lower corners of the device and
   overlap each other, with one or two small pieces higher up. Odd counts look placed; even grids
   look generated.
7. **Small tilts.** Within about ten degrees. Nothing upside down unless it is falling on purpose.
8. **Three body colours at most**, all derived from the brand: two shades and the accent.
9. **Slight irregularity.** Edges wobble a little, like scissor cuts; spacing is not exactly equal.
   This is deliberate and small. It must never look broken.
10. **Truthful detail.** Simplify, do not invent: a carrot has leaves and a taper; a wrench has a jaw.
    If you cannot draw the object recognisably in a few strokes, choose a different object.
11. **Never over the screen.** A piece may lap over the device body by the width of the bezel. It
    must not cover any part of the app's interface or the headline.
12. **No emoji, no clip art, no stock 3D, no photographs of objects pasted in.**

### Finishes

| `art.finish` | look | use for |
|---|---|---|
| `cutout` | Cut-paper body, ink detail, soft shadow, scissor-cut edge | Default. Food, habits, family, travel, most consumer apps |
| `riso` | Two-colour print with the colour plate slightly off register | Music, events, youth, shopping, posters |
| `ink` | Hand-drawn line with a slight wobble, no body | Technical, editorial, finance, field work |
| `line` | Clean constant line | Wallpaper patterns and orbits only |

## Colour

- Build the palette from the product: the app's brand colour, its lighter and darker shades, one
  accent. Four to six solid colours in total across the whole set, including text.
- Dark backgrounds use tinted near-blacks and slightly desaturated accents, not inverted light
  colours. Check dark slides separately; do not assume they work because the light ones do.
- Headline contrast at least 4.5:1 against its background; large display type may go to 3:1 but
  should not need to. The renderer adjusts accent text; check it still looks like the brand.
- Colour is never the only carrier of meaning: an emphasised word is also the most important word.
- Gradients: none, or one barely visible light behind the device. No rainbow, no purple-to-blue.

## Type

- One family for the whole set, the app's own where it has one. Two weights: heavy for the
  headline, medium for the supporting line.
- Hierarchy by size and weight first, colour second. The headline is the largest thing after the device.
- Display type is set tight: negative letter spacing on large sizes, line height close to 1.
- Scale boldly. A store thumbnail is small; a timid headline disappears.
- Break lines by sense. No single short word alone on the last line.
- Sentence case. Capitals only as a deliberate treatment (`caps`) for sport, tech and events.

## Composition

- One subject per image: the app's screen. Everything else is quieter than it.
- Whitespace is a decision. Empty areas group and separate; fill them only with a reason.
- Keep a spacing rhythm: margins, gaps and text spacing are multiples of one unit, the same on every slide.
- Consistent elevation: device shadow, callout shadow and object shadow belong to one scale.
- Align to something: text edge to device edge, or both centred. Not nearly aligned.
- Art supports the reading order: headline, screen, then background. If the eye lands on the art
  first, reduce it.
- Effects match the style. A paper theme has soft shadows and grain; a blueprint has thin lines and
  no shadows. Do not put a glow on paper or grain on a grid.

## Before you accept a set

- [ ] Cover the screens with your hand: is what remains a deliberate composition or noise?
- [ ] Count the colours. More than six: remove some.
- [ ] Do all objects look drawn by the same hand with the same pen?
- [ ] Is there one light direction?
- [ ] Is anything decorative unrelated to what the app does? Remove it.
- [ ] Does any object touch the headline or cover the app's interface? Move the seed or reduce density.
- [ ] Is the largest object the one that best names the subject?
- [ ] Would a designer sign this, or does it look like the first result of a generator?
