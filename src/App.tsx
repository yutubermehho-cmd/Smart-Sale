import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ArrowUpDown,
  Loader2,
  Search,
  SlidersHorizontal,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { CATEGORIES, DEMO_PRODUCTS, STORES, STORE_LIST } from './data/demoCatalog.ts';
import { auth } from './lib/firebase.ts';
import {
  setWishlistEntryInFirestore,
  subscribeFirestoreProducts,
  subscribeUserWishlist,
} from './lib/firestoreProducts.ts';
import { getLowestVerifiedOffer } from './types/deals.ts';
import type { ProductCategory, ProductItem, SearchAssistResult } from './types/deals.ts';
import { Header } from './components/Header.tsx';
import { ProductCard } from './components/ProductCard.tsx';
import { ProductComparisonPage } from './components/ProductComparisonPage.tsx';
import { AdminPanelPage } from './components/AdminPanelPage.tsx';
import { AiMatcherModal } from './components/AiMatcherModal.tsx';
import { WishlistDrawer } from './components/WishlistDrawer.tsx';
import { ApiIntegrationModal } from './components/ApiIntegrationModal.tsx';

type SortOption = 'lowest_price' | 'highest_discount' | 'trending' | 'stores_count';

const WISHLIST_STORAGE_KEY = 'smart_deals_india_wishlist_v1';
const CLIENT_ID_STORAGE_KEY = 'smart_deals_india_client_id_v1';

