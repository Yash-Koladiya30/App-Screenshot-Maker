#!/usr/bin/env node
// Finds the languages the app is translated into and asks the person which ones to make
// screenshots for, on a page that opens in their browser.
//
//   node languages.mjs --project <app folder>            detect, open the page, wait for the answer
//   node languages.mjs --project <app folder> --detect   only print what was found
//
// Options: --config <screenshots.json> (its "locales" is updated), --timeout <seconds> (default 600),
//          --port <n>, --no-open (print the address instead of opening a browser)
// The answer is printed as JSON and saved to app-screenshots/languages.json.
// Exit codes: 0 answered, 2 nobody answered in time (ask in chat instead).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { detectLocales, RTL } from './lib/locales.mjs';
import { freePort, openBrowser } from './lib/open.mjs';

const argv = process.argv.slice(2);
const args = {};
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) args[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
const project = path.resolve(String(args.project || '.'));
const found = detectLocales(project);
if (args.detect) { console.log(JSON.stringify(found, null, 2)); process.exit(0); }

const work = path.join(project, 'app-screenshots');
const configFile = args.config ? path.resolve(String(args.config)) : path.join(work, 'screenshots.json');
const answerFile = path.join(work, 'languages.json');
const previous = fs.existsSync(answerFile) ? JSON.parse(fs.readFileSync(answerFile, 'utf8')).selected : null;
const appName = (() => { try { return JSON.parse(fs.readFileSync(configFile, 'utf8')).app?.name; } catch { return null; } })() || path.basename(project);

function save(selected, extra) {
  const known = new Set(found.languages.map((l) => l.code));
  const answer = {
    project, base: found.base, selected,
    // A language the project has no strings for can get translated captions, but the app
    // screens under them stay in the base language.
    notInProject: selected.filter((c) => !known.has(c)),
    rtl: selected.filter((c) => RTL.has(c.split('-')[0])),
    available: found.languages, chosenAt: new Date().toISOString(), ...extra,
  };
  fs.mkdirSync(work, { recursive: true });
  fs.writeFileSync(answerFile, JSON.stringify(answer, null, 2) + '\n');
  if (fs.existsSync(configFile)) {
    const cfg = JSON.parse(fs.readFileSync(configFile, 'utf8'));
    cfg.locales = [found.base, ...selected.filter((c) => c !== found.base)].filter((c) => selected.includes(c));
    fs.writeFileSync(configFile, JSON.stringify(cfg, null, 2) + '\n');
  }
  return answer;
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const row = (l) => {
  const on = previous ? previous.includes(l.code) : l.base || (l.complete ?? 100) >= 80;
  const pct = l.complete == null ? '' : `<span class="bar"><i style="width:${l.complete}%"></i></span><small>${l.complete}% translated</small>`;
  const warn = l.complete != null && l.complete < 80 ? '<em>Partly translated: some app screens may show the base language.</em>' : '';
  return `<label class="lang"><input type="checkbox" name="lang" value="${esc(l.code)}" ${on ? 'checked' : ''}>
    <span class="n"><b>${esc(l.name)}</b>${l.nativeName && l.nativeName !== l.name ? ` <span>${esc(l.nativeName)}</span>` : ''}${l.base ? ' <u>base language</u>' : ''}${l.rtl ? ' <u>right to left</u>' : ''}
    <small class="src">${esc(l.code)} · found in ${esc(l.sources[0] || 'project')}</small>${warn}</span><span class="p">${pct}</span></label>`;
};
const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Choose languages · App Screenshot Maker</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f4f4f6;color:#15161a;font:16px/1.45 -apple-system,system-ui,"Segoe UI",Roboto,sans-serif}
main{max-width:720px;margin:0 auto;padding:40px 20px 80px}header{display:flex;align-items:baseline;gap:10px;margin-bottom:26px;color:#6b6d76;font-size:14px}header b{color:#15161a;font-size:15px}
h1{font-size:30px;line-height:1.15;letter-spacing:-.02em;margin:0 0 8px}p.lead{margin:0 0 26px;color:#55575f}
.card{background:#fff;border-radius:16px;box-shadow:0 1px 2px rgba(0,0,0,.06);overflow:hidden}
.lang{display:flex;gap:14px;align-items:center;padding:16px 18px;border-top:1px solid #ececf0;cursor:pointer}.lang:first-child{border-top:0}
.lang input{width:22px;height:22px;accent-color:#15161a;flex:none}.n{flex:1;min-width:0}.n span{color:#6b6d76}.n u{text-decoration:none;font-size:12px;background:#eeeef2;border-radius:6px;padding:2px 7px;margin-left:6px;color:#44464e}
small{display:block;color:#8a8c95;font-size:13px}.src{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}em{display:block;font-style:normal;font-size:13px;color:#a15c00;margin-top:2px}
.p{width:150px;flex:none;text-align:right}.bar{display:block;height:6px;border-radius:3px;background:#ececf0;overflow:hidden;margin-bottom:4px}.bar i{display:block;height:100%;background:#15161a}
.add{margin-top:22px}.add label{display:block;font-weight:600;margin-bottom:6px}.add input{width:100%;padding:12px 14px;border:1px solid #d6d7de;border-radius:10px;font:inherit}
.add small{margin-top:6px}.foot{display:flex;align-items:center;gap:14px;margin-top:28px}
button{font:inherit;font-weight:600;border:0;border-radius:12px;padding:14px 22px;background:#15161a;color:#fff;cursor:pointer}button:disabled{opacity:.4}
#count{color:#55575f}.done{background:#fff;border-radius:16px;padding:40px 28px;text-align:center}.done h1{font-size:26px}
@media(max-width:560px){.p{display:none}}
</style></head><body><main>
<header><b>App Screenshot Maker</b><span>by Yash Koladiya</span></header>
<div id="ask">
<h1>Which languages do you want screenshots in?</h1>
<p class="lead">These are the languages found in <b>${esc(appName)}</b>. Each one you pick gets its own set: the app is captured in that language and the captions are written in it.</p>
<div class="card">${found.languages.map(row).join('')}</div>
<div class="add"><label for="more">Another language that is not in the app yet (optional)</label>
<input id="more" placeholder="for example: de, pt-BR, ja" autocomplete="off">
<small>Captions will be translated, but the app screens under them stay in ${esc(found.languages.find((l) => l.base)?.name || 'the base language')}, because the app has no text for these.</small></div>
<div class="foot"><button id="go">Use these languages</button><span id="count"></span></div>
</div>
<div id="done" class="done" hidden><h1>Thanks, got it.</h1><p class="lead" id="summary"></p><p class="lead">You can close this tab and go back to Claude.</p></div>
<script>
const boxes=[...document.querySelectorAll('input[name=lang]')],go=document.getElementById('go'),count=document.getElementById('count'),more=document.getElementById('more');
const picked=()=>[...boxes.filter(b=>b.checked).map(b=>b.value),...more.value.split(/[,\\s]+/).map(s=>s.trim()).filter(Boolean)];
const upd=()=>{const n=picked().length;go.disabled=!n;count.textContent=n?n+(n===1?' language':' languages')+' selected':'Pick at least one'};
boxes.forEach(b=>b.onchange=upd);more.oninput=upd;upd();
go.onclick=async()=>{go.disabled=true;const r=await fetch('/answer',{method:'POST',body:JSON.stringify({selected:picked()})}).then(r=>r.json());
 if(r.error){count.textContent=r.error;go.disabled=false;return}
 document.getElementById('ask').hidden=true;document.getElementById('done').hidden=false;document.getElementById('summary').textContent='Screenshots will be made in: '+r.names.join(', ')+'.'};
</script></main></body></html>`;

const port = await freePort(Number(args.port || 4527));
const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/answer') {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      let selected = [];
      try { selected = [...new Set((JSON.parse(body).selected || []).map((c) => String(c).trim()).filter(Boolean))]; } catch { /* bad body */ }
      const display = new Intl.DisplayNames(['en'], { type: 'language' });
      const bad = selected.filter((c) => { try { return !/^[A-Za-z]{2,3}([-_][A-Za-z0-9]{2,8})*$/.test(c) || display.of(c.replace(/_/g, '-')).toLowerCase() === c.toLowerCase(); } catch { return true; } });
      res.setHeader('content-type', 'application/json');
      if (!selected.length) return res.end(JSON.stringify({ error: 'Pick at least one language.' }));
      if (bad.length) return res.end(JSON.stringify({ error: `Not a language code: ${bad.join(', ')}. Use codes like de, pt-BR, ja.` }));
      selected = selected.map((c) => { const [l, ...r] = c.replace(/_/g, '-').split('-'); return [l.toLowerCase(), ...r.map((p) => (p.length === 2 ? p.toUpperCase() : p))].join('-'); });
      const answer = save(selected, { answeredOn: 'web page' });
      res.end(JSON.stringify({ ok: true, names: selected.map((c) => display.of(c)) }));
      console.log(JSON.stringify(answer, null, 2));
      setTimeout(() => process.exit(0), 300);
    });
    return;
  }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(PAGE);
});
server.listen(port, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${port}/`;
  const opened = args['no-open'] ? false : openBrowser(url);
  console.error(`Language page: ${url}${opened ? '  (opened in the browser)' : '  (open this address in a browser on this computer)'}`);
  console.error(`Found: ${found.languages.map((l) => `${l.name} (${l.code})`).join(', ')}. Waiting for the choice...`);
});
setTimeout(() => {
  console.error('No answer in time. Ask in chat which of these to use, then run with --detect to see them again.');
  console.log(JSON.stringify({ answered: false, base: found.base, available: found.languages }, null, 2));
  process.exit(2);
}, Number(args.timeout || 600) * 1000);
