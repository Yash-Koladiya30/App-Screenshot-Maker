#!/usr/bin/env node
// Local editor: the whole set on a canvas, a list of screens on the left and an inspector on the
// right. Change copy, colours, layout and screenshots, drag devices, cards and extra text or images,
// undo and redo, then export. Runs only on this machine (127.0.0.1).
//   node preview.mjs --config screenshots.json [--port 4517]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort, openBrowser, lanAddresses } from './lib/open.mjs';
import { loadConfig, resolveSlide, slidesFor, captureDir, expandTheme, SPECS, ROOT, STYLES } from './lib/deck.mjs';
const DESIGN = JSON.parse(fs.readFileSync(path.join(ROOT, 'specs', 'design.json'), 'utf8'));

const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1] ?? true] : null)).filter(Boolean));
const file = path.resolve(String(args.config || 'screenshots.json'));
// --lan makes the page reachable from other devices on the same network (phone, second computer).
const host = args.lan ? '0.0.0.0' : '127.0.0.1';
const port = await freePort(Number(args.port || 4517), host);
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf' };
const IMAGE = ['.png', '.jpg', '.jpeg', '.webp'];

// Files the page may load: only ones the config itself points at.
const served = new Map();
const url = (f) => { const k = Buffer.from(f).toString('base64url'); served.set(k, f); return `/file/${k}${path.extname(f)}`; };
const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
const raw = (req, limit = 40 * 1024 * 1024) => new Promise((ok, bad) => {
  const parts = []; let n = 0;
  req.on('data', (c) => { n += c.length; if (n > limit) { bad(new Error('too large')); req.destroy(); } else parts.push(c); });
  req.on('end', () => ok(Buffer.concat(parts)));
  req.on('error', bad);
});
const body = async (req) => { const b = await raw(req, 4 * 1024 * 1024); return b.length ? JSON.parse(b.toString('utf8')) : {}; };
// Capture names keep their case: the capture scripts allow it and some disks are case-sensitive.
const safeName = (s) => String(s || '').replace(/\.[A-Za-z0-9]+$/, '').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);

// Undo and redo: the config file as it was before each change, for this session.
const undo = [], redo = [];
const read = () => fs.readFileSync(file, 'utf8');
// What this editor last wrote. If the file differs, someone edited it outside (by hand, or Claude),
// and stepping back through our snapshots would throw that work away.
let lastWritten = null;
const put = (text) => { fs.writeFileSync(file, text); lastWritten = text; };
const write = (cfg) => {
  const now = read();
  if (lastWritten !== null && now !== lastWritten) { undo.length = 0; redo.length = 0; }
  undo.push(now); if (undo.length > 60) undo.shift(); redo.length = 0;
  put(JSON.stringify(cfg, null, 2) + '\n');
};
// Every slide needs its own id for the editor to address it. Missing or repeated ids are filled in once.
function ensureIds() {
  const cfg = JSON.parse(read());
  const seen = new Set(); let changed = false;
  for (const [i, s] of (cfg.slides || []).entries()) {
    if (!s.id || seen.has(s.id)) { let n = i + 1, id = `slide-${n}`; while (seen.has(id)) id = `slide-${++n}`; s.id = id; changed = true; }
    seen.add(s.id);
    // Free elements too: the editor finds the one being dragged by its id.
    const used = new Set((Array.isArray(s.elements) ? s.elements : []).map((e) => e && e.id).filter(Boolean));
    for (const [k, e] of (Array.isArray(s.elements) ? s.elements : []).entries()) {
      if (!e || typeof e !== 'object' || e.id) continue;
      let n = k, id = `e${n}`; while (used.has(id)) id = `e${++n}`;
      s.elements[k] = { id, ...e }; used.add(id); changed = true;
    }
  }
  if (changed) put(JSON.stringify(cfg, null, 2) + '\n');
}
// Only this page may talk to the editor: another site open in the browser must not be able to
// read files or change the project through it.
const allowedHosts = () => new Set([`127.0.0.1:${port}`, `localhost:${port}`, ...(args.lan ? lanAddresses().map((ip) => `${ip}:${port}`) : [])]);
function refused(req) {
  if (!allowedHosts().has(String(req.headers.host || ''))) return 'unknown host';
  const origin = req.headers.origin;
  if (origin && req.method !== 'GET') { try { if (!allowedHosts().has(new URL(origin).host)) return 'foreign origin'; } catch { return 'bad origin'; } }
  return null;
}

// What a slide may carry. Anything else in a save is ignored.
const SLIDE_KEYS = ['layout', 'bg', 'backdrop', 'tone', 'color', 'fit', 'rotate', 'deviceScale', 'device', 'textScale', 'badge', 'screens', 'zoom', 'callouts', 'elements',
  'headline', 'sub', 'eyebrow', 'style', 'wall', 'art', 'chips', 'variant', 'bleed', 'lockup', 'align'];

