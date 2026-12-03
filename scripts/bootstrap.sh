#!/bin/bash
# One-step setup for people who paste the install prompt into Claude Code.
# Downloads (or updates) the tool, installs its one dependency, registers the plugin for
# future sessions when the `claude` command is available, and prints where everything is.
# Pass --no-register to skip the plugin registration and only download and set up.
set -e
REPO="https://github.com/Yash-Koladiya30/App-Screenshot-Maker.git"
HOME_DIR="${APP_SCREENSHOT_MAKER_HOME:-$HOME/.app-screenshot-maker}"
ROOT="$HOME_DIR/plugin"

command -v git >/dev/null || { echo "MISSING: git is required. Install it, then run this again."; exit 1; }
command -v node >/dev/null || { echo "MISSING: Node.js 20+ is required: https://nodejs.org"; exit 1; }
NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]")
[ "$NODE_MAJOR" -ge 20 ] || { echo "MISSING: Node.js 20+ is required (found $(node -v))."; exit 1; }

mkdir -p "$HOME_DIR"
if [ -d "$ROOT/.git" ]; then
  git -C "$ROOT" pull -q --ff-only 2>/dev/null || echo "note: could not update, using the copy already here"
else
  git clone -q --depth 1 "$REPO" "$ROOT"
fi
bash "$ROOT/scripts/setup.sh" >/dev/null

# Register as a Claude Code plugin so later sessions have it built in. Never fatal, never waits long.
REGISTERED="no"
if [ "${1:-}" != "--no-register" ] && command -v claude >/dev/null 2>&1; then
  (
    claude plugin marketplace add Yash-Koladiya30/App-Screenshot-Maker </dev/null >/dev/null 2>&1
    claude plugin install app-screenshot-maker@app-screenshot-maker </dev/null >/dev/null 2>&1
  ) &
  PID=$!
  for _ in $(seq 1 45); do kill -0 "$PID" 2>/dev/null || break; sleep 1; done
  if kill -0 "$PID" 2>/dev/null; then kill "$PID" 2>/dev/null; else wait "$PID" 2>/dev/null && REGISTERED="yes"; fi
fi

HAVE=""
if xcrun simctl help >/dev/null 2>&1 || [ -d /Applications/Xcode.app ]; then HAVE="$HAVE ios-simulator"; fi
if command -v adb >/dev/null 2>&1 || [ -x "${ANDROID_HOME:-$HOME/Library/Android/sdk}/platform-tools/adb" ]; then HAVE="$HAVE android"; fi
if command -v flutter >/dev/null 2>&1; then HAVE="$HAVE flutter"; fi
if command -v maestro >/dev/null 2>&1; then HAVE="$HAVE maestro"; fi

echo "APP_SCREENSHOT_MAKER_READY"
echo "PLUGIN_ROOT=$ROOT"
echo "REGISTERED_AS_PLUGIN=$REGISTERED"
echo "CAPTURE_TOOLS=${HAVE:- none}"
echo "NEXT=Read $ROOT/skills/app-screenshot-maker/SKILL.md and follow it. Wherever a skill says \${CLAUDE_PLUGIN_ROOT}, use $ROOT."
