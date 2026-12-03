# Creating the capture devices

## iOS simulators
```bash
xcrun simctl list devicetypes | grep -E "Pro Max|iPad Pro 13"
xcrun simctl list runtimes
xcrun simctl create "shots-iphone" "iPhone 17 Pro Max" <runtime id>
xcrun simctl create "shots-ipad" "iPad Pro 13-inch (M4)" <runtime id>
```
Any 6.9" iPhone gives 1320x2868; a 13" iPad gives 2064x2752. Device names differ by Xcode version,
so read the list instead of assuming.

## Android emulators
Needs the SDK command-line tools and a JDK 17. Downloading a system image is about 1.5 GB; ask first.
```bash
sdkmanager "platform-tools" "emulator" "system-images;android-35;google_apis;arm64-v8a"   # x86_64 on Intel
avdmanager create avd -n shots_phone  -k "system-images;android-35;google_apis;arm64-v8a" -d pixel_8
avdmanager create avd -n shots_tablet -k "system-images;android-35;google_apis;arm64-v8a" -d pixel_tablet
emulator -avd shots_phone -no-window -no-audio -no-boot-anim &
adb wait-for-device && adb shell 'while [ "$(getprop sys.boot_completed)" != "1" ]; do sleep 2; done'
```
For an exact tablet size, edit `~/.android/avd/shots_tablet.avd/config.ini`:
`hw.lcd.width=1600`, `hw.lcd.height=2560`, `hw.lcd.density=320`.

Check the real size after boot: `adb shell wm size`, or look at the first capture's dimensions.
