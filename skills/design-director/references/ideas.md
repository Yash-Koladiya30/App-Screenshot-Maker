# Screenshot idea bank

Pick two or three that suit the content. "Built in" ideas are config only. "By hand" ideas need a
capture or asset you prepare; do them only when they clearly earn their place.

## Composition

| idea | what it is | when it works | how |
|---|---|---|---|
| Hero promise | Icon, name, promise, best screen | Always, image 1 | `layout: hero` |
| Device rising | Headline on top, device cut by the bottom edge | The default rhythm | `layout: device-bottom` |
| Device hanging | Device from the top, words under it | Key content is at the top of the screen; a change of rhythm | `layout: device-top` |
| Pair | Two related screens overlapping | List and detail, before and after, two roles | `layout: duo` |
| Continuous pair | The back device runs across onto the next image | Pulling the eye along the row at image 2 or 3 | `layout: duo`, `bleed: true` |
| Whole device | The device shown complete, not cut | Short screens; when the bottom bar matters | `fit: full` |
| Small device, big scene | Device smaller so the art carries the mood | Paper, arch and contour directions | `theme.deviceScale: 0.82` |
| Card, no device | Screen as a rounded card | Editorial, minimal, and Play feature graphics | `theme.frame: none` |
| Quiet tilt | One device tilted a few degrees | One accent in a calm set, not in the first three | `rotate: -5` on one slide |
| Feature pills | Other features as pills, no device | Last image only | `layout: list`, `chips` |

## Focus

| idea | what it is | when it works | how |
|---|---|---|---|
| Magnified proof | An enlarged crop of the real screen overlapping the device | A total, a status, a chart that is small on screen | `zoom` |
| Two proofs | Two small crops at different heights | A cause and its result on one screen | two `callouts`, never more |
| One number | The headline is the number the screen proves | The app produces a measurable result | Headline like "*4h 12m* saved a week", screen showing it |
| Emphasis word | One or two words in the accent colour | Every slide | `*word*` in the headline |
| Eyebrow label | Small label above the headline | Editorial and grid directions; multi-role apps ("For managers") | `eyebrow` |
| Folio sequence | Numbered images | Step-by-step flows | `style: editorial`, or eyebrows "01", "02" |

## Story across the row

| idea | what it is | when it works | how |
|---|---|---|---|
| Promise, proof, difference | The first three as one sentence | Always | `first-three` skill |
| A day in the app | Images follow morning to evening | Daily-use apps | Order slides by time; capture matching clock times |
| Flow in three steps | Do, see, get | Apps with one clear flow | Three neighbouring slides, eyebrows "Step 1" to "Step 3" |
| Two audiences | First half for one role, second for the other | Worker and manager, buyer and seller | Eyebrows naming the role; or a second set for a custom product page |
| Tone rhythm | Backgrounds alternate so each image is its own panel | Always | No two neighbours the same `tone` |
| Dark mode reveal | One image shows the app in dark mode | The app has a good dark mode | Capture with `--appearance dark`, put it on a `dark` tone slide |
| Before and after | Left screen the problem, right the result | The app replaces a messy manual task | `duo`, back = before, front = after |

## Theme-driven art (choose one direction for the set)

| idea | what it is | how |
|---|---|---|
| Cut-paper landscape | Layered paper hills and a sun, device resting in it | `style: paper` |
| Paper confetti | Paper pieces behind the device edges | `style: scatter` |
| Doorway | An arch framing the device | `style: arch` |
| Poster blocks | Flat geometric colour fields | `style: blocks` |
| Terrain | Map contour lines | `style: contour` |
| Blueprint | Measured grid and registration marks | `style: grid` |
| Halftone | Print dots from a corner | `style: dots` |
| Sunburst | Rays from behind the device | `style: rays` |
| Speed | Diagonal bands | `style: bands` |
| Magazine | Hairline frame, serif, folio | `style: editorial` |
| Soft shape | One organic shape | `style: blob` |

## By hand (not built in yet)

| idea | what it is | note |
|---|---|---|
| Landscape set | Wide images | Each store accepts landscape; this tool composes portrait only |
| Photo background | A real photo behind the device | Needs a photo you own; keep it dark and simple behind text |
| Hand-drawn art from the app | The app's own illustrations as background | Use only assets found in the project |
| App preview video | A short video in the first slot | Stores show it before screenshots; not produced here |

## Do not

- More than two zooms or callouts on one image, or a zoom on every image of the set.
- A different art direction on each slide.
- Words inside the device area.
- Any idea that needs invented data, invented awards or an invented screen.
