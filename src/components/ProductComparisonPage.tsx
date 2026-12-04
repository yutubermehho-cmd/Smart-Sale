import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Heart,
  ShieldCheck,
  Clock,
  AlertCircle,
} from 'lucide-react';
import { STORES } from '../data/demoCatalog.ts';
import { formatInr, getLowestVerifiedOffer, getOfferTotal } from '../types/deals.ts';
import type { ProductItem, StoreOffer } from '../types/deals.ts';
import { ProductMedia } from './ProductMedia.tsx';
import { StoreWordmark } from './StoreWordmark.tsx';
import { PriceHistoryChart } from './PriceHistoryChart.tsx';

interface ProductComparisonPageProps {
  product: ProductItem;
  isWishlisted: boolean;
  onBack: () => void;
  onToggleWishlist: (productId: string) => void;
}

function sortOffersForComparison(offers: StoreOffer[]): StoreOffer[] {
  return [...offers].sort((a, b) => {
    const totalA = getOfferTotal(a);
    const totalB = getOfferTotal(b);
    if (totalA !== null && totalB !== null) return totalA - totalB;
    if (totalA !== null) return -1;
    if (totalB !== null) return 1;
    if (a.status === 'out_of_stock' && b.status === 'unavailable') return -1;
    if (a.status === 'unavailable' && b.status === 'out_of_stock') return 1;
    return 0;
  });
}

