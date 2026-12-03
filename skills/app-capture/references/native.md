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
