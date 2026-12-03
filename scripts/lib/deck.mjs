// Turns screenshots.json into fully resolved slide data for the browser renderer.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildTones } from './color.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SPECS = JSON.parse(fs.readFileSync(path.join(ROOT, 'specs', 'stores.json'), 'utf8'));

const LAYOUTS = ['hero', 'device-bottom', 'device-top', 'duo', 'list'];
const TONES = ['dark', 'light', 'tint', 'brand'];
export const STYLES = ['spotlight', 'paper', 'blocks', 'arch', 'scatter', 'contour', 'grid', 'dots', 'rays', 'bands', 'editorial', 'blob'];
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
    if (s.layout && !LAYOUTS.includes(s.layout)) errs.push(`slides[${i}].layout "${s.layout}" is not one of ${LAYOUTS.join(', ')}`);
    if (s.tone && !TONES.includes(s.tone)) errs.push(`slides[${i}].tone "${s.tone}" is not one of ${TONES.join(', ')}`);
    if (!s.headline) errs.push(`slides[${i}].headline is required`);
  }
  if (cfg.theme?.style && !STYLES.includes(cfg.theme.style)) errs.push(`theme.style "${cfg.theme.style}" is not one of ${STYLES.join(', ')}`);
  if (cfg.theme?.type && !TYPES.includes(cfg.theme.type)) errs.push(`theme.type "${cfg.theme.type}" is not one of ${TYPES.join(', ')}`);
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
  const all = cfg.slides.filter((s) => !(s.skip || []).includes(target) && (!s.only || s.only.includes(target)));
  return { kept: all.slice(0, spec.max), dropped: all.slice(spec.max) }.kept;
}

export function droppedFor(cfg, target) {
  const spec = SPECS.targets[target];
  if (spec.kind === 'feature') return [];
  return cfg.slides.filter((s) => !(s.skip || []).includes(target) && (!s.only || s.only.includes(target))).slice(spec.max);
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
    return { src: url(f), form: spec.form, frame, camera: spec.store === 'google-play' ? cfg.theme.camera ?? 'none' : 'none', finish: cfg.theme.finish ?? 'dark' };
  };
  const toDevices = (sl) => (sl.screens || []).map(device);
  const devices = toDevices(s);
  const prev = index > 0 ? slides[index - 1] : null;
  const ghost = prev?.bleed && prev.layout === 'duo' && !['ar', 'he', 'fa', 'ur', 'ps', 'sd', 'ug', 'yi', 'dv'].includes(String(locale).split('-')[0]) ? { layout: 'duo', bleed: true, devices: toDevices(prev) } : null;
  if (locale !== base && cfg.locales.length > 1) {
    for (const k of ['headline', 'sub']) if (s[k] && (typeof s[k] !== 'object' || !s[k][locale])) notes.push({ locale, kind: 'text', name: s.id ?? String(index + 1) });
  }
  if (devices.includes(null) || ghost?.devices.includes(null)) return { data: null, problems, notes };
  const fontFaces = (cfg.theme.font?.files || []).map((f) => ({
    url: url(path.resolve(cfg.__dir, f.path)), weight: String(f.weight ?? '400'), style: f.style ?? 'normal',
  }));
  const data = {
    W: size.w, H: size.h,
    kind: spec.kind ?? 'shot',
    id: s.id ?? `slide-${index + 1}`,
    layout: s.layout ?? (index === 0 ? 'hero' : 'device-bottom'),
    tone: tones[s.tone ?? 'dark'],
    align: s.align ?? cfg.theme.align ?? 'left',
    rtl: ['ar', 'he', 'fa', 'ur', 'ps', 'sd', 'ug', 'yi', 'dv'].includes(String(locale).split('-')[0]),
    lang: locale,
    decor: s.decor ?? cfg.theme.decor ?? 'halo',
    style: s.style ?? cfg.theme.style ?? 'spotlight',
    type: cfg.theme.type ?? (cfg.theme.style === 'editorial' ? 'serif' : 'bold'),
    seed: cfg.theme.seed ?? [...String(cfg.app?.name ?? 'app')].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7),
    index,
    // Art needs room to be seen, so every direction except the plain one draws the device a little smaller.
    deviceScale: s.deviceScale ?? cfg.theme.deviceScale ?? ({ spotlight: 1, editorial: 0.94 }[s.style ?? cfg.theme.style ?? 'spotlight'] ?? 0.88),
    eyebrow: pick(s.eyebrow, locale, base) ?? '',
    font: { family: cfg.theme.font?.family ?? null, faces: fontFaces, headlineWeight: cfg.theme.font?.headlineWeight ?? ({ calm: 600, serif: 600 }[cfg.theme.type ?? (cfg.theme.style === 'editorial' ? 'serif' : 'bold')] ?? 800) },
    headline: pick(s.headline, locale, base),
    sub: pick(s.sub, locale, base) ?? '',
    lockup: s.lockup === false || !(s.layout === 'hero' || s.layout === 'feature' || (!s.layout && index === 0)) ? null : {
      name: cfg.app?.name ?? '', icon: cfg.app?.icon ? url(path.resolve(cfg.__dir, cfg.app.icon)) : null,
    },
    fit: s.fit ?? 'cut',
    rotate: s.rotate ?? 0,
    // In right-to-left stores the next image sits to the left, so a device running off the right edge would lead nowhere.
    bleed: !!s.bleed && index < slides.length - 1 && !['ar', 'he', 'fa', 'ur', 'ps', 'sd', 'ug', 'yi', 'dv'].includes(String(locale).split('-')[0]),
    devices, ghost,
    callouts: (s.callouts || []).map((c) => {
      const f = findScreen(dir, c.screen);
      if (!f) problems.push(`missing capture "${c.screen}" for a callout`);
      return f ? { ...c, src: url(f) } : null;
    }).filter(Boolean),
    chips: (pick(s.chips, locale, base) || []),
  };
  return { data, problems, notes };
}
