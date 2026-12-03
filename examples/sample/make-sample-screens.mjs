#!/usr/bin/env node
// Draws the placeholder screens used by this example, so the example needs no real app.
// These are NOT what the plugin produces for you: in real use every screen is captured
// from your running app. Run:  node make-sample-screens.mjs
import fs from 'node:fs';
import path from 'node:path';
import { launch } from '../../scripts/lib/browser.mjs';

const BRAND = process.env.SAMPLE_BRAND || '#FF5B2E';
const here = process.env.SAMPLE_OUT || import.meta.dirname;
const bar = (w, o = 0.1, h = 3.2) => `<i style="display:block;width:${w}%;height:${h}vw;border-radius:2vw;background:rgba(20,22,28,${o});margin-top:2.2vw"></i>`;
const card = (inner, extra = '') => `<div style="background:#fff;border-radius:6vw;padding:5vw;margin-top:4vw;box-shadow:0 0 0 .25vw rgba(20,22,28,.05);${extra}">${inner}</div>`;
const row = (w) => `<div style="display:flex;align-items:center;gap:4vw;padding:3.4vw 0;border-top:.25vw solid rgba(20,22,28,.06)"><b style="width:11vw;height:11vw;border-radius:50%;background:rgba(20,22,28,.08);flex:none"></b><div style="flex:1">${bar(w, 0.16)}${bar(w * 0.6, 0.08, 2.4)}</div><i style="width:12vw;height:5vw;border-radius:3vw;background:${BRAND}22"></i></div>`;
const button = `<div style="margin-top:5vw;height:14vw;border-radius:7vw;background:${BRAND};display:flex;align-items:center;justify-content:center"><i style="width:30%;height:3.2vw;border-radius:2vw;background:#fff"></i></div>`;
const chart = `<div style="display:flex;align-items:flex-end;gap:3vw;height:38vw;margin-top:5vw">${[42, 68, 55, 88, 61, 74, 36].map((h, i) => `<i style="flex:1;height:${h}%;border-radius:2.5vw;background:${i === 3 ? BRAND : 'rgba(20,22,28,.1)'}"></i>`).join('')}</div>`;
const grid = `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2.2vw;margin-top:4vw">${Array.from({ length: 35 }, (_, i) => `<i style="aspect-ratio:1;border-radius:3vw;background:${i === 17 ? BRAND : [9, 10, 11, 23].includes(i) ? BRAND + '33' : 'rgba(20,22,28,.06)'}"></i>`).join('')}</div>`;
const ring = `<div style="margin:6vw auto 2vw;width:52vw;height:52vw;border-radius:50%;background:conic-gradient(${BRAND} 0 72%, rgba(20,22,28,.08) 0);display:flex;align-items:center;justify-content:center"><div style="width:40vw;height:40vw;border-radius:50%;background:#fff"></div></div>`;

const SCREENS = {
  home: card(bar(34, 0.1, 2.6) + bar(58, 0.22, 7) + bar(46, 0.1) + button) + `<div style="display:flex;gap:4vw">${card(bar(50) + bar(70, 0.2, 5), 'flex:1')}${card(bar(50) + bar(70, 0.2, 5), 'flex:1')}</div>` + card(bar(30, 0.2) + row(60) + row(48) + row(66)),
  list: card(bar(40, 0.2) + row(64) + row(50) + row(70) + row(44) + row(58) + row(62) + row(52)),
  stats: card(bar(36, 0.2) + bar(52, 0.22, 7) + chart) + card(bar(30, 0.2) + row(56) + row(48)),
  calendar: card(bar(40, 0.2) + grid) + card(bar(34, 0.2) + row(62) + row(50) + row(58)),
  progress: card(bar(42, 0.2) + ring + bar(60, 0.14) + bar(40, 0.08)) + card(row(60) + row(52) + row(46)),
  detail: card(`<i style="display:block;height:44vw;border-radius:4vw;background:linear-gradient(135deg, ${BRAND}40, ${BRAND}14)"></i>` + bar(62, 0.22, 5) + bar(88) + bar(80) + bar(54) + button) + card(row(58) + row(50)),
};

const page = (body, top) => `<!doctype html><body style="margin:0;background:#F3F4F6;font-family:-apple-system,system-ui,sans-serif;overflow:hidden">
<div style="height:${top}vw;display:flex;align-items:flex-end;justify-content:space-between;padding:0 7vw 2vw;font-weight:600;font-size:4.2vw;color:#14161C"><span>9:41</span><span style="display:flex;gap:1.6vw;align-items:center"><i style="width:5vw;height:3vw;border-radius:1vw;background:#14161C"></i><i style="width:4vw;height:3vw;border-radius:1vw;background:#14161C"></i><i style="width:7vw;height:3.2vw;border-radius:1.2vw;background:#14161C"></i></span></div>
<div style="padding:3vw 5vw 0"><div style="display:flex;align-items:center;gap:3vw"><b style="width:11vw;height:11vw;border-radius:50%;background:${BRAND}"></b><div style="flex:1">${bar(42, 0.22, 3.6)}${bar(28, 0.1, 2.4)}</div><b style="width:11vw;height:11vw;border-radius:4vw;background:rgba(20,22,28,.07)"></b></div>${body}</div>
<div style="position:fixed;left:4vw;right:4vw;bottom:5vw;height:17vw;border-radius:9vw;background:#14161C;display:flex;align-items:center;justify-content:space-around">${[1, 0, 0, 0].map((a) => `<i style="width:7vw;height:7vw;border-radius:2.4vw;background:${a ? BRAND : 'rgba(255,255,255,.28)'}"></i>`).join('')}</div></body>`;

const browser = await launch();
for (const [family, w, h, top] of [['iphone', 1320, 2868, 13], ['android-phone', 1080, 2400, 9]]) {
  const dir = path.join(here, 'captures', family, 'en');
  fs.mkdirSync(dir, { recursive: true });
  const p = await browser.newPage({ viewport: { width: w, height: h } });
  for (const [name, body] of Object.entries(SCREENS)) {
    await p.setContent(page(body, top));
    await p.screenshot({ path: path.join(dir, `${name}.png`) });
  }
  await p.close();
}
// A plain icon for the sample.
const p = await browser.newPage({ viewport: { width: 512, height: 512 } });
await p.setContent(`<body style="margin:0;background:${BRAND};display:flex;align-items:center;justify-content:center;height:100vh"><div style="width:230px;height:230px;border-radius:50%;border:44px solid #fff;border-right-color:transparent"></div></body>`);
await p.screenshot({ path: path.join(here, 'icon.png') });
await browser.close();
console.log('sample screens written to', path.join(here, 'captures'));
