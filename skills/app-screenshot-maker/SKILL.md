---
name: app-screenshot-maker
description: Create App Store and Google Play listing screenshots end to end - run the app, capture real screens, take the app's own brand colour, write the captions, compose and export every required size, then check them. Use when the user asks for app store screenshots, Play Store screenshots, store listing images, a feature graphic, or "screenshots for iOS and Android".
---

# Store screenshots, end to end

You are producing listing images a shopper sees for two seconds in a store. Work through the six
stages in order. Do not ask the user things you can find in the project; ask only for what the
stages below mark **ask**.

Scripts live in `${CLAUDE_PLUGIN_ROOT}/scripts` (if that variable is not expanded, it is
`../../scripts` from this skill's folder). Call that folder `$S` below. Run `bash $S/setup.sh` once
per machine; it needs Node 20+ and uses the installed Chrome.

Work in a folder named `app-screenshots/` at the root of the user's app. Everything you create goes
there: `app-screenshots/screenshots.json`, `app-screenshots/captures/`, `app-screenshots/output/`.

## 1. Understand the app

Load the `app-analysis` skill and follow it: run the scan, read the start screen and main
navigation, write down who the app is for, the job, the core loop and the difference, and produce
the ranked screen plan in `app-screenshots/plan.md`. The plan decides what is captured; do not
capture whatever is easiest to reach.

Then load the `first-three` skill. The three highest-scoring moments open the set, and they get
half of the effort: most shoppers never see a fourth image.

**Ask** only if you cannot tell: which stores, which languages, and how to sign in to a demo account.
Screens with empty lists make bad screenshots. If the app needs data, use the project's seed or demo
mode, or ask for a demo login. Never use a real customer account, and never put real names, emails
or phone numbers in a capture.

## 2. Capture real screens

Load the `app-capture` skill and follow it. The output is one PNG per screen in
`captures/<family>/<locale>/<name>.png` where family is `iphone`, `ipad`, `android-phone`,
`android-tablet`. Use the same `<name>` for the same screen on every device.

If the app cannot be run on this machine (no Xcode, no emulator, build fails after a real attempt),
say so plainly and ask the user to drop raw screenshots into those folders. Do not fake screens,
and do not draw mock-ups of the app.

Look at every capture before moving on. Reject and redo any with a permission prompt, a keyboard,
a spinner, a debug banner, an empty state, or a status bar that is not clean.

## 3. Take the app's own colours

Load the `brand-theme` skill. Run `node $S/theme.mjs --project <app> --captures <one captures folder>`
and confirm the result against the app icon and two captures with your own eyes. The screenshots
must look like they belong to this app, so the brand colour, the font and the icon all come from the
project, never from a preset.

## 4. Write the captions

Load the `aso-copy` skill. Produce one headline (and optional sub line) per slide, ordered so the
first three carry the whole pitch. Run the store word check in that skill.

## 5. Decide the direction, then compose

Every app gets its own look. Before composing, hand the decision to the `design-director` agent
(pass it the plugin root, the app folder, the captures folder, the analysis and the theme result),
or, if agents are not available, load the `design-director` skill and do its steps yourself. It
shortlists art directions for this app, renders them side by side on a direction board, chooses by
looking, and writes `app-screenshots/design-brief.md`. Do not skip this and do not reuse a previous
app's settings.

Then load the `screenshot-design` skill and write `screenshots.json` (schema in
`references/config.md`) using the brief. Then:

```bash
node $S/render.mjs --config app-screenshots/screenshots.json --draft
```

Open `hook-<target>-<locale>.png` first and run the hook test from `first-three`; nothing else
matters until that passes. Then open each `sheet-<target>-<locale>.png` and judge the set as a row, then open at least the
first, one duo and the last full-size image per target. Fix and re-render until the review checklist
in `screenshot-design` passes. Then render everything:

```bash
node $S/render.mjs --config app-screenshots/screenshots.json
node $S/validate.mjs --out app-screenshots/output --config app-screenshots/screenshots.json
```

`validate.mjs` must exit 0. Load `store-specs` if it reports anything you do not understand.

## 6. Hand over

Tell the user, briefly:
- where the folders are, mapped to the upload slot each belongs to (`store-specs` has the map);
- the alternates for the first three (see `first-three`), which one you recommend, and that they can be
  tested with App Store product page optimisation or Play store listing experiments;
- anything you could not capture or had to leave out (Play takes 8, so slide 9+ are dropped there);
- that they can adjust copy, order, layout and colour in the local editor:
  `node $S/preview.mjs --config app-screenshots/screenshots.json` then open http://127.0.0.1:4517.

Be honest about results: screenshots change how many visitors install, which the user can measure
with Apple product page optimisation or Play store listing experiments. They do not move search
ranking by themselves. Never promise a ranking.