function capturesFor(cfg, target, locale) {
  const dir = captureDir(cfg, target, locale) || captureDir(cfg, target, cfg.locales[0]);
  if (!dir || !fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => IMAGE.includes(path.extname(f).toLowerCase())).map((f) => path.basename(f, path.extname(f))).sort();
}

const FONTS = path.join(ROOT, 'fonts');
const fontLibrary = () => { try { return JSON.parse(fs.readFileSync(path.join(FONTS, 'library.json'), 'utf8')); } catch { return []; } };

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  try {
    const why = refused(req);
    if (why) return json(res, 403, { error: `refused: ${why}` });
    if (u.pathname === '/' || u.pathname.startsWith('/editor/')) {
      const f = path.join(ROOT, 'editor', u.pathname === '/' ? 'index.html' : path.basename(u.pathname));
      if (!fs.existsSync(f)) return json(res, 404, { error: 'not found' });
      return res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'text/plain', 'cache-control': 'no-store' }).end(fs.readFileSync(f));
    }
    if (u.pathname.startsWith('/renderer/')) {
      const f = path.join(ROOT, 'renderer', path.basename(u.pathname));
      if (!fs.existsSync(f)) return json(res, 404, { error: 'not found' });
      return res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'text/plain', 'cache-control': 'no-store' }).end(fs.readFileSync(f));
    }
    if (u.pathname.startsWith('/file/')) {
      const f = served.get(path.basename(u.pathname, path.extname(u.pathname)));
      // Images and fonts only, whatever path a config points at.
      const kind = MIME[path.extname(f || '').toLowerCase()];
      if (!f || !kind || !/^(image|font)\//.test(kind) || !fs.existsSync(f)) return json(res, 404, { error: 'not found' });
      return res.writeHead(200, { 'content-type': kind }).end(fs.readFileSync(f));
    }
    // Font library: open-licence fonts that ship with the tool. A chosen font is copied next to the
    // config, so the project keeps rendering on any machine.
    if (u.pathname === '/api/fonts') {
      const font = JSON.parse(read()).theme?.font || {};
      return json(res, 200, { fonts: fontLibrary(), title: font.title ?? null, text: font.text ?? null });
    }
    if (u.pathname.startsWith('/fonts/')) {
      const f = path.join(FONTS, path.basename(u.pathname));
      if (path.extname(f) !== '.ttf' || !fs.existsSync(f)) return json(res, 404, { error: 'not found' });
      return res.writeHead(200, { 'content-type': 'font/ttf', 'cache-control': 'max-age=86400' }).end(fs.readFileSync(f));
    }
    if (u.pathname === '/api/font' && req.method === 'POST') {
      const b = await body(req), lib = fontLibrary(), cfg = JSON.parse(read());
      const title = lib.find((x) => x.id === b.title), text = lib.find((x) => x.id === b.text && x.text);
      if (!title || !text) return json(res, 400, { error: 'unknown font' });
      const dir = path.join(path.dirname(file), 'assets', 'fonts');
      fs.mkdirSync(dir, { recursive: true });
      const use = (name, id) => {
        fs.copyFileSync(path.join(FONTS, name), path.join(dir, name));
        const lic = path.join(FONTS, 'licenses', `${id}.txt`);
        if (fs.existsSync(lic)) fs.copyFileSync(lic, path.join(dir, `${id}-LICENSE.txt`));
        return `assets/fonts/${name}`;
      };
      cfg.theme = { ...(cfg.theme || {}), font: {
        family: `${title.name} + ${text.name}`, title: title.id, text: text.id, headlineWeight: Math.max(700, title.weight),
        files: [{ path: use(title.title, title.id), weight: '700 900' }, { path: use(text.text, text.id), weight: '300 600' }],
      } };
      write(cfg);
      return json(res, 200, { ok: true });
    }
    if (u.pathname === '/api/deck') {
      ensureIds();
      const cfg = loadConfig(file);
      const rawCfg = JSON.parse(read());
      const targets = [...cfg.targets, ...(cfg.featureGraphic ? ['feature-graphic'] : []), ...(cfg.header ? ['app-store-header', 'app-store-universal', 'app-store-search'] : [])].filter((t, i, a) => a.indexOf(t) === i);
      return json(res, 200, {
        mtime: fs.statSync(file).mtimeMs, file, app: rawCfg.app || {}, theme: { ...cfg.theme, style: cfg.__rawTheme.style ?? 'spotlight' }, locales: cfg.locales,
        // Everything the theme gallery can offer: the plain directions, then every subject theme.
        styles: [...STYLES.map((id) => ({ id, name: DESIGN.directions[id]?.name ?? id, plain: true, categories: DESIGN.directions[id]?.suits ?? [], idea: DESIGN.directions[id]?.look ?? '' })),
          ...Object.values(cfg.__themes).map((t) => ({ id: t.id, name: t.name, plain: false, categories: t.categories || [], idea: t.idea || '', origin: t.origin }))],
        targets: targets.map((t) => ({ id: t, label: SPECS.targets[t].label, size: SPECS.targets[t].sizes[0], kind: SPECS.targets[t].kind ?? 'shot', count: slidesFor(cfg, t).length, captures: capturesFor(cfg, t, u.searchParams.get('locale') || cfg.locales[0]) })),
        header: rawCfg.header || null, slides: rawCfg.slides, canUndo: undo.length > 0, canRedo: redo.length > 0,
      });
    }
    if (u.pathname === '/api/slide') {
      const cfg = loadConfig(file);
      const t = u.searchParams.get('target');
      if (!SPECS.targets[t]) return json(res, 400, { error: 'unknown target' });
      // `style` previews another theme on the real slide without saving anything (the theme gallery).
      const tryStyle = u.searchParams.get('style');
      if (tryStyle) {
        const rawTheme = { ...cfg.__rawTheme, style: tryStyle };
        for (const k of ['type', 'align', 'deviceScale', 'art']) delete rawTheme[k];
        cfg.theme = expandTheme(rawTheme, cfg.__themes);
      }
      const { data, problems } = resolveSlide(cfg, t, u.searchParams.get('locale') || cfg.locales[0], Number(u.searchParams.get('i')), SPECS.targets[t].sizes[0], url);
      return json(res, 200, { data, problems });
    }
    // One capture as an image, for the pickers (zoom area, card from another screen).
    if (u.pathname === '/api/capture') {
      const cfg = loadConfig(file);
      const t = u.searchParams.get('target'), name = safeName(u.searchParams.get('name'));
      if (!SPECS.targets[t]) return json(res, 400, { error: 'unknown target' });
      const dirs = [captureDir(cfg, t, u.searchParams.get('locale') || cfg.locales[0]), captureDir(cfg, t, cfg.locales[0])].filter(Boolean);
      for (const d of dirs) for (const ext of IMAGE) {
        const f = path.join(d, name + ext);
        if (fs.existsSync(f)) return res.writeHead(200, { 'content-type': MIME[ext], 'cache-control': 'no-store' }).end(fs.readFileSync(f));
      }
      return json(res, 404, { error: 'no such capture' });
    }
    // Add a screenshot (into the captures folder) or an image for an element (into assets/ beside the config).
    if (u.pathname === '/api/upload' && req.method === 'POST') {
      const cfg = loadConfig(file);
      const want = '.' + String(u.searchParams.get('ext') || 'png').toLowerCase();
      const ext = IMAGE.includes(want) ? want : '.png';
      const name = safeName(u.searchParams.get('name')) || 'image';
      const data = await raw(req);
      if (!data.length) return json(res, 400, { error: 'empty file' });
      const asset = u.searchParams.get('kind') === 'asset';
      let dir;
      if (asset) dir = path.join(cfg.__dir, 'assets');
      else {
        const t = u.searchParams.get('target');
        if (!SPECS.targets[t]) return json(res, 400, { error: 'unknown target' });
        dir = captureDir(cfg, t, u.searchParams.get('locale') || cfg.locales[0]) || captureDir(cfg, t, cfg.locales[0]);
        if (!dir) return json(res, 400, { error: 'this target has no captures folder in the config' });
      }
      fs.mkdirSync(dir, { recursive: true });
      // A capture is found by name alone, so keep one file per name.
      if (!asset) for (const e of IMAGE) if (e !== ext) fs.rmSync(path.join(dir, name + e), { force: true });
      fs.writeFileSync(path.join(dir, name + ext), data);
      return json(res, 200, { ok: true, name, src: asset ? `assets/${name}${ext}` : null });
    }
    if (u.pathname === '/api/save' && req.method === 'POST') {
      const patch = await body(req);
      const cfg = JSON.parse(read());
      cfg.theme ||= {};
      if (patch.themeSwitch) for (const k of ['type', 'align', 'deviceScale', 'art']) delete cfg.theme[k];
      if (patch.theme) for (const [k, v] of Object.entries(patch.theme)) { if (v === null) delete cfg.theme[k]; else cfg.theme[k] = v; }
      if (patch.app) cfg.app = { ...(cfg.app || {}), ...patch.app };
      if (patch.slide) {
        const s = cfg.slides.find((x) => x.id === patch.slide.id);
        if (!s) return json(res, 404, { error: 'no such slide' });
        for (const [k, v] of Object.entries(patch.slide.set || {})) {
          if (!SLIDE_KEYS.includes(k)) continue;
          if (v === null || v === undefined) delete s[k]; else s[k] = v;
        }
      }
      // The App Store header: only its own keys can be set from the editor.
      if (patch.header && cfg.header) for (const [k, v] of Object.entries(patch.header)) {
        if (!['headline', 'sub', 'eyebrow', 'design', 'accent', 'screen', 'screens', 'people', 'pieces', 'strip', 'frames', 'tone'].includes(k)) continue;
        if (v === null || v === undefined) delete cfg.header[k]; else cfg.header[k] = v;
      }
      if (patch.all) for (const s of cfg.slides) for (const [k, v] of Object.entries(patch.all)) {
        if (!SLIDE_KEYS.includes(k) || (k === 'fit' && s.layout === 'list')) continue;
        if (v === null) delete s[k]; else s[k] = v;
      }
      const ids = new Set(cfg.slides.map((x) => x.id));
      const freshId = (stem) => { let n = 2, id = stem; while (ids.has(id)) id = `${stem}-${n++}`; ids.add(id); return id; };
      if (patch.add) {
        const at = cfg.slides.findIndex((x) => x.id === patch.add.after);
        const from = cfg.slides[at] || cfg.slides[cfg.slides.length - 1] || {};
        const s = { id: freshId('screen'), layout: 'device-bottom', headline: patch.add.headline ?? 'New headline\nin two lines', sub: '', screens: (from.screens || []).slice(0, 1) };
        for (const k of ['tone', 'color', 'fit', 'wall']) if (from[k] !== undefined) s[k] = structuredClone(from[k]);
        cfg.slides.splice(at < 0 ? cfg.slides.length : at + 1, 0, s);
      }
      if (patch.duplicate) {
        const at = cfg.slides.findIndex((x) => x.id === patch.duplicate);
        if (at >= 0) cfg.slides.splice(at + 1, 0, { ...structuredClone(cfg.slides[at]), id: freshId(cfg.slides[at].id + '-copy') });
      }
      if (patch.remove && cfg.slides.length > 1) cfg.slides = cfg.slides.filter((x) => x.id !== patch.remove);
      if (Array.isArray(patch.order) && patch.order.length === cfg.slides.length && patch.order.every((id) => cfg.slides.some((x) => x.id === id))) {
        cfg.slides = patch.order.map((id) => cfg.slides.find((x) => x.id === id));
      }
      // Refuse a change that would leave the config unusable, so the file on disk always loads.
      const before = read();
      write(cfg);
      try { loadConfig(file); } catch (e) { put(before); undo.pop(); return json(res, 400, { error: e.message }); }
      return json(res, 200, { ok: true });
    }
    if ((u.pathname === '/api/undo' || u.pathname === '/api/redo') && req.method === 'POST') {
      const [from, to] = u.pathname === '/api/undo' ? [undo, redo] : [redo, undo];
      if (lastWritten !== null && read() !== lastWritten) { undo.length = 0; redo.length = 0; return json(res, 200, { ok: false, error: 'The file was changed outside the editor, so there is nothing safe to undo.' }); }
      if (!from.length) return json(res, 200, { ok: false });
      to.push(read());
      put(from.pop());
      return json(res, 200, { ok: true });
    }
    if (u.pathname === '/api/export' && req.method === 'POST') {
      const p = spawn(process.execPath, [path.join(ROOT, 'scripts', 'render.mjs'), '--config', file], { env: process.env });
      let log = '';
      p.stdout.on('data', (d) => (log += d));
      p.stderr.on('data', (d) => (log += d));
      p.on('close', (code) => { let dir = 'output'; try { dir = JSON.parse(read()).out || 'output'; } catch {} json(res, 200, { ok: code === 0, log, out: path.resolve(path.dirname(file), dir) }); });
      return;
    }
    json(res, 404, { error: 'not found' });
  } catch (e) {
    json(res, 500, { error: e.message });
  }
});
server.listen(port, host, () => {
  const address = `http://127.0.0.1:${port}`;
  const opened = args['no-open'] ? false : openBrowser(address);
  console.log(`App Screenshot Maker by Yash Koladiya - editor: ${address}${opened ? '  (opened in your browser)' : ''}`);
  console.log(`Editing ${file}`);
  if (args.lan) for (const ip of lanAddresses()) console.log(`On another device on this network: http://${ip}:${port}`);
  console.log('This page works only while this command is running. Press Ctrl+C to stop it.');
});
