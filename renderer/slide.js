// Browser side of the renderer. Receives one resolved slide and lays it out.
// Text sits in a fixed zone and shrinks to fit, so devices land on the same
// line and at the same size on every screenshot of a set.
(() => {
  const BEZEL = { phone: 0.034, tablet: 0.032 };
  const RADIUS = { phone: 0.15, tablet: 0.06 };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const rich = (s) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>').replace(/\n/g, '<br>');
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
    s.append(d.img);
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

    let boxes;
    if (d.kind === 'feature') {
      const w = 0.205 * W;
      boxes = devs.slice(0, 2).map((dv, i) => ({
        x: (i === 0 ? 0.565 : 0.775) * W, y: (i === 0 ? 0.11 : 0.25) * H, w, h: w * frameAspect(dv, dv.aspect), z: 5 - i,
      }));
    } else {
      boxes = place(d.layout, W, H, devs, d);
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
      const gb = place(d.ghost.layout, W, H, ghosts, d.ghost);
      gb.forEach((b, i) => { if (b.x + b.w > W) stage.append(deviceNode(ghosts[i], { ...b, x: b.x - W, z: 2 })); });
    }
    boxes.forEach((b, i) => stage.append(deviceNode(devs[i], b, i === 0 ? d.rotate : 0)));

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
      fitText(text, H * 0.3, stage);
      text.style.top = g.textTop + 'px';
      const chips = el('div', `chips ${d.align === 'center' ? 'center' : ''}`);
      for (const c of d.chips) chips.append(el('span', '', esc(c)));
      stage.append(chips);
      // Centre the headline and pills as one block, a little above the middle.
      const th = text.getBoundingClientRect().height, block = th + 7 * u + chips.getBoundingClientRect().height;
      const y = Math.max(g.textTop, (H - block) * 0.42);
      text.style.top = y + 'px';
      chips.style.top = y + th + 7 * u + 'px';
    } else {
      fitText(text, g.top - g.textTop - gap, stage);
      text.style.top = g.textTop + 'px';
    }

    // Callouts: x, w as fractions of canvas width; y as fraction of canvas height; crop as fractions of the screenshot.
    for (const c of d.callouts) {
      const img = await loadImage(c.src);
      const [cx, cy, cw, ch] = c.crop;
      const w = c.w * W, scale = w / (cw * img.naturalWidth);
      const n = el('div', 'callout');
      Object.assign(n.style, {
        left: c.x * W + 'px', top: c.y * H + 'px', width: w + 'px', height: ch * img.naturalHeight * scale + 'px',
        backgroundImage: `url("${c.src}")`,
        backgroundSize: `${img.naturalWidth * scale}px ${img.naturalHeight * scale}px`,
        backgroundPosition: `${-cx * img.naturalWidth * scale}px ${-cy * img.naturalHeight * scale}px`,
      });
      if (c.rotate) n.style.transform = `rotate(${c.rotate}deg)`;
      stage.append(n);
    }

    // Report what a reviewer needs to know without opening the image.
    const tr = text.getBoundingClientRect();
    return {
      textScale: parseFloat(getComputedStyle(stage).getPropertyValue('--ts')),
      headlinePx: Math.round(parseFloat(getComputedStyle(text.querySelector('h1')).fontSize)),
      headlineLines: Math.round(text.querySelector('h1').getBoundingClientRect().height / parseFloat(getComputedStyle(text.querySelector('h1')).lineHeight)),
      textShare: +(tr.height * tr.width / (W * H)).toFixed(3),
      deviceWidthShare: main ? +(main.w / W).toFixed(3) : 0,
    };
  }

  window.renderSlide = renderSlide;
})();
