#!/usr/bin/env node
// Local editor: shows the whole set side by side and lets you change copy,
// layout and colour, then export. Runs only on this machine (127.0.0.1).
//   node preview.mjs --config screenshots.json [--port 4517]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { freePort, openBrowser, lanAddresses } from './lib/open.mjs';
import { loadConfig, resolveSlide, slidesFor, SPECS, ROOT, STYLES } from './lib/deck.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1] ?? true] : null)).filter(Boolean));
const file = path.resolve(String(args.config || 'screenshots.json'));
// --lan makes the page reachable from other devices on the same network (phone, second computer).
const host = args.lan ? '0.0.0.0' : '127.0.0.1';
const port = await freePort(Number(args.port || 4517), host);
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf' };

// Files the page may load: only ones the config itself points at.
const served = new Map();
const url = (f) => { const k = Buffer.from(f).toString('base64url'); served.set(k, f); return `/file/${k}${path.extname(f)}`; };
const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
const body = (req) => new Promise((ok) => { let d = ''; req.on('data', (c) => (d += c)); req.on('end', () => ok(d ? JSON.parse(d) : {})); });

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  try {
    if (u.pathname === '/') return res.writeHead(200, { 'content-type': 'text/html' }).end(PAGE);
    if (u.pathname.startsWith('/renderer/')) {
      const f = path.join(ROOT, 'renderer', path.basename(u.pathname));
      return res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'text/plain' }).end(fs.readFileSync(f));
    }
    if (u.pathname.startsWith('/file/')) {
      const f = served.get(path.basename(u.pathname, path.extname(u.pathname)));
      if (!f || !fs.existsSync(f)) return json(res, 404, { error: 'not found' });
      return res.writeHead(200, { 'content-type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' }).end(fs.readFileSync(f));
    }
    if (u.pathname === '/api/deck') {
      const cfg = loadConfig(file);
      const targets = [...cfg.targets, ...(cfg.featureGraphic ? ['feature-graphic'] : []), ...(cfg.header ? ['app-store-header', 'app-store-universal', 'app-store-search'] : [])].filter((t, i, a) => a.indexOf(t) === i);
      return json(res, 200, {
        mtime: fs.statSync(file).mtimeMs, theme: { ...cfg.theme, style: cfg.__rawTheme.style ?? 'spotlight' }, locales: cfg.locales,
        styles: [...STYLES.map((id) => ({ id, name: id + ' (plain direction)' })), ...Object.values(cfg.__themes).map((t) => ({ id: t.id, name: `${t.name} · ${(t.categories || []).join(', ')}`, idea: t.idea }))],
        targets: targets.map((t) => ({ id: t, label: SPECS.targets[t].label, size: SPECS.targets[t].sizes[0], count: slidesFor(cfg, t).length })),
        slides: cfg.slides.map((s) => ({ id: s.id, layout: s.layout, tone: s.tone, color: s.color ?? null, eyebrow: s.eyebrow ?? '', fit: s.fit ?? 'cut', headline: s.headline, sub: s.sub, zoom: s.zoom ?? null, screens: s.screens || [] })),
      });
    }
    if (u.pathname === '/api/slide') {
      const cfg = loadConfig(file);
      const t = u.searchParams.get('target');
      const { data, problems } = resolveSlide(cfg, t, u.searchParams.get('locale') || cfg.locales[0], Number(u.searchParams.get('i')), SPECS.targets[t].sizes[0], url);
      return json(res, 200, { data, problems });
    }
    if (u.pathname === '/api/save' && req.method === 'POST') {
      const patch = await body(req);
      const cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (patch.themeSwitch) for (const k of ['type', 'align', 'deviceScale', 'art']) delete cfg.theme[k];
      if (patch.theme) Object.assign(cfg.theme, patch.theme);
      if (patch.slide) {
        const s = cfg.slides.find((x) => x.id === patch.slide.id);
        if (!s) return json(res, 404, { error: 'no such slide' });
        const base = (cfg.locales || ['en'])[0], loc = patch.locale || base;
        for (const k of ['layout', 'tone', 'fit']) if (k in patch.slide) s[k] = patch.slide[k];
        // A slide's own background colour; clearing it goes back to the tone.
        if ('color' in patch.slide) { if (patch.slide.color) s.color = patch.slide.color; else delete s.color; }
        if ('zoom' in patch.slide) { if (patch.slide.zoom) s.zoom = patch.slide.zoom; else delete s.zoom; }
        for (const k of ['headline', 'sub', 'eyebrow']) {
          if (!(k in patch.slide)) continue;
          // With several languages each caption is stored per language, so editing Spanish leaves English alone.
          if ((cfg.locales || []).length > 1) {
            const cur = s[k] && typeof s[k] === 'object' ? s[k] : { [base]: s[k] ?? '' };
            cur[loc] = patch.slide[k];
            s[k] = cur;
          } else s[k] = patch.slide[k];
        }
      }
      if (patch.fitAll) for (const s of cfg.slides) if ((s.layout || '') !== 'list') s.fit = patch.fitAll;
      if (patch.move) {
        const i = cfg.slides.findIndex((x) => x.id === patch.move.id), j = i + patch.move.by;
        if (i >= 0 && j >= 0 && j < cfg.slides.length) [cfg.slides[i], cfg.slides[j]] = [cfg.slides[j], cfg.slides[i]];
      }
      fs.writeFileSync(file, JSON.stringify(cfg, null, 2) + '\n');
      return json(res, 200, { ok: true });
    }
    if (u.pathname === '/api/export' && req.method === 'POST') {
      const p = spawn(process.execPath, [path.join(ROOT, 'scripts', 'render.mjs'), '--config', file], { env: process.env });
      let log = '';
      p.stdout.on('data', (d) => (log += d));
      p.stderr.on('data', (d) => (log += d));
      p.on('close', (code) => json(res, 200, { ok: code === 0, log }));
      return;
    }
    json(res, 404, { error: 'not found' });
  } catch (e) {
    json(res, 500, { error: e.message });
  }
});
server.listen(port, host, () => {
  const url = `http://127.0.0.1:${port}`;
  const opened = args['no-open'] ? false : openBrowser(url);
  console.log(`App Screenshot Maker by Yash Koladiya - editor: ${url}${opened ? '  (opened in your browser)' : ''}`);
  console.log(`Editing ${file}`);
  if (args.lan) for (const ip of lanAddresses()) console.log(`On another device on this network: http://${ip}:${port}`);
  console.log('This page works only while this command is running. Press Ctrl+C to stop it.');
});


