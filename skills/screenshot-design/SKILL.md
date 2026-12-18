---
name: screenshot-design
description: Design rules and review checklist for App Store and Google Play screenshots and feature graphics - layout, type, colour, device frames, set rhythm, and what makes a set look generated. Use when composing or reviewing store screenshots, writing screenshots.json, or judging a rendered set.
---

# Designing the set

A set is read in a horizontal row at thumbnail size, in under two seconds, mostly the first three
images. Design the row first and each image second. The app's real screen is the hero; everything
else exists to make it readable and to say one thing about it.

The set is designed per app by the `design-director` skill or agent: a concept, a visual system,
and a different composition for every slide on the free canvas
(`../app-screenshot-maker/references/canvas.md`). This skill holds the rules that every set obeys,
the fixed layouts used for a first draft or a deliberately plain set, and the review checklist.

**A fixed layout repeated down the row with a theme's icons around the phone is a draft, not a
design.** Do not hand it over as finished.

When a set or a background object looks generated and you cannot say why, read
`references/craft.md`: it lists the tells and what a designer would have done instead, and the
rules every subject object must follow.

## Hard rules

1. **The app's own identity only.** Brand colour, font and icon come from the project
   (`brand-theme`). The rest of the palette is taken from the app too: its screens, its artwork, its
   content (`design-director/references/visual-system.md`). No palette borrowed from a preset or
   another app.
2. **Real screens only.** Every device shows an unedited capture from the running app. No drawn UI,
   no stock mock-ups, no invented data. Crops and lifted pieces are cut from the same real captures;
   artwork placed around them is artwork the app ships.
3. **Nothing that marks it as machine-made or as a template.** Do not add:
   - sparkle, star-burst, magic-wand or robot icons; emoji of any kind;
   - gradients whose colours do not come from the app (the stock purple-to-blue, pink-to-orange and
     mesh gradients), glass cards, neon outlines;
   - phones tilted so far that the screen cannot be read, confetti, arrows scribbled by hand,
     sticker badges, and **small icons or stickers scattered around a device**;
   - "AI-powered" labels unless the feature on that screen is literally that;
   - watermarks, "made with" marks, laurel wreaths, star ratings, award or ranking badges,
     download counts, press logos;
   - the same centred headline over the same centred phone on a different pastel for every slide.
   The renderer adds no mark of its own. Keep it that way.
4. **One idea per image.** One headline, at most one supporting line, one focal screen.
5. **Text is short and large.** Headline two lines, three at most. If the renderer reports a text
   scale under 0.75, shorten the words; do not accept the shrink. Google asks that taglines take no
   more than 20% of the image and that there is no small text.
6. **A family, not a fence.** The slides share one palette, one type system, one way of drawing
   the device and one shape language, and something continues across the row. Inside that system
   every slide has its own composition: the device moves, changes size, tilts, leaves the canvas or
   gives way to a large crop. The same device in the same place three times is a defect, and the
   renderer reports it.
7. **Generic devices.** The frame is a plain slab with no maker-specific details. Do not add a
   notch or island to it, do not name a device. On an iOS set never show Android hardware, and the
   other way round.

## Layouts

For a designed set use `layout: "canvas"` on every slide and compose it by hand
(`design-director/references/compositions.md`). The fixed layouts below are for the first draft,
for a set the person asked to keep plain, and as a known-good fallback.

| layout | use it for |
|---|---|
| `hero` | Slide 1. Icon and name, the promise, the single best screen. |
| `device-bottom` | The default. Headline on top, device rising from the bottom edge. |
| `device-top` | A change of rhythm once or twice per set, and for screens whose important part is at the top. |
| `duo` | Two related screens (list and detail, kiosk and PIN). Add `bleed: true` once per set to let the back device continue onto the next slide, which pulls the eye along the row. Not on the last slide. |
| `list` | Last slide only: the closing image. Choose its form with `variant` (see below). Stores want most images to show the app in use, so never more than one of these. |

