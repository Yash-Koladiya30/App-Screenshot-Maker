#!/usr/bin/env node
// Checks exported images against the store rules in specs/stores.json.
//   node validate.mjs --out <output> [--config screenshots.json]
// Exit code 1 when something would be rejected at upload.
import fs from 'node:fs';
import path from 'node:path';
import { SPECS } from './lib/deck.mjs';
import { readHeader } from './lib/png.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1] ?? true] : null)).filter(Boolean));
const out = path.resolve(String(args.out || 'output'));
const errors = [], warnings = [], ok = [];

for (const [target, spec] of Object.entries(SPECS.targets)) {
  const base = path.join(out, spec.store, target);
  if (!fs.existsSync(base)) continue;
  for (const sizeDir of fs.readdirSync(base)) {
    if (sizeDir.startsWith('.') || !fs.statSync(path.join(base, sizeDir)).isDirectory()) continue;
    const allowed = spec.sizes.find((s) => `${s.w}x${s.h}` === sizeDir || `${s.h}x${s.w}` === sizeDir);
    if (!allowed) { errors.push(`${target}/${sizeDir}: not a size ${spec.label} accepts`); continue; }
    for (const locale of fs.readdirSync(path.join(base, sizeDir))) {
      if (locale.startsWith('.')) continue;
      const dir = path.join(base, sizeDir, locale);
      if (!fs.statSync(dir).isDirectory()) continue;
      const files = fs.readdirSync(dir).filter((f) => /\.(png|jpe?g)$/i.test(f)).sort();
      const where = `${target}/${sizeDir}/${locale}`;
      if (files.length < spec.min) errors.push(`${where}: ${files.length} images, store needs at least ${spec.min}`);
      if (files.length > spec.max) errors.push(`${where}: ${files.length} images, store allows ${spec.max}`);
      if (spec.recommendedMin && files.length < spec.recommendedMin) warnings.push(`${where}: fewer than ${spec.recommendedMin} images, not eligible for Play recommendations`);
      for (const f of files) {
        const p = path.join(dir, f);
        const h = readHeader(p);
        if (!h) { errors.push(`${where}/${f}: not a PNG or JPEG`); continue; }
        if (`${h.width}x${h.height}` !== sizeDir) errors.push(`${where}/${f}: is ${h.width}x${h.height}`);
        if (h.alpha) errors.push(`${where}/${f}: has an alpha channel`);
        const bytes = fs.statSync(p).size;
        if (spec.maxBytes && bytes > spec.maxBytes) errors.push(`${where}/${f}: ${(bytes / 1048576).toFixed(1)} MB, limit ${(spec.maxBytes / 1048576).toFixed(0)} MB`);
        const long = Math.max(h.width, h.height), short = Math.min(h.width, h.height);
        if (spec.maxRatio && long / short > spec.maxRatio) errors.push(`${where}/${f}: long side is more than ${spec.maxRatio}x the short side`);
      }
      ok.push(`${where}: ${files.length} images`);
    }
  }
}

// Copy check: words the stores do not allow in listing images.
if (args.config) {
  const cfg = JSON.parse(fs.readFileSync(String(args.config), 'utf8'));
  // Every store image must show the real app: a canvas slide needs a device or a shot.
  for (const [i, s] of (cfg.slides || []).entries()) {
    if (s.layout === 'canvas' && !(s.elements || []).some((e) => e && (e.type === 'device' || e.type === 'shot'))) errors.push(`slide "${s.id ?? i + 1}": a canvas slide with no "device" and no "shot" element does not show the app`);
  }
  const words = (list) => (Array.isArray(list) ? list : []).filter((e) => e && (e.type ?? 'text') === 'text').map((e) => e.text);
  const texts = [...(cfg.slides || []), cfg.featureGraphic || {}, cfg.header || {}].flatMap((s) => [s.headline, s.sub, s.eyebrow, ...(Array.isArray(s.chips) ? s.chips : []), ...words(s.elements)]).concat(words(cfg.theme?.backdrop?.elements))
    .flatMap((t) => (t && typeof t === 'object' ? Object.values(t).flat() : [t])).filter((t) => typeof t === 'string');
  const stores = new Set((cfg.targets || []).map((t) => SPECS.targets[t]?.store).filter(Boolean));
  for (const store of stores) {
    for (const word of SPECS.bannedWords[store] || []) {
      const re = new RegExp(`(^|[^a-z0-9])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`, 'i');
      for (const t of texts) if (re.test(t)) warnings.push(`copy: "${t.replace(/\n/g, ' ')}" contains "${word}", which ${store} does not allow as a ranking, price or call-to-action claim - check the wording`);
    }
  }
}

// What the last render could not find or draw (a screen, an image, a font, a colour token) is an error here too.
const reportFile = path.join(out, 'report.json');
if (fs.existsSync(reportFile)) {
  try { for (const e of new Set(JSON.parse(fs.readFileSync(reportFile, 'utf8')).errors || [])) errors.push(`render: ${e}`); } catch { warnings.push('report.json could not be read'); }
}

// Safety net: code changed only for capturing must never be left in the project.
const pending = path.join(path.dirname(out), '.temp-changes', 'manifest.json');
if (fs.existsSync(pending)) {
  const n = JSON.parse(fs.readFileSync(pending, 'utf8')).files.length;
  if (n) errors.push(`${n} temporary code change(s) made for capturing are still in the project. Run: node temp.mjs restore --project <app>`);
}

for (const l of ok) console.log('ok     ' + l);
for (const l of [...new Set(warnings)]) console.log('WARN   ' + l);
for (const l of errors) console.log('ERROR  ' + l);
if (!ok.length && !errors.length) { console.log('ERROR  nothing to check in ' + out); process.exit(1); }
process.exit(errors.length ? 1 : 0);
