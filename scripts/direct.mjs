#!/usr/bin/env node
// First pass of the design decision: ranks the art directions for an app from its category and mood.
//   node direct.mjs --category fitness --about "running pace tracker" [--traits bold,outdoors] [--avoid playful] [--saturation 0.8] [--project <app>]
// It narrows the field to three. The final choice is made by looking at the direction board.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadThemes } from './lib/deck.mjs';
import { rankThemes } from './themes.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1] ?? true] : null)).filter(Boolean));
const K = JSON.parse(fs.readFileSync(path.join(ROOT, 'specs', 'design.json'), 'utf8'));
const list = (v) => (typeof v === 'string' ? v.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean) : []);

const cats = list(args.category);
const unknown = cats.filter((c) => !K.categories[c]);
const traits = new Map();
// Category traits count in order (first is strongest); traits stated by the caller count most.
for (const c of cats) (K.categories[c] || []).forEach((t, i) => traits.set(t, Math.max(traits.get(t) || 0, 3 - i * 0.5)));
for (const t of list(args.traits)) traits.set(t, 4);
const avoid = new Set(list(args.avoid));
if (!traits.size && !String(args.about || '').trim()) {
  console.log(JSON.stringify({ error: 'Give --category and/or --traits.', categories: Object.keys(K.categories), traits: K.traits }, null, 2));
  process.exit(1);
}

const sat = args.saturation != null ? Number(args.saturation) : null;
const ranked = Object.entries(K.directions).map(([id, d]) => {
  let score = 0;
  const why = [], against = [];
  for (const [t, w] of traits) {
    if (d.suits.includes(t)) { score += w; why.push(t); }
    if (d.avoid.includes(t)) { score -= w * 1.2; against.push(t); }
  }
  for (const t of avoid) if (d.suits.includes(t)) { score -= 3; against.push(`you ruled out ${t}`); }
  // A muted brand cannot carry shape-heavy art; a vivid one makes quiet directions look empty.
  if (sat != null && sat < 0.25 && ['scatter', 'rays', 'dots', 'blocks', 'bands'].includes(id)) { score -= 2; against.push('brand colour is too muted for loud shapes'); }
  if (sat != null && sat > 0.7 && id === 'editorial') { score -= 1; against.push('a vivid brand fights the restraint'); }
  return { direction: id, name: d.name, score: +score.toFixed(1), fits: why, clashes: against, look: d.look, type: d.type, note: d.note };
}).sort((a, b) => b.score - a.score);

// Themes: ready-made pictures of a subject (a road for a car app, a plate for a diet app).
// --about takes free words about what the app does.
const about = list(String(args.about || '').replace(/\s+/g, ','));
const projectDir = args.project ? path.join(path.resolve(String(args.project)), 'app-screenshots') : null;
const themeHits = rankThemes(loadThemes(projectDir), about, cats).slice(0, 5);
const top = [...themeHits.slice(0, 2).map((t) => t.id), ...ranked.slice(0, themeHits.length ? 1 : 3).map((r) => r.direction)];
console.log(JSON.stringify({
  traitsUsed: Object.fromEntries(traits), unknownCategories: unknown.length ? unknown : undefined,
  themes: themeHits.length ? themeHits : undefined,
  themesNote: themeHits.length ? 'Subject themes that match what the app does. Prefer one of these when it truly fits; otherwise create a new theme (design-director skill) rather than settle.'
    : 'No ready theme matches this subject. Create one for this app (design-director skill, "Make a new theme") and save it with themes.mjs add.',
  shortlist: ranked.slice(0, 3),
  ruledOut: ranked.slice(-3).map((r) => ({ direction: r.direction, clashes: r.clashes })),
  next: `Render the shortlist side by side and choose by eye:  node render.mjs --config <screenshots.json> --board ${top.join(',')}`,
}, null, 2));
