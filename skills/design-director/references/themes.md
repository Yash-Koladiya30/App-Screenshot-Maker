# Themes: a picture of what the app is about

A theme is the top layer of the design: a **scene** and **motifs** that show the app's subject,
laid over a base direction. A car app gets a road and car marks. A diet app gets a plate and
leaves. A time-tracking app gets a clock face. There is no fixed list: 119 themes ship with the
tool, and you add a new one whenever an app deserves a picture nobody has drawn yet.

`$S` is `${CLAUDE_PLUGIN_ROOT}/scripts`.

## Find a theme

```bash
node $S/direct.mjs --category <c> --about "<what the app does, in plain words>"   # themes + directions, ranked
node $S/themes.mjs search <words> [--category <c>]                               # themes only
node $S/themes.mjs list [--category food]                                         # everything, by origin
node $S/themes.mjs show <id>                                                      # one theme in full
```

Use it with `"theme": { "style": "<theme id>" }`. Everything the theme sets (base direction, type,
alignment, scene, motifs) can be overridden by adding that key to `theme`. The person can switch
theme at any time in the editor's Theme box, including back to `spotlight`, the plain default.

A ready theme is right only if its picture is **true of this app**. "Open road" suits an app about
driving; it does not suit a car-insurance quote form. If the best match is merely near, make a new one.

## Make a new theme

Do this whenever no theme scores well, or the app's subject is specific enough to deserve its own
picture (a surf school, a beekeeping log, a chess trainer).

1. **Name the picture in one sentence** before touching JSON: what is in the background, where the
   phone sits in it, and why that is this app. If you cannot say it, you do not have a theme yet.
2. **Pick the parts.**

| part | options | notes |
|---|---|---|
| `engine` | `spotlight`, `paper`, `blocks`, `arch`, `scatter`, `contour`, `grid`, `dots`, `rays`, `bands`, `editorial`, `blob` | the base direction underneath; `spotlight` when a scene should carry the image alone |
| `art.scene` | `road`, `horizon`, `mountains`, `waves`, `skyline`, `track`, `court`, `plate`, `rings`, `bars`, `calendar`, `pulse`, `circuit`, `pixels`, `stars`, `clouds`, `leaves`, `bubbles`, `route`, `film`, `shelves`, `coins`, `ticket`, `beams`, `field`, `tiles` | optional; one scene |
| `art.motifs` | names from `node $S/themes.mjs motifs <word>` (2,177 line icons) | 3 to 5 that a user of the app would recognise at once |
| `art.mode` | `still` (default: two groups resting against the device's lower corners, plus a few small pieces higher), `scatter` (the same, all behind the device), `pattern` (wallpaper), `hero` (one giant object), `orbit` (on a ring round the device), `border` (columns down both sides) | |
| `art.finish` | `cutout` (paper body with ink detail and a soft shadow), `riso` (two-colour print slightly off register), `ink` (hand-drawn line), `line` (clean line) | defaults to `cutout`; technical and editorial bases default to `ink`, poster bases to `riso` |
| `art.custom` | `{ "name": "<svg shapes in a 24 x 24 box>" }` | draw a motif that does not exist; stroke only, no fill, like the others |
| `art.svg` | SVG shapes in a box 100 wide and about 217 tall (the canvas scaled to width 100) | for a scene that does not exist; colours via `{a0}` `{a1}` `{a2}` `{a3}` (faint to strong brand shades), `{accent}`, `{accent2}`, `{bg}`, `{fg}`. Shapes only: no text, images, scripts or links |
| `art.density`, `art.weight` | 0 to 1, about 1.2 to 2.4 | how many motifs, how heavy the line |
| `type`, `align` | `bold` `calm` `caps` `serif`; `left` `center` | the voice |

3. **Write it.**

```json
{
  "id": "surf-break",
  "name": "Surf break",
  "categories": ["sports", "travel"],
  "keywords": ["surf", "surfing", "beach", "waves", "lessons", "board"],
  "engine": "spotlight",
  "type": "bold",
  "align": "left",
  "art": {
    "scene": "waves",
    "mode": "scatter",
    "motifs": ["surfboard", "sun", "wind", "map-pin"],
    "custom": { "surfboard": "<path d='M12 2c3.2 3.4 4.6 7 4.6 10.6 0 3.8-1.8 7.2-4.6 9.4-2.8-2.2-4.6-5.600-4.600-9.400C7.400 9 8.800 5.400 12 2z'/><path d='M12 5v14'/>" },
    "svg": "<circle cx='78' cy='86' r='15' fill='{accent2}'/>"
  },
  "idea": "A swell rolls in under a low sun and surfboards stand in the sand at the edges: made for a surf school."
}
```

4. **Look at it.** `node $S/render.mjs --config app-screenshots/screenshots.json --board <new id>,<nearest ready theme>,spotlight`.
   Keep it only if the screen is still the first thing you see, no shape crosses the headline, and
   a stranger could guess the app's subject from the background alone. Otherwise adjust or drop it.
5. **Save it to the knowledge base** so the next app of this kind starts from it:

```bash
node $S/themes.mjs add my-theme.json                 # your knowledge base: every project on this machine
node $S/themes.mjs add my-theme.json --project .     # this project only
```

The tool checks the theme (motif names exist, the drawing is shapes only, the idea is written).
Tell the person you created and saved a theme, in one line, with its name.

## Rules for subject art

Objects must look made by a person. Read `screenshot-design/references/craft.md` before writing
`art.custom` or `art.svg`: one pen, one light, three sizes, grouped and grounded, three body colours,
true detail.


- The subject must be **true**: draw what the app is about, not what its category usually shows.
- Motifs are seasoning. Three to five kinds, never a wall of icons that fights the screen.
- Nothing trademarked: no car makes, no team crests, no recognisable characters, no logos.
- No people's faces, flags used as decoration, religious or political symbols unless the app is about them.
- Keep art out of the headline zone; scenes sit in the lower two thirds.
- One theme per set.