### The closing slide

The last image must not be the same pills for every app. Pick the form that fits this app and its theme:

| `variant` | what it is | choose it when |
|---|---|---|
| `fan` | Three to five **real screens** fanned like a hand of cards, with a few pills above | The app has several good screens you could not fit earlier. The strongest closer, because it shows more app. Give it `screens` |
| `tiles` | A grid of feature tiles, each with a subject icon | Six to eight extra features of equal weight; friendly and paper themes |
| `checklist` | A ruled list with ticks, large type | Serious, technical and editorial themes; features that read as reassurance ("Works offline") |
| `orbit` | The app icon in the centre with features on a ring around it | The app is a hub that connects things; clock, ring and target themes |
| `badge` | Large app icon and name over the theme's scene, a few pills | A calm, brand-led finish; premium and wellbeing themes |
| `pills` | Plain pills | Only when the set is deliberately minimal |

Rules: six to eight features at most, two or three words each, all true and all different from what
earlier slides showed. Check the icon matched to each feature; set `icon` when the automatic one is
wrong or generic. The theme's scene and objects still appear, kept low so they do not touch the list.

**Zoom** highlights the one part of a screen the headline is about (a total, a status card, a chart):
`"zoom": { "area": [x, y, w, h] }`. The area is enlarged over its own place on the device and runs a
little past the device edges, so it reads at thumbnail size. To find the area, open the capture and
measure the part as fractions of the image (left, top, width, height); cut on the card's own edges so
no half-rows show. Rules: zoom what the headline says, one zoom per image (two at most), not on every
image of a set (two or three in a set of eight), and check each device type because layouts differ
(`area` can be given per target). Use `callouts` only when the enlarged piece must sit somewhere
other than over its source; keep those off the headline. Two at most per slide.

## Rhythm across the row

- Alternate tones so neighbours differ: for example dark, brand, light, dark, brand, dark, tint, dark.
  Start with the tone that contrasts most with the app's UI (light UI on a dark slide, and the reverse).
- Use `brand` tone for at most a third of the slides; a row of pure brand colour is tiring.
- Put `device-top` and `duo` slides apart from each other.
- Mark one or two words per headline with `*...*` for the accent colour. Not whole headlines, not every slide the same position.
- If the app has a dark mode, one slide may show it (Apple suggests this). Capture it for real.

## Picking the screen for each slide

- Choose the state that shows value: a running timer, a filled week, a finished total. Not the empty
  first-run state, a login, a settings page or a splash (Apple rejects sets made of those).
- The part of the screen that proves the headline must be in the visible upper two thirds, since the
  bottom of the device runs off the canvas. If it is lower, use `device-top` or `fit: "full"`.
- Data must look like a real working day: plausible names, amounts and times; no "test", "asdf",
  lorem ipsum, 0.00 totals or error toasts.

- **No large blank area inside the device.** An editor with an empty canvas, a list with two rows or a
  dark preview leaves a hole the owner sees at once. Capture a fuller state; if the screen really is
  like that, cover the blank part (and only the blank part) with one to three `callouts` cropped from
  real captures of that feature, staggered, tilted a few degrees.
- Measure every `zoom` and `callouts` area on the full-size capture, by pixels, not by eye from a
  scaled preview. Render the crop alone and look at it before placing it.

## When the person pushes back

Owners describe the symptom, not the cause. `../app-screenshot-maker/references/field-notes.md` has
the table; the short form:

- "Plain", "just a colour", "just a gradient": the background has no subject. Give it one that is
  true of the app. For media and template apps, a faded wall of the app's own content works best:
  `"style": "wall"` with `theme.wall.tiles` (`design-director/references/directions.md`).
- "Too dark", "weird", "funky": too many loud things. Take away: light tint tones with dark text,
  one accent, upright devices, tone-on-tone art, sentence case. Do not add different decoration.
