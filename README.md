# App Screenshot Maker

A Claude Code plugin that makes your App Store and Google Play screenshots from one prompt.
Created by **Yash Koladiya**.

```
create App Store and Play Store screenshots for this app
```

Claude then:

1. reads your app and picks the screens that sell it;
2. runs the app on a simulator or emulator and captures the **real** screens, with a clean 9:41 status bar;
3. takes your app's **own brand colour, font and icon** from the project;
4. writes the captions using App Store Optimisation practice;
5. composes the set and exports **every size the stores ask for**, plus the Play feature graphic;
6. looks at the result, fixes what is off, and checks the files against the store rules.

Everything runs on your machine with your own Claude subscription. Nothing is uploaded.

## Install

```bash
claude plugin marketplace add Yash-Koladiya30/App-Screenshot-Maker
claude plugin install app-screenshot-maker@app-screenshot-maker
```

Requirements: Node 20+, Google Chrome. For capturing: Xcode (iOS) and/or the Android SDK with an
emulator. Without those you can still drop your own raw screenshots into `app-screenshots/captures/`
and let it design and export.

## What you get

```
app-screenshots/
  screenshots.json                 the design: theme, slides, captions
  captures/<device>/<locale>/      raw screens from the running app
  output/
    app-store/iphone/1320x2868/en/   iPhone 6.9"
    app-store/iphone/1284x2778/en/   iPhone 6.5"
    app-store/iphone/1206x2622/en/   iPhone 6.3"
    app-store/ipad/2064x2752/en/     iPad 13"
    google-play/android-phone/1080x1920/en/
    google-play/android-tablet-7/1200x1920/en/
    google-play/android-tablet-10/1600x2560/en/
    google-play/feature-graphic/1024x500/en/
```

## Editing by hand

```bash
node scripts/preview.mjs --config app-screenshots/screenshots.json
```

opens a local editor at http://127.0.0.1:4517: the whole set side by side, with caption, layout,
tone, order and brand colour controls, and an export button. Or just tell Claude what to change.

## Skills inside

| skill | what it knows |
|---|---|
| `app-screenshot-maker` | the whole flow, start to finish |
| `app-capture` | running Flutter, React Native, native iOS and Android apps and capturing clean screens |
| `brand-theme` | finding the app's own colour, font and icon |
| `aso-copy` | keyword research, caption writing, ordering, store word bans |
| `screenshot-design` | layout, type, rhythm, and what to avoid so a set does not look generated |
| `store-specs` | exact sizes, counts, formats and upload slots for both stores |

## Design principles

- Real screens only. No drawn mock-ups, no invented data.
- The app's own colours and font. No preset palettes.
- Generic device bodies drawn in CSS. No manufacturer artwork is bundled.
- No watermark, no badges, no ranking or award claims.

## Honest limits

- Screenshots change how many visitors install. They do not move search ranking on their own, and
  this tool does not promise a ranking.
- Capturing needs your app to build and run locally with demo data.
- Store rules change. `specs/stores.json` records the date it was last checked.

## Use without Claude

The scripts are plain Node with one dependency (`playwright-core`, installed by `scripts/setup.sh`):

```bash
bash scripts/setup.sh
node scripts/theme.mjs --project path/to/app
node scripts/render.mjs --config app-screenshots/screenshots.json
node scripts/validate.mjs --out app-screenshots/output --config app-screenshots/screenshots.json
```

## Credits

Created and maintained by Yash Koladiya.

## Licence

MIT
