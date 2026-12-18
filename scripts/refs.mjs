#!/usr/bin/env node
// Reference study: downloads the live App Store screenshots of the apps a shopper would compare this
// one with, and lays each set out as one row, so the designer can look before deciding.
//   node refs.mjs --term "gacha video editor" [--term "video editor"] [--id 1192679571] [--country us] [--limit 6] --out app-screenshots/refs
// Uses Apple's public search endpoint; nothing about the user's project is sent, only the search words.
// The images belong to their owners: study them, never copy them into a set.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch } from './lib/browser.mjs';

const argv = process.argv.slice(2);
const all = (k) => argv.flatMap((a, i) => (a === `--${k}` ? [argv[i + 1]] : [])).filter(Boolean);
const one = (k, d) => all(k)[0] ?? d;
const terms = all('term'), ids = all('id');
const country = one('country', 'us'), limit = Math.min(10, Number(one('limit', 6)));
const out = path.resolve(one('out', 'app-screenshots/refs'));
if (!terms.length && !ids.length) {
  console.log('usage: refs.mjs --term "<what a shopper would type>" [--term ...] [--id <app store id>] [--country us] [--limit 6] --out app-screenshots/refs');
  process.exit(2);
}

const getJSON = async (u) => {
  const r = await fetch(u, { headers: { 'user-agent': 'app-screenshot-maker' } });
  if (!r.ok) throw new Error(`${r.status} for ${u}`);
  return r.json();
};
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

const found = new Map();
for (const id of ids) {
  const j = await getJSON(`https://itunes.apple.com/lookup?id=${encodeURIComponent(id)}&country=${country}`).catch((e) => ({ error: String(e), results: [] }));
  for (const a of j.results || []) found.set(a.trackId, { ...a, why: 'given id' });
}
for (const term of terms) {
  const j = await getJSON(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=software&country=${country}&limit=${limit}`).catch((e) => ({ error: String(e), results: [] }));
  (j.results || []).forEach((a, i) => { if (!found.has(a.trackId)) found.set(a.trackId, { ...a, why: `"${term}" result ${i + 1}` }); });
}
if (!found.size) { console.log(JSON.stringify({ error: 'No apps found. Try other words, or check the network.' })); process.exit(1); }

fs.mkdirSync(out, { recursive: true });
const apps = [];
for (const a of found.values()) {
  const shots = (a.screenshotUrls || []).slice(0, 8);
  if (!shots.length) continue;
  const dir = path.join(out, `${slug(a.trackName)}-${a.trackId}`);
  fs.mkdirSync(dir, { recursive: true });
  const files = [];
  for (const [i, u] of shots.entries()) {
    // Ask the image server for a width that is enough to judge composition, not to reuse.
    const url = u.replace(/\/[^/]+\.(png|jpe?g|webp)$/i, '/460x996bb.png');
    const file = path.join(dir, `${String(i + 1).padStart(2, '0')}.png`);
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(String(r.status));
      fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
      files.push(file);
    } catch { /* one missing image does not stop the study */ }
  }
  if (files.length) apps.push({ id: a.trackId, name: a.trackName, seller: a.sellerName, genre: a.primaryGenreName, rating: a.averageUserRating, ratings: a.userRatingCount, why: a.why, dir, files });
}

// One row per app, so each sheet can be judged the way a shopper sees a listing.
const browser = await launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const a of apps) {
  const h = 620, w = Math.round(h * 460 / 996), gap = 16, pad = 28, head = 64;
  await page.setViewportSize({ width: pad * 2 + a.files.length * w + (a.files.length - 1) * gap, height: h + pad * 2 + head });
  await page.setContent(`<body style="margin:0;background:#f2f2f4;font:600 22px system-ui;color:#111">
    <div style="padding:${pad}px ${pad}px 0;height:${head - pad + 20}px">${a.name.replace(/[<&]/g, '')} <span style="font-weight:400;color:#666;font-size:16px">${(a.genre || '')} · ${a.ratings || 0} ratings · ${a.why.replace(/[<&]/g, '')}</span></div>
    <div style="display:flex;gap:${gap}px;padding:${pad}px">${a.files.map((f) => `<img src="${pathToFileURL(f).href}" style="width:${w}px;height:${h}px;object-fit:cover;border-radius:14px">`).join('')}</div></body>`);
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))));
  a.sheet = path.join(a.dir, 'sheet.png');
  fs.writeFileSync(a.sheet, await page.screenshot({ type: 'png' }));
}
await browser.close();

const index = { country, terms, apps: apps.map(({ files, ...a }) => ({ ...a, images: files.length })) };
fs.writeFileSync(path.join(out, 'refs.json'), JSON.stringify(index, null, 2));
console.log(JSON.stringify({
  ...index,
  next: 'Open each sheet.png. For every listing write down: what image 1 promises, how the device is treated (size, angle, cropped or whole, or absent), what fills the background, how large the words are, and what repeats across the row. Then write what all of them do alike: that sameness is what this app must not look like.',
}, null, 2));
