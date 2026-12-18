#!/usr/bin/env node
// Renders every slide of screenshots.json at every store size.
//   node render.mjs --config screenshots.json [--out output] [--target iphone,ipad]
//                   [--locale en] [--slide 3] [--all-sizes] [--draft]
// --draft renders only the first size of each target (fast loop while designing).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadConfig, resolveSlide, slidesFor, droppedFor, SPECS, ROOT, STYLES, expandTheme } from './lib/deck.mjs';
import { launch } from './lib/browser.mjs';
import { opaque } from './lib/png.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1]?.startsWith('--') || all[i + 1] == null ? true : all[i + 1]] : null)).filter(Boolean));
if (args.help || process.argv.includes('-h')) {
  console.log(`Usage: node render.mjs --config <screenshots.json> [options]

  --out <dir>          output folder (default: "output" beside the config)
  --target a,b         only these targets (iphone, ipad, android-phone, android-tablet-7, android-tablet-10, feature-graphic)
  --locale a,b         only these languages
  --slide <n>          only slide number n
  --draft              first size of each target only (fast)
  --all-sizes          every size the store accepts, not just the usual ones
  --board [a,b,c|all]  the first three slides in several art directions on one image; nothing else is rendered`);
  process.exit(0);
}
let cfg;
try { cfg = loadConfig(args.config || 'screenshots.json'); } catch (e) { console.error('ERROR  ' + e.message); process.exit(1); }
const out = path.resolve(cfg.__dir, args.out || cfg.out || 'output');
const targets = (args.target ? String(args.target).split(',') : cfg.targets).filter((t) => SPECS.targets[t]);
if (cfg.featureGraphic && !args.target && !targets.includes('feature-graphic')) targets.push('feature-graphic');
if (cfg.header && !args.target) for (const t of ['app-store-header', 'app-store-universal', 'app-store-search']) if (!targets.includes(t)) targets.push(t);
const locales = args.locale ? String(args.locale).split(',') : cfg.locales;
const only = args.slide ? Number(args.slide) - 1 : null;
if (args.slide && !(Number.isInteger(only) && only >= 0)) { console.error('--slide takes a slide number starting at 1'); process.exit(2); }
if (args.target && !targets.length) { console.error(`--target: none of "${args.target}" is a known target (${Object.keys(SPECS.targets).join(', ')})`); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const url = (f) => pathToFileURL(f).href;

const browser = await launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.error('page error:', e.message));
await page.goto(url(path.join(ROOT, 'renderer', 'slide.html')));

// --board [a,b,c]: the first three slides in several art directions on one image, for choosing a direction by eye.
if (args.board) {
  const styles = args.board === true || args.board === 'all' ? STYLES : String(args.board).split(',').map((x) => x.trim()).filter((x) => STYLES.includes(x) || cfg.__themes[x]);
  const target = targets.find((t) => !SPECS.targets[t].kind);
  const size = SPECS.targets[target].sizes[0], locale = locales[0];
  const dir = path.join(out, 'board');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const keepTheme = cfg.theme;
  const cells = [];
  for (const style of styles) {
    // Each candidate brings its own type, alignment and art; only the app's brand, font and seed carry over.
    const { type, align, deviceScale, art, ...own } = cfg.__rawTheme;
    cfg.theme = expandTheme({ ...own, style }, cfg.__themes);
    await page.setViewportSize({ width: size.w, height: size.h });
    const shots = [];
    for (let i = 0; i < Math.min(3, slidesFor(cfg, target).length); i++) {
      const { data } = resolveSlide(cfg, target, locale, i, size, url);
      if (!data) continue;
      await page.evaluate((d) => window.renderSlide(d), data);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const file = path.join(dir, `${style}-${i + 1}.png`);
      fs.writeFileSync(file, await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: size.w, height: size.h } }));
      shots.push(url(file));
    }
    cells.push({ style, shots });
  }
  cfg.theme = keepTheme;
  const th = 430, tw = Math.round((th * size.w) / size.h), cols = Math.min(3, cells.length);
  const cellW = tw * 3 + 16 * 2 + 40, rows = Math.ceil(cells.length / cols);
  await page.setViewportSize({ width: cols * cellW + 40, height: rows * (th + 96) + 40 });
  await page.evaluate(({ cells, tw, th, cellW }) => {
    const s = document.getElementById('stage');
    s.className = '';
    s.style.cssText = 'width:100vw;height:100vh;background:#ececef;display:flex;flex-wrap:wrap;align-content:flex-start;padding:20px;font-family:-apple-system,system-ui,sans-serif;color:#111';
    s.innerHTML = cells.map((c) => `<div style="width:${cellW}px;padding:20px"><div style="font-size:26px;font-weight:700;margin-bottom:12px">${c.style}</div><div style="display:flex;gap:16px">${c.shots.map((x) => `<img src="${x}" style="width:${tw}px;height:${th}px;border-radius:14px">`).join('')}</div></div>`).join('');
    return Promise.all([...s.querySelectorAll('img')].map((i) => i.decode()));
  }, { cells, tw, th, cellW });
  const board = path.join(out, `directions-${target}.png`);
  fs.writeFileSync(board, await page.screenshot({ type: 'png' }));
  await browser.close();
  console.log(`board  ${board}`);
  process.exit(0);
}

