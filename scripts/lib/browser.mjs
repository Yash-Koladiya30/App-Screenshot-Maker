// Finds playwright-core wherever setup.sh put it and launches a browser.
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

export const HOME = process.env.APP_SCREENSHOT_MAKER_HOME || path.join(os.homedir(), '.app-screenshot-maker');

function loadPlaywright() {
  const bases = [HOME, process.cwd(), process.env.CLAUDE_PLUGIN_DATA].filter(Boolean);
  for (const base of bases) {
    for (const name of ['playwright-core', 'playwright']) {
      if (!fs.existsSync(path.join(base, 'node_modules', name))) continue;
      try { return createRequire(path.join(base, 'package.json'))(name); } catch { /* try next */ }
    }
  }
  throw new Error(`playwright-core not found. Run once:  bash "${path.resolve(import.meta.dirname, '..', 'setup.sh')}"`);
}

export async function launch() {
  const { chromium } = loadPlaywright();
  const errors = [];
  for (const opt of [{ channel: 'chrome' }, { channel: 'msedge' }, {}]) {
    try { return await chromium.launch({ ...opt, headless: true }); } catch (e) { errors.push(e.message.split('\n')[0]); }
  }
  throw new Error('No browser could be started. Install Google Chrome, or run setup.sh with --chromium.\n' + errors.join('\n'));
}
