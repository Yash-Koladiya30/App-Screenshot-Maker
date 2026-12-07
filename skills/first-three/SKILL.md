---
name: first-three
description: Make the first three store screenshots carry the whole pitch - the hook. Covers what each of the three must say, how to choose their screens, how to write and test their headlines at search-result size, and how to produce alternates for App Store product page optimisation and Play listing experiments. Use when planning, writing or reviewing the opening screenshots of an App Store or Google Play listing.
---

# The first three

On an iPhone the search results show the first one to three screenshots under the app's name, and
most people decide there. Few swipe further: in published test data only about one visitor in nine
reaches the fifth image. So the first three are not the start of the set. For most shoppers they
are the set. Spend half of the design effort here.

## The job of each

Read as one sentence across the row: **what it is, why it works, why this one.**

| # | job | must answer | screen to use |
|---|---|---|---|
| 1 | **The promise** | "What does this do for me?" | The single screen that best shows the result of using the app, in its best state |
| 2 | **The proof** | "How does it do that?" | The core action or core view, the thing done every day |
| 3 | **The difference** | "Why this one and not the others?" | The feature rivals lack, or the outcome they cannot show |

Someone who sees only image 1 should know the category and the benefit. Someone who sees all three
should have no reason left to look at a competitor.

## Choose the three screens

From the `app-analysis` plan, the first three are the rows with the highest Core, Proof and
Different scores. Then apply these, in order:

1. **Outcome over mechanism.** Show the finished timesheet, not the form that makes it.
2. **One dominant element per screen.** A big number, a clear status, a full chart. If the capture
   has no dominant element, capture a different state of that screen.
3. **Recognisable at 114 points wide.** That is the width of one thumbnail in search results. Dense
   tables and long forms turn to grey mush; cards, large numbers and bold lists survive.
4. **Different from each other.** Three list screens in a row read as one image. Vary the shape:
   for example a dashboard, a calendar, a camera or map view.
5. **The top of the screen matters most.** The device runs off the bottom of the image, so the
   proof must sit in the upper two thirds of the capture.

## Write the three headlines

- Headline 1 states the benefit with the main search phrase in it. A stranger should be able to
  name the app's category from it alone. "Clock in. Get paid right." passes; "Welcome to the future
  of work" fails.
- Headline 2 names the core action in the user's words.
- Headline 3 names the difference concretely. A number or a noun beats an adjective.
- Two lines, at most seven words in total, at most five words on a line.
- No sub line is needed on these three if the headline is complete. If you add one, it must add a
  fact, not repeat the headline.
- The three must not share a sentence shape. Not three "Verb your noun" lines.
- Say each aloud to an imagined person who has never heard of the app. If they would ask "meaning
  what?", rewrite.

## Design the three

- Use `hero` for image 1 so the icon and name tie the image to the search result above it.
- Give the three different tones so each reads as its own panel. Check the hook preview on both
  backgrounds: a `dark` image disappears into the store's dark mode and a `light` one into light
  mode. A `brand` or `tint` tone holds its edge on both; use one of them in position 1 or 2.
- Mark the two or three words that carry the meaning with `*...*`.
- A `duo` with `bleed: true` at position 2 or 3 pulls the eye across the row. Use it only if both
  screens are strong; a weak second screen dilutes the hook.
- No `list` layout, no callout clutter (one `zoom` on the part the headline names is fine, and helps it read at search size), no tilt in the first three. Calm and large. (A `list` slide with no device is fine as the
  last image of the set, and only there.)

## Test the hook (required)

`render.mjs` writes `hook-<target>-<locale>.png`: the first three at search-result size on a light
and a dark background, with the icon and name above. Open it and answer honestly:

- [ ] Covering images 2 and 3: does image 1 alone tell what the app is?
- [ ] Can every headline be read at this size without effort?
- [ ] Can you tell what each screen shows, or is it grey texture?
- [ ] Do the three look like three different things?
- [ ] Is each image's edge visible on both the light and the dark background?
- [ ] Would this row stop your thumb next to a competitor's?

`render.mjs` also warns when a first-three headline shrinks, runs past two lines or seven words,
falls under about 9pt at thumbnail size, repeats its neighbour's tone, or uses a feature list.
Treat those warnings as failures here, not advice. Fix and re-render until the list above is all yes.

## Give the user alternates to test

The stores let the owner measure this instead of guessing: App Store product page optimisation
takes up to three treatments, and Play store listing experiments compare variants. So do not hand
over one guess.

1. Write two alternates for the first three that differ in **one** thing each, for example:
   - B: a different promise angle (time saved instead of accuracy);
   - C: a different image 1 screen.
2. Save each as its own config and render it apart:
   ```bash
   cp app-screenshots/screenshots.json app-screenshots/screenshots.b.json   # edit the first three slides
   node ${CLAUDE_PLUGIN_ROOT}/scripts/render.mjs --config app-screenshots/screenshots.b.json --out output-b
   ```
3. Tell the user which is your pick and why, and that the others are ready to upload as test treatments.

If the app serves two audiences (for example workers and managers), also offer a second ordering
that leads with the other audience. Apple's custom product pages and Play's custom store listings
exist for exactly this, and each can be pointed at different search terms or ads.
