# The thirteen art directions

Set with `"theme": { "style": "<id>" }`. Every shape is drawn from the app's own brand colour and a
seed taken from the app's name, so the same direction looks different for different apps.

| id | what you see | it says | best for | it fails when |
|---|---|---|---|---|
| `spotlight` | Flat colour, one soft light behind the device | "Look at the product" | Apps with a rich or colourful UI; utilities; serious tools | The UI is plain; the set then looks empty and like every other set |
| `paper` | Layered cut-paper hills with shadows, a paper sun, the device resting in the scene, paper grain | Warm, handmade, human | Habits, journaling, education, family, travel, nature, wellbeing | The app is technical or about money; it reads as unserious |
| `scatter` | Cut-paper pieces (circles, half-moons, triangles, rings) tucked behind the device edges | Play, celebration | Games, kids, social, rewards, events | Trust matters (banking, medical); or the UI is already busy |
| `arch` | A tall arch behind the device, a small orb, paper grain | Boutique, considered | Wellness, beauty, food, fashion, interiors, meditation | Dense data screens; the calm frame fights them |
| `blob` | One large soft organic shape, a small one low down, paper grain | Gentle, approachable | Health, parenting, community, beginner finance | Technical products; reads as vague |
| `blocks` | Flat circle, rounded square and half-circle in brand shades | Modernist poster, confident | Productivity, design tools, marketplaces, learning, music | Premium or sober brands; too loud |
| `bands` | Diagonal bands crossing behind the device | Speed, motion | Sport, fitness, delivery, mobility, trading | Calm products; it adds urgency they do not want |
| `rays` | Soft rays spreading from behind the device | Reveal, reward | Games, deals, milestones, food | Serious or premium products |
| `dots` | Halftone dots growing from a corner | Print, pop culture | Comics, music, news, creator tools, youth brands | Wellness or luxury |
| `grid` | Fine measured grid with registration marks | Precision, engineered | Developer tools, finance, analytics, logistics, field work | Kids, wellbeing, anything meant to feel soft |
| `contour` | Map contour lines around an off-centre peak | Terrain, movement, place | Hiking, running, maps, travel, weather, location-based work | Apps with no link to place or movement |
| `editorial` | Hairline frame, folio number, serif headline with italic emphasis | Magazine restraint | Reading, news, writing, banking, law, luxury retail | Playful or fast products; it slows them down |
| `wall` | A faded, slightly tilted wall of the app's own screens or content pieces behind the device, washed in the slide colour; words on clean ground above a thin accent line | "Look how much is inside" | Template, video, photo, design, shopping, recipe, music, learning: any app whose content is visual | The screens are plain forms or lists with nothing to show; or the brand must read as sober and minimal |

## Pairings that work

| direction | type | align | tones to lean on | device |
|---|---|---|---|---|
| `spotlight` | bold or calm | left | dark, brand, light | device, full size |
| `paper` | calm | centre or left | tint, brand, light; one dark | device; scale 0.86 to 0.9 |
| `scatter` | bold | centre | brand, light, tint | device; light finish on brand slides |
| `arch` | calm or serif | centre | tint, light, brand | device or cards |
| `blob` | calm | left | tint, light, brand | device |
| `blocks` | bold or caps | left | light, brand, dark | device |
| `bands` | caps or bold | left | dark, brand | device |
| `rays` | bold or caps | centre | brand, dark | device |
| `dots` | caps or bold | left | brand, light, dark | device |
| `grid` | caps or bold, with eyebrows | left | dark, light, tint | device or cards |
| `contour` | bold or calm | left | dark, tint, brand | device |
| `editorial` | serif, with eyebrows | left | light, tint, one dark | cards (`frame: none`) or device |
| `wall` | bold or calm | centre | tint, light; at most one brand and one dark | device, `fit: "full"`, scale 0.88 to 0.92 |

## Reading the board

When comparing candidates on the direction board, reject a direction if:
- the art is the first thing you see, not the screen;
- shapes touch or cross the headline;
- it would look the same with any other app's screens dropped in, and nothing ties it to this app's subject;
- on the `brand` tone the art turns muddy (try `tint` there instead).

## The content wall (`wall`), in detail

This is the direction to reach for when a person says a set looks plain ("just a colour", "just a
gradient") or too loud ("dark", "weird", "funky"). The background is neither a colour nor
decoration: it is the app's own content, faded so the device still comes first.

```json
"theme": {
  "brand": "#D6245F", "style": "wall", "type": "bold", "align": "center", "deviceScale": 0.9,
  "wall": {
    "tiles": [
      { "screen": "templates", "crop": [0.037, 0.311, 0.439, 0.119] },
      { "screen": "templates", "crop": [0.521, 0.311, 0.439, 0.119] }
    ],
    "angle": -9, "columns": 3
  }
}
```

- **What goes on the wall.** With no `tiles`, every screen of the set is used whole, four across.
  For an app with visual content (templates, photos, products, recipes, covers), give `tiles`:
  crops of that content taken from real captures, three across. Eight to twenty different pieces
  is enough; the renderer repeats and staggers them.
- **Measure the crops.** `crop` is `[x, y, w, h]` in fractions of the capture. Take them from pixel
  positions, cutting on each item's own edges (see the field notes, "Measuring instead of guessing").
  Leave out pieces that carry a face, a name or small text.
- **Tones.** Mostly `tint` and `light`, with dark text: the wall is washed in the slide's colour, so
  on light tones it reads as a quiet pattern. One `brand` and one `dark` slide give the row rhythm.
  A whole row of dark walls is heavy.
- **Devices whole.** Use `"fit": "full"` on every slide. The wall fills the space around the device,
  so nothing is lost by showing all of it, and owners often read a cropped device as a mistake.
- **Words stay clean.** The wall is clipped to the device's side of the image, and a thin line in
  the accent colour marks the edge. Do not add motifs or a scene over the words.
- `angle` (-20 to 20, default -9) tilts the wall; `fade` (0.3 to 0.85) sets how strongly it is
  washed; `columns` (2 to 6) sets how many pieces fit across.
- A `list` closing slide keeps the wall low, under the feature list.
