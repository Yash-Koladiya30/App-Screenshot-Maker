// Finds the languages an app is actually translated into, with the evidence for each.
import fs from 'node:fs';
import path from 'node:path';

const SKIP = new Set(['node_modules', '.git', 'build', 'Pods', '.dart_tool', '.gradle', 'DerivedData', 'dist', '.next', 'vendor', '.idea', 'output', 'app-screenshots', '.expo', 'coverage', 'Carthage']);
const CODE_RE = /^[a-z]{2,3}(?:[-_][A-Za-z]{4})?(?:[-_][A-Za-z]{2}|[-_]r[A-Z]{2})?$/;
const LOCALE_DIRS = /^(locales?|i18n|l10n|translations?|lang|langs|languages|messages|intl|strings)$/i;
export const RTL = new Set(['ar', 'he', 'fa', 'ur', 'ps', 'sd', 'ug', 'yi', 'dv']);

const norm = (c) => {
  const [l, ...rest] = String(c).replace(/_/g, '-').replace(/-r([A-Z]{2})$/, '-$1').split('-');
  return [l.toLowerCase(), ...rest.map((p) => (p.length === 2 ? p.toUpperCase() : p[0].toUpperCase() + p.slice(1).toLowerCase()))].join('-');
};
const names = (code) => {
  try {
    const en = new Intl.DisplayNames(['en'], { type: 'language' }).of(code);
    const own = new Intl.DisplayNames([code], { type: 'language' }).of(code);
    return en && en.toLowerCase() !== code.toLowerCase() ? { name: en, nativeName: own } : null;
  } catch { return null; }
};

function walk(dir, visit, depth = 0) {
  if (depth > 9) return;
  let list = [];
  try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of list) {
    if (SKIP.has(e.name) || (e.name.startsWith('.') && e.name !== '.')) continue;
    const p = path.join(dir, e.name);
    visit(p, e);
    if (e.isDirectory()) walk(p, visit, depth + 1);
  }
}
const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const countKeys = (o) => (o && typeof o === 'object' ? Object.entries(o).reduce((n, [k, v]) => n + (k.startsWith('@') ? 0 : typeof v === 'object' ? countKeys(v) : 1), 0) : 0);
const jsonKeys = (f) => { try { return countKeys(JSON.parse(read(f))); } catch { return 0; } };

