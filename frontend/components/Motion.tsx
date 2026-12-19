'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Site-wide motion from the storefront design:
 * scroll progress bar, magnetic buttons, scroll reveals
 * (cards stagger in rows of four, headings rise letter by letter) and
 * headings that size themselves to fill their column.
 * Everything except heading sizing is skipped when reduced motion is requested.
 */
export function Motion() {
  const pathname = usePathname();

  // Headings marked data-fit fill their container's width, whatever font loads.
  useEffect(() => {
    const fit = () => {
      document.querySelectorAll<HTMLElement>('[data-fit]').forEach(el => {
        const share = Number(el.dataset.fit) || 1;
        const max = Number(el.dataset.fitMax) || 260;
        const parent = el.parentElement;
        if (!parent) return;
        const cs = getComputedStyle(parent);
        const avail = (parent.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) * share;
        const prev = { w: el.style.width, m: el.style.maxWidth };
        el.style.width = 'max-content';
        el.style.maxWidth = 'none';
        el.style.fontSize = '100px';
        const natural = el.getBoundingClientRect().width;
        el.style.width = prev.w;
        el.style.maxWidth = prev.m;
        if (natural) el.style.fontSize = `${Math.max(28, Math.min(max, (100 * (avail - 2)) / natural)).toFixed(1)}px`;
        else el.style.fontSize = '';
      });
    };
    fit();
    const t = setTimeout(fit, 300);
    addEventListener('resize', fit);
    document.fonts?.ready.then(fit);
    return () => { clearTimeout(t); removeEventListener('resize', fit); };
  }, [pathname]);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const root = document.documentElement;
    root.classList.add('dyn');

    // 1. Scroll progress bar
    const bar = document.createElement('div');
    bar.className = 'scroll-bar';
    bar.setAttribute('aria-hidden', 'true');
    document.body.append(bar);
    // The page height is read in the scroll event, before any frame writes styles, so reading it
    // never forces a style/layout pass; the frame only writes the bar's transform.
    let sp = 0, max = 0, barTicking = false;
    const barFrame = () => {
      const target = max > 0 ? scrollY / max : 0;
      sp += (target - sp) * 0.2;
      bar.style.transform = `scaleX(${sp.toFixed(4)})`;
      if (Math.abs(target - sp) > 0.0005) requestAnimationFrame(barFrame); else barTicking = false;
    };
    const onScroll = () => { max = root.scrollHeight - innerHeight; if (!barTicking) { barTicking = true; requestAnimationFrame(barFrame); } };
    // Where CSS scroll-driven animations exist the bar is pure CSS, in step with the scroll itself.
    if (!CSS.supports('animation-timeline: scroll()')) addEventListener('scroll', onScroll, { passive: true });

    // 2. Reveals: cards, headings split into letters, anything marked data-reveal
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target as HTMLElement;
      el.classList.add(el.classList.contains('split') ? 'go' : 'in');
      io.unobserve(el);
      // After the entrance, hover effects should respond at once.
      if (el.classList.contains('reveal')) setTimeout(() => el.style.setProperty('--d', '0ms'), 1300);
    }), { threshold: 0.12, rootMargin: '0px 0px -4% 0px' });
    const seen = new WeakSet<Element>();
    const scan = () => {
      document.querySelectorAll('.cf-product-card, [data-reveal], .split').forEach(el => {
        if (seen.has(el)) return;
        seen.add(el);
        if (el.classList.contains('cf-product-card')) {
          const i = el.parentElement ? [...el.parentElement.children].indexOf(el) : 0;
          (el as HTMLElement).style.setProperty('--d', `${(i % 4) * 80}ms`);
          el.classList.add('reveal');
        } else if (el.hasAttribute('data-reveal')) {
          el.classList.add('reveal');
          (el as HTMLElement).style.setProperty('--d', `${Number((el as HTMLElement).dataset.reveal) || 0}ms`);
        }
        io.observe(el);
      });
    };
    scan();
    const mo = new MutationObserver(() => scan());
    mo.observe(document.body, { childList: true, subtree: true });

    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
    const cleanups: (() => void)[] = [];

    if (fine) {
      // 3. Magnetic buttons: at most once per frame, all reads first, then only changed writes
      //    (reading a rect right after writing a style forces a layout per button).
      let px = 0, py = 0, magnetQueued = false, magnetRaf = 0;
      const magnetFrame = () => {
        magnetQueued = false;
        const els = [...document.querySelectorAll<HTMLElement>('.magnetic')];
        const rects = els.map(el => el.getBoundingClientRect());
        els.forEach((el, i) => {
          const r = rects[i];
          const dx = px - (r.left + r.width / 2), dy = py - (r.top + r.height / 2);
          const near = Math.hypot(dx, dy) < Math.max(r.width, r.height) * 0.9;
          const mx = near ? `${(dx * 0.25).toFixed(1)}px` : '0px', my = near ? `${(dy * 0.35).toFixed(1)}px` : '0px';
          if (el.style.getPropertyValue('--mx') !== mx) el.style.setProperty('--mx', mx);
          if (el.style.getPropertyValue('--my') !== my) el.style.setProperty('--my', my);
        });
      };
      const onMagnet = (e: PointerEvent) => {
        px = e.clientX; py = e.clientY;
        if (!magnetQueued) { magnetQueued = true; magnetRaf = requestAnimationFrame(magnetFrame); }
      };
      document.addEventListener('pointermove', onMagnet, { passive: true });
      cleanups.push(() => { document.removeEventListener('pointermove', onMagnet); cancelAnimationFrame(magnetRaf); });
    }

    return () => {
      removeEventListener('scroll', onScroll);
      io.disconnect();
      mo.disconnect();
      bar.remove();
      cleanups.forEach(fn => fn());
      root.classList.remove('dyn');
    };
  }, []);

  return null;
}

/** Text whose letters rise into place one after another when it scrolls into view. */
export function SplitText({ text }: { text: string }) {
  return <>{[...text].map((ch, i) => <i key={i} aria-hidden="true" style={{ ['--i' as string]: i }}>{ch === ' ' ? ' ' : ch}</i>)}</>;
}
