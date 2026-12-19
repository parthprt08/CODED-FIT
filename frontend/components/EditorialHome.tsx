'use client';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useCatalog } from '@/lib/useCatalog';
import { ProductGrid } from '@/components/ecommerce/ProductGrid';
import { SplitText } from '@/components/Motion';
import { HoverVideo } from '@/components/HoverVideo';
import { HeroIntro, IntroProbe } from '@/components/HeroIntro';
import { shopHref } from '@/lib/collections';

// Each panel has its own outfit film (free Pexels clips), played only while hovered.
const FILMS = { left: '/videos/check-suit-rails.mp4', right: '/videos/shirt-mirror.mp4' };
const LEFT: [string, string][] = [['T-shirts', 't-shirts'], ['Hoodies', 'hoodies'], ['Zip Hoodies', 'zip-hoodies'], ['Sweatshirts', 'sweatshirts'], ['Jackets', 'jackets'], ['Windbreakers', 'windbreakers']];
const RIGHT: [string, string][] = [['Tank Tops', 'tank-tops'], ['Long Sleeve', 'long-sleeve'], ['Polo Shirts', 'polo-shirts'], ['Cardigans', 'cardigans'], ['Denim Jackets', 'denim-jackets'], ['Puffer Jackets', 'puffer-jackets']];
const TOOLS: { title: string; body: string; href: string }[] = [
  { title: 'Made to measure', body: 'Choose fabric, collar, cuffs and a monogram. Cut to your saved fit.', href: '/studio?mode=tailoring' },
  { title: 'See it on you in 3D', body: 'One full photo gives you your own 3D body. Then change clothes on it.', href: '/fit' },
  { title: 'Print your own', body: 'Put your own text and artwork on a real garment, front and back, and order it.', href: '/studio' },
  { title: 'Photo try-on', body: 'Preview a piece on your own photo before you buy.', href: '/try-on' }
];
// The one journey the whole store is built around.
const FLOW: [string, string][] = [
  ['Measure once', 'Lay your best shirt flat and measure it, or enter your body numbers.'],
  ['Save your fit', 'It stays on your account. No more guessing S, M or L.'],
  ['Customize', 'Fabric, collar, cuffs, buttons and your initials.'],
  ['Order', 'Cut to your fit and delivered in 7–14 days.'],
  ['Reorder', 'Your next shirt is one click away.']
];

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Splits a word into letters that rise in one after another on load. */
function Letters({ word }: { word: string }) {
  return <>{[...word].map((c, i) => <i key={i} style={{ ['--i' as string]: i }}>{c}</i>)}</>;
}

