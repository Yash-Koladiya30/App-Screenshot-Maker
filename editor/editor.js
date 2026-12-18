// The editor page. It never draws a screenshot itself: every image on the canvas is the real
// renderer (renderer/slide.html) in an iframe, so what you see is what is exported.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const api = (p, b) => fetch(p, b ? { method: 'POST', body: JSON.stringify(b) } : undefined).then((r) => r.json());
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const r3 = (n) => Math.round(n * 1000) / 1000;

  let deck = null, target = null, locale = null, sel = 0, item = null, zoom = 0, built = '';
  const frames = [], minis = [], boxes = [];

  const T = () => deck.targets.find((t) => t.id === target);
  const isShots = () => T().kind === 'shot';
  const S = () => deck.slides[sel];
  const base = () => deck.locales[0];
  const txt = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v[locale] ?? v[base()] ?? '' : v ?? '');
  // Captions are kept per language once the set has more than one, so editing Spanish leaves English alone.
  const setTxt = (old, val) => (deck.locales.length > 1 ? { ...(old && typeof old === 'object' ? old : { [base()]: old ?? '' }), [locale]: val } : val);
  const state = (s) => { $('#state').textContent = s; };

  async function save(patch, scope = 'slide') {
    state('saving');
    const r = await api('/api/save', patch);
    if (r.error) { $('#msg').textContent = r.error; state('not saved'); }
    await load(scope);
  }
  const setSlide = (set, scope) => save({ slide: { id: S().id, set } }, scope);

  async function load(scope = 'all') {
    const d = await api('/api/deck' + (locale ? '?locale=' + encodeURIComponent(locale) : ''));
    if (d.error) { $('#msg').textContent = d.error; return; }
    deck = d;
    target = deck.targets.some((t) => t.id === target) ? target : deck.targets[0].id;
    locale = deck.locales.includes(locale) ? locale : deck.locales[0];
    sel = clamp(sel, 0, Math.max(0, deck.slides.length - 1));
    // top bar
    $('#appname').value = deck.app.name || '';
    $('#tabs').innerHTML = deck.targets.map((t) => `<button data-t="${t.id}" class="${t.id === target ? 'on' : ''}">${esc(t.label)}</button>`).join('');
    $$('#tabs button').forEach((b) => (b.onclick = () => { target = b.dataset.t; item = null; zoom = 0; load('all'); }));
    $('#locale').innerHTML = deck.locales.map((l) => `<option${l === locale ? ' selected' : ''}>${esc(l)}</option>`).join('');
    $('#locale').parentElement.style.display = deck.locales.length > 1 ? '' : 'none';
    $('#themename').textContent = (deck.styles.find((x) => x.id === deck.theme.style) || { name: deck.theme.style }).name;
    $('#type').value = deck.theme.type || 'bold';
    $('#fontname').textContent = (deck.theme.font && deck.theme.font.family) || 'System';
    $('#align').value = deck.theme.align || 'left';
    $('#brand').value = deck.theme.brand;
    $('#undo').disabled = !deck.canUndo; $('#redo').disabled = !deck.canRedo;
    state('saved');
    const shape = target + '|' + locale + '|' + (isShots() ? deck.slides.map((s) => s.id).join(',') : T().count);
    if (shape !== built || scope === 'rebuild') { built = shape; build(); }
    else if (scope === 'slide') { await renderOne(sel); sideMeta(); }
    else { await Promise.all(frames.map((_, i) => renderOne(i))); sideMeta(); }
    inspector();
  }

  // ---------- canvas and screen list
  function fitZoom() {
    const h = $('#strip').clientHeight - 30;
    return clamp(h / T().size.h, 0.05, 1);
  }
  function build() {
    const t = T(), W = t.size.w, H = t.size.h;
    if (!zoom) zoom = fitZoom();
    $('#zval').textContent = Math.round(zoom * 100) + '%';
    frames.length = minis.length = boxes.length = queue.length = 0;
    const strip = $('#strip'), list = $('#list');
    strip.innerHTML = ''; list.innerHTML = '';
    const n = t.count;
    $('#count').textContent = isShots() ? `${n} screens · drag to reorder` : 'one image';
    $('#add').style.display = isShots() ? '' : 'none';
    for (let i = 0; i < n; i++) {
      const c = document.createElement('div');
      c.className = 'shot' + (i === sel ? ' on' : '');
      Object.assign(c.style, { width: W * zoom + 'px', height: H * zoom + 'px' });
      c.innerHTML = `<iframe src="/renderer/slide.html" style="width:${W}px;height:${H}px;transform:scale(${zoom})"></iframe><span class="num">${i + 1}</span><div class="over"></div>`;
      c.onpointerdown = (e) => { if (sel !== i) { select(i); e.stopPropagation(); } };
      strip.append(c);
      const f = $('iframe', c);
      frames[i] = f;
      f.onload = () => renderOne(i);
      if (!isShots()) continue;
      const s = deck.slides[i], mk = 46 / W;
      const it = document.createElement('div');
      it.className = 'item' + (i === sel ? ' on' : '');
      it.draggable = true;
      it.innerHTML = `<div class="mini" style="width:46px;height:${Math.round(H * mk)}px"><iframe src="/renderer/slide.html" style="width:${W}px;height:${H}px;transform:scale(${mk})"></iframe></div>` +
        `<div class="meta"><small></small><b></b><small class="lab"></small></div><div class="acts"><button data-a="dup" title="Duplicate">⧉</button><button data-a="del" class="danger" title="Delete">✕</button></div>`;
      it.onclick = (e) => { if (!e.target.dataset.a) select(i); };
      $('[data-a=dup]', it).onclick = () => { sel = i + 1; save({ duplicate: s.id }, 'rebuild'); };
      $('[data-a=del]', it).onclick = () => { if (deck.slides.length > 1 && confirm(`Delete screen ${i + 1}?`)) { item = null; save({ remove: s.id }, 'rebuild'); } };
      it.ondragstart = (e) => e.dataTransfer.setData('text/plain', String(i));
      it.ondragover = (e) => { e.preventDefault(); it.classList.add('over'); };
      it.ondragleave = () => it.classList.remove('over');
      it.ondrop = (e) => {
        e.preventDefault(); it.classList.remove('over');
        const from = +e.dataTransfer.getData('text/plain');
        if (Number.isNaN(from) || from === i) return;
        const ids = deck.slides.map((x) => x.id), [m] = ids.splice(from, 1);
        ids.splice(i, 0, m); sel = i; item = null;
        save({ order: ids }, 'rebuild');
      };
      list.append(it);
      const mf = $('iframe', it);
      minis[i] = mf;
      mf.onload = () => renderOne(i);
    }
    sideMeta();
  }
  function sideMeta() {
    if (!isShots()) return;
    $$('#list .item').forEach((it, i) => {
      const s = deck.slides[i]; if (!s) return;
      it.classList.toggle('on', i === sel);
      $('.meta small', it).textContent = `Screen ${i + 1} · ${s.layout || (i ? 'device-bottom' : 'hero')}`;
      $('.meta b', it).textContent = txt(s.headline || ((s.elements || []).find((e) => e && e.role === 'headline') || {}).text).replace(/\*/g, '').split('\n')[0];
      $('.meta .lab', it).textContent = txt(s.eyebrow);
    });
    $('#crumb').textContent = `${T().label} · Screen ${sel + 1} · ${S().layout || (sel ? 'device-bottom' : 'hero')}`;
  }
  // One render at a time per screen: two at once would both draw into the same page.
  const queue = [];
  function renderOne(i) { return (queue[i] = (queue[i] || Promise.resolve()).then(() => draw(i)).catch(() => {})); }
  async function draw(i) {
    const f = frames[i];
    if (!f || !f.contentWindow || !f.contentWindow.renderSlide) return;
    const r = await api(`/api/slide?target=${target}&i=${i}&locale=${encodeURIComponent(locale)}`);
    if (!r.data) { $('#msg').textContent = (r.problems || [r.error]).join('\n'); return; }
    $('#msg').textContent = (r.problems || []).join('\n');
    try {
      const info = await f.contentWindow.renderSlide(r.data);
      boxes[i] = (info && info.boxes) || null;
      const m = minis[i];
      if (m && m.contentWindow && m.contentWindow.renderSlide) await m.contentWindow.renderSlide(structuredClone(r.data));
    } catch (e) { $('#msg').textContent = String(e.message || e); }
    overlay(i);
  }
  function select(i) {
    sel = i; item = null;
    $$('#strip .shot').forEach((c, k) => c.classList.toggle('on', k === i));
    frames.forEach((_, k) => overlay(k));
    sideMeta(); inspector();
    $$('#strip .shot')[i]?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }

  // ---------- handles drawn over the selected screen: device, cards and free elements
  function overlay(i) {
    const c = $$('#strip .shot')[i]; if (!c) return;
    const o = $('.over', c); o.innerHTML = '';
    if (i !== sel || !isShots() || !boxes[i]) return;
    const s = deck.slides[i], b = boxes[i];
    const add = (kind, ref, r, label, resizable = true) => {
      const h = document.createElement('div');
      h.className = 'hbox' + (item && item.kind === kind && item.ref === ref ? ' on' : '');
      Object.assign(h.style, { left: r.x * zoom + 'px', top: r.y * zoom + 'px', width: r.w * zoom + 'px', height: r.h * zoom + 'px' });
      h.innerHTML = `<span class="tag">${esc(label)}</span>` + (resizable ? '<i class="grip"></i>' : '');
      o.append(h);
      drag(h, kind, ref);
    };
    if (b.devices[0] && (s.layout || '') !== 'list') {
      const xs = b.devices.map((d) => d.x), ys = b.devices.map((d) => d.y);
      const x = Math.min(...xs), y = Math.min(...ys);
      const w = Math.max(...b.devices.map((d) => d.x + d.w)) - x, h = Math.max(...b.devices.map((d) => d.y + d.h)) - y;
      add('device', 0, { x: Math.max(0, x), y: Math.max(0, y), w: Math.min(w, T().size.w - Math.max(0, x)), h: Math.min(h, T().size.h - Math.max(0, y)) }, 'Device');
    }
    b.callouts.forEach((cb) => { if (!cb.auto && cb.ci !== null) add('callout', cb.ci, cb, 'Card'); });
    // Free elements, back to front, so the handle of the one on top is the one that takes the click.
    // An element that runs off the canvas gets a handle over the part that shows.
    const W = T().size.w, H = T().size.h;
    b.elements.forEach((eb) => {
      const x = clamp(eb.x, 0, W - 20), y = clamp(eb.y, 0, H - 20);
      add('element', eb.id, { x, y, w: Math.max(20, Math.min(eb.x + eb.w, W) - x), h: Math.max(20, Math.min(eb.y + eb.h, H) - y) }, ETYPE[eb.type] || 'Element');
    });
  }
  const ETYPE = { text: 'Text', image: 'Image', device: 'Device', shot: 'Shot', shape: 'Shape', svg: 'Drawing', icon: 'Icon' };
  function drag(h, kind, ref) {
    h.onpointerdown = (e) => {
      e.preventDefault(); e.stopPropagation();
      const resize = e.target.classList.contains('grip');
      const sx = e.clientX, sy = e.clientY, r0 = { l: h.offsetLeft, t: h.offsetTop, w: h.offsetWidth, h: h.offsetHeight };
      let dx = 0, dy = 0, k = 1;
      const mv = (ev) => {
        dx = ev.clientX - sx; dy = ev.clientY - sy;
        if (resize) { k = Math.max(0.15, (r0.w + dx) / r0.w); h.style.width = r0.w * k + 'px'; h.style.height = r0.h * k + 'px'; }
        else { h.style.left = r0.l + dx + 'px'; h.style.top = r0.t + dy + 'px'; }
      };
      const up = () => {
        window.removeEventListener('pointermove', mv);
        const moved = Math.abs(dx) > 2 || Math.abs(dy) > 2;
        item = { kind, ref };
        if (!moved) { overlay(sel); inspector(); return; }
        const W = T().size.w, H = T().size.h, fx = dx / zoom / W, fy = dy / zoom / H, s = S();
        if (kind === 'device') {
          const d = { x: 0, y: 0, scale: 1, ...(s.device || {}) };
          setSlide({ device: resize ? { ...d, scale: r3(clamp(d.scale * k, 0.4, 1.6)) } : { ...d, x: r3(d.x + fx), y: r3(d.y + fy) } });
        } else if (kind === 'callout') {
          const list = structuredClone(s.callouts || []), c = list[ref]; if (!c) return;
          if (resize) c.w = r3(clamp(c.w * k, 0.08, 1)); else { c.x = r3(c.x + fx); c.y = r3(c.y + fy); }
          setSlide({ callouts: list });
        } else {
          const list = structuredClone(s.elements || []), el = list.find((x) => x.id === ref); if (!el) return;
          if (resize) { el.w = r3(clamp((el.w || 0.4) * k, 0.02, 4)); if (el.h != null) el.h = r3(el.h * k); } else { el.x = r3((el.x || 0) + fx); el.y = r3((el.y || 0) + fy); }
          setSlide({ elements: list });
        }
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up, { once: true });
    };
  }

  // ---------- inspector
  const F = (label, html) => `<div class="f"><span>${label}</span>${html}</div>`;
  const opt = (list, cur) => list.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(l)}</option>`; }).join('');
  const range = (key, v, lo, hi, step, fmt) => `<div class="row"><input type="range" data-r="${key}" min="${lo}" max="${hi}" step="${step}" value="${v}"><span class="val" style="flex:none;width:44px">${fmt(v)}</span></div>`;
  const pct = (v) => Math.round(v * 100) + '%', deg = (v) => (+v).toFixed(0) + '°', num = (v) => (+v).toFixed(1);

  function inspector() {
    const p = $('#insp');
    if (T().kind === 'header' && deck.header) return headerPanel(p);
    if (!isShots()) { p.innerHTML = `<h3>${esc(T().label)}</h3><p class="hint">This image is made from the <b>header</b> or <b>featureGraphic</b> part of the config. Change its words there, or ask Claude; the theme, font and brand colour above apply to it too.</p>`; return; }
    const s = S(), layout = s.layout || (sel ? 'device-bottom' : 'hero'), caps = T().captures, canvas = layout === 'canvas';
    const ts = { eyebrow: 1, headline: 1, sub: 1, ...(s.textScale || {}) };
    const dev = { x: 0, y: 0, scale: 1, ...(s.device || {}) };
    const badge = s.badge || null, bmode = !badge ? 'none' : badge.text ? 'text' : 'icon';
    const shotSel = (k) => `<div class="row"><select data-screen="${k}">${opt(['', ...caps].map((c) => [c, c || '(none)']), (s.screens || [])[k] || '')}</select><button data-upload="${k}">Upload</button></div>`;
    let h = `<h3>Screen ${sel + 1}</h3>` +
      F('Layout', `<select data-k="layout">${opt(['hero', 'device-bottom', 'device-top', 'duo', 'list', 'canvas'], layout)}</select>`) +
      F('Background', `<div class="row"><select data-bg>${opt([['own', 'Own colour'], ['dark', 'Tone: dark'], ['light', 'Tone: light'], ['tint', 'Tone: tint'], ['brand', 'Tone: brand']], s.color ? 'own' : s.tone || 'dark')}</select>${s.color ? `<input type="color" data-k="color" value="${esc(s.color)}">` : ''}</div>`) +
      (canvas ? `<p class="hint">A free canvas: every layer is an element you place yourself. ${s.bg ? 'Its background is set by <b>bg</b> in the config. ' : ''}The words below are for the hook report; they are drawn only by a text element with the headline or sub role and no text of its own.</p>` : '') +
      `<h3>Words</h3>` +
      (canvas ? '' : F('Label', `<input type="text" data-l="eyebrow" value="${esc(txt(s.eyebrow))}" placeholder="Small label above the headline">`)) +
      F('Headline <small>new line = line break, *word* = accent colour</small>', `<textarea rows="2" data-l="headline">${esc(txt(s.headline))}</textarea>`) +
      F('Sub line', `<textarea rows="2" data-l="sub">${esc(txt(s.sub))}</textarea>`) +
      (canvas ? '' : F('Label size', range('ts.eyebrow', ts.eyebrow, 0.5, 2, 0.05, pct)) +
      F('Headline size', range('ts.headline', ts.headline, 0.5, 2, 0.05, pct)) +
      F('Sub line size', range('ts.sub', ts.sub, 0.5, 2, 0.05, pct)));
    if (layout !== 'list' && !canvas) {
      h += `<h3>Screenshot</h3>` + F(layout === 'duo' ? 'Front device' : 'Screen', shotSel(0)) + (layout === 'duo' ? F('Back device', shotSel(1)) : '') +
        `<h3>Device</h3>` +
        F('Shown', `<select data-k="fit">${opt([['cut', 'Running off the edge'], ['full', 'Whole device']], s.fit || 'cut')}</select>`) +
        F('Size', range('dev.scale', dev.scale, 0.4, 1.6, 0.02, pct)) +
        F('Tilt', range('rotate', s.rotate || 0, -12, 12, 1, deg)) +
        `<div class="row" style="margin-bottom:9px"><button data-devreset>Reset position and size</button></div><p class="hint">Drag the device on the canvas to move it; drag its corner dot to resize.</p>` +
        `<h3>Magnifier</h3><div class="row" style="margin-bottom:9px"><button data-zoom>${s.zoom ? 'Edit the zoomed area' : 'Zoom one part of the screen'}</button></div>`;
    }
    h += (canvas ? '<div style="display:none">' : '') + `<h3>Corner badge</h3>` +
      `<div class="row" style="margin-bottom:9px"><select data-bmode>${opt([['none', 'None'], ['icon', 'Icon'], ['text', 'Short label']], bmode)}</select>` +
      (bmode === 'none' ? '' : `<input type="text" data-bval value="${esc(bmode === 'text' ? badge.text : badge.icon)}" placeholder="${bmode === 'text' ? '16:9' : 'play'}"><select data-bside style="flex:none;width:74px">${opt([['', 'Auto'], 'left', 'right'], badge.side || '')}</select>`) + `</div>` + (canvas ? '</div>' : '') +
      `<h3>Elements</h3><div class="row" style="margin-bottom:9px;flex-wrap:wrap"><button data-add="text">+ Text</button><button data-add="image">+ Image</button>${canvas ? '<button data-add="device">+ Device</button><button data-add="card">+ Shot</button><button data-add="shape">+ Shape</button>' : '<button data-add="card">+ Card</button>'}</div>` +
      `<p class="hint">${canvas ? 'A shot is a piece cut from a real screen. The list runs back to front: the arrows change the order.' : 'A card is a piece cut from a real screen.'} Click an element on the canvas to edit it; drag to move, corner dot to resize.</p>`;
    (s.callouts || []).forEach((c, i) => {
      const on = item && item.kind === 'callout' && item.ref === i;
      h += `<div class="card ${on ? 'on' : ''}"><div class="t" data-pick="callout:${i}"><b>Card · ${esc(c.screen)}</b><button data-del="callout:${i}" class="danger">Delete</button></div>` +
        (on ? F('Width', range(`co.${i}.w`, c.w, 0.08, 1, 0.01, pct)) + F('Tilt', range(`co.${i}.rotate`, c.rotate || 0, -15, 15, 1, deg)) : '') + `</div>`;
    });
    (s.elements || []).forEach((e) => {
      if (!e || typeof e !== 'object') return;
      const on = item && item.kind === 'element' && item.ref === e.id, id = esc(e.id), type = e.type || 'text';
      const what = type === 'text' ? txt(e.text).slice(0, 18) || e.role || '' : type === 'shape' ? e.shape || 'rect' : e.screen || e.name || '';
      h += `<div class="card ${on ? 'on' : ''}"><div class="t" data-pick="element:${id}"><b>${ETYPE[type] || esc(type)}${what ? ' · ' + esc(what) : ''}</b>` +
        (canvas ? `<button data-ord="${id}:-1" title="Send back">↓</button><button data-ord="${id}:1" title="Bring forward">↑</button>` : '') + `<button data-del="element:${id}" class="danger">Delete</button></div>`;
      if (on && type === 'text') {
        const hex = !e.color || /^#[0-9a-f]{6}$/i.test(e.color);
        h += F('Text', `<textarea rows="2" data-et="${id}">${esc(txt(e.text))}</textarea>`) + F('Size', range(`el.${id}.size`, e.size || 4, 1.5, canvas ? 40 : 14, 0.1, num)) +
          `<div class="row" style="margin-bottom:9px"><select data-ek="${id}:weight">${opt([[400, 'Regular'], [500, 'Medium'], [600, 'Semibold'], [700, 'Bold'], [800, 'Heavy'], [900, 'Black']], e.weight || 600)}</select><select data-ek="${id}:align">${opt(['left', 'center', 'right'], e.align || (canvas ? 'left' : 'center'))}</select>` +
          (hex ? `<input type="color" data-ek="${id}:color" value="${esc(e.color || '#111111')}" title="Text colour">` : `<input type="text" data-ek="${id}:color" value="${esc(e.color)}" title="Text colour: a hex value or a $token" style="width:90px">`) +
          `${e.color ? `<button data-eauto="${id}" title="Use the slide's own text colour">Auto</button>` : ''}</div>`;
      }
      if (on && type === 'image') h += F('Corner rounding', range(`el.${id}.radius`, e.radius || 0, 0, 12, 0.5, num)) +
        (e.shadow == null || typeof e.shadow === 'boolean' ? `<div class="row" style="margin-bottom:9px"><label style="flex:none"><input type="checkbox" data-eshadow="${id}" ${e.shadow === false || (canvas && e.shadow == null) ? '' : 'checked'}> Shadow</label></div>` : '');
      if (on && (type === 'device' || type === 'shot')) h += F('Screen', `<select data-ek="${id}:screen">${opt(caps.includes(e.screen) ? caps : [e.screen || '', ...caps], e.screen || '')}</select>`);
      if (on && (type === 'shape' || type === 'svg' || type === 'icon') && typeof (e.fill ?? '') === 'string') h += F('Colour <small>hex or $token</small>', `<input type="text" data-ek="${id}:${type === 'icon' || ['ring', 'arc', 'squiggle'].includes(e.shape) ? 'stroke' : 'fill'}" value="${esc(type === 'icon' || ['ring', 'arc', 'squiggle'].includes(e.shape) ? e.stroke ?? e.fill ?? '' : e.fill ?? '')}" placeholder="$accent">`);
      if (on) h += F('Width', range(`el.${id}.w`, e.w || 0.4, 0.02, canvas ? 2 : 1.2, 0.01, pct)) + F('Tilt', range(`el.${id}.rotate`, e.rotate || 0, -45, 45, 1, deg)) +
        F('See-through', range(`el.${id}.opacity`, e.opacity ?? 1, 0, 1, 0.05, pct)) +
        F('Position <small>left, top: 0 to 1 of the canvas</small>', `<div class="row"><input type="number" step="0.01" data-en="${id}:x" value="${r3(+e.x || 0)}"><input type="number" step="0.01" data-en="${id}:y" value="${r3(+e.y || 0)}"></div>`);
      h += `</div>`;
    });
    p.innerHTML = h;

    // wiring
    $$('[data-k]', p).forEach((e) => (e.onchange = () => setSlide({ [e.dataset.k]: e.value }, e.dataset.k === 'layout' ? 'slide' : 'slide')));
    const bg = $('[data-bg]', p);
    bg.onchange = () => setSlide(bg.value === 'own' ? { color: s.color || '#FFE1DC' } : { tone: bg.value, color: null });
    $$('[data-l]', p).forEach((e) => (e.onchange = () => setSlide({ [e.dataset.l]: setTxt(s[e.dataset.l], e.value) })));
    $$('[data-screen]', p).forEach((e) => (e.onchange = () => { const sc = [...(s.screens || [])]; sc[+e.dataset.screen] = e.value; setSlide({ screens: sc.filter(Boolean) }); }));
    $$('[data-upload]', p).forEach((e) => (e.onclick = () => pickFile(async (file) => {
      const r = await upload(file, `target=${target}&locale=${encodeURIComponent(locale)}`);
      if (r.error) { $('#msg').textContent = r.error; return; }
      const sc = [...(s.screens || [])]; sc[+e.dataset.upload] = r.name;
      built = ''; setSlide({ screens: sc.filter(Boolean) }, 'rebuild');
    })));
    $$('[data-r]', p).forEach((e) => {
      const val = e.nextElementSibling, key = e.dataset.r, fmt = key.includes('rotate') ? deg : key.endsWith('.size') || key.endsWith('.radius') ? num : pct;
      e.oninput = () => (val.textContent = fmt(e.value));
      e.onchange = () => {
        const v = +e.value, [a, b, c] = key.split('.');
        if (a === 'ts') return setSlide({ textScale: { ...ts, [b]: v } });
        if (a === 'dev') return setSlide({ device: { ...dev, scale: v } });
        if (a === 'rotate') return setSlide({ rotate: v || null });
        if (a === 'co') { const list = structuredClone(s.callouts); list[+b][c] = v; return setSlide({ callouts: list }); }
        const list = structuredClone(s.elements); list.find((x) => x.id === b)[c] = v; setSlide({ elements: list });
      };
    });
    const dr = $('[data-devreset]', p); if (dr) dr.onclick = () => setSlide({ device: null, rotate: null });
    const zb = $('[data-zoom]', p); if (zb) zb.onclick = () => openPicker('zoom');
    const bm = $('[data-bmode]', p);
    if (bm) bm.onchange = () => setSlide({ badge: bm.value === 'none' ? null : bm.value === 'text' ? { text: '16:9' } : { icon: 'play' } });
    const bv = $('[data-bval]', p);
    if (bv) bv.onchange = () => setSlide({ badge: { ...badge, [bmode === 'text' ? 'text' : 'icon']: bv.value.trim() || (bmode === 'text' ? '16:9' : 'play') } });
    const bs = $('[data-bside]', p);
    if (bs) bs.onchange = () => { const nb = { ...badge }; if (bs.value) nb.side = bs.value; else delete nb.side; setSlide({ badge: nb }); };
    $$('[data-add]', p).forEach((e) => (e.onclick = () => {
      const id = 'e' + Date.now().toString(36);
      if (e.dataset.add === 'text') { item = { kind: 'element', ref: id }; return setSlide({ elements: [...(s.elements || []), { id, type: 'text', text: setTxt(null, 'Your text'), x: 0.15, y: 0.5, w: 0.7, size: 4.5, weight: 700, align: 'center' }] }); }
      if (e.dataset.add === 'card') return openPicker('card');
      if (e.dataset.add === 'device') { if (!caps.length) return; item = { kind: 'element', ref: id }; return setSlide({ elements: [...(s.elements || []), { id, type: 'device', screen: caps[0], x: 0.2, y: 0.3, w: 0.6 }] }); }
      if (e.dataset.add === 'shape') { item = { kind: 'element', ref: id }; return setSlide({ elements: [...(s.elements || []), { id, type: 'shape', shape: 'circle', x: 0.35, y: 0.4, w: 0.3, fill: '$accent' }] }); }
      pickFile(async (file) => {
        const r = await upload(file, 'kind=asset');
        if (r.error) { $('#msg').textContent = r.error; return; }
        item = { kind: 'element', ref: id };
        setSlide({ elements: [...(s.elements || []), { id, type: 'image', src: r.src, x: 0.3, y: 0.5, w: 0.4, radius: 2 }] });
      });
    }));
    $$('[data-pick]', p).forEach((e) => (e.onclick = (ev) => {
      if (ev.target.dataset.del || ev.target.dataset.ord) return;
      const [kind, ref] = e.dataset.pick.split(':'); item = { kind, ref: kind === 'callout' ? +ref : ref }; overlay(sel); inspector();
    }));
    $$('[data-del]', p).forEach((e) => (e.onclick = () => removeItem(...e.dataset.del.split(':'))));
    $$('[data-et]', p).forEach((e) => (e.onchange = () => { const list = structuredClone(s.elements), el = list.find((x) => x.id === e.dataset.et); el.text = setTxt(el.text, e.value); setSlide({ elements: list }); }));
    $$('[data-ek]', p).forEach((e) => (e.onchange = () => { const [id, k] = e.dataset.ek.split(':'), list = structuredClone(s.elements); const el = list.find((x) => x.id === id); if (e.value === '') delete el[k]; else el[k] = k === 'weight' ? +e.value : e.value; setSlide({ elements: list }); }));
    $$('[data-en]', p).forEach((e) => (e.onchange = () => { const [id, k] = e.dataset.en.split(':'), list = structuredClone(s.elements); list.find((x) => x.id === id)[k] = r3(+e.value || 0); setSlide({ elements: list }); }));
    $$('[data-ord]', p).forEach((e) => (e.onclick = (ev) => {
      ev.stopPropagation();
      const [id, by] = e.dataset.ord.split(':'), list = structuredClone(s.elements), at = list.findIndex((x) => x.id === id), to = at + +by;
      if (at < 0 || to < 0 || to >= list.length) return;
      [list[at], list[to]] = [list[to], list[at]]; item = { kind: 'element', ref: id }; setSlide({ elements: list });
    }));
    $$('[data-eauto]', p).forEach((e) => (e.onclick = () => { const list = structuredClone(s.elements); delete list.find((x) => x.id === e.dataset.eauto).color; setSlide({ elements: list }); }));
    $$('[data-eshadow]', p).forEach((e) => (e.onchange = () => { const list = structuredClone(s.elements); list.find((x) => x.id === e.dataset.eshadow).shadow = e.checked; setSlide({ elements: list }); }));
  }
  // ---------- the App Store header (one design shared by the header, universal and search images)
  const PIECES = [['voice', 'Voice wave'], ['palette', 'Colour palette'], ['align', 'Alignment'], ['progress', 'Video progress'], ['social', 'Social app logos'], ['reactions', 'Like · comment · share']];
  function headerPanel(p) {
    const h = deck.header, caps = T().captures, setH = (set) => save({ header: set }, 'all');
    const people = [...(h.people || [])], pieces = { left: [], right: [], ...(h.pieces || {}) }, scr = [...(h.screens || [])];
    const pname = (x) => (x ? String(typeof x === 'string' ? x : x.src).split('/').pop() : '(none)');
    const pieceBoxes = (sideKey) => PIECES.map(([k, l]) => `<label style="display:block;margin:3px 0"><input type="checkbox" data-hp="${sideKey}:${k}" ${pieces[sideKey].includes(k) ? 'checked' : ''}> ${l}</label>`).join('');
    const personRow = (i) => `<div class="row"><span class="val" style="flex:1">${esc(pname(people[i]))}</span><button data-hup="${i}">Upload</button>${people[i] ? `<button data-hclear="${i}">Clear</button>` : ''}</div>`;
    const scene = (h.design || 'scene') === 'scene';
    p.innerHTML = `<h3>App Store header</h3><p class="hint">One design for all three images (header, universal, search). Only the words inside the red safe area are text; the sides are pictures and hold no words.</p>` +
      F('Headline <small>new line = line break, *word* = accent</small>', `<textarea rows="2" data-hl="headline">${esc(txt(h.headline))}</textarea>`) +
      F('Sub line', `<textarea rows="2" data-hl="sub">${esc(txt(h.sub))}</textarea>`) +
      F('Design', `<select data-hk="design">${opt([['scene', 'Designed scene (recommended)'], ['panel', 'Brand panel with phones'], ['columns', 'Plain columns of screens']], h.design || 'scene')}</select>`) +
      (scene ?
        F('Accent words', `<select data-hk="accent">${opt([['box', 'In a caption box'], ['color', 'Brand colour only']], h.accent || 'box')}</select>`) +
        F('Under the phrase', `<select data-hk="strip">${opt([['screens', 'Row of app screens'], ['timeline', 'Video timeline (video and audio apps)'], ['none', 'Nothing']], h.strip || 'screens')}</select>`) +
        `<h3>Left side</h3>` + F('Phone screen', `<select data-hs="0">${opt(['', ...caps].map((c) => [c, c || '(auto)']), scr[0] || '')}</select>`) +
        F('Person (PNG cut-out)', personRow(0)) + F('Pieces', pieceBoxes('left')) +
        `<h3>Right side</h3>` + F('Phone screen', `<select data-hs="1">${opt(['', ...caps].map((c) => [c, c || '(auto)']), scr[1] || '')}</select>`) +
        F('Person (PNG cut-out)', personRow(1)) + F('Pieces', pieceBoxes('right')) +
        `<p class="hint">Pieces that would touch the phrase or leave the canvas are moved automatically, and the export reports it. Use a photo of a person only if you have the rights to it.</p>`
        : (h.design === 'panel') ?
        F('Panel texture', `<select data-hk="texture">${opt([['contour', 'Contour lines'], ['grid', 'Fine grid'], ['dots', 'Dots'], ['none', 'Plain']], h.texture || 'contour')}</select>`) +
        F('Accent words', `<select data-hk="accent">${opt([['box', 'In a caption box'], ['color', 'Brand colour only']], h.accent || 'box')}</select>`) +
        F('Left phone screen', `<select data-hs="0">${opt(['', ...caps].map((c) => [c, c || '(auto)']), scr[0] || '')}</select>`) +
        F('Right phone screen', `<select data-hs="1">${opt(['', ...caps].map((c) => [c, c || '(auto)']), scr[1] || '')}</select>`) +
        F('Chip icons <small>motif names, e.g. map-pin, layers</small>', `<div class="row"><input data-hc="0" value="${esc((h.chips || [])[0] || '')}" placeholder="left"><input data-hc="1" value="${esc((h.chips || [])[1] || '')}" placeholder="right"></div>`) +
        `<p class="hint">A card that lifts a real piece of a screen is set in the config as <b>header.card</b> { screen, crop }, or ask Claude to measure one.</p>`
        : `<p class="hint">The plain layout has no people or pieces. Switch to the designed scene for a header that stands out.</p>`);
    $$('[data-hc]', p).forEach((e) => (e.onchange = () => { const c = [...(h.chips || ['', ''])]; c[+e.dataset.hc] = e.value.trim(); setH({ chips: c.some(Boolean) ? [c[0] || '', c[1] || ''] : null }); }));
    $$('[data-hl]', p).forEach((e) => (e.onchange = () => setH({ [e.dataset.hl]: setTxt(h[e.dataset.hl], e.value) })));
    $$('[data-hk]', p).forEach((e) => (e.onchange = () => setH({ [e.dataset.hk]: e.value })));
    $$('[data-hs]', p).forEach((e) => (e.onchange = () => { scr[+e.dataset.hs] = e.value; setH({ screens: scr.some(Boolean) ? [scr[0] || caps[0], scr[1] || scr[0] || caps[0]] : null }); }));
    $$('[data-hp]', p).forEach((e) => (e.onchange = () => { const [sd, k] = e.dataset.hp.split(':'); const l = new Set(pieces[sd]); if (e.checked) l.add(k); else l.delete(k); setH({ pieces: { ...pieces, [sd]: PIECES.map(([x]) => x).filter((x) => l.has(x)) } }); }));
    $$('[data-hclear]', p).forEach((e) => (e.onclick = () => { people[+e.dataset.hclear] = null; setH({ people: people.some(Boolean) ? people : null }); }));
    $$('[data-hup]', p).forEach((e) => (e.onclick = () => pickFile(async (file) => {
      if (!/\.png$/i.test(file.name)) { $('#msg').textContent = 'Use a PNG cut-out with a transparent background for a person.'; return; }
      const r = await upload(file, 'kind=asset');
      if (r.error) { $('#msg').textContent = r.error; return; }
      people[+e.dataset.hup] = r.src; while (people.length < 2) people.push(null); setH({ people });
    })));
  }
  function removeItem(kind, ref) {
    const s = S(); item = null;
    if (kind === 'callout') setSlide({ callouts: (s.callouts || []).filter((_, i) => i !== +ref) });
    else setSlide({ elements: (s.elements || []).filter((x) => x.id !== ref) });
  }

  // ---------- files
  let onFile = null;
  function pickFile(cb) { onFile = cb; const f = $('#filepick'); f.value = ''; f.click(); }
  $('#filepick').onchange = (e) => { const f = e.target.files[0]; if (f && onFile) onFile(f); };
  async function upload(file, query) {
    const ext = (file.name.match(/\.([a-z0-9]+)$/i) || [, 'png'])[1].toLowerCase();
    const r = await fetch(`/api/upload?${query}&name=${encodeURIComponent(file.name)}&ext=${ext}`, { method: 'POST', body: file });
    return r.json();
  }

  // ---------- area picker (magnifier, and a card cut from any screen)
  let pmode = null, parea = null;
  function openPicker(mode) {
    const s = S(); pmode = mode; parea = null;
    const z = Array.isArray(s.zoom) ? s.zoom[0] : s.zoom;
    $('#ptitle').textContent = mode === 'zoom' ? 'Zoom one part' : 'Card from a screen';
    $('#phelp').textContent = mode === 'zoom' ? 'Drag a box around the part the headline is about. It is enlarged over its own place on the device.' : 'Drag a box around a piece of any screen. It becomes a floating card you can move and resize.';
    $('#pscalerow').style.display = mode === 'zoom' ? '' : 'none';
    $('#pscreenrow').style.display = mode === 'card' ? '' : 'none';
    $('#pdel').style.display = mode === 'zoom' && z ? '' : 'none';
    $('#pscreen').innerHTML = T().captures.map((c) => `<option${c === (s.screens || [])[0] ? ' selected' : ''}>${esc(c)}</option>`).join('');
    $('#pscale').value = (z && z.scale) || '';
    const show = (name) => { $('#pimg').src = `/api/capture?target=${target}&locale=${encodeURIComponent(locale)}&name=${encodeURIComponent(name)}&t=${Date.now()}`; };
    show(mode === 'zoom' ? (z && z.screen) || (s.screens || [])[0] : $('#pscreen').value);
    $('#pscreen').onchange = () => { parea = null; $('#psel').style.display = 'none'; show($('#pscreen').value); };
    const a = mode === 'zoom' && z && (Array.isArray(z.area) ? z.area : z.area && (z.area[target] || z.area.default));
    $('#pimg').onload = () => { if (a) { parea = a; drawSel(); } else $('#psel').style.display = 'none'; };
    $('#picker').classList.add('on');
  }
  function drawSel() {
    const im = $('#pimg'), b = $('#psel');
    if (!parea) { b.style.display = 'none'; return; }
    Object.assign(b.style, { display: 'block', left: parea[0] * im.clientWidth + 'px', top: parea[1] * im.clientHeight + 'px', width: parea[2] * im.clientWidth + 'px', height: parea[3] * im.clientHeight + 'px' });
  }
  $('.pick').onpointerdown = (e) => {
    const im = $('#pimg'), r = im.getBoundingClientRect();
    const fx = (v) => clamp((v - r.left) / r.width, 0, 1), fy = (v) => clamp((v - r.top) / r.height, 0, 1);
    const x0 = fx(e.clientX), y0 = fy(e.clientY);
    const mv = (ev) => { const x1 = fx(ev.clientX), y1 = fy(ev.clientY); parea = [Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)].map(r3); drawSel(); };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', () => window.removeEventListener('pointermove', mv), { once: true });
  };
  const closePicker = () => $('#picker').classList.remove('on');
  $('#pcancel').onclick = closePicker;
  $('#pdel').onclick = () => { closePicker(); setSlide({ zoom: null }); };
  $('#psave').onclick = () => {
    if (!parea || parea[2] < 0.03 || parea[3] < 0.015) { alert('Drag a box on the screen first.'); return; }
    const s = S(); closePicker();
    if (pmode === 'zoom') { const z = { area: parea }; if ($('#pscale').value) z.scale = +$('#pscale').value; return setSlide({ zoom: z }); }
    if ((s.layout || '') === 'canvas') {
      // On a free canvas the piece is an element like any other, in the stacking order.
      const id = 'e' + Date.now().toString(36); item = { kind: 'element', ref: id };
      return setSlide({ elements: [...(s.elements || []), { id, type: 'shot', screen: $('#pscreen').value, crop: parea, x: 0.12, y: 0.55, w: 0.6, rotate: -3 }] });
    }
    const list = [...(s.callouts || []), { screen: $('#pscreen').value, crop: parea, x: 0.12, y: 0.62, w: 0.6, rotate: -3 }];
    item = { kind: 'callout', ref: list.length - 1 };
    setSlide({ callouts: list });
  };

  // ---------- top bar
  $('#appname').onchange = (e) => save({ app: { name: e.target.value } }, 'all');
  $('#locale').onchange = (e) => { locale = e.target.value; load('all'); };
  // ---------- theme gallery
  let gobs = null;
  function openGallery() {
    const cats = [...new Set(deck.styles.flatMap((x) => (x.plain ? [] : x.categories)))].sort();
    $('#gcat').innerHTML = `<option value="">All categories</option><option value="__plain">Plain directions (no subject)</option>` + cats.map((c) => `<option>${esc(c)}</option>`).join('');
    $('#gsearch').value = ''; $('#gallery').classList.add('on'); drawGallery(); $('#gsearch').focus();
  }
  function drawGallery() {
    const q = $('#gsearch').value.trim().toLowerCase().split(/\s+/).filter(Boolean), cat = $('#gcat').value;
    const first = deck.targets.find((t) => t.kind === 'shot') || deck.targets[0], W = first.size.w, H = first.size.h, cw = 150, k = cw / W;
    const hit = (x) => { const hay = (x.id + ' ' + x.name + ' ' + x.categories.join(' ') + ' ' + x.idea).toLowerCase(); return q.every((w) => hay.includes(w)); };
    const list = deck.styles.filter((x) => (cat === '__plain' ? x.plain : !cat || x.categories.includes(cat)) && hit(x));
    // The theme in use first, then subject themes, then the plain directions.
    list.sort((a, b) => (b.id === deck.theme.style) - (a.id === deck.theme.style) || a.plain - b.plain || a.name.localeCompare(b.name));
    $('#gcount').textContent = `${list.length} of ${deck.styles.length}`;
    const grid = $('#ggrid'); grid.innerHTML = '';
    if (gobs) gobs.disconnect();
    // Previews are drawn only for cards on screen, a few at a time.
    gobs = new IntersectionObserver((ents) => ents.forEach((en) => {
      if (!en.isIntersecting || en.target.dataset.done) return;
      en.target.dataset.done = '1';
      const pv = $('.pv', en.target), f = document.createElement('iframe');
      Object.assign(f.style, { width: W + 'px', height: H + 'px', transform: `scale(${k})` });
      f.src = '/renderer/slide.html';
      f.onload = async () => {
        const r = await api(`/api/slide?target=${first.id}&i=0&locale=${encodeURIComponent(locale)}&style=${encodeURIComponent(en.target.dataset.id)}`);
        if (r.data && f.contentWindow && f.contentWindow.renderSlide) f.contentWindow.renderSlide(r.data).catch(() => {});
      };
      pv.append(f);
    }), { root: grid, rootMargin: '200px' });
    for (const x of list) {
      const c = document.createElement('div');
      c.className = 'gcard' + (x.id === deck.theme.style ? ' on' : '');
      c.dataset.id = x.id;
      c.innerHTML = `<div class="pv" style="width:${cw}px;height:${Math.round(H * k)}px"></div><span class="tagline">${x.id === deck.theme.style ? 'In use' : x.plain ? 'Plain direction' : x.origin === 'built-in' || !x.origin ? 'Theme' : 'Theme · ' + esc(x.origin)}</span><b>${esc(x.name)}</b><span class="cats">${esc(x.categories.slice(0, 4).join(' · '))}</span><span class="idea">${esc(x.idea)}</span>`;
      c.onclick = () => { $('#gallery').classList.remove('on'); save({ theme: { style: x.id }, themeSwitch: true }, 'all'); };
      grid.append(c); gobs.observe(c);
    }
  }
  $('#themebtn').onclick = openGallery;
  $('#gclose').onclick = () => $('#gallery').classList.remove('on');
  $('#gsearch').oninput = drawGallery;
  $('#gcat').onchange = drawGallery;
  $('#gallery').onpointerdown = (e) => { if (e.target.id === 'gallery') $('#gallery').classList.remove('on'); };
  $('#type').onchange = (e) => save({ theme: { type: e.target.value } }, 'all');
  $('#align').onchange = (e) => save({ theme: { align: e.target.value } }, 'all');
  $('#brand').onchange = (e) => save({ theme: { brand: e.target.value.toUpperCase() } }, 'all');
  // Font gallery: every font is shown in its own shapes; a click applies it to the whole set at once.
  const fontUI = { part: 'title', style: 'All', lib: [], title: null, text: null };
  const plain = (v) => String(v && typeof v === 'object' ? Object.values(v)[0] : v || '').split('*').join('').split('\n').join(' ');
  function drawFonts() {
    const q = $('#fsearch').value.trim().toLowerCase(), isText = fontUI.part === 'text';
    const usable = fontUI.lib.filter((f) => !isText || f.text);
    const styles = ['All', ...new Set(usable.map((f) => f.style))];
    if (!styles.includes(fontUI.style)) fontUI.style = 'All';
    $('#fstyles').innerHTML = styles.map((x) => `<button data-s="${esc(x)}" class="${x === fontUI.style ? 'on' : ''}">${esc(x)}</button>`).join('');
    $$('#fstyles button').forEach((b) => (b.onclick = () => { fontUI.style = b.dataset.s; drawFonts(); }));
    $$('#fpart button').forEach((b) => b.classList.toggle('on', b.dataset.p === fontUI.part));
    const first = (deck.slides || [])[0] || {};
    const sample = isText ? plain(first.sub) || 'One plain supporting sentence' : plain(first.headline) || 'Your headline here';
    const shown = usable.filter((f) => (fontUI.style === 'All' || f.style === fontUI.style) && f.name.toLowerCase().includes(q));
    $('#fgrid').innerHTML = shown.map((f) => `<button class="fcard${fontUI[fontUI.part] === f.id ? ' on' : ''}" data-f="${f.id}">
      <span class="s${isText ? ' sub' : ''}" style="font-family:'lib-${fontUI.part}-${f.id}';font-weight:${isText ? 500 : f.weight}">${esc(sample)}</span>
      <small>${esc(f.name)} &middot; ${esc(f.style)}</small></button>`).join('') || '<p>No font matches.</p>';
    $$('#fgrid .fcard').forEach((b) => (b.onclick = async () => {
      fontUI[fontUI.part] = b.dataset.f;
      fontUI.title = fontUI.title || 'montserrat'; fontUI.text = fontUI.text || 'poppins';
      drawFonts(); state('saving');
      await api('/api/font', { title: fontUI.title, text: fontUI.text });
      built = ''; await load('rebuild');
    }));
  }
  $('#fontbtn').onclick = async () => {
    const r = await (await fetch('/api/fonts')).json();
    Object.assign(fontUI, { lib: r.fonts, title: r.title, text: r.text });
    if (!$('#fontfaces')) {
      const st = document.createElement('style'); st.id = 'fontfaces';
      const face = (part, f, src) => `@font-face{font-family:'lib-${part}-${f.id}';src:url('/fonts/${src}');font-weight:100 900;font-display:swap}`;
      st.textContent = r.fonts.map((f) => face('title', f, f.title) + (f.text ? face('text', f, f.text) : '')).join('');
      document.head.append(st);
    }
    drawFonts(); $('#fontbox').classList.add('on');
  };
  $('#fsystem').onclick = async () => { fontUI.title = fontUI.text = null; drawFonts(); await save({ theme: { font: null } }, 'all'); };
  $('#fclose').onclick = () => $('#fontbox').classList.remove('on');
  $('#fontbox').onpointerdown = (e) => { if (e.target.id === 'fontbox') $('#fontbox').classList.remove('on'); };
  $('#fsearch').oninput = drawFonts;
  $$('#fpart button').forEach((b) => (b.onclick = () => { fontUI.part = b.dataset.p; drawFonts(); }));
  $('#add').onclick = () => { const after = S().id; sel += 1; item = null; save({ add: { after } }, 'rebuild'); };
  const step = async (what) => { state(what); item = null; await api('/api/' + what, {}); built = ''; await load('rebuild'); };
  $('#undo').onclick = () => step('undo');
  $('#redo').onclick = () => step('redo');
  const setZoom = (z) => { zoom = clamp(z, 0.05, 1); built = ''; load('rebuild'); };
  $('#zin').onclick = () => setZoom(zoom * 1.2);
  $('#zout').onclick = () => setZoom(zoom / 1.2);
  $('#zfit').onclick = () => setZoom(fitZoom());
  $('#export').onclick = async () => {
    state('exporting'); $('#msg').textContent = 'Exporting every size. This takes a little while...';
    const r = await api('/api/export', {});
    $('#msg').textContent = (r.log || r.error || '') + (r.ok ? `\nSaved in ${r.out}` : '');
    state(r.ok ? 'exported' : 'export failed');
  };
  window.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); step(e.shiftKey ? 'redo' : 'undo'); }
    if ((e.key === 'Delete' || e.key === 'Backspace') && !typing && item && item.kind !== 'device') { e.preventDefault(); removeItem(item.kind, String(item.ref)); }
    if (e.key === 'Escape') { if ($('#gallery').classList.contains('on')) $('#gallery').classList.remove('on'); else if ($('#picker').classList.contains('on')) closePicker(); else if (item) { item = null; overlay(sel); inspector(); } }
  });
  $('#strip').addEventListener('pointerdown', (e) => { if (e.target.classList.contains('over') && item) { item = null; overlay(sel); inspector(); } });

  load('rebuild');
})();