- "The phone is cut": use `fit: "full"` on every slide with a smaller `deviceScale`. Do not defend
  the crop.
- "Another design": a new version beside the old one, never over it.

## Product page header (App Store)

A different job from screenshots: one idea, one short phrase, seen above everything else.

- **The phrase**: two short lines, five words or fewer if you can. It should add to the picture, not
  describe the app again; the store already shows the app's name and icon beside it, so leave the
  lockup off.
- **Inside the safe area only.** The renderer centres and shrinks the phrase to fit. If it reports
  that the text does not fit, shorten the words.
- **Outside the safe area is background**: a composed scene, never a phrase over plain colour.
  No text, no feature labels, nothing that matters if it is cropped away.
- **Strict header rules** (owners rejected the plain version twice: "there is no design in it",
  "it is only plain and simple"):
  1. Use `design: "scene"` (the default). `columns` is kept for old configs only.
  2. Each side carries a real screen in a phone (`screens`, first two) and, when the owner has a
     photo they hold the rights to, a person cut-out (`people`, PNG with transparency).
  3. Add two or three `pieces` per side that are true of the app: `voice` for speech, `palette`
     for colour options, `align` for layout, `progress` for playback, `social` only for apps that
     share to social networks, `reactions` only for social or video apps. Never decorate with
     pieces the app does not have.
  4. `strip: "timeline"` for video and audio apps; `screens` (default) for everything else.
  5. The headline marks its key word with `*...*`; the default caption box (`accent: "box"`)
     makes it read like a subtitle. Two lines, five words or fewer if you can.
  6. `render.mjs` warns when the header is plain, when its words are in one language only, and
     when it had to move a piece. Treat each warning as unfinished work.
  7. Check all three sheets **and one right-to-left and one CJK language**: taller scripts and
     mirrored text are where boxes and pieces collide.
- Open `sheet-app-store-header-<locale>.png` and `sheet-app-store-universal-<locale>.png` (and `sheet-app-store-search-<locale>.png`): the safe
  area is outlined. Check that nothing important sits outside it and that the phrase reads at a glance.
- No prices, URLs, awards, other platforms' logos or claims you cannot prove.

## Feature graphic (Play, 1024x500)

Promise on the left, one or two screens on the right, brand colour present. Keep the important
parts away from the edges (Play crops it in places). Google's guidance is to avoid device imagery
here; if the user wants to follow that strictly set `"frame": "none"` so screens show as plain cards.

## Review checklist (do this on the rendered files, with your eyes)

Open the sheet for each target, then full-size images.

- [ ] Squint at the sheet: can you read every headline? Does the row have rhythm, not sameness?
- [ ] First three images alone tell what the app is and why to install it.
- [ ] No headline is cut, overlaps a device, or shrank below 0.75 (see `report.json`).
- [ ] No device hides the part of the screen its headline talks about.
- [ ] No neighbour's bleeding device covers text on the next slide.
- [ ] No art (dots, rings, frames, outline words, objects) behind or touching the headline, sub line or label.
- [ ] No large blank area inside any device.
- [ ] If the person asked for whole devices, every device is whole on every slide and size.
- [ ] Status bars are clean and the same on every capture: 9:41, full signal, full battery.
- [ ] No permission prompts, keyboards, spinners, debug banners, placeholder or personal data.
- [ ] Accent text has enough contrast on every tone (the renderer adjusts it; check it still looks like the brand).
- [ ] Tablet sets use tablet captures, not stretched phone captures.
- [ ] Nothing from the "machine-made" list above is present.
- [ ] Background objects pass the craft check in `references/craft.md`: one pen, one light, three
      sizes, grouped, true to the subject, never over the app's interface.
- [ ] `validate.mjs` exits 0.
- [ ] The set scores 4 or more on every line of `design-director/references/critique.md`, and
      nothing on its kill list is present. A set that only passes the checks above is not finished.

When something fails, change the config and render again. Do not ship a set you have not looked at.