// Let the browser finish a resize or redraw before a screenshot; without this a frame from the
// previous viewport size can be captured.
const settle = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const report = { out, files: [], warnings: [], errors: [], sheets: [], hooks: [] };
const gaps = {};
for (const target of targets) {
  const spec = SPECS.targets[target];
  const slides = slidesFor(cfg, target);
  if (!slides.length) continue;
  const dropped = droppedFor(cfg, target);
  if (dropped.length) report.warnings.push(`${target}: store allows ${spec.max}; left out ${dropped.map((s) => s.id).join(', ')}`);
  if (slides.length < spec.min) report.warnings.push(`${target}: store needs at least ${spec.min} screenshots, deck has ${slides.length}`);
  // Drop folders for sizes this target no longer uses, so an old export cannot be uploaded by mistake.
  const tdir = path.join(out, spec.store, target);
  if (only == null && fs.existsSync(tdir)) for (const f of fs.readdirSync(tdir)) if (!spec.sizes.some((z) => `${z.w}x${z.h}` === f)) fs.rmSync(path.join(tdir, f), { recursive: true, force: true });
  let sizes = spec.sizes.filter((s) => args['all-sizes'] || s.default);
  if (cfg.sizes?.[target]) sizes = spec.sizes.filter((s) => cfg.sizes[target].includes(`${s.w}x${s.h}`));
  if (args.draft) sizes = sizes.slice(0, 1);
  for (const locale of locales) {
    for (const [si, size] of sizes.entries()) {
      const dir = path.join(out, spec.store, target, `${size.w}x${size.h}`, locale);
      if (only == null) fs.rmSync(dir, { recursive: true, force: true });
      fs.mkdirSync(dir, { recursive: true });
      await page.setViewportSize({ width: size.w, height: size.h });
      const made = [], mains = [];
      for (let i = 0; i < slides.length; i++) {
        if (only != null && only !== i) continue;
        const { data, problems, notes } = resolveSlide(cfg, target, locale, i, size, url);
        if (si === 0) for (const n of notes) (gaps[`${target}|${n.locale}|${n.kind}`] ||= new Set()).add(n.name);
        if (si === 0) report.errors.push(...problems.map((p) => `${target}: ${p}`));
        if (!data) continue;
        // One bad asset (a missing icon or font, a broken capture) must not end the whole run without a report.
        let info;
        try { info = await page.evaluate((d) => window.renderSlide(d), data); }
        catch (e) { report.errors.push(`${target} ${locale} ${data.id}: could not be drawn (${String(e.message || e).split('\n')[0]})`); continue; }
        // A renamed slide would otherwise leave its old file beside the new one.
        const prefix = String(i + 1).padStart(2, '0') + '-';
        for (const old of fs.readdirSync(dir)) if (old.startsWith(prefix) && old !== `${prefix}${data.id}.png`) fs.rmSync(path.join(dir, old), { force: true });
        await settle();
        const file = path.join(dir, `${String(i + 1).padStart(2, '0')}-${data.id}.png`);
        fs.writeFileSync(file, opaque(await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: size.w, height: size.h } })));
        made.push(file);
        report.files.push({ target, locale, size: `${size.w}x${size.h}`, file, ...info });
        // The first three are what a shopper sees in search results, so they are held to a stricter bar.
        if (si === 0 && i < 3 && !spec.kind) {
          const sl = slides[i], words = String(data.headline).replace(/[*\n]/g, ' ').trim().split(/\s+/).length;
          const thumbPt = +(info.headlinePx * 114 / size.w).toFixed(1);
          const hook = (m) => report.warnings.push(`${target} first-three #${i + 1} (${data.id}): ${m}`);
          // On a canvas slide the text element with the headline role is the headline.
          const noHead = info.canvas && !info.canvas.hasHeadline, isCanvas = (x) => x.layout === 'canvas';
          if (data.layout === 'list') hook('is a feature list; the first three must show the app in use');
          if (noHead) hook('has no text element with "role": "headline"; a shopper reads the headline first');
          if (info.textScale < 0.88) hook(`headline shrank to ${Math.round(info.textScale * 100)}%; shorten it`);
          if (info.headlineLines > 2) hook(`headline is ${info.headlineLines} lines; keep it to two`);
          if (words > 7 && data.headline) hook(`headline is ${words} words; aim for seven or fewer`);
          if (thumbPt < 9 && !noHead) hook(`headline is about ${thumbPt}pt at search-result size; too small to read`);
          if (i > 0 && !isCanvas(sl) && !isCanvas(slides[i - 1]) && !(data.style === 'panel' && data.panel?.color === 'auto') && (sl.tone ?? 'dark') === (slides[i - 1].tone ?? 'dark')) hook('has the same tone as the image before it; they blur together in a row'); // panel sets alternate their panels instead
          report.files[report.files.length - 1].thumbHeadlinePt = thumbPt;
        }
        if (si === 0 && locale === locales[0]) {
          // Free elements: what the designer placed by hand, checked the same way on every layout.
          const at = `${target} ${data.id}`, nt = info.notes;
          for (const f of nt?.failed || []) report.errors.push(`${at}: element "${f.id}" could not be drawn (${f.why})`);
          for (const t of nt?.texts || []) {
            if (t.shrink < 0.8) report.warnings.push(`${at}: text "${t.id}" had to shrink to ${Math.round(t.shrink * 100)}% to fit; shorten it, widen "w" or lower "size"`);
            if (t.maxLines && t.lines > t.maxLines) report.warnings.push(`${at}: text "${t.id}" is ${t.lines} lines, over its maxLines of ${t.maxLines}`);
          }
          for (const o of nt?.overlaps || []) report.warnings.push(`${at}: text "${o.text}" covers ${Math.round(o.share * 100)}% of its area on the screen of "${o.on}"; move it clear of the app's own content`);
          for (const [a, b] of nt?.collide || []) report.warnings.push(`${at}: texts "${a}" and "${b}" overlap on this target; text size follows the width but "y" follows the height, so a squat canvas squeezes a stack. Space them out, or give this target its own elements with "only"`);
          for (const z of nt?.enlarged || []) report.warnings.push(`${at}: shot "${z.id}" is drawn at ${z.by}x the capture's own pixels and will look soft; make it smaller, crop a larger piece or capture at a higher resolution`);
          if (info.canvas) {
            if (info.canvas.realWidth > 0 && info.canvas.realWidth < 0.38) report.warnings.push(`${at}: the app is small (widest screen or shot is ${Math.round(info.canvas.realWidth * 100)}% of the canvas width); enlarge the device or add a "shot" of the part that matters`);
            if (i >= 3 && info.canvas.hasHeadline && info.headlinePx * 114 / size.w < 9) report.warnings.push(`${at}: headline is about ${(info.headlinePx * 114 / size.w).toFixed(1)}pt at search-result size; too small to read`);
          }
          if (!spec.kind && info.main) mains.push({ id: data.id, ...info.main });
        }
        if (si === 0) {
          if (info.textScale < 0.75 && spec.kind !== 'header' && !info.canvas) report.warnings.push(`${target} ${data.id}: headline had to shrink to ${Math.round(info.textScale * 100)}% - shorten it`);
          if (info.inSafeArea === false) report.errors.push(`${target}: the header text does not fit Apple's safe area even at the smallest size; shorten the headline`);
          if (info.headlineLines > 3 && !info.canvas) report.warnings.push(`${target} ${data.id}: headline is ${info.headlineLines} lines`);
          if (spec.kind === 'header' && target === 'app-store-header' && locale === locales[0]) {
            // Strict header rules: a phrase over plain colour is not a header; pieces never sit on the phrase.
            if (info.plain) report.warnings.push(`${target}: the header is plain - add "people" (PNG cut-outs) or "pieces" (voice, palette, align, progress, social, reactions) to its sides`);
            if (data.scene && data.scene.design === 'columns') report.warnings.push(`${target}: design "columns" is the old plain layout; the default "scene" is the designed header`);
            const hd = cfg.header || {};
            if (locales.length > 1) for (const k of ['headline', 'sub']) if (hd[k] && typeof hd[k] !== 'object') report.warnings.push(`${target}: header ${k} is in one language only; give it per language like the slides ({ "en": ..., "fr": ... })`);
          }
          if (spec.kind === 'header' && info.moved) report.warnings.push(`${target} ${locale}: ${info.moved} header piece(s) were moved off the phrase or back onto the canvas; check the image`);
        }
      }
      // The template warning: a set is a sequence of compositions, not one composition repeated.
      if (si === 0 && only == null && locale === locales[0]) {
        const near = (a, b) => Math.abs(a.x - b.x) <= 0.02 && Math.abs(a.y - b.y) <= 0.02 && Math.abs(a.w - b.w) <= 0.02;
        const same = mains.map((a) => mains.filter((b) => near(a, b))).sort((a, b) => b.length - a.length)[0] || [];
        if (same.length >= 3) report.warnings.push(`${target}: ${same.length} slides (${same.map((m) => m.id).join(', ')}) have the main device at the same place and size; that is a template, not a design. Vary the composition: scale, angle, crop, a shot instead of a device.`);
      }
      // Contact sheet of the first size: the set as a shopper sees it, side by side.
      if (si === 0 && made.length && only == null) {
        const h = 760, gap = 22, pad = 36;
        const w = Math.round((h * size.w) / size.h);
        const sheetW = pad * 2 + made.length * w + (made.length - 1) * gap;
        await page.setViewportSize({ width: sheetW, height: h + pad * 2 });
        await page.evaluate(({ made, w, h, gap, pad, safe }) => {
          const s = document.getElementById('stage');
          s.className = '';
          s.style.cssText = `width:100vw;height:100vh;background:#f2f2f4;display:flex;gap:${gap}px;padding:${pad}px;`;
          s.innerHTML = made.map((m) => `<div style="position:relative;flex:none"><img src="${m}" style="width:${w}px;height:${h}px;border-radius:${safe ? 10 : Math.round(w * 0.06)}px;display:block">${safe ? `<div style="position:absolute;left:${safe.x * 100}%;top:${safe.y * 100}%;width:${safe.w * 100}%;height:${safe.h * 100}%;outline:3px dashed #ff2d55;font:600 14px sans-serif;color:#ff2d55"><span style="position:absolute;left:0;top:-22px;white-space:nowrap">safe area: all text must be inside</span></div>` : ''}</div>`).join('');
          return Promise.all([...s.querySelectorAll('img')].map((i) => i.decode()));
        }, { made: made.map(url), w, h, gap, pad, safe: spec.safe ? { x: spec.safe.x / size.w, y: spec.safe.y / size.h, w: spec.safe.w / size.w, h: spec.safe.h / size.h } : null });
        const sheet = path.join(out, `sheet-${target}-${locale}.png`);
        fs.writeFileSync(sheet, await page.screenshot({ type: 'png' }));
        report.sheets.push(sheet);
        // Hook preview: the first three at the size they appear in a phone's search results, on light and dark.
        if (!spec.kind && spec.form === 'phone' && made.length >= 3) {
          const tw = 228, th = Math.round((tw * size.h) / size.w), pw = 780;
          await page.setViewportSize({ width: pw * 2 + 60, height: th + 250 });
          await page.evaluate(({ shots, icon, name, sub, tw, th, pw }) => {
            const s = document.getElementById('stage');
            s.className = '';
            s.style.cssText = 'width:100vw;height:100vh;background:#8a8a8f;display:flex;gap:20px;padding:20px;font-family:-apple-system,system-ui,sans-serif';
            const panel = (bg, fg, dim) => `<div style="width:${pw}px;background:${bg};color:${fg};border-radius:28px;padding:32px">
              <div style="display:flex;gap:22px;align-items:center;margin-bottom:28px">${icon ? `<img src="${icon}" style="width:112px;height:112px;border-radius:25px">` : `<div style="width:112px;height:112px;border-radius:25px;background:${dim}"></div>`}
              <div><div style="font-size:34px;font-weight:600">${name}</div><div style="font-size:26px;color:${dim};margin-top:6px">${sub}</div></div></div>
              <div style="display:flex;gap:16px">${shots.map((x) => `<img src="${x}" style="width:${tw}px;height:${th}px;border-radius:22px">`).join('')}</div></div>`;
            s.innerHTML = panel('#ffffff', '#000', '#8a8a8e') + panel('#000000', '#fff', '#98989f');
            return Promise.all([...s.querySelectorAll('img')].map((i) => i.decode()));
          }, { shots: made.slice(0, 3).map(url), icon: cfg.app?.icon ? url(path.resolve(cfg.__dir, cfg.app.icon)) : null, name: cfg.app?.name ?? 'Your app', sub: cfg.app?.subtitle ?? '', tw, th, pw });
          const hookFile = path.join(out, `hook-${target}-${locale}.png`);
          fs.writeFileSync(hookFile, await page.screenshot({ type: 'png' }));
          report.hooks.push(hookFile);
        }
        await page.evaluate(() => { document.getElementById('stage').style.cssText = ''; });
      }
    }
  }
}
await browser.close();

