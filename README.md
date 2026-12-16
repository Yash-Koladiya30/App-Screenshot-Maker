<h1 align="center">App Screenshot Maker</h1>

<p align="center">
  <b>App Store and Play Store screenshots from one prompt.</b><br>
  A free Claude Code plugin that runs your app, captures the real screens, designs them in your app's own colours,<br>
  and exports every size both stores ask for.
</p>

<p align="center">
  <img src="docs/images/set-iphone.png" alt="A finished iPhone screenshot set made by App Screenshot Maker" width="100%">
</p>

<p align="center"><sub>Output of the bundled sample. The grey screens are placeholders; with your app they are real captures from the running app.</sub></p>

---

## Contents

- [What it does](#what-it-does)
- [Install](#install)
- [Use it](#use-it)
- [Try the sample in one minute](#try-the-sample-in-one-minute)
- [Features](#features)
- [App Store header](#app-store-header)
- [What you get](#what-you-get)
- [Which apps it works with](#which-apps-it-works-with)
- [Command reference](#command-reference)
- [Troubleshooting](#troubleshooting)
- [Questions](#questions)

## What it does

You type one sentence in Claude Code:

```
create App Store and Play Store screenshots for this app
```

Claude then works through six stages on your own machine:

```mermaid
flowchart LR
  A[1. Read the code<br>find the main functionality] --> B[2. Run the app<br>capture real screens]
  B --> C[3. Take the app's own<br>colour, font, icon]
  C --> D[4. Write captions<br>ASO practice]
  D --> E[5. Compose<br>and export every size]
  E --> F[6. Review<br>and check store rules]
```

| | |
|---|---|
| **Real screens** | Captured from your running app on a simulator or emulator, with a clean 9:41 status bar. No drawn mock-ups. |
| **Your brand, not a template** | Colour, font and icon are read from your project. Every background and accent is derived from your one brand colour. |
| **Every store size** | iPhone 6.9", 6.5", 6.3", iPad 13", the new App Store product page header, Android phone, 7" and 10" tablets, and the Play feature graphic. |
| **Rule-checked** | Sizes, counts, no alpha channel, file size, and words the stores do not allow in listing images. |
| **Private and free** | Runs locally with your own Claude subscription. Nothing is uploaded. No account, no server. |

## Install

### The easy way: paste one prompt

Open Claude Code in your app's folder and paste this. Claude installs the tool and makes the screenshots; you do nothing else.

```
Read https://raw.githubusercontent.com/Yash-Koladiya30/App-Screenshot-Maker/main/INSTALL.md and follow it:
set up App Screenshot Maker, then create App Store and Play Store screenshots for the app in this folder.
```

Want only one store, or more languages? Change the last line, for example "create Play Store screenshots in English and Spanish".

What happens: Claude downloads the tool to `~/.app-screenshot-maker`, installs its one dependency, registers the plugin for your future sessions, then reads your app, captures it, designs the set and exports every size. It asks you only for things it cannot find, usually a demo login.

Next time, in any project, you can simply say "create store screenshots for this app".

### The manual way

#### 1. Requirements

| Need | For | Check |
|---|---|---|
| [Claude Code](https://claude.com/claude-code) | running the plugin | `claude --version` |
| [Node.js](https://nodejs.org) 20 or newer | composing and exporting | `node -v` |
| Google Chrome (or Edge) | rendering the images | installed on the machine |
| Xcode with an iOS simulator | capturing iOS screens (macOS only) | `xcrun simctl list devices` |
| Android SDK with an emulator | capturing Android screens | `adb devices` |

Xcode and the Android SDK are only needed for capturing. Without them you can still supply your own raw screenshots and let the plugin design and export.

#### 2. Add the plugin

In a terminal:

```bash
claude plugin marketplace add Yash-Koladiya30/App-Screenshot-Maker
claude plugin install app-screenshot-maker@app-screenshot-maker
```

Or inside a Claude Code session:

```
/plugin marketplace add Yash-Koladiya30/App-Screenshot-Maker
/plugin install app-screenshot-maker@app-screenshot-maker
```

The second line opens the plugin's details panel; confirm the install there.

If Claude Code was already open, run `/reload-plugins` (or start a new session) so it picks the plugin up. On its first run the plugin sets up its one dependency by itself.

#### 3. Check it is installed

Type `/plugin` in Claude Code and look for **app-screenshot-maker** under Installed. Then ask: "what can the app screenshot maker plugin do?"

#### 4. Update or remove

```bash
# get the newest version
claude plugin marketplace update app-screenshot-maker
claude plugin update app-screenshot-maker@app-screenshot-maker

# remove it
claude plugin uninstall app-screenshot-maker@app-screenshot-maker
```

## Use it

Open Claude Code in your app's folder and ask in plain words. Examples:

```
create App Store and Play Store screenshots for this app
```
```
make iPhone and iPad screenshots in English and Spanish
```
```
I already have raw screenshots in ./shots, design them for Google Play and make the feature graphic
```
```
the third screenshot headline is too long, shorten it and re-export
```

Claude asks only for what it cannot find in the project, usually a demo login so the screens show believable data.

When it finishes you get the export folders, an overview image of each set, and a note of anything it could not capture.

## Try the sample in one minute

No app needed. This renders the set shown at the top of this page.

```bash
git clone https://github.com/Yash-Koladiya30/App-Screenshot-Maker.git
cd App-Screenshot-Maker
bash scripts/setup.sh
node scripts/render.mjs --config examples/sample/screenshots.json
node scripts/validate.mjs --out examples/sample/output --config examples/sample/screenshots.json
```

Open `examples/sample/output/sheet-iphone-en.png`. Then change a headline or the `brand` colour in `examples/sample/screenshots.json` and run the render line again.

## Features

### It reads your code before it captures anything

A screenshot set fails when it shows what was easy to capture instead of what the app is for. So the plugin first scans your project and builds a ranked screen plan from evidence:

- where the app starts and what sits in its main navigation, in the team's own order;
- which features carry the most code, and which screens the rest of the app points at;
- what each OS permission is used for, in your own words;
- your onboarding copy and any existing store listing.

From that it writes down who the app is for, the job it does and what makes it different, then scores each candidate screen on five tests: is it core, does it show an outcome, is it different, is it readable at thumbnail size, and can it be captured with real data. Login, settings and empty screens are never planned.

```bash
node scripts/scan.mjs --project path/to/app
```

### It cleans the app up before capturing, and puts your code back

Real apps are not screenshot-ready. A free app shows ads. A trial shows "3 days left". A test build shows a DEBUG ribbon. A rating popup appears on the third screen. The plugin looks for these before the capture run:

```bash
node scripts/blockers.mjs --project path/to/app
```

It reports ads, upgrade banners and paywalls, debug and staging labels, and prompts that can pop up mid-tour, each with file and line, plus the switches your app already has (premium flags, launch arguments, demo modes).

Then it takes the gentlest fix that works: an existing flag first, a demo account on the paid plan second, a release build third. Only if none of those work does it change code, and then only through a safety tool:

```bash
node scripts/temp.mjs save lib/widgets/ad_banner.dart --why "hide ads for store captures"
# ...edit, capture...
node scripts/temp.mjs restore        # originals back, verified byte for byte
```

Your original files are kept and restored exactly. The final check refuses to pass while any temporary change is still in your project, so a "hide the ads" edit cannot ship by accident.

It also stays honest: if a screenshot features something that needs a purchase, the caption says so, as App Store guideline 2.3.2 requires.

### The first three are treated as the whole pitch

Search results show only the first one to three screenshots, and most people decide there. The plugin gives them a fixed job each, **the promise, the proof, the difference**, and holds them to a stricter standard than the rest.

Every render also produces a hook preview: the first three at the size they appear in a phone's search results, on a light and a dark store background.

<p align="center">
  <img src="docs/images/hook.png" alt="Hook preview: the first three screenshots at search-result size on light and dark backgrounds" width="92%">
</p>

The renderer warns when one of the first three has a headline that shrinks, runs past two lines or seven words, is too small to read at thumbnail size, repeats its neighbour's background, or is a feature list. Claude also prepares alternates of the first three, so you can run them as treatments in App Store product page optimisation or Play store listing experiments instead of guessing.

### Every app gets its own look, about its own subject

A tool that gives every app the same layout on three background colours produces sets that look generated. This one decides the look per app, and the background shows **what the app is about**: a road and car marks for a driving app, a plate and leaves for a diet app, a clock face for a time tracker, stage beams for a ticketing app.

<p align="center">
  <img src="docs/images/themes.png" alt="Nine subject themes rendered on the same three screenshots: open road, leafy habit, time rings, stage lights, book shelves, growth bars, night sky, city skyline, pixel drop" width="100%">
</p>

**119 ready themes** across 40 kinds of app, each a written design idea, not a colour swap. A few:

| Theme | The picture |
|---|---|
| `open-road` | A road runs to a low sun and the phone stands in the lane, car and fuel marks on the verges |
| `garden-plate` | A table from above: a plate under the phone, a bowl beside it, cut-paper greens around the rim |
| `time-rings` | A clock face with tick marks and a needle sweeping toward the headline |
| `night-sky` | Small stars and a crescent, with sleep marks drifting like constellations |
| `coin-stacks` | Coin stacks rise at both edges, the tallest capped in the accent colour |
| `ticket-stub` | The whole image is a ticket: notched sides, a tear line, a barcode at the foot |
| `book-shelves` | Rows of book spines in brand shades, one or two leaning |
| `pixel-drop` | Pixel blocks pile up from the bottom like a falling-block game |

```bash
node scripts/themes.mjs search car maintenance      # themes that match what your app does
node scripts/themes.mjs list --category food        # browse
```

**No fixed list.** Themes are built from 26 scenes, 2,177 subject icons, 12 base directions and free-form drawing, so the design director is not limited to what ships. When no ready theme is true of your app, it creates a new one for it, checks it on a direction board, and saves it to your knowledge base so the next app of that kind starts from it:

```bash
node scripts/themes.mjs motifs surf            # find motif names for a subject
node scripts/themes.mjs add my-theme.json      # save a new theme for every project on this machine
```

**Objects that look made by hand.** Fruit, tools, coins and other subject objects are not outline icons floating in space. Each is drawn as a cut-paper piece with ink detail, using the rules a designer would: one pen weight for every object, one light direction for every shadow, three sizes only, small tilts, slightly irregular scissor-cut edges, and objects grouped against the phone where they would really rest. They never cover the app's screen. Other finishes are a two-colour print look and a hand-drawn ink line.

**You stay in control.** Change the theme any time in the editor's theme gallery (search "video", "finance", "kids"... and see each one on your own screenshot), or go back to `spotlight`, the plain default. All colours still come from your brand.

**Twelve base directions** sit under the themes and can be used on their own. All are drawn from your brand colour, with shapes seeded from your app's name so two apps on the same direction still differ:

| Direction | Feels | Typical fit |
|---|---|---|
| `paper` | Layered cut-paper hills, a paper sun, the device resting in the scene | Habits, journaling, education, travel, wellbeing |
| `scatter` | Cut-paper confetti behind the device | Games, kids, social, events |
| `arch` | A doorway arch and an orb, paper grain | Wellness, beauty, food, fashion |
| `blob` | One soft organic shape | Health, parenting, community |
| `blocks` | Flat poster geometry | Productivity, design tools, marketplaces |
| `bands` | Diagonal speed bands | Sport, delivery, mobility |
| `rays` | Sunburst | Games, deals, milestones |
| `dots` | Print halftone | Music, comics, creator tools |
| `grid` | Blueprint grid with registration marks | Finance, developer tools, logistics, field work |
| `contour` | Map contour lines | Outdoors, maps, travel, location-based work |
| `editorial` | Hairline frame, serif headline, folio number | Reading, news, banking, luxury |
| per-slide `color` | Each image on its own soft colour, with a corner badge | Sets that should feel light and varied |
| `wall` | A faded wall of the app's own screens or content behind the device | Template, video, photo, shopping, recipe and other apps with visual content |
| `spotlight` | Flat colour and one soft light | Apps whose own UI is already rich |

<p align="center">
  <img src="docs/images/wall.png" alt="The wall direction: the app's own screens as a faded background, devices shown whole, words on clean ground" width="100%">
</p>

<p align="center">
  <img src="docs/images/directions.png" alt="Direction board: the same three screenshots in six art directions" width="100%">
</p>

**A design director decides.** A dedicated agent with a design knowledge base (the directions and when each fails, what each app category usually looks like and how to stand apart, and a bank of about forty screenshot ideas) reads your app's category, mood, brand and UI. It shortlists three directions, renders them side by side on a direction board like the one above, and chooses by looking. It also sets the type treatment (`bold`, `calm`, `caps`, `serif`), text alignment, tone order and device treatment, then writes a short design brief with what it chose and what it rejected.

The same content in two directions:

<p align="center">
  <img src="docs/images/set-paper.png" alt="The sample set in the cut-paper direction with calm centred type" width="100%">
</p>
<p align="center">
  <img src="docs/images/set-grid.png" alt="The sample set in the blueprint grid direction with caps type and numbered labels" width="100%">
</p>

```bash
node scripts/direct.mjs --category fitness --traits bold,outdoors      # shortlist with reasons
node scripts/render.mjs --config app-screenshots/screenshots.json --board contour,bands,grid   # compare by eye
```

### The new App Store product page header

iOS 27 added a wide header image at the top of the product page. The plugin makes it in both sizes Apple accepts, with the text kept inside Apple's safe area. See [App Store header](#app-store-header).

### A closing image that is not the same for every app

The last screenshot takes one of six forms, chosen to fit the app and its theme: a fan of real screens, feature tiles with subject icons, a ticked checklist, an orbit around the app icon, a brand closer over the theme's scene, or plain pills. Icons are matched to each feature automatically and can be changed.

<p align="center">
  <img src="docs/images/closers.png" alt="Six forms of the closing screenshot: tiles, checklist, fan, orbit, badge, pills" width="100%">
</p>

### Your app's colour drives the whole set

The plugin reads the brand colour from your code (Flutter `ColorScheme`, Android `colors.xml`, iOS colour sets, Expo `app.json`, Tailwind and theme files), confirms it against your icon and screens, and builds the dark, light, tinted and brand backgrounds from it. Accent text is adjusted automatically so it stays readable.

<p align="center">
  <img src="docs/images/theme.png" alt="The same set generated for three different brand colours" width="78%">
</p>

<p align="center"><sub>The same four slides for three apps with different brand colours. Nothing else was changed.</sub></p>

### Layouts that stay consistent

Devices sit at the same size and on the same line across the set, and headlines shrink to fit instead of pushing things around.

| Layout | Use |
|---|---|
| `hero` | First image: icon, name, the promise and your best screen |
| `device-bottom` | The default: headline on top, device rising from the bottom |
| `device-top` | A change of rhythm, or screens whose key part is at the top |
| `duo` | Two related screens; with `bleed` the back device continues onto the next image |
| `list` | Last image: other features as pills |

<p align="center">
  <img src="docs/images/single.png" alt="One exported iPhone screenshot at full size" width="300">
</p>

### Zoom in on one feature

Sometimes the thing you want people to notice is one card on a busy screen. Mark that part and it is enlarged over the same place on the device, a little wider than the phone, so it reads even at thumbnail size.

<p align="center">
  <img src="docs/images/zoom.png" alt="A screenshot where the chart card is enlarged out of the device" width="300">
</p>

There are three ways to set it:

- **Ask:** "zoom in on the chart on the stats screenshot".
- **Draw it:** in the editor, select a screen, press **Zoom one part of the screen** in the inspector and drag a box.
- **Write it:** add `"zoom": { "area": [0.08, 0.26, 0.84, 0.19] }` to the slide. The four numbers are left, top, width and height as fractions of the screenshot. Add `"scale": 1.3` to choose the size yourself.

It is always a crop of your real capture, never a redrawn mock-up. Phone and tablet layouts differ, so the area can be set per device type.

### Android and the Play feature graphic

The same design is laid out again for each store's canvas, not stretched.

<p align="center">
  <img src="docs/images/set-android.png" alt="The Android phone set" width="100%">
</p>

<p align="center">
  <img src="docs/images/feature-graphic.png" alt="Play Store feature graphic, 1024 by 500" width="70%">
</p>

### Screenshots in every language your app speaks

The plugin reads your project to find the languages it is really translated into (Flutter `.arb` files, iOS `.lproj` folders and string catalogs, Android `values-xx`, `locales/` folders, language lists in code), with how complete each one is. Then a page opens in your browser and you tick the ones you want:

<p align="center">
  <img src="docs/images/languages.png" alt="Language selection page listing detected languages with completeness" width="70%">
</p>

For each language you pick, the app is captured in that language and the captions are written for that market, not word-for-word. Right-to-left languages such as Arabic and Hebrew are laid out right to left. The renderer warns when a language is missing a capture or a caption, so an English screen never slips under a Spanish headline unnoticed.

```bash
node scripts/languages.mjs --project path/to/app            # opens the page and waits for your choice
node scripts/languages.mjs --project path/to/app --detect   # just list what was found
```

### A local editor

```bash
node scripts/preview.mjs --config app-screenshots/screenshots.json
```

The editor **opens in your browser by itself**. It has three parts:

- **Screens** (left): every screenshot as a small preview. Drag to reorder, duplicate, delete, add.
- **Canvas** (middle): the real renderer, so what you see is what is exported. Click a screen to select it, then drag the device, a card or any extra text or image; drag the corner dot to resize. Zoom with − and +.
- **Inspector** (right): layout, background (a tone or the screen's own colour), label, headline and sub line with their sizes, which screenshot is shown (pick one or upload), whole or cut-off device, size and tilt, a corner badge, a magnifier for one part of the screen, and elements: text, an image, or a card cut from any real screen.

The top bar has the app name, the devices and store assets, language, **Theme** (a gallery of every theme, searchable by subject, each previewed on your own first screenshot), type, **Fonts** (a gallery of 40 open-licence fonts, with separate choices for the title and the subtitle, each shown in your own words), alignment and brand colour, with Undo, Redo and **Export all sizes**. You can also just tell Claude what to change.

<p align="center">
  <img src="docs/images/editor.png" alt="The local editor showing the set with caption, layout and tone controls" width="100%">
</p>

**About the address.** The editor is a small program on your own computer. `http://127.0.0.1:4517` means "this computer", so:

- it opens only while the command above is running; if you close the terminal or stop Claude, the page stops;
- it cannot be opened from a link by someone else, because it is not on the internet; anyone who installs the tool gets their own copy on their own machine;
- if port 4517 is busy it moves to the next free one and prints the address;
- to open it on your phone or a second computer on the same Wi-Fi, add `--lan` and use the address it prints.

### Captions written for the store

Claude orders the set so the first three images carry the pitch, writes short benefit-led headlines, and uses the phrases people search for. It also gives you a keyword list for your title, subtitle and description, where the stores actually index text.

### No machine-made look

The design rules forbid the usual giveaways: sparkle icons, emoji, purple gradients, floating blobs, fake badges, ranking claims and watermarks. The plugin adds no mark of its own to your images.

## App Store header

iOS 27 and iPadOS 27 added a wide header image at the top of the App Store product page. The plugin makes it from the same captures and the same theme as your screenshots, so the page looks like one piece of work.

<p align="center">
  <img src="docs/images/header-final.png" alt="App Store product page header: a short phrase in the centre with real app screens at both sides" width="100%">
</p>

### Ask for it

In Claude Code, inside your app's folder:

```text
Make the App Store header for my app
```

Or add a `header` block to `app-screenshots/screenshots.json` and render:

```json
"header": {
  "tone": "dark",
  "eyebrow": "What it is",
  "headline": "Your promise.\n*In two lines.*",
  "screen": "home",
  "screens": ["list", "detail", "stats", "calendar", "progress"]
}
```

| Key | Meaning |
|---|---|
| `headline` | The short phrase, two lines. Wrap words in `*stars*` to colour them with the brand colour. |
| `eyebrow`, `sub` | Optional small label above and line below. Fewer words work better here. |
| `screen` | Your best screen, shown under the phrase on the universal size. |
| `screens` | Six to eight screens used as background at the sides. No text is drawn on them. |
| `tone` | `dark`, `light`, `tint` or `brand`. |
| `lockup` | `true` to show the app icon and name above the phrase. Off by default because the store shows them itself. |

### Both sizes Apple accepts

| Asset | Size | Text must sit inside | Used for |
|---|---|---|---|
| Product page header | 3840x1646 | 1646x661 in the centre | The product page |
| Universal | 5244x2950 | 1402x962 in the centre | The product page and search results |

Upload one of the two, not both. The universal size has room for a device under the phrase:

<p align="center">
  <img src="docs/images/header-universal.png" alt="Universal App Store header: the phrase in the centre, a device below it and real screens at the sides" width="100%">
</p>

### Text stays inside Apple's safe area

Apple crops the header differently on every device and asks that all text stay inside a small central area. The plugin centres the phrase and shrinks it until it fits, and each render writes a preview with the safe area outlined:

<p align="center">
  <img src="docs/images/header.png" alt="Header preview with Apple's safe area outlined in red around the phrase" width="100%">
</p>

- **Fails early:** the render stops with an error if the phrase cannot fit.
- **Copy check:** `validate.mjs` flags what Apple does not allow in a header, such as prices, URLs, awards and other platforms' logos.
- **File format:** PNG with no transparency, as Apple requires.
- **Before you submit:** the header is optional and goes through App Review. Apple does not publish where the icon, title and Get button sit over the image, so check it in the Preview tool in App Store Connect.

## What you get

Everything is written to an `app-screenshots/` folder in your project:

```
app-screenshots/
  screenshots.json              the design: theme, slides, captions
  captures/<device>/<locale>/   raw screens from the running app
  output/
    app-store/iphone/1320x2868/en/
    app-store/iphone/1284x2778/en/
    app-store/iphone/1206x2622/en/
    app-store/ipad/2064x2752/en/
    app-store/ipad/2048x2732/en/
    google-play/android-phone/1080x1920/en/
    google-play/android-tablet-7/1200x1920/en/
    google-play/android-tablet-10/1600x2560/en/
    app-store/app-store-header/3840x1646/en/
    app-store/app-store-universal/5244x2950/en/
    google-play/feature-graphic/1024x500/en/
    sheet-<device>-<locale>.png   the whole set side by side
    hook-<device>-<locale>.png    the first three at search-result size
```

| Folder | Upload slot |
|---|---|
| `iphone/1320x2868` | App Store Connect, iPhone 6.9" Display |
| `iphone/1284x2778` | App Store Connect, iPhone 6.5" Display |
| `iphone/1206x2622` | App Store Connect, iPhone 6.3" Display |
| `ipad/2064x2752` | App Store Connect, iPad 13" Display |
| `app-store-header/3840x1646` | App Store Connect, Header and Search Results: Header |
| `app-store-universal/5244x2950` | App Store Connect, Header and Search Results: Universal |
| `android-phone/1080x1920` | Play Console, Phone screenshots (up to 8) |
| `android-tablet-7/1200x1920` | Play Console, 7-inch tablet screenshots |
| `android-tablet-10/1600x2560` | Play Console, 10-inch tablet screenshots |
| `feature-graphic/1024x500` | Play Console, Feature graphic |

All files are PNG without an alpha channel, as both stores require. Store rules were checked against Apple's and Google's pages on 3 December 2026 and are kept in [`specs/stores.json`](specs/stores.json).

## Which apps it works with

| App type | Capture | Status |
|---|---|---|
| Flutter | integration test tour | Tested end to end on an iOS simulator and an Android emulator |
| React Native / Expo | Maestro flow | Guidance and template included, not yet tested |
| Native iOS (Swift) | XCUITest or Maestro | Guidance included, not yet tested |
| Native Android (Kotlin) | Maestro | Guidance and template included, not yet tested |
| Any app | your own raw screenshots | Works: put PNGs in `app-screenshots/captures/` |

Design, export, checking and the editor are the same for every app type.

## Command reference

You do not need these when using Claude, but every part also works alone.

| Command | Does |
|---|---|
| `bash scripts/setup.sh` | One-time setup |
| `node scripts/scan.mjs --project <app>` | Inventory of the app: start screen, navigation, ranked screens, permissions |
| `node scripts/blockers.mjs --project <app>` | Finds ads, banners, debug labels and popups that would spoil a capture |
| `node scripts/temp.mjs save\|status\|diff\|restore` | Temporary code changes for capturing, restored exactly |
| `node scripts/languages.mjs --project <app>` | Finds the app's languages and asks you to choose on a web page (`--detect` to only list) |
| `node scripts/theme.mjs --project <app>` | Finds the brand colour, fonts and icon |
| `node scripts/direct.mjs --category <c> --about "<what the app does>"` | Ranks themes and directions for an app, with reasons |
| `node scripts/themes.mjs list\|search\|show\|motifs\|scenes\|add\|remove` | Browse the theme library and add your own themes |
| `bash scripts/capture-ios.sh --device "<simulator>" --bundle <id> --out <dir> -- <command>` | Captures iOS screens while `<command>` drives the app |
| `bash scripts/capture-android.sh --serial <adb serial> --package <id> --out <dir> -- <command>` | Same for Android |
| `node scripts/render.mjs --config <screenshots.json>` | Composes and exports. `--draft` for one size, `--target iphone`, `--slide 3`, `--board a,b,c` to compare directions |
| `node scripts/validate.mjs --out <output> --config <screenshots.json>` | Checks the files against store rules |
| `node scripts/preview.mjs --config <screenshots.json>` | Local editor; opens in the browser. `--lan` for other devices on your network, `--no-open`, `--port` |

The config format is documented in [`skills/app-screenshot-maker/references/config.md`](skills/app-screenshot-maker/references/config.md).

<details>
<summary>Skills inside the plugin</summary>

| Skill | Knows |
|---|---|
| `app-screenshot-maker` | the whole flow, start to finish |
| `app-analysis` | finding the app's main functionality in the code and planning which screens to capture |
| `first-three` | making the opening three screenshots carry the pitch, and testing them at search-result size |
| `design-director` | choosing the art direction, type, tones and ideas for this specific app (also available as an agent) |
| `localization` | detecting the app's languages, asking you to choose, capturing and writing captions per language |
| `clean-capture` | finding and temporarily switching off ads, upgrade banners, debug labels and popups, then restoring the code |
| `app-capture` | running apps and capturing clean screens |
| `brand-theme` | finding the app's own colour, font and icon |
| `aso-copy` | keyword research, captions, ordering, store word rules |
| `screenshot-design` | layout, type, rhythm, and the review checklist |
| `store-specs` | exact sizes, counts, formats and upload slots |

</details>

## Troubleshooting

| Problem | Fix |
|---|---|
| `playwright-core not found` | Run `bash scripts/setup.sh` |
| `No browser could be started` | Install Google Chrome, or run `bash scripts/setup.sh --chromium` |
| `xcrun simctl not found` | Install Xcode (not only the command line tools) and open it once |
| `adb: more than one device` | Pass `--serial`, for example `--serial emulator-5554` |
| Every capture is the same image | A system permission prompt is covering the app. Restart the simulator and pass `--bundle` or `--package` |
| An ad or "Upgrade" banner is in a capture | Ask Claude to "hide ads for the captures"; it uses a flag or a temporary change and restores the code |
| `temporary code change(s) ... are still in the project` | Run `node scripts/temp.mjs restore --project <app>` |
| The editor address does not open | It runs only while `node scripts/preview.mjs ...` is running, and only on that computer. Start it again; it opens the browser itself |
| `missing capture "name"` | The slide refers to a screen that was not captured. Capture it or remove the slide |
| "File dimensions are invalid" at upload | The file went into the wrong slot. Match the folder name to the slot table above |
| Headline shrinks | It is too long. Keep it to two lines of two to five words |

## Questions

**Does it cost anything?**
The plugin is free. Claude Code uses your own Claude subscription.

**Do my screenshots or code leave my machine?**
No. Capturing, composing and the editor all run locally.

**Will this get my app to the top of search?**
No tool can promise that. Screenshots change how many visitors install, which you can measure with App Store product page optimisation or Play store listing experiments. They do not move search ranking on their own.

**Can I use my own screenshots?**
Yes. Put them in `app-screenshots/captures/<device>/<locale>/` and ask Claude to design and export.

**Can I change the result?**
Yes: ask Claude, use the local editor, or edit `screenshots.json`.

**Why generic device frames?**
The frames are drawn in code, so no manufacturer artwork is bundled, and they do not date when a new phone comes out. Set `"frame": "none"` for plain rounded screens.

## Credits

Created and maintained by [Yash Koladiya](https://github.com/Yash-Koladiya30). Third-party material is listed in [NOTICE.md](NOTICE.md).

Found a problem or want a framework supported? [Open an issue](https://github.com/Yash-Koladiya30/App-Screenshot-Maker/issues).

## Licence

[MIT](LICENSE). Motif icons are from [Lucide](https://lucide.dev) under the ISC licence; see [`renderer/motifs/LICENSE-lucide.txt`](renderer/motifs/LICENSE-lucide.txt).
