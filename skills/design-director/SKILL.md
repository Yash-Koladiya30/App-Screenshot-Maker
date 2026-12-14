---
name: design-director
description: Decide the visual direction of an app's store screenshots so the set fits that app instead of following one fixed pattern - picks an art direction (cut paper, colour blocks, contour lines, blueprint grid, editorial, a wall of the app's own content and more), tone sequence, type treatment and device treatment from the app's category, audience, brand and UI, then confirms the choice on a rendered direction board. Use before composing store screenshots, or when a set looks generic, templated or the same as other apps.
---

# Design director

Two apps should never leave this tool looking like siblings. The direction is decided per app, from
evidence, and confirmed by looking at rendered candidates. Never reuse the last app's choices, and
never default to `spotlight` with dark, brand, light because it is first in the list.

`$S` is `${CLAUDE_PLUGIN_ROOT}/scripts`. Knowledge lives beside this file:
- `references/themes.md` - subject themes (a road for a car app, a plate for a diet app): how to find one among the 119 ready ones, and how to create and save a new one when none fits
- `references/directions.md` - the thirteen art directions, what each says, when it fails
- `references/ideas.md` - a bank of screenshot ideas and how to build each one
- `references/categories.md` - what shoppers expect in each app category, and how to stand apart

Read all three before deciding.

## 1. Read the app's character

From `app-analysis`, `brand-theme` and the captures, write down:

| question | where to look |
|---|---|
| Category and audience | the analysis: who installs it, what job |
| Mood words (pick 3) from: calm, energetic, playful, serious, technical, premium, friendly, outdoors, creative, craft, data, minimal, bold, kids, trust, fast, social, editorial, utility, wellbeing | onboarding copy, tone of button labels, the icon |
| UI character | captures: light or dark, dense or airy, rounded or sharp, colourful or restrained, photos or data |
| Brand colour | hue, and how saturated (`theme.mjs`) |
| What competitors do | the category's usual look (`references/categories.md`); if you can search the store, look at the top five |

## 2. Shortlist: subject first, then direction

There are no fixed boundaries. The best set shows **what the app is about** in its background, so
look for a subject theme first:

```bash
node $S/direct.mjs --category <one or two> --about "<what the app does, in plain words>" --traits <your 3 mood words> --saturation <0..1>
```

It returns matching **themes** (ready pictures of a subject, with the idea behind each) and the
ranked plain **directions**, with reasons. Then:

1. If a theme's picture is true of this app, shortlist it.
2. If none is, **make a new theme for this app** (`references/themes.md`, "Make a new theme") and
   save it to the knowledge base with `themes.mjs add`. This is the normal path for any app with a
   specific subject, not a last resort.
3. Always put one plain direction on the shortlist too, so the comparison includes a quiet option.

Adjust by judgment:
- If the app's content is visual (templates, photos, products, covers, recipes), put `wall` on the
  shortlist with `theme.wall.tiles` cropped from real captures, on light tones with whole devices.
  It shows the subject with nothing invented, and it is the usual answer to "too plain" and to "too loud".
- If the app's UI is already busy or colourful, prefer a quiet theme or plain direction; the screen is the art.
- If the UI is plain (lists, forms, numbers), a richer theme gives the set its character.
- If every competitor uses the same look, the option that still fits the mood but differs is worth a place.
- A choice must be explainable in one sentence that mentions this app: "a clock face, because the
  app counts hours on site". If the sentence would fit any app, pick again.

## 3. Look before deciding

The board is rendered from `app-screenshots/screenshots.json`, so that file must exist first with
at least the first three slides (screens and captions). If it does not, write that draft now.

```bash
node $S/render.mjs --config app-screenshots/screenshots.json --board <theme or direction>,<b>,<c>
```

Open `output/directions-<target>.png`: the first three screenshots in each candidate. Choose on
these questions, in order:

1. In which one is the **app screen** still the first thing you see?
2. Which one could only belong to this app?
3. Which headline is easiest to read?
4. Which would stand out beside the category's usual look?

If none is right, change the shortlist or the tones and render the board again. Do not settle.

When the person is present, show them the board and let them pick before you render the whole set;
rebuilding eight slides four times costs far more than one question. The board should always carry
one light, quiet candidate (light tint tones, dark text, one accent), even for an app whose UI is
dark and bold: owners often choose the loud screen in the calm frame. If you can, show one
candidate with whole devices (`fit: "full"`), since many owners read a cropped device as a mistake.

## 4. Set the whole direction, not just the background

| decision | options | guide |
|---|---|---|
| `theme.style` | the chosen theme id or plain direction | from steps 2 and 3. The person can change it later in the editor's Theme box, or go back to `spotlight`, the plain default |
| `theme.type` | `bold`, `calm`, `caps`, `serif` | match the app's voice: bold for confident utility, calm for wellbeing, caps for sport and tech, serif for editorial and premium |
| `theme.align` | `left`, `center` | left reads as editorial and modern; centre as classic and balanced. Centre suits `arch`, `rays`, `paper` |
| tone sequence | `dark`, `light`, `tint`, `brand` per slide | This is the one place tone order is decided. In priority order: (1) no two neighbours alike; (2) a `brand` or `tint` slide in position 1 or 2, because `dark` and `light` each vanish on one of the store's backgrounds; (3) position 1 should contrast with the app's own UI (light UI: `brand` or `dark`); (4) `brand` for at most a third; (5) the tones listed for a direction in `directions.md` are a starting palette, not a quota |
| `theme.frame` | `device`, `none` | `none` (screens as cards) suits editorial and minimal sets and avoids device imagery |
| `theme.finish` | `dark`, `light` | light bodies on dark or brand slides for a softer look |
| `theme.deviceScale` | 0.8 to 1 | smaller shows more art; never so small that the screen stops being readable |
| per-slide `eyebrow` | short label | use with `editorial` and `grid` ("01 Schedule"); skip for playful directions |
| layouts and ideas | `references/ideas.md` | pick two or three ideas that suit the content, not all of them |
| closing slide | `variant`: `fan`, `tiles`, `checklist`, `orbit`, `badge`, `pills` | decide it deliberately for this app (see `screenshot-design`, "The closing slide"); prefer `fan` when there are good unused screens |
| `theme.seed` | any number | changes the shapes if a composition is unlucky (a piece over a face, a line through the headline) |

## 5. Write the brief

Save `app-screenshots/design-brief.md` with: the three mood words, the chosen direction and the
one-sentence reason, the two rejected candidates and why, the type and tone decisions, and the
ideas from the bank you will use on which slide. Then compose.

## Non-negotiable

- The app's real screen stays the subject. Art supports it and never covers the part a headline talks about.
- Colours come only from the app's brand. Art uses shades derived from it.
- One theme or direction per set. Do not mix `paper` slides with `grid` slides.
- Subject art must be true of the app and free of trademarks (no car makes, team crests, characters or logos).
- No sparkle icons, emoji, purple or rainbow gradients, glass panels, 3D floating phones, fake badges or watermarks.
