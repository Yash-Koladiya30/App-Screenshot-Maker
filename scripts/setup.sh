#!/bin/bash
# One-time setup: installs the headless-browser driver the renderer needs.
# Uses the Chrome or Edge already on the machine; pass --chromium to download one instead.
set -e
HOME_DIR="${APP_SCREENSHOT_MAKER_HOME:-$HOME/.app-screenshot-maker}"
command -v node >/dev/null || { echo "Node.js 20+ is required: https://nodejs.org"; exit 1; }
mkdir -p "$HOME_DIR"
cd "$HOME_DIR"
[ -f package.json ] || echo '{"name":"app-screenshot-maker-deps","private":true}' > package.json
if [ ! -d node_modules/playwright-core ]; then
  npm install --no-audit --no-fund --silent playwright-core
fi
if [ "$1" = "--chromium" ]; then
  npx --yes playwright-core install chromium
fi
echo "app-screenshot-maker ready in $HOME_DIR"
