#!/usr/bin/env node
// Renders every slide of screenshots.json at every store size.
//   node render.mjs --config screenshots.json [--out output] [--target iphone,ipad]
//                   [--locale en] [--slide 3] [--all-sizes] [--draft]
// --draft renders only the first size of each target (fast loop while designing).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadConfig, resolveSlide, slidesFor, droppedFor, SPECS, ROOT } from './lib/deck.mjs';
import { launch } from './lib/browser.mjs';
import { opaque } from './lib/png.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1]?.startsWith('--') || all[i + 1] == null ? true : all[i + 1]] : null)).filter(Boolean));
let cfg;
try { cfg = loadConfig(args.config || 'screenshots.json'); } catch (e) { console.error('ERROR  ' + e.message); process.exit(1); }
const out = path.resolve(cfg.__dir, args.out || cfg.out || 'output');
const targets = (args.target ? String(args.target).split(',') : cfg.targets).filter((t) => SPECS.targets[t]);
if (cfg.featureGraphic && !args.target && !targets.includes('feature-graphic')) targets.push('feature-graphic');
const locales = args.locale ? String(args.locale).split(',') : cfg.locales;
const only = args.slide ? Number(args.slide) - 1 : null;
const url = (f) => pathToFileURL(f).href;

const browser = await launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.error('page error:', e.message));
await page.goto(url(path.join(ROOT, 'renderer', 'slide.html')));

const report = { out, files: [], warnings: [], errors: [], sheets: [] };
for (const target of targets) {
  const spec = SPECS.targets[target];
  const slides = slidesFor(cfg, target);
  if (!slides.length) continue;
  const dropped = droppedFor(cfg, target);
  if (dropped.length) report.warnings.push(`${target}: store allows ${spec.max}; left out ${dropped.map((s) => s.id).join(', ')}`);
  if (slides.length < spec.min) report.warnings.push(`${target}: store needs at least ${spec.min} screenshots, deck has ${slides.length}`);
  let sizes = spec.sizes.filter((s) => args['all-sizes'] || s.default);
  if (cfg.sizes?.[target]) sizes = spec.sizes.filter((s) => cfg.sizes[target].includes(`${s.w}x${s.h}`));
  if (args.draft) sizes = sizes.slice(0, 1);
  for (const locale of locales) {
    for (const [si, size] of sizes.entries()) {
      const dir = path.join(out, spec.store, target, `${size.w}x${size.h}`, locale);
      if (only == null) fs.rmSync(dir, { recursive: true, force: true });
      fs.mkdirSync(dir, { recursive: true });
      await page.setViewportSize({ width: size.w, height: size.h });
      const made = [];
      for (let i = 0; i < slides.length; i++) {
        if (only != null && only !== i) continue;
        const { data, problems } = resolveSlide(cfg, target, locale, i, size, url);
        if (si === 0) report.errors.push(...problems.map((p) => `${target}: ${p}`));
        if (!data) continue;
        const info = await page.evaluate((d) => window.renderSlide(d), data);
        const file = path.join(dir, `${String(i + 1).padStart(2, '0')}-${data.id}.png`);
        fs.writeFileSync(file, opaque(await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: size.w, height: size.h } })));
        made.push(file);
        report.files.push({ target, locale, size: `${size.w}x${size.h}`, file, ...info });
        if (si === 0) {
          if (info.textScale < 0.75) report.warnings.push(`${target} ${data.id}: headline had to shrink to ${Math.round(info.textScale * 100)}% - shorten it`);
          if (info.headlineLines > 3) report.warnings.push(`${target} ${data.id}: headline is ${info.headlineLines} lines`);
        }
      }
      // Contact sheet of the first size: the set as a shopper sees it, side by side.
      if (si === 0 && made.length && only == null) {
        const h = 760, gap = 22, pad = 36;
        const w = Math.round((h * size.w) / size.h);
        const sheetW = pad * 2 + made.length * w + (made.length - 1) * gap;
        await page.setViewportSize({ width: sheetW, height: h + pad * 2 });
        await page.evaluate(({ made, w, h, gap, pad }) => {
          const s = document.getElementById('stage');
          s.className = '';
          s.style.cssText = `width:100vw;height:100vh;background:#f2f2f4;display:flex;gap:${gap}px;padding:${pad}px;`;
          s.innerHTML = made.map((m) => `<img src="${m}" style="width:${w}px;height:${h}px;border-radius:${Math.round(w * 0.06)}px;flex:none">`).join('');
          return Promise.all([...s.querySelectorAll('img')].map((i) => i.decode()));
        }, { made: made.map(url), w, h, gap, pad });
        const sheet = path.join(out, `sheet-${target}-${locale}.png`);
        fs.writeFileSync(sheet, await page.screenshot({ type: 'png' }));
        report.sheets.push(sheet);
        await page.evaluate(() => { document.getElementById('stage').style.cssText = ''; });
      }
    }
  }
}
await browser.close();

fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
console.log(`rendered ${report.files.length} images -> ${out}`);
for (const s of report.sheets) console.log('sheet  ' + s);
for (const w of [...new Set(report.warnings)]) console.log('WARN   ' + w);
for (const e of [...new Set(report.errors)]) console.log('ERROR  ' + e);
if (report.errors.length) { console.log('Some slides were not rendered. Fix the errors above and render again.'); process.exit(1); }
