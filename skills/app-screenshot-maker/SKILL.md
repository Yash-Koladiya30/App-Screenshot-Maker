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

Read `references/field-notes.md` before the first render: it records what real owners rejected and
why (blank areas in a capture, plain backgrounds, sets that were too loud, cropped devices), and how
to capture old native iOS apps that have no UI tests.

## 1. Understand the app

Load the `app-analysis` skill and follow it: run the scan, read the start screen and main
navigation, write down who the app is for, the job, the core loop and the difference, and produce
the ranked screen plan in `app-screenshots/plan.md`. The plan decides what is captured; do not
capture whatever is easiest to reach.

Then load the `first-three` skill. The three highest-scoring moments open the set, and they get
half of the effort: most shoppers never see a fourth image.

**Languages.** Run `node $S/languages.mjs --project <app> --detect`. If the app has more than one
language, or the person asked for several, load the `localization` skill: it opens a page in their
browser where they tick the languages they want, and gives you their answer. Do not pick languages
for them and do not skip languages the project has without asking.

**Ask** only if you cannot tell: which stores, and how to sign in to a demo account.
Screens with empty lists make bad screenshots. If the app needs data, use the project's seed or demo
mode, or ask for a demo login. Never use a real customer account, and never put real names, emails
or phone numbers in a capture.

## 2. Capture real screens

First load the `clean-capture` skill: scan for ads, upgrade banners, debug ribbons and popups, and get
the app into a clean state. If that needs a code change, it is temporary, made only through `temp.mjs`,
and restored as soon as capturing ends.

Then load the `app-capture` skill and follow it. The output is one PNG per screen in
`captures/<family>/<locale>/<name>.png` where family is `iphone`, `ipad`, `android-phone`,
`android-tablet`. Use the same `<name>` for the same screen on every device.

If the app cannot be run on this machine (no Xcode, no emulator, build fails after a real attempt),
say so plainly and ask the user to drop raw screenshots into those folders. Do not fake screens,
and do not draw mock-ups of the app.

Look at every capture before moving on. Reject and redo any with a permission prompt, a keyboard,
a spinner, a debug banner, an empty state, or a status bar that is not clean.

### Bring your own screenshots

When the person supplies screenshots, or the app cannot be run here, skip `app-capture`:

1. Look at every image and name it after what it shows (`home.png`, `schedule.png`).
2. Check the pixel size to learn the device family: about 1320x2868 or 1290x2796 is `iphone`,
   2064x2752 is `ipad`, 1080x2400 is `android-phone`, 1600x2560 is `android-tablet`. Put each image in
   `app-screenshots/captures/<family>/<locale>/`.
3. Apply the same quality bar as a capture: reject images with prompts, keyboards, debug banners or
   silly data, and tell the person which ones and why.
4. One family for two stores: only if the person agrees. An iPhone capture has an iPhone status bar
   and shape, so a Play set made from it looks like an iPhone app. Apple does not allow another
   platform's look in an App Store set at all. Say this plainly, offer to capture the other platform,
   and if they still want it, copy the folder to the other family's captures path and say so in the
   hand-over.
5. With no screen code to scan, base the analysis on the README, the store text and the images
   themselves, and say the plan is built from those.

## 3. Take the app's own colours

Load the `brand-theme` skill. Run `node $S/theme.mjs --project <app> --captures <one captures folder>`
and confirm the result against the app icon and two captures with your own eyes. The screenshots
must look like they belong to this app, so the brand colour, the font and the icon all come from the
project, never from a preset.

## 4. Write the captions

Load the `aso-copy` skill. Produce one headline (and optional sub line) per slide, ordered so the
first three carry the whole pitch. Run the store word check in that skill.

## 5. Draft, then design

A set is designed, not configured. The fixed layouts and themes are a floor for a first draft; a
finished set is composed slide by slide on the free canvas (`references/canvas.md`). A row of the
same centred phone with a theme's icons around it is what owners call "a patch" and reject.