export default function EditorialHome() {
  const { products, loading, error, retry } = useCatalog();
  const root = useRef<HTMLDivElement>(null);

  // Scroll parallax, banner drift, hero mouse depth (all skipped for reduced motion).
  //
  // Scroll-linked effects done in JavaScript always trail the real scroll by a frame or more in
  // browsers that scroll on their own thread (Safari above all), which reads as lag. So:
  //  - where CSS scroll-driven animations exist, parallax and banner drift are pure CSS, kept in
  //    step with the scroll by the browser (codedfit-theme.css, "Scroll-driven"); no JS here;
  //  - in WebKit without them (older Safari), those effects are left off;
  //  - elsewhere (e.g. Firefox) the JS versions below still run.
  useEffect(() => {
    const el = root.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cssScroll = CSS.supports('animation-timeline: view()');
    const webkit = CSS.supports('font: -apple-system-body') && !CSS.supports('-moz-appearance: none');
    const jsScroll = !cssScroll && !webkit;
    const items = jsScroll ? [...el.querySelectorAll<HTMLElement>('[data-speed]')].map(node => ({ node, speed: Number(node.dataset.speed), cur: 0, start: 0 })) : [];
    const banner = jsScroll ? el.querySelector<HTMLElement>('.banner') : null;
    const bannerImg = banner?.querySelector<HTMLElement>('img') ?? null;

    let vh = innerHeight, bp = 0, ticking = false;
    const bannerTarget = () => { if (!banner) return 0; const r = banner.getBoundingClientRect(); return clamp((vh - r.top) / (vh + r.height), 0, 1); };
    const measure = () => {
      vh = innerHeight;
      items.forEach(it => { const r = it.node.getBoundingClientRect(); it.start = Math.max(0, r.top + scrollY - it.cur + r.height / 2 - vh / 2); });
    };
    // Each frame reads layout first, then writes; writing transforms straight onto the moving
    // elements (no CSS variables) keeps style recalculation to those elements alone.
    const frame = () => {
      const y = scrollY;
      const bt = bannerTarget();
      items.forEach(it => {
        const target = clamp((y - it.start) * it.speed, -120, 120);
        it.cur = lerp(it.cur, target, 0.12);
        it.node.style.transform = `translate3d(0,${it.cur.toFixed(2)}px,0)`;
      });
      bp = lerp(bp, bt, 0.1);
      if (bannerImg) bannerImg.style.transform = `translate3d(0,${(bp * -2.5).toFixed(3)}%,0) scale(1.05)`;
      const settling = Math.abs(bp - bt) > 0.001 || items.some(it => Math.abs(it.cur - clamp((y - it.start) * it.speed, -120, 120)) > 0.05);
      if (settling) requestAnimationFrame(frame); else ticking = false;
    };
    const kick = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
    const onResize = () => { measure(); kick(); };
    const scrollFx = items.length > 0 || !!banner;
    if (scrollFx) {
      addEventListener('scroll', kick, { passive: true });
      addEventListener('resize', onResize);
      measure(); kick();
    }

    // The big marquee only animates while it is on screen.
    const big = el.querySelector<HTMLElement>('.big-marquee');
    const onScreen = new IntersectionObserver(([e]) => big?.classList.toggle('is-off', !e.isIntersecting), { rootMargin: '100px 0px' });
    if (big) onScreen.observe(big);

    // The banner zooms out and its title slides up the first time it comes into view.
    const io = new IntersectionObserver(entries => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.2 });
    el.querySelectorAll('.banner, .category').forEach(n => io.observe(n));

    // Hero pieces drift toward the mouse.
    const hero = el.querySelector<HTMLElement>('.hero2');
    const depth: [HTMLElement, number][] = ([['.hero-chip', 26], ['.script', -18]] as const).map(([s, k]) => [el.querySelector<HTMLElement>(s)!, k] as [HTMLElement, number]).filter(d => d[0]);
    let tx = 0, ty = 0, cx = 0, cy = 0, running = false;
    const heroLoop = () => {
      cx = lerp(cx, tx, 0.08); cy = lerp(cy, ty, 0.08);
      depth.forEach(([n, k]) => { n.style.translate = `${(cx * k).toFixed(2)}px ${(cy * k).toFixed(2)}px`; });
      if (Math.abs(cx - tx) > 0.001 || Math.abs(cy - ty) > 0.001) requestAnimationFrame(heroLoop); else running = false;
    };
    const go = () => { if (!running) { running = true; requestAnimationFrame(heroLoop); } };
    const onHeroMove = (e: PointerEvent) => { if (!hero) return; const r = hero.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width - 0.5; ty = (e.clientY - r.top) / r.height - 0.5; go(); };
    const onHeroLeave = () => { tx = ty = 0; go(); };
    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (fine && hero) { hero.addEventListener('pointermove', onHeroMove); hero.addEventListener('pointerleave', onHeroLeave); }

    return () => {
      removeEventListener('scroll', kick);
      removeEventListener('resize', onResize);
      io.disconnect();
      onScreen.disconnect();
      if (hero) { hero.removeEventListener('pointermove', onHeroMove); hero.removeEventListener('pointerleave', onHeroLeave); }
    };
  }, []);

  return (
    <>
    {/* Outside .ed-home: its transform would make it the containing block for the fixed veil. */}
    <HeroIntro />
    <div className="ed-home" ref={root}>
      <section className="hero2" aria-labelledby="home-title">
        <h1 id="home-title" className="mega" aria-label="Coded Fit"><span aria-hidden="true"><Letters word="Coded" /></span><span aria-hidden="true"><Letters word="Fit" /></span></h1>
        <div className="hero-chip zoom-frame" data-speed="-0.06" style={{ ['--speed' as string]: -0.06 }}><img src="/images/editorial/graphic-tee.jpg" alt="Black tee with a green swoosh print" data-critical="" /></div>
        <div className="meta-row"><span>CF</span><span>Collaboration</span><span>New Collection</span><span>EP. 01</span></div>
        <div className="hero-lower">
          <p className="script" aria-hidden="true">street<br />style</p>
          <div className="hero-main-wrap" data-speed="0.05" style={{ ['--speed' as string]: 0.05 }}>
            <div className="hero-main-media zoom-frame">
              <img className="hero-main" src="/images/editorial/knit-look.jpg" alt="Model in a taupe knit with a matching shoulder bag" fetchPriority="high" data-critical="" />
            </div>
          </div>
          <p className="season" data-speed="-0.04" style={{ ['--speed' as string]: -0.04 }} aria-hidden="true"><span>A/W</span><span>26</span></p>
        </div>
        <div className="hero-foot">
          <span>VOL. 01</span>
          <p>Relaxed silhouettes, soft layers and everyday essentials. Streetwear that reads like a statement and wears like a favourite.</p>
          <Link className="ed-cta magnetic" href="/fit">See it on you in 3D <b>→</b></Link>
          <span>A/W 2026</span>
        </div>
      </section>
      <IntroProbe />

      <div className="big-marquee" aria-hidden="true"><div>
        {[0, 1].map(n => <p key={n}><span>Street style</span><span>✶</span><span>Coded fit</span><span>✶</span><span>A/W 26</span><span>✶</span></p>)}
      </div></div>

      <section className="ed-flow" aria-labelledby="flow-title">
        <div className="ed-flow-head">
          <p className="cf-kicker">How Coded Fit works</p>
          <h2 id="flow-title">Shirts cut to your fit. Measure once, reorder forever.</h2>
        </div>
        <ol className="ed-flow-steps">
          {FLOW.map(([t, b], i) => <li key={t}><span>{String(i + 1).padStart(2, '0')}</span><strong>{t}</strong><p>{b}</p></li>)}
        </ol>
        <div className="ed-flow-ctas">
          <Link className="cf-btn cf-btn-primary" href="/fit">Save my fit <b aria-hidden="true">→</b></Link>
          <Link className="cf-btn cf-btn-secondary" href="/shop">Just browse the shop</Link>
        </div>
      </section>

      <section className="banner" aria-label="New Beginning">
        <img src="/images/editorial/hero.jpg" alt="Model wearing a stone-grey tracksuit" />
        <p className="banner-title" data-fit="0.5" data-fit-max="200" aria-label="New Beginning"><span aria-hidden="true">New</span><span aria-hidden="true">Beginning</span></p>
        <Link className="banner-cta magnetic" href="/shop">Shop the look <b>→</b></Link>
      </section>

      <section className="categories" id="looks" aria-label="Clothing categories">
        <HoverVideo src={FILMS.left} className="category">
          <img src="/images/editorial/tshirt-look.jpg" alt="Back view of a printed white tee with beige trousers" loading="lazy" />
          <ul className="category-list">{LEFT.map(([l, s]) => <li key={s}><Link href={shopHref(s)}>{l}</Link></li>)}</ul>
        </HoverVideo>
        <HoverVideo src={FILMS.right} className="category">
          <img src="/images/editorial/knit-look.jpg" alt="Model in a taupe knit with a matching shoulder bag" loading="lazy" />
          <ul className="category-list right">{RIGHT.map(([l, s]) => <li key={s}><Link href={shopHref(s)}>{l}</Link></li>)}</ul>
        </HoverVideo>
      </section>

      <section className="collection" id="collection" aria-labelledby="collection-title">
        <div className="section-heading" data-reveal="0">
          <h2 id="collection-title" className="split" data-fit="1" aria-label="Collections"><SplitText text="Collections" /></h2>
          <Link className="ed-underline" href="/shop">View All</Link>
        </div>
        {loading ? (
          <div className="ed-skeletons" role="status" aria-label="Loading the collection">{Array.from({ length: 4 }, (_, i) => <div key={i} />)}</div>
        ) : error ? (
          <div className="ed-message" role="alert"><h3>The collection didn’t load</h3><p>We couldn’t reach the shop. Check your connection and try again.</p><button className="cf-btn cf-btn-dark" onClick={retry}>Try again</button></div>
        ) : (
          <ProductGrid products={products.slice(0, 8)} columns={4} />
        )}
      </section>

      <section className="ed-tools-sec" aria-labelledby="tools-title">
        <div className="section-heading" data-reveal="100">
          <h2 id="tools-title" className="split" data-fit="1" aria-label="Make it yours"><SplitText text="Make it yours" /></h2>
        </div>
        <div className="ed-tool-list">
          {TOOLS.map((t, i) => <Link key={t.title} href={t.href} data-reveal={i * 80}><strong>{t.title}</strong><span>{t.body}</span><em aria-hidden="true"><ArrowUpRight size={22} /></em></Link>)}
        </div>
      </section>
    </div>
    </>
  );
}
