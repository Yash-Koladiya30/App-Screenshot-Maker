// Browser side of the renderer. Receives one resolved slide and lays it out.
// Text sits in a fixed zone and shrinks to fit, so devices land on the same
// line and at the same size on every screenshot of a set.
(() => {
  const BEZEL = { phone: 0.034, tablet: 0.032 };
  const RADIUS = { phone: 0.15, tablet: 0.06 };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const rich = (s) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>').replace(/\n/g, '<br>');
  const f1 = (n) => +n.toFixed(1);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  const loadImage = (src) => new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error('cannot load ' + src));
    i.src = src;
  });

  // height / width of the whole device for a screenshot of the given aspect
  const frameAspect = (d, imgAspect) => (d.frame === 'none' ? imgAspect : (2 * BEZEL[d.form] + (1 - 2 * BEZEL[d.form]) * imgAspect));

  function geometry(W, H, kind) {
    if (kind === 'feature') return { top: 0.13 * H, textTop: 0, cut: 0 };
    // Squat canvases (tablets, Play 9:16) get a slightly taller text zone.
    return { top: (H / W < 1.9 ? 0.285 : 0.262) * H, textTop: 0.052 * H, cut: 0.03 * W };
  }

  // Standard device width: cut just below the bottom edge, or fully shown with `fit: full`.
  function stdWidth(W, H, fa, fit) {
    const g = geometry(W, H);
    if (fit === 'full') return Math.min(0.8 * W, (H - 0.05 * H - g.top) / fa);
    return Math.max(0.5 * W, Math.min(0.8 * W, (H + g.cut - g.top) / fa));
  }

  /** Pure placement: same inputs give the same boxes, so a neighbour slide can redraw them. */
  function place(layout, W, H, devs, opt) {
    const g = geometry(W, H);
    const fa = devs.map((d) => frameAspect(d, d.aspect));
    if (!devs.length) return [];
    const w = stdWidth(W, H, fa[0], opt.fit) * (opt.deviceScale || 1);
    if (layout === 'duo' && devs.length > 1) {
      const wb = w * 0.925, dy = 0.038 * H;
      let xf, xb;
      if (opt.bleed) { xf = -0.01 * W; xb = 1.13 * W - wb; }
      else {
        const span = 0.62 * wb + w;
        if (span >= 0.98 * W) { xf = 1.015 * W - w; xb = xf - 0.62 * wb; }
        else { xb = (W - span) / 2; xf = xb + 0.62 * wb; }
      }
      return [
        { x: xf, y: g.top, w, h: w * fa[0], z: 5 },
        { x: xb, y: g.top + dy, w: wb, h: wb * fa[1], z: 4 },
      ];
    }
    if (layout === 'device-top') {
      const h = w * fa[0];
      return [{ x: (W - w) / 2, y: H - g.top - h, w, h, z: 5 }];
    }
    return [{ x: (W - w) / 2, y: g.top, w, h: w * fa[0], z: 5 }];
  }

  function deviceNode(d, box, rotate) {
    const n = el('div', `dev ${d.form} ${d.finish === 'light' ? 'light' : ''} ${d.frame === 'none' ? 'card' : ''}`);
    const w = box.w;
    Object.assign(n.style, { left: box.x + 'px', top: box.y + 'px', width: w + 'px', height: box.h + 'px', zIndex: box.z });
    n.style.setProperty('--w', w + 'px');
    n.style.setProperty('--b', (d.frame === 'none' ? 0 : BEZEL[d.form] * w) + 'px');
    n.style.setProperty('--rim', (BEZEL[d.form] * 0.3 * w) + 'px');
    n.style.setProperty('--r', (RADIUS[d.form] * (d.frame === 'none' ? 0.72 : 1) * w) + 'px');
    if (rotate) n.style.transform = `rotate(${rotate}deg)`;
    if (d.frame !== 'none' && d.form === 'phone') {
      for (const [side, top, len] of [['left', 0.22, 0.07], ['left', 0.31, 0.07], ['right', 0.27, 0.11]]) {
        const k = el('div', 'key');
        k.style[side] = -(w * 0.006) + 'px';
        k.style.top = box.h * top + 'px';
        k.style.height = w * len * 1.4 + 'px';
        n.append(k);
      }
    }
    n.append(el('div', 'body'), el('div', 'bezel'));
    const s = el('div', 'screen');
    s.append(d.img.parentNode ? d.img.cloneNode() : d.img); // one screen may appear more than once
    n.append(s);
    if (d.frame !== 'none' && d.camera === 'punch') n.append(el('div', 'punch'));
    return n;
  }

  function fitText(text, zoneH, stage) {
    let ts = 1;
    const h1 = text.querySelector('h1');
    const lines = () => Math.round(h1.getBoundingClientRect().height / parseFloat(getComputedStyle(h1).lineHeight));
    while (ts > 0.56 && (text.getBoundingClientRect().height > zoneH || lines() > 3)) {
      ts -= 0.025;
      stage.style.setProperty('--ts', ts);
    }
    return ts;
  }

  async function renderSlide(d) {
    const stage = document.getElementById('stage');
    stage.innerHTML = '';
    stage.className = `${d.kind === 'feature' ? 'feature' : ''} type-${d.type || 'bold'} style-${d.style || 'spotlight'}`;
    const { W, H } = d;
    const u = d.kind === 'feature' ? H / 64 : Math.min(W, H * 0.66) / 100;
    stage.dir = d.rtl ? 'rtl' : 'ltr';
    stage.lang = d.lang || 'en';
    const set = (k, v) => stage.style.setProperty(k, v);
    set('--W', W + 'px'); set('--H', H + 'px'); set('--u', u + 'px'); set('--ts', 1);
    set('--bg', d.tone.bg); set('--fg', d.tone.fg); set('--accent', d.tone.accent); set('--muted', d.tone.muted);
    set('--line', d.tone.line); set('--chip', d.tone.chip); set('--glow', d.tone.glow);
    set('--hw', d.font.headlineWeight); set('--font', d.font.family ? `"${d.font.family}"` : 'system-ui');

    for (const f of d.font.faces) {
      const face = new FontFace(d.font.family, `url("${f.url}")`, { weight: f.weight, style: f.style });
      document.fonts.add(await face.load());
    }
    const prep = async (list) => Promise.all(list.map(async (dv) => {
      const img = await loadImage(dv.src);
      return { ...dv, img, aspect: img.naturalHeight / img.naturalWidth };
    }));
    const devs = await prep(d.devices);
    const ghosts = d.ghost ? await prep(d.ghost.devices) : [];
    // The wall direction needs each piece's shape before it can lay the pieces out.
    if (d.wall) {
      d.wall.tiles = (await Promise.all(d.wall.tiles.map(async (t) => {
        try { const img = await loadImage(t.src); return { ...t, aspect: img.naturalHeight / img.naturalWidth }; } catch { return null; }
      }))).filter(Boolean);
    }

    if (d.kind === 'header') return renderHeader(d, stage, devs);

    let boxes;
    if (d.kind === 'feature') {
      const w = 0.205 * W;
      boxes = devs.slice(0, 2).map((dv, i) => ({
        x: (i === 0 ? 0.565 : 0.775) * W, y: (i === 0 ? 0.11 : 0.25) * H, w, h: w * frameAspect(dv, dv.aspect), z: 5 - i,
      }));
    } else {
      boxes = d.layout === 'list' ? [] : place(d.layout, W, H, devs, d);
    }

    // Hand placement from the editor: every device on the slide moves and scales together.
    if (d.device && boxes.length && d.kind !== 'feature') {
      const { x = 0, y = 0, scale = 1 } = d.device;
      boxes = boxes.map((b) => { const w = b.w * scale, h = b.h * scale; return { ...b, x: b.x - (w - b.w) / 2 + x * W, y: b.y + y * H, w, h }; });
    }

    // Light source sits behind the main device.
    const main = boxes[0];
    set('--cx', (main ? main.x + main.w / 2 : W / 2) + 'px');
    set('--cy', (main ? Math.min(H * 0.62, main.y + main.h * 0.45) : H * 0.5) + 'px');
    if (d.style && d.style !== 'spotlight') {
      const art = window.drawArt(d, { W, H, u, main });
      stage.insertAdjacentHTML('beforeend', art.back);
      if (art.grain) stage.append(el('div', 'grain'));
      if (art.front) stage.insertAdjacentHTML('beforeend', art.front.replace('class="art"', 'class="art front"'));
    } else if (d.decor === 'halo' && !d.art) stage.append(el('div', 'decor halo'));
    // Subject scene and motifs from the theme sit above the base direction's art.
    if (d.art) {
      const sc = window.drawScene(d, { W, H, u, main });
      if (sc.back) stage.insertAdjacentHTML('beforeend', sc.back);
      if (sc.front) stage.insertAdjacentHTML('beforeend', sc.front);
    }
    if ((!d.style || d.style === 'spotlight') && d.decor === 'ring') {
      const r = el('div', 'decor ring');
      for (const k of [1.08, 1.62]) { const i = el('i'); i.style.width = i.style.height = (main ? main.w : W * 0.7) * k + 'px'; r.append(i); }
      stage.append(r);
    }

    if (ghosts.length) {
      let gb = place(d.ghost.layout, W, H, ghosts, d.ghost);
      if (d.ghost.device) { const { x = 0, y = 0, scale = 1 } = d.ghost.device; gb = gb.map((b) => { const w = b.w * scale, h = b.h * scale; return { ...b, x: b.x - (w - b.w) / 2 + x * W, y: b.y + y * H, w, h }; }); }
      gb.forEach((b, i) => { if (b.x + b.w > W) stage.append(deviceNode(ghosts[i], { ...b, x: b.x - W, z: 2 })); });
    }
    boxes.forEach((b, i) => stage.append(deviceNode(devs[i], b, i === 0 ? d.rotate : 0)));

    // Corner badge: half off the canvas, in a shade of the slide's own colour, so it never fights the words.
    if (d.badge && d.kind !== 'feature') {
      const b = el('div', `badge ${d.badge.side === 'left' ? 'left' : 'right'} ${d.badge.text ? 'label' : 'disc'}`);
      b.style.setProperty('--bc', d.tone.art[1]);
      b.style.setProperty('--bi', d.tone.bg);
      b.style.setProperty('--be', d.tone.edge || d.tone.accent);
      b.innerHTML = d.badge.text ? `<span>${esc(d.badge.text)}</span>`
        : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${d.badge.icon || ''}</svg>`;
      stage.append(b);
    }

    // Text
    const text = el('div', `text ${d.align === 'center' ? 'center' : ''}`);
    if (d.lockup && (d.lockup.name || d.lockup.icon)) {
      const l = el('div', 'lockup');
      if (d.lockup.icon) { const i = await loadImage(d.lockup.icon); l.append(i); }
      if (d.lockup.name) l.append(el('span', '', esc(d.lockup.name)));
      text.append(l);
    }
    if (d.eyebrow) text.append(el('div', 'eyebrow', esc(d.eyebrow)));
    text.append(el('h1', '', rich(d.headline)));
    if (d.sub) text.append(el('p', 'sub', rich(d.sub)));
    if (d.textScale) {
      // `zoom` scales the line and its spacing together, so the block still fits itself.
      for (const [k, sel] of [['eyebrow', '.eyebrow'], ['headline', 'h1'], ['sub', 'p.sub']]) {
        const n = text.querySelector(sel);
        if (n && d.textScale[k] && d.textScale[k] !== 1) n.style.zoom = d.textScale[k];
      }
    }
    stage.append(text);
    await document.fonts.ready;

    const g = geometry(W, H, d.kind);
    const gap = 3.2 * u;
    if (d.kind === 'feature') {
      fitText(text, H * 0.8, stage);
      text.style.top = (H - text.getBoundingClientRect().height) / 2 + 'px';
    } else if (d.layout === 'device-top') {
      const top = H - g.top + gap;
      fitText(text, H - g.textTop - top, stage);
      text.style.top = top + 'px';
    } else if (d.layout === 'list') {
      // The closing slide. Its form follows the theme so the last image differs from app to app.
      const centered = d.align === 'center' || ['orbit', 'badge', 'fan'].includes(d.variant);
      if (centered) text.classList.add('center');
      const icon = (c, size) => (c.icon ? `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${c.icon}</svg>` : '');
      const items = d.chips;
      fitText(text, H * 0.26, stage);
      const th = () => text.getBoundingClientRect().height;
      const body = el('div', `closer closer-${d.variant} ${centered ? 'center' : ''}`);
      let top = null; // set when the variant places the headline itself

      if (d.variant === 'tiles') {
        body.innerHTML = items.slice(0, 8).map((c, i) => `<div class="tile ${i % 5 === 0 ? 'on' : ''}"><i>${icon(c, u * 6.4)}</i><b>${esc(c.label)}</b></div>`).join('');
      } else if (d.variant === 'checklist') {
        body.innerHTML = items.slice(0, 7).map((c) => `<div class="row"><i><svg viewBox="0 0 24 24" width="${f1(u * 4)}" height="${f1(u * 4)}" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg></i><b>${esc(c.label)}</b></div>`).join('');
      } else if (d.variant === 'orbit') {
        const n = Math.min(items.length, 8), R = W * 0.34, size = W * 0.9;
        body.style.width = body.style.height = size + 'px';
        let h = `<div class="ring" style="width:${f1(R * 2)}px;height:${f1(R * 2)}px"></div><div class="core">${d.app.icon ? `<img src="${d.app.icon}">` : ''}</div>`;
        for (let i = 0; i < n; i++) {
          const a = -Math.PI / 2 + (i / n) * Math.PI * 2, x = size / 2 + Math.cos(a) * R, y = size / 2 + Math.sin(a) * R;
          h += `<div class="sat ${i % 3 === 0 ? 'on' : ''}" style="left:${f1(x)}px;top:${f1(y)}px"><i>${icon(items[i], u * 5.4)}</i><b>${esc(items[i].label)}</b></div>`;
        }
        body.innerHTML = h;
      } else if (d.variant === 'badge') {
        body.innerHTML = `${d.app.icon ? `<img class="mark" src="${d.app.icon}">` : ''}<div class="name">${esc(d.app.name)}</div><div class="pills">${items.slice(0, 6).map((c) => `<span>${esc(c.label)}</span>`).join('')}</div>`;
      } else if (d.variant === 'fan' && devs.length >= 3) {
        // A hand of real screens, fanned like cards.
        const show = devs.slice(0, 5), n = show.length, cw = W * 0.4, mid = (n - 1) / 2;
        const order = show.map((_, i) => i).sort((a, b) => Math.abs(b - mid) - Math.abs(a - mid));
        for (const i of order) {
          const k = i - mid, dv = { ...show[i], frame: 'none' }, h = cw * dv.aspect;
          const node = deviceNode(dv, { x: W / 2 - cw / 2 + k * cw * 0.5, y: H * 0.5 + Math.abs(k) * u * 5, w: cw, h, z: 5 - Math.abs(Math.round(k)) }, k * 7);
          node.style.transformOrigin = '50% 85%';
          stage.append(node);
        }
        body.innerHTML = `<div class="pills">${items.slice(0, 5).map((c) => `<span>${esc(c.label)}</span>`).join('')}</div>`;
        top = g.textTop + u * 2;
      } else {
        body.className = `chips ${d.align === 'center' ? 'center' : ''}`;
        for (const c of items) body.append(el('span', '', esc(c.label)));
      }
      stage.append(body);
      const gapY = d.variant === 'orbit' ? 2 * u : 6.5 * u;
      const bh = body.getBoundingClientRect().height;
      // Headline and body sit together as one block, a little above the middle.
      const y = top ?? Math.max(g.textTop, (H - (th() + gapY + bh)) * 0.4);
      text.style.top = y + 'px';
      body.style.top = y + th() + gapY + 'px';
      if (d.variant === 'orbit') body.style.left = (W - W * 0.9) / 2 + 'px';
    } else {
      fitText(text, g.top - g.textTop - gap, stage);
      text.style.top = g.textTop + 'px';
    }

    // Callouts: x, w as fractions of canvas width; y as fraction of canvas height; crop as fractions of the screenshot.
    const calloutBoxes = [];
    for (const c of d.callouts) {
      const img = await loadImage(c.src);
      const [cx, cy, cw, ch] = c.crop;
      let w = c.w * W, left = c.x * W, top = c.y * H;
      if (c.auto) {
        // Zoom: the area grows out of the place it has on the device, wider than the device itself.
        const b = boxes[c.device], dv = devs[c.device];
        if (!b) continue;
        const bz = dv.frame === 'none' ? 0 : BEZEL[dv.form] * b.w, sw = b.w - 2 * bz, sh = sw * dv.aspect;
        const m = 3.2 * u, aw = cw * sw, ah = ch * sh;
        // Default size: a little past both device edges for a wide area, a clear enlargement for a small one.
        w = Math.min(W - 2 * m, c.scale ? aw * c.scale : Math.max(aw * 1.16, Math.min(b.w * 1.1, aw * 1.9)));
        const h = w * ah / aw;
        left = Math.max(m, Math.min(W - m - w, b.x + bz + (cx + cw / 2) * sw - w / 2));
        top = Math.max(m, Math.min(H - m - h, b.y + bz + (cy + ch / 2) * sh - h / 2));
      }
      const scale = w / (cw * img.naturalWidth);
      const n = el('div', c.auto ? 'callout zoom' : 'callout');
      Object.assign(n.style, {
        left: left + 'px', top: top + 'px', width: w + 'px', height: ch * img.naturalHeight * scale + 'px',
        backgroundImage: `url("${c.src}")`,
        backgroundSize: `${img.naturalWidth * scale}px ${img.naturalHeight * scale}px`,
        backgroundPosition: `${-cx * img.naturalWidth * scale}px ${-cy * img.naturalHeight * scale}px`,
      });
      if (c.rotate) n.style.transform = `rotate(${c.rotate}deg)`;
      stage.append(n);
      calloutBoxes.push({ ci: c.ci ?? null, auto: !!c.auto, x: n.offsetLeft, y: n.offsetTop, w: n.offsetWidth, h: n.offsetHeight });
    }

    // Free elements placed by hand in the editor.
    const elementBoxes = [];
    for (const e of d.elements || []) {
      const n = e.type === 'image' ? el('img', 'elt image') : el('div', 'elt text', rich(e.text));
      Object.assign(n.style, { left: e.x * W + 'px', top: e.y * H + 'px', width: e.w * W + 'px' });
      if (e.rotate) n.style.transform = `rotate(${e.rotate}deg)`;
      if (e.type === 'image') {
        n.src = e.src;
        if (e.radius) n.style.borderRadius = e.radius * u + 'px';
        if (e.shadow) n.classList.add('shadow');
      } else {
        Object.assign(n.style, { fontSize: e.size * u + 'px', fontWeight: e.weight, textAlign: e.align });
        if (e.color) n.style.color = e.color;
      }
      stage.append(n);
      if (e.type === 'image') await n.decode().catch(() => {});
      elementBoxes.push({ id: e.id, x: n.offsetLeft, y: n.offsetTop, w: n.offsetWidth, h: n.offsetHeight });
    }

    // Report what a reviewer needs to know without opening the image.
    const tr = text.getBoundingClientRect();
    return {
      // Where things ended up, in canvas pixels, so the editor can draw handles over them.
      boxes: {
        devices: boxes.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h })),
        callouts: calloutBoxes,
        elements: elementBoxes,
      },
      textScale: parseFloat(getComputedStyle(stage).getPropertyValue('--ts')),
      headlinePx: Math.round(parseFloat(getComputedStyle(text.querySelector('h1')).fontSize)),
      headlineLines: Math.round(text.querySelector('h1').getBoundingClientRect().height / parseFloat(getComputedStyle(text.querySelector('h1')).lineHeight)),
      textShare: +(tr.height * tr.width / (W * H)).toFixed(3),
      deviceWidthShare: main ? +(main.w / W).toFixed(3) : 0,
    };
  }

  // The App Store product page header. Apple gives a small central safe area: the short phrase
  // lives there and nowhere else. Everything outside is background art (real screens and the
  // theme), which each device crops differently.
  async function renderHeader(d, stage, devs) {
    const { W, H } = d, v = H / 100;
    stage.classList.add('header');
    stage.style.setProperty('--v', v + 'px');
    const safe = d.safe || { x: W * 0.3, y: H * 0.3, w: W * 0.4, h: H * 0.4 };
    const centre = d.hasCentre ? devs[0] : null, sides = d.hasCentre ? devs.slice(1) : devs;
    const below = H - (safe.y + safe.h); // room under the safe area

    // Centre device only when there is room for it to read as a phone (the 16:9 universal asset).
    let main = null;
    if (centre && below > H * 0.3) {
      const w = Math.min(safe.w * 0.78, W * 0.2);
      main = { x: W / 2 - w / 2, y: safe.y + safe.h + H * 0.035, w, h: w * frameAspect(centre, centre.aspect), z: 5 };
    }

    // Theme art. Only art that works on a wide canvas is used; pieces stay low, clear of the phrase.
    const WIDE_SCENES = ['waves', 'skyline', 'mountains', 'field', 'tiles', 'pixels', 'stars', 'clouds', 'bars', 'shelves', 'coins', 'circuit', 'bubbles', 'leaves', 'pulse', 'film'];
    const WIDE_STYLES = ['paper', 'grid', 'dots', 'rays', 'bands', 'contour', 'scatter', 'editorial'];
    const ctx = { W, H, u: v * 0.62, main };
    if (WIDE_STYLES.includes(d.style)) {
      const art = window.drawArt(d, ctx);
      stage.insertAdjacentHTML('beforeend', art.back);
      if (art.grain) stage.append(el('div', 'grain'));
    } else {
      stage.style.setProperty('--u', v * 0.75 + 'px'); stage.style.setProperty('--cx', W / 2 + 'px'); stage.style.setProperty('--cy', (safe.y + safe.h / 2) + 'px');
      stage.append(el('div', 'decor halo'));
    }
    if (d.art) {
      const art = { ...d.art, scene: WIDE_SCENES.includes(d.art.scene) ? d.art.scene : null, mode: 'scatter' };
      const sc = window.drawScene({ ...d, art, layout: 'header' }, ctx);
      if (sc.back) stage.insertAdjacentHTML('beforeend', sc.back);
    }

    // Side screens as background art: two columns each side of the safe area, staggered, no text.
    if (sides.length) {
      const gap = W * 0.012, room = safe.x - gap * 3;
      const cw = Math.min(room / 2, H * 0.3);
      const startL = safe.x - gap * 1.5 - 2 * cw - gap;
      let k = 0;
      for (const side of [0, 1]) {
        for (let c = 0; c < 2; c++) {
          const x = side === 0 ? startL + c * (cw + gap) : W - startL - (c + 1) * cw - c * gap;
          const outer = side === 0 ? c === 0 : c === 1;
          const h0 = cw * frameAspect(sides[0], sides[0].aspect);
          let y = (outer ? -0.16 : 0.1) * H + (side ? 0.05 * H : 0);
          for (let r = 0; r < 4 && y < H; r++, k++) {
            const dv = sides[k % sides.length];
            stage.append(deviceNode(dv, { x, y, w: cw, h: cw * frameAspect(dv, dv.aspect), z: 3 }));
            y += h0 + gap * 1.6;
          }
        }
      }
    }
    if (main) stage.append(deviceNode(centre, main));

    // A soft wash behind the phrase so it reads over any background.
    const wash = el('div', 'hwash');
    Object.assign(wash.style, { left: safe.x - safe.w * 0.06 + 'px', top: safe.y - safe.h * 0.22 + 'px', width: safe.w * 1.12 + 'px', height: safe.h * 1.44 + 'px' });
    stage.append(wash);

    // The phrase: inside the safe area, centred, shrunk until it fits.
    const text = el('div', 'htext center');
    let html = '';
    if (d.lockup && (d.lockup.icon || d.lockup.name)) html += `<div class="lock">${d.lockup.icon ? `<img src="${d.lockup.icon}">` : ''}<span>${esc(d.lockup.name)}</span></div>`;
    if (d.eyebrow) html += `<div class="eye">${esc(d.eyebrow)}</div>`;
    html += `<h1>${rich(d.headline)}</h1>`;
    if (d.sub) html += `<p>${rich(d.sub)}</p>`;
    text.innerHTML = html;
    Object.assign(text.style, { left: safe.x + 'px', width: safe.w + 'px' });
    stage.append(text);
    await Promise.all([...text.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
    await document.fonts.ready;
    const h1 = text.querySelector('h1');
    stage.style.setProperty('--hs', safe.h / 100 + 'px');
    let ts = 1;
    const fits = () => text.getBoundingClientRect().height <= safe.h && h1.scrollWidth <= safe.w + 1;
    while (ts > 0.34 && !fits()) { ts -= 0.02; stage.style.setProperty('--ts', ts); }
    const hgt = text.getBoundingClientRect().height;
    text.style.top = safe.y + (safe.h - hgt) / 2 + 'px';
    return { textScale: +ts.toFixed(2), headlineLines: Math.round(h1.getBoundingClientRect().height / parseFloat(getComputedStyle(h1).lineHeight)), textShare: 0, deviceWidthShare: 0, inSafeArea: fits(), headlinePx: Math.round(parseFloat(getComputedStyle(h1).fontSize)) };
  }

  window.renderSlide = renderSlide;
})();
