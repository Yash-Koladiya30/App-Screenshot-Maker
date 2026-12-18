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

  // ---------- Free elements ----------
  // The layers of a canvas slide, the set's backdrop, and extra pieces placed by hand on a fixed layout.
  // x and w are fractions of the canvas width, y and h of its height; lengths inside an element are in units.
  const f3 = (n) => +n.toFixed(3);
  const rnd = (seed) => { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  let paintId = 0;
  // A colour, or a gradient object, as a value for fill="" (the gradient goes into defs).
  function paint(p, defs) {
    if (!p) return 'none';
    if (typeof p === 'string') return esc(p);
    const id = 'ep' + (++paintId), list = p.radial || p.gradient || [];
    const stops = list.map((c, i) => `<stop offset="${f3(i / Math.max(1, list.length - 1))}" stop-color="${esc(c)}"/>`).join('');
    if (p.radial) defs.push(`<radialGradient id="${id}" cx="${p.at[0]}" cy="${p.at[1]}" r="0.75">${stops}</radialGradient>`);
    else { const a = p.angle * Math.PI / 180, sx = Math.sin(a) / 2, sy = Math.cos(a) / 2; defs.push(`<linearGradient id="${id}" x1="${f3(0.5 - sx)}" y1="${f3(0.5 + sy)}" x2="${f3(0.5 + sx)}" y2="${f3(0.5 - sy)}">${stops}</linearGradient>`); }
    return `url(#${id})`;
  }
  // A closed curve through the points (Catmull-Rom), for soft organic outlines.
  const smooth = (pts) => {
    const n = pts.length; let p = `M ${f1(pts[0][0])} ${f1(pts[0][1])}`;
    for (let i = 0; i < n; i++) {
      const a = pts[(i - 1 + n) % n], b = pts[i], c = pts[(i + 1) % n], e = pts[(i + 2) % n];
      p += ` C ${f1(b[0] + (c[0] - a[0]) / 6)} ${f1(b[1] + (c[1] - a[1]) / 6)} ${f1(c[0] - (e[0] - b[0]) / 6)} ${f1(c[1] - (e[1] - b[1]) / 6)} ${f1(c[0])} ${f1(c[1])}`;
    }
    return p + ' Z';
  };
  const blobPath = (w, h, seed) => {
    const r = rnd(seed), n = 7 + Math.floor(r() * 3), ph = r() * 6.28, pts = [];
    for (let i = 0; i < n; i++) { const a = ph + (i / n) * Math.PI * 2, k = 0.76 + r() * 0.22; pts.push([w / 2 + Math.cos(a) * k * w / 2, h / 2 + Math.sin(a) * k * h / 2]); }
    return smooth(pts);
  };
  // Height of a shape when none is given, as a share of its width.
  const SHAPE_H = { rect: 0.6, circle: 1, ring: 1, blob: 1, burst: 1, star: 1, dots: 1, stripes: 1, pill: 0.3, arc: 0.5, wave: 0.25, squiggle: 0.12, cloud: 0.55, bubble: 0.72 };
  function shapeSvg(e, w, h, u) {
    const defs = [], r = rnd(e.seed), line = ['ring', 'arc', 'squiggle'].includes(e.shape);
    const sw = (e.strokeWidth ?? (line ? 1.2 : e.stroke ? 0.5 : 0)) * u, i = sw / 2;
    const fill = paint(e.fill, defs), stroke = paint(e.stroke, defs);
    const st = `fill="${fill}" stroke="${stroke}" stroke-width="${f1(sw)}" stroke-linecap="round" stroke-linejoin="round"`;
    const poly = (pts) => `<path d="M ${pts.map((p) => `${f1(p[0])} ${f1(p[1])}`).join(' L ')} Z" ${st}/>`;
    // Shapes made of several parts are cut from one painted rectangle, so a gradient runs across the whole.
    const cut = (white) => { const id = 'em' + (++paintId); defs.push(`<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${f1(w)}" height="${f1(h)}">${white}</mask>`); return `<rect width="${f1(w)}" height="${f1(h)}" fill="${fill}" mask="url(#${id})"/>`; };
    const rx = Math.min(e.radius * u, w / 2, h / 2);
    let body = '';
    if (e.shape === 'circle' || e.shape === 'ring') body = `<ellipse cx="${f1(w / 2)}" cy="${f1(h / 2)}" rx="${f1(w / 2 - i)}" ry="${f1(h / 2 - i)}" ${st}/>`;
    else if (e.shape === 'pill') body = `<rect x="${f1(i)}" y="${f1(i)}" width="${f1(w - sw)}" height="${f1(h - sw)}" rx="${f1(Math.min(w, h) / 2)}" ${st}/>`;
    else if (e.shape === 'blob') body = `<path d="${blobPath(w, h, e.seed)}" ${st}/>`;
    else if (e.shape === 'arc') body = `<path d="M ${f1(i)} ${f1(h - i)} A ${f1(w / 2 - i)} ${f1(h - sw)} 0 0 1 ${f1(w - i)} ${f1(h - i)}" ${st}/>`;
    else if (e.shape === 'wave') {
      // A band with a rolling top edge: a hill, a sea, a ribbon. Longer bands get more crests.
      const cyc = Math.max(1, (w / h) * 0.34) * (0.8 + r() * 0.5), ph = r() * 6.28, ph2 = r() * 6.28, amp = Math.min(h * 0.4, w * 0.09), n = Math.ceil(cyc * 28);
      let p = `M 0 ${f1(h)}`;
      for (let k = 0; k <= n; k++) { const t = (k / n) * cyc * Math.PI * 2; p += ` L ${f1((k / n) * w)} ${f1(amp * (1 - (Math.sin(t + ph) + 0.32 * Math.sin(t * 2.3 + ph2)) / 1.32))}`; }
      body = `<path d="${p} L ${f1(w)} ${f1(h)} Z" ${st}/>`;
    } else if (e.shape === 'burst' || e.shape === 'star') {
      const n = e.shape === 'star' ? 5 : 12 + Math.floor(r() * 7), inner = e.shape === 'star' ? 0.46 : 0.8, pts = [];
      for (let k = 0; k < n * 2; k++) { const a = -Math.PI / 2 + (k / (n * 2)) * Math.PI * 2, q = k % 2 ? inner : 1; pts.push([w / 2 + Math.cos(a) * q * (w / 2 - i), h / 2 + Math.sin(a) * q * (h / 2 - i)]); }
      body = poly(pts);
    } else if (e.shape === 'squiggle') {
      const cyc = Math.max(2, Math.round((w / h) * 0.55)), n = cyc * 16, ph = r() < 0.5 ? 0 : Math.PI;
      let p = '';
      for (let k = 0; k <= n; k++) p += `${k ? ' L' : 'M'} ${f1(i + (k / n) * (w - sw))} ${f1(h / 2 + Math.sin((k / n) * cyc * Math.PI * 2 + ph) * (h / 2 - i))}`;
      body = `<path d="${p}" ${st}/>`;
    } else if (e.shape === 'dots' || e.shape === 'stripes') {
      // `strokeWidth` is the dot's diameter or the stripe's thickness.
      const t = (e.strokeWidth || (e.shape === 'dots' ? 0.9 : 1)) * u, id = 'et' + (++paintId), step = t * (e.shape === 'dots' ? 3.4 : 2.6);
      defs.push(e.shape === 'dots'
        ? `<pattern id="${id}" width="${f1(step)}" height="${f1(step)}" patternUnits="userSpaceOnUse"><circle cx="${f1(step / 2)}" cy="${f1(step / 2)}" r="${f1(t / 2)}" fill="#fff"/></pattern>`
        : `<pattern id="${id}" width="${f1(step)}" height="${f1(step)}" patternUnits="userSpaceOnUse" patternTransform="rotate(${35 + Math.floor(r() * 20)})"><rect width="${f1(t)}" height="${f1(step)}" fill="#fff"/></pattern>`);
      body = cut(`<rect width="${f1(w)}" height="${f1(h)}" rx="${f1(rx)}" fill="url(#${id})"/>`);
    } else if (e.shape === 'cloud') {
      body = cut(`<g fill="#fff"><rect x="0" y="${f1(h * 0.52)}" width="${f1(w)}" height="${f1(h * 0.48)}" rx="${f1(h * 0.24)}"/><ellipse cx="${f1(w * 0.27)}" cy="${f1(h * 0.56)}" rx="${f1(w * 0.19)}" ry="${f1(h * 0.3)}"/><ellipse cx="${f1(w * 0.52)}" cy="${f1(h * 0.4)}" rx="${f1(w * 0.23)}" ry="${f1(h * 0.4)}"/><ellipse cx="${f1(w * 0.77)}" cy="${f1(h * 0.6)}" rx="${f1(w * 0.17)}" ry="${f1(h * 0.27)}"/></g>`);
    } else if (e.shape === 'bubble') {
      const bh = h * 0.8, br = Math.min(e.radius ? e.radius * u : bh * 0.3, w / 2, bh / 2);
      body = cut(`<g fill="#fff"><rect width="${f1(w)}" height="${f1(bh)}" rx="${f1(br)}"/><path d="M ${f1(w * 0.14)} ${f1(bh - 1)} L ${f1(w * 0.12)} ${f1(h)} L ${f1(w * 0.34)} ${f1(bh - 1)} Z"/></g>`);
    } else body = `<rect x="${f1(i)}" y="${f1(i)}" width="${f1(w - sw)}" height="${f1(h - sw)}" rx="${f1(rx)}" ${st}/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${f1(w)}" height="${f1(h)}" viewBox="0 0 ${f1(w)} ${f1(h)}"><defs>${defs.join('')}</defs>${body}</svg>`;
  }

  /** Draws the elements in order (later ones on top) and reports where each ended up. */
  async function drawElements(list, stage, d, u) {
    const { W, H } = d, out = [];
    const origin = stage.getBoundingClientRect();
    for (const e of list || []) {
      try {
        const w = e.w * W, more = {};
        let h = e.h != null ? e.h * H : null, n;
        if (e.type === 'text') {
          n = el('div', 'elt text' + (e.role ? ' role-' + e.role : ''), rich(e.text));
          Object.assign(n.style, { fontSize: f1(e.size * u) + 'px', fontWeight: e.weight, textAlign: e.align, lineHeight: e.lineHeight, letterSpacing: e.tracking + 'em' });
          if (e.color) n.style.color = e.color;
          if (e.case === 'upper') n.style.textTransform = 'uppercase';
          if (e.font) n.style.fontFamily = `"${e.font}", ${getComputedStyle(stage).fontFamily}`;
          // The outline is drawn behind the letters, so half of it shows: `width` is the part you see.
          if (e.stroke) { n.style.webkitTextStroke = `${f1(e.stroke.width * 2 * u)}px ${e.stroke.color}`; n.style.paintOrder = 'stroke fill'; }
          h = null;
        } else if (e.type === 'image') {
          const im = await loadImage(e.src);
          n = el('div', 'elt image');
          if (h == null && e.mask) h = e.mask === 'circle' ? w : w * im.naturalHeight / im.naturalWidth;
          if (h != null) Object.assign(im.style, { height: '100%', objectFit: e.fit });
          if (e.mask === 'circle') n.style.borderRadius = '50%';
          else if (e.mask === 'blob') im.style.clipPath = `path("${blobPath(w, h, e.seed)}")`;
          else if (e.radius) n.style.borderRadius = e.radius * u + 'px';
          if (e.flip) im.style.transform = e.flip === 'v' ? 'scaleY(-1)' : 'scaleX(-1)';
          n.append(im);
        } else if (e.type === 'device') {
          const img = await loadImage(e.src), dv = { ...e.dev, img, aspect: img.naturalHeight / img.naturalWidth };
          h = w * frameAspect(dv, dv.aspect);
          n = deviceNode(dv, { x: 0, y: 0, w, h, z: '' });
          n.classList.add('elt');
          if (e.shadow) n.classList.add('flat'); // the element's own shadow replaces the body's
          const bz = dv.frame === 'none' ? 0 : BEZEL[dv.form] * w;
          more.screen = { x: e.x * W + bz, y: e.y * H + bz, w: w - 2 * bz, h: h - 2 * bz };
        } else if (e.type === 'shot') {
          const img = await loadImage(e.src), [cx, cy, cw, ch] = e.crop;
          const iw = w / cw, ih = iw * img.naturalHeight / img.naturalWidth;
          h = ch * ih;
          n = el('div', 'elt shot');
          n.style.borderRadius = e.radius * u + 'px';
          Object.assign(img.style, { width: f1(iw) + 'px', height: f1(ih) + 'px', left: f1(-cx * iw) + 'px', top: f1(-cy * ih) + 'px' });
          n.append(img);
          if (e.border) { const b = el('i'); b.style.boxShadow = `inset 0 0 0 ${f1(e.border.width * u)}px ${e.border.color}`; n.append(b); }
          more.screen = { x: e.x * W, y: e.y * H, w, h };
          more.enlarged = +(iw / img.naturalWidth).toFixed(2); // above 1 the capture is stretched past its own pixels
        } else if (e.type === 'shape') {
          if (h == null) h = w * SHAPE_H[e.shape];
          n = el('div', 'elt shape', shapeSvg(e, w, h, u));
        } else if (e.type === 'svg') {
          const vb = e.viewBox;
          if (h == null) h = w * vb[3] / vb[2];
          n = el('div', 'elt svg', `<svg xmlns="http://www.w3.org/2000/svg" width="${f1(w)}" height="${f1(h)}" viewBox="${vb.join(' ')}"${e.h != null ? ' preserveAspectRatio="none"' : ''} fill="currentColor"${e.stroke ? ` stroke="${esc(e.stroke)}"` : ''}>${e.markup}</svg>`);
          if (e.fill) n.style.color = e.fill;
        } else if (e.type === 'icon') {
          h = w;
          n = el('div', 'elt icon', `<svg xmlns="http://www.w3.org/2000/svg" width="${f1(w)}" height="${f1(w)}" viewBox="0 0 24 24" fill="${e.fill ? esc(e.fill) : 'none'}" stroke="${e.stroke ? esc(e.stroke) : 'none'}" stroke-width="${e.strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${e.icon}</svg>`);
        } else continue;
        Object.assign(n.style, { left: f1(e.x * W) + 'px', top: f1(e.y * H) + 'px', width: f1(w) + 'px', zIndex: '' });
        if (h != null) n.style.height = f1(h) + 'px';
        stage.append(n);
        if (e.type === 'text') {
          // Shrink until no word is wider than the box and the lines fit; breaking inside a word is the last resort.
          let k = 1;
          n.style.overflowWrap = 'normal';
          const px = () => parseFloat(n.style.fontSize), lines = () => Math.max(1, Math.round(n.offsetHeight / (px() * e.lineHeight)));
          const over = () => n.scrollWidth > n.clientWidth + 1 || (e.maxLines && lines() > e.maxLines);
          while (k > 0.5 && over()) { k -= 0.025; n.style.fontSize = f1(e.size * u * k) + 'px'; }
          if (n.scrollWidth > n.clientWidth + 1) n.style.overflowWrap = '';
          Object.assign(more, { role: e.role, shrink: +k.toFixed(3), lines: lines(), maxLines: e.maxLines || null, px: px() });
        }
        const tf = [];
        if (e.tilt) tf.push(`perspective(${f1(e.perspective * W / 1290)}px) rotateX(${e.tilt.x}deg) rotateY(${e.tilt.y}deg)`);
        if (e.rotate) tf.push(`rotate(${e.rotate}deg)`);
        n.style.transform = tf.join(' ');
        if (e.opacity < 1) n.style.opacity = e.opacity;
        if (e.blend) n.style.mixBlendMode = e.blend;
        const fx = e.blur ? [`blur(${f1(e.blur * u)}px)`] : [];
        if (e.shadow === 'legacy') n.classList.add('shadow');
        else if (e.shadow && e.shadow.length) {
          const sh = e.shadow.map((s) => `${f1(s.x * u)}px ${f1(s.y * u)}px ${f1(s.blur * u)}px ${s.color}`);
          if (e.type === 'text') n.style.textShadow = sh.join(', '); else fx.push(...sh.map((s) => `drop-shadow(${s})`));
        }
        if (fx.length) n.style.filter = fx.join(' ');
        if (e.type === 'text') { const rg = document.createRange(); rg.selectNodeContents(n); const t = rg.getBoundingClientRect(); more.ink = { x: t.left - origin.left, y: t.top - origin.top, w: t.width, h: t.height }; }
        out.push({ id: e.id, type: e.type, x: n.offsetLeft, y: n.offsetTop, w: n.offsetWidth, h: n.offsetHeight, ...more });
      } catch (err) {
        out.push({ id: e.id, type: e.type, failed: String(err.message || err), x: e.x * W, y: e.y * H, w: e.w * W, h: 0 });
      }
    }
    return out;
  }
  // What a reviewer needs to know about the free elements without opening the image.
  function elementNotes(els, W, H) {
    const texts = els.filter((t) => t.type === 'text' && !t.failed), real = els.filter((r) => r.screen);
    const overlaps = [];
    for (const t of texts) for (const r of real) {
      const a = t.ink, b = r.screen;
      const ix = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), iy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (ix > 0 && iy > 0 && a.w * a.h > 0 && (ix * iy) / (a.w * a.h) > 0.08) overlaps.push({ text: t.id, on: r.id, share: +((ix * iy) / (a.w * a.h)).toFixed(2) });
    }
    // Two blocks of words on top of each other: usually a squat canvas squeezing a stack made for a tall one.
    const collide = [];
    for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i].ink, b = texts[j].ink, small = Math.min(a.w * a.h, b.w * b.h);
      const ix = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), iy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (ix > 0 && iy > 0 && small > 0 && (ix * iy) / small > 0.1) collide.push([texts[i].id, texts[j].id]);
    }
    return {
      texts: texts.map((t) => ({ id: t.id, role: t.role || null, shrink: t.shrink, lines: t.lines, maxLines: t.maxLines })),
      overlaps, collide,
      enlarged: els.filter((r) => r.enlarged > 1.15).map((r) => ({ id: r.id, by: r.enlarged })),
      failed: els.filter((r) => r.failed).map((r) => ({ id: r.id, why: r.failed })),
    };
  }
  const elementBox = (b) => ({ id: b.id, type: b.type, x: b.x, y: b.y, w: b.w, h: b.h });

  // layout "canvas": nothing is placed for the designer. Ground, backdrop, then the elements back to front.
  async function renderCanvas(d, stage, u) {
    const { W, H } = d;
    stage.classList.add('canvas');
    await document.fonts.ready;
    await drawElements(d.backdrop, stage, d, u);
    const els = await drawElements(d.elements, stage, d, u);
    const texts = els.filter((t) => t.type === 'text' && !t.failed), real = els.filter((r) => r.screen);
    const head = texts.find((t) => t.role === 'headline');
    const devs = real.filter((r) => r.type === 'device');
    // The main device: the widest one (or the widest shot when the slide has no device).
    const main = (devs.length ? devs : real).reduce((a, b) => (!a || b.w > a.w ? b : a), null);
    return {
      boxes: { devices: [], callouts: [], elements: els.map(elementBox) },
      textScale: head ? head.shrink : 1,
      headlinePx: head ? Math.round(head.px) : 0,
      headlineLines: head ? head.lines : 0,
      textShare: +(texts.reduce((a, t) => a + t.ink.w * t.ink.h, 0) / (W * H)).toFixed(3),
      deviceWidthShare: main ? +(main.w / W).toFixed(3) : 0,
      main: main ? { x: f3(main.x / W), y: f3(main.y / H), w: f3(main.w / W) } : null,
      canvas: { hasHeadline: !!head, realWidth: +(real.reduce((a, r) => Math.max(a, r.screen.w), 0) / W).toFixed(3) },
      notes: elementNotes(els, W, H),
    };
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
    // Display faces asked for by single text elements.
    for (const f of d.fonts || []) document.fonts.add(await new FontFace(f.family, `url("${f.url}")`, { weight: f.weight }).load());
    // Colour tokens, for author markup inside `svg` elements: var(--c-brand), var(--c-<palette name>).
    for (const k of [...stage.style]) if (k.startsWith('--c-')) stage.style.removeProperty(k);
    for (const [k, v] of Object.entries(d.colors || {})) set('--c-' + k, v);
    // The slide's own ground, over the tone colour.
    if (d.bg) {
      const g = el('div', 'ground');
      if (d.bg.css) g.style.background = d.bg.css;
      if (d.bg.image) { g.style.backgroundImage = `url("${d.bg.image}")`; if (d.bg.dim) g.append(Object.assign(el('i'), { style: `background:rgba(0,0,0,${d.bg.dim})` })); }
      stage.append(g);
    }
    if (d.layout === 'canvas' && d.kind === 'shot') return renderCanvas(d, stage, u);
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

    if (d.kind === 'header') return d.scene?.design === 'panel' ? renderHeaderPanel(d, stage, devs) : d.scene && d.scene.design !== 'columns' ? renderHeaderScene(d, stage, devs) : renderHeader(d, stage, devs);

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

    // Icon chip: a round mark on the panel's edge beside the device. It sits in the margin, so it never covers
    // the screen; if the margin is too narrow it may lap over the device's bezel only.
    if (d.chip && main && d.kind !== 'feature') {
      const size = u * 10.4, right = d.chip.side === 'right';
      const room = right ? W - (main.x + main.w) : main.x;
      let cx = right ? main.x + main.w + room / 2 : room / 2;
      cx = right ? Math.min(cx, W - u * 1.2 - size / 2) : Math.max(cx, u * 1.2 + size / 2);
      const c = el('div', 'chipmark');
      Object.assign(c.style, { left: cx - size / 2 + 'px', top: main.y + main.h * 0.2 + 'px', width: size + 'px', height: size + 'px' });
      c.style.setProperty('--ci', d.tones?.dark?.bg || '#171924');
      c.style.setProperty('--ca', d.tones?.brand?.bg || d.tone.accent);
      c.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${d.chip.icon}</svg>`;
      stage.append(c);
    }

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
    if (d.eyebrow) text.append(el('div', 'eyebrow' + (d.eyebrowStyle === 'pill' ? ' pill' + (d.tone.isDark ? ' on-dark' : '') : ''), esc(d.eyebrow)));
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

    // Free elements placed by hand in the editor, on top of the layout.
    const els = await drawElements(d.elements, stage, d, u);
    const elementBoxes = els.map(elementBox);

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
      main: main && d.kind !== 'feature' ? { x: f3(main.x / W), y: f3(main.y / H), w: f3(main.w / W) } : null,
      notes: els.length ? elementNotes(els, W, H) : null,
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


  // ---------- The designed header ("scene", the default) ----------
  // Apple shows only the central safe area for sure; everything outside it is cropped differently per
  // device. So the phrase lives in the safe area and the sides carry a composed scene: a real screen in a
  // tilted phone, an optional person cut-out, small text-free pieces of the app's interface, and a strip
  // under the phrase. Rules enforced here, so no config can break them:
  //   - no text outside the safe area (pieces are drawn shapes and icons only);
  //   - no piece over the phrase and no piece off the canvas (they are moved, and the move is reported);
  //   - the accent box never covers the line above it, whatever the script;
  //   - right-to-left languages read right to left.
  // The phrase in the safe area, sized to fit, then every piece kept off it and on the canvas.
  // Shared by the scene and panel headers so both obey the same rules.
  async function placePhrase(d, stage, safe, sc, U) {
    const { W, H } = d, P = (v) => v + 'px';
    const text = el('div', 'hs-text ' + (sc.accent === 'color' ? 'color' : 'box'));
    let html = '';
    if (d.eyebrow) html += `<div class="eye">${esc(d.eyebrow)}</div>`;
    html += `<h1>${esc(d.headline).replace(/\*([^*]+)\*/g, '<em>$1</em>').replace(/\n/g, '<br>')}</h1>`;
    if (d.sub) html += `<p>${esc(d.sub)}</p>`;
    text.innerHTML = html;
    Object.assign(text.style, { left: P(safe.x), top: P(safe.y), width: P(safe.w), height: P(safe.h) });
    stage.append(text);
    await document.fonts.ready;
    await Promise.all([...stage.querySelectorAll('img')].map((i) => (i.complete ? null : i.decode().catch(() => {}))));
    const h1 = text.querySelector('h1'), sub = text.querySelector('p'), eye = text.querySelector('.eye');
    let fs = safe.h * 0.4;
    const fits = () => {
      h1.style.fontSize = P(fs);
      if (sub) sub.style.fontSize = P(Math.max(fs * 0.3, safe.h * 0.07));
      if (eye) eye.style.fontSize = P(Math.max(fs * 0.22, safe.h * 0.05));
      const used = [h1, sub, eye].filter(Boolean).reduce((a, n) => a + n.getBoundingClientRect().height + parseFloat(getComputedStyle(n).marginTop), 0);
      return h1.scrollWidth <= safe.w * 0.96 && used <= safe.h * 0.94;
    };
    while (fs > 20 && !fits()) fs -= 2;

    // ---- guard: pieces stay on the canvas and off the phrase ----
    const tr = (() => { const r = [h1, sub, eye].filter(Boolean).map((n) => n.getBoundingClientRect()); return { l: Math.min(...r.map((x) => x.left)) - U, r: Math.max(...r.map((x) => x.right)) + U, t: Math.min(...r.map((x) => x.top)) - U, b: Math.max(...r.map((x) => x.bottom)) + U }; })();
    let moved = 0;
    for (const n of stage.querySelectorAll('.hs-piece:not(.social), .hs-logo, .hp-chip')) {
      const r = n.getBoundingClientRect();
      let dx = 0, dy = 0;
      if (r.left < tr.r && r.right > tr.l && r.top < tr.b && r.bottom > tr.t) dx = (r.left + r.right) / 2 < W / 2 ? tr.l - r.right : tr.r - r.left;
      const nl = r.left + dx, nr = r.right + dx;
      if (nl < U * 0.6) dx += U * 0.6 - nl; else if (nr > W - U * 0.6) dx -= nr - (W - U * 0.6);
      if (r.top < U * 0.6) dy = U * 0.6 - r.top; else if (r.bottom > H - U * 0.6) dy = H - U * 0.6 - r.bottom;
      if (dx || dy) { moved++; n.style.left = P(parseFloat(n.style.left || 0) + dx); n.style.top = P(parseFloat(n.style.top || 0) + dy); }
    }
    return { fs, h1, moved, fits };
  }

  // ---------- The panel header ("panel") ----------
  // The header form of the `panel` direction: a flat brand panel low across the image with a faint texture,
  // a big upright phone on each side showing a real screen, a round icon chip by each phone, and one card
  // that lifts a real piece of a screen. The phrase stays in the safe area under the same guards as the scene.
  async function renderHeaderPanel(d, stage, devs) {
    const { W, H } = d, sc = d.scene;
    stage.classList.add('header', 'hp');
    const safe = d.safe || { x: W * 0.3, y: H * 0.3, w: W * 0.4, h: H * 0.4 };
    const brand = d.tones.brand.bg, ink = d.tones.dark.bg;
    stage.style.setProperty('--brand', brand); stage.style.setProperty('--ink', ink);
    const U = Math.min(W, H * 2.33) / 100, P = (v) => v + 'px';
    const side = safe.x, tall = H / W > 0.6;
    const f1 = (n) => +n.toFixed(1);

    // the panel, with a contour hill (or grid / dots) inside, the same as the slides
    const py = tall ? safe.y + safe.h * 0.7 : H * 0.44, px = U * 2.2, pw = W - px * 2, ph = H - py + U * 6, rx = U * 4.2;
    let tex = '';
    const line = '#FFFFFF', lop = 0.22;
    if (sc.texture === 'grid') {
      const st = U * 3.4;
      tex = `<defs><pattern id="hpg" width="${f1(st)}" height="${f1(st)}" patternUnits="userSpaceOnUse"><path d="M ${f1(st)} 0 H 0 V ${f1(st)}" fill="none" stroke="${line}" stroke-opacity="${lop}" stroke-width="${f1(U * 0.12)}"/></pattern></defs><rect x="${f1(px)}" y="${f1(py)}" width="${f1(pw)}" height="${f1(ph)}" fill="url(#hpg)"/>`;
    } else if (sc.texture === 'dots') {
      const st = U * 2;
      tex = `<defs><pattern id="hpd" width="${f1(st)}" height="${f1(st)}" patternUnits="userSpaceOnUse"><circle cx="${f1(st / 2)}" cy="${f1(st / 2)}" r="${f1(U * 0.24)}" fill="${line}" fill-opacity="${lop + 0.06}"/></pattern></defs><rect x="${f1(px)}" y="${f1(py)}" width="${f1(pw)}" height="${f1(ph)}" fill="url(#hpd)"/>`;
    } else if (sc.texture !== 'none') {
      for (const [ox, oy] of [[px + pw * 0.16, py + ph * 0.45], [px + pw * 0.84, py + ph * 0.3]]) {
        for (let k = 1; k <= 14; k++) {
          const R = k * H * 0.06;
          let path = '';
          for (let i = 0; i <= 90; i++) { const t = (i / 90) * Math.PI * 2, rad = R * (1 + 0.07 * Math.sin(3 * t + k * 0.7) + 0.04 * Math.sin(5 * t - k)); path += `${i ? 'L' : 'M'} ${f1(ox + Math.cos(t) * rad * 1.2)} ${f1(oy + Math.sin(t) * rad)} `; }
          tex += `<path d="${path}Z" fill="none" stroke="${line}" stroke-opacity="${lop}" stroke-width="${f1(U * (k % 5 === 0 ? 0.2 : 0.12))}"/>`;
        }
      }
    }
    stage.insertAdjacentHTML('beforeend', `<svg class="hp-panel" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs><clipPath id="hpc"><rect x="${f1(px)}" y="${f1(py)}" width="${f1(pw)}" height="${f1(ph)}" rx="${f1(rx)}"/></clipPath></defs><rect x="${f1(px)}" y="${f1(py)}" width="${f1(pw)}" height="${f1(ph)}" rx="${f1(rx)}" fill="${brand}"/><g clip-path="url(#hpc)">${tex}</g></svg>`);

    // the phones: big and upright, one each side, centred in the space beside the safe area
    const shown = devs.length ? devs : [];
    const boxes = [];
    for (const [k, right] of [[0, false], [1, true]]) {
      const dv = shown[k] || shown[0];
      if (!dv) continue;
      const asp = frameAspect(dv, dv.aspect);
      let h = tall ? H * 0.68 : H * 0.84, w = h / asp;
      const maxW = side * (tall ? 0.8 : 0.6);
      if (w > maxW) { w = maxW; h = w * asp; }
      const cx = right ? W - side * 0.5 : side * 0.5;
      // tall images (universal, search): the phones stand low, rooted in the panel; wide header: near the top
      const y = tall ? Math.max(H * 0.06, H * 0.93 - h) : H * 0.09;
      boxes.push({ x: cx - w / 2, y, w, h, right });
      stage.append(deviceNode(dv, { x: cx - w / 2, y, w, h, z: 6 }, 0));
    }

    // a round icon chip by each phone, on its outer side
    (sc.chips || []).forEach((icon, i) => {
      const b = boxes[i]; if (!icon || !b) return;
      const size = Math.min(U * 7, b.w * 0.34);
      let x = b.right ? b.x + b.w + size * 0.25 : b.x - size * 1.25;
      x = Math.max(U * 0.9, Math.min(W - U * 0.9 - size, x));
      const c = el('div', 'chipmark hp-chip');
      Object.assign(c.style, { left: P(x), top: P(b.y + b.h * 0.22), width: P(size), height: P(size) });
      c.style.setProperty('--ci', ink); c.style.setProperty('--ca', brand);
      c.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${icon}</svg>`;
      stage.append(c);
    });

    // one card lifting a real piece of a screen, over the left phone's lower half, clear of the phrase
    if (sc.card && boxes[0]) {
      const img = await loadImage(sc.card.src);
      const [cx0, cy0, cw0, ch0] = sc.card.crop;
      const b = boxes[0];
      let cw = Math.min(b.w * 1.18, safe.x - U * 1.5 - (b.x + b.w * 0.18));
      const chh = cw * (ch0 * img.naturalHeight) / (cw0 * img.naturalWidth);
      const bw = cw / cw0, bh = bw * img.naturalHeight / img.naturalWidth;
      const card = el('div', 'hp-card');
      Object.assign(card.style, { left: P(b.x + b.w * 0.18), top: P(Math.min(b.y + b.h * 0.58, H - chh - U * 2)), padding: P(U * 0.5), borderRadius: P(U * 1.4) });
      const crop = el('div', 'hp-crop');
      Object.assign(crop.style, { width: P(cw), height: P(chh), borderRadius: P(U * 1), backgroundImage: `url("${sc.card.src}")`, backgroundSize: `${P(bw)} ${P(bh)}`, backgroundPosition: `${P(-cx0 * bw)} ${P(-cy0 * bh)}` });
      card.append(crop); stage.append(card);
    }

    const { fs, h1, moved, fits } = await placePhrase(d, stage, safe, sc, U);
    return { textScale: +(fs / (safe.h * 0.4)).toFixed(2), headlineLines: Math.round(h1.getBoundingClientRect().height / parseFloat(getComputedStyle(h1).lineHeight)), textShare: 0, deviceWidthShare: 0, inSafeArea: fits(), headlinePx: Math.round(fs), moved, plain: false };
  }

  const SCENE_PIECES = ['voice', 'palette', 'align', 'progress', 'social', 'reactions'];
  async function renderHeaderScene(d, stage, devs) {
    const { W, H } = d, sc = d.scene;
    stage.classList.add('header', 'hs');
    const safe = d.safe || { x: W * 0.3, y: H * 0.3, w: W * 0.4, h: H * 0.4 };
    const brand = d.tones.brand.bg, ink = d.tones.dark.bg;
    stage.style.setProperty('--brand', brand); stage.style.setProperty('--ink', ink);
    const U = Math.min(W, H * 2.33) / 100;
    const side = safe.x, tall = H / W > 0.6, below = H - (safe.y + safe.h);
    const add = (cls, style, html) => { const n = el('div', cls, html); Object.assign(n.style, style); stage.append(n); return n; };
    const P = (v) => v + 'px';

    // background: soft brand glow at both sides, rings, a dot grid that fades out behind the phrase
    add('hs-dots', { backgroundSize: `${P(U * 1.15)} ${P(U * 1.15)}` });
    for (const x of [side * 0.5, W - side * 0.5]) {
      add('hs-glow', { left: P(x - H * 0.5), top: P(H * 0.1), width: P(H), height: P(H) });
      for (const r of [H * 0.52, H * 0.68]) add('hs-ring', { left: P(x - r), top: P(H * 0.55 - r), width: P(r * 2), height: P(r * 2), borderWidth: P(U * 0.09) });
    }

    const centre = d.hasCentre ? devs[0] : null, sides = d.hasCentre ? devs.slice(1) : devs;
    const pick = (i) => sides[i % Math.max(1, sides.length)] || centre;
    const imgs = await Promise.all((sc.people || []).map((p) => (p ? loadImage(p.src).then((img) => ({ ...p, img })).catch(() => null) : null)));

    // ---- strip under the phrase: a video timeline, or a row of the app's own screens ----
    if (sc.strip !== 'none' && below > H * 0.12) {
      const x0 = tall ? W * 0.04 : side * 0.78, w = W - 2 * x0;
      const y0 = safe.y + safe.h + below * (tall ? 0.2 : 0.16), h = H - below * (tall ? 0.1 : 0.12) - y0;
      const tl = add('hs-track', { left: P(x0), top: P(y0), width: P(w), height: P(h), borderRadius: P(h * 0.12) });
      const pad = h * 0.1;
      const frameSrcs = (sc.frames && sc.frames.length ? sc.frames : [centre, ...sides].filter(Boolean).map((dv) => dv.src));
      if (sc.strip === 'timeline') {
        const rowH = (h - pad * 4) / 3, widths = [1.4, 2.2, 1, 1.8, 2.6, 1.2, 2, 1.6, 2.4, 1.1, 1.9, 2.3, 1.3, 2.1, 1.7];
        for (let x = pad, i = 0; x < w - pad; i++) {
          const bw = Math.min(widths[i % widths.length] * rowH * 1.2, w - pad - x), on = i % 5 === 2;
          const b = el('div', 'hs-word' + (on ? ' on' : ''));
          Object.assign(b.style, { left: P(x), top: P(pad), width: P(bw), height: P(rowH), borderRadius: P(rowH * 0.22) });
          b.append(Object.assign(el('i'), { style: `margin:${P(rowH * 0.36)} ${P(rowH * 0.25)};height:${P(rowH * 0.28)}` }));
          tl.append(b); x += bw + rowH * 0.18;
        }
        for (let x = pad, i = 0; x < w - pad; i++) {
          const bw = Math.min(rowH * 1.6, w - pad - x), f = el('img', 'hs-frame');
          f.src = frameSrcs[i % frameSrcs.length];
          Object.assign(f.style, { left: P(x), top: P(pad * 2 + rowH), width: P(bw), height: P(rowH), borderRadius: P(rowH * 0.12) });
          tl.append(f); x += bw + rowH * 0.06;
        }
        const wav = el('div', 'hs-wave'), n = Math.floor((w - pad * 2) / (rowH * 0.16));
        Object.assign(wav.style, { left: P(pad), top: P(pad * 3 + rowH * 2), width: P(w - pad * 2), height: P(rowH) });
        for (let k = 0; k < n; k++) { const v = 0.25 + 0.75 * Math.abs(Math.sin(k * 0.37) * Math.cos(k * 0.11 + 1) + 0.25 * Math.sin(k * 1.7)); const b = el('i'); b.style.cssText = `width:${P(rowH * 0.08)};height:${Math.min(v, 1) * 100}%`; wav.append(b); }
        tl.append(wav);
        const ph = el('div', 'hs-playhead'); Object.assign(ph.style, { left: P(w * 0.58), width: P(rowH * 0.07) }); tl.append(ph);
      } else {
        const ch = h - pad * 2, cw = ch * 0.62;
        for (let x = pad, i = 0; x < w - pad; i++) {
          const bw = Math.min(cw, w - pad - x), f = el('img', 'hs-frame shot');
          f.src = frameSrcs[i % frameSrcs.length];
          Object.assign(f.style, { left: P(x), top: P(pad), width: P(bw), height: P(ch), borderRadius: P(cw * 0.08) });
          tl.append(f); x += bw + pad * 0.6;
        }
      }
    }

    // ---- pieces: drawn interface bits, never text ----
    const piece = (cls, x, y, w, h, html, extra = {}) => add('hs-piece ' + cls, { left: P(x), top: P(y), width: P(w), height: P(h), borderRadius: P(h / 2), fontSize: P(h * 4), ...extra }, html);
    const MIC = '<svg viewBox="0 0 24 24" fill="#fff"><rect x="8" y="2" width="8" height="13" rx="4"/><path d="M5 11a7 7 0 0 0 14 0h-2a5 5 0 0 1-10 0z"/><rect x="11" y="18" width="2" height="4"/></svg>';
    const LIB = {
      voice: (x, y, s) => { const w = s, h = w * 0.26; return piece('voice', x, y, w, h, `<b style="width:${P(h * .7)};height:${P(h * .7)};margin-left:${P(h * .15)}">${MIC}</b><span style="gap:${P(h * .06)};height:${P(h * .56)};margin-left:${P(h * .18)}">${[.35, .6, .9, .55, 1, .7, .4, .8, .5, .95, .6, .3, .7, .45, .8, .5].map((v, i) => `<i style="width:${P(h * .065)};height:${v * 100}%" class="${i < 10 ? 'on' : ''}"></i>`).join('')}</span>`); },
      palette: (x, y, s) => { const w = s, h = w * 0.2; return piece('palette', x, y, w, h, [ink, '#FFFFFF', '#F2C94C', brand, '#2F80ED', '#EB5757'].map((c, i) => `<i style="width:${P(h * .5)};height:${P(h * .5)};background:${c};${i === 3 ? `outline:${P(h * .06)} solid ${brand};outline-offset:${P(h * .05)}` : ''}"></i>`).join('')); },
      align: (x, y, s) => { const w = s * 0.85, h = w * 0.34; return piece('align', x, y, w, h, [0, 1, 2].map((k) => `<b class="${k === 2 ? 'on' : ''}" style="width:${P(h * .62)};height:${P(h * .62)};border-radius:${P(h * .16)};justify-content:${['flex-start', 'center', 'flex-end'][k]};padding:${P(h * .1)};gap:${P(h * .05)}"><i style="height:${P(h * .06)}"></i><i style="height:${P(h * .06)};width:70%"></i></b>`).join(''), { borderRadius: P(h * 0.3) }); },
      progress: (x, y, s) => { const w = s, h = w * 0.13; return piece('progress', x, y, w, h, `<b style="width:${P(h * .62)};height:${P(h * .62)};margin:0 ${P(h * .25)}"><svg viewBox="0 0 10 10" width="${P(h * .3)}"><path d="M2 1 L9 5 L2 9 Z" fill="#fff"/></svg></b><span style="height:${P(h * .14)};margin-right:${P(h * .35)}"><i style="width:45%"></i><u style="left:45%;width:${P(h * .42)};height:${P(h * .42)};margin:-${P(h * .21)}"></u></span>`); },
      reactions: (x, y, s) => { const B = s * 0.22, n = add('hs-piece reactions', { left: P(x), top: P(y), width: P(B), height: P(B * 3.5) });
        n.innerHTML = [['#F0506E', '<path d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.6 3.4 5 7 5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.6 0 5.8 3.6 4.5 6.8C19.5 16.4 12 21 12 21z" fill="#fff"/>'], ['#FFFFFF', `<path d="M4 4h16v12H9l-5 4z" fill="${ink}"/>`], [ink, '<path d="M13 5l8 7-8 7v-4c-5 0-8 1.5-10 5 1-5 4-9 10-10z" fill="#fff"/>']]
          .map(([bg, p], i) => `<b style="top:${P(i * B * 1.25)};width:${P(B)};height:${P(B)};background:${bg}"><svg viewBox="0 0 24 24" width="${P(B * .5)}">${p}</svg></b>`).join(''); return n; },
      social: (x, y, s, r) => { const n = el('div', 'hs-piece social'); const L = (d.scene.logos || {});
        const spots = [['instagram', 0.05, 0.05, 1.1], ['tiktok', -0.62, 0.3, 1], ['snapchat', -0.9, 0.85, 0.9]];
        let html = ''; for (const [k, dx, dy, f] of spots) if (L[k]) html += logoSvg(k, L[k], x + dx * s * (r ? -1 : 1), y + dy * s, s * 0.2 * f);
        n.innerHTML = html; stage.append(n); return n; },
    };
    function logoSvg(n, path, cx, cy, r) {
      const z = r * (n === 'snapchat' ? 1.25 : 1.16) / 24;
      const at = (dx, dy, f, e = '') => `<path transform="translate(${dx - 12 * z} ${dy - 12 * z}) scale(${z})" d="${path}" fill="${f}" ${e}/>`;
      const g = n === 'instagram' ? at(0, 0, '#fff') : n === 'tiktok' ? at(-r * .045, -r * .045, '#25F4EE') + at(r * .045, r * .045, '#FE2C55') + at(0, 0, '#fff') : at(0, 0, '#fff', 'stroke="#000" stroke-width="1.5" paint-order="stroke" stroke-linejoin="round"');
      const bg = { instagram: 'url(#hsig)', tiktok: '#000', snapchat: '#FFFC00' }[n];
      return `<svg class="hs-logo" style="left:${P(cx - r * 1.4)};top:${P(cy - r * 1.4)}" width="${r * 2.8}" height="${r * 2.8}" viewBox="${-r * 1.4} ${-r * 1.4} ${r * 2.8} ${r * 2.8}"><defs><radialGradient id="hsig" cx="30%" cy="107%" r="150%"><stop offset="0" stop-color="#fdf497"/><stop offset=".05" stop-color="#fdf497"/><stop offset=".45" stop-color="#fd5949"/><stop offset=".6" stop-color="#d6249f"/><stop offset=".9" stop-color="#285AEB"/></radialGradient></defs><circle r="${r}" fill="${bg}"/>${g}</svg>`;
    }

    // ---- the two sides: phone with a real screen, a person in front, pieces around ----
    for (const [k, right] of [[0, false], [1, true]]) {
      const cx = right ? W - side * 0.5 : side * 0.5;
      const pw = tall ? side * 0.5 : Math.min(side * 0.42, H * 0.3);
      const py = tall ? safe.y - pw * (right ? 0.9 : 1.0) : H * (right ? 0.1 : 0.07);
      const mx = (x, w = 0) => (right ? 2 * cx - x - w : x);          // mirror a left-side x for the right side
      add('hs-blob', { left: P(mx(cx - pw * 1.25, pw * 2.3)), top: P(py + pw * 0.55), width: P(pw * 2.3), height: P(pw * 2.3) });
      const person = imgs[k];
      const dv = pick(k);
      if (dv) {
        const h = pw * frameAspect(dv, dv.aspect);
        if (!person) { const back = pick(k + 1); if (back && back !== dv) stage.append(deviceNode(back, { x: mx(cx - pw * 0.85, pw * 0.9), y: py + pw * 0.35, w: pw * 0.9, h: pw * 0.9 * frameAspect(back, back.aspect), z: 3 }, right ? 4 : -12)); }
        stage.append(deviceNode(dv, { x: mx(cx - pw * 0.05, pw), y: py, w: pw, h, z: 6 }, right ? -7 : 7));
      }
      if (person) {
        const cw = pw * 1.7 * (person.scale || 1), ch = cw * person.img.naturalHeight / person.img.naturalWidth;
        const im = el('img', 'hs-person'); im.src = person.src;
        Object.assign(im.style, { left: P(mx(cx - cw * 0.78, cw)), top: P(py + pw * 2.16 - ch * 0.88), width: P(cw) });
        if (person.flip) im.style.transform = 'scaleX(-1)';
        stage.append(im);
      }
      const list = (sc.pieces[right ? 'right' : 'left'] || []).filter((p) => SCENE_PIECES.includes(p));
      const slots = [[cx - pw * 1.12, py + pw * 0.28], [cx - pw * 0.15, py + pw * 2.05]];
      let si = list.includes('social') ? 1 : 0;   // the logos take the top slot
      for (const p of list) {
        if (p === 'social') { LIB.social(right ? cx + pw * 0.0 : cx, py, pw, right); continue; }
        if (p === 'reactions') { const B = pw * 0.22; LIB.reactions(mx(cx - pw * 0.82 - B, B), py + pw * 1.3, pw); continue; }
        const at = slots[si++]; if (!at) continue;
        const sz = p === 'voice' ? pw : p === 'progress' ? pw * 1.1 : pw;
        const n = LIB[p](0, at[1], sz);
        n.style.left = P(mx(at[0], n.offsetWidth));
      }
    }

    const { fs, h1, moved, fits } = await placePhrase(d, stage, safe, sc, U);
    const plain = !(sc.people || []).some(Boolean) && !(sc.pieces.left || []).length && !(sc.pieces.right || []).length;
    return { textScale: +(fs / (safe.h * 0.4)).toFixed(2), headlineLines: Math.round(h1.getBoundingClientRect().height / parseFloat(getComputedStyle(h1).lineHeight)), textShare: 0, deviceWidthShare: 0, inSafeArea: fits(), headlinePx: Math.round(fs), moved, plain };
  }

  window.renderSlide = renderSlide;
})();