function getOrCreateClientId(): string {
  try {
    const existing = localStorage.getItem(CLIENT_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const generated = `sdi_${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;
    localStorage.setItem(CLIENT_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return 'sdi_default_session';
  }
}

function loadInitialWishlist(): string[] {
  try {
    const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) return ['oneplus-13-5g-256', 'sony-wh-1000xm5-midnight'];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function parseRouteFromHash(): { view: 'home' | 'admin' | 'product'; productId: string | null } {
  const hash = window.location.hash;
  if (hash === '#admin') {
    return { view: 'admin', productId: null };
  }
  if (hash.startsWith('#product=')) {
    return { view: 'product', productId: decodeURIComponent(hash.slice('#product='.length)) };
  }
  return { view: 'home', productId: null };
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [firestoreProducts, setFirestoreProducts] = useState<ProductItem[]>([]);
  const [routeState, setRouteState] = useState<{
    view: 'home' | 'admin' | 'product';
    productId: string | null;
  }>(() => parseRouteFromHash());

  // Filters & search state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');
  const [selectedBrand, setSelectedBrand] = useState<string>('All');
  const [sortBy, setSortBy] = useState<SortOption>('lowest_price');
  const [activeNavSection, setActiveNavSection] = useState<'discover' | 'deals'>('discover');

  // Gemini AI Search Assist state
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<SearchAssistResult | null>(null);

  // Wishlist & modals
  const [localWishlistIds, setLocalWishlistIds] = useState<string[]>(() => loadInitialWishlist());
  const [cloudWishlistIds, setCloudWishlistIds] = useState<string[] | null>(null);
  const [isMatcherOpen, setIsMatcherOpen] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [isApiGuideOpen, setIsApiGuideOpen] = useState(false);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Real-time Firestore products listener (persists across page refreshes)
  useEffect(() => {
    const unsub = subscribeFirestoreProducts(
      (items) => {
        setFirestoreProducts(items);
      },
      (err) => {
        console.error('Firestore products subscription error:', err);
      }
    );
    return () => unsub();
  }, []);

  // Real-time Firestore wishlist listener when authenticated with verified email
  useEffect(() => {
    if (!user || !user.emailVerified) {
      setCloudWishlistIds(null);
      return;
    }
    const unsub = subscribeUserWishlist(user.uid, (ids) => {
      setCloudWishlistIds(ids);
    });
    return () => unsub();
  }, [user]);

  // Merge Firestore live products first, followed by remaining demo catalog items
  const products = useMemo(() => {
    const merged = new Map<string, ProductItem>();
    firestoreProducts.forEach((p) => merged.set(p.id, p));
    DEMO_PRODUCTS.forEach((p) => {
      if (!merged.has(p.id)) {
        merged.set(p.id, p);
      }
    });
    return Array.from(merged.values());
  }, [firestoreProducts]);

  const wishlistIds = cloudWishlistIds !== null ? cloudWishlistIds : localWishlistIds;

  // Sync browser hash navigation
  useEffect(() => {
    const handleHashChange = () => {
      setRouteState(parseRouteFromHash());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Persist local wishlist fallback
  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(localWishlistIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [localWishlistIds]);

  const handleToggleWishlist = async (productId: string) => {
    const currentlySaved = wishlistIds.includes(productId);
    if (user && user.emailVerified) {
      try {
        await setWishlistEntryInFirestore(user.uid, productId, !currentlySaved);
      } catch (err) {
        console.error('Wishlist Firestore sync failed:', err);
      }
      return;
    }

    setLocalWishlistIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
    try {
      const clientId = getOrCreateClientId();
      await fetch('/api/wishlist', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-client-id': clientId,
        },
        body: JSON.stringify({ productId }),
      });
    } catch {
      // LocalStorage already preserves state
    }
  };

  const selectProduct = (productId: string) => {
    setRouteState({ view: 'product', productId });
    window.location.hash = `product=${encodeURIComponent(productId)}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateAdmin = () => {
    setRouteState({ view: 'admin', productId: null });
    window.location.hash = 'admin';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateHome = (section: 'discover' | 'deals' = 'discover') => {
    setRouteState({ view: 'home', productId: null });
    setActiveNavSection(section);
    window.location.hash = '';
    if (section === 'deals') {
      setSortBy('highest_discount');
      setTimeout(() => {
        document.getElementById('best-deals-section')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleAiSearchAssist = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;

    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/search-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'AI search assist failed.');
      }
      const typed = data as SearchAssistResult;
      setAiResult(typed);
      if (typed.suggestedCategory && typed.suggestedCategory !== 'All') {
        setSelectedCategory(typed.suggestedCategory);
      }
      if (typed.suggestedBrand && typed.suggestedBrand !== 'All') {
        setSelectedBrand(typed.suggestedBrand);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to run AI search.');
    } finally {
      setAiLoading(false);
    }
  };

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedBrand('All');
    setSortBy('lowest_price');
    setAiResult(null);
    setAiError(null);
  };

  const availableBrands = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (selectedCategory === 'All' || p.category === selectedCategory) {
        set.add(p.brand);
      }
    });
    return ['All', ...Array.from(set).sort()];
  }, [products, selectedCategory]);

  useEffect(() => {
    if (selectedBrand !== 'All' && !availableBrands.includes(selectedBrand)) {
      setSelectedBrand('All');
    }
  }, [availableBrands, selectedBrand]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = products.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (selectedBrand !== 'All' && item.brand !== selectedBrand) return false;

      if (aiResult && aiResult.matchedProductIds.length > 0) {
        return aiResult.matchedProductIds.includes(item.id);
      }

      if (q) {
        const haystack = [
          item.name,
          item.brand,
          item.model,
          item.category,
          item.shortSummary,
          ...item.specs.map((s) => `${s.label} ${s.value}`),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      }

      return true;
    });

    return [...list].sort((a, b) => {
      if (aiResult && aiResult.matchedProductIds.length > 0) {
        return (
          aiResult.matchedProductIds.indexOf(a.id) - aiResult.matchedProductIds.indexOf(b.id)
        );
      }
      // Show live Firestore products before demo products when sorting normally if desired, or sort strictly by chosen criteria:
      const lowA = getLowestVerifiedOffer(a, STORES);
      const lowB = getLowestVerifiedOffer(b, STORES);

      if (sortBy === 'lowest_price') {
        return (lowA?.totalPriceInr ?? Infinity) - (lowB?.totalPriceInr ?? Infinity);
      }
      if (sortBy === 'highest_discount') {
        return (lowB?.verifiedDiscountPct ?? 0) - (lowA?.verifiedDiscountPct ?? 0);
      }
      if (sortBy === 'trending') {
        if (a.isTrending !== b.isTrending) return a.isTrending ? -1 : 1;
        return (lowA?.totalPriceInr ?? Infinity) - (lowB?.totalPriceInr ?? Infinity);
      }
      const countA = a.offers.filter((o) => o.status === 'available').length;
      const countB = b.offers.filter((o) => o.status === 'available').length;
      return countB - countA;
    });
  }, [products, selectedCategory, selectedBrand, searchQuery, sortBy, aiResult]);

  const trendingProducts = useMemo(
    () => products.filter((p) => p.isTrending).slice(0, 3),
    [products]
  );

  const selectedProduct = useMemo(
    () =>
      routeState.view === 'product' && routeState.productId
        ? products.find((p) => p.id === routeState.productId) ?? null
        : null,
    [products, routeState]
  );

  const wishlistedProducts = useMemo(
    () => products.filter((p) => wishlistIds.includes(p.id)),
    [products, wishlistIds]
  );

  const hasActiveFilter =
    searchQuery.trim().length > 0 ||
    selectedCategory !== 'All' ||
    selectedBrand !== 'All' ||
    aiResult !== null;

  const headerActiveView: 'discover' | 'deals' | 'admin' | 'product' =
    routeState.view === 'admin'
      ? 'admin'
      : selectedProduct
        ? 'product'
        : activeNavSection;

  return (
    <div id="top" className="min-h-screen flex flex-col bg-white text-slate-900">
      <Header
        wishlistCount={wishlistIds.length}
        activeView={headerActiveView}
        onNavigateHome={navigateHome}
        onNavigateAdmin={navigateAdmin}
        onOpenMatcher={() => setIsMatcherOpen(true)}
        onOpenApiGuide={() => setIsApiGuideOpen(true)}
        onOpenWishlist={() => setIsWishlistOpen(true)}
      />

      {routeState.view === 'admin' ? (
        <AdminPanelPage
          user={user}
          authReady={authReady}
          firestoreProducts={firestoreProducts}
          onBack={() => navigateHome('discover')}
          onViewPublicProduct={selectProduct}
        />
      ) : selectedProduct ? (
        <ProductComparisonPage
          product={selectedProduct}
          isWishlisted={wishlistIds.includes(selectedProduct.id)}
          onBack={() => navigateHome('discover')}
          onToggleWishlist={handleToggleWishlist}
        />
      ) : (
        <main className="flex-1">
          {/* Google Shopping-inspired Hero & Search Section */}
          <section className="border-b border-slate-200 bg-gradient-to-b from-blue-50/45 via-white to-white">
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-10 pb-8 sm:pt-14 sm:pb-10">
              <div className="max-w-3xl mx-auto text-center">
                <p className="text-xs sm:text-sm font-medium text-blue-700">
                  Flipkart, Amazon India, Meesho, Myntra, AJIO, Tata CLiQ &amp; Croma
                  {firestoreProducts.length > 0
                    ? ` · ${firestoreProducts.length} Live Saved ${
                        firestoreProducts.length === 1 ? 'Product' : 'Products'
                      }`
                    : ' · Demo Catalog'}
                </p>
                <h1 className="mt-2 font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 text-balance">
                  Compare every Indian store on one page.
                </h1>
                <p className="mt-3 text-sm sm:text-base text-slate-600 max-w-2xl mx-auto">
                  Find identical products across India&apos;s top marketplaces, compare delivered
                  totals side-by-side, and spot the lowest verified price in seconds.
                </p>

                {/* Large Product Search Bar */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (searchQuery.trim().split(/\s+/).length >= 3) {
                      void handleAiSearchAssist();
                    }
                  }}
                  className="mt-6 sm:mt-8"
                >
                  <div className="flex flex-col sm:flex-row items-stretch gap-2 p-2 bg-white border border-slate-300 rounded-2xl shadow-sm focus-within:ring-2 focus-within:ring-blue-600 focus-within:border-blue-600 transition-shadow">
                    <div className="relative flex-1 flex items-center">
                      <Search
                        className="w-5 h-5 text-slate-400 ml-3 shrink-0"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          if (aiResult) setAiResult(null);
                        }}
                        placeholder="Search products, brands, or natural queries like 'ANC headphones under 25000'..."
                        aria-label="Search products across Indian stores"
                        className="w-full px-3 py-2.5 text-sm sm:text-base text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={clearFilters}
                          aria-label="Clear search"
                          className="p-2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleAiSearchAssist()}
                        disabled={aiLoading || !searchQuery.trim()}
                        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] bg-purple-700 hover:bg-purple-800 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {aiLoading ? (
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Sparkles className="w-4 h-4" aria-hidden="true" />
                        )}
                        <span>AI Search</span>
                      </button>

                      <button
                        type="button"
                        onClick={navigateAdmin}
                        className="inline-flex items-center justify-center px-3.5 py-2.5 min-h-[44px] border border-slate-200 hover:border-blue-300 hover:text-blue-700 text-slate-700 text-sm font-medium rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Add Link
                      </button>
                    </div>
                  </div>
                </form>

                {/* Quick search suggestions */}
                <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
                  <span>Popular searches:</span>
                  {['OnePlus 13', 'Sony WH-1000XM5', 'Running shoes', 'Air fryer'].map(
                    (example) => (
                      <button
                        key={example}
                        type="button"
                        onClick={() => {
                          setSearchQuery(example);
                          setAiResult(null);
                        }}
                        className="text-blue-700 hover:underline font-medium cursor-pointer"
                      >
                        {example}
                      </button>
                    )
                  )}
                </div>

                {aiError && (
                  <div className="mt-4 p-3.5 rounded-xl border border-red-200 bg-red-50 text-xs sm:text-sm text-red-700 text-left">
                    {aiError}
                  </div>
                )}

                {aiResult && (
                  <div className="mt-4 p-4 rounded-xl border border-purple-200 bg-purple-50/60 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-purple-800">
                        Gemini Search Interpretation
                      </div>
                      <p className="mt-0.5 text-sm text-slate-800">{aiResult.interpretedIntent}</p>
                    </div>
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="text-xs font-semibold text-purple-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Reset AI filter
                    </button>
                  </div>
                )}
              </div>

              {/* Popular Categories Bar */}
              <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
                {CATEGORIES.map((category) => {
                  const active = selectedCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(category);
                        setAiResult(null);
                      }}
                      className={`px-4 py-2 min-h-[40px] rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {category}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Best Price Deals / Filtered Results Section */}
          <section
            id="best-deals-section"
            className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                  {hasActiveFilter ? 'Matched Comparison Results' : 'Best Price Deals'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Showing {filteredProducts.length}{' '}
                  {filteredProducts.length === 1 ? 'product' : 'products'} across{' '}
                  {STORE_LIST.length} stores
                  {firestoreProducts.length > 0
                    ? ` (${firestoreProducts.length} saved in Firestore)`
                    : ' (sample demo prices)'}
                </p>
              </div>

              {/* Brand & Sort Controls */}
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  <span className="sr-only sm:not-sr-only">Brand</span>
                  <select
                    value={selectedBrand}
                    onChange={(e) => setSelectedBrand(e.target.value)}
                    aria-label="Filter by brand"
                    className="px-3 py-2 min-h-[40px] bg-white border border-slate-200 rounded-lg text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {availableBrands.map((brand) => (
                      <option key={brand} value={brand}>
                        {brand === 'All' ? 'All Brands' : brand}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600">
                  <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  <span className="sr-only sm:not-sr-only">Sort</span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    aria-label="Sort products"
                    className="px-3 py-2 min-h-[40px] bg-white border border-slate-200 rounded-lg text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="lowest_price">Lowest Price</option>
                    <option value="highest_discount">Highest Verified Discount</option>
                    <option value="trending">Trending First</option>
                    <option value="stores_count">Most Stores Priced</option>
                  </select>
                </label>

                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="px-3 py-2 min-h-[40px] text-xs font-semibold text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="border border-slate-200 rounded-2xl p-10 text-center bg-slate-50/60">
                <Tag className="w-8 h-8 text-slate-400 mx-auto mb-3" aria-hidden="true" />
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  No matching products found
                </h3>
                <p className="mt-1 text-sm text-slate-600 max-w-md mx-auto">
                  Try clearing your filters, open the AI Matcher, or add a product link directly via
                  the Admin Panel.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="px-4 py-2 min-h-[40px] bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    Reset Catalog
                  </button>
                  <button
                    type="button"
                    onClick={navigateAdmin}
                    className="px-4 py-2 min-h-[40px] bg-white border border-slate-200 hover:border-purple-300 text-purple-700 text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    Add Product Link
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isWishlisted={wishlistIds.includes(product.id)}
                    aiReason={aiResult?.matchReasons?.[product.id]}
                    onSelect={selectProduct}
                    onToggleWishlist={handleToggleWishlist}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Trending Products Showcase */}
          {!hasActiveFilter && (
            <section className="border-t border-slate-200 bg-slate-50/70">
              <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                      Trending Products in India
                    </h2>
                    <p className="text-sm text-slate-600">
                      Most frequently compared models across electronics, footwear, and home.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsApiGuideOpen(true)}
                    className="text-xs sm:text-sm font-semibold text-blue-600 hover:underline text-left sm:text-right cursor-pointer"
                  >
                    How to connect live affiliate APIs →
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {trendingProducts.map((product) => (
                    <ProductCard
                      key={`trending-${product.id}`}
                      product={product}
                      isWishlisted={wishlistIds.includes(product.id)}
                      onSelect={selectProduct}
                      onToggleWishlist={handleToggleWishlist}
                    />
                  ))}
                </div>
              </div>
            </section>
          )}
        </main>
      )}

      {/* Minimal Clean Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            <span className="font-display font-semibold text-slate-800">Smart Deals India</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>Firestore-Backed Multi-Store Price Comparison</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={navigateAdmin}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Admin Panel
            </button>
            <button
              type="button"
              onClick={() => setIsMatcherOpen(true)}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              AI Product Matcher
            </button>
            <button
              type="button"
              onClick={() => setIsApiGuideOpen(true)}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Affiliate API Setup
            </button>
          </div>
        </div>
      </footer>

      <AiMatcherModal
        isOpen={isMatcherOpen}
        onClose={() => setIsMatcherOpen(false)}
        onSelectMatchedProduct={selectProduct}
      />

      <WishlistDrawer
        isOpen={isWishlistOpen}
        products={wishlistedProducts}
        onClose={() => setIsWishlistOpen(false)}
        onSelectProduct={selectProduct}
        onRemoveProduct={handleToggleWishlist}
      />

      <ApiIntegrationModal
        isOpen={isApiGuideOpen}
        onClose={() => setIsApiGuideOpen(false)}
      />
    </div>
  );
}
