#!/usr/bin/env node
// Finds the app's own artwork: characters, illustrations, mascots, stickers, patterns, photos.
// A designer builds a set out of what the app already owns before drawing anything new.
//   node assets.mjs --project <app folder> [--min 256] [--out app-screenshots/assets]
// Lists image files with their size and whether they have transparency (a cut-out that can stand
// in front of a device). With --out it also copies the useful ones there, so `image` elements can
// point at "assets/<name>.png".
import fs from 'node:fs';
import path from 'node:path';
import { readHeader } from './lib/png.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1] ?? true] : null)).filter(Boolean));
const root = path.resolve(String(args.project || '.'));
const min = Number(args.min || 256);
const SKIP = new Set(['node_modules', '.git', 'Pods', 'build', 'DerivedData', '.dart_tool', '.gradle', 'app-screenshots', 'fastlane', '.next', 'dist', 'vendor', 'Carthage']);
const ICONISH = /(^|[-_/ ])(ic|icon|btn|button|tab|arrow|back|close|check|menu|logo|splash|launch)([-_@. ]|$)/i;

const files = [];
(function walk(dir, depth) {
  if (depth > 9) return;
  let list;
  try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of list) {
    if (e.name.startsWith('.') && e.name !== '.') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!SKIP.has(e.name) && !e.name.endsWith('.appiconset') && !e.name.endsWith('.xcframework')) walk(p, depth + 1); }
    else if (/\.(png|jpe?g|webp|gif|svg|json)$/i.test(e.name)) files.push(p);
  }
})(root, 0);

const out = [];
const seen = new Set();
for (const f of files) {
  const ext = path.extname(f).toLowerCase();
  const rel = path.relative(root, f);
  // Keep the largest scale of an image set only (name@3x beats name@2x beats name).
  const base = rel.replace(/@[23]x(?=\.)/i, '');
  if (ext === '.json') {
    // Lottie animations are artwork too; note them, they cannot be placed as stills here.
    if (/lottie|animation/i.test(rel) && fs.statSync(f).size > 4000) out.push({ file: rel, kind: 'lottie', note: 'animation; export a still frame by hand to use it' });
    continue;
  }
  if (ext === '.svg') { out.push({ file: rel, kind: 'vector', bytes: fs.statSync(f).size }); continue; }
  if (ext !== '.png') { const bytes = fs.statSync(f).size; if (bytes > 40000) out.push({ file: rel, kind: 'photo', bytes }); continue; }
  let h;
  try { h = readHeader(f); } catch { continue; }
  if (!h || Math.max(h.width, h.height) < min) continue;
  const key = base;
  const prev = out.find((o) => o.key === key);
  if (prev && prev.width >= h.width) continue;
  if (prev) out.splice(out.indexOf(prev), 1);
  seen.add(key);
  const alpha = h.colorType === 6 || h.colorType === 4 || h.hasTransparency === true;
  out.push({
    key, file: rel, kind: alpha ? 'cut-out' : 'picture', width: h.width, height: h.height,
    iconish: ICONISH.test(rel) || undefined,
    // An asset-catalog image set is named by its folder; loose files by their own name.
    name: /\.imageset$/.test(path.dirname(f)) ? path.basename(path.dirname(f)).replace(/\.imageset$/, '') : path.basename(f, ext).replace(/@[23]x$/i, ''),
  });
}

const useful = out.filter((o) => !o.iconish);
const cut = useful.filter((o) => o.kind === 'cut-out').sort((a, b) => b.width * b.height - a.width * a.height);
const pics = useful.filter((o) => o.kind === 'picture' || o.kind === 'photo');
const copied = [];
if (args.out && args.out !== true) {
  const dest = path.resolve(String(args.out));
  fs.mkdirSync(dest, { recursive: true });
  for (const o of [...cut.slice(0, 60), ...pics.slice(0, 20)]) {
    let name = (o.name || path.basename(o.file, path.extname(o.file))).replace(/[^a-z0-9._-]+/gi, '-');
    for (let n = 2; copied.includes(name + path.extname(o.file).toLowerCase()); n++) name = name.replace(/(-\d+)?$/, '') + '-' + n;
    name += path.extname(o.file).toLowerCase();
    fs.copyFileSync(path.join(root, o.file), path.join(dest, name));
    copied.push(name);
  }
}

const strip = ({ key, iconish, ...o }) => o;
console.log(JSON.stringify({
  project: root,
  cutOuts: cut.slice(0, 60).map(strip),
  pictures: pics.slice(0, 20).map(strip),
  other: out.filter((o) => o.kind === 'vector' || o.kind === 'lottie').slice(0, 20).map(strip),
  copiedTo: copied.length ? { folder: path.resolve(String(args.out)), files: copied } : undefined,
  note: cut.length
    ? 'Open the cut-outs before using them. Artwork the app ships is the strongest raw material a set can have: a character in front of the device, a row of them across the backdrop, one as large as the headline. Use only what the owner has the right to show in a store listing (ask when the artwork is a known character or brand).'
    : 'No large transparent artwork found. The set must be built from the real screens: big crops of them, their colours, and shapes you draw for this app.',
}, null, 2));
