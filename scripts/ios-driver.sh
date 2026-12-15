#!/bin/bash
# Drives an iOS simulator app that contains templates/ios/StoreShotsDriver.swift.
#
#   ios-driver.sh <udid> [--out <dir>] <step>...
#
# Steps:  shot:<name>   save <dir>/<name>.png (default dir: current folder)
#         wait:<secs>   pause
#         anything else is sent to the app ("dump", "tap 220 506", "tab 2", "back", "text Hi", ...)
#                       and the app's answer is printed.
# Prints "NOACK <step>" when the app does not answer within 10 s: it has crashed, is still
# launching, or a system alert has taken it out of the foreground.
set -u
[ $# -ge 2 ] || { echo "usage: ios-driver.sh <udid> [--out dir] <step>..."; exit 2; }
if ! xcrun simctl help >/dev/null 2>&1; then
  [ -d /Applications/Xcode.app ] && export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
fi
UDID="$1"; shift
OUT="."
if [ "${1:-}" = "--out" ]; then OUT="$2"; shift 2; fi
mkdir -p "$OUT"
CMD=/tmp/store_shots_cmd; ACK=/tmp/store_shots_ack
for step in "$@"; do
  case "$step" in
    shot:*) name="${step#shot:}"; xcrun simctl io "$UDID" screenshot "$OUT/$name.png" >/dev/null 2>&1 && echo "shot  $name" ;;
    wait:*) sleep "${step#wait:}" ;;
    *) rm -f "$ACK"; printf '%s\n' "$step" > "$CMD"
       i=0; while [ ! -f "$ACK" ] && [ $i -lt 40 ]; do sleep 0.25; i=$((i+1)); done
       if [ -f "$ACK" ]; then cat "$ACK"; else echo "NOACK $step"; fi ;;
  esac
done
