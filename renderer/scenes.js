// Subject scenes and motif layers. A theme pairs a scene (a road, a skyline, a plate, a night sky...)
// with motifs (line icons of the app's subject) so the background says what the app is about.
// Scenes are drawn here from the app's colours. Motif icons come from Lucide (ISC licence,
// see motifs/LICENSE-lucide.txt).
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
  const pick = (r, list) => list[Math.floor(r() * list.length)];

  const SCENES = {
    // A road running to the horizon: cars, driving, delivery, travel.
    road({ W, H, u, A, t, r, cx }) {
      const hz = H * 0.5, half = W * 0.62, top = W * 0.035;
      let dash = '';
      for (let i = 0; i < 9; i++) {
        const k0 = i / 9, k1 = k0 + 0.055, y0 = hz + (H - hz) * k0 * k0, y1 = hz + (H - hz) * k1 * k1;
        const w0 = top * 0.12 + W * 0.02 * k0 * k0, w1 = top * 0.12 + W * 0.02 * k1 * k1;
        dash += `<path d="M ${f(cx - w0)} ${f(y0)} L ${f(cx + w0)} ${f(y0)} L ${f(cx + w1)} ${f(y1)} L ${f(cx - w1)} ${f(y1)} Z" fill="${t.accent2}"/>`;
      }
      return `<circle cx="${f(cx + W * 0.24)}" cy="${f(hz - H * 0.02)}" r="${f(W * 0.13)}" fill="${t.accent2}" opacity="0.9"/>` +
        `<path d="M 0 ${f(hz)} Q ${f(W * 0.3)} ${f(hz - H * 0.05)} ${f(W * 0.55)} ${f(hz)} T ${W} ${f(hz - H * 0.02)} V ${H} H 0 Z" fill="${A[0]}"/>` +
        `<path d="M ${f(cx - top)} ${f(hz)} L ${f(cx + top)} ${f(hz)} L ${f(cx + half)} ${H} L ${f(cx - half)} ${H} Z" fill="${A[2]}"/>` + dash;
    },
    // Sun on a flat horizon: mornings, routines, calm starts.
    horizon({ W, H, u, A, t, cx }) {
      const hz = H * 0.66;
      let lines = '';
      for (let i = 1; i <= 6; i++) lines += `<rect x="0" y="${f(hz + i * i * u * 1.5)}" width="${W}" height="${f(u * 0.28)}" fill="${A[2]}"/>`;
      return `<circle cx="${f(cx)}" cy="${f(hz)}" r="${f(W * 0.44)}" fill="${t.accent2}"/><rect x="0" y="${f(hz)}" width="${W}" height="${f(H - hz)}" fill="${A[1]}"/>${lines}`;
    },
    mountains({ W, H, A, t, r }) {
      const range = (base, amp, n, fill) => {
        let d = `M 0 ${H} L 0 ${f(base)}`;
        for (let i = 1; i <= n; i++) d += ` L ${f((i - 0.5) * (W / n))} ${f(base - amp * (0.5 + r()))} L ${f(i * (W / n))} ${f(base - amp * 0.15 * r())}`;
        return `<path d="${d} L ${W} ${H} Z" fill="${fill}"/>`;
      };
      return `<circle cx="${f(W * (0.2 + r() * 0.6))}" cy="${f(H * 0.4)}" r="${f(W * 0.09)}" fill="${t.accent2}"/>` +
        range(H * 0.62, H * 0.16, 3, A[1]) + range(H * 0.76, H * 0.13, 4, A[2]) + range(H * 0.9, H * 0.1, 5, A[3]);
    },
    waves({ W, H, u, A, t, r }) {
      let s = '';
      for (let i = 0; i < 5; i++) {
        const y = H * (0.5 + i * 0.105), amp = u * (2.6 + i * 0.5), len = W / (1.5 + (i % 2) * 0.5), ph = r() * len;
        let d = `M ${f(-ph)} ${f(y)}`;
        for (let x = -ph; x < W + len; x += len) d += ` q ${f(len / 4)} ${f(-amp)} ${f(len / 2)} 0 t ${f(len / 2)} 0`;
        s += `<path d="${d} V ${H} H ${f(-ph)} Z" fill="${i === 4 ? t.accent2 : A[Math.min(i, 3)]}" opacity="${i === 4 ? 0.85 : 1}"/>`;
      }
      return s;
    },
    skyline({ W, H, u, A, r }) {
      let s = '';
      for (const [base, fill, n] of [[0.36, A[1], 9], [0.26, A[2], 7]]) {
        let x = -u * 2;
        while (x < W) {
          const w = u * (7 + r() * 8), h = H * base * (0.45 + r() * 0.75);
          s += `<rect x="${f(x)}" y="${f(H - h)}" width="${f(w)}" height="${f(h)}" fill="${fill}"/>`;
          for (let wy = H - h + u * 2.2; wy < H - u * 3 && fill === A[2]; wy += u * 3.4) {
            for (let wx = x + u * 1.5; wx < x + w - u * 1.6; wx += u * 2.6) if (r() > 0.45) s += `<rect x="${f(wx)}" y="${f(wy)}" width="${f(u * 1.1)}" height="${f(u * 1.5)}" fill="${A[0]}"/>`;
          }
          x += w + u * (0.6 + r());
        }
      }
      return s;
    },
    // Running-track lanes sweeping round a corner.
    track({ W, H, u, A, t, side }) {
      const ox = side < 0 ? -W * 0.1 : W * 1.1, oy = H * 1.02;
      let s = '';
      for (let i = 0; i < 6; i++) s += `<ellipse cx="${f(ox)}" cy="${f(oy)}" rx="${f(W * (0.5 + i * 0.13))}" ry="${f(H * (0.2 + i * 0.07))}" fill="none" stroke="${i === 2 ? t.accent2 : A[2]}" stroke-width="${f(u * (i === 2 ? 0.7 : 0.45))}"/>`;
      return `<ellipse cx="${f(ox)}" cy="${f(oy)}" rx="${f(W * 1.2)}" ry="${f(H * 0.58)}" fill="${A[0]}"/>${s}`;
    },
    court({ W, H, u, A, cx }) {
      const y = H * 0.7, sw = f(u * 0.5);
      return `<g fill="none" stroke="${A[2]}" stroke-width="${sw}"><circle cx="${f(cx)}" cy="${f(y)}" r="${f(W * 0.3)}"/><path d="M ${f(-u)} ${f(y)} H ${f(W + u)}"/>` +
        `<rect x="${f(cx - W * 0.22)}" y="${f(H * 0.86)}" width="${f(W * 0.44)}" height="${f(H * 0.2)}"/><rect x="${f(u * 4)}" y="${f(H * 0.36)}" width="${f(W - u * 8)}" height="${f(H * 0.7)}"/></g>` +
        `<circle cx="${f(cx)}" cy="${f(y)}" r="${f(u * 1.4)}" fill="${A[3]}"/>`;
    },
    // Table setting seen from above: food, diet, recipes.
    plate({ W, H, u, A, t, cx, side }) {
      const y = H * 0.74, R = W * 0.52;
      return `<circle cx="${f(cx)}" cy="${f(y)}" r="${f(R)}" fill="${A[1]}"/><circle cx="${f(cx)}" cy="${f(y)}" r="${f(R * 0.78)}" fill="none" stroke="${A[2]}" stroke-width="${f(u * 0.6)}"/>` +
        `<circle cx="${f(cx + side * W * 0.42)}" cy="${f(H * 0.42)}" r="${f(W * 0.15)}" fill="${t.accent2}"/><circle cx="${f(cx + side * W * 0.42)}" cy="${f(H * 0.42)}" r="${f(W * 0.105)}" fill="none" stroke="${A[0]}" stroke-width="${f(u * 0.5)}"/>`;
    },
    // Concentric rings with tick marks: clocks, timers, records, targets.
    rings({ W, H, u, A, t, cx, cy }) {
      let s = '';
      for (let i = 1; i <= 5; i++) s += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(W * (0.2 + i * 0.12))}" fill="none" stroke="${A[i % 2 ? 1 : 2]}" stroke-width="${f(u * (i === 3 ? 0.8 : 0.35))}"/>`;
      const R = W * 0.56;
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * Math.PI * 2, big = i % 5 === 0, r1 = R - u * (big ? 3.2 : 1.6);
        s += `<path d="M ${f(cx + Math.cos(a) * r1)} ${f(cy + Math.sin(a) * r1)} L ${f(cx + Math.cos(a) * R)} ${f(cy + Math.sin(a) * R)}" stroke="${big ? A[3] : A[2]}" stroke-width="${f(u * (big ? 0.6 : 0.3))}" stroke-linecap="round"/>`;
      }
      const a = -0.9;
      return s + `<path d="M ${f(cx)} ${f(cy)} L ${f(cx + Math.cos(a) * R * 0.92)} ${f(cy + Math.sin(a) * R * 0.92)}" stroke="${t.accent2}" stroke-width="${f(u * 0.9)}" stroke-linecap="round"/>`;
    },
    // Rising columns and a trend line: money, growth, analytics.
    bars({ W, H, u, A, t, r }) {
      const n = 7, bw = W / (n + 1.2);
      let s = '', pts = [];
      for (let i = 0; i < n; i++) {
        const h = H * (0.12 + (i / n) * 0.3 + r() * 0.07), x = bw * 0.4 + i * (bw * 1.06);
        s += `<rect x="${f(x)}" y="${f(H - h)}" width="${f(bw * 0.8)}" height="${f(h + 10)}" rx="${f(u * 1.4)}" fill="${i === n - 1 ? t.accent2 : A[1 + (i % 2)]}"/>`;
        pts.push(`${f(x + bw * 0.4)} ${f(H - h - u * 5)}`);
      }
      return s + `<path d="M ${pts.join(' L ')}" fill="none" stroke="${A[3]}" stroke-width="${f(u * 0.7)}" stroke-linecap="round" stroke-linejoin="round"/>`;
    },
    // A month of rounded squares with a filled streak: habits, planning, attendance.
    calendar({ W, H, u, A, t, r }) {
      const cols = 7, gap = u * 1.6, cell = (W - u * 10 - gap * (cols - 1)) / cols, x0 = u * 5, y0 = H * 0.42;
      let s = '';
      const streak = 6 + Math.floor(r() * 8);
      for (let i = 0; i < 49; i++) {
        const x = x0 + (i % cols) * (cell + gap), y = y0 + Math.floor(i / cols) * (cell + gap);
        const on = i >= streak && i < streak + 9;
        s += `<rect x="${f(x)}" y="${f(y)}" width="${f(cell)}" height="${f(cell)}" rx="${f(cell * 0.26)}" fill="${on ? (i === streak + 8 ? t.accent2 : A[3]) : A[1]}"/>`;
      }
      return s;
    },
    // A heartbeat trace: health, fitness, monitoring.
    pulse({ W, H, u, A, t }) {
      const y = H * 0.58, seg = W / 3.2;
      let d = `M ${f(-u)} ${f(y)}`;
      for (let x = -u; x < W + seg; x += seg) d += ` h ${f(seg * 0.34)} l ${f(seg * 0.07)} ${f(-u * 4)} l ${f(seg * 0.09)} ${f(u * 15)} l ${f(seg * 0.1)} ${f(-u * 26)} l ${f(seg * 0.09)} ${f(u * 19)} l ${f(seg * 0.07)} ${f(-u * 4)} h ${f(seg * 0.24)}`;
      let grid = '';
      for (let gy = H * 0.34; gy < H; gy += u * 7) grid += `<path d="M 0 ${f(gy)} H ${W}" stroke="${A[1]}" stroke-width="${f(u * 0.18)}"/>`;
      return grid + `<path d="${d}" fill="none" stroke="${t.accent2}" stroke-width="${f(u * 0.9)}" stroke-linecap="round" stroke-linejoin="round"/>`;
    },
    circuit({ W, H, u, A, t, r }) {
      let s = '';
      const step = u * 6;
      for (let i = 0; i < 22; i++) {
        let x = Math.round((r() * W) / step) * step, y = Math.round((H * 0.3 + r() * H * 0.7) / step) * step;
        let d = `M ${f(x)} ${f(y)}`;
        for (let k = 0; k < 3; k++) { if (k % 2) y += step * (r() < 0.5 ? -1 : 1) * (1 + Math.floor(r() * 2)); else x += step * (r() < 0.5 ? -1 : 1) * (1 + Math.floor(r() * 3)); d += ` L ${f(x)} ${f(y)}`; }
        s += `<path d="${d}" fill="none" stroke="${A[2]}" stroke-width="${f(u * 0.38)}" stroke-linejoin="round"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(u * 0.95)}" fill="${i % 5 === 0 ? t.accent2 : A[3]}"/>`;
      }
      return s;
    },
    pixels({ W, H, u, A, t, r }) {
      const c = u * 5.2;
      let s = '';
      for (let y = H * 0.3; y < H; y += c) for (let x = 0; x < W; x += c) {
        const p = ((y - H * 0.3) / (H * 0.7)) ** 1.6;
        if (r() < p * 0.85) s += `<rect x="${f(x)}" y="${f(y)}" width="${f(c + 0.5)}" height="${f(c + 0.5)}" fill="${r() < 0.07 ? t.accent2 : A[1 + Math.floor(r() * 3)]}"/>`;
      }
      return s;
    },
    // Night sky with a crescent: sleep, astronomy, late-night use.
    stars({ W, H, u, A, t, r, side }) {
      let s = '';
      for (let i = 0; i < 70; i++) s += `<circle cx="${f(r() * W)}" cy="${f(r() * H)}" r="${f(u * (0.2 + r() * 0.45))}" fill="${A[3]}" opacity="${f(0.4 + r() * 0.6)}"/>`;
      for (let i = 0; i < 6; i++) { const x = r() * W, y = H * (0.28 + r() * 0.7), k = u * (1.4 + r() * 1.6); s += `<path d="M ${f(x)} ${f(y - k)} Q ${f(x)} ${f(y)} ${f(x + k)} ${f(y)} Q ${f(x)} ${f(y)} ${f(x)} ${f(y + k)} Q ${f(x)} ${f(y)} ${f(x - k)} ${f(y)} Q ${f(x)} ${f(y)} ${f(x)} ${f(y - k)} Z" fill="${t.accent2}"/>`; }
      const mx = W * (side < 0 ? 0.16 : 0.84), my = H * 0.4, R = W * 0.1;
      return s + `<path d="M ${f(mx)} ${f(my - R)} A ${f(R)} ${f(R)} 0 1 0 ${f(mx + R)} ${f(my)} A ${f(R * 0.8)} ${f(R * 0.8)} 0 0 1 ${f(mx)} ${f(my - R)} Z" fill="${t.accent2}"/>`;
    },
    clouds({ W, H, u, A, t, r }) {
      const cloud = (x, y, k, fill) => `<g fill="${fill}"><circle cx="${f(x)}" cy="${f(y)}" r="${f(k)}"/><circle cx="${f(x + k * 1.1)}" cy="${f(y - k * 0.45)}" r="${f(k * 1.25)}"/><circle cx="${f(x + k * 2.4)}" cy="${f(y)}" r="${f(k * 0.95)}"/><rect x="${f(x)}" y="${f(y)}" width="${f(k * 2.4)}" height="${f(k)}"/></g>`;
      let s = `<circle cx="${f(W * 0.78)}" cy="${f(H * 0.4)}" r="${f(W * 0.12)}" fill="${t.accent2}"/>`;
      for (let i = 0; i < 6; i++) s += cloud(r() * W - u * 10, H * (0.36 + i * 0.11) + r() * u * 4, u * (5 + r() * 5), A[1 + (i % 3)]);
      return s;
    },
    // Cut-paper leaves growing in from the corners: food, nature, wellbeing.
    leaves({ W, H, u, A, t, r, shadow, main }) {
      const cols = [A[2], A[3], t.accent2, A[1]];
      let s = shadow;
      for (let i = 0; i < 12; i++) {
        const left = i % 2 === 0, x = left ? r() * W * 0.16 : W - r() * W * 0.16, y = H * ((main ? 0.3 : 0.6) + r() * (main ? 0.7 : 0.4)), L = u * (11 + r() * 13), rot = (left ? 20 : 160) + (r() - 0.5) * 90;
        s += `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})" filter="url(#scsh)"><path d="M 0 0 Q ${f(L * 0.5)} ${f(-L * 0.42)} ${f(L)} 0 Q ${f(L * 0.5)} ${f(L * 0.42)} 0 0 Z" fill="${cols[i % 4]}"/><path d="M ${f(L * 0.06)} 0 H ${f(L * 0.92)}" stroke="${A[0]}" stroke-width="${f(u * 0.22)}"/></g>`;
      }
      return s;
    },
    bubbles({ W, H, u, A, t, r }) {
      let s = '';
      for (let i = 0; i < 26; i++) {
        const R = u * (1.5 + r() * r() * 9), x = r() * W, y = H * (0.3 + r() * 0.72);
        s += i % 4 === 0 ? `<circle cx="${f(x)}" cy="${f(y)}" r="${f(R)}" fill="${i % 8 === 0 ? t.accent2 : A[2]}" opacity="0.85"/>` : `<circle cx="${f(x)}" cy="${f(y)}" r="${f(R)}" fill="none" stroke="${A[3]}" stroke-width="${f(u * 0.3)}"/>`;
      }
      return s;
    },
    // A dashed route between two pins: maps, delivery, trips.
    route({ W, H, u, A, t, side }) {
      const x0 = side < 0 ? W * 0.9 : W * 0.1, x1 = W - x0;
      const d = `M ${f(x0)} ${f(H * 0.96)} C ${f(x0)} ${f(H * 0.7)} ${f(x1)} ${f(H * 0.82)} ${f(x1)} ${f(H * 0.6)} S ${f(x0)} ${f(H * 0.5)} ${f(x0 + (x1 - x0) * 0.2)} ${f(H * 0.36)}`;
      let grid = '';
      for (let i = 0; i < 7; i++) grid += `<path d="M ${f(-u)} ${f(H * (0.34 + i * 0.11))} L ${f(W + u)} ${f(H * (0.3 + i * 0.11))}" stroke="${A[1]}" stroke-width="${f(u * 1.6)}"/>`;
      for (let i = 0; i < 5; i++) grid += `<path d="M ${f(W * (0.08 + i * 0.22))} ${f(H * 0.3)} L ${f(W * (0.02 + i * 0.22))} ${H}" stroke="${A[1]}" stroke-width="${f(u * 1.6)}"/>`;
      return grid + `<path d="${d}" fill="none" stroke="${t.accent2}" stroke-width="${f(u * 0.9)}" stroke-dasharray="${f(u * 2.2)} ${f(u * 1.8)}" stroke-linecap="round"/>` +
        `<circle cx="${f(x0)}" cy="${f(H * 0.96)}" r="${f(u * 2)}" fill="${A[3]}"/><circle cx="${f(x0 + (x1 - x0) * 0.2)}" cy="${f(H * 0.36)}" r="${f(u * 2.4)}" fill="${t.accent2}"/><circle cx="${f(x0 + (x1 - x0) * 0.2)}" cy="${f(H * 0.36)}" r="${f(u * 0.9)}" fill="${A[0]}"/>`;
    },
    // Film-strip edges: video, cinema, streaming.
    film({ W, H, u, A }) {
      const sw = u * 8;
      let s = `<rect x="0" y="0" width="${f(sw)}" height="${H}" fill="${A[2]}"/><rect x="${f(W - sw)}" y="0" width="${f(sw)}" height="${H}" fill="${A[2]}"/>`;
      for (let y = u * 2; y < H; y += u * 6.4) for (const x of [u * 2.3, W - sw + u * 2.3]) s += `<rect x="${f(x)}" y="${f(y)}" width="${f(u * 3.4)}" height="${f(u * 3.6)}" rx="${f(u * 0.7)}" fill="${A[0]}"/>`;
      return s;
    },
    // Rows of book spines: reading, study, libraries.
    shelves({ W, H, u, A, t, r }) {
      let s = '';
      for (let row = 0; row < 4; row++) {
        const base = H * (0.52 + row * 0.16);
        let x = -u;
        while (x < W) {
          const w = u * (2.4 + r() * 3.6), h = u * (13 + r() * 9), lean = r() < 0.08 ? 9 : 0;
          s += `<rect x="${f(x)}" y="${f(base - h)}" width="${f(w)}" height="${f(h)}" rx="${f(u * 0.4)}" fill="${r() < 0.1 ? t.accent2 : A[1 + Math.floor(r() * 3)]}" transform="rotate(${lean} ${f(x)} ${f(base)})"/>`;
          x += w + u * 0.35;
        }
        s += `<rect x="0" y="${f(base)}" width="${W}" height="${f(u * 0.9)}" fill="${A[3]}"/>`;
      }
      return s;
    },
    coins({ W, H, u, A, t, r }) {
      let s = '';
      for (const [x, n] of [[W * 0.14, 9], [W * 0.34, 5], [W * 0.68, 7], [W * 0.88, 12]]) {
        for (let i = 0; i < n; i++) {
          const y = H - u * 3 - i * u * 3.1, top = i === n - 1;
          s += `<ellipse cx="${f(x)}" cy="${f(y + u * 1.6)}" rx="${f(u * 9)}" ry="${f(u * 3)}" fill="${A[1]}"/><rect x="${f(x - u * 9)}" y="${f(y)}" width="${f(u * 18)}" height="${f(u * 1.6)}" fill="${A[1]}"/><ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(u * 9)}" ry="${f(u * 3)}" fill="${top ? t.accent2 : A[2]}" stroke="${A[0]}" stroke-width="${f(u * 0.25)}"/>`;
        }
      }
      return s;
    },
    // A ticket stub: notched sides and a tear line. Events, travel, cinema.
    ticket({ W, H, u, A, t }) {
      const y = H * 0.335;
      let dots = '';
      for (let x = u * 7; x < W - u * 6; x += u * 3) dots += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(u * 0.5)}" fill="${A[3]}"/>`;
      let bars = '';
      let x = W * 0.12;
      for (let i = 0; i < 34; i++) { const w = u * (0.3 + ((i * 7) % 5) * 0.28); bars += `<rect x="${f(x)}" y="${f(H * 0.93)}" width="${f(w)}" height="${f(H * 0.045)}" fill="${A[3]}"/>`; x += w + u * 0.7; }
      return `<circle cx="0" cy="${f(y)}" r="${f(u * 4.5)}" fill="${A[2]}"/><circle cx="${W}" cy="${f(y)}" r="${f(u * 4.5)}" fill="${A[2]}"/>${dots}${bars}` +
        `<rect x="${f(u * 3)}" y="${f(u * 3)}" width="${f(W - u * 6)}" height="${f(H - u * 6)}" rx="${f(u * 4)}" fill="none" stroke="${A[2]}" stroke-width="${f(u * 0.3)}"/>`;
    },
    // Two stage beams from the top corners: shows, launches, nightlife.
    beams({ W, H, A, t, cx }) {
      return `<path d="M 0 0 L ${f(cx - W * 0.42)} ${H} L ${f(cx + W * 0.1)} ${H} Z" fill="${A[1]}"/><path d="M ${W} 0 L ${f(cx + W * 0.42)} ${H} L ${f(cx - W * 0.1)} ${H} Z" fill="${A[1]}"/>` +
        `<path d="M ${f(W * 0.5)} 0 L ${f(cx - W * 0.2)} ${H} L ${f(cx + W * 0.2)} ${H} Z" fill="${A[2]}" opacity="0.7"/><ellipse cx="${f(cx)}" cy="${H}" rx="${f(W * 0.6)}" ry="${f(H * 0.05)}" fill="${t.accent2}" opacity="0.5"/>`;
    },
    // Mown pitch stripes with a centre circle: team sports.
    field({ W, H, u, A, cx }) {
      let s = '';
      for (let i = 0; i < 9; i++) s += `<rect x="0" y="${f(H * (0.34 + i * 0.075))}" width="${W}" height="${f(H * 0.075)}" fill="${A[i % 2 ? 1 : 0]}"/>`;
      return s + `<g fill="none" stroke="${A[3]}" stroke-width="${f(u * 0.45)}"><circle cx="${f(cx)}" cy="${f(H * 0.7)}" r="${f(W * 0.26)}"/><path d="M 0 ${f(H * 0.7)} H ${W}"/><rect x="${f(cx - W * 0.3)}" y="${f(H * 0.93)}" width="${f(W * 0.6)}" height="${f(H * 0.1)}"/></g>`;
    },
    // Diamond floor tiles: home, kitchen, interiors.
    tiles({ W, H, u, A, t }) {
      const c = u * 9;
      let s = '';
      let row = 0;
      for (let y = H * 0.36; y < H + c; y += c / 2, row++) for (let x = (row % 2) * (c / 2) - c; x < W + c; x += c) {
        const fill = (row + Math.round(x / c)) % 5 === 0 ? t.accent2 : A[1 + ((row + Math.round(x / c)) % 2)];
        s += `<path d="M ${f(x)} ${f(y)} l ${f(c / 2)} ${f(-c / 2)} l ${f(c / 2)} ${f(c / 2)} l ${f(-c / 2)} ${f(c / 2)} Z" fill="${fill}" stroke="${A[0]}" stroke-width="${f(u * 0.3)}"/>`;
      }
      return s;
    },
  };

  // Objects of the app's subject. They are drawn to look made by hand, not generated:
  //  - one line weight for every object, whatever its size (a real pen does not change with scale);
  //  - a cut-paper body under the ink line, slightly irregular at the edge like scissor work;
  //  - one light source: every shadow has the same direction and softness;
  //  - three sizes only (large, medium, small), small tilts, and objects grouped where things
  //    would really rest instead of spread evenly across the canvas;
  //  - at most three body colours, all from the app's brand.
  function motifLayer(d, g, r) {
    const { W, H, u, main } = g;
    const A = d.tone.art, t = d.tone, icons = d.art.motifs || [];
    if (!icons.length) return { back: '', front: '', defs: '' };
    const flip = d.layout === 'device-top';
    const mode = d.art.mode || 'still';
    const quiet = mode === 'pattern' || mode === 'orbit';
    const finish = d.art.finish || (quiet ? 'line' : ({ grid: 'ink', editorial: 'ink', contour: 'ink', dots: 'riso', blocks: 'riso', bands: 'riso', rays: 'riso' }[d.style] || 'cutout'));
    const line = u * 0.42 * ((d.art.weight || 1.9) / 1.9); // the pen: constant on the canvas
    const bodies = [A[2], A[3], t.accent2];
    const seedN = ((d.seed || 1) % 97) + 1;
    const defs = `<filter id="mot" x="-25%" y="-25%" width="150%" height="160%">` +
      `<feTurbulence type="fractalNoise" baseFrequency="${(0.9 / u).toFixed(4)}" numOctaves="2" seed="${seedN}" result="n"/>` +
      `<feDisplacementMap in="SourceGraphic" in2="n" scale="${f(u * (finish === 'ink' ? 0.5 : 0.36))}" xChannelSelector="R" yChannelSelector="G" result="cut"/>` +
      (finish === 'cutout' || finish === 'riso' ? `<feDropShadow in="cut" dx="${f(u * 0.18)}" dy="${f(u * 0.5)}" stdDeviation="${f(u * 0.55)}" flood-color="#000" flood-opacity="${t.isDark ? 0.5 : 0.22}"/>` : '') +
      `</filter>`;
    let n = 0;
    const obj = (svg, x, y, size, rot) => {
      const k = size / 24, sw = f(line / k * 100) / 100, body = bodies[n++ % bodies.length];
      const place = `transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(k * 100) / 100}) translate(-12 -12)" stroke-linecap="round" stroke-linejoin="round"`;
      const ink = (color, op = 1) => `<g fill="none" stroke="${color}" stroke-width="${sw}" opacity="${op}">${svg}</g>`;
      if (finish === 'line') return `<g ${place}>${ink(A[2])}</g>`;
      if (finish === 'ink') return `<g filter="url(#mot)"><g ${place}>${ink(A[3])}</g></g>`;
      if (finish === 'riso') {
        // Two-colour print with the colour plate slightly off register.
        return `<g filter="url(#mot)"><g ${place}><g transform="translate(1.1 0.9)" fill="${body}" stroke="${body}" stroke-width="4.4">${svg}</g>${ink(t.fg, 0.92)}</g></g>`;
      }
      // cutout: a paper shape with drawn detail on it
      return `<g filter="url(#mot)"><g ${place}><g fill="${body}" stroke="${body}" stroke-width="5">${svg}</g>${ink(t.bg, 0.9)}</g></g>`;
    };
    const cx = main ? main.x + main.w / 2 : W / 2, cy = main ? main.y + main.h * 0.45 : H * 0.7;
    const y0 = !main ? 0.6 : flip ? 0.03 : 0.3, y1 = flip && main ? 0.7 : 0.98;
    const tilt = (max = 9) => (r() - 0.5) * 2 * max;
    const L = u * 21, M = u * 13.5, S = u * 8.2;
    let back = '', front = '';

    if (mode === 'pattern') {
      const step = u * (13 - 4 * (d.art.density ?? 0.5)), size = step * 0.46;
      let row = 0, k = 0;
      for (let y = H * y0 + step / 2; y < H * y1 + step; y += step * 0.86, row++) {
        for (let x = (row % 2 ? step / 2 : 0) - step / 2; x < W + step; x += step, k++) back += obj(icons[(row + k) % icons.length], x, y, size, (row + k) % 2 ? 8 : -8);
      }
    } else if (mode === 'hero') {
      const side = r() < 0.5 ? -1 : 1;
      back += obj(icons[0], cx + side * W * 0.36, flip ? H * 0.3 : H * 0.74, W * 0.62, side * -8);
      for (let i = 1; i < Math.min(icons.length, 4); i++) back += obj(icons[i], (i % 2 ? 0.1 : 0.9) * W, H * (y0 + 0.07 + i * 0.13), i === 1 ? M : S, tilt());
    } else if (mode === 'orbit') {
      const count = Math.max(8, icons.length * 2), R = (main ? main.w : W * 0.6) * 0.78;
      back += `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(R)}" ry="${f(R * 1.28)}" fill="none" stroke="${A[1]}" stroke-width="${f(u * 0.3)}" stroke-dasharray="${f(u * 1.2)} ${f(u * 1.6)}"/>`;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + 0.3, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R * 1.28;
        if (y < H * y0 || y > H * y1) continue;
        back += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(u * 5.4)}" fill="${A[1]}"/>` + obj(icons[i % icons.length], x, y, u * 6.2, 0);
      }
    } else if (mode === 'border') {
      for (const [x, dir] of [[u * 6.4, 1], [W - u * 6.4, -1]]) {
        let i = 0;
        for (let y = H * y0 + u * 7; y < H * y1; y += u * 13.5, i++) back += obj(icons[(i + (dir > 0 ? 0 : 2)) % icons.length], x, y, S * 1.05, dir * 6);
      }
    } else {
      // "still" (default) and "scatter": two groups where objects would really rest, at the lower
      // corners of the device, overlapping it and each other, plus one or two smaller pieces higher up.
      // Positions are tied to the device so pieces tuck against its sides. A piece "in front" laps
      // over the device body by no more than the bezel, so it never covers the app's screen.
      const up = flip ? 1 : -1;
      const gl = main ? main.x : W * 0.2, gr = main ? main.x + main.w : W * 0.8;
      const base = !main ? H * 0.94 : flip ? Math.max(H * 0.06, main.y + u * 8) : Math.min(H * 0.93, main.y + main.h - u * 5);
      const spots = [
        // [x, lift from the base in u, size, in front of the device?]
        [gl - L * 0.4, 0, L, false], [gl - M * 0.32, 21, M, true], [gl - S * 1.5, 36, S, false],
        [gr + L * 0.38, 3, L, false], [gr + M * 0.32, 25, M, true], [gr + S * 1.3, 41, S, false],
        [gl - S * 0.9, 62, S, false], [gr + S * 1.0, 74, M, false], [gr + S * 1.2, 96, S, false], [gl - S * 1.1, 104, S, false],
      ];
      const count = Math.min(spots.length, 6 + Math.round((d.art.density ?? 0.5) * 4));
      const order = icons.map((_, i) => i).sort(() => r() - 0.5);
      for (let i = 0; i < count; i++) {
        const [sx, lift, size, inFront] = spots[i];
        if ((!main || d.layout === 'header') && lift > 22) continue; // closing slide and header: only the low group, clear of the words
        const x = Math.max(size * 0.12, Math.min(W - size * 0.12, sx + (r() - 0.5) * u * 2)), y = base + up * u * (lift + r() * 3);
        if (y < H * y0 - u * 4 || y > H * 1.02) continue;
        const piece = obj(icons[order[i % order.length]], x, y, size * (0.92 + r() * 0.16), tilt(size === L ? 6 : 11));
        if (inFront && main && mode !== 'scatter') front += piece; else back += piece;
      }
    }
    return { back, front, defs };
  }

  /** Draws the theme's scene and motifs. Returns { back, front } HTML, either may be empty. */
  function drawScene(d, g) {
    const { W, H, u, main } = g;
    const r = rng((d.seed || 1) * 3 + (d.index || 0) * 613 + 17);
    const flip = d.layout === 'device-top';
    const ctx = {
      W, H, u, A: d.tone.art, t: d.tone, r, main,
      cx: main ? main.x + main.w / 2 : W / 2,
      cy: main ? Math.min(H * 0.62, main.y + main.h * 0.45) : H * 0.82,
      side: r() < 0.5 ? -1 : 1,
      shadow: `<defs><filter id="scsh" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="${f(u * 0.45)}" stdDeviation="${f(u * 0.8)}" flood-color="#000" flood-opacity="${d.tone.isDark ? 0.45 : 0.2}"/></filter></defs>`,
    };
    const svg = (inner, cls = 'art') => (inner ? `<svg class="${cls}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${inner}</svg>` : '');
    const scene = d.art.scene && SCENES[d.art.scene] ? SCENES[d.art.scene](ctx) : '';
    // Custom art written by the design director for this app: raw SVG in a 100 x 216 box
    // (the canvas scaled so its width is 100), using currentColor-style tokens.
    let custom = '';
    if (d.art.svg) {
      const k = W / 100;
      const body = String(d.art.svg).replaceAll('{a0}', ctx.A[0]).replaceAll('{a1}', ctx.A[1]).replaceAll('{a2}', ctx.A[2]).replaceAll('{a3}', ctx.A[3]).replaceAll('{accent}', d.tone.accent).replaceAll('{accent2}', d.tone.accent2).replaceAll('{bg}', d.tone.bg).replaceAll('{fg}', d.tone.fg);
      custom = `<g transform="scale(${f(k * 100) / 100})">${body}</g>`;
    }
    const m = motifLayer(d, g, r);
    const flipG = (inner) => (flip && inner ? `<g transform="translate(0 ${H}) scale(1 -1)">${inner}</g>` : inner);
    const defs = m.defs ? `<defs>${m.defs}</defs>` : '';
    return { back: svg(defs + flipG(scene) + custom + m.back), front: svg(m.front ? defs.replaceAll('"mot"', '"motf"') + m.front.replaceAll('#mot', '#motf') : '', 'art front') };
  }
  window.drawScene = drawScene;
  window.SCENE_NAMES = Object.keys(SCENES);
})();
