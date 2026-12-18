# screenshots.json

Paths are relative to the file. Text fields accept a string or `{ "en": "...", "es": "..." }`.
In headlines, `\n` is a line break and `*word*` is drawn in the accent colour.

```json
{
  "app": { "name": "App Name", "subtitle": "Shown in the hook preview only", "icon": "../ios/Runner/Assets.xcassets/AppIcon.appiconset/1024.png" },
  "theme": {
    "brand": "#1F6FEB",
    "ink": "#0B0D12",
    "paper": "#FFFFFF",
    "font": { "family": "Inter", "headlineWeight": 800,
              "files": [{ "path": "../assets/fonts/Inter-Bold.ttf", "weight": 700 }] },
    "style": "paper",
    "type": "calm",
    "align": "left",
    "decor": "halo",
    "frame": "device",
    "finish": "dark",
    "camera": "none"
  },
  "captures": {
    "iphone": "captures/iphone/{locale}",
    "ipad": "captures/ipad/{locale}",
    "android-phone": "captures/android-phone/{locale}",
    "android-tablet": "captures/android-tablet/{locale}"
  },
  "locales": ["en"],
  "targets": ["iphone", "ipad", "android-phone", "android-tablet-7", "android-tablet-10"],
  "slides": [
    { "id": "home", "layout": "hero", "tone": "dark",
      "headline": "Short promise.\n*In two lines.*", "sub": "One plain supporting sentence.",
      "screens": ["home"] }
  ],
  "featureGraphic": { "tone": "dark", "headline": "...", "sub": "...", "screens": ["home", "detail"] },
  "header": { "tone": "dark", "eyebrow": "optional small label", "headline": "A short phrase.\n*Two lines.*",
              "screen": "home", "screens": ["list", "detail", "stats", "calendar", "team", "report"] }
}
```

## forms (rare)

`"forms": { "ipad": "phone" }` draws a target's devices in another shape. The one honest use: a
phone-only app that the store still lists on tablets. Such an app runs on an iPad as the phone app,
so its iPad set shows phone screens in phone frames on the iPad canvas; point `captures.ipad` at the
phone captures as well. Never use it to pass phone captures off as a tablet layout.

## theme
| key | values | meaning |
|---|---|---|
| `brand` | hex | Required. The app's own colour. |
| `ink`, `paper` | hex | Optional dark and light neutrals. Default: near-black tinted with the brand hue, and white. |
| `palette` | `{ "night": "#211E3A", "sun": "#FFB48A" }` | Named colours taken from the app, used anywhere a colour is asked for as `$night`, `$sun/40` (with alpha). See `canvas.md`. |
| `backdrop` | `{ "elements": [ ... ] }` | One drawing that runs across the whole row behind the canvas slides: elements as on a canvas slide, with `x` and `w` in slide widths. See `canvas.md`. |
| `font.files` | list | The app's own font files. `weight` may be a number or a variable range like `"200 800"`. Omit `font` to use the system font. |
| `style` | a theme id (`open-road`, `garden-plate`, `time-rings`... see `themes.mjs list`) or a plain direction (`spotlight`, `paper`, `scatter`, `arch`, `blob`, `blocks`, `bands`, `rays`, `dots`, `grid`, `contour`, `editorial`, `wall`, `panel`) | The look of the set. A theme adds a scene and motifs about the app's subject. Chosen per app by the `design-director`; `spotlight` is the plain default. |
| `art` | `{ scene, motifs, mode, finish, custom, svg, density, weight }` | Subject art written inline for this app, or to override a theme's. See `design-director/references/themes.md`. |
| `wall` | `{ tiles, angle, fade, columns }` | For `style: "wall"` only. `tiles` is a list of `{ "screen": "home", "crop": [x, y, w, h] }`, pieces of real captures in fractions of the screenshot; without it every screen of the set is used whole. `angle` -20 to 20 (default -9), `fade` 0.3 to 0.85, `columns` 2 to 6 pieces across. See `design-director/references/directions.md`, "The content wall". |
| `panel` | `{ texture, color }` | For `style: "panel"` (and the `panel-*` themes). `texture`: `contour` (default), `grid`, `dots`, `none`, drawn faintly inside the panel. `color`: `auto` (default, brand and soft panels alternate along the row), `brand` or `soft`. Can be set per slide too. |
| `eyebrow` | `text`, `pill` | How the small label above the headline is drawn. `pill`: a white pill with a brand dot (a frosted pill on dark tones). The `panel-*` themes turn it on. |
| `type` | `bold`, `calm`, `caps`, `serif` | Headline treatment. |
| `deviceScale` | 0.8 to 1 | Device size. Defaults to 1 for `spotlight` and `panel`, and 0.88 for the others so the art shows. |
| `seed` | number | Changes the generated shapes. Defaults to a number made from the app name. |
| `align` | `left`, `center` | Text alignment for the whole set. |
| `decor` | `halo`, `ring`, `none` | Background for the `spotlight` style only. |
| `frame` | `device`, `none` | Generic device body, or the screenshot as a rounded card. |
| `finish` | `dark`, `light` | Device body colour. |
| `camera` | `none`, `punch` | `punch` draws a camera dot on Google Play targets only; App Store targets never get one. |

