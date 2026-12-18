# The free canvas

The fixed layouts (`hero`, `device-bottom`, `device-top`, `duo`, `list`) put a headline on top and a
phone under it. They are a safe floor, not a design. `layout: "canvas"` removes the template: the
slide is an ordered list of `elements` that you place yourself, back to front, the way a designer
places layers on an artboard. Use it for every slide of a designed set.

```json
{ "id": "characters", "layout": "canvas",
  "bg": { "gradient": ["$night", "$plum"], "angle": 160 },
  "elements": [
    { "type": "shape", "shape": "blob", "x": -0.2, "y": 0.45, "w": 1.4, "h": 0.7, "fill": "$plum", "seed": 4 },
    { "type": "device", "screen": "characters", "x": 0.16, "y": 0.30, "w": 0.68, "rotate": -4, "shadow": "deep" },
    { "type": "image", "src": "assets/girl.png", "x": 0.52, "y": 0.50, "w": 0.62, "shadow": "soft" },
    { "type": "text", "role": "headline", "text": "25 characters,\n*ready to star*", "x": 0.08, "y": 0.06, "w": 0.84, "size": 9.2, "align": "left" }
  ] }
```

## Coordinates

- `x` and `w` are fractions of the canvas width, `y` and `h` of its height. `x`, `y` is the
  element's top-left corner before rotation. Values below 0 or above 1 are allowed: that is how an
  element runs off an edge.
- Order in the list is the stacking order. Later elements sit on top.
- `size` (text) is in units of about 1% of the canvas width, the same unit the fixed layouts use.
- The same numbers work on every target size, so a set is designed once.

## Slide keys

| key | values | meaning |
|---|---|---|
| `layout` | `canvas` | Nothing is placed for you: no device, no headline zone, no theme art. |
| `bg` | hex, `$token`, `{ "gradient": [a, b, ...], "angle": 160 }`, `{ "radial": [inner, outer], "at": [0.5, 0.4] }`, `{ "image": "assets/x.jpg", "dim": 0.3 }` | The slide's ground. Default: the tone background. |
| `tone` | as before | Still sets the default text and accent colours. |
| `elements` | list | The layers, back to front. |
| `headline`, `sub` | text | Optional on a canvas slide. Kept for the hook report and for search; they are **not drawn** unless an element has `"role": "headline"` with no `text` of its own, which then shows this one. |

## Element types

Every element takes `id` (optional), `x`, `y`, `w`, and may take `rotate` (degrees), `opacity`
(0 to 1), `shadow`, `blend` (a CSS blend mode), `only` / `skip` (target names) and `locales`.

| type | extra keys | what it draws |
|---|---|---|
| `text` | `text`, `role` (`headline`, `sub`, `eyebrow`, `label`, `number`), `size`, `weight`, `align`, `color`, `lineHeight`, `tracking`, `case` (`upper`), `maxLines`, `stroke` (`{ "color": "$ink", "width": 0.4 }`), `font` (a family from the font gallery, for a display face) | Words. `*word*` is drawn in the accent colour, `\n` breaks the line. Text shrinks to stay inside `w` and `maxLines`, and the shrink is reported. |
| `device` | `screen`, `finish`, `frame`, `tilt` (`{ "x": 8, "y": -18 }`, degrees of 3D turn), `perspective` (default 2400) | A real capture inside the device body. Height follows the capture. |
| `shot` | `screen`, `crop` (`[x, y, w, h]` in fractions of the capture), `radius`, `border` (`{ "color": "#fff", "width": 0.6 }`), `tilt` | A piece of a real capture as a card: a tool panel, a row, a grid, a chart. The honest way to make something on the screen big. |
| `image` | `src`, `radius`, `fit`, `flip`, `mask` (`circle`, `blob`) | A picture file: the app's own artwork, a photo the owner has rights to, a logo. PNGs with transparency are placed as cut-outs. |
| `shape` | `shape` (`rect`, `circle`, `pill`, `ring`, `blob`, `arc`, `wave`, `burst`, `star`, `squiggle`, `dots`, `stripes`, `cloud`, `bubble`), `h`, `fill`, `stroke`, `strokeWidth`, `radius`, `blur`, `seed` | A drawn shape. `fill` takes a colour or a gradient object as in `bg`. `blur` in units makes glows and soft light. |
| `svg` | `markup`, `viewBox` (default `0 0 100 100`), `h`, `fill`, `stroke` | Your own vector drawing: a scene, a pattern, an illustration for this app. `currentColor` is the element's `fill`. Colour tokens work inside `markup` as `var(--c-name)`. |
| `icon` | `name` (a motif, see `themes.mjs motifs <word>`), `fill`, `stroke`, `strokeWidth` | One line icon. Use one where it says something, never a scatter of them. |

`shadow`: `none`, `soft`, `deep`, `float` (a long drop shadow that lifts a device off the ground),
`glow` (in the accent colour), or `{ "x": 0, "y": 2, "blur": 5, "color": "#00000066" }` in units.

## Colours

A colour is a hex value, or a token: `$brand`, `$ink`, `$paper`, `$bg`, `$fg`, `$accent`, `$muted`,
or a name you define once in `theme.palette`:

```json
"theme": { "brand": "#F62C6A", "palette": { "night": "#211E3A", "plum": "#4B2A6B", "sky": "#8E6BD9", "sun": "#FFB48A" } }
```

Take palette colours from the app itself: its screens, its artwork, its icon. A token may carry an
alpha: `$sky/40`.

## A backdrop that runs across the whole set

```json
"theme": { "backdrop": { "elements": [
  { "type": "svg", "x": 0, "y": 0.55, "w": 7, "h": 0.45, "markup": "<path d='M0 60 C 20 40 ...' />", "fill": "$plum" }
] } }
```

Backdrop elements use the same keys, but `x` and `w` are in **slide widths** across the row: `0` is
the left edge of slide 1, `7` the right edge of slide 7. Each canvas slide draws its own window of
it, behind its own elements. A hill, a road, a ribbon or a skyline that continues from one image to
the next makes the row read as one piece. Set `"backdrop": false` on a slide to leave it out.

## What the renderer checks

`render.mjs` reports, and `validate.mjs` fails on the ones marked error:

- **error** a canvas slide with no `device` and no `shot`: every store image must show the real app.
- **error** a `screen`, `src` or font that cannot be found.
- a `text` element that had to shrink below 80% of its size, or that passes `maxLines`.
- a `headline` smaller than about 9pt at search-result size.
- text whose box overlaps a device screen or a shot by more than a sliver.
- a device or shot so small that its screen is under 38% of the canvas width with nothing enlarged beside it.
- **the template warning**: three or more slides whose main device sits at the same place and size.
  A set is a sequence of compositions, not one composition repeated.

## The editor

Canvas elements are the editor's free elements: select, drag, resize by the corner, change text,
colour, size and order, add and delete. Nothing you place by config is locked.