const PAGE = `<!doctype html><html><head><meta charset="utf-8"><title>App Screenshot Maker by Yash Koladiya</title>
<style>
*{box-sizing:border-box}body{margin:0;font:14px/1.4 -apple-system,system-ui,"Segoe UI",sans-serif;background:#f3f3f5;color:#111}
header{position:sticky;top:0;z-index:5;display:flex;gap:10px;align-items:center;padding:12px 20px;background:#fff;border-bottom:1px solid #e3e3e8}
header b{font-size:15px}header small{color:#777;margin-right:10px}
button,select,input,textarea{font:inherit;border:1px solid #d5d5db;border-radius:8px;background:#fff;padding:6px 10px;color:inherit}
button{cursor:pointer}button.on{background:#111;color:#fff;border-color:#111}button.go{background:#111;color:#fff;border-color:#111;margin-left:auto}
#row{display:flex;gap:18px;padding:22px 20px 40px;overflow-x:auto;align-items:flex-start}
.card{flex:none;width:var(--cw)}
.frame{width:var(--cw);height:var(--ch);border-radius:14px;overflow:hidden;background:#ddd;box-shadow:0 1px 3px rgba(0,0,0,.12)}
.frame iframe{border:0;transform-origin:0 0}
.card textarea{width:100%;margin-top:8px;resize:vertical}.card input[data-k=eyebrow]{width:100%;margin-top:8px;font-size:12px}.card .r{display:flex;gap:6px;margin-top:6px}.card .r>*{flex:1;min-width:0}
.card .n{display:flex;justify-content:space-between;margin-top:10px;color:#666;font-size:12px}
.card .z{display:flex;gap:6px;margin-top:6px;align-items:center}.card .z small{color:#777}
#zoom{position:fixed;inset:0;z-index:20;background:rgba(20,20,24,.72);display:none;align-items:center;justify-content:center}
#zoom.on{display:flex}#zoom .box{background:#fff;border-radius:14px;padding:16px;display:flex;gap:18px;max-height:96vh}
#zoom .pick{position:relative;cursor:crosshair;user-select:none;line-height:0}#zoom .pick img{height:min(78vh,760px);border-radius:8px;display:block;-webkit-user-drag:none}
#zoom .sel{position:absolute;border:2px solid #ff3b5c;background:rgba(255,59,92,.14);border-radius:6px;pointer-events:none}
#zoom .side{width:230px;display:flex;flex-direction:column;gap:10px}#zoom .side p{margin:0;color:#555}#zoom .side label{display:flex;flex-direction:column;gap:4px}
#msg{color:#666;white-space:pre-wrap;padding:0 20px 20px;font:12px/1.5 ui-monospace,monospace}
</style></head><body>
<header><b>App Screenshot Maker</b><small>by Yash Koladiya</small><span id="tabs"></span><label>Brand <input id="brand" type="color"></label><label>Language <select id="locale"></select></label><label>Font <select id="font"><option value="">System</option><option>Palatino</option><option>Georgia</option><option>Baskerville</option><option>Avenir Next</option><option>Helvetica Neue</option><option>Futura</option><option>Optima</option></select></label><label>Devices <select id="fit"><option value="cut">Run off the edge</option><option value="full">Whole</option></select></label><label>Theme <input id="style" list="themes" placeholder="search themes" style="width:190px"><datalist id="themes"></datalist></label><span id="idea" style="color:#777;max-width:380px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"></span><span id="state"></span><button class="go" id="export">Export all sizes</button></header>
<div id="row"></div><div id="msg"></div>
<div id="zoom"><div class="box"><div class="pick"><img id="zimg" draggable="false"><div class="sel" id="zsel"></div></div>
<div class="side"><b>Zoom a part of the screen</b><p>Drag a box around the part to highlight. It is enlarged over the same place on the device.</p>
<label>Size<select id="zscale"><option value="">Automatic</option><option value="1.15">Small (1.15x)</option><option value="1.3">Medium (1.3x)</option><option value="1.5">Large (1.5x)</option><option value="1.8">Very large (1.8x)</option></select></label>
<label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="zonly"> Only for this device type</label>
<button id="zsave" class="on">Save zoom</button><button id="zdel">Remove zoom</button><button id="zcancel">Cancel</button></div></div></div>
<script>
const $=(s)=>document.querySelector(s);let deck,target,locale,seen=0;
const api=(p,b)=>fetch(p,b?{method:'POST',body:JSON.stringify(b)}:undefined).then(r=>r.json());
const save=async(b)=>{$('#state').textContent='saving';await api('/api/save',b);await load(true)};
const text=(v)=>typeof v==='object'&&v?v[locale]??v[deck.locales[0]]??'':v??'';
async function load(force){
  const d=await api('/api/deck');if(d.error){$('#msg').textContent=d.error;return}
  if(!force&&d.mtime===seen)return;seen=d.mtime;deck=d;target=deck.targets.find(t=>t.id===target)?target:deck.targets[0].id;draw()}
function draw(){
  locale=deck.locales.includes(locale)?locale:deck.locales[0];$('#locale').innerHTML=deck.locales.map(l=>'<option'+(l===locale?' selected':'')+'>'+l+'</option>').join('');$('#state').textContent='';$('#font').value=(deck.theme.font&&deck.theme.font.family)||'';$('#fit').value=deck.slides.some(x=>x.fit==='full')?'full':'cut';$('#themes').innerHTML=deck.styles.map(x=>'<option value="'+x.id+'">'+x.name+'</option>').join('');if(document.activeElement!==$('#style'))$('#style').value=deck.theme.style||'spotlight';$('#idea').textContent=(deck.styles.find(x=>x.id===deck.theme.style)||{}).idea||'';$('#brand').value=deck.theme.brand.slice(0,7).toLowerCase();
  $('#tabs').innerHTML=deck.targets.map(t=>'<button data-t="'+t.id+'" class="'+(t.id===target?'on':'')+'">'+t.label+'</button>').join(' ');
  const t=deck.targets.find(x=>x.id===target),h=t.size.w>t.size.h?300:560,k=h/t.size.h,w=Math.round(t.size.w*k);
  const row=$('#row');row.style.setProperty('--cw',w+'px');row.style.setProperty('--ch',h+'px');row.innerHTML='';
  for(let i=0;i<t.count;i++){
    const s=t.size.w>t.size.h?null:deck.slides[i];
    const c=document.createElement('div');c.className='card';
    c.innerHTML='<div class="frame"><iframe src="/renderer/slide.html" style="width:'+t.size.w+'px;height:'+t.size.h+'px;transform:scale('+k+')"></iframe></div>'+
     (s?'<div class="n"><span>'+(i+1)+' · '+s.id+'</span><span><a href="#" data-m="-1">←</a> <a href="#" data-m="1">→</a></span></div>'+
      '<input data-k="eyebrow" placeholder="Small label above the headline" value="'+text(s.eyebrow).replace(/"/g,'&quot;')+'">'+
      '<textarea rows="2" data-k="headline">'+text(s.headline).replace(/</g,'&lt;')+'</textarea><textarea rows="2" data-k="sub">'+text(s.sub).replace(/</g,'&lt;')+'</textarea>'+
      '<div class="r"><select data-k="layout">'+['hero','device-bottom','device-top','duo','list'].map(o=>'<option'+(o===(s.layout||(i?'device-bottom':'hero'))?' selected':'')+'>'+o+'</option>').join('')+'</select>'+
      '<select data-k="tone">'+['dark','light','tint','brand'].map(o=>'<option'+(o===(s.tone||'dark')?' selected':'')+'>'+o+'</option>').join('')+'</select></div>'+
      '<div class="r"><label style="display:flex;align-items:center;gap:6px;font-size:12px">Colour <input type="color" data-k="color" value="'+(s.color||'#ffffff')+'" style="padding:0;width:38px;height:28px"></label>'+(s.color?'<button data-clear="1" style="font-size:12px">Use tone instead</button>':'<small style="align-self:center;color:#888">own colour off</small>')+'</div>'+
      (s.screens.length&&(s.layout||'')!=='list'?'<div class="z"><button data-z="1">'+(s.zoom?'Edit zoom':'Zoom a part')+'</button><small>'+(s.zoom?'zoom on':'')+'</small></div>':''):'');
    const f=c.querySelector('iframe');
    f.onload=async()=>{const r=await api('/api/slide?target='+t.id+'&i='+i+'&locale='+locale);if(r.data){c.shot=r.data.devices[0]&&r.data.devices[0].src;f.contentWindow.renderSlide(r.data)}else $('#msg').textContent=(r.problems||[r.error]).join('\\n')};
    if(s){const zb=c.querySelector('[data-z]');if(zb)zb.onclick=()=>openZoom(s,c.shot);c.querySelectorAll('[data-k]').forEach(e=>e.onchange=()=>save({slide:{id:s.id,[e.dataset.k]:e.value},locale}));
      {const cb=c.querySelector('[data-clear]');if(cb)cb.onclick=()=>save({slide:{id:s.id,color:null}})}
      c.querySelectorAll('[data-m]').forEach(e=>e.onclick=(ev)=>{ev.preventDefault();save({move:{id:s.id,by:+e.dataset.m}})})}
    row.append(c)}}
// Zoom picker: drag a box on the real capture; the area is saved as fractions of the screenshot.
let zs=null,za=null;
const zone=(z)=>Array.isArray(z)?z[0]:z;
const areaOf=(z)=>{z=zone(z);if(!z||!z.area)return null;return Array.isArray(z.area)?z.area:z.area[target]||z.area.default||null};
const showSel=()=>{const e=$('#zsel');if(!za){e.style.display='none';return}e.style.display='block';e.style.left=za[0]*100+'%';e.style.top=za[1]*100+'%';e.style.width=za[2]*100+'%';e.style.height=za[3]*100+'%'};
function openZoom(s,shot){if(!shot)return;zs=s;za=areaOf(s.zoom);const z=zone(s.zoom)||{};$('#zimg').src=shot;$('#zscale').value=z.scale?String(z.scale):'';$('#zonly').checked=!!(z.area&&!Array.isArray(z.area)&&z.area[target]);$('#zdel').style.display=s.zoom?'':'none';showSel();$('#zoom').classList.add('on')}
const closeZoom=()=>$('#zoom').classList.remove('on');
(()=>{const p=document.querySelector('#zoom .pick');let a=null;
  const at=(e)=>{const r=$('#zimg').getBoundingClientRect();return[Math.min(1,Math.max(0,(e.clientX-r.left)/r.width)),Math.min(1,Math.max(0,(e.clientY-r.top)/r.height))]};
  p.onpointerdown=(e)=>{e.preventDefault();a=at(e);p.setPointerCapture(e.pointerId)};
  p.onpointermove=(e)=>{if(!a)return;const b=at(e);za=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1])].map(n=>+n.toFixed(4));showSel()};
  p.onpointerup=()=>{a=null}})();
$('#zcancel').onclick=closeZoom;
$('#zdel').onclick=()=>{closeZoom();save({slide:{id:zs.id,zoom:null}})};
$('#zsave').onclick=()=>{if(!za||za[2]<0.03||za[3]<0.015){alert('Drag a box on the screen first.');return}
  const old=zone(zs.zoom)||{},z={...old};
  if($('#zonly').checked){const base=old.area?(Array.isArray(old.area)?{default:old.area}:{...old.area}):{};base[target]=za;if(!base.default)base.default=za;z.area=base}else z.area=za;
  if($('#zscale').value)z.scale=+$('#zscale').value;else delete z.scale;
  closeZoom();save({slide:{id:zs.id,zoom:z}})};
$('#tabs').onclick=(e)=>{if(e.target.dataset.t){target=e.target.dataset.t;draw()}};
$('#locale').onchange=(e)=>{locale=e.target.value;draw()};
$('#style').onchange=(e)=>{if(deck.styles.some(x=>x.id===e.target.value))save({theme:{style:e.target.value},themeSwitch:true})};
$('#brand').onchange=(e)=>save({theme:{brand:e.target.value.toUpperCase()}});
$('#font').onchange=(e)=>{const f={...(deck.theme.font||{})};if(e.target.value)f.family=e.target.value;else delete f.family;save({theme:{font:f}})};
$('#fit').onchange=(e)=>save({fitAll:e.target.value});
$('#export').onclick=async()=>{$('#msg').textContent='exporting...';const r=await api('/api/export',{});$('#msg').textContent=r.log||r.error};
load();setInterval(load,1500);
</script></body></html>`;
