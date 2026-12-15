#!/bin/bash
# Captures real screens from an Android emulator or device with a clean 9:41 status bar.
#
#   capture-android.sh --serial emulator-5554 --out captures/android-phone/en \
#                      [--package com.example.app] [--reverse 3000,8080] [--night no|yes] -- <command...>
#
# <command> drives the app. Every line it prints containing  APP_SCREENSHOT <name>  saves <name>.png.
# --locale es-ES sets the app's language (Android 13+; the app must support per-app languages or
#   follow the device language).
# --marker changes the word watched for (default APP_SCREENSHOT).
# --reverse forwards the listed ports from the device to this machine (for a local backend).
set -u
SERIAL=""; OUT=""; PKG=""; REVERSE=""; NIGHT="no"; MARKER="APP_SCREENSHOT"; LOCALE=""
while [ $# -gt 0 ]; do
  case "$1" in
    --serial) SERIAL="$2"; shift 2 ;;
    --out) OUT="$2"; shift 2 ;;
    --package) PKG="$2"; shift 2 ;;
    --reverse) REVERSE="$2"; shift 2 ;;
    --night) NIGHT="$2"; shift 2 ;;
    --marker) MARKER="$2"; shift 2 ;;
    --locale) LOCALE="$2"; shift 2 ;;
    --) shift; break ;;
    *) echo "unknown option $1"; exit 2 ;;
  esac
done
[ -n "$OUT" ] || { echo "usage: capture-android.sh --serial <adb serial> --out <dir> [--package id] -- <command>"; exit 2; }

ADB_BIN=$(command -v adb || true)
for d in "${ANDROID_HOME:-}" "${ANDROID_SDK_ROOT:-}" "$HOME/Library/Android/sdk" "$HOME/Android/Sdk" /opt/homebrew/share/android-commandlinetools; do
  [ -z "$ADB_BIN" ] && [ -x "$d/platform-tools/adb" ] && ADB_BIN="$d/platform-tools/adb"
done
[ -n "$ADB_BIN" ] || { echo "adb not found. Install Android platform-tools or set ANDROID_HOME."; exit 1; }
if [ -z "$SERIAL" ]; then
  SERIAL=$("$ADB_BIN" devices | awk 'NR>1 && $2=="device"{print $1}' | head -1)
  [ "$("$ADB_BIN" devices | awk 'NR>1 && $2=="device"' | wc -l | tr -d ' ')" = "1" ] || { echo "Pass --serial. Connected:"; "$ADB_BIN" devices; exit 1; }
fi
adb_() { "$ADB_BIN" -s "$SERIAL" "$@"; }

mkdir -p "$OUT"
for port in ${REVERSE//,/ }; do adb_ reverse "tcp:$port" "tcp:$port" >/dev/null; done
adb_ shell settings put global sysui_demo_allowed 1
demo() { adb_ shell am broadcast -a com.android.systemui.demo -e command "$@" >/dev/null; }
demo enter
demo clock -e hhmm 0941
demo battery -e level 100 -e plugged false
# slot 0 matters: without it newer Android keeps the emulator's own "3G" label beside the bars.
demo network -e mobile show -e datatype none -e level 4 -e slot 0
demo network -e wifi show -e level 4 -e fully true
demo notifications -e visible false
adb_ shell cmd uimode night "$NIGHT" >/dev/null 2>&1
if [ -n "$LOCALE" ] && [ -n "$PKG" ]; then
  # Per-app language (Android 13+). The app must already be installed for this to stick, so it is
  # set again by the grant loop below once the build is on the device.
  adb_ shell cmd locale set-app-locales "$PKG" --locales "$LOCALE" >/dev/null 2>&1 || true
fi
echo "device $SERIAL ready"
[ $# -gt 0 ] || exit 0

GRANT=""
if [ -n "$PKG" ]; then
  # The test build is installed by the command below, so keep granting until it appears.
  ( for _ in $(seq 1 400); do
      if adb_ shell pm path "$PKG" 2>/dev/null | grep -q package; then
        for p in CAMERA RECORD_AUDIO ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION POST_NOTIFICATIONS READ_MEDIA_IMAGES READ_CONTACTS READ_CALENDAR; do
          adb_ shell pm grant "$PKG" "android.permission.$p" 2>/dev/null
        done
        [ -n "$LOCALE" ] && adb_ shell cmd locale set-app-locales "$PKG" --locales "$LOCALE" >/dev/null 2>&1
      fi
      sleep 3
    done ) &
  GRANT=$!
  disown "$GRANT" 2>/dev/null
fi
: > "$OUT/run.log"
set -o pipefail
"$@" 2>&1 | while IFS= read -r line; do
  echo "$line" >> "$OUT/run.log"
  if [[ "$line" == *"$MARKER "* ]]; then
    name="${line##*"$MARKER" }"; name="${name%%[^A-Za-z0-9_-]*}"
    [ -n "$name" ] || continue
    if adb_ exec-out screencap -p > "$OUT/.$name.tmp" 2>/dev/null && [ -s "$OUT/.$name.tmp" ]; then mv "$OUT/.$name.tmp" "$OUT/$name.png"; echo "shot  $name"; else rm -f "$OUT/.$name.tmp"; fi
  fi
done
TOUR_STATUS=${PIPESTATUS[0]}
[ -n "$GRANT" ] && kill "$GRANT" 2>/dev/null
demo exit
echo "--- last lines of $OUT/run.log"
tail -8 "$OUT/run.log"
ls "$OUT"/*.png 2>/dev/null | wc -l | xargs echo "screenshots saved:"
[ "${TOUR_STATUS:-0}" -eq 0 ] || { echo "the tour command exited with status $TOUR_STATUS"; exit "$TOUR_STATUS"; }
