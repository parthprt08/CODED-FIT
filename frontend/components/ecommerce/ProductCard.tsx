'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { Heart, ShoppingBag, X } from 'lucide-react';
import type { Product } from '@coded-fit/shared';
import { useCartStore } from '@/store/cartStore';
import { useAuthStore } from '@/store/authStore';
import { errorMessage, sizeStock, type Variant } from '@/services/api';
import { flyToBag } from '@/lib/motion';
import { HoverVideo } from '@/components/HoverVideo';
import { responsiveImage } from '@/lib/responsiveImage';

type CardProduct = Product & { variants?: Variant[]; customizable?: boolean; videos?: string[]; imageAlt?: string };

export const ProductCard: React.FC<{ product: CardProduct }> = ({ product }) => {
  const [hovered, setHovered] = useState(false);
  const photo = useRef<HTMLImageElement>(null);
  const [trayOpen, setTrayOpen] = useState(false);
  const [adding, setAdding] = useState('');
  const [note, setNote] = useState<{ text: string; error: boolean } | null>(null);

  const addItem = useCartStore(s => s.addItem);
  const { user, toggleWishlist, openLoginModal } = useAuthStore();

  const isWishlisted = user?.wishlist?.includes(product.id) || false;
  const primaryImage = product.images[0] || '/images/placeholder.svg';
  const secondaryImage = product.images[1] || primaryImage;
  const soldOut = (product.inventory?.available ?? 1) <= 0;
  const canQuickAdd = !soldOut && product.sizes.length > 0;
  const discountPercent =
    product.compareAtPrice && product.compareAtPrice > product.price ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100) : 0;
  const stockFor = (size: string) => (product.variants?.length ? sizeStock({ variants: product.variants }, size) : 1);

  const add = async (size: string) => {
    if (adding) return;
    setAdding(size);
    setNote(null);
    try {
      await addItem({ productId: product.id, size, colorName: product.colors[0]?.name, qty: 1, openDrawer: false });
      flyToBag(photo.current);
      setTrayOpen(false);
    } catch (e) {
      setNote({ text: errorMessage(e), error: true });
    } finally {
      setAdding('');
    }
  };

  const handleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      openLoginModal('signin');
      return;
    }
    try {
      await toggleWishlist(product.id);
    } catch (err) {
      setNote({ text: errorMessage(err), error: true });
    }
  };

  return (
    <div
      className="cf-product-card group relative flex flex-col"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="ed-thumb relative">
{product.videos?.length ? <HoverVideo src={product.videos[0]}>        <Link href={`/product/${product.slug}`} className="block aspect-[3/4]" aria-label={product.name}>
          <img
            ref={photo}
            src={hovered ? secondaryImage : primaryImage}
            {...responsiveImage(hovered ? secondaryImage : primaryImage)}
            alt={product.imageAlt || product.name}
            loading="lazy"
            decoding="async"
            onError={e => { e.currentTarget.src = '/images/placeholder.svg'; }}
            className={`w-full h-full object-cover ${soldOut ? 'opacity-60' : ''}`}
          />
        </Link></HoverVideo> :         <Link href={`/product/${product.slug}`} className="block aspect-[3/4]" aria-label={product.name}>
          <img
            ref={photo}
            src={hovered ? secondaryImage : primaryImage}
            {...responsiveImage(hovered ? secondaryImage : primaryImage)}
            alt={product.imageAlt || product.name}
            loading="lazy"
            decoding="async"
            onError={e => { e.currentTarget.src = '/images/placeholder.svg'; }}
            className={`w-full h-full object-cover ${soldOut ? 'opacity-60' : ''}`}
          />
        </Link>}

        {(product.badge || soldOut) && (
          <span className="ed-tag" style={{ top: 10, background: soldOut ? '#6b6b78' : undefined }}>
            {soldOut ? 'Sold out' : product.badge}
          </span>
        )}
        {discountPercent > 0 && !soldOut && (
          <span className="ed-tag red" style={{ top: product.badge ? 40 : 10 }}>
            −{discountPercent}%
          </span>
        )}

        <button
          onClick={handleWishlist}
          className="ed-fav"
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          aria-pressed={isWishlisted}
        >
          <Heart size={17} strokeWidth={1.8} fill={isWishlisted ? 'currentColor' : 'none'} />
        </button>

        {canQuickAdd && !trayOpen && (
          <button
            onClick={e => {
              e.preventDefault();
              if (product.sizes.length === 1) add(product.sizes[0]);
              else setTrayOpen(true);
            }}
            className="cf-product-actions absolute bottom-0 left-0 right-0 bg-white/95 hover:bg-obsidian hover:text-white text-obsidian text-[11px] font-semibold uppercase py-3 flex items-center justify-center gap-2 transition-colors"
          >
            <ShoppingBag size={13} /> {adding ? 'Adding…' : 'Quick add'}
          </button>
        )}

        {trayOpen && (
          <div className="absolute inset-x-0 bottom-0 bg-white p-3 border-t border-border-light cf-pop" role="group" aria-label="Choose a size">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold text-gray-600">Choose a size</span>
              <button onClick={() => setTrayOpen(false)} aria-label="Close sizes" className="text-gray-500 hover:text-obsidian"><X size={14} /></button>
            </div>
            <div className="flex gap-1.5 flex-wrap">
              {product.sizes.map(s => {
                const out = stockFor(s) <= 0;
                return (
                  <button
                    key={s}
                    disabled={out || !!adding}
                    onClick={() => add(s)}
                    className={`min-w-[40px] px-2 py-1.5 text-xs font-mono font-bold border transition-colors ${
                      out ? 'text-gray-300 border-border-light line-through' : 'text-obsidian border-border-light hover:bg-obsidian hover:text-white hover:border-obsidian'
                    }`}
                    aria-label={out ? `${s}, sold out` : `Add size ${s} to bag`}
                  >
                    {adding === s ? '…' : s}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="pt-3.5 flex flex-col flex-1 justify-between gap-2">
        <div>
          
          <Link href={`/product/${product.slug}`}>
            <h3 className="text-obsidian line-clamp-2 pr-2">{product.name}</h3>
          </Link>
        </div>
        <div className="flex items-end justify-between gap-2">
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="ed-card-price text-obsidian">₹{product.price.toLocaleString('en-IN')}</span>
            {discountPercent > 0 && <span className="text-xs text-gray-500 line-through">₹{product.compareAtPrice!.toLocaleString('en-IN')}</span>}
          </div>
          {product.colors?.length > 0 && (
            <div className="flex items-center gap-1">
              {product.colors.slice(0, 3).map(c => (
                <span key={c.name} className="w-3 h-3 rounded-full border border-border-light" style={{ backgroundColor: c.hex }} title={c.name} />
              ))}
              {product.colors.length > 3 && <span className="text-[10px] text-gray-400">+{product.colors.length - 3}</span>}
            </div>
          )}
        </div>
        {note && <p role="alert" className={`text-xs ${note.error ? 'text-vermillion' : 'text-emerald-700'}`}>{note.text}</p>}
      </div>
    </div>
  );
};
