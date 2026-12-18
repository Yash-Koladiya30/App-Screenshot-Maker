// Turns screenshots.json into fully resolved slide data for the browser renderer.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildTones, customTone, parseHex } from './color.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SPECS = JSON.parse(fs.readFileSync(path.join(ROOT, 'specs', 'stores.json'), 'utf8'));

const LAYOUTS = ['hero', 'device-bottom', 'device-top', 'duo', 'list', 'canvas'];
/** What a free element can be. See skills/app-screenshot-maker/references/canvas.md. */
export const ELEMENT_TYPES = ['text', 'image', 'device', 'shot', 'shape', 'svg', 'icon'];
export const SHAPES = ['rect', 'circle', 'pill', 'ring', 'blob', 'arc', 'wave', 'burst', 'star', 'squiggle', 'dots', 'stripes', 'cloud', 'bubble'];
const LINE_SHAPES = ['ring', 'arc', 'squiggle'];
const TEXT_ROLES = ['headline', 'sub', 'eyebrow', 'label', 'number'];
const BLENDS = ['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-dodge', 'color-burn', 'hard-light', 'soft-light', 'difference', 'exclusion', 'hue', 'saturation', 'color', 'luminosity', 'plus-lighter'];
// Shadow presets, in units (about 1% of the canvas width). `glow` takes the accent colour when it is used.
const SHADOWS = {
  none: [],
  soft: [{ x: 0, y: 1.2, blur: 3.2, color: 'rgba(0,0,0,.2)' }],
  deep: [{ x: 0, y: 1.4, blur: 3, color: 'rgba(0,0,0,.26)' }, { x: 0, y: 6, blur: 14, color: 'rgba(0,0,0,.36)' }],
  float: [{ x: 0, y: 2, blur: 4, color: 'rgba(0,0,0,.18)' }, { x: 0, y: 11, blur: 13, color: 'rgba(0,0,0,.34)' }],
};
const RTL = ['ar', 'he', 'fa', 'ur', 'ps', 'sd', 'ug', 'yi', 'dv'];
const TONES = ['dark', 'light', 'tint', 'brand'];
export const ENGINES = ['spotlight', 'paper', 'blocks', 'arch', 'scatter', 'contour', 'grid', 'dots', 'rays', 'bands', 'editorial', 'blob', 'wall', 'panel'];
/** Textures inside the `panel` direction's brand panel. */
export const PANEL_TEXTURES = ['contour', 'grid', 'dots', 'none'];
export const SCENES = ['road', 'horizon', 'mountains', 'waves', 'skyline', 'track', 'court', 'plate', 'rings', 'bars', 'calendar', 'pulse', 'circuit', 'pixels', 'stars', 'clouds', 'leaves', 'bubbles', 'route', 'film', 'shelves', 'coins', 'ticket', 'beams', 'field', 'tiles'];
const MODES = ['still', 'scatter', 'pattern', 'hero', 'orbit', 'border'];
const FINISHES = ['cutout', 'riso', 'ink', 'line'];
import os from 'node:os';

const readJson = (f, fallback) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return fallback; } };
let ICONS = null;
export const icons = () => (ICONS ||= readJson(path.join(ROOT, 'renderer', 'motifs', 'icons.json'), {}));
export const USER_THEMES = path.join(process.env.APP_SCREENSHOT_MAKER_HOME || path.join(os.homedir(), '.app-screenshot-maker'), 'themes.json');

/** Built-in themes, then the person's own knowledge base, then this project's. Later ones win. */
export function loadThemes(projectDir) {
  const out = {};
  const take = (file, origin) => { for (const [id, t] of Object.entries(readJson(file, {}).themes || {})) out[id] = { ...t, id, origin }; };
  take(path.join(ROOT, 'specs', 'themes.json'), 'built-in');
  take(USER_THEMES, 'yours');
  if (projectDir) take(path.join(projectDir, 'themes.json'), 'this project');
  return out;
}
export const CLOSERS = ['pills', 'tiles', 'checklist', 'fan', 'orbit', 'badge'];
let TAGS = null, FEATURE = null;
/** Best icon name for a short feature label ("Offline mode" -> wifi-off), or null. */
export function matchIcon(label) {
  TAGS ||= readJson(path.join(ROOT, 'renderer', 'motifs', 'tags.json'), {});
  const words = String(label).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !['and', 'the', 'for', 'with', 'your', 'mode', 'all'].includes(w));
  if (!words.length) return null;
  if (/time[ -]?off|day[s]? off|paid leave/i.test(label)) return icons()['tree-palm'] ? 'tree-palm' : 'calendar';
  // Common feature words first; a wrong-but-plausible icon is worse than a plain tick.
  FEATURE ||= readJson(path.join(ROOT, 'renderer', 'motifs', 'feature-icons.json'), {});
  for (const w of words) {
    const hit = Object.keys(FEATURE).find((k) => w === k || w.replace(/(ing|es|s)$/, '') === k || (k.length > 4 && w.startsWith(k)));
    if (hit) return FEATURE[hit];
  }
  let best = null, bestScore = 0;
  for (const name of Object.keys(icons())) {
    const parts = name.split('-'), tags = TAGS[name] || [];
    let score = 0;
    for (const w of words) {
      const stem = w.replace(/(ing|es|s)$/, '');
      if (name === w || name === stem) score += 6;
      else if (parts.includes(w) || parts.includes(stem)) score += 4;
    }
    score -= parts.length * 0.3; // prefer the plain icon over its variants
    if (score > bestScore) { bestScore = score; best = name; }
  }
  return bestScore >= 3 ? best : 'check';
}
/** A closing-slide form that suits the theme, so the last image is not the same for every app. */
function defaultCloser(cfg, slide) {
  const t = cfg.theme, hasScreens = (slide.screens || []).length >= 3;
  const byLook = { paper: ['tiles', 'badge'], arch: ['badge', 'tiles'], blob: ['tiles', 'orbit'], scatter: ['fan', 'orbit'], rays: ['orbit', 'fan'], dots: ['fan', 'tiles'],
    blocks: ['tiles', 'fan'], bands: ['fan', 'checklist'], grid: ['checklist', 'tiles'], contour: ['checklist', 'badge'], editorial: ['checklist', 'badge'], spotlight: ['tiles', 'checklist'], wall: ['fan', 'tiles'], panel: ['checklist', 'tiles'] }[t.style] || ['tiles', 'checklist'];
  const fromArt = t.art?.mode === 'orbit' || t.art?.scene === 'rings' ? ['orbit'] : [];
  const options = [...fromArt, ...byLook].filter((v) => v !== 'fan' || hasScreens);
  const seed = [...String(cfg.app?.name ?? 'app')].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
  return options[seed % Math.min(2, options.length)] || 'tiles';
}
export const STYLES = ENGINES; // kept for callers that list the plain directions

