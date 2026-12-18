// Background art for each art direction. Everything is drawn as SVG from the app's own colours and
// a seed taken from the app's name, so two apps with the same direction still get different shapes.
(() => {
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const f = (n) => +n.toFixed(1);

  // A soft wavy line through evenly spaced points, closed down to the bottom edge.
  function wave(W, H, yBase, amp, r) {
    const n = 4, pts = [];
    for (let i = -1; i <= n + 1; i++) pts.push([(i / n) * W, yBase + (r() - 0.5) * 2 * amp]);
    let d = `M ${f(pts[0][0])} ${f(H + 10)} L ${f(pts[0][0])} ${f(pts[0][1])}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], mx = (x0 + x1) / 2;
      d += ` C ${f(mx)} ${f(y0)} ${f(mx)} ${f(y1)} ${f(x1)} ${f(y1)}`;
    }
    return d + ` L ${f(pts[pts.length - 1][0])} ${f(H + 10)} Z`;
  }

  function blob(cx, cy, R, r, wob = 0.12) {
    const p = [r() * 6.28, r() * 6.28, r() * 6.28];
    let d = '';
    for (let i = 0; i <= 72; i++) {
      const t = (i / 72) * Math.PI * 2;
      const rad = R * (1 + wob * Math.sin(3 * t + p[0]) + wob * 0.6 * Math.sin(5 * t + p[1]) + wob * 0.45 * Math.sin(2 * t + p[2]));
      d += `${i ? 'L' : 'M'} ${f(cx + Math.cos(t) * rad)} ${f(cy + Math.sin(t) * rad)} `;
    }
    return d + 'Z';
  }

  const shadow = (id, u, dy, blur, op) => `<filter id="${id}" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="${f(u * dy)}" stdDeviation="${f(u * blur)}" flood-color="#000" flood-opacity="${op}"/></filter>`;

  /** Returns HTML for the art layer. g = { W, H, u, main } where main is the front device box or null. */
  function drawArt(d, g) {
    const { W, H, u, main } = g;
    const A = d.tone.art, r = rng((d.seed || 1) + (d.index || 0) * 977);
    const flip = d.layout === 'device-top';
    const cx = main ? main.x + main.w / 2 : W / 2;
    // With no device (feature list) the art moves low, clear of the words.
    const cy = main ? Math.min(H * 0.62, main.y + main.h * 0.45) : H * 0.88;
    const svg = (inner) => `<svg class="art" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${inner}</svg>`;
    const flipG = (inner) => (flip ? `<g transform="translate(0 ${H}) scale(1 -1)">${inner}</g>` : inner);
    const side = r() < 0.5 ? -1 : 1;
    const textured = ['paper', 'arch', 'scatter', 'blob'].includes(d.style);
    const one = (back) => ({ back, front: '', grain: textured });

    switch (d.style) {
      case 'paper': {
        // Layered cut paper. Two sheets sit behind the device and two in front, so it rests in the scene.
        const defs = `<defs>${shadow('sh', u, -0.55, 1.2, d.tone.isDark ? 0.5 : 0.2)}</defs>`;
        const sun = `<circle cx="${f(W * (side < 0 ? 0.17 : 0.83))}" cy="${f(H * 0.43)}" r="${f(W * 0.12)}" fill="${d.tone.accent2}" filter="url(#sh)"/>`;
        const sheet = (i, y) => `<path d="${wave(W, H, H * y, H * 0.03, r)}" fill="${A[i]}" filter="url(#sh)"/>`;
        // With no device there is nothing for the sun to sit behind, and with the device on top the
        // front sheets would cover its status bar, so both cases keep the scene behind.
        const s0 = sheet(0, 0.52), s1 = sheet(1, 0.66), s2 = sheet(2, 0.872), s3 = sheet(3, 0.945);
        if (!main || flip) return { back: svg(defs + flipG((main ? sun : '') + s0 + s1 + s2 + s3)), front: '', grain: true };
        return {
          back: svg(defs + sun + s0 + s1),
          grain: true,
          front: svg(defs.replace('"sh"', '"shf"') + (s2 + s3).replaceAll('#sh', '#shf')),
        };
      }
      case 'blocks': {
        // Flat geometric colour fields.
        const R = W * 0.52, bx = cx + side * W * 0.2, by = cy + H * 0.04;
        const sq = W * 0.46;
        return one(svg(flipG(
          `<circle cx="${f(bx)}" cy="${f(by)}" r="${f(R)}" fill="${A[1]}"/>` +
          `<rect x="${f(side < 0 ? W - sq * 0.8 : -sq * 0.2)}" y="${f(H - sq * 0.9)}" width="${f(sq)}" height="${f(sq)}" rx="${f(sq * 0.14)}" fill="${A[2]}"/>` +
          `<path d="M ${f(cx - side * W * 0.5)} ${f(H * 0.4)} a ${f(W * 0.2)} ${f(W * 0.2)} 0 0 ${side < 0 ? 0 : 1} 0 ${f(W * 0.4)} Z" fill="${d.tone.accent2}" opacity="0.9"/>`)));
      }
      case 'arch': {
        const aw = (main ? main.w : W * 0.7) * 1.2, top = (main ? main.y : H * 0.7) - u * 4.5;
        const x0 = cx - aw / 2;
        const arch = `<path d="M ${f(x0)} ${f(H + 10)} L ${f(x0)} ${f(top + aw / 2)} A ${f(aw / 2)} ${f(aw / 2)} 0 0 1 ${f(x0 + aw)} ${f(top + aw / 2)} L ${f(x0 + aw)} ${f(H + 10)} Z" fill="${A[2]}"/>`;
        const orb = `<circle cx="${f(cx + side * aw * 0.47)}" cy="${f(top + aw * 0.2)}" r="${f(W * 0.058)}" fill="${d.tone.accent2}"/>`;
        return one(svg(flipG(arch + orb)));
      }
      case 'scatter': {
        // Cut-paper pieces tucked behind the device edges.
        const cols = [A[2], A[3], d.tone.accent2, d.tone.accent, A[1]];
        let s = `<defs>${shadow('sh', u, 0.45, 0.8, d.tone.isDark ? 0.45 : 0.2)}</defs>`, pieces = '';
        for (let i = 0; i < 13; i++) {
          const left = i % 2 === 0;
          const x = (left ? -0.02 + r() * 0.2 : 0.82 + r() * 0.2) * W;
          const y = (flip ? 0.03 + r() * 0.66 : 0.3 + r() * 0.67) * H;
          const sz = u * (5 + r() * 7), c = cols[i % cols.length], rot = Math.round(r() * 360);
          const k = Math.floor(r() * 5);
          const shape = k === 0 ? `<circle r="${f(sz / 2)}" fill="${c}"/>`
            : k === 1 ? `<path d="M ${f(-sz / 2)} 0 a ${f(sz / 2)} ${f(sz / 2)} 0 0 1 ${f(sz)} 0 Z" fill="${c}"/>`
            : k === 2 ? `<path d="M 0 ${f(-sz * 0.55)} L ${f(sz * 0.55)} ${f(sz * 0.45)} L ${f(-sz * 0.55)} ${f(sz * 0.45)} Z" fill="${c}"/>`
            : k === 3 ? `<rect x="${f(-sz * 0.65)}" y="${f(-sz * 0.17)}" width="${f(sz * 1.3)}" height="${f(sz * 0.34)}" rx="${f(sz * 0.17)}" fill="${c}"/>`
            : `<circle r="${f(sz * 0.42)}" fill="none" stroke="${c}" stroke-width="${f(sz * 0.2)}"/>`;
          pieces += `<g transform="translate(${f(x)} ${f(y)}) rotate(${rot})" filter="url(#sh)">${shape}</g>`;
        }
        return one(svg(s + pieces));
      }
      case 'contour': {
        // Map-style contour lines around a peak placed off to one side.
        const ox = W * (side < 0 ? 0.12 : 0.88), oy = H * (flip ? 0.3 : 0.66);
        const rr = rng((d.seed || 1) + 31); // same hill on every slide; only its place moves
        const p = [rr() * 6.28, rr() * 6.28, rr() * 6.28];
        let lines = '';
        for (let k = 1; k <= 15; k++) {
          const R = k * W * 0.082;
          let path = '';
          for (let i = 0; i <= 90; i++) {
            const t = (i / 90) * Math.PI * 2;
            const rad = R * (1 + 0.13 * Math.sin(3 * t + p[0]) + 0.08 * Math.sin(5 * t + p[1] + k * 0.15) + 0.06 * Math.sin(2 * t + p[2]));
            path += `${i ? 'L' : 'M'} ${f(ox + Math.cos(t) * rad)} ${f(oy + Math.sin(t) * rad * 1.15)} `;
          }
          lines += `<path d="${path}Z" fill="none" stroke="${A[3]}" stroke-width="${f(u * (k % 5 === 0 ? 0.46 : 0.24))}"/>`;
        }
        return one(svg(lines));
      }
      case 'grid': {
        const step = u * 6.2, id = 'g' + (d.index || 0);
        let marks = '';
        for (const [mx, my] of [[0.14, 0.3], [0.86, 0.3], [0.14, 0.9], [0.86, 0.9]]) {
          const x = Math.round((mx * W) / step) * step, y = Math.round((my * H) / step) * step, k = u * 1.5;
          marks += `<path d="M ${f(x - k)} ${f(y)} H ${f(x + k)} M ${f(x)} ${f(y - k)} V ${f(y + k)}" stroke="${d.tone.accent}" stroke-width="${f(u * 0.3)}"/>`;
        }
        return one(svg(
          `<defs><pattern id="${id}" width="${f(step)}" height="${f(step)}" patternUnits="userSpaceOnUse"><path d="M ${f(step)} 0 H 0 V ${f(step)}" fill="none" stroke="${A[3]}" stroke-width="${f(u * 0.18)}"/></pattern>` +
          `<radialGradient id="${id}m" gradientUnits="userSpaceOnUse" cx="${f(cx)}" cy="${f(cy)}" r="${f(W * 1.05)}"><stop offset="0.3" stop-color="#fff"/><stop offset="1" stop-color="#666"/></radialGradient>` +
          `<mask id="${id}k"><rect width="${W}" height="${H}" fill="url(#${id}m)"/></mask></defs>` +
          `<g mask="url(#${id}k)"><rect width="${W}" height="${H}" fill="url(#${id})"/>${marks}</g>`));
      }
      case 'dots': {
        // Halftone: dots shrink with distance from one corner.
        const step = u * 4.4, ox = side < 0 ? 0 : W, oy = flip ? 0 : H;
        let dots = '';
        for (let y = step / 2; y < H; y += step) {
          for (let x = step / 2; x < W; x += step) {
            const rad = u * 1.9 * (1 - Math.hypot(x - ox, y - oy) / (W * 1.75));
            if (rad > u * 0.12) dots += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rad)}"/>`;
          }
        }
        return one(svg(`<g fill="${A[2]}">${dots}</g>`));
      }
      case 'rays': {
        const from = Math.round(r() * 14);
        return one(`<div class="art" style="background:repeating-conic-gradient(from ${from}deg at ${f(cx)}px ${f(cy)}px, ${A[1]} 0 7deg, transparent 7deg 14deg);-webkit-mask-image:radial-gradient(circle at ${f(cx)}px ${f(cy)}px, #000 0, transparent ${f(u * 104)}px);mask-image:radial-gradient(circle at ${f(cx)}px ${f(cy)}px, #000 0, transparent ${f(u * 104)}px)"></div>`);
      }
      case 'bands': {
        const ang = side * 24, bh = H * 0.15;
        return one(svg(`<g transform="rotate(${ang} ${f(cx)} ${f(cy)})">` +
          `<rect x="${f(-W)}" y="${f(cy - bh * 1.25)}" width="${f(W * 3)}" height="${f(bh)}" fill="${A[1]}"/>` +
          `<rect x="${f(-W)}" y="${f(cy + bh * 0.1)}" width="${f(W * 3)}" height="${f(bh * 0.62)}" fill="${A[2]}"/>` +
          `<rect x="${f(-W)}" y="${f(cy + bh * 0.95)}" width="${f(W * 3)}" height="${f(bh * 0.16)}" fill="${d.tone.accent2}"/></g>`));
      }
      case 'editorial': {
        // A hairline frame and a folio number; the type does the work.
        const m = u * 3.4, n = String((d.index || 0) + 1).padStart(2, '0');
        return one(svg(`<rect x="${f(m)}" y="${f(m)}" width="${f(W - 2 * m)}" height="${f(H - 2 * m)}" fill="none" stroke="${A[3]}" stroke-width="${f(u * 0.14)}"/>` +
          `<text x="${f(W - m - u * 3.2)}" y="${f(flip ? H - m - u * 3.4 : m + u * 6)}" text-anchor="end" font-size="${f(u * 3.3)}" font-weight="600" letter-spacing="${f(u * 0.3)}" fill="${d.tone.muted}" font-family="inherit">${n}</text>`));
      }
      case 'blob': {
        return one(svg(flipG(`<path d="${blob(cx + side * W * 0.1, cy + H * 0.05, W * 0.56, r, 0.1)}" fill="${A[2]}"/>` +
          `<path d="${blob(cx - side * W * 0.34, H * 0.86, W * 0.22, r, 0.14)}" fill="${d.tone.accent2}"/>`)));
      }
      case 'panel': {
        // A flat rounded panel of the brand colour behind the device, with a faint texture inside it.
        // The device stays big and upright; the panel gives the set its colour without covering the screen.
        const P = d.panel || {}, brand = d.tones?.brand?.bg || d.tone.accent;
        const soft = d.tones?.tint?.art?.[1] || A[1];
        const onBrand = P.color === 'brand' || (P.color !== 'soft' && (d.index || 0) % 2 === 0);
        const fill = onBrand ? brand : soft;
        const line = onBrand ? '#FFFFFF' : brand, lop = onBrand ? 0.22 : 0.2;
        const x = W * 0.053, w = W - 2 * x, rx = Math.min(W, H) * 0.083;
        let y, h;
        if (!main) { y = H * 0.38; h = H - y + rx; }
        else if (flip) { y = -rx; h = main.y + main.h - H * 0.1 + rx; }
        else { y = main.y + H * 0.1; h = H - y + rx; }
        const id = 'pn' + (d.index || 0);
        let tex = '';
        if (P.texture === 'grid') {
          const step = u * 6.2;
          tex = `<pattern id="${id}g" width="${f(step)}" height="${f(step)}" patternUnits="userSpaceOnUse"><path d="M ${f(step)} 0 H 0 V ${f(step)}" fill="none" stroke="${line}" stroke-opacity="${lop}" stroke-width="${f(u * 0.22)}"/></pattern>`;
          tex = `<defs>${tex}</defs><rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="url(#${id}g)"/>`;
        } else if (P.texture === 'dots') {
          const step = u * 3.6;
          tex = `<defs><pattern id="${id}d" width="${f(step)}" height="${f(step)}" patternUnits="userSpaceOnUse"><circle cx="${f(step / 2)}" cy="${f(step / 2)}" r="${f(u * 0.42)}" fill="${line}" fill-opacity="${lop + 0.06}"/></pattern></defs>` +
            `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="url(#${id}d)"/>`;
        } else if (P.texture !== 'none') {
          // contour: a hill set off to one side, the same hill on every slide of the set
          const ox = x + w * (side < 0 ? 0.22 : 0.78), oy = y + Math.min(h, H) * 0.32;
          const rr = rng((d.seed || 1) + 53), p = [rr() * 6.28, rr() * 6.28, rr() * 6.28];
          for (let k = 1; k <= 16; k++) {
            const R = k * Math.max(w, Math.min(h, H)) * 0.055;
            let path = '';
            for (let i = 0; i <= 90; i++) {
              const t = (i / 90) * Math.PI * 2;
              const rad = R * (1 + 0.07 * Math.sin(3 * t + p[0] + k * 0.7) + 0.04 * Math.sin(5 * t + p[1] - k));
              path += `${i ? 'L' : 'M'} ${f(ox + Math.cos(t) * rad * 1.15)} ${f(oy + Math.sin(t) * rad)} `;
            }
            tex += `<path d="${path}Z" fill="none" stroke="${line}" stroke-opacity="${lop}" stroke-width="${f(u * (k % 5 === 0 ? 0.36 : 0.22))}"/>`;
          }
        }
        return one(svg(`<defs><clipPath id="${id}c"><rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${f(rx)}"/></clipPath></defs>` +
          `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${f(rx)}" fill="${fill}"/><g clip-path="url(#${id}c)">${tex}</g>`));
      }
      case 'wall': {
        // A faded wall of the app's own content (whole screens, or pieces cropped from them), tilted a
        // little and washed with the slide's own colour so it reads tone on tone. It is kept strictly
        // on the device's side of the image: the words always sit on clean ground.
        const wl = d.wall;
        if (!wl || !wl.tiles.length) return one('');
        const lift = u * 1.4 * side; // the edge leans a little, like a sheet laid by hand
        let clip, line;
        if (!main) {
          const e = H * 0.74;
          clip = `polygon(0 ${f(e + lift)}px, ${W}px ${f(e - lift)}px, ${W}px ${H}px, 0 ${H}px)`;
          line = [0, e + lift, W, e - lift];
        } else if (flip) {
          const e = main.y + main.h + u * 1.2;
          clip = `polygon(0 0, ${W}px 0, ${W}px ${f(e - lift)}px, 0 ${f(e + lift)}px)`;
          line = [0, e + lift, W, e - lift];
        } else {
          const e = main.y - u * 1.2;
          clip = `polygon(0 ${f(e + lift)}px, ${W}px ${f(e - lift)}px, ${W}px ${H}px, 0 ${H}px)`;
          line = [0, e + lift, W, e - lift];
        }
        const whole = wl.tiles.every((t) => !t.crop);
        // `columns` is how many pieces fit across the image; the sheet itself is larger so that
        // it still covers the corners once tilted.
        const across = wl.columns || (whole ? 4 : 3);
        const span = Math.hypot(W, H) * 1.08, gap = u * 2.2;
        const tw = (W - gap * (across - 1)) / across, rad = u * (whole ? 3 : 2.2);
        const cols = Math.ceil(span / (tw + gap));
        let html = '', k = Math.floor(r() * wl.tiles.length);
        for (let c = 0; c < cols; c++) {
          let y = -r() * tw * 0.9;
          while (y < span) {
            const t = wl.tiles[k++ % wl.tiles.length];
            const [x0, y0, cw, ch] = t.crop || [0, 0, 1, 1];
            const th = tw * (ch * t.aspect) / cw, iw = tw / cw, ih = iw * t.aspect;
            html += `<i style="left:${f(c * (tw + gap))}px;top:${f(y)}px;width:${f(tw)}px;height:${f(th)}px;border-radius:${f(rad)}px">` +
              `<img src="${t.src}" style="width:${f(iw)}px;height:${f(ih)}px;left:${f(-x0 * iw)}px;top:${f(-y0 * ih)}px"></i>`;
            y += th + gap;
          }
        }
        const fade = wl.fade ?? (d.tone.isDark ? 0.62 : 0.56);
        const back = `<div class="art wall" style="clip-path:${clip}">` +
          `<div class="wall-sheet" style="width:${f(span)}px;height:${f(span)}px;left:${f((W - span) / 2)}px;top:${f((H - span) / 2)}px;transform:rotate(${wl.angle}deg)">${html}</div>` +
          `<div class="wall-wash" style="background:${d.tone.bg};opacity:${fade}"></div></div>` +
          svg(`<line x1="${f(line[0])}" y1="${f(line[1])}" x2="${f(line[2])}" y2="${f(line[3])}" stroke="${d.tone.edge || d.tone.accent}" stroke-width="${f(u * 0.5)}"/>`);
        return one(back);
      }
      default:
        return one('');
    }
  }
  window.drawArt = drawArt;
})();