1. **Draft.** Load the `screenshot-design` skill and write a first `app-screenshots/screenshots.json`
   (schema in `references/config.md`): the theme from stage 3, every slide with its screen and
   caption, plain layouts, no `style`. This draft exists to check captures and captions; it is not
   shown to the person as the design.
2. **Design.** Hand the set to the `design-director` agent (pass it the plugin root, the app
   folder, the captures folder, the config path, the analysis, the theme result and everything the
   person said about the look), or, if agents are not available, load the `design-director` skill
   and do its steps yourself. It studies the category's live listings (`refs.mjs`) and the app's own
   artwork (`assets.mjs`), writes three concepts and picks one, fixes a visual system, composes
   every slide by hand, and critiques and redoes the set for at least three rounds. It writes
   `app-screenshots/design-brief.md`. Do not skip this, do not shorten the rounds, and do not reuse
   a previous app's set.
3. **Look yourself.** Open the hook image, the sheet and every slide at full size before you show
   anything. Check the kill list in `design-director/references/critique.md`. If the captures are
   too few or too alike for a varied row (one scene on four slides), go back to stage 2 and capture
   more states; do not ship repetition.

```bash
node $S/render.mjs --config app-screenshots/screenshots.json --draft
```

**When the person asks for another look**, keep the set they have seen: copy the config to
`screenshots-<name>.json`, render it with `--out output-<name>`, and list every version in the
hand-over. Change only what they complained about (`references/field-notes.md`, "How people react").

Open `hook-<target>-<locale>.png` first and run the hook test from `first-three`; nothing else
matters until that passes. Then open each `sheet-<target>-<locale>.png` and judge the set as a row, then open at least the
first, one duo and the last full-size image per target. Fix and re-render until the review checklist
in `screenshot-design` passes. Then render everything:

```bash
node $S/render.mjs --config app-screenshots/screenshots.json
node $S/validate.mjs --out app-screenshots/output --config app-screenshots/screenshots.json
```

For the App Store also make the **product page header** (iOS 27 and later): add a `header` block to
the config (see `references/config.md` and the "Product page header" part of `screenshot-design`),
render, and check the three sheets (header, universal, search results), where Apple's safe area is
outlined. In the hand-over say which to upload: the universal asset alone, or the header and the
search image as a pair.

`validate.mjs` must exit 0. Load `store-specs` if it reports anything you do not understand.

## 6. Hand over

Tell the user, briefly:
- where the folders are, mapped to the upload slot each belongs to (`store-specs` has the map);
- the alternates for the first three (see `first-three`), which one you recommend, and that they can be
  tested with App Store product page optimisation or Play store listing experiments;
- what you switched off for the captures (ads, banners, prompts), that `temp.mjs status` is clean and the
  code is restored, and which screens show paid-only features;
- anything you could not capture or had to leave out (Play takes 8, so slide 9+ are dropped there);
- the editor: **start it for them**, do not just name a command. Run
  `node $S/preview.mjs --config app-screenshots/screenshots.json` in the background; it opens in
  their browser by itself and prints its address (it moves to another port if 4517 is taken). Tell
  them it works only while that command runs, on this computer.
  - **This tool's own editor is the only screen to open.** Do not build the set in, or point the
    person at, any other screenshot editor or page (another skill's template, a hand-written HTML
    page, a different localhost port). If something the person wants cannot be done in this editor,
    change the config or extend this tool; do not switch tools halfway.
  - What they can do there, so you can tell them: pick a theme from the gallery (all themes, searched
    by subject, each previewed on their own first screenshot); change app name, font, type, alignment
    and brand colour; add, duplicate, delete and reorder screens; per screen change layout, background
    (a tone or its own colour), label, headline, sub line and their sizes, the screenshot (pick or
    upload), whole or cut-off device, a corner badge and a magnifier; drag the device, cards and extra
    text or images on the canvas, and resize them by the corner dot; undo and redo; export every size.
  - Start the editor **before** asking which look they prefer, and before uploading anything to a
    store. The set in the editor is the set that ships.

Be honest about results: screenshots change how many visitors install, which the user can measure
with Apple product page optimisation or Play store listing experiments. They do not move search
ranking by themselves. Never promise a ranking.