/** Turns theme.style (a plain direction or a theme id) plus any inline theme.art into final settings. */
export function expandTheme(raw, themes) {
  const id = raw.style ?? 'spotlight';
  const def = ENGINES.includes(id) ? null : themes[id];
  if (!ENGINES.includes(id) && !def) throw new Error(`theme.style "${id}" is not a direction (${ENGINES.join(', ')}) or a known theme. List themes with: node themes.mjs list`);
  const base = def ? { type: def.type, align: def.align, deviceScale: def.deviceScale, finish: def.finish, frame: def.frame, panel: def.panel, eyebrow: def.eyebrow, decor: def.decor } : {};
  for (const k of Object.keys(base)) if (base[k] == null) delete base[k];
  const art = raw.art ?? def?.art ?? null;
  return { ...base, ...raw, style: def ? def.engine ?? 'spotlight' : id, themeId: def ? id : null, art };
}

const TYPES = ['bold', 'calm', 'caps', 'serif'];

export function loadConfig(file) {
  const abs = path.resolve(file);
  const cfg = JSON.parse(fs.readFileSync(abs, 'utf8'));
  cfg.__dir = path.dirname(abs);
  cfg.__file = abs;
  const errs = [];
  if (!cfg.theme?.brand) errs.push('theme.brand is required (run theme.mjs to find it)');
  if (!Array.isArray(cfg.slides) || !cfg.slides.length) errs.push('slides[] is required');
  for (const [i, s] of (cfg.slides || []).entries()) {
    if (s.variant && !CLOSERS.includes(s.variant)) errs.push(`slides[${i}].variant "${s.variant}" is not one of ${CLOSERS.join(', ')}`);
    if (s.layout && !LAYOUTS.includes(s.layout)) errs.push(`slides[${i}].layout "${s.layout}" is not one of ${LAYOUTS.join(', ')}`);
    if (s.tone && !TONES.includes(s.tone)) errs.push(`slides[${i}].tone "${s.tone}" is not one of ${TONES.join(', ')}`);
    if (!s.headline && s.layout !== 'canvas') errs.push(`slides[${i}].headline is required`);
    if (s.elements != null && !Array.isArray(s.elements)) errs.push(`slides[${i}].elements must be a list`);
    if (s.layout === 'canvas' && !(s.elements || []).length) errs.push(`slides[${i}]: a canvas slide needs "elements" (see references/canvas.md)`);
    if (s.color) { try { parseHex(s.color); } catch { errs.push(`slides[${i}].color "${s.color}" is not a hex colour like "#FFE1DC"`); } }
    if (s.style && !ENGINES.includes(s.style)) errs.push(`slides[${i}].style "${s.style}" is not one of ${ENGINES.join(', ')}`);
    if (s.badge && !(typeof s.badge === 'object' && (s.badge.icon || s.badge.text))) errs.push(`slides[${i}].badge needs { "icon": "<motif name>" } or { "text": "16:9" }`);
    if (s.chip && !(typeof s.chip === 'object' && s.chip.icon)) errs.push(`slides[${i}].chip needs { "icon": "<motif name>", "side": "left" | "right" }`);
    if (s.panel?.texture && !PANEL_TEXTURES.includes(s.panel.texture)) errs.push(`slides[${i}].panel.texture "${s.panel.texture}" is not one of ${PANEL_TEXTURES.join(', ')}`);
  }
  for (const [k, v] of Object.entries(cfg.theme?.palette || {})) {
    if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(k)) errs.push(`theme.palette: "${k}" is not a usable name (letters, digits, - and _)`);
    try { parseHex(v); } catch { errs.push(`theme.palette.${k} "${v}" is not a hex colour`); }
  }
  if (cfg.theme?.backdrop && !Array.isArray(cfg.theme.backdrop.elements)) errs.push('theme.backdrop needs { "elements": [ ... ] }');
  cfg.__rawTheme = { ...(cfg.theme || {}) };
  cfg.__themes = loadThemes(cfg.__dir);
  if (cfg.theme) {
    try { cfg.theme = expandTheme(cfg.__rawTheme, cfg.__themes); } catch (e) { errs.push(e.message); }
    const art = cfg.theme.art;
    if (art) {
      if (art.scene && !SCENES.includes(art.scene)) errs.push(`theme.art.scene "${art.scene}" is not one of ${SCENES.join(', ')}`);
      if (art.mode && !MODES.includes(art.mode)) errs.push(`theme.art.mode "${art.mode}" is not one of ${MODES.join(', ')}`);
      if (art.finish && !FINISHES.includes(art.finish)) errs.push(`theme.art.finish "${art.finish}" is not one of ${FINISHES.join(', ')}`);
      const unknown = (art.motifs || []).filter((m) => !icons()[m] && !(art.custom || {})[m]);
      if (unknown.length) errs.push(`theme.art.motifs not found: ${unknown.join(', ')}. Search names with: node themes.mjs motifs <word>`);
    }
  }
  if (cfg.theme?.type && !TYPES.includes(cfg.theme.type)) errs.push(`theme.type "${cfg.theme.type}" is not one of ${TYPES.join(', ')}`);
  for (const [t, f] of Object.entries(cfg.forms || {})) if (!SPECS.targets[t] || !['phone', 'tablet'].includes(f)) errs.push(`forms.${t}: use a known target and "phone" or "tablet"`);
  for (const t of cfg.targets || []) if (!SPECS.targets[t]) errs.push(`unknown target "${t}" (known: ${Object.keys(SPECS.targets).join(', ')})`);
  if (errs.length) throw new Error('screenshots.json:\n  - ' + errs.join('\n  - '));
  cfg.locales ||= ['en'];
  cfg.targets ||= Object.keys(cfg.captures || {}).flatMap((k) => Object.keys(SPECS.targets).filter((t) => SPECS.targets[t].captures === k && !SPECS.targets[t].kind));
  return cfg;
}

