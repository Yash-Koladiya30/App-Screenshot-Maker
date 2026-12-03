# What each category expects, and how to stand apart

For each category: the usual look in the stores (so you know what "same as everyone" is), what the
shopper needs to feel, the directions that fit, and one way to differ without breaking the mood.
Category names match `direct.mjs --category`.

| category | usual look | shopper must feel | fits | stand apart by |
|---|---|---|---|---|
| finance, banking | Dark navy, glowing cards, big balance | Safe, in control | `spotlight`, `grid`, `editorial` | Light or tinted set with serif headlines; calm instead of neon |
| investing, crypto | Black with green/red charts | Fast, informed | `grid`, `bands`, `spotlight` | One strong data callout per image instead of chart collage |
| budgeting | Pastel pie charts | Not judged, capable | `blob`, `paper`, `spotlight` | Show a finished month, not categories |
| health, medical | White and blue, stock people | Trust, clarity | `spotlight`, `blob`, `arch` | The app's own colour instead of default blue |
| fitness, sports | Black, neon, athletes | Energy, progress | `bands`, `contour`, `rays` | Real numbers from a real workout as the hero, not a model photo |
| meditation, journaling, habits | Soft gradients, sunsets | Calm, kindness | `arch`, `paper`, `editorial` | Flat paper shapes instead of gradients; fewer words |
| productivity, utilities | White, blue accent, checklists | Speed, order | `spotlight`, `blocks`, `grid` | A strong brand-colour set; one job per image |
| time-tracking, field-work, business | Blue dashboards, laptops | Reliable, simple for crews | `grid`, `contour`, `spotlight` | Show the worker's phone moment (clock in, on site), not the admin table |
| developer | Dark terminal look | Power, precision | `grid`, `editorial`, `spotlight` | Light, editorial treatment in a sea of dark sets |
| education, kids, parenting | Bright primaries, mascots | Fun, safe | `paper`, `scatter`, `blob` | Two or three colours used with restraint; real activities shown |
| games, events | Key art, logos, bursts | Excitement | `rays`, `scatter`, `bands` | Real gameplay screens framed boldly, with one line of text |
| social, dating | Gradient pinks, faces | Belonging | `blocks`, `scatter`, `blob` | Flat colour and strong type; fictional but believable profiles |
| food, delivery | Photos of dishes, red and yellow | Hunger, speed | `arch`, `rays`, `bands` | Let the app's own food photos carry it; quiet background |
| travel, maps, weather | Blue skies, photos | Possibility, orientation | `contour`, `paper`, `arch` | Contour or paper scenery tied to the trip, not stock photos |
| shopping, fashion | White, product grids | Desire, ease | `editorial`, `arch`, `blocks` | Cards without device frames; magazine layout |
| music, photo-video | Black, saturated artwork | Expression | `dots`, `blocks`, `spotlight` | Halftone print feel; one colour plus black |
| news, reading, writing | White, serif mastheads | Credibility, focus | `editorial`, `spotlight` | Folio numbers and eyebrows like a real publication |
| real-estate, home | Photos of interiors, teal | Trust, aspiration | `arch`, `editorial`, `spotlight` | Arch as a doorway motif |
| automotive | Black, chrome, cars | Performance | `bands`, `grid`, `contour` | Technical grid with one bold number |

If the app sits between categories, pass both to `direct.mjs`. If it sits in none, describe it with
three mood words and pass `--traits`.
