#!/usr/bin/env node
// Finds the app's own brand colour, fonts and icon so the screenshots match the app.
//   node theme.mjs --project <app folder> [--captures <folder of raw screenshots>]
// Prints JSON. Colours declared in source rank above colours measured from pixels.
import fs from 'node:fs';
import path from 'node:path';
import { decode } from './lib/png.mjs';
import { toHex, parseHex, rgbToHsl, contrast, buildTones } from './lib/color.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1] ?? true] : null)).filter(Boolean));
const project = path.resolve(args.project || '.');
const SKIP = new Set(['node_modules', '.git', 'build', 'Pods', '.dart_tool', '.gradle', 'DerivedData', 'dist', '.next', 'vendor', '.idea', 'output']);

function walk(dir, test, out = [], depth = 0) {
  if (depth > 9 || out.length > 4000) return out;
  let list = [];
  try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of list) {
    if (SKIP.has(e.name) || (e.name.startsWith('.') && e.name !== '.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, test, out, depth + 1);
    else if (test(p)) out.push(p);
  }
  return out;
}
const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const rel = (f) => path.relative(project, f);
const candidates = [];
const add = (hex, source, weight) => {
  try { candidates.push({ hex: toHex(parseHex(hex)), source, weight }); } catch { /* not a colour */ }
};
const argb = (v) => '#' + v.slice(-6);

// ---- Flutter -----------------------------------------------------------------
const isFlutter = fs.existsSync(path.join(project, 'pubspec.yaml'));
const fonts = [];
let googleFont = null;
if (isFlutter) {
  const counts = new Map();
  for (const f of walk(path.join(project, 'lib'), (p) => p.endsWith('.dart'))) {
    const src = read(f);
    for (const m of src.matchAll(/(seedColor|primary|primaryColor|colorSchemeSeed|brand\w*|accent\w*)\s*[:=]\s*(?:const\s+)?Color\(0x([0-9a-fA-F]{8})\)/g)) {
      const key = m[1].toLowerCase();
      add(argb(m[2]), `${rel(f)}: ${m[1]}`, key.startsWith('seed') || key === 'colorschemeseed' ? 100 : key.startsWith('primary') ? 90 : key.startsWith('brand') ? 85 : 60);
    }
    for (const m of src.matchAll(/Color\(0x[fF]{2}([0-9a-fA-F]{6})\)/g)) counts.set(m[1].toUpperCase(), (counts.get(m[1].toUpperCase()) || 0) + 1);
    const g = src.match(/GoogleFonts\.(\w+)(?:TextTheme)?\(/);
    if (g && !googleFont) googleFont = g[1].replace(/TextTheme$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
  }
  for (const [hex, n] of [...counts].sort((a, b) => b[1] - a[1]).slice(0, 12)) {
    const [, s, l] = rgbToHsl(parseHex(hex));
    if (s > 0.35 && l > 0.2 && l < 0.85) add(hex, `used ${n}x in lib/`, Math.min(55, 20 + n * 2));
  }
  const pub = read(path.join(project, 'pubspec.yaml'));
  let family = null;
  for (const line of pub.split('\n')) {
    const fam = line.match(/^\s*-\s*family:\s*(.+)$/);
    if (fam) family = fam[1].trim().replace(/['"]/g, '');
    const asset = line.match(/^\s*-\s*asset:\s*(\S+\.(?:ttf|otf|woff2?))/i);
    if (asset && family) {
      const w = [['thin', 100], ['extralight', 200], ['light', 300], ['regular', 400], ['medium', 500], ['semibold', 600], ['extrabold', 800], ['bold', 700], ['black', 900]]
        .find(([k]) => asset[1].toLowerCase().replace(/[-_ ]/g, '').includes(k));
      fonts.push({ family, path: path.join(project, asset[1]), weight: w ? w[1] : 400, style: /italic/i.test(asset[1]) ? 'italic' : 'normal' });
    }
  }
}

// ---- Android -----------------------------------------------------------------
for (const f of walk(project, (p) => /res[\\/]values[^\\/]*[\\/](colors|themes|styles)\.xml$/.test(p))) {
  for (const m of read(f).matchAll(/<color name="([^"]+)">\s*#([0-9a-fA-F]{6,8})\s*<\/color>/g)) {
    const n = m[1].toLowerCase();
    if (/primary|brand|accent|seed/.test(n) && !/dark|variant|container|on_?primary|text/.test(n)) add(argb(m[2]), `${rel(f)}: ${m[1]}`, /primary|brand|seed/.test(n) ? 88 : 60);
  }
}
for (const f of walk(project, (p) => /ui[\\/]theme[\\/]Color\.kt$/.test(p))) {
  for (const m of read(f).matchAll(/val\s+(\w+)\s*=\s*Color\(0x([0-9a-fA-F]{8})\)/g)) if (/primary|brand|seed/i.test(m[1])) add(argb(m[2]), `${rel(f)}: ${m[1]}`, 85);
}

// ---- iOS ---------------------------------------------------------------------
for (const f of walk(project, (p) => /\.colorset[\\/]Contents\.json$/.test(p))) {
  const name = path.basename(path.dirname(f), '.colorset');
  if (!/accent|primary|brand|tint/i.test(name)) continue;
  try {
    const c = JSON.parse(read(f)).colors?.find((x) => x.color?.components)?.color.components;
    if (!c) continue;
    const v = (x) => (String(x).startsWith('0x') ? parseInt(x, 16) : parseFloat(x) <= 1 ? parseFloat(x) * 255 : parseFloat(x));
    add(toHex([v(c.red), v(c.green), v(c.blue)]), `${rel(f)}`, /accent/i.test(name) ? 80 : 88);
  } catch { /* malformed */ }
}

// ---- React Native / Expo / web -------------------------------------------------
for (const name of ['app.json', 'app.config.json']) {
  const f = path.join(project, name);
  if (!fs.existsSync(f)) continue;
  try {
    const e = JSON.parse(read(f)).expo ?? JSON.parse(read(f));
    if (e.primaryColor) add(e.primaryColor, `${name}: primaryColor`, 92);
    if (e.android?.adaptiveIcon?.backgroundColor) add(e.android.adaptiveIcon.backgroundColor, `${name}: adaptiveIcon.backgroundColor`, 40);
  } catch { /* not JSON */ }
}
for (const f of walk(project, (p) => /(tailwind\.config\.\w+|[\\/](theme|colors?|palette|tokens)\.(ts|js|tsx|json|swift|kt))$/i.test(p)).slice(0, 40)) {
  for (const m of read(f).matchAll(/\b(primary|brand|accent|tint)\w*['"]?\s*[:=]\s*(?:\{\s*(?:DEFAULT|500|main)\s*:\s*)?['"](#[0-9a-fA-F]{3,8})['"]/gi)) {
    add(m[2], `${rel(f)}: ${m[1]}`, /primary|brand/i.test(m[1]) ? 86 : 58);
  }
}

// ---- App icon ----------------------------------------------------------------
const iconPaths = [
  ...walk(project, (p) => /AppIcon\.appiconset[\\/].*\.png$/i.test(p)),
  ...walk(project, (p) => /mipmap-xxxhdpi[\\/]ic_launcher(_foreground|_round)?\.png$/.test(p)),
  ...['icon.png', 'app-icon.png', 'app_icon.png', 'logo.png', 'assets/icon.png', 'assets/images/icon.png', 'assets/icon/icon.png', 'assets/app_icon.png', 'assets/logo.png', 'resources/icon.png', 'public/icon.png'].map((p) => path.join(project, p)).filter((p) => fs.existsSync(p)),
];
let icon = null;
for (const p of iconPaths) {
  try { const s = fs.statSync(p).size; if (!icon || s > icon.size) icon = { path: p, size: s }; } catch { /* gone */ }
}

// ---- Pixels: icon and captures -----------------------------------------------
function palette(file) {
  const img = decode(file);
  const step = Math.max(1, Math.floor(Math.sqrt((img.width * img.height) / 60000)));
  const hue = new Map();
  const quant = new Map();
  let n = 0;
  for (let y = 0; y < img.height; y += step) {
    for (let x = 0; x < img.width; x += step) {
      const i = (y * img.width + x) * 4;
      if (img.data[i + 3] < 200) continue;
      n++;
      const rgb = [img.data[i], img.data[i + 1], img.data[i + 2]];
      const q = rgb.map((v) => v >> 4).join(',');
      quant.set(q, (quant.get(q) || 0) + 1);
      const [h, s, l] = rgbToHsl(rgb);
      if (s < 0.4 || l < 0.2 || l > 0.85) continue;
      const k = Math.round(h / 12) * 12;
      const b = hue.get(k) || { n: 0, r: 0, g: 0, b: 0 };
      b.n++; b.r += rgb[0]; b.g += rgb[1]; b.b += rgb[2];
      hue.set(k, b);
    }
  }
  const bg = [...quant].sort((a, b) => b[1] - a[1])[0];
  const bgRgb = bg ? bg[0].split(',').map((v) => v * 16 + 8) : [255, 255, 255];
  return {
    background: toHex(bgRgb),
    colours: [...hue.values()].sort((a, b) => b.n - a.n).slice(0, 3).map((b) => ({ hex: toHex([b.r / b.n, b.g / b.n, b.b / b.n]), share: +(b.n / n).toFixed(4) })),
  };
}
const measured = {};
if (icon) {
  try {
    measured.icon = palette(icon.path);
    measured.icon.colours.forEach((c, i) => add(c.hex, 'app icon pixels', 50 - i * 12));
  } catch (e) { measured.iconError = e.message; }
}
let uiMode = null;
if (args.captures) {
  const dir = path.resolve(String(args.captures));
  const files = walk(dir, (p) => p.endsWith('.png')).slice(0, 8);
  const tally = new Map();
  let dark = 0;
  for (const f of files) {
    try {
      const p = palette(f);
      if (contrast(parseHex(p.background), [255, 255, 255]) > 4.5) dark++;
      for (const c of p.colours) if (c.share > 0.002) tally.set(c.hex, (tally.get(c.hex) || 0) + c.share);
    } catch { /* unreadable */ }
  }
  uiMode = files.length ? (dark > files.length / 2 ? 'dark' : 'light') : null;
  measured.captures = [...tally].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([hex, share]) => ({ hex, share: +share.toFixed(4) }));
  measured.captures.forEach((c, i) => add(c.hex, 'capture pixels', 45 - i * 8));
}

// ---- Rank --------------------------------------------------------------------
// Merge near-identical colours, add their weights, prefer saturated ones.
const merged = [];
for (const c of candidates.sort((a, b) => b.weight - a.weight)) {
  const rgb = parseHex(c.hex);
  const near = merged.find((m) => parseHex(m.hex).every((v, i) => Math.abs(v - rgb[i]) < 22));
  if (near) {
    // An exact value written in the code beats an average measured from pixels.
    if (near.sources.every((x) => x.includes('pixels')) && !c.source.includes('pixels')) near.hex = c.hex;
    near.weight += c.weight * 0.35; near.sources.push(c.source);
  } else merged.push({ hex: c.hex, weight: c.weight, sources: [c.source] });
}
for (const m of merged) { const [, s] = rgbToHsl(parseHex(m.hex)); if (s < 0.15) m.weight *= 0.5; }
merged.sort((a, b) => b.weight - a.weight);
const brand = merged[0]?.hex ?? null;

const result = {
  project,
  framework: isFlutter ? 'flutter' : fs.existsSync(path.join(project, 'app.json')) ? 'react-native' : walk(project, (p) => p.endsWith('.xcodeproj/project.pbxproj')).length ? 'ios' : fs.existsSync(path.join(project, 'build.gradle')) || fs.existsSync(path.join(project, 'build.gradle.kts')) ? 'android' : 'unknown',
  brand,
  confidence: !brand ? 'none' : merged[0].sources.some((s) => !s.includes('pixels') && !s.startsWith('used ')) ? 'declared in source' : 'measured from pixels - confirm by eye',
  candidates: merged.slice(0, 6).map((m) => ({ hex: m.hex, score: Math.round(m.weight), sources: [...new Set(m.sources)].slice(0, 3) })),
  uiMode,
  icon: icon?.path ?? null,
  fonts: fonts.filter((f) => fs.existsSync(f.path)),
  googleFont,
  measured,
  tones: brand ? buildTones({ brand }) : null,
};
console.log(JSON.stringify(result, null, 2));
