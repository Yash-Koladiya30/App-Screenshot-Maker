// Colour maths shared by theme extraction and the renderer.

export function parseHex(hex) {
  let h = String(hex).trim().replace(/^#/, '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (h.length === 8) h = h.slice(0, 6);
  if (!/^[0-9a-fA-F]{6}$/.test(h)) throw new Error(`bad colour: ${hex}`);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

export const toHex = ([r, g, b]) =>
  '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();

export function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

export function hslToRgb([h, s, l]) {
  h = (((h % 360) + 360) % 360) / 360;
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => {
    t = (t + 1) % 1;
    return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
  };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}

export function luminance(rgb) {
  const [r, g, b] = rgb.map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Move lightness of `fg` away from `bg` until the WCAG ratio is met. */
export function ensureContrast(fg, bg, ratio) {
  if (contrast(fg, bg) >= ratio) return fg;
  const [h, s, l] = rgbToHsl(fg);
  const dir = luminance(bg) > 0.4 ? -1 : 1;
  for (let i = 1; i <= 50; i++) {
    const c = hslToRgb([h, s, Math.max(0, Math.min(1, l + dir * i * 0.02))]);
    if (contrast(c, bg) >= ratio) return c;
  }
  return dir < 0 ? [0, 0, 0] : [255, 255, 255];
}

const rgba = (c, a) => `rgba(${c.map((v) => Math.round(v)).join(',')},${a})`;

/**
 * Build the four slide tones from one brand colour.
 * `ink` and `paper` can be overridden; otherwise they are neutrals tinted by the brand hue.
 */
export function buildTones({ brand, ink, paper }) {
  const B = parseHex(brand);
  const [h, s] = rgbToHsl(B);
  const neutral = s < 0.08;
  const INK = ink ? parseHex(ink) : hslToRgb([h, neutral ? 0 : 0.14, 0.055]);
  const PAPER = paper ? parseHex(paper) : [255, 255, 255];
  const TINT = hslToRgb([h, neutral ? 0 : Math.min(0.55, s), 0.955]);
  const WHITE = [255, 255, 255];
  const onBrand = contrast(B, INK) >= contrast(B, WHITE) ? INK : WHITE;
  const other = onBrand === INK ? WHITE : INK;
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const tone = (bg, fg, accent, mutedA) => {
    // Art colours sit between the background and the accent, so shapes belong to the brand
    // without competing with the screen. On a brand background they step toward the text colour.
    const pull = contrast(accent, bg) < 1.6 ? fg : accent;
    const [ah, as, al] = rgbToHsl(accent);
    const second = ensureContrast(hslToRgb([ah + 32, Math.min(1, as * 0.95), al]), bg, 1.6);
    return {
      bg: toHex(bg), fg: toHex(fg), accent: toHex(accent), muted: rgba(fg, mutedA),
      line: rgba(fg, 0.1), chip: rgba(fg, 0.08), isDark: luminance(bg) < 0.25,
      art: [0.1, 0.2, 0.34, 0.52].map((t) => toHex(mix(bg, pull, t))), accent2: toHex(second),
    };
  };
  return {
    dark: { ...tone(INK, WHITE, ensureContrast(B, INK, 4.5), 0.68), glow: rgba(B, 0.22) },
    light: { ...tone(PAPER, INK, ensureContrast(B, PAPER, 3), 0.64), glow: rgba(B, 0.2) },
    tint: { ...tone(TINT, INK, ensureContrast(B, TINT, 3), 0.64), glow: rgba(B, 0.22) },
    brand: {
      ...tone(B, onBrand, contrast(other, B) >= 3 ? other : onBrand, 0.74),
      glow: rgba(onBrand === INK ? WHITE : INK, onBrand === INK ? 0.3 : 0.16),
    },
  };
}

/**
 * A tone for a slide that has its own background colour (`slide.color`), for sets where each
 * image has a different colour. Text is ink or white by contrast, the accent is still the brand
 * colour, and art is drawn in deeper shades of the background's own hue (tone on tone).
 */
export function customTone({ brand, ink }, hex) {
  const B = parseHex(brand), C = parseHex(hex);
  const [bh, bs] = rgbToHsl(B), [h, s, l] = rgbToHsl(C);
  const INK = ink ? parseHex(ink) : hslToRgb([bh, bs < 0.08 ? 0 : 0.14, 0.055]);
  const WHITE = [255, 255, 255];
  const fg = contrast(C, INK) >= contrast(C, WHITE) ? INK : WHITE;
  const dark = fg === WHITE;
  const accent = ensureContrast(B, C, 3);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  // Deeper (or, on a dark colour, lighter) shade of the same hue.
  const pull = hslToRgb([h, Math.min(1, Math.max(s, 0.45)), dark ? Math.min(0.9, l + 0.34) : Math.max(0.3, l - 0.34)]);
  const edge = ensureContrast(hslToRgb([h, Math.min(1, Math.max(s, 0.6)), dark ? 0.7 : 0.5]), C, 1.8);
  const [ah, as, al] = rgbToHsl(accent);
  const second = ensureContrast(hslToRgb([ah + 32, Math.min(1, as * 0.95), al]), C, 1.6);
  return {
    bg: toHex(C), fg: toHex(fg), accent: toHex(accent), muted: rgba(fg, dark ? 0.74 : 0.7),
    line: rgba(fg, 0.1), chip: rgba(fg, 0.08), isDark: luminance(C) < 0.25,
    art: [0.16, 0.3, 0.46, 0.64].map((k) => toHex(mix(C, pull, k))), accent2: toHex(second),
    edge: toHex(edge), glow: rgba(dark ? WHITE : B, dark ? 0.16 : 0.2), custom: true,
  };
}
