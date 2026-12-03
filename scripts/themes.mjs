#!/usr/bin/env node
// The theme knowledge base: browse it, search it, and add to it.
//
//   node themes.mjs list [--category food]          every theme, grouped by where it comes from
//   node themes.mjs search <words...>               themes matching an app's subject, best first
//   node themes.mjs show <id>                       one theme in full
//   node themes.mjs motifs <words...>               find motif (icon) names for a subject
//   node themes.mjs scenes                          the scenes a theme can use
//   node themes.mjs add <file.json> [--project <app>]   save a new theme: to your own knowledge base
//                                                   (reused in every project), or to one project
//   node themes.mjs remove <id> [--project <app>]
import fs from 'node:fs';
import path from 'node:path';
import { loadThemes, USER_THEMES, ENGINES, SCENES, icons, ROOT } from './lib/deck.mjs';

const argv = process.argv.slice(2);
const cmd = argv[0];
const opt = {}, words = [];
for (let i = 1; i < argv.length; i++) {
  if (argv[i].startsWith('--')) { opt[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true; } else words.push(argv[i]);
}
const projectDir = opt.project ? path.join(path.resolve(String(opt.project)), 'app-screenshots') : null;
const themes = loadThemes(projectDir);
const tags = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'renderer', 'motifs', 'tags.json'), 'utf8')); } catch { return {}; } })();
const stem = (w) => w.toLowerCase().replace(/(ing|es|s)$/, '');

/** Scores themes against free words about the app and optional categories. */
export function rankThemes(all, terms, cats = []) {
  const ws = terms.map(stem).filter((w) => w.length > 2);
  return Object.values(all).map((t) => {
    let score = 0;
    const why = [];
    for (const c of cats) if ((t.categories || []).includes(c)) { score += 3; why.push(`category ${c}`); }
    const kw = (t.keywords || []).map(stem), name = `${t.id} ${t.name}`.toLowerCase(), idea = (t.idea || '').toLowerCase();
    for (const w of ws) {
      if (kw.includes(w)) { score += 4; why.push(w); }
      else if (name.includes(w)) { score += 3; why.push(w); }
      else if ((t.art?.motifs || []).some((m) => m.includes(w))) { score += 2; why.push(`motif ${w}`); }
      else if (idea.includes(w)) { score += 1; }
    }
    return { id: t.id, name: t.name, score, why: [...new Set(why)], idea: t.idea, engine: t.engine, scene: t.art?.scene ?? null, motifs: t.art?.motifs ?? [], origin: t.origin };
  }).filter((t) => t.score >= 3).sort((a, b) => b.score - a.score); // weaker matches are noise, not themes for this app
}

function validate(id, t) {
  const errs = [];
  if (!/^[a-z0-9][a-z0-9-]{2,40}$/.test(id)) errs.push('id must be lowercase letters, digits and dashes');
  if (ENGINES.includes(id)) errs.push(`"${id}" is the name of a plain direction; choose another id`);
  if (t.engine && !ENGINES.includes(t.engine)) errs.push(`engine must be one of ${ENGINES.join(', ')}`);
  if (t.art?.scene && !SCENES.includes(t.art.scene)) errs.push(`art.scene must be one of ${SCENES.join(', ')}`);
  const unknown = (t.art?.motifs || []).filter((m) => !icons()[m] && !(t.art.custom || {})[m]);
  if (unknown.length) errs.push(`unknown motifs: ${unknown.join(', ')} (search with: themes.mjs motifs <word>)`);
  if (t.art?.svg && /<script|href=|on\w+=|<foreignObject|url\(\s*['"]?https?:/i.test(t.art.svg)) errs.push('art.svg may contain shapes only: no scripts, links or remote references');
  if (!t.idea || t.idea.length < 30) errs.push('idea is required: one or two sentences describing the picture and why it fits');
  if (!t.name) errs.push('name is required');
  return errs;
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('themes.mjs')) {
  if (cmd === 'list') {
    const rows = Object.values(themes).filter((t) => !opt.category || (t.categories || []).includes(String(opt.category)));
    for (const origin of ['this project', 'yours', 'built-in']) {
      const set = rows.filter((t) => t.origin === origin);
      if (!set.length) continue;
      console.log(`\n${origin} (${set.length})`);
      for (const t of set) console.log(`  ${t.id.padEnd(20)} ${(t.categories || []).join(',').padEnd(28)} ${t.name}`);
    }
    console.log(`\nPlain directions: ${ENGINES.join(', ')}`);
  } else if (cmd === 'search') {
    console.log(JSON.stringify(rankThemes(themes, words, opt.category ? String(opt.category).split(',') : []).slice(0, Number(opt.top || 8)), null, 2));
  } else if (cmd === 'show') {
    const t = themes[words[0]];
    if (!t) { console.error(`no theme "${words[0]}"`); process.exit(1); }
    console.log(JSON.stringify(t, null, 2));
  } else if (cmd === 'motifs') {
    const ws = words.map(stem);
    const hits = Object.keys(icons()).map((name) => {
      const hay = [name, ...(tags[name] || [])].join(' ').toLowerCase();
      const score = ws.reduce((n, w) => n + (name.includes(w) ? 3 : hay.includes(w) ? 1 : 0), 0);
      return { name, score };
    }).filter((h) => h.score).sort((a, b) => b.score - a.score || a.name.length - b.name.length).slice(0, 40).map((h) => h.name);
    console.log(hits.length ? hits.join(', ') : `nothing for "${words.join(' ')}". Try a simpler word, or draw it yourself with art.custom or art.svg.`);
  } else if (cmd === 'scenes') {
    console.log(SCENES.join(', '));
  } else if (cmd === 'add') {
    const src = JSON.parse(fs.readFileSync(words[0], 'utf8'));
    const entries = src.themes ? Object.entries(src.themes) : [[src.id, src]];
    const file = projectDir ? path.join(projectDir, 'themes.json') : USER_THEMES;
    const store = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { themes: {} };
    let bad = 0;
    for (const [id, t] of entries) {
      const errs = validate(String(id || ''), t);
      if (errs.length) { bad++; console.error(`${id || '(no id)'}: ${errs.join('; ')}`); continue; }
      const { id: _drop, origin: _o, ...clean } = t;
      store.themes[id] = { ...clean, addedAt: new Date().toISOString().slice(0, 10) };
      console.log(`saved  ${id}  ->  ${file}`);
    }
    if (bad) process.exit(1);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(store, null, 1) + '\n');
    console.log(projectDir ? 'Available in this project.' : 'Added to your knowledge base: available in every project on this machine.');
  } else if (cmd === 'remove') {
    const file = projectDir ? path.join(projectDir, 'themes.json') : USER_THEMES;
    const store = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { themes: {} };
    if (!store.themes[words[0]]) { console.error(`"${words[0]}" is not in ${file} (built-in themes cannot be removed)`); process.exit(1); }
    delete store.themes[words[0]];
    fs.writeFileSync(file, JSON.stringify(store, null, 1) + '\n');
    console.log(`removed ${words[0]}`);
  } else {
    console.log('usage: themes.mjs list | search <words> | show <id> | motifs <words> | scenes | add <file.json> [--project <app>] | remove <id>');
  }
}