const pick = (v, locale, fallback) => (v && typeof v === 'object' && !Array.isArray(v) ? v[locale] ?? v[fallback] ?? Object.values(v)[0] : v);

export function captureDir(cfg, target, locale) {
  const key = SPECS.targets[target].captures;
  const pattern = cfg.captures?.[target] ?? cfg.captures?.[key];
  if (!pattern) return null;
  return path.resolve(cfg.__dir, pattern.replaceAll('{locale}', locale));
}

function findScreen(dir, name) {
  if (!dir) return null;
  for (const ext of ['png', 'jpg', 'jpeg', 'webp']) {
    const f = path.join(dir, `${name}.${ext}`);
    if (fs.existsSync(f)) return f;
  }
  return null;
}

/** Slides that apply to a target, trimmed to the store's maximum. */
export function slidesFor(cfg, target) {
  const spec = SPECS.targets[target];
  if (spec.kind === 'feature') return cfg.featureGraphic ? [{ id: 'feature-graphic', ...cfg.featureGraphic, layout: 'feature' }] : [];
  if (spec.kind === 'header') {
    if (!cfg.header) return [];
    const h = cfg.header;
    // Centre screen first, then one screen per feature tile.
    // Centre screen first, then the screens used as background art at the sides.
    return [{ id: target, lockup: false, ...h, layout: 'header', screens: [h.screen, ...(h.screens || []), ...(h.tiles || []).map((t) => t.screen)].filter(Boolean) }];
  }
  const all = cfg.slides.filter((s) => !(s.skip || []).includes(target) && (!s.only || s.only.includes(target)));
  return { kept: all.slice(0, spec.max), dropped: all.slice(spec.max) }.kept;
}

/** A slide's zoom entries for one target. `zoom` is one entry or a list; `area` is [x, y, w, h] or { default, <target>: [...] }. */
export function zoomsFor(s, target) {
  const list = !s.zoom ? [] : Array.isArray(s.zoom) ? s.zoom : [s.zoom];
  return list.slice(0, 2).map((z) => {
    const a = z.area && !Array.isArray(z.area) ? z.area[target] ?? z.area.default : z.area;
    return a ? { ...z, area: a } : null;
  }).filter(Boolean);
}

export function droppedFor(cfg, target) {
  const spec = SPECS.targets[target];
  if (spec.kind === 'feature' || spec.kind === 'header') return [];
  return cfg.slides.filter((s) => !(s.skip || []).includes(target) && (!s.only || s.only.includes(target))).slice(spec.max);
}

/**
 * The `wall` direction: a faded wall made from the app's own content, behind the devices.
 * `theme.wall.tiles` lists pieces to use, each { screen, crop: [x, y, w, h] } in fractions of that
 * capture (a thumbnail, a card, a chart). With no tiles, every screen of the set is used whole.
 */
function wallFor(cfg, target, locale, base, url, problems, own) {
  const w = { ...(cfg.theme.wall || {}), ...(own || {}) }; // a slide may bring its own pieces
  const file = (name) => findScreen(captureDir(cfg, target, locale), name) || findScreen(captureDir(cfg, target, base), name);
  let tiles = (w.tiles || []).map((t) => {
    const a = t.crop;
    if (a && (!Array.isArray(a) || a.length !== 4 || a.some((n) => typeof n !== 'number' || n < 0 || n > 1) || a[2] <= 0 || a[3] <= 0 || a[0] + a[2] > 1.001 || a[1] + a[3] > 1.001)) {
      problems.push(`theme.wall.tiles: "crop" for "${t.screen}" must be [x, y, w, h] as fractions of the screenshot`); return null;
    }
    const f = file(t.screen);
    return f ? { src: url(f), crop: a ?? null } : null; // a screen missing on one device family is skipped there
  }).filter(Boolean);
  if (!tiles.length) {
    const names = [...new Set(cfg.slides.flatMap((sl) => sl.screens || []))];
    tiles = names.map(file).filter(Boolean).map((f) => ({ src: url(f), crop: null }));
  }
  const num = (v, lo, hi, d) => (typeof v === 'number' && v >= lo && v <= hi ? v : d);
  return { tiles, angle: num(w.angle, -20, 20, -9), fade: num(w.fade, 0.3, 0.85, null), columns: num(w.columns, 2, 6, null) };
}

/**
 * Resolve one slide. `url(absPath)` maps a local file to something the page can load.
 * Returns { data, problems } - data is null when a screenshot is missing.
 */
