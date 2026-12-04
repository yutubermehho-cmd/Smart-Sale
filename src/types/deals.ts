export type StoreId =
  | 'flipkart'
  | 'amazon'
  | 'meesho'
  | 'myntra'
  | 'ajio'
  | 'tatacliq'
  | 'croma';

export type ProductCategory =
  | 'Mobiles'
  | 'Electronics'
  | 'Shoes'
  | 'Fashion'
  | 'Home';

export type OfferStatus = 'available' | 'out_of_stock' | 'unavailable';

export interface StoreInfo {
  id: StoreId;
  name: string;
  domain: string;
  accentHex: string;
  apiMethod: string;
}

export interface StoreOffer {
  storeId: StoreId;
  status: OfferStatus;
  priceInr: number | null;
  mrpInr: number | null;
  deliveryChargeInr: number | null;
  verifiedDiscountPct: number | null;
  lastUpdated: string;
  sellerNote: string;
  productUrl: string;
}

export interface PriceHistoryPoint {
  dateLabel: string;
  lowestPriceInr: number;
  storeId: StoreId;
}

export interface ProductSpec {
  label: string;
  value: string;
}

export interface ProductItem {
  id: string;
  name: string;
  brand: string;
  model: string;
  category: ProductCategory;
  imageUrl?: string;
  svgIllustrationKey?: 'iphone' | 'sneaker' | 'kurta' | 'airfryer';
  shortSummary: string;
  isTrending: boolean;
  isBestDeal: boolean;
  isDemoData: boolean;
  specs: ProductSpec[];
  offers: StoreOffer[];
  priceHistory: PriceHistoryPoint[] | null;
  priceHistoryNote: string;
}

export interface ComputedLowestOffer {
  storeId: StoreId;
  storeName: string;
  itemPriceInr: number;
  deliveryChargeInr: number;
  totalPriceInr: number;
  verifiedDiscountPct: number | null;
  lastUpdated: string;
}

export interface SearchAssistResult {
  interpretedIntent: string;
  suggestedCategory: ProductCategory | 'All';
  suggestedBrand: string;
  maxBudgetInr: number | null;
  matchedProductIds: string[];
  matchReasons: Record<string, string>;
}

export interface ProductMatchResult {
  canonicalName: string;
  brand: string;
  modelNumber: string;
  category: ProductCategory;
  matchingConfidenceNote: string;
  catalogMatchId: string | null;
  extractedSpecs: ProductSpec[];
  recommendedStores: StoreId[];
  priceDisclosure: string;
}

export interface ImportedLinkResult {
  storeId: StoreId;
  storeName: string;
  normalizedUrl: string;
  importMode: 'auto_imported' | 'partial' | 'manual_required';
  message: string;
  extracted: {
    name: string | null;
    imageUrl: string | null;
    brand: string | null;
    priceInr: number | null;
    category: ProductCategory | null;
    urlSlugHint: string | null;
  };
}

export function formatInr(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return 'Unavailable';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function getOfferTotal(offer: StoreOffer): number | null {
  if (offer.status !== 'available' || offer.priceInr === null) {
    return null;
  }
  return offer.priceInr + (offer.deliveryChargeInr ?? 0);
}

export function getLowestVerifiedOffer(
  product: ProductItem,
  storeMap: Record<StoreId, StoreInfo>
): ComputedLowestOffer | null {
  let best: ComputedLowestOffer | null = null;

  for (const offer of product.offers) {
    if (offer.status !== 'available' || offer.priceInr === null) continue;
    const delivery = offer.deliveryChargeInr ?? 0;
    const total = offer.priceInr + delivery;
    if (!best || total < best.totalPriceInr) {
      best = {
        storeId: offer.storeId,
        storeName: storeMap[offer.storeId]?.name ?? offer.storeId,
        itemPriceInr: offer.priceInr,
        deliveryChargeInr: delivery,
        totalPriceInr: total,
        verifiedDiscountPct: offer.verifiedDiscountPct,
        lastUpdated: offer.lastUpdated,
      };
    }
  }

  return best;
}
