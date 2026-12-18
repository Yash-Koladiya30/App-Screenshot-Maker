---
name: app-capture
description: Run a mobile app on an iOS simulator or Android emulator and capture clean, real screenshots of chosen screens for store listings - Flutter, React Native/Expo, native iOS, native Android. Covers device choice, clean 9:41 status bar, permissions, demo data, and scripted tours. Use when raw app screenshots are needed for store screenshots.
---

# Capturing real screens

Goal: one PNG per chosen screen, per device family, per language, in
`app-screenshots/captures/<family>/<locale>/<name>.png`, with a clean status bar and believable data.

`$S` is `${CLAUDE_PLUGIN_ROOT}/scripts`.

## 1. Pick devices (their screenshot size becomes the source quality)

| family | device to use | capture size |
|---|---|---|
| `iphone` | newest "Pro Max" simulator (6.9") | 1320x2868 |
| `ipad` | iPad Pro 13-inch simulator | 2064x2752 |
| `android-phone` | Pixel-class emulator, 1080x2400 | 1080x2400 |
| `android-tablet` | tablet emulator, 1600x2560 | 1600x2560 |

List what exists: `xcrun simctl list devices available`, `emulator -list-avds`, `adb devices`.
If a needed simulator is missing, create it (`xcrun simctl create`, `avdmanager create avd`); see
`references/devices.md`. Skip a family the app does not support and tell the user. A real phone
plugged in over USB works for Android too, but ask the user before using a personal device.

Before the tour: run the `clean-capture` skill so no ad, upgrade banner, debug ribbon or popup ends up
in a capture.

## 2. Write the tour

A tour is a script that opens each chosen screen and prints `APP_SCREENSHOT <name>` when it is ready.
The capture scripts watch for that line and take a real device screenshot.

- **Flutter**: copy `${CLAUDE_PLUGIN_ROOT}/templates/flutter/app_screenshots_test.dart` to
  `integration_test/` and fill in the tour. Details: `references/flutter.md`.
- **React Native, Expo, native iOS, native Android**: use a Maestro flow from
  `${CLAUDE_PLUGIN_ROOT}/templates/maestro/app-screenshots.yaml`, or the platform's own UI tests printing
  the marker. Details: `references/native.md`.
- **Native iOS with no UI tests** (old UIKit or storyboard apps, no deep links): add
  `${CLAUDE_PLUGIN_ROOT}/templates/ios/StoreShotsDriver.swift` to a capture build and drive it with
  `$S/ios-driver.sh` (`dump`, `tap x y`, `tab n`, `shot:<name>`). Details: `references/native.md`.
- **No automation possible**: prepare the device with the capture script (no command), open the
  screens by hand or with `simctl openurl` / `adb shell am start` deep links, and take each shot with
  `xcrun simctl io <udid> screenshot <file>` or `adb exec-out screencap -p > <file>`.

Tour rules:
- Use the same names on every device (`home`, `schedule`, ...). The composer matches by name.
- Reach each screen the way a user would, wait until loading has finished, then mark it.
- Leave the app in a state that reads well: a timer running, a list with 4 to 8 rows, totals that add up.
- **Give every slide its own picture.** When several planned screens are views of one document
  (an editor, its text tool, its filter tool, its share screen), prepare a different believable
  document for each: another scene, other items, another moment. One project shown four times makes
  the row look like one image repeated, and no design can hide it.
- Capture more than the plan: two or three extra states and close-ups of the strongest controls
  give the designer crops and alternatives to compose with.
- Do not capture login, splash, onboarding, permission prompts, empty states or settings.
- Pass demo credentials through environment or `--dart-define`; do not write them into the repo.

## 3. Run it

iOS:
```bash
bash $S/capture-ios.sh --device "iPhone 17 Pro Max" --bundle <bundle id> \
  --out app-screenshots/captures/iphone/en -- flutter test integration_test/app_screenshots_test.dart -d "iPhone 17 Pro Max"
```
Android:
```bash
bash $S/capture-android.sh --serial emulator-5554 --package <application id> --reverse <local api port> \
  --out app-screenshots/captures/android-phone/en -- flutter test integration_test/app_screenshots_test.dart -d emulator-5554
```
Both set the status bar to 9:41 with full signal and battery, grant runtime permissions so no system
prompt covers the app, and write `run.log` beside the images. First builds take several minutes;
run them in the background and wait.

For another language, set the device or app language, then capture into `.../<locale>/`.

## 4. Check every image

Open them. Redo the tour step for any image that shows a system prompt, keyboard, spinner, debug
banner, clipped content, wrong language, or thin or silly data. Identical file sizes across several
captures usually mean a system dialog was covering the app the whole time: reboot the simulator,
grant the permission, run again.

## When things go wrong

| symptom | cause and fix |
|---|---|
| every capture is the same image | a system prompt is on top. Reboot the device, pass `--bundle` / `--package`, rerun. |
| tour hangs at `pumpAndSettle` | something animates forever. Pump fixed durations instead (the template's `settle`). |
| emulator cannot reach the local backend | use `--reverse <port>` (Android) or the Mac's LAN address; iOS simulators share localhost. |
| `adb: more than one device` | pass `--serial`. |
| Android build needs Java | set `JAVA_HOME` to a JDK 17. |
| Xcode build fails for lack of space | clear `~/Library/Developer/Xcode/DerivedData` after asking the user. |
| `xcodebuild`: "Unable to find a destination" for every simulator | the project excludes arm64 for the simulator. Build with `-sdk iphonesimulator -destination 'generic/platform=iOS Simulator' 'EXCLUDED_ARCHS=' ARCHS=arm64`; do not edit the project. |
| a system alert is still there after its cause was removed | unanswered alerts survive a reinstall. Shut the simulator down and boot it again. |
| "Sign in to Apple Account" or a notification prompt covers the app | `simctl privacy` cannot grant these. See `references/native.md`, "Alerts the script cannot grant". |
| the app dies or shows a black video in the simulator only | simulator AVFoundation limits. See `references/native.md`. |
| a gallery or picker is empty | `xcrun simctl addmedia <udid> <files>`, then relaunch the app. |
| data looks empty | seed demo data first; if the project has no seed, ask the user for a demo account. |

Do not use one platform's captures for the other store on your own. An iPhone capture in a Play
set looks like an iPhone app, and Apple rejects Android imagery outright. Capture each platform; if
that is impossible, follow "Bring your own screenshots" in the main skill and get the person's
agreement first.

Never edit a capture to add or change app content. If a screen cannot be captured, leave it out and say so.