export function resolveSlide(cfg, target, locale, index, size, url) {
  const spec = SPECS.targets[target];
  const slides = slidesFor(cfg, target);
  const s = slides[index];
  const problems = [];
  const notes = [];
  const tones = buildTones(cfg.theme);
  const base = cfg.locales[0];
  const dir = captureDir(cfg, target, locale) || captureDir(cfg, target, base);
  const frame = cfg.theme.frame ?? 'device';
  const device = (name) => {
    let f = findScreen(captureDir(cfg, target, locale), name);
    if (!f) {
      f = findScreen(captureDir(cfg, target, base), name);
      if (f && locale !== base) notes.push({ locale, kind: 'capture', name });
    }
    if (!f) { problems.push(`missing capture "${name}" for ${target}/${locale} in ${dir ?? '(no captures path for this target)'}`); return null; }
    return { src: url(f), form: cfg.forms?.[target] ?? spec.form, frame, camera: spec.store === 'google-play' ? cfg.theme.camera ?? 'none' : 'none', finish: cfg.theme.finish ?? 'dark' };
  };
  const toDevices = (sl) => (sl.screens || []).map(device);
  // A canvas slide places its own devices as elements; nothing is placed for it.
  const canvas = s.layout === 'canvas' && !spec.kind;
  const devices = canvas ? [] : toDevices(s);
  const prev = index > 0 ? slides[index - 1] : null;
  const ghost = prev?.bleed && prev.layout === 'duo' && !['ar', 'he', 'fa', 'ur', 'ps', 'sd', 'ug', 'yi', 'dv'].includes(String(locale).split('-')[0]) ? { layout: 'duo', bleed: true, devices: toDevices(prev), fit: prev.fit ?? 'cut', deviceScale: prev.deviceScale ?? cfg.theme.deviceScale ?? (cfg.theme.art ? (cfg.theme.art.scene ? 0.84 : 0.88) : { spotlight: 1, editorial: 0.94, panel: 1 }[prev.style ?? cfg.theme.style ?? 'spotlight'] ?? 0.88), device: prev.device ?? null } : null;
  if (locale !== base && cfg.locales.length > 1) {
    for (const k of ['headline', 'sub']) if (s[k] && (typeof s[k] !== 'object' || !s[k][locale])) notes.push({ locale, kind: 'text', name: s.id ?? String(index + 1) });
  }
  if (devices.includes(null) || ghost?.devices.includes(null)) return { data: null, problems, notes };
  const fontFaces = (cfg.theme.font?.files || []).map((f) => ({
    url: url(path.resolve(cfg.__dir, f.path)), weight: String(f.weight ?? '400'), style: f.style ?? 'normal',
  }));
  // A wrong tone or colour on the header or feature graphic (which loadConfig does not check) is reported, not thrown.
  let slideTone = tones[s.tone ?? 'dark'] ?? tones.dark;
  if (s.tone && !tones[s.tone]) problems.push(`"${s.id ?? target}": tone "${s.tone}" is not one of dark, light, tint, brand`);
  if (s.color) { try { slideTone = customTone(cfg.theme, s.color); } catch { problems.push(`"${s.id ?? target}": color "${s.color}" is not a hex colour`); } }
  // Subject art is the theme's, unless the slide sets its own or switches it off with `art: false`.
  const slideArt = s.art === false ? null : (s.art ?? cfg.theme.art ?? null);
  if (s.chip?.icon && !icons()[s.chip.icon]) problems.push(`chip icon "${s.chip.icon}" not found; search names with: node themes.mjs motifs <word>`);
  if (s.badge?.icon && !icons()[s.badge.icon]) problems.push(`badge icon "${s.badge.icon}" not found; search names with: node themes.mjs motifs <word>`);
  const rtl = RTL.includes(String(locale).split('-')[0]);
  const seed = cfg.theme.seed ?? [...String(cfg.app?.name ?? 'app')].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7);
  const headlineWeight = cfg.theme.font?.headlineWeight ?? ({ calm: 600, serif: 600 }[cfg.theme.type ?? (cfg.theme.style === 'editorial' ? 'serif' : 'bold')] ?? 800);
  const kit = elementKit({ cfg, s, target, locale, base, url, problems, notes, tone: slideTone, tones, device, seed, headlineWeight, canvas });
  const bg = spec.kind ? null : kit.ground(s.bg);
  const elements = (s.elements || []).map((e, ei) => kit.element(e, e?.id ?? `e${ei}`, ei)).filter(Boolean);
  // The set's backdrop: one long drawing across the row; each canvas slide shows its own window of it.
  const place = rtl ? slides.length - 1 - index : index;
  const backdrop = canvas && s.backdrop !== false ? (cfg.theme.backdrop?.elements || []).map((e, ei) => kit.element(e, `bd${ei}`, 1000 + ei, place))
    .filter((e) => e && e.x + e.w > -0.6 && e.x < 1.6) : [];
  if (canvas && !(s.elements || []).some((e) => e && ['device', 'shot'].includes(e.type) && kit.shown(e))) {
    problems.push(`"${s.id ?? index + 1}": a canvas slide must show the real app; add a "device" or "shot" element`);
  }
  const data = {
    W: size.w, H: size.h,
    kind: spec.kind ?? 'shot',
    id: s.id ?? `slide-${index + 1}`,
    layout: s.layout ?? (index === 0 ? 'hero' : 'device-bottom'),
    tone: slideTone,
    bg, backdrop, colors: kit.colors, fonts: kit.fonts,
    align: s.align ?? cfg.theme.align ?? 'left',
    rtl,
    lang: locale,
    decor: canvas ? 'none' : s.decor ?? cfg.theme.decor ?? 'halo',
    style: canvas ? 'spotlight' : s.style ?? cfg.theme.style ?? 'spotlight',
    type: cfg.theme.type ?? (cfg.theme.style === 'editorial' ? 'serif' : 'bold'),
    seed,
    index,
    wall: !canvas && (s.style ?? cfg.theme.style) === 'wall' ? wallFor(cfg, target, locale, base, url, problems, s.wall) : null,
    art: slideArt && !canvas ? {
      ...slideArt,
      motifs: (slideArt.motifs || []).map((m) => (slideArt.custom || {})[m] ?? icons()[m]).filter(Boolean),
    } : null,
    // A small mark in the top corner: an icon on a disc, or a short label in a frame.
    badge: s.badge && !canvas ? { icon: s.badge.icon ? icons()[s.badge.icon] ?? null : null, text: s.badge.text ? String(s.badge.text) : '', side: s.badge.side ?? (index % 2 ? 'left' : 'right') } : null,
    // The `panel` direction: a flat rounded brand panel behind the device. color: brand | soft | auto (alternates).
    panel: (() => { const pn = { ...(cfg.theme.panel || {}), ...(s.panel || {}) }; return { texture: PANEL_TEXTURES.includes(pn.texture) ? pn.texture : 'contour', color: ['brand', 'soft', 'auto'].includes(pn.color) ? pn.color : 'auto' }; })(),
    // A round icon chip beside the device, on the panel's edge: one picture of what the slide is about.
    chip: !canvas && s.chip?.icon && icons()[s.chip.icon] ? { icon: icons()[s.chip.icon], side: s.chip.side === 'right' ? 'right' : s.chip.side === 'left' ? 'left' : (index % 2 ? 'right' : 'left') } : null,
    // How the small label above the headline is drawn: plain letters, or a white pill with a dot.
    eyebrowStyle: cfg.theme.eyebrow === 'pill' ? 'pill' : 'text',
    // Art needs room to be seen, so every direction except the plain one draws the device a little smaller.
    deviceScale: s.deviceScale ?? cfg.theme.deviceScale ?? (cfg.theme.art ? (cfg.theme.art.scene ? 0.84 : 0.88) : { spotlight: 1, editorial: 0.94, panel: 1 }[s.style ?? cfg.theme.style ?? 'spotlight'] ?? 0.88),
    eyebrow: pick(s.eyebrow, locale, base) ?? '',
    font: { family: cfg.theme.font?.family ?? null, faces: fontFaces, headlineWeight },
    // A canvas slide may leave `headline` out: the text element with the headline role is then the headline.
    headline: pick(s.headline, locale, base) ?? elements.find((e) => e.type === 'text' && e.role === 'headline')?.text ?? '',
    sub: pick(s.sub, locale, base) ?? '',
    lockup: canvas || s.lockup === false || !(s.layout === 'hero' || s.layout === 'feature' || s.layout === 'header' || (!s.layout && index === 0)) ? null : {
      name: cfg.app?.name ?? '', icon: cfg.app?.icon ? url(path.resolve(cfg.__dir, cfg.app.icon)) : null,
    },
    fit: s.fit ?? 'cut',
    // Hand placement from the editor: move, resize or tilt the device on this slide.
    device: s.device && typeof s.device === 'object' ? { x: +s.device.x || 0, y: +s.device.y || 0, scale: Math.min(1.6, Math.max(0.4, +s.device.scale || 1)) } : null,
    // Per-slide size of the label, headline and sub line (1 = the set's size).
    textScale: s.textScale && typeof s.textScale === 'object' ? Object.fromEntries(['eyebrow', 'headline', 'sub'].map((k) => [k, Math.min(2, Math.max(0.5, +s.textScale[k] || 1))])) : null,
    // Free elements: the layers of a canvas slide, or extra pieces placed by hand on a fixed layout.
    elements,
    rotate: s.rotate ?? 0,
    // In right-to-left stores the next image sits to the left, so a device running off the right edge would lead nowhere.
    bleed: !!s.bleed && index < slides.length - 1 && !rtl,
    devices, ghost,
    callouts: canvas ? [] : [
      ...(s.callouts || []).map((c, ci) => {
        const f = findScreen(captureDir(cfg, target, locale), c.screen) || findScreen(captureDir(cfg, target, base), c.screen);
        if (!f) problems.push(`missing capture "${c.screen}" for a callout`);
        return f ? { ...c, src: url(f), ci } : null;
      }),
      // Zoom: an area of a shown screen, enlarged in place. Only the area is given; the renderer places it.
      ...zoomsFor(s, target).map((z) => {
        const name = z.screen ?? (s.screens || [])[0], at = (s.screens || []).indexOf(name);
        const a = z.area;
        if (at < 0) { problems.push(`zoom on slide "${s.id}": screen "${name}" is not one of the slide's screens`); return null; }
        if (!Array.isArray(a) || a.length !== 4 || a.some((n) => typeof n !== 'number' || n < 0 || n > 1) || a[2] <= 0 || a[3] <= 0 || a[0] + a[2] > 1.001 || a[1] + a[3] > 1.001) {
          problems.push(`zoom on slide "${s.id}": "area" must be [x, y, w, h] as fractions of the screenshot, each between 0 and 1`); return null;
        }
        return { src: devices[at].src, crop: a, auto: true, device: at, scale: z.scale ?? null, rotate: z.rotate ?? 0 };
      }),
    ].filter(Boolean),
    // The closing slide: features as { label, icon }. An icon is matched to each label when none is given.
    chips: (pick(s.chips, locale, base) || []).map((c) => {
      const label = typeof c === 'string' ? c : pick(c.label, locale, base) ?? '';
      const name = (typeof c === 'object' && c.icon) || matchIcon(typeof c === 'string' ? c : (c.match ?? pick(c.label, base, base) ?? ''));
      return { label, icon: name ? icons()[name] ?? null : null };
    }),
    variant: s.variant ?? cfg.theme.closer ?? defaultCloser(cfg, s),
    tones,
    tiles: (s.tiles || []).map((t, i) => ({ title: pick(t.title, locale, base) ?? '', sub: pick(t.sub, locale, base) ?? '', tone: t.tone ?? ['brand', 'dark', 'dark', 'light', 'light', 'dark', 'dark', 'brand'][i % 8], hasScreen: !!t.screen })),
    safe: spec.safe ? { x: spec.safe.x * size.w / spec.sizes[0].w, y: spec.safe.y * size.h / spec.sizes[0].h, w: spec.safe.w * size.w / spec.sizes[0].w, h: spec.safe.h * size.h / spec.sizes[0].h } : null,
    hasCentre: !!s.screen,
    scene: spec.kind === 'header' ? sceneFor(cfg, s, problems, url, devices) : null,
    app: { name: cfg.app?.name ?? '', icon: cfg.app?.icon ? url(path.resolve(cfg.__dir, cfg.app.icon)) : null },
  };
  return { data, problems, notes };
}

