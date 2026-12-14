# Native iOS, native Android, React Native, Expo

## Maestro (works for all four)
Install: `curl -fsSL "https://get.maestro.mobile.dev" | bash` (ask the user first). Copy
`templates/maestro/app-screenshots.yaml`, set `appId`, and write steps with `tapOn`, `inputText`,
`scrollUntilVisible`, `waitForAnimationToEnd`, `takeScreenshot: <name>`.

1. Build and install the app on the simulator or emulator the project's usual way
   (`xcodebuild ... -destination`, `./gradlew installDebug`, `npx expo run:ios`, `npx react-native run-android`).
2. Prepare the status bar: run `capture-ios.sh` or `capture-android.sh` with `--out` and **no command**.
3. From inside the captures folder: `maestro test /path/to/app-screenshots.yaml`. Maestro writes
   `<name>.png` there.

## XCUITest
Add a UI test that walks the screens and calls `print("APP_SCREENSHOT home")` followed by a short
`sleep(2)`. Run it through the capture script:
```bash
bash capture-ios.sh --device "iPhone 17 Pro Max" --bundle com.example.app --out captures/iphone/en -- \
  xcodebuild test -scheme App -destination "platform=iOS Simulator,name=iPhone 17 Pro Max" -only-testing:AppUITests/StoreShots
```

## Espresso / UI Automator
Same idea: `Log.i("APP_SCREENSHOT", ...)` does not reach stdout, so print the marker from a host-side
script between `adb shell am instrument` steps, or prefer Maestro.

## Deep links
If the app has routes, the quickest tour is a shell loop:
```bash
xcrun simctl openurl booted "myapp://schedule"; sleep 3; echo "APP_SCREENSHOT schedule"
adb shell am start -a android.intent.action.VIEW -d "myapp://schedule"; sleep 3; echo "APP_SCREENSHOT schedule"
```
Put those lines in a small script and pass it as the command to the capture script.

## Native iOS with no UI tests: the in-app driver

For old UIKit and storyboard projects with no test target and no routes. Clicking the Simulator
window from a script needs an Accessibility permission the agent usually lacks; this does not.

1. Make a capture build, preferably from a throwaway copy of the project outside the repo
   (`rsync -a --exclude .git <app>/ <scratch>/src/`), otherwise through `temp.mjs`.
2. Add `templates/ios/StoreShotsDriver.swift` (or paste it at the end of the app delegate file, which
   avoids editing the Xcode project) and call `StoreShotsDriver.start()` first thing at launch.
3. Build, install, launch, then:
   ```bash
   bash ios-driver.sh <udid> dump                    # labels, buttons, cells: "x,y [w x h] Type text"
   bash ios-driver.sh <udid> --out captures/iphone/en "tap 220 506" wait:5 shot:home
   bash ios-driver.sh <udid> "tab 3" wait:3 shot:effects   # UITabBar items need `tab`, not `tap`
   ```
   `tap` fires a control's action, selects a table or collection cell, or calls a tap recogniser's
   target. Coordinates are points from `dump`. `NOACK` means the app is gone or behind a system alert.

If simulators are refused as destinations, the project excludes arm64 for the simulator:
```bash
xcodebuild -project App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath <scratch>/dd \
  CODE_SIGNING_ALLOWED=NO 'EXCLUDED_ARCHS=' ARCHS=arm64 ONLY_ACTIVE_ARCH=NO build
```

### Alerts the script cannot grant
`simctl privacy` grants photos, camera, location and the like. Not these; switch them off in the
capture build:

| alert | source | fix |
|---|---|---|
| Notifications | the app or a bundled SDK | `StoreShotsDriver.start()` makes the request a no-op |
| "Sign in to Apple Account" | StoreKit receipt check or restore at launch | early return in those checks; set the entitlement in stored preferences |
| Rating sheet | `SKStoreReviewController.requestReview()` | early return |
| Tracking | `ATTrackingManager` | early return |

An unanswered alert survives a reinstall: reboot the simulator before deciding a fix did not work.

### Simulator-only failures
- Export using `AVVideoCompositionCoreAnimationTool` can crash, and a player item with a custom video
  compositor can show black. In the capture build wrap those lines in `#if !targetEnvironment(simulator)`.
- New photo-library items (`simctl addmedia`) appear after the app is relaunched.
- If a remote download stalls, reach the screen another honest way (import the same file locally).
- Tell the person about every crash you saw; some are real bugs.
