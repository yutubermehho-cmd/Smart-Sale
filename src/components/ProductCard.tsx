import { ArrowRight, Heart } from 'lucide-react';
import { STORES } from '../data/demoCatalog.ts';
import { formatInr, getLowestVerifiedOffer } from '../types/deals.ts';
import type { ProductItem } from '../types/deals.ts';
import { ProductMedia } from './ProductMedia.tsx';

interface ProductCardProps {
  product: ProductItem;
  isWishlisted: boolean;
  aiReason?: string;
  onSelect: (productId: string) => void;
  onToggleWishlist: (productId: string) => void;
}

export function ProductCard({
  product,
  isWishlisted,
  aiReason,
  onSelect,
  onToggleWishlist,
}: ProductCardProps) {
  const lowest = getLowestVerifiedOffer(product, STORES);
  const availableStoreCount = product.offers.filter((o) => o.status === 'available').length;

  return (
    <article className="group flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300">
      <div className="relative">
        <button
          type="button"
          onClick={() => onSelect(product.id)}
          className="block w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
        >
          <ProductMedia product={product} />
        </button>

        <button
          type="button"
          onClick={() => onToggleWishlist(product.id)}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          aria-pressed={isWishlisted}
          className={`absolute top-3 right-3 w-10 h-10 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
            isWishlisted
              ? 'bg-purple-600 border-purple-600 text-white'
              : 'bg-white/95 border-slate-200 text-slate-600 hover:text-purple-700 hover:border-purple-300'
          }`}
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
        </button>
      </div>

      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
        <div>
          {/* Unboxed clean typographic metadata (zero-pill discipline) */}
          <div className="flex items-center gap-1.5 text-xs text-slate-500 truncate">
            <span className="font-medium text-slate-700">{product.brand}</span>
            <span aria-hidden="true">·</span>
            <span>{product.category}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[11px]">{product.model}</span>
          </div>

          <h3 className="mt-1.5 font-display text-base font-semibold text-slate-900 leading-snug line-clamp-2">
            <button
              type="button"
              onClick={() => onSelect(product.id)}
              className="text-left hover:text-blue-600 transition-colors cursor-pointer"
            >
              {product.name}
            </button>
          </h3>

          {aiReason && (
            <p className="mt-2 text-xs text-purple-700 leading-relaxed line-clamp-2">
              {aiReason}
            </p>
          )}
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-end justify-between gap-3">
          <div>
            {lowest ? (
              <>
                <div className="text-xs text-slate-500">
                  Lowest on <span className="font-medium text-slate-700">{lowest.storeName}</span>
                </div>
                <div className="mt-0.5 flex items-baseline gap-2">
                  <span className="font-display text-lg font-bold text-slate-900 tabular-nums">
                    {formatInr(lowest.totalPriceInr)}
                  </span>
                  {lowest.verifiedDiscountPct !== null && (
                    <span className="text-xs font-semibold text-purple-700 tabular-nums">
                      {lowest.verifiedDiscountPct}% off
                    </span>
                  )}
                </div>
              </>
            ) : (
              <div className="text-sm font-medium text-slate-500">Price unavailable</div>
            )}
            <div className="mt-0.5 text-[11px] text-slate-400">
              {product.isDemoData ? 'Demo sample' : 'Saved listing'} · {availableStoreCount} of{' '}
              {Math.max(product.offers.length, 7)} stores priced
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSelect(product.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-600 hover:text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Compare</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
