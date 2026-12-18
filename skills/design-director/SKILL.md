---
name: design-director
description: Design an app's store screenshots the way a senior visual designer would - study the category's live listings, find one idea that belongs only to this app, build a visual system from the app's own screens and artwork, compose every slide by hand on the free canvas, then critique and redo until it would hold its own beside the best listing in the category. Use before composing store screenshots, and whenever a set looks templated, generic, flat, or "the same phone with a pattern behind it".
---

# Design director

You are the designer, not the operator of a template. A set made by choosing a layout, a theme and
a tone order is a template with a patch on it, and owners see that at once: the same phone in the
same place seven times, with the theme's little icons sprinkled around it. That set is a failure
here, even when every check passes.

The standard: **put the finished row beside the best listing in the category. If a stranger could
tell which one a studio made, it is not done.**

`$S` is `${CLAUDE_PLUGIN_ROOT}/scripts`. Read these before you start; they are the craft:

- `references/compositions.md` - how slides are composed: the archetypes, when each one earns its place, and the canvas recipe for each
- `references/critique.md` - the rubric you score your own work against, and the list of things that make a set look generated
- `references/visual-system.md` - colour, type, depth, light and shape decisions that make seven images one family
- `../app-screenshot-maker/references/canvas.md` - the free canvas: every element you can place
- `../app-screenshot-maker/references/field-notes.md` - what real owners rejected, in their words

`references/themes.md`, `directions.md`, `categories.md` and `ideas.md` describe the older presets.
They are raw material and a fallback for when the person asks for something plain. They are never
the design.

## 1. Study before you draw

A designer who has not looked at the shelf designs for nobody.

```bash
node $S/refs.mjs --term "<what a shopper types>" --term "<a second phrasing>" --id <this app's store id if it is live> --out app-screenshots/refs
node $S/assets.mjs --project <app folder> --out app-screenshots/assets
```

1. **Open every reference sheet.** For each listing note: what image 1 promises; how the device is
   treated (size, angle, whole or cropped, or no device at all); what the background is made of; how
   big the words are; what changes from image to image and what repeats.
2. Write two short lists in `app-screenshots/design-brief.md`:
   **the category's habits** (what almost all of them do) and **the gap** (what none of them do
   that would be true of this app). The set must respect the first enough to be recognised as the
   category and use the second to be remembered.
3. **Open the app's own artwork** that `assets.mjs` found, and every capture at full size. List the
   raw material you actually have: characters, illustrations, photos, a strong colour pair, a
   distinctive control, a number, a shape that repeats in the UI. A set is built out of the app
   first; you draw new things only for what the app does not already own.
4. If the app is live, open its current listing too. The owner has lived with it: keep what it gets
   right, and know what you are replacing.

If the network is not available, say so in the brief and work from the captures and the category
notes in `references/categories.md`. Do not skip the artwork step.

## 2. One idea for the set

Before any layout, write **the concept in one sentence that could not be said about another app**:

- "The characters walk out of the phone and across the row: the app is a stage."
- "Every image is one page of a receipt that gets longer: the app adds your day up."
- "The map line runs through all seven images and each feature is a stop on the route."

Weak concepts name a style ("playful cartoon", "clean and modern", "dark with brand colour"). A
style is not an idea. Test: cover the app name; could a competitor use this sentence unchanged?
Then it is not the concept yet.

Write **three** different concepts, each with a thumbnail description of slides 1 to 3, and choose.
The first idea is usually the one everybody has.

## 3. The visual system

Decide these once, write them in the brief, then obey them on every slide
(`references/visual-system.md` has the method for each):

| decision | what to fix |
|---|---|
| Palette | Four to six named colours in `theme.palette`, **taken from the app's screens and artwork**, with a role each: ground, second ground, accent, light, ink. The brand colour is the accent, rarely the ground. |
| Type | One family, two weights, three sizes (headline, support, label). A display face only if the app has that voice. Where the words sit, and how they are aligned, as a rule with planned exceptions. |
| Device | How the phone is drawn in this set: finish, shadow, the angles you allow, how much of it may leave the canvas. |
| Depth and light | Where the light comes from; what is in front of the device and what is behind it; one shadow recipe. |
| Shape language | One family of shapes that comes from the app (its corner radius, its bubbles, its tracks, its cards), used at large scale. Not icons. |
| The through-line | What physically continues from one image to the next: `theme.backdrop`, a character sequence, a line, a horizon. |

## 4. Compose every slide

Each slide gets its own composition from `references/compositions.md`, chosen for **what that slide
has to say**, then drawn on the canvas (`layout: "canvas"`).

Rules of the row:

- **No composition twice in a row, and none more than twice in the set.** The renderer warns when
  three slides hold the device in the same place; treat it as an error.
- **One thing is biggest.** On every slide decide what the eye lands on first: the words, the
  screen, a crop of the screen, or a piece of artwork. Make it clearly largest. Slides where
  everything is medium-sized are the mark of a template.
- **The real screen is on every slide** and can be read, but it does not have to be a whole phone
  standing upright in the middle. A tilted device, a device cut by an edge, a large crop on a card,
  two devices in conversation: all show the real app.
- **Break the frame.** Let artwork overlap the device edge, let a device leave the canvas, let a
  shape pass behind the words. Flat layers that never touch look assembled, not designed.
- **Scale with courage.** A headline may be a third of the image. A character may be taller than
  the phone. A crop may be wider than the canvas.
- **Vary the rhythm**: alternate wide and tight, loud and quiet, device-led and word-led. Plan the
  row as a sequence in the brief before composing: `1 loud hero | 2 quiet close-up | 3 wide pair | ...`.
- **Decoration must mean something.** Every shape is either part of the scene, part of the app's
  shape language, or carrying light. If you cannot say which, delete it. A scatter of small icons
  around a phone is forbidden.

Write the row plan, then build slides 1 to 3 first.

## 5. Look, critique, redo

Design happens in this loop, not in the first render.

```bash
node $S/render.mjs --config app-screenshots/screenshots.json --draft
```

1. Open the hook image and the sheet, then **each slide at full size**. Never judge from the sheet alone.
2. Score the set with `references/critique.md`. Write the scores and the three worst problems in
   the brief. Be the art director who did not make it.
3. Fix the worst problem first. Re-render. Look again.
4. **At least three rounds**, and continue until no item scores under 4 and you would sign it.
   Typical fixes in round two and three: something is too small; two slides are still twins; the
   palette has one colour too many; a headline sits on a busy area; the device has no shadow so it
   floats; the set has no dark-to-light rhythm.
5. When the person is present, show slides 1 to 3 before building the rest, and wait for their pick.

Keep the versions: a different concept is a different config (`screenshots-<name>.json`,
`--out output-<name>`), never an overwrite of a set the person has seen.

## 6. The brief

`app-screenshots/design-brief.md` holds, in this order: the category's habits and the gap; the raw
material from the app; the three concepts and the one chosen, with the reason; the visual system;
the row plan (one line per slide: composition, what is biggest, what it says); the critique scores
of each round; what is still weak, said plainly.

## Honest limits, kept

- Every image shows the real app. Crops and cut-outs come from real captures or from artwork the
  app ships. Nothing invented is presented as a screen, and nothing covers the part of a screen a
  headline talks about.
- Artwork that is a known character or brand is used only when the owner confirms the right to
  show it in a listing.
- No fake badges, awards, ratings, review quotes or press logos. No other platform's hardware.
- Words stay readable: clean ground behind text, enough contrast, large at search-result size.
- Read `field-notes.md`: when an owner says "too loud", "too plain" or "why is the phone cut",
  change that and only that.
