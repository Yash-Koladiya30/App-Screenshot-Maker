# The visual system

Seven images become one family through a few decisions made once and kept. Make them before
composing; write them in the brief; break one only on purpose.

## Palette: from the app, with roles

1. Open the captures and the app's artwork. Pick the colours that are **already there**: the UI's
   ground, its accent, the dominant colours of its content (a sky, a skin of the product, a chart).
   `theme.mjs` reports the measured colours; confirm by eye.
2. Name four to six of them in `theme.palette` and give each one job:

| role | job | note |
|---|---|---|
| ground | most backgrounds | Usually the UI's own ground or a deeper shade of it, so the device belongs in the image |
| second ground | the contrasting slides | A light or bright colour from the app's content, for rhythm |
| accent | one word per headline, one object per slide | The brand colour. Small areas. If it floods the slide it stops being an accent |
| light | glows, highlights, the lit side of shapes | A pale tint of the content's warmest colour |
| ink | text on light grounds | The darkest ground, never pure black |
| extra | one surprise colour, used at most twice in the set | Taken from the artwork, not invented |

3. Test: put the colours side by side as swatches. If one fights, it does not come from the app;
   remove it. A set that uses only the brand colour and a neutral is thin; a set with eight colours
   is noise.
4. Grounds vary across the row (dark, bright, light), but every ground is in the palette.
   Gradients are allowed when both ends are palette colours and the change is slow; a gradient is a
   way to carry light, not a decoration.

## Type: few sizes, big jumps

- One family for everything: the app's own, when it ships one. A second, display face only for the
  headline, and only if the app's voice asks for it (a game, a kids app, a fashion app). Pick from
  the font gallery (`fonts/library.json`) by voice, not by habit.
- Three sizes with large steps between them: headline 9 to 12 units (up to 20 for a Giant word),
  support 4.5 to 5.5, label 3 to 3.6. Sizes that are close to each other look undecided.
- Two weights: heavy for headlines, medium for support.
- Line breaks follow the sense: break before the phrase that carries the meaning, and put the
  accent on that phrase. Never leave one short word alone on a line.
- Tight line height for big type (0.92 to 1.02) and slightly negative tracking; loose for small type.
- Alignment is a rule with planned exceptions: for example left on device-led slides, centred on
  word-led ones. Not left on one slide and centred on the next by accident.
- The words have a home that moves: top-left, bottom, beside a tilted device. A headline in the same
  top band on all seven slides is half of what makes a set look templated.

## Device: one way of drawing it

- Finish: dark body on light grounds and mid grounds; light body only when the whole set is dark.
- Shadow: choose one recipe and keep it (`float` under upright devices on a ground, `deep` for
  tilted ones). A device with no shadow is a sticker.
- Angles: decide the set's range (for example rotate -6 to 6, tilt.y -22 to 22) and stay in it.
- Size: the device changes size between slides on purpose: large when the screen is the point,
  smaller when a crop or a word is. The screen stays readable wherever a headline refers to it.

## Depth and light

- Decide where the light is (top-left is the convention). Shadows fall away from it; the glow
  shape sits on its side.
- Three layers on most slides: ground, subject, foreground. The foreground element overlaps the
  subject and has the stronger shadow.
- One blurred light shape behind the subject per slide. Not three.

## Shape language: from the app, at scale

Find the shape the app repeats and make it the set's shape:

| the app has | the set uses |
|---|---|
| speech bubbles, chat | one huge bubble as a ground shape; bubble corners on every card |
| a timeline, tracks | long rounded bands crossing the row |
| cards with a large radius | that radius on every crop and panel |
| a map, routes | a single line travelling through the row |
| circles: avatars, timers, rings | large rings and discs |
| charts | bars or a curve as the horizon of the backdrop |
| sharp, technical UI | straight cuts and diagonals, no blobs |

Use it **large and few**: one or two big shapes per slide. Many small shapes are the scatter the
critique forbids.

## The through-line

Choose one thing that physically continues across images and put it in `theme.backdrop`, or carry
it by repetition:

- a horizon, a ground line, a hill, a ribbon, a route, a shelf;
- a character who does the next thing on each slide;
- a colour field that slides from the left of one image onto the right of the next.

Check it on the sheet: the row should read as one wide picture cut into panels, not seven posters.

## What stays out

Emoji, sparkle icons, glassy panels, neon outlines, stock 3D blobs, rainbow gradients, fake window
chrome, drop caps, confetti. Not because they are forbidden by rule, but because they are what a
tool adds when it has no idea. If you want one, find the reason in the app first.
