# Compositions

A composition is an answer to one question: **what should the eye land on first, and where does it
go next?** Pick the composition from what the slide has to say, never from what was used last.
The numbers below are starting points on the free canvas (`../../app-screenshot-maker/references/canvas.md`);
move them until the image is right.

Every recipe names **the biggest thing**. If you change the recipe, keep one thing clearly biggest.

## How to choose

| the slide has to say | use |
|---|---|
| "This is what the app is" (image 1) | Stage, Giant word, Character lead |
| "Look at this one control / number / result" | Close-up, Lifted piece, One number |
| "It does two things together" / "before and after" | Conversation, Split ground |
| "There is a lot in here" (library, templates, characters) | Overflow grid, Fan, Wall |
| "It is easy: one, two, three" | Sequence strip, Stair |
| "The finished thing leaves the app" (share, export, print) | Exit, Out of frame |
| "And more" (last image) | Shelf, Constellation |

## The archetypes

### 1. Stage
The device stands in a scene built from the app's own world; artwork stands **in front of** the
device edge, so the app spills into the image. **Biggest: the device and one piece of artwork
together.** Use for image 1 when the app owns artwork or strong content.

```json
{ "layout": "canvas", "bg": { "gradient": ["$night", "$dusk"], "angle": 175 }, "elements": [
  { "type": "shape", "shape": "circle", "x": 0.18, "y": 0.34, "w": 0.9, "fill": "$sun/35", "blur": 14 },
  { "type": "device", "screen": "editor", "x": 0.20, "y": 0.33, "w": 0.66, "rotate": 3, "shadow": "float" },
  { "type": "image", "src": "assets/character.png", "x": -0.08, "y": 0.52, "w": 0.62, "shadow": "soft" },
  { "type": "text", "role": "headline", "text": "Make *Gacha videos*\nin minutes", "x": 0.07, "y": 0.055, "w": 0.86, "size": 10.5, "align": "left" }
] }
```
Fails when the artwork hides the part of the screen the headline is about. Move the artwork to the
other side, or lower.

### 2. Giant word
One or two words fill the top half at a size that feels too big; the device rises from the bottom
and its top edge passes **behind or in front of** the word's descenders. **Biggest: the word.**
Use when the promise is a single strong word ("Animate.", "Budget.", "Sleep.").

```json
{ "type": "text", "role": "headline", "text": "*Animate*\nanything", "x": 0.05, "y": 0.05, "w": 0.9, "size": 19, "lineHeight": 0.92, "tracking": -0.02 },
{ "type": "device", "screen": "animations", "x": 0.14, "y": 0.40, "w": 0.72, "shadow": "deep" }
```
Fails with long headlines. Three words at most at this size.

### 3. Close-up
No whole phone. One part of the real screen, enlarged as a `shot` until it is wider than you think
it should be, slightly rotated, with a small whole device behind or beside it for context.
**Biggest: the crop.** Use for a tool panel, a chart, a total, a row of controls.

```json
{ "type": "device", "screen": "text", "x": 0.42, "y": 0.42, "w": 0.5, "opacity": 0.55, "rotate": 6 },
{ "type": "shot", "screen": "text", "crop": [0, 0.74, 1, 0.22], "x": -0.06, "y": 0.50, "w": 1.12, "radius": 5, "rotate": -4, "shadow": "deep" },
{ "type": "text", "role": "headline", "text": "80 fonts.\n*Every colour.*", "x": 0.08, "y": 0.07, "w": 0.84, "size": 10 }
```
Measure the crop on the full-size capture; never guess it.

### 4. Lifted piece
A whole device, and one element of its screen lifted out on a card, larger, overlapping the device
edge, with a deep shadow so it reads as nearer. **Biggest: the lifted card.** Never more than one
lifted piece; two is a collage.

### 5. Conversation
Two devices turned toward each other (`tilt.y` plus and minus), overlapping, different sizes: the
front one is the result, the back one the cause. **Biggest: the front device.** Use for list and
detail, edit and result, two roles.

```json
{ "type": "device", "screen": "characters", "x": -0.10, "y": 0.36, "w": 0.60, "tilt": { "y": 22 }, "shadow": "deep" },
{ "type": "device", "screen": "editor", "x": 0.38, "y": 0.28, "w": 0.66, "tilt": { "y": -14 }, "shadow": "float" }
```

