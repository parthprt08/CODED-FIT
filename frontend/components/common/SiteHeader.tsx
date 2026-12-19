'use client';
import Link from 'next/link';
import { Logo } from './Logo';
import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Search, X, Heart, User, ShoppingBag, ArrowUpRight, ChevronDown, Package, MapPin, LogOut } from 'lucide-react';
import { useCartStore } from '@/store/cartStore';
import { useAuthStore } from '@/store/authStore';
import { useCatalog } from '@/lib/useCatalog';
import { COLLECTIONS, collectionName, shopHref, inr } from '@/lib/collections';
import { ProgressiveBlur } from '@/components/ProgressiveBlur';

type Item = { label: string; href: string; text?: string };
/** The main navigation. `at` are the pages that belong to an entry, so it stays marked there. */
const NAV: { label: string; href: string; at: string[]; menu?: Item[] }[] = [
  {
    label: 'Shop', href: '/shop', at: ['/shop', '/product'],
    menu: ['all', 't-shirts', 'hoodies', 'sweatshirts', 'jackets', 'polo-shirts', 'cardigans', 'tank-tops'].map(slug => ({ label: collectionName(slug), href: shopHref(slug) }))
  },
  { label: 'Collections', href: '/#collection', at: [] },
  { label: 'New Beginning', href: '/#looks', at: [] },
  {
    label: 'Customize', href: '/studio', at: ['/studio', '/bespoke'],
    menu: [
      { label: 'Print your own', href: '/studio', text: 'Your words, art or photo on a T-shirt, sweatshirt or hoodie' },
      { label: 'Design from scratch', href: '/studio?mode=design', text: 'A shirt, kurta, hoodie or jacket, part by part, the way you want it' },
      { label: 'Made to measure', href: '/studio?mode=tailoring', text: 'Pick the cloth and colour, cut to your measurements' }
    ]
  },
  {
    label: 'My fit', href: '/fit', at: ['/fit', '/visualizer', '/try-on'],
    menu: [
      { label: 'Try on clothes', href: '/fit', text: 'See our pieces on your own 3D body' },
      { label: 'Find my size', href: '/fit?tab=size', text: 'The right size for each kind of garment' },
      { label: 'My 3D body', href: '/visualizer', text: 'Your body, height, weight and measurements' },
      { label: 'Photo try-on', href: '/try-on', text: 'One piece on one photo' }
    ]
  }
];
const HELP: [string, string][] = [['About', '#about'], ['FAQ', '#faq'], ['Track an order', '/account?tab=orders']];
const MENU: [string, string][] = [['T-shirts', '/shop?category=t-shirts'], ['Sweatshirts', '/shop?category=sweatshirts'], ['Hoodies', '/shop?category=hoodies'], ['All clothing', '/shop']];
const TICKER = ['Free standard shipping over ₹1,999', 'Use code CODED10 for 10% off', 'See it on your own 3D body in My fit', 'Print your own in Customize', 'Made to measure from your own measurements'];

