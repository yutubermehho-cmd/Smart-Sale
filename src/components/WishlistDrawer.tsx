import { ArrowRight, Heart, Trash2, X } from 'lucide-react';
import { STORES } from '../data/demoCatalog.ts';
import { formatInr, getLowestVerifiedOffer } from '../types/deals.ts';
import type { ProductItem } from '../types/deals.ts';
import { ProductMedia } from './ProductMedia.tsx';

interface WishlistDrawerProps {
  isOpen: boolean;
  products: ProductItem[];
  onClose: () => void;
  onSelectProduct: (productId: string) => void;
  onRemoveProduct: (productId: string) => void;
}

export function WishlistDrawer({
  isOpen,
  products,
  onClose,
  onSelectProduct,
  onRemoveProduct,
}: WishlistDrawerProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wishlist-drawer-title"
    >
      <div className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Heart className="w-5 h-5 text-purple-600" aria-hidden="true" />
            <h2 id="wishlist-drawer-title" className="font-display text-lg font-bold text-slate-900">
              Saved Wishlist ({products.length})
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close wishlist"
            className="w-10 h-10 rounded-lg text-slate-500 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {products.length === 0 ? (
            <div className="text-center py-12 px-4">
              <Heart className="w-10 h-10 text-slate-300 mx-auto mb-3" aria-hidden="true" />
              <h3 className="font-display text-base font-semibold text-slate-900">
                Your wishlist is empty
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Save products while comparing stores to track their lowest verified total prices.
              </p>
            </div>
          ) : (
            products.map((product) => {
              const lowest = getLowestVerifiedOffer(product, STORES);
              return (
                <div
                  key={product.id}
                  className="border border-slate-200 rounded-xl p-3.5 flex gap-3.5 items-center bg-white"
                >
                  <div className="w-24 shrink-0 rounded-lg overflow-hidden border border-slate-100">
                    <ProductMedia product={product} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] text-slate-500 truncate">
                      {product.brand} · {product.model}
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 line-clamp-2 mt-0.5">
                      {product.name}
                    </h3>
                    <div className="mt-1.5 flex items-baseline gap-2">
                      <span className="font-display text-sm font-bold text-blue-700 tabular-nums">
                        {lowest ? formatInr(lowest.totalPriceInr) : 'Unavailable'}
                      </span>
                      {lowest && (
                        <span className="text-[11px] text-slate-500">on {lowest.storeName}</span>
                      )}
                    </div>

                    <div className="mt-2.5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectProduct(product.id);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                      >
                        <span>Compare</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => onRemoveProduct(product.id)}
                        className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
