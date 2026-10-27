/**
 * Minimal color math for WCAG 2.1 contrast checking.
 * Supports hex (#rgb, #rgba, #rrggbb, #rrggbbaa), rgb()/rgba(), color(srgb …) and a few keywords.
 */

export interface RGBA {
  r: number;
  g: number;
  b: number;
  a: number;
}

const KEYWORDS: Record<string, RGBA> = {
  white: { r: 255, g: 255, b: 255, a: 1 },
  black: { r: 0, g: 0, b: 0, a: 1 },
  transparent: { r: 0, g: 0, b: 0, a: 0 },
};

export function parseColor(value: string): RGBA | null {
  const v = value.trim().toLowerCase();
  if (KEYWORDS[v]) {
    return { ...KEYWORDS[v] };
  }

  const hex = v.match(/^#([0-9a-f]{3,8})$/);
  if (hex) {
    const h = hex[1];
    if (h.length === 3 || h.length === 4) {
      const [r, g, b, a] = h.split('').map((c) => parseInt(c + c, 16));
      return { r, g, b, a: h.length === 4 ? a / 255 : 1 };
    }
    if (h.length === 6 || h.length === 8) {
      const r = parseInt(h.slice(0, 2), 16);
      const g = parseInt(h.slice(2, 4), 16);
      const b = parseInt(h.slice(4, 6), 16);
      const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
      return { r, g, b, a };
    }
    return null;
  }

  const rgb = v.match(
    /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/,
  );
  if (rgb) {
    return {
      r: Number(rgb[1]),
      g: Number(rgb[2]),
      b: Number(rgb[3]),
      a: rgb[4] === undefined ? 1 : Number(rgb[4]),
    };
  }

  // Computed styles report color-mix() results in this form.
  const srgb = v.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*(?:\/\s*([\d.]+)\s*)?\)$/);
  if (srgb) {
    return {
      r: Number(srgb[1]) * 255,
      g: Number(srgb[2]) * 255,
      b: Number(srgb[3]) * 255,
      a: srgb[4] === undefined ? 1 : Number(srgb[4]),
    };
  }

  return null;
}

/** Composite a (possibly transparent) foreground over an opaque background. */
export function compositeOver(fg: RGBA, bg: RGBA): RGBA {
  if (fg.a >= 1) {
    return fg;
  }
  const a = fg.a;
  return {
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
    a: 1,
  };
}

/**
 * `color-mix(in srgb, a pa%, b pb%)` per CSS Color 5: premultiplied alpha, a
 * percentage sum below 100 scales the alpha, 0% + 0% is transparent.
 */
export function mixSrgb(a: RGBA, pa: number | null, b: RGBA, pb: number | null): RGBA | null {
  const p1 = pa ?? (pb === null ? 50 : 100 - pb);
  const p2 = pb ?? 100 - p1;
  const sum = p1 + p2;
  if (![p1, p2].every((p) => Number.isFinite(p) && p >= 0 && p <= 100)) return null;
  if (sum === 0) return { r: 0, g: 0, b: 0, a: 0 };
  const w = p1 / sum;
  const alpha = a.a * w + b.a * (1 - w);
  const channelMix = (x: number, y: number) =>
    alpha === 0 ? 0 : (x * a.a * w + y * b.a * (1 - w)) / alpha;
  return {
    r: channelMix(a.r, b.r),
    g: channelMix(a.g, b.g),
    b: channelMix(a.b, b.b),
    a: alpha * Math.min(sum / 100, 1),
  };
}

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(c: RGBA): number {
  return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
}

/** WCAG 2.1 contrast ratio between two opaque colors. */
export function contrastRatio(a: RGBA, b: RGBA): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [lighter, darker] = la >= lb ? [la, lb] : [lb, la];
  return (lighter + 0.05) / (darker + 0.05);
}

export function formatRgba(c: RGBA): string {
  const to = (n: number) => Math.round(n).toString(16).padStart(2, '0');
  return `#${to(c.r)}${to(c.g)}${to(c.b)}`;
}
