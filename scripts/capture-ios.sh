#!/bin/bash
# Captures real screens from an iOS simulator with a clean 9:41 status bar.
#
#   capture-ios.sh --device "iPhone 16 Pro Max" --out captures/iphone/en \
#                  [--bundle com.example.app] [--appearance light|dark] [--locale en_US] -- <command...>
#
# <command> drives the app (flutter test, xcodebuild test, maestro test, a script).
# Every time it prints a line containing  APP_SCREENSHOT <name>  a screenshot is saved as <name>.png.
# --marker changes the word watched for (default APP_SCREENSHOT).
# With no command, it only prepares the simulator and prints its UDID (use `snap` mode by hand:
#   xcrun simctl io <udid> screenshot file.png).
set -u
DEVICE=""; OUT=""; BUNDLE=""; APPEARANCE="light"; LOCALE=""; MARKER="APP_SCREENSHOT"
while [ $# -gt 0 ]; do
  case "$1" in
    --device) DEVICE="$2"; shift 2 ;;
    --out) OUT="$2"; shift 2 ;;
    --bundle) BUNDLE="$2"; shift 2 ;;
    --appearance) APPEARANCE="$2"; shift 2 ;;
    --locale) LOCALE="$2"; shift 2 ;;
    --marker) MARKER="$2"; shift 2 ;;
    --) shift; break ;;
    *) echo "unknown option $1"; exit 2 ;;
  esac
done
[ -n "$DEVICE" ] && [ -n "$OUT" ] || { echo "usage: capture-ios.sh --device <name|udid> --out <dir> [--bundle id] -- <command>"; exit 2; }
# simctl ships with full Xcode. If the active developer dir is only the command line tools, point at Xcode.
if ! xcrun simctl help >/dev/null 2>&1; then
  [ -d /Applications/Xcode.app ] && export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
  xcrun simctl help >/dev/null 2>&1 || { echo "Xcode with iOS simulators is required (xcrun simctl not found)"; exit 1; }
fi

# Accept a UDID or a simulator name; for a name take the newest runtime that has it.
if [[ "$DEVICE" =~ ^[0-9A-F-]{36}$ ]]; then UDID="$DEVICE"; else
  UDID=$(xcrun simctl list devices available | grep -F "    $DEVICE (" | tail -1 | grep -oE '[0-9A-F]{8}-[0-9A-F-]{27}')
fi
[ -n "${UDID:-}" ] || { echo "No simulator named \"$DEVICE\". Available:"; xcrun simctl list devices available | grep -E "iPhone|iPad"; exit 1; }

mkdir -p "$OUT"
xcrun simctl boot "$UDID" 2>/dev/null
xcrun simctl bootstatus "$UDID" >/dev/null 2>&1
xcrun simctl ui "$UDID" appearance "$APPEARANCE" >/dev/null 2>&1
xcrun simctl status_bar "$UDID" override --time "9:41" --dataNetwork wifi --wifiMode active \
  --wifiBars 3 --cellularMode active --cellularBars 4 --batteryState charged --batteryLevel 100 --operatorName ""
if [ -n "$BUNDLE" ]; then
  # Grant up front so no system prompt covers a capture.
  for p in camera microphone location location-always photos contacts calendar reminders motion; do
    xcrun simctl privacy "$UDID" grant "$p" "$BUNDLE" >/dev/null 2>&1
  done
fi
if [ -n "$LOCALE" ]; then
  xcrun simctl spawn "$UDID" defaults write "Apple Global Domain" AppleLocale -string "$LOCALE" >/dev/null 2>&1
  xcrun simctl spawn "$UDID" defaults write "Apple Global Domain" AppleLanguages -array "${LOCALE%%_*}" >/dev/null 2>&1
fi
echo "simulator $UDID ready"
[ $# -gt 0 ] || exit 0

: > "$OUT/run.log"
set -o pipefail
"$@" 2>&1 | while IFS= read -r line; do
  echo "$line" >> "$OUT/run.log"
  if [[ "$line" == *"$MARKER "* ]]; then
    name="${line##*"$MARKER" }"; name="${name%%[^A-Za-z0-9_-]*}"
    [ -n "$name" ] || continue
    xcrun simctl io "$UDID" screenshot "$OUT/$name.png" >/dev/null 2>&1 && echo "shot  $name"
  fi
done
TOUR_STATUS=${PIPESTATUS[0]}
echo "--- last lines of $OUT/run.log"
tail -8 "$OUT/run.log"
ls "$OUT"/*.png 2>/dev/null | wc -l | xargs echo "screenshots saved:"
[ "${TOUR_STATUS:-0}" -eq 0 ] || { echo "the tour command exited with status $TOUR_STATUS"; exit "$TOUR_STATUS"; }
