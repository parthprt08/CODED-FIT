'use client';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/**
 * A progressive blur: content passing under this band goes gradually soft, sharpest at the inner
 * edge, softest at the outer edge, instead of meeting a hard line.
 *
 * Built from four stacked layers, each a backdrop blur of growing radius masked to an overlapping
 * band (the usual way to fake a variable-radius blur, which CSS has no single property for).
 * Purely decorative: aria-hidden, never takes pointer events. Styles: codedfit-theme.css,
 * "Progressive blur". Turned off for prefers-reduced-transparency; where backdrop-filter is
 * unsupported only the soft fade remains.
 *
 * The fade follows what is underneath: over dark content (the footer, a dark photo, an overlay)
 * the band takes an ink tint instead of a paper one, crossfading between the two. See useTone.
 *
 * edge="top": under the header, blurriest against the header.
 * edge="bottom": fixed along the bottom of the screen, blurriest at the screen edge.
 */
export function ProgressiveBlur({ edge }: { edge: 'top' | 'bottom' }) {
  const band = useRef<HTMLDivElement>(null);
  useTone(band);
  return (
    <div ref={band} className={`pblur pblur-${edge}`} aria-hidden="true">
      <i /><i /><i /><i />
    </div>
  );
}

// ───────── Tone detection ─────────
// A few points across the band are hit-tested (elementsFromPoint skips the band itself, which has
// pointer-events: none). For each, the first content element that paints something decides:
//   - an explicit data-tone="dark" | "light" on it or an ancestor;
//   - an <img>: brightness of the rows of the picture actually under the band, from a 24px copy
//     computed once per picture and cached (needs CORS; same-origin and Unsplash pictures have it);
//   - otherwise its background colour; translucent ones are blended over what lies beneath.
// Floating UI (help pill, header, the bands) is skipped. Runs at most every 150ms while scrolling
// and once when scrolling stops: a handful of hit tests, never per-frame work.

const DARK_BELOW = 0.38; // switch to dark under this brightness…
const LIGHT_ABOVE = 0.48; // …and back to light only above this one (no flicker on mid tones)
const SKIP = '.help-pill, .ed-header, .pblur, [data-tone-ignore]';

const luminance = (r: number, g: number, b: number) => {
  const f = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  // Perceived lightness (CIE L*, 0–1) rather than raw luminance, so the thresholds read naturally.
  const y = 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  return (y <= 216 / 24389 ? y * 24389 / 27 : 116 * Math.cbrt(y) - 16) / 100;
};

// Per-picture row brightness (24 rows, top to bottom), or null when it cannot be read.
const rows = new Map<string, number[] | null | Promise<void>>();
function pictureRows(src: string, onReady: () => void): number[] | null | undefined {
  const hit = rows.get(src);
  if (hit instanceof Promise) return undefined;
  if (hit !== undefined) return hit;
  let small = src;
  try {
    const u = new URL(src, location.href);
    if (u.hostname === 'images.unsplash.com') { u.searchParams.set('w', '24'); small = u.href; }
    else if (u.origin !== location.origin) { rows.set(src, null); return null; }
  } catch { rows.set(src, null); return null; }
  const job = new Promise<void>(done => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.decoding = 'async';
    im.onload = () => {
      try {
        const H = 24, W = Math.max(1, Math.round(H * (im.naturalWidth / im.naturalHeight || 1)));
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        const g = c.getContext('2d', { willReadFrequently: true })!;
        g.drawImage(im, 0, 0, W, H);
        const d = g.getImageData(0, 0, W, H).data, out: number[] = [];
        for (let y = 0; y < H; y++) { let s = 0; for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; s += luminance(d[i], d[i + 1], d[i + 2]); } out.push(s / W); }
        rows.set(src, out);
      } catch { rows.set(src, null); }
      done(); onReady();
    };
    im.onerror = () => { rows.set(src, null); done(); };
    im.src = small;
  });
  rows.set(src, job);
  return undefined;
}

function toneAt(x: number, y: number, bandTop: number, bandBottom: number, retry: () => void): number | null {
  // Translucent backgrounds on the way down are blended over whatever opaque thing lies beneath.
  const veils: [number, number][] = [];
  const blend = (base: number) => veils.reduceRight((l, [v, a]) => l * (1 - a) + v * a, base);
  for (const el of document.elementsFromPoint(x, y)) {
    if (!(el instanceof HTMLElement) || el.closest(SKIP)) continue;
    const forced = el.closest<HTMLElement>('[data-tone]')?.dataset.tone;
    if (forced === 'dark') return blend(0.1);
    if (forced === 'light') return blend(0.95);
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.opacity === '0') continue;
    if (el instanceof HTMLImageElement && el.currentSrc) {
      const r = el.getBoundingClientRect();
      const data = pictureRows(el.currentSrc, retry);
      if (data === undefined) return null; // still measuring: decide on the next pass
      if (data && r.height > 0) {
        const a = Math.max(0, Math.floor(((bandTop - r.top) / r.height) * data.length));
        const b = Math.min(data.length - 1, Math.ceil(((bandBottom - r.top) / r.height) * data.length));
        if (b >= a) { let s = 0; for (let i = a; i <= b; i++) s += data[i]; return blend(s / (b - a + 1)); }
      }
      continue;
    }
    const m = cs.backgroundColor.match(/[\d.]+/g);
    if (m && m.length >= 3) {
      const a = m.length < 4 ? 1 : Number(m[3]);
      if (a > 0.95) return blend(luminance(+m[0], +m[1], +m[2]));
      if (a > 0.04) veils.push([luminance(+m[0], +m[1], +m[2]), a]);
    }
  }
  return blend(0.98); // nothing opaque painted: the paper page background
}

function useTone(band: React.RefObject<HTMLDivElement | null>) {
  const pathname = usePathname();
  useEffect(() => {
    const el = band.current;
    if (!el) return;
    let dark = false, last = 0, timer = 0, raf = 0;
    const measure = () => {
      raf = 0; last = performance.now();
      const r = el.getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= innerHeight || getComputedStyle(el).opacity === '0') return;
      const y = r.top + r.height / 2, vals: number[] = [];
      for (const f of [0.08, 0.3, 0.5, 0.7, 0.92]) {
        const v = toneAt(innerWidth * f, y, r.top, r.bottom, schedule);
        if (v !== null) vals.push(v);
      }
      if (!vals.length) return;
      const L = vals.reduce((a, b) => a + b, 0) / vals.length;
      const next = dark ? L < LIGHT_ABOVE : L < DARK_BELOW;
      if (next !== dark) { dark = next; el.classList.toggle('is-dark', dark); }
    };
    function schedule() { if (!raf) raf = requestAnimationFrame(measure); }
    const onScroll = () => {
      clearTimeout(timer);
      if (performance.now() - last > 150) schedule();
      timer = window.setTimeout(schedule, 160); // trailing pass once scrolling settles
    };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    const settle = window.setTimeout(schedule, 350); // after a navigation renders
    schedule();
    return () => {
      removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll);
      clearTimeout(timer); clearTimeout(settle); cancelAnimationFrame(raf);
    };
  }, [band, pathname]);
}
