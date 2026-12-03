// Minimal PNG reader/writer on top of node:zlib. No dependencies.
// Used to read image sizes, sample colours, and write opaque (no alpha) PNGs,
// which both stores require for listing images.
import zlib from 'node:zlib';
import fs from 'node:fs';

const SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

export function readHeader(file) {
  const fd = fs.openSync(file, 'r');
  const b = Buffer.alloc(33);
  fs.readSync(fd, b, 0, 33, 0);
  fs.closeSync(fd);
  if (!b.subarray(0, 8).equals(SIG)) {
    const jpg = b[0] === 0xff && b[1] === 0xd8;
    return jpg ? jpegSize(file) : null;
  }
  return {
    format: 'png',
    width: b.readUInt32BE(16),
    height: b.readUInt32BE(20),
    bitDepth: b[24],
    colorType: b[25],
    alpha: b[25] === 4 || b[25] === 6,
    interlaced: b[28] === 1,
  };
}

function jpegSize(file) {
  const b = fs.readFileSync(file);
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      return { format: 'jpeg', width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5), alpha: false };
    }
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}

function chunks(buf) {
  const out = [];
  let o = 8;
  while (o < buf.length) {
    const len = buf.readUInt32BE(o);
    const type = buf.toString('latin1', o + 4, o + 8);
    out.push({ type, data: buf.subarray(o + 8, o + 8 + len) });
    o += 12 + len;
  }
  return out;
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

/** Decode to 8-bit RGBA. Throws on interlaced or exotic files. */
export function decode(input) {
  const buf = Buffer.isBuffer(input) ? input : fs.readFileSync(input);
  if (!buf.subarray(0, 8).equals(SIG)) throw new Error('not a PNG');
  const cs = chunks(buf);
  const ih = cs.find((c) => c.type === 'IHDR').data;
  const width = ih.readUInt32BE(0), height = ih.readUInt32BE(4);
  const depth = ih[8], ct = ih[9];
  if (ih[12] === 1) throw new Error('interlaced PNG not supported');
  if (depth !== 8 && depth !== 16) throw new Error(`bit depth ${depth} not supported`);
  const plte = cs.find((c) => c.type === 'PLTE')?.data;
  const trns = cs.find((c) => c.type === 'tRNS')?.data;
  const raw = zlib.inflateSync(Buffer.concat(cs.filter((c) => c.type === 'IDAT').map((c) => c.data)));
  const bps = depth / 8;
  const ch = CHANNELS[ct];
  const bpp = ch * bps;
  const stride = width * bpp;
  const px = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1;
    const dst = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[dst + x - bpp] : 0;
      const b = y > 0 ? px[dst + x - stride] : 0;
      const c = x >= bpp && y > 0 ? px[dst + x - stride - bpp] : 0;
      const v = raw[src + x];
      px[dst + x] = (f === 0 ? v : f === 1 ? v + a : f === 2 ? v + b : f === 3 ? v + ((a + b) >> 1) : v + paeth(a, b, c)) & 255;
    }
  }
  const rgba = Buffer.alloc(width * height * 4);
  let hasAlpha = false;
  for (let i = 0, n = width * height; i < n; i++) {
    const s = i * bpp;
    let r, g, b, a = 255;
    if (ct === 3) {
      const k = px[s];
      r = plte[k * 3]; g = plte[k * 3 + 1]; b = plte[k * 3 + 2];
      if (trns && k < trns.length) a = trns[k];
    } else if (ct === 0 || ct === 4) {
      r = g = b = px[s];
      if (ct === 4) a = px[s + bps];
    } else {
      r = px[s]; g = px[s + bps]; b = px[s + 2 * bps];
      if (ct === 6) a = px[s + 3 * bps];
    }
    if (a !== 255) hasAlpha = true;
    rgba[i * 4] = r; rgba[i * 4 + 1] = g; rgba[i * 4 + 2] = b; rgba[i * 4 + 3] = a;
  }
  return { width, height, data: rgba, hasAlpha };
}

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function chunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'latin1');
  let c = 0xffffffff;
  for (let i = 4; i < 8; i++) c = CRC[(c ^ head[i]) & 255] ^ (c >>> 8);
  for (let i = 0; i < data.length; i++) c = CRC[(c ^ data[i]) & 255] ^ (c >>> 8);
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE((c ^ 0xffffffff) >>> 0, 0);
  return Buffer.concat([head, data, tail]);
}

/** Encode RGBA pixels as an opaque 24-bit PNG. Alpha is flattened onto `matte`. */
export function encodeRGB({ width, height, data }, matte = [255, 255, 255]) {
  const stride = width * 3;
  const raw = Buffer.alloc((stride + 1) * height);
  const cur = Buffer.alloc(stride);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const s = (y * width + x) * 4, a = data[s + 3];
      if (a === 255) {
        cur[x * 3] = data[s]; cur[x * 3 + 1] = data[s + 1]; cur[x * 3 + 2] = data[s + 2];
      } else {
        const k = a / 255;
        cur[x * 3] = Math.round(data[s] * k + matte[0] * (1 - k));
        cur[x * 3 + 1] = Math.round(data[s + 1] * k + matte[1] * (1 - k));
        cur[x * 3 + 2] = Math.round(data[s + 2] * k + matte[2] * (1 - k));
      }
    }
    // Pick Sub or Up per row by the smaller absolute sum: cheap and close to optimal for UI art.
    let sub = 0, up = 0;
    for (let x = 0; x < stride; x++) {
      const a = x >= 3 ? cur[x - 3] : 0;
      const ds = (cur[x] - a) & 255, du = (cur[x] - prev[x]) & 255;
      sub += ds < 128 ? ds : 256 - ds;
      up += du < 128 ? du : 256 - du;
    }
    const o = y * (stride + 1);
    raw[o] = sub <= up ? 1 : 2;
    for (let x = 0; x < stride; x++) {
      raw[o + 1 + x] = (cur[x] - (sub <= up ? (x >= 3 ? cur[x - 3] : 0) : prev[x])) & 255;
    }
    cur.copy(prev);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([SIG, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 7 })), chunk('IEND', Buffer.alloc(0))]);
}

/** Return a PNG buffer guaranteed to have no alpha channel. */
export function opaque(pngBuffer, matte) {
  if (pngBuffer[25] !== 4 && pngBuffer[25] !== 6 && pngBuffer[25] !== 3) return pngBuffer;
  return encodeRGB(decode(pngBuffer), matte);
}