## slide
| key | values | meaning |
|---|---|---|
| `id` | text | File name part. |
| `layout` | `hero`, `device-bottom`, `device-top`, `duo`, `list`, `canvas` | See the design skill. First slide defaults to `hero`, others to `device-bottom`. `canvas` is the free canvas: nothing is placed for you and the slide is its `elements`, back to front. It has its own reference, `canvas.md`; read that before designing a set. `headline` is optional on a canvas slide. |
| `bg` | hex, `$token`, `{ "gradient": [a, b], "angle": 160 }`, `{ "radial": [inner, outer], "at": [0.5, 0.4] }`, `{ "image": "assets/x.jpg", "dim": 0.3 }` | The slide's ground, over the tone colour. Made for `canvas`; works on any layout. |
| `tone` | `dark`, `light`, `tint`, `brand` | Background and text colours, all derived from `theme.brand`. |
| `color` | hex | The slide's own background colour, used instead of `tone`. Text turns ink or white to stay readable, the accent stays the brand colour, and art is drawn in deeper shades of that same colour. Use it for sets where every image has a different soft colour. |
| `chip` | `{ "icon": "map-pin", "side": "left" }` | A round ink chip with a brand-coloured icon on the panel's edge beside the device: one picture of what the slide is about. `icon` is a motif name (`themes.mjs motifs <word>`); `side` alternates by default. It sits in the margin and never covers the screen. Made for the `panel` direction; works on any. |
| `badge` | `{ "icon": "play" }` or `{ "text": "16:9" }` | A small mark in the top corner: a motif on a half-hidden disc, or a short label in a frame. `side` is `left` or `right` (alternates by default). One per slide; it must say something about that slide. |
| `style`, `art`, `wall` | as in `theme` | Override the direction, the subject art or the wall pieces for this one slide (`"art": false` switches art off). Keep one family across the set; change the content, not the look. |
| `device` | `{ "x": 0, "y": 0.02, "scale": 0.9 }` | Hand placement of the device on this slide: offsets as fractions of the canvas, and a size multiplier. Set by dragging in the editor. Use sparingly; devices on one line make a set read as a set. |
| `textScale` | `{ "eyebrow": 1, "headline": 0.9, "sub": 1 }` | Size of this slide's label, headline and sub line relative to the set (0.5 to 2). |
| `elements` | list | Free pieces placed by hand: `{ "type": "text", "text": "...", "x": 0.15, "y": 0.5, "w": 0.7, "size": 4.5, "weight": 700, "color": "#111111", "align": "center", "rotate": 0 }` or `{ "type": "image", "src": "assets/logo.png", "x": 0.3, "y": 0.5, "w": 0.4, "radius": 2 }`. `x`, `w` are fractions of the canvas width, `y` of its height; `size` is in units of about 1% of the width. Text may be per language. Never use an image to add app content that is not real. On the fixed layouts these are drawn on top of the layout. Every element type of the free canvas works here too (`device`, `shot`, `shape`, `svg`, `icon`, and the extra `text` and `image` keys): see `canvas.md`. |
| `screens` | names | Capture names without extension. `duo` takes two: front, then back. |
| `bleed` | bool | `duo` only: the back device runs off the right edge and continues on the next slide. |
| `fit` | `cut`, `full` | Device runs off the bottom edge (default) or is shown whole. |
| `eyebrow` | text | Small label above the headline. |
| `rotate` | degrees | Tilt the device. Use at most once per set, 6 degrees or less. |
| `zoom` | `{ "area": [x, y, w, h] }` | Highlights one part of the screen: that area is enlarged over the same place on the device, a little wider than the device. `area` is in fractions of the screenshot (left, top, width, height). Position is automatic. Optional `scale` (for example `1.3`) sets the enlargement; optional `screen` picks which of the slide's screens (default: the first). Layouts differ between devices, so `area` may also be `{ "default": [...], "android-phone": [...] }`. A list of two entries is allowed, never more. The editor has a "Zoom a part" button to draw the area with the mouse. |
| `callouts` | list | `{ "screen": "home", "crop": [x, y, w, h], "x": 0.5, "y": 0.6, "w": 0.46 }`. `crop` is in fractions of the screenshot; `x`, `w` are fractions of canvas width, `y` of canvas height. Shows an enlarged piece of the real screen at a position you choose by hand; prefer `zoom` unless the piece must sit somewhere else. |
| `chips` | list of text, or of `{ "label": "...", "icon": "<motif name>" }` | For `list`, the closing slide: the features to show. An icon is matched to each label automatically; set `icon` to choose one (`themes.mjs motifs <word>`). |
| `variant` | `tiles`, `checklist`, `fan`, `orbit`, `badge`, `pills` | Form of the closing slide. Defaults to one that suits the theme, so it differs between apps. `fan` needs 3 to 5 `screens`. |
| `only`, `skip` | target names | Limit a slide to, or hide it from, some targets. |
| `lockup` | `false` | Hide the icon and name on a hero. |