let FONT_LIB = null;
const fontLib = () => (FONT_LIB ||= readJson(path.join(ROOT, 'fonts', 'library.json'), []));
const clampN = (v, lo, hi, d) => (v == null || v === '' || !Number.isFinite(+v) ? d : Math.min(hi, Math.max(lo, +v)));
const okCrop = (a) => Array.isArray(a) && a.length === 4 && !a.some((n) => typeof n !== 'number' || n < 0 || n > 1) && a[2] > 0 && a[3] > 0 && a[0] + a[2] <= 1.001 && a[1] + a[3] <= 1.001;

/**
 * Everything a free element needs resolved before the page sees it: colour tokens, files, fonts,
 * per-language text, defaults by role. Used for a slide's `elements` and for `theme.backdrop`.
 */
function elementKit({ cfg, s, target, locale, base, url, problems, notes, tone, tones, device, seed, headlineWeight, canvas }) {
  const sid = s.id ?? target;
  const named = { ...(cfg.theme.palette || {}), brand: cfg.theme.brand, ink: tones.dark.bg, paper: tones.light.bg, bg: tone.bg, fg: tone.fg, accent: tone.accent, muted: tone.muted };
  const fade = (c, a) => {
    const m = /^rgba?\(([^)]+)\)$/.exec(c);
    if (m) { const p = m[1].split(',').map(Number); return `rgba(${p[0]},${p[1]},${p[2]},${+((p[3] ?? 1) * a).toFixed(3)})`; }
    try { const [r, g, b] = parseHex(c); return `rgba(${r},${g},${b},${+a.toFixed(3)})`; } catch { return c; }
  };
  /** "#hex", "$token" or either with "/alpha" (0 to 100) -> a CSS colour. */
  const col = (v, what) => {
    if (v == null || v === '') return null;
    if (typeof v !== 'string') { problems.push(`"${sid}": ${what} must be a colour (a hex value or a $token)`); return null; }
    const [name, a] = v.split('/');
    let c = name;
    if (name.startsWith('$')) {
      c = named[name.slice(1)];
      if (!c) { problems.push(`"${sid}": colour token "${name}" is not defined; add "${name.slice(1)}" to theme.palette`); return null; }
    } else if (/[<>"';(){}]/.test(name.replace(/^(rgba?|hsla?)\([\d\s.,%/]+\)$/, ''))) { problems.push(`"${sid}": ${what} "${v}" is not a colour`); return null; }
    return a == null ? c : fade(c, clampN(a, 0, 100, 100) / 100);
  };
  /** A colour, or a gradient object as in `bg`. */
  const paint = (v, what) => {
    if (v && typeof v === 'object') {
      const list = (v.radial || v.gradient || []).map((c) => col(c, what)).filter(Boolean);
      if (list.length < 2) { problems.push(`"${sid}": ${what} gradient needs at least two colours`); return list[0] ?? null; }
      return v.radial ? { radial: list, at: Array.isArray(v.at) ? [clampN(v.at[0], -1, 2, 0.5), clampN(v.at[1], -1, 2, 0.5)] : [0.5, 0.5] } : { gradient: list, angle: clampN(v.angle, -360, 360, 180) };
    }
    return col(v, what);
  };
  const css = (p) => (!p || typeof p === 'string' ? p : p.radial ? `radial-gradient(circle at ${p.at[0] * 100}% ${p.at[1] * 100}%, ${p.radial.join(', ')})` : `linear-gradient(${p.angle}deg, ${p.gradient.join(', ')})`);
  const asset = (src, what) => {
    const f = src ? path.resolve(cfg.__dir, String(src)) : null;
    if (!f || !fs.existsSync(f)) { problems.push(`${what} "${src}" on slide "${sid}" was not found`); return null; }
    return f;
  };
  /** The slide's ground: a colour, a gradient, or a picture with an optional dark wash. */
  const ground = (v) => {
    if (v == null) return null;
    if (typeof v === 'object' && v.image) {
      const f = asset(v.image, 'background image');
      return f ? { image: url(f), dim: clampN(v.dim, 0, 1, 0), css: col(v.color, 'bg.color') } : null;
    }
    const p = paint(v, 'bg');
    if (typeof p === 'string') named.bg = p; // $bg is the colour actually behind the elements
    return p ? { css: css(p) } : null;
  };
  const fonts = [];
  const fontFor = (name) => {
    if (!name) return null;
    if (name === cfg.theme.font?.family) return name;
    const key = String(name).toLowerCase(), f = fontLib().find((x) => x.id === key || x.name.toLowerCase() === key);
    if (!f) { problems.push(`"${sid}": font "${name}" is not in the font gallery (fonts/library.json)`); return null; }
    const family = `elt-${f.id}`;
    if (!fonts.some((x) => x.family === family)) fonts.push({ family, url: url(path.join(ROOT, 'fonts', f.title)), weight: '100 900' });
    return family;
  };
  const shadow = (v, type, legacy) => {
    if (v == null) return legacy ? 'legacy' : type === 'shot' ? SHADOWS.soft : null;
    if (v === true) return legacy ? 'legacy' : SHADOWS.soft;
    if (v === false || v === 'none') return [];
    if (v === 'glow') return [{ x: 0, y: 0, blur: 2.4, color: fade(tone.accent, 0.7) }, { x: 0, y: 0, blur: 9, color: fade(tone.accent, 0.55) }];
    if (typeof v === 'string') { if (SHADOWS[v]) return SHADOWS[v]; problems.push(`"${sid}": shadow "${v}" is not one of none, soft, deep, float, glow`); return null; }
    return [{ x: clampN(v.x, -40, 40, 0), y: clampN(v.y, -40, 40, 2), blur: clampN(v.blur, 0, 60, 5), color: col(v.color, 'shadow.color') ?? 'rgba(0,0,0,.4)' }];
  };
  const ROLE = {
    headline: { size: 9.2, weight: headlineWeight, lineHeight: 1.03, tracking: -0.035, maxLines: 3 },
    sub: { size: 4.05, weight: 500, lineHeight: 1.3, tracking: -0.01, color: '$muted' },
    eyebrow: { size: 2.9, weight: 700, lineHeight: 1.2, tracking: 0.08, color: '$accent', case: 'upper' },
    label: { size: 3.2, weight: 600, lineHeight: 1.2, tracking: 0 },
    number: { size: 24, weight: headlineWeight, lineHeight: 0.92, tracking: -0.05, maxLines: 1 },
  };
  const tilt = (t) => (t && typeof t === 'object' && (+t.x || +t.y) ? { x: clampN(t.x, -70, 70, 0), y: clampN(t.y, -70, 70, 0) } : null);
  const shown = (e) => (!e.only || e.only.includes(target)) && !(e.skip || []).includes(target) && (!Array.isArray(e.locales) || e.locales.includes(locale));

  /** One element, resolved. `shift` moves a backdrop element left by the slide's place in the row. */
  const element = (e, id, n, shift = 0) => {
    if (!e || typeof e !== 'object' || !shown(e)) return null;
    const type = e.type ?? 'text', what = `element "${id}"`;
    if (!ELEMENT_TYPES.includes(type)) { problems.push(`"${sid}": ${what} has type "${type}"; use one of ${ELEMENT_TYPES.join(', ')}`); return null; }
    if (e.blend && !BLENDS.includes(e.blend)) problems.push(`"${sid}": ${what} blend "${e.blend}" is not a CSS blend mode`);
    const at = {
      id, type, x: (+e.x || 0) - shift, y: +e.y || 0, w: Math.max(0.01, +e.w || (type === 'icon' ? 0.12 : 0.4)), h: e.h == null ? null : Math.max(0.002, +e.h || 0.1),
      rotate: +e.rotate || 0, opacity: clampN(e.opacity, 0, 1, 1), blend: BLENDS.includes(e.blend) ? e.blend : null,
      shadow: shadow(e.shadow, type, type === 'image' && !canvas && !shift),
    };
    if (type === 'text') {
      if (e.role && !TEXT_ROLES.includes(e.role)) problems.push(`"${sid}": ${what} role "${e.role}" is not one of ${TEXT_ROLES.join(', ')}`);
      const r = ROLE[e.role] || { size: 4, weight: 600, lineHeight: 1.12, tracking: -0.01 };
      // A headline or sub element with no words of its own shows the slide's.
      const own = e.text ?? (e.role === 'headline' ? s.headline : e.role === 'sub' ? s.sub : null);
      if (own && locale !== base && cfg.locales.length > 1 && (typeof own !== 'object' || !own[locale])) notes.push({ locale, kind: 'text', name: sid });
      const st = e.stroke && typeof e.stroke === 'object' ? { color: col(e.stroke.color ?? '$ink', 'stroke.color'), width: clampN(e.stroke.width, 0.05, 4, 0.4) } : null;
      return {
        ...at, h: null, role: TEXT_ROLES.includes(e.role) ? e.role : null, text: String(pick(own, locale, base) ?? ''),
        size: clampN(e.size, 1.5, 90, r.size), weight: +e.weight || r.weight, align: ['left', 'center', 'right'].includes(e.align) ? e.align : (canvas || shift ? 'left' : 'center'),
        color: col(e.color ?? r.color, 'color'), lineHeight: clampN(e.lineHeight, 0.7, 2.4, r.lineHeight), tracking: clampN(e.tracking, -0.12, 0.6, r.tracking),
        case: (e.case ?? r.case) === 'upper' ? 'upper' : null, maxLines: clampN(e.maxLines, 1, 12, r.maxLines ?? null), stroke: st?.color ? st : null, font: fontFor(e.font),
      };
    }
    if (type === 'image') {
      const f = asset(e.src, 'element image');
      if (!f) return null;
      return { ...at, src: url(f), radius: +e.radius || 0, fit: e.fit === 'contain' ? 'contain' : 'cover', flip: e.flip === 'v' ? 'v' : e.flip ? 'h' : null, mask: ['circle', 'blob'].includes(e.mask) ? e.mask : null, seed: (+e.seed || seed) + n };
    }
    if (type === 'device') {
      const dv = e.screen ? device(e.screen) : (problems.push(`"${sid}": ${what} needs a "screen"`), null);
      if (!dv) return null;
      return { ...at, h: null, src: dv.src, dev: { form: dv.form, camera: dv.camera, frame: ['device', 'none'].includes(e.frame) ? e.frame : dv.frame, finish: ['dark', 'light'].includes(e.finish) ? e.finish : dv.finish }, tilt: tilt(e.tilt), perspective: clampN(e.perspective, 300, 20000, 2400) };
    }
    if (type === 'shot') {
      const dv = e.screen ? device(e.screen) : (problems.push(`"${sid}": ${what} needs a "screen"`), null);
      if (!dv) return null;
      if (e.crop && !okCrop(e.crop)) { problems.push(`"${sid}": ${what} "crop" must be [x, y, w, h] as fractions of the screenshot, each between 0 and 1`); return null; }
      const b = e.border && typeof e.border === 'object' ? { color: col(e.border.color ?? '#FFFFFF', 'border.color'), width: clampN(e.border.width, 0.05, 6, 0.6) } : null;
      return { ...at, h: null, src: dv.src, crop: e.crop ?? [0, 0, 1, 1], radius: clampN(e.radius, 0, 30, 2.6), border: b?.color ? b : null, tilt: tilt(e.tilt), perspective: clampN(e.perspective, 300, 20000, 2400) };
    }
    if (type === 'shape') {
      const shape = e.shape ?? 'rect';
      if (!SHAPES.includes(shape)) { problems.push(`"${sid}": ${what} shape "${shape}" is not one of ${SHAPES.join(', ')}`); return null; }
      // Ring, arc and squiggle are lines: `stroke` (or `fill`, if only that is given) is the line's colour.
      const line = LINE_SHAPES.includes(shape);
      const fill = line ? null : paint(e.fill ?? '$accent', 'fill'), stroke = paint(line ? e.stroke ?? e.fill ?? '$accent' : e.stroke, 'stroke');
      return { ...at, shape, fill, stroke, strokeWidth: e.strokeWidth == null ? null : clampN(e.strokeWidth, 0, 30, null), radius: clampN(e.radius, 0, 60, 0), blur: clampN(e.blur, 0, 60, 0), seed: (e.seed == null ? seed : +e.seed || 0) + (e.seed == null ? n : 0) };
    }
    if (type === 'svg') {
      if (typeof e.markup !== 'string' || !e.markup.trim()) { problems.push(`"${sid}": ${what} needs "markup"`); return null; }
      const vb = String(e.viewBox ?? '0 0 100 100').trim().split(/[\s,]+/).map(Number);
      if (vb.length !== 4 || vb.some((v) => !Number.isFinite(v)) || vb[2] <= 0 || vb[3] <= 0) { problems.push(`"${sid}": ${what} viewBox must be four numbers like "0 0 100 100"`); return null; }
      // The drawing is the author's own; scripts and event handlers have no place in an image.
      const markup = e.markup.replace(/<\/?(script|foreignObject|iframe)\b[^>]*>/gi, '').replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
      return { ...at, markup, viewBox: vb, fill: col(e.fill, 'fill'), stroke: col(e.stroke, 'stroke'), blur: clampN(e.blur, 0, 60, 0) };
    }
    const icon = (cfg.theme.art?.custom || {})[e.name] ?? icons()[e.name];
    if (!icon) { problems.push(`"${sid}": icon "${e.name}" not found; search names with: node themes.mjs motifs <word>`); return null; }
    return { ...at, h: null, icon, fill: col(e.fill, 'fill'), stroke: col(e.stroke ?? (e.fill ? null : '$accent'), 'stroke'), strokeWidth: clampN(e.strokeWidth, 0.2, 6, 2) };
  };
  return { ground, element, shown, fonts, get colors() { return { ...named }; } };
}

const SCENE_PIECES = ['voice', 'palette', 'align', 'progress', 'social', 'reactions'];
/** The designed header: people cut-outs, interface pieces and the strip under the phrase, checked here. */
function sceneFor(cfg, h, problems, url, devices = []) {
  const design = h.design ?? 'scene';
  if (!['scene', 'columns', 'panel'].includes(design)) problems.push(`header: design "${design}" is not one of scene, columns, panel`);
  const people = (h.people || []).slice(0, 2).map((p, i) => {
    if (!p) return null;
    const o = typeof p === 'string' ? { src: p } : p;
    const f = path.resolve(cfg.__dir, o.src || '');
    if (!o.src || !fs.existsSync(f)) { problems.push(`header: person ${i + 1} image "${o.src}" was not found`); return null; }
    if (!/\.png$/i.test(f)) problems.push(`header: person ${i + 1} should be a PNG cut-out with a transparent background`);
    return { src: url(f), flip: !!o.flip, scale: Math.min(1.4, Math.max(0.6, +o.scale || 1)) };
  });
  const pieces = { left: [], right: [] };
  for (const k of ['left', 'right']) for (const p of (h.pieces?.[k] || [])) {
    if (SCENE_PIECES.includes(p)) pieces[k].push(p); else problems.push(`header: piece "${p}" is not one of ${SCENE_PIECES.join(', ')}`);
  }
  const strip = h.strip ?? 'screens';
  if (!['timeline', 'screens', 'none'].includes(strip)) problems.push(`header: strip "${strip}" is not one of timeline, screens, none`);
  const frames = (h.frames || []).map((f) => path.resolve(cfg.__dir, f)).filter((f) => fs.existsSync(f) || (problems.push(`header: frame "${path.basename(f)}" was not found`), false)).map(url);
  const logos = {};
  if ([...pieces.left, ...pieces.right].includes('social')) for (const n of ['instagram', 'tiktok', 'snapchat']) {
    const m = fs.readFileSync(path.join(ROOT, 'renderer', 'logos', `${n}.svg`), 'utf8').match(/<path d="([^"]+)"/);
    if (m) logos[n] = m[1];
  }
  // design "panel": round icon chips beside the phones and one card lifting a real piece of a screen.
  const chips = (h.chips || []).slice(0, 2).map((n) => { if (!n) return null; if (!icons()[n]) { problems.push(`header: chip icon "${n}" not found; search names with: node themes.mjs motifs <word>`); return null; } return icons()[n]; });
  let card = null;
  if (h.card) {
    const at = (h.screens ?? []).indexOf(h.card.screen), a = h.card.crop;
    if (at < 0 || !devices[at]) problems.push(`header: card screen "${h.card.screen}" is not one of the header's screens`);
    else if (!Array.isArray(a) || a.length !== 4 || a.some((n) => typeof n !== 'number' || n < 0 || n > 1)) problems.push('header: card.crop must be [x, y, w, h] as fractions of the screenshot');
    else card = { src: devices[at].src, crop: a, aspect: devices[at].aspect ?? null };
  }
  const texture = PANEL_TEXTURES.includes(h.texture) ? h.texture : 'contour';
  return { design, accent: h.accent ?? 'box', people, pieces, strip, frames, logos, chips, card, texture };
}