export function SiteHeader() {
  const { items, openDrawer } = useCartStore();
  const { user, openLoginModal, logout } = useAuthStore();
  const { products } = useCatalog();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const searchRef = useRef<HTMLInputElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const indRef = useRef<HTMLSpanElement>(null);
  const count = items.reduce((n, i) => n + i.qty, 0);
  const saved = user?.wishlist?.length || 0;

  const hits = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products.filter(p => [p.name, ...p.colors.map(c => c.name), ...p.categories].join(' ').toLowerCase().includes(q)).slice(0, 6);
  }, [query, products]);

  const activeHref = NAV.find(n => n.at.some(p => pathname === p || pathname.startsWith(`${p}/`)))?.href || '';

  // Escape or a click closes the open submenu until the pointer or the focus comes back to it.
  const [shut, setShut] = useState(false);

  // Sliding red indicator under the hovered (or current) link.
  const placeIndicator = (link: HTMLElement | null) => {
    const ind = indRef.current;
    if (!ind) return;
    ind.style.opacity = link ? '1' : '0';
    if (link) { const box = link.parentElement as HTMLElement; ind.style.setProperty('--x', `${box.offsetLeft}px`); ind.style.setProperty('--w', `${box.offsetWidth}px`); }
  };
  const currentLink = () => (activeHref ? navRef.current?.querySelector<HTMLElement>(`.ed-nav-item > a[href="${activeHref}"]`) || null : null);

  const topLink = (el: EventTarget) => (el as HTMLElement).closest('.ed-nav-item')?.querySelector<HTMLElement>(':scope > a') || null;

  useEffect(() => { setMenuOpen(false); setSearchOpen(false); setQuery(''); }, [pathname]);
  useEffect(() => {
    const t = setTimeout(() => placeIndicator(currentLink()), 60);
    const onResize = () => placeIndicator(currentLink());
    addEventListener('resize', onResize);
    document.fonts?.ready.then(onResize);
    return () => { clearTimeout(t); removeEventListener('resize', onResize); };
  }, [activeHref]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (searchOpen) setTimeout(() => searchRef.current?.focus(), 0); }, [searchOpen]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setMenuOpen(false); setSearchOpen(false); setShut(true); }
      if (e.key === '/' && !(e.target as HTMLElement)?.closest('input,textarea,select,[contenteditable]')) { e.preventDefault(); setSearchOpen(true); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
  // The ticker strip scrolls away with the page: stop its animation while it is off screen.
  useEffect(() => {
    const t = document.querySelector<HTMLElement>('.ed-ticker');
    if (!t) return;
    const io = new IntersectionObserver(([e]) => t.classList.toggle('is-off', !e.isIntersecting));
    io.observe(t);
    return () => io.disconnect();
  }, []);

  // Hide while scrolling down through content, come back on scroll up. A small dead zone (travel
  // must add up in one direction) stops the header flickering on trackpad jitter and momentum ends.
  useEffect(() => {
    let last = scrollY, travel = 0;
    const onScroll = () => {
      const y = scrollY, dy = y - last;
      last = y;
      setScrolled(y > 8);
      if (y <= 220) { travel = 0; setHidden(false); return; }
      travel = Math.sign(dy) === Math.sign(travel) ? travel + dy : dy;
      if (travel > 24) setHidden(true);
      else if (travel < -12) setHidden(false);
    };
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, []);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/shop?search=${encodeURIComponent(q)}` : '/shop');
    setSearchOpen(false);
    setMenuOpen(false);
  };
  const close = () => setMenuOpen(false);
  const busy = menuOpen || searchOpen;

  const results = (
    <div className="ed-hits">
      {query.trim() && !hits.length && <p>No styles found.</p>}
      {hits.map(p => (
        <Link key={p.id} href={`/product/${p.slug}`} className="search-hit" onClick={() => { setSearchOpen(false); close(); }}>
          <img src={p.images[0]} alt="" /><span>{p.name}</span><b>{inr(p.price)}</b>
        </Link>
      ))}
    </div>
  );

  return (
    <>
      <a href="#main-content" className="cf-skip-link">Skip to content</a>
      <div className="ed-ticker" aria-label={TICKER.join('. ')}>
        <div className="ed-ticker-track" aria-hidden="true">
          {[0, 1].map(n => <div key={n}>{TICKER.map(t => <span key={t}>{t}</span>)}</div>)}
        </div>
      </div>
      <header className={`ed-header ${scrolled ? 'is-scrolled' : ''} ${hidden && !busy ? 'is-hidden' : ''}`}>
        <div className="ed-bar">
          <Link href="/" className="ed-brand" aria-label="Coded Fit home"><Logo /></Link>
          <nav
            ref={navRef}
            className={`ed-nav ${shut ? 'is-shut' : ''}`}
            aria-label="Main navigation"
            onPointerOver={e => { const a = topLink(e.target); if (a) placeIndicator(a); }}
            onPointerLeave={() => { setShut(false); placeIndicator(currentLink()); }}
            onFocus={e => placeIndicator(topLink(e.target))}
            onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) { setShut(false); placeIndicator(currentLink()); } }}
            onClick={e => { if ((e.target as HTMLElement).closest('a')) setShut(true); }}
          >
            {NAV.map(n => (
              <div key={n.label} className="ed-nav-item" onPointerEnter={() => setShut(false)}>
                <Link href={n.href} aria-current={n.href === activeHref ? 'page' : undefined}>{n.label}{n.menu && <ChevronDown size={13} aria-hidden="true" />}</Link>
                {n.menu && (
                  <ul className={`ed-sub ${n.menu[0].text ? 'has-text' : ''}`} aria-label={n.label}>
                    {n.menu.map(m => <li key={m.label}><Link href={m.href}>{m.label}{m.text && <small>{m.text}</small>}</Link></li>)}
                  </ul>
                )}
              </div>
            ))}
            <span ref={indRef} className="nav-ind" aria-hidden="true" />
          </nav>
          <div className="ed-tools">
            <button type="button" className="ed-icon" aria-label={searchOpen ? 'Close search' : 'Browse the product index'} aria-expanded={searchOpen} aria-controls="site-search" onClick={() => { setSearchOpen(!searchOpen); setMenuOpen(false); }}>
              {searchOpen ? <X size={21} strokeWidth={1.6} /> : <Search size={21} strokeWidth={1.6} />}
            </button>
            <Link href="/wishlist" className="ed-icon ed-hide-sm" aria-label={`Wishlist, ${saved} items`}>
              <Heart size={21} strokeWidth={1.6} />
              {saved > 0 && <span className="ed-count">{saved}</span>}
            </Link>
            {user ? (
              <Link className="ed-icon" href="/account" aria-label="My account"><span className="ed-avatar">{user.name.charAt(0).toUpperCase()}</span></Link>
            ) : (
              <button type="button" className="ed-icon" aria-label="Sign in" onClick={() => openLoginModal('signin')}><User size={21} strokeWidth={1.6} /></button>
            )}
            <button type="button" className="ed-icon ed-bag" data-bag-target aria-label={`Shopping bag, ${count} item${count === 1 ? '' : 's'}`} onClick={openDrawer}>
              <ShoppingBag size={21} strokeWidth={1.6} />
              <span className="ed-count" data-bag-count data-empty={count === 0}>{count}</span>
            </button>
            <button type="button" className="ed-icon ed-burger" aria-label="Menu" aria-expanded={menuOpen} aria-controls="mobile-navigation" onClick={() => { setMenuOpen(!menuOpen); setSearchOpen(false); }}>
              <span /><span />
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="ed-search">
            <form id="site-search" role="search" onSubmit={submitSearch}>
              <strong>Find a product</strong>
              <div>
                <input ref={searchRef} type="search" aria-label="Search styles" autoComplete="off" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search styles or colours" />
                <button type="submit">Search</button>
              </div>
            </form>
            {query.trim() ? results : (
              <div className="ed-popular">{MENU.map(([l, h]) => <Link key={l} href={h}>{l}</Link>)}</div>
            )}
          </div>
        )}

        {menuOpen && (
          <nav id="mobile-navigation" className="ed-drawer" aria-label="Mobile navigation">
            <form role="search" onSubmit={submitSearch}>
              <input type="search" aria-label="Search the shop" autoComplete="off" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search styles or colours" />
              <button type="submit">Search</button>
            </form>
            {query.trim() && results}
            <div className="ed-drawer-main">
              {NAV.map(n => <Link key={n.label} href={n.href} aria-current={n.href === activeHref ? 'page' : undefined} onClick={close}>{n.label} <ArrowUpRight size={18} /></Link>)}
            </div>
            <h3>Collections</h3>
            <div className="ed-drawer-grid">{COLLECTIONS.map(([slug, label]) => <Link key={slug} href={shopHref(slug)} onClick={close}>{label}</Link>)}</div>
            {NAV.filter(n => n.menu?.[0].text).map(n => (
              <div key={n.label}>
                <h3>{n.label}</h3>
                <div className="ed-drawer-list">{n.menu!.map(m => <Link key={m.label} href={m.href} onClick={close}>{m.label}</Link>)}</div>
              </div>
            ))}
            <h3>Help</h3>
            <div className="ed-drawer-grid">{HELP.map(([label, href]) => <Link key={label} href={href} onClick={close}>{label}</Link>)}</div>
            {user ? (
              <>
                <h3>Signed in as {user.name}</h3>
                <div className="ed-drawer-list">
                  <Link href="/account?tab=orders" onClick={close}><Package size={16} /> Orders</Link>
                  <Link href="/wishlist" onClick={close}><Heart size={16} /> Wishlist{saved ? ` (${saved})` : ''}</Link>
                  <Link href="/account?tab=addresses" onClick={close}><MapPin size={16} /> Addresses</Link>
                  <button type="button" onClick={() => { close(); void logout(); }}><LogOut size={16} /> Sign out</button>
                </div>
              </>
            ) : (
              <div className="ed-drawer-account">
                <button type="button" className="cf-btn cf-btn-dark" onClick={() => { close(); openLoginModal('signin'); }}>Sign in</button>
                <button type="button" className="cf-btn cf-btn-secondary" onClick={() => { close(); openLoginModal('register'); }}>Join</button>
              </div>
            )}
          </nav>
        )}
        <ProgressiveBlur edge="top" />
      </header>
    </>
  );
}