## header (App Store product page header)

Adds three exports: `app-store-header` (3840x1646), `app-store-universal` (5244x2950, serves both
placements) and `app-store-search` (3840x2560, search results only). Upload the universal one, or
the header and the search image as a pair when they should differ.

| key | meaning |
|---|---|
| `headline` | The short phrase. Two lines; kept inside Apple's safe area automatically. Per language like the slides: `{ "en": "...", "fr": "..." }`. |
| `eyebrow`, `sub` | Optional small label above and line below. Fewer words is better here. Per language too. |
| `design` | `scene` (default): the designed header described below. `panel`: the header form of the `panel` direction (a brand panel low across the image, a big upright phone each side, chips and a card; see below). `columns`: the old plain columns of screens. |
| `screens` | With `scene`: the real screens in the left and right phones (first two). With `columns`: six to eight background screens. |
| `screen` | With `columns`: the best screen, under the phrase on the universal asset. Leave it out with `scene`. |
| `people` | Up to two PNG cut-outs with transparent backgrounds, left then right: `["assets/a.png", { "src": "assets/b.png", "flip": true, "scale": 1.1 }]`. Only photos the owner has the rights to. |
| `pieces` | Text-free interface pieces per side: `{ "left": ["voice", "palette"], "right": ["social", "reactions", "align"] }`. Choose from `voice`, `palette`, `align`, `progress`, `social` (Instagram, TikTok, Snapchat logos), `reactions` (like, comment, share). Use only pieces that are true of the app. |
| `strip` | Under the phrase: `screens` (default, a row of the app's screens), `timeline` (a video editor timeline: caption track, film frames, waveform; for video and audio apps only) or `none`. |
| `chips` | With `panel`: up to two motif names, one round chip beside each phone, e.g. `["arrow-left-right", "layers"]`. |
| `card` | With `panel`: `{ "screen": "converter", "crop": [x, y, w, h] }`, a real piece of one of the header's screens lifted onto a white card over the left phone. Measure the crop on the full-size capture. |
| `texture` | With `panel`: `contour` (default), `grid`, `dots` or `none` inside the panel. |
| `frames` | Optional images for the timeline's film row (photos or captures). The app's screens are used when left out. |
| `accent` | How `*accent*` words look: `box` (default, white words in a brand-coloured caption box) or `color`. |
| `tone` | `dark`, `light`, `tint` or `brand` (used by `columns`; `scene` is always light with the brand colour). |
| `lockup` | `true` to show the app icon and name above the phrase (`columns` only). Off by default because the store shows them itself. |

Everything in `scene` takes its colours from `theme.brand` and the theme's ink, so it looks like the
app. The editor's header tab edits all of these keys. The renderer enforces the header rules itself:
no text outside the safe area, pieces moved off the phrase and back onto the canvas (reported as a
warning), an accent box that never covers the line above in any script, right-to-left text.

## render.mjs options

| option | does |
|---|---|
| `--config <file>` | the config to render (default `screenshots.json` in the current folder) |
| `--out <dir>` | output folder (default `output` beside the config) |
| `--target a,b` | only these targets, for example `--target feature-graphic` |
| `--locale a,b` | only these languages |
| `--slide <n>` | only slide number n (other files are kept) |
| `--draft` | first size of each target only; use while designing |
| `--all-sizes` | every size the store accepts |
| `--board a,b,c` | direction board of the first three slides; `all` for every direction |

## Output
`output/<store>/<target>/<width>x<height>/<locale>/NN-id.png`, a `sheet-<target>-<locale>.png`
overview per target, a `hook-<target>-<locale>.png` (the first three at search-result size, light and dark), and `report.json` (text shrink, line counts, warnings).