export function detectLocales(project) {
  const found = new Map(); // code -> { sources:Set, strings:number }
  const rel = (f) => path.relative(project, f);
  const add = (raw, source, strings = 0) => {
    if (!raw || !CODE_RE.test(String(raw).replace(/-/g, '_').replace(/_/g, '-'))) return;
    const code = norm(raw);
    if (!names(code)) return;
    const e = found.get(code) || { sources: new Set(), strings: 0 };
    e.sources.add(source);
    e.strings += strings;
    found.set(code, e);
  };
  let base = null;

  walk(project, (p, e) => {
    const name = e.name, parent = path.basename(path.dirname(p));
    if (e.isDirectory()) {
      // iOS / macOS: es.lproj
      const lproj = name.match(/^([A-Za-z_-]+)\.lproj$/);
      if (lproj && lproj[1] !== 'Base') {
        let n = 0;
        try { for (const f of fs.readdirSync(p)) if (f.endsWith('.strings')) n += (read(path.join(p, f)).match(/^\s*"[^"]+"\s*=/gm) || []).length; } catch { /* unreadable */ }
        add(lproj[1], `${rel(p)}/`, n);
      }
      // Android: res/values-es/strings.xml
      const values = name.match(/^values-([a-z]{2,3}(?:-r[A-Z]{2})?|b\+[a-z]{2,3}(?:\+\w+)*)$/);
      if (values && parent === 'res') {
        const sx = path.join(p, 'strings.xml');
        if (fs.existsSync(sx)) add(values[1].replace(/^b\+/, '').replace(/\+/g, '-'), rel(sx), (read(sx).match(/<string[\s>]/g) || []).length);
      }
      if (name === 'values' && parent === 'res' && fs.existsSync(path.join(p, 'strings.xml'))) {
        found.__androidDefault = (read(path.join(p, 'strings.xml')).match(/<string[\s>]/g) || []).length;
      }
      // JS and others: locales/es/translation.json
      if (LOCALE_DIRS.test(parent) && CODE_RE.test(name)) {
        let n = 0;
        try { for (const f of fs.readdirSync(p)) if (f.endsWith('.json')) n += jsonKeys(path.join(p, f)); } catch { /* unreadable */ }
        add(name, `${rel(p)}/`, n);
      }
      return;
    }
    // Flutter: app_es.arb, intl_es.arb, es.arb
    const arb = name.match(/^(?:[a-z]+_)?([a-z]{2,3}(?:_[A-Za-z]{2,4})?)\.arb$/);
    if (arb) add(arb[1], rel(p), jsonKeys(p));
    // locales/es.json, translations/es.yaml, i18n/es.ts
    const flat = name.match(/^([a-z]{2,3}(?:[-_][A-Za-z]{2,4})?)\.(json|ya?ml|ts|js|dart|po|properties)$/);
    if (flat && LOCALE_DIRS.test(parent)) add(flat[1], rel(p), flat[2] === 'json' ? jsonKeys(p) : 0);
    if (name === 'l10n.yaml') base ??= read(p).match(/template-arb-file:\s*\S*?_?([a-z]{2,3}(?:_[A-Z]{2})?)\.arb/)?.[1] ?? null;
    // Xcode string catalogs
    if (name.endsWith('.xcstrings')) {
      try {
        const cat = JSON.parse(read(p));
        base ??= cat.sourceLanguage ?? null;
        const per = {};
        for (const s of Object.values(cat.strings || {})) for (const l of Object.keys(s.localizations || {})) per[l] = (per[l] || 0) + 1;
        if (cat.sourceLanguage) per[cat.sourceLanguage] = Math.max(per[cat.sourceLanguage] || 0, Object.keys(cat.strings || {}).length);
        for (const [l, n] of Object.entries(per)) add(l, rel(p), n);
      } catch { /* not JSON */ }
    }
    if (name === 'project.pbxproj' && !p.includes('Pods')) {
      const s = read(p);
      base ??= s.match(/developmentRegion = "?([A-Za-z-]+)"?;/)?.[1] ?? null;
      const kr = s.match(/knownRegions = \(([^)]*)\)/)?.[1] ?? '';
      for (const r of kr.split(',').map((x) => x.trim().replace(/"/g, '')).filter((x) => x && x !== 'Base')) add(r, `${rel(p)} knownRegions`);
    }
    if (name === 'locales_config.xml') for (const m of read(p).matchAll(/<locale\s+android:name="([^"]+)"/g)) add(m[1], rel(p));
    if (/^build\.gradle(\.kts)?$/.test(name)) {
      const rc = read(p).match(/resConfigs?\s*\(?([^)\n]+)/)?.[1] ?? read(p).match(/resourceConfigurations\s*\+?=\s*(?:listOf|setOf|\[)([^)\]\n]+)/)?.[1];
      if (rc) for (const m of rc.matchAll(/["']([a-zA-Z-]{2,10})["']/g)) add(m[1], `${rel(p)} resConfigs`);
    }
    // Code that lists supported languages
    if (/\.(dart|ts|tsx|js|jsx|swift|kt)$/.test(name) && !/\.(g|freezed|gen|d)\./.test(name)) {
      let s;
      try { if (fs.statSync(p).size > 400000) return; s = read(p); } catch { return; }
      if (!/supportedLocales|supportedLngs|supportedLanguages|availableLocales|locales\s*[:=]/.test(s)) return;
      const lists = [
        ...s.matchAll(/supportedLocales\s*[:=]\s*(?:const\s*)?(?:<Locale>\s*)?\[([^\]]{2,1500})\]/g),
        ...s.matchAll(/(?:supportedLngs|supportedLanguages|availableLocales|locales)\s*[:=]\s*\[([^\]]{2,800})\]/g),
      ];
      for (const l of lists) {
        for (const m of l[1].matchAll(/Locale\(\s*['"]([a-z]{2,3})['"](?:\s*,\s*['"]([A-Za-z]{2,4})['"])?/g)) { add(m[2] ? `${m[1]}-${m[2]}` : m[1], `${rel(p)} supportedLocales`); base ??= m[1]; }
        if (!/Locale\(/.test(l[1])) for (const m of l[1].matchAll(/['"]([a-z]{2,3}(?:[-_][A-Za-z]{2,4})?)['"]/g)) { add(m[1], `${rel(p)} language list`); base ??= m[1]; }
      }
    }
  });

  // Android's default values/ folder has no language code; it is the base language.
  const androidDefault = found.__androidDefault;
  delete found.__androidDefault;
  if (base) base = norm(base);
  if (!base || !names(base)) base = found.has('en') || !found.size ? 'en' : [...found.keys()][0];
  if (!found.has(base)) add(base, androidDefault ? 'base language (Android values/, Xcode development region or first listed)' : 'base language', androidDefault || 0);
  else if (androidDefault) found.get(base).strings += androidDefault;

  const max = Math.max(1, ...[...found.values()].map((e) => e.strings));
  const languages = [...found].map(([code, e]) => ({
    code, ...names(code), base: code === base, rtl: RTL.has(code.split('-')[0]),
    strings: e.strings || null,
    complete: e.strings ? Math.round((e.strings / max) * 100) : null,
    sources: [...e.sources].slice(0, 4),
  })).sort((a, b) => (b.base - a.base) || (b.strings || 0) - (a.strings || 0) || a.code.localeCompare(b.code));
  return { project, base, languages };
}