// One line per language and kind of gap, not one per slide.
for (const [key, set] of Object.entries(gaps)) {
  const [target, locale, kind] = key.split('|'), list = [...set].join(', ');
  report.warnings.push(kind === 'capture'
    ? `${target} ${locale}: no ${locale} capture for ${set.size} screen(s) (${list}); the ${cfg.locales[0]} screen is shown under the ${locale} caption. Capture the app in ${locale}.`
    : `${target} ${locale}: ${set.size} slide(s) have no ${locale} caption (${list}); the ${cfg.locales[0]} text is used. Translate them.`);
}
// A full run owns the output folder: targets and languages that are no longer in the config are removed,
// so an old set cannot be uploaded by mistake.
if (only == null && !args.target && !args.locale && !args.board) {
  for (const [t, sp] of Object.entries(SPECS.targets)) {
    const tdir = path.join(out, sp.store, t);
    if (!fs.existsSync(tdir)) continue;
    if (!targets.includes(t)) { fs.rmSync(tdir, { recursive: true, force: true }); continue; }
    for (const sz of fs.readdirSync(tdir)) {
      const sdir = path.join(tdir, sz);
      if (!fs.statSync(sdir).isDirectory()) continue;
      for (const l of fs.readdirSync(sdir)) if (!l.startsWith('.') && !locales.includes(l)) fs.rmSync(path.join(sdir, l), { recursive: true, force: true });
    }
  }
}
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
console.log(`rendered ${report.files.length} images -> ${out}`);
for (const s of report.sheets) console.log('sheet  ' + s);
for (const h of report.hooks) console.log('hook   ' + h);
for (const w of [...new Set(report.warnings)]) console.log('WARN   ' + w);
for (const e of [...new Set(report.errors)]) console.log('ERROR  ' + e);
if (report.errors.length) { console.log('Some slides were not rendered. Fix the errors above and render again.'); process.exit(1); }
