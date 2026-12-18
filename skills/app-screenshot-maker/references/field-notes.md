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
| "Write 1000+ in a different colour, like before" | A headline in one colour reads flat. They had seen one accent word in an earlier set and missed it | One emphasis per headline: wrap the word or short phrase in `*stars*` (`*1000+* Intro Templates`). Mark the matching word in every language, not only English |
| "The subtitle is not looking proper" | Too small to read at store size | Sub line near 4.8% of the canvas width (63 px on a 1320 px canvas) at a semi-bold weight. Then check every language still fits above the device |
| "Do something unique so people look there", then "not good, keep the background clear" | They wanted emphasis, not a box. A white card behind the sub line was rejected at once | Never put a card, pill or band behind text. Colour one key phrase of the sub line instead, in a deep shade of that slide's own background hue, so it differs from the headline accent but stays in the theme |
| "Make sure you made the header and search header", then "that's not good", "there is no design in it, make a designed one", "it is only plain and simple" | The App Store header was the phrase over columns of dark phones on a flat background, so it looked like a template next to a designed set. A first redesign with only two circles and a green wave was still called plain | The designed header (`design: "scene"`): tilted phones with real screens, people cut-outs popping out in front, text-free interface pieces (voice wave, colour palette, alignment, social logos, like/comment/share), a video timeline under the phrase, and the key word in a caption box. Same scene in every language; only the words change. Also check the header exists in every language's config |
| "Place the title in the middle and make it bigger" | The text block sat high with a large gap under it | Centre label, headline and sub line as one block in the space above the device, and raise the headline about 15%. Widen the text box so the longest line still fits |

| "Third class", "it only puts a patch of the theme on it", "it does not think like a designer" | The set was a preset: one centred phone repeated seven times, a flat ground, and the chosen theme's small icons scattered around the device. Every check passed and the owner rejected it at once | Design, not configuration: study the category's live listings, find one idea for this app, build the palette from the app's own screens and artwork, compose each slide differently on the free canvas, and critique for three rounds (`design-director`). No icon scatter, ever |
| The same scene on four slides | Only one project state was captured, so the editor, text, filter and share slides all showed one picture | Capture a different, believable state for each slide (another scene, other characters, another moment on the timeline) before designing |

Rules that follow:

0. **A passing render is not a design.** `validate.mjs` checks sizes and safety, not quality. The
   set is done when it scores 4 or more on every line of the critique rubric and would hold its
   own beside the category's best listing, not when the scripts exit 0.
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
8. **After any change to text size or position, look at every language**, not a sample. One French
   headline went to three lines only after the sub line grew. Shorten the line; do not shrink the
   whole set for one language.
9. **Expect several small rounds after "this is good".** Emphasis colour, sub line size, title
   position and highlight all came after the set was called good. Make each change in the editor,
   show it, and export only when the person says it is final: a full export of 13 languages takes
   many minutes and was thrown away twice.
10. **When the person says "wait", stop where you are** and say exactly what state things are in
    (which languages are done, which are half done), then ask.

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

This is the first check of any job that mentions a tablet, and its result is the **first line** of
the plan, in plain words: "This app is iPhone only, so there are no iPad screenshots to make."
In one run the agent uploaded phone-framed images to the iPad slot in 13 languages, learned later
that the app was iPhone only, and mentioned it at the bottom of two long reports. The owner found
out by asking, and every upload had to be removed.

- iOS: `TARGETED_DEVICE_FAMILY` in the project (`1` is iPhone only, `1,2` includes iPad), or
  `UIDeviceFamily` in `Info.plist`. An iPhone-only app still installs on an iPad, but it opens in a
  phone-sized window with the wallpaper around it. That is not an iPad capture, and App Store
  Connect does not ask for iPad screenshots for such an app: leave the iPad slot empty.
- Android: `<supports-screens>` and whether layouts for large screens exist.
- "Run it on the iPad and capture" from the owner is a question in disguise: answer it first
  ("it has no iPad layout, this is what it looks like there") with one capture, then let them choose
  between an empty slot, a set of that windowed view, or adding tablet support to the app.

## Putting a set into the store

Only on a clear "upload this". A set the person has not called final never goes to a store.

- **Replace, do not strip.** For each language: remove the old set, upload the new one, wait until
  the store has finished processing, and only then move to the next language. A language is never
  left empty between steps unless the person stopped you there.
- **Only the slots you were asked for.** A request for "iPhone and iPad" still needs the tablet
  check above before anything goes into the tablet slot.
- **Read the result back** from the store after the last upload: one count per language and slot,
  and no image still waiting. Report that table, not "done".
- **Header and search assets** are made in the same look as the set and checked in a right-to-left
  language: right-aligned text can run into the art that left-aligned text clears.
- Nothing is submitted for review by the agent.
