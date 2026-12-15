# Field notes: what real runs taught

Lessons from sets made with the app's owner watching and correcting. Each one cost at least one
wasted round. Read this before the first render and again when the person rejects a set.

## How people react to a set

| what the person said | what it meant | what fixed it |
|---|---|---|
| "Something is empty here" (pointing at a phone) | The capture had a large blank area: an editor with an empty timeline, a list with two rows, a black video preview | Pick a fuller state of that screen. If the screen is truly like that, fill the blank part with one to three `callouts` cropped from other real captures of the same feature area (a style panel, a track list, a sticker row), staggered and slightly tilted |
| "Without gradient", then "not just a colour" | A background that is one gradient, or one flat colour, reads as unfinished either way | The background needs a subject: a theme whose art is true of the app (`design-director`). For media and template apps, a faded wall of the app's own content (real thumbnails cropped from captures) is the strongest subject there is: `"style": "wall"` with `theme.wall.tiles` |
| "Too dark", "weird", "funky" | Too many loud things at once: saturated backgrounds, three accent colours, tilted phones, badge pills, slashes, capitals | Remove, do not replace. Light tint tones with dark text, one accent, upright devices, art in a deeper shade of the same tint (tone on tone), sentence-case headlines |
| "Why is the iPhone not full?", "it looks cut" | A device running off the bottom edge is a designer convention. Many owners read it as a rendering mistake | Use `fit: "full"` for the whole set, with a smaller `deviceScale` so the headline keeps its room. Show both on the direction board when you can, and never argue for the crop |
| "Make another design, don't delete this one" | They are comparing, not replacing | Keep every set. See "Versions" below |

Rules that follow:

1. **Show early.** Render the direction board, put it in front of the person and wait for a pick
   when they are present. Four full sets were made in one session because the first three slides
   were never shown before all eight were built.
2. **Always include a light, quiet candidate** on the board, even when the app's UI is dark and
   bold. A loud UI inside a quiet frame was what the owner chose.
3. **Read the complaint literally and fix only that.** "Show the full iPhone" is not a request for
   a new palette.
4. **Text sits on clean ground.** After every change to the art, open the full-size image and look
   at the headline, the sub line and the label: no dot grid, ring, frame, outline word or object
   behind or touching them. Art belongs beside and below the device.
5. **Nothing covers the app's interface** except a callout that is itself a real crop, and never
   over the part the headline talks about.

6. **"I want it like the other one."** When the person points at a set made elsewhere, rebuild that
   look with this tool's own settings (`color` per slide, `badge`, `wall`, font, `fit`) and show the
   two side by side. Do not upload anything to a store until they have said which set is final.
7. **Never fill a tablet slot with phone screens on your own.** Ask first; many owners reject it.

## Versions

When the person asks for a different look, do not overwrite the set they have already seen.

```bash
cp app-screenshots/screenshots.json app-screenshots/screenshots-light.json   # then edit the copy
node $S/render.mjs --config app-screenshots/screenshots-light.json --out output-light
```

One config and one output folder per version, named after the look (`-light`, `-bold`), listed in
the hand-over with one line on how each differs. Captures are shared.

## Measuring instead of guessing

Crop and zoom areas must be measured on the full-size capture. Estimating from a scaled-down
preview put two callouts on the wrong part of the screen in one run.

- Print the capture's pixel size first; fractions are of that size, not of the preview you looked at.
- For a grid of items on a plain background, scan the pixels: count the non-background pixels in
  each row and each column and take the runs. That gives every item's edges exactly.
- If the app can list its views with their frames (see `StoreShotsDriver` below), use those numbers
  multiplied by the screen scale.
- Render the callout alone and look at it before placing it.

## Native iOS apps with no UI tests (old UIKit and storyboard projects)

These are common and the usual tour tools often do not fit: no test target, no deep links, and
clicking the Simulator window needs an Accessibility permission the agent does not have.

**Build for the simulator.** Old projects often exclude arm64 for the simulator, and recent
simulators are arm64 only, so `xcodebuild` reports "Unable to find a destination". Do not edit the
project; override on the command line:

```bash
xcodebuild -project App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath <scratch>/dd \
  CODE_SIGNING_ALLOWED=NO 'EXCLUDED_ARCHS=' ARCHS=arm64 ONLY_ACTIVE_ARCH=NO build
```

Prebuilt frameworks with only an x86_64 simulator slice will still fail to link; say so and ask
for captures instead.

**Drive it from inside.** Copy `templates/ios/StoreShotsDriver.swift` into the build and call
`StoreShotsDriver.start()` at launch, then use `scripts/ios-driver.sh`:

```bash
bash $S/ios-driver.sh <udid> dump                       # what is on screen, with tap points
bash $S/ios-driver.sh <udid> --out app-screenshots/captures/iphone/en "tap 220 506" wait:5 shot:home
```

Always `dump` before tapping; never guess a coordinate. `NOACK` means the app crashed, is still
launching, or a system alert has pushed it out of the foreground.

**Where to make these changes.** Several edits are usually needed (the driver, prompts switched
off, simulator fixes). Prefer a throwaway copy of the project outside the repo
(`rsync -a --exclude .git <app>/ <scratch>/src/`) and build from there: the real checkout is never
touched and there is nothing to restore. Use `temp.mjs` when a copy is not practical. Either way
the rules of `clean-capture` hold: change behaviour, never content.

**System alerts the capture script cannot grant.** `simctl privacy` covers photos, camera and
location. It does not cover these:

| alert | where it comes from | fix in the capture build |
|---|---|---|
| "Would Like to Send You Notifications" | the app, or a bundled chat, push or analytics SDK | the driver's `start()` makes the request a no-op |
| "Sign in to Apple Account" | StoreKit receipt verification or restore at launch | early return in the receipt and subscription checks; set the entitlement flag in stored preferences instead |
| Rating sheet | `SKStoreReviewController.requestReview()` | early return in the function that calls it |
| Tracking prompt | `ATTrackingManager` | early return |

A system alert left unanswered **survives reinstalling the app**. If an alert is still there after
its cause is removed, it is the old one: shut the simulator down and boot it again.

**State without tapping through it.** Onboarding done, paid plan, terms accepted are usually
`UserDefaults` keys: set them with the driver's `setdef`, then relaunch. Dictionaries (a "tips
seen" map) can be edited in the app container's preferences plist while the app is stopped
(`xcrun simctl get_app_container <udid> <bundle> data`), followed by a simulator reboot.

**Media the app needs.** For galleries and pickers, add files with
`xcrun simctl addmedia <udid> <files>` and relaunch the app; a running app often does not see the
new items.

**Simulator-only failures in video apps.** Export with
`AVVideoCompositionCoreAnimationTool` can kill the app, and a player item using a custom video
compositor can render black. In the capture build only, wrap those lines in
`#if !targetEnvironment(simulator)`. The screen then shows the plain video, which is what a user
sees on a device. Report any crash you saw to the person: it may be a real bug.

**Downloads that never finish.** If picking remote content stalls in the simulator, reach the same
screen another honest way (import the same file from the photo library) instead of waiting.

## Before planning tablets

Check that the app runs natively on tablets before promising a tablet set:

- iOS: `TARGETED_DEVICE_FAMILY` in the project (`1` is iPhone only, `1,2` includes iPad), or
  `UIDeviceFamily` in `Info.plist`. An iPhone-only app runs on iPad in a scaled phone window; that
  is not an iPad capture and App Store Connect does not ask for one.
- Android: `<supports-screens>` and whether layouts for large screens exist.

Tell the person in the plan, not after the capture run.