### 6. Split ground
The canvas is cut into two fields of colour by a diagonal, a curve or a horizon; the device sits
across the cut. Words on one field, artwork or a crop on the other. **Biggest: the device, held by
the cut.** Use for contrast: before and after, day and night, plain and styled.

### 7. Overflow grid
A grid of the app's real pieces (characters, templates, covers, stickers), bigger than the canvas,
rotated a few degrees so it runs off all four edges; a device or a headline card sits on top.
**Biggest: the sense of quantity.** Use for "25 characters", "1000 templates", "every font".
Build the tiles from `shot` crops of the picker screen or from the app's artwork files.

```json
{ "type": "image", "src": "assets/character_3.png", "x": -0.05, "y": 0.30, "w": 0.34, "rotate": -6 },
{ "type": "image", "src": "assets/character_7.png", "x": 0.30, "y": 0.26, "w": 0.34, "rotate": -6 }
```
Keep the headline on a clean band; never lay words over the grid.

### 8. Fan
Three to five screens fanned like a hand of cards from one corner. **Biggest: the centre card.**
Use for variety across screens (themes, templates, modes). Not for image 1.

### 9. Sequence strip
A horizontal run of three `shot` cards with a line or arrows between them, crossing the canvas at
an angle; a short headline above. **Biggest: the strip.** Use for a flow: pick, edit, share.

### 10. Stair
Three devices of rising size stepping up from one corner to the other, each a step in the flow.
**Biggest: the last device.** Stronger than three equal devices in a row, which nobody can read.

### 11. One number
The headline is a number the screen proves, set enormous; the device is small and sits where the
number points. **Biggest: the number.** Only when the number is real and visible in the capture.

### 12. Character lead
A character or mascot the app owns is the largest thing on the canvas and holds, leans on or looks
at the device. **Biggest: the character.** Use when the app's identity is its artwork. The device
is still readable: at least 45% of the canvas width.

### 13. Exit
The device is at one edge, partly off the canvas; the finished thing (the exported video frame,
the invoice, the photo) is on a card leaving the screen toward the other edge, where the
destination waits (share targets cropped from the real share screen). **Biggest: the finished
thing.** Use for share, export, send.

### 14. Out of frame
The device is huge and cut by two edges, so only the part of the screen that matters is in the
image, at reading size. **Biggest: that part of the screen.** The honest alternative to a zoom.

### 15. Shelf (last image)
Small versions of four to six real screens standing on a drawn shelf or line, each with a
two-word label; a short closing headline. **Biggest: the headline.** Replaces the feature-pill
closer when there are good unused screens.

### 16. Constellation (last image)
The app icon large in the middle, real crops of features around it on cards at different depths.
**Biggest: the icon.** Use once, at the end, never as image 1.

## The row

Plan the whole row before composing any slide. A row that works:

```
1 Stage (loud, dark ground)
2 Overflow grid (bright ground, no whole device)
3 Close-up (quiet, one crop)
4 Conversation (wide, two devices)
5 Giant word (word-led)
6 Exit (device at the edge)
7 Shelf (closing)
```

Check the plan against these before you build:

- Neighbours differ in **ground** (dark, bright, light), in **what is biggest** (word, device, crop,
  artwork) and in **where the device sits** (centre, left edge, right edge, bottom, absent).
- The first three are the calmest and largest; complexity grows after them.
- Something physical continues across the row: the backdrop, a character who appears again doing
  the next thing, a line.
- The device is whole and upright at most twice in the set.

## Building blocks worth knowing

- **Depth in three layers**: ground (colour and large soft shapes), subject (device, crops),
  foreground (artwork or a card overlapping the subject). Two layers look flat.
- **Light**: one large blurred `shape` behind the subject in a lighter colour of the palette, and
  one shadow recipe. That is the whole lighting kit; it is enough.
- **The app's own shapes, large**: a speech bubble the size of the canvas behind the device, a
  timeline track as a band across the row, the app's card radius as the radius of every card.
- **Tilt**: `rotate` up to 8 degrees reads as energy; `tilt.y` up to 25 reads as depth. Past those
  the screen stops being readable. Tilt at most half the devices in a set.
- **Edges**: let one element leave the canvas on most slides. Images where everything keeps a
  polite margin look like slides in a deck.