export function ProductComparisonPage({
  product,
  isWishlisted,
  onBack,
  onToggleWishlist,
}: ProductComparisonPageProps) {
  const lowestOffer = getLowestVerifiedOffer(product, STORES);
  const sortedOffers = sortOffersForComparison(product.offers);
  const availableCount = product.offers.filter((o) => o.status === 'available').length;

  return (
    <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8">
      {/* Breadcrumb navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-blue-600 transition-colors cursor-pointer min-h-[40px]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Smart Deals India</span>
        </button>

        <div className="text-xs text-slate-500">
          {product.category}
          <span className="mx-1.5" aria-hidden="true">·</span>
          {product.isDemoData ? 'Demo Demonstration Product' : 'Admin Verified Listing'}
        </div>
      </div>

      {/* 2-Column Product Overview */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left: Product Image Frame */}
        <div className="lg:col-span-5 flex flex-col">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden lg:sticky lg:top-24">
            <ProductMedia product={product} />
            <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between text-xs text-slate-500">
              <span>{product.isDemoData ? 'Sample Demo Catalog Item' : 'Firestore Saved Product'}</span>
              <span className="font-mono tabular-nums">
                {availableCount}/{product.offers.length} Stores Priced
              </span>
            </div>
          </div>
        </div>

        {/* Right: Brand, Model, Lowest Verified Total & Specs */}
        <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-blue-700">{product.brand}</span>
              <span aria-hidden="true">·</span>
              <span>Model: <span className="font-mono text-slate-800">{product.model}</span></span>
              <span aria-hidden="true">·</span>
              <span>{product.category}</span>
            </div>

            <div className="mt-2 flex items-start justify-between gap-4">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
                {product.name}
              </h1>

              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                aria-pressed={isWishlisted}
                className={`inline-flex items-center gap-2 px-3.5 py-2 min-h-[42px] rounded-lg border text-sm font-medium transition-colors shrink-0 cursor-pointer ${
                  isWishlisted
                    ? 'bg-purple-600 border-purple-600 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-purple-300 hover:text-purple-700'
                }`}
              >
                <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
                <span className="hidden sm:inline">{isWishlisted ? 'Saved' : 'Save'}</span>
              </button>
            </div>

            <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
              {product.shortSummary}
            </p>
          </div>

          {/* Lowest Verified Total Price Highlight Card */}
          {lowestOffer ? (
            <div className="border border-blue-200 bg-gradient-to-br from-blue-50/70 via-white to-purple-50/50 rounded-xl p-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    <span>Lowest Verified Total Price</span>
                  </div>
                  <div className="mt-1 flex items-baseline gap-3">
                    <span className="font-display text-3xl font-bold text-slate-900 tabular-nums">
                      {formatInr(lowestOffer.totalPriceInr)}
                    </span>
                    {lowestOffer.verifiedDiscountPct !== null && (
                      <span className="text-sm font-semibold text-purple-700 tabular-nums">
                        {lowestOffer.verifiedDiscountPct}% verified discount
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Best offer on <strong className="text-slate-900">{lowestOffer.storeName}</strong>
                    {' · '}
                    {lowestOffer.deliveryChargeInr === 0
                      ? 'Free delivery included'
                      : `Includes ${formatInr(lowestOffer.deliveryChargeInr)} delivery`}
                    {' · '}
                    {lowestOffer.lastUpdated}
                  </p>
                </div>

                <a
                  href="#comparison-table"
                  className="inline-flex items-center justify-center px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Compare All 7 Stores
                </a>
              </div>
            </div>
          ) : (
            <div className="border border-slate-200 bg-slate-50 rounded-xl p-5 text-sm text-slate-600">
              Verified pricing is currently unavailable across tracked stores.
            </div>
          )}

          {/* Product Specifications */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-3">
              Product Specifications
            </h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
              {product.specs.map((spec) => (
                <div key={spec.label} className="border-b border-slate-100 pb-2">
                  <dt className="text-xs text-slate-500">{spec.label}</dt>
                  <dd className="mt-0.5 text-sm font-medium text-slate-900">{spec.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* Multi-Store Comparison Table */}
      <section id="comparison-table" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Store-by-Store Price Comparison
            </h2>
            <p className="text-sm text-slate-600">
              Comparing SKU <span className="font-mono text-slate-800">{product.model}</span> across{' '}
              {product.offers.length} {product.offers.length === 1 ? 'store listing' : 'store listings'}.
            </p>
          </div>
          <span className="text-xs text-slate-500">
            {product.isDemoData
              ? 'Demo prices shown · Connect official APIs for live feeds'
              : 'Saved in Firestore · Managed by Smart Deals India Admin'}
          </span>
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3.5 px-5">Shopping Website</th>
                <th className="py-3.5 px-4">Product Price</th>
                <th className="py-3.5 px-4">Delivery Charges</th>
                <th className="py-3.5 px-4">Discount</th>
                <th className="py-3.5 px-4">Total Price</th>
                <th className="py-3.5 px-4">Last Updated</th>
                <th className="py-3.5 px-5 text-right">Deal Link</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {sortedOffers.map((offer) => {
                const total = getOfferTotal(offer);
                const isLowest =
                  lowestOffer !== null &&
                  offer.storeId === lowestOffer.storeId &&
                  offer.status === 'available';

                return (
                  <tr
                    key={offer.storeId}
                    className={
                      isLowest
                        ? 'bg-blue-50/60'
                        : offer.status !== 'available'
                          ? 'bg-slate-50/40 text-slate-500'
                          : 'hover:bg-slate-50/70 transition-colors'
                    }
                  >
                    <td className="py-4 px-5">
                      <div className="flex flex-col gap-1">
                        <StoreWordmark storeId={offer.storeId} />
                        {isLowest && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 mt-0.5">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Lowest Verified Total</span>
                          </span>
                        )}
                        <span className="text-xs text-slate-500">{offer.sellerNote}</span>
                      </div>
                    </td>

                    <td className="py-4 px-4 tabular-nums">
                      {offer.status === 'available' && offer.priceInr !== null ? (
                        <div>
                          <div className="font-semibold text-slate-900">
                            {formatInr(offer.priceInr)}
                          </div>
                          {offer.mrpInr && (
                            <div className="text-xs text-slate-400 line-through">
                              MRP {formatInr(offer.mrpInr)}
                            </div>
                          )}
                        </div>
                      ) : offer.status === 'out_of_stock' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                          <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Out of stock
                        </span>
                      ) : (
                        <span className="text-xs text-slate-500">Price unavailable</span>
                      )}
                    </td>

                    <td className="py-4 px-4 tabular-nums">
                      {offer.status === 'available' ? (
                        offer.deliveryChargeInr === 0 ? (
                          <span className="text-xs font-medium text-slate-700">Free delivery</span>
                        ) : offer.deliveryChargeInr !== null ? (
                          <span className="text-slate-700">
                            +{formatInr(offer.deliveryChargeInr)}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500">Varies by pincode</span>
                        )
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>

                    <td className="py-4 px-4 tabular-nums">
                      {offer.status === 'available' && offer.verifiedDiscountPct !== null ? (
                        <span className="font-semibold text-purple-700">
                          {offer.verifiedDiscountPct}% off
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">Unverified</span>
                      )}
                    </td>

                    <td className="py-4 px-4 tabular-nums">
                      {total !== null ? (
                        <span
                          className={`font-display text-base font-bold ${
                            isLowest ? 'text-blue-700' : 'text-slate-900'
                          }`}
                        >
                          {formatInr(total)}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-500">Unavailable</span>
                      )}
                    </td>

                    <td className="py-4 px-4">
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{offer.lastUpdated}</span>
                      </span>
                    </td>

                    <td className="py-4 px-5 text-right">
                      <a
                        href={offer.productUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          isLowest
                            ? 'bg-blue-600 text-white hover:bg-blue-700'
                            : offer.status === 'available'
                              ? 'bg-slate-900 text-white hover:bg-slate-800'
                              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <span>View Deal</span>
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Responsive Comparison Cards */}
        <div className="md:hidden space-y-3">
          {sortedOffers.map((offer) => {
            const total = getOfferTotal(offer);
            const isLowest =
              lowestOffer !== null &&
              offer.storeId === lowestOffer.storeId &&
              offer.status === 'available';

            return (
              <div
                key={offer.storeId}
                className={`rounded-xl border p-4 space-y-3 ${
                  isLowest
                    ? 'border-blue-300 bg-blue-50/50'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <StoreWordmark storeId={offer.storeId} />
                    {isLowest && (
                      <div className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Lowest Verified Total</span>
                      </div>
                    )}
                  </div>

                  <div className="text-right tabular-nums">
                    {total !== null ? (
                      <>
                        <div className="font-display text-lg font-bold text-slate-900">
                          {formatInr(total)}
                        </div>
                        {offer.verifiedDiscountPct !== null && (
                          <div className="text-xs font-semibold text-purple-700">
                            {offer.verifiedDiscountPct}% off
                          </div>
                        )}
                      </>
                    ) : (
                      <span className="text-xs font-medium text-slate-500">
                        {offer.status === 'out_of_stock' ? 'Out of stock' : 'Price unavailable'}
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
                  <div>
                    Item:{' '}
                    <span className="font-medium text-slate-800 tabular-nums">
                      {offer.priceInr !== null ? formatInr(offer.priceInr) : 'Unavailable'}
                    </span>
                  </div>
                  <div>
                    Delivery:{' '}
                    <span className="font-medium text-slate-800 tabular-nums">
                      {offer.status === 'available'
                        ? offer.deliveryChargeInr === 0
                          ? 'Free'
                          : offer.deliveryChargeInr !== null
                            ? formatInr(offer.deliveryChargeInr)
                            : 'Varies'
                        : '—'}
                    </span>
                  </div>
                  <div className="col-span-2 text-slate-500">{offer.sellerNote}</div>
                  <div className="col-span-2 text-slate-400">{offer.lastUpdated}</div>
                </div>

                <a
                  href={offer.productUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-lg text-sm font-semibold transition-colors ${
                    isLowest
                      ? 'bg-blue-600 text-white hover:bg-blue-700'
                      : offer.status === 'available'
                        ? 'bg-slate-900 text-white hover:bg-slate-800'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>View Deal on {STORES[offer.storeId].name}</span>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>
              </div>
            );
          })}
        </div>
      </section>

      {/* Price History */}
      <PriceHistoryChart history={product.priceHistory} note={product.priceHistoryNote} />
    </main>
  );
}
