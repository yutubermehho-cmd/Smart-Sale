import { useMemo, useState, type FormEvent } from 'react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Link2,
  Loader2,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { CATEGORIES, STORES, STORE_LIST } from '../data/demoCatalog.ts';
import { ADMIN_EMAIL, auth, googleProvider, isAdminUser } from '../lib/firebase.ts';
import {
  createFirestoreProduct,
  deleteFirestoreProduct,
  sanitizeSlugId,
  updateFirestoreProduct,
} from '../lib/firestoreProducts.ts';
import { formatInr, getLowestVerifiedOffer } from '../types/deals.ts';
import type {
  ImportedLinkResult,
  OfferStatus,
  ProductCategory,
  ProductItem,
  ProductSpec,
  StoreId,
  StoreOffer,
} from '../types/deals.ts';
import { ProductMedia } from './ProductMedia.tsx';
import { StoreWordmark } from './StoreWordmark.tsx';

interface AdminPanelPageProps {
  user: User | null;
  authReady: boolean;
  firestoreProducts: ProductItem[];
  onBack: () => void;
  onViewPublicProduct: (productId: string) => void;
}

interface EditableOfferRow {
  rowKey: string;
  storeId: StoreId;
  status: OfferStatus;
  priceInput: string;
  mrpInput: string;
  deliveryInput: string;
  sellerNote: string;
  productUrl: string;
}

function detectStoreClientSide(urlStr: string): StoreId | null {
  try {
    const parsed = new URL(urlStr.trim());
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'flipkart.com' || host.endsWith('.flipkart.com')) return 'flipkart';
    if (host === 'amazon.in' || host.endsWith('.amazon.in') || host === 'amzn.in' || host === 'amzn.to') {
      return 'amazon';
    }
    if (host === 'meesho.com' || host.endsWith('.meesho.com')) return 'meesho';
    if (host === 'myntra.com' || host.endsWith('.myntra.com')) return 'myntra';
    if (host === 'ajio.com' || host.endsWith('.ajio.com')) return 'ajio';
    if (host === 'tatacliq.com' || host.endsWith('.tatacliq.com')) return 'tatacliq';
    if (host === 'croma.com' || host.endsWith('.croma.com')) return 'croma';
    return null;
  } catch {
    return null;
  }
}

function createEmptyOfferRow(storeId: StoreId = 'flipkart', url = '', price = ''): EditableOfferRow {
  return {
    rowKey: `${storeId}_${Math.random().toString(36).slice(2, 8)}`,
    storeId,
    status: 'available',
    priceInput: price,
    mrpInput: '',
    deliveryInput: '0',
    sellerNote: '',
    productUrl: url,
  };
}

function productToOfferRows(offers: StoreOffer[]): EditableOfferRow[] {
  if (!offers || offers.length === 0) {
    return [createEmptyOfferRow('flipkart')];
  }
  return offers.map((o, idx) => ({
    rowKey: `${o.storeId}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    storeId: o.storeId,
    status: o.status,
    priceInput: o.priceInr !== null ? String(o.priceInr) : '',
    mrpInput: o.mrpInr !== null ? String(o.mrpInr) : '',
    deliveryInput: o.deliveryChargeInr !== null ? String(o.deliveryChargeInr) : '0',
    sellerNote: o.sellerNote || '',
    productUrl: o.productUrl || '',
  }));
}

export function AdminPanelPage({
  user,
  authReady,
  firestoreProducts,
  onBack,
  onViewPublicProduct,
}: AdminPanelPageProps) {
  const isAdmin = isAdminUser(user);

  // Auth loading/error
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Step 1: Add Product Link URL Importer
  const [linkInput, setLinkInput] = useState('');
  const [importing, setImporting] = useState(false);
  const [importNotice, setImportNotice] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);

  // Step 2: Product Form (Create or Edit)
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Electronics');
  const [imageUrl, setImageUrl] = useState('');
  const [shortSummary, setShortSummary] = useState('');
  const [isTrending, setIsTrending] = useState(false);
  const [isBestDeal, setIsBestDeal] = useState(true);
  const [specs, setSpecs] = useState<ProductSpec[]>([{ label: '', value: '' }]);
  const [offerRows, setOfferRows] = useState<EditableOfferRow[]>([
    createEmptyOfferRow('flipkart'),
  ]);

  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Admin Dashboard Delete confirmation
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const detectedStoreLive = useMemo(() => detectStoreClientSide(linkInput), [linkInput]);

  const previewLowest = useMemo(() => {
    let best: { storeName: string; total: number } | null = null;
    for (const row of offerRows) {
      if (row.status !== 'available') continue;
      const price = Number(row.priceInput);
      const delivery = row.deliveryInput.trim() === '' ? 0 : Number(row.deliveryInput);
      if (!Number.isFinite(price) || price <= 0) continue;
      const total = price + (Number.isFinite(delivery) && delivery >= 0 ? delivery : 0);
      if (!best || total < best.total) {
        best = { storeName: STORES[row.storeId].name, total };
      }
    }
    return best;
  }, [offerRows]);

  const handleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to sign in with Google right now.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOut(auth);
    } finally {
      setAuthBusy(false);
    }
  };

  const resetForm = () => {
    setEditingProductId(null);
    setLinkInput('');
    setName('');
    setBrand('');
    setModel('');
    setCategory('Electronics');
    setImageUrl('');
    setShortSummary('');
    setIsTrending(false);
    setIsBestDeal(true);
    setSpecs([{ label: '', value: '' }]);
    setOfferRows([createEmptyOfferRow('flipkart')]);
    setImportNotice(null);
    setSaveFeedback(null);
  };

  const handleImportLink = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    const trimmed = linkInput.trim();
    if (!trimmed) return;

    setImporting(true);
    setImportNotice(null);
    setSaveFeedback(null);

    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/admin/import-link', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ url: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not import product link.');
      }

      const imported = data as ImportedLinkResult;
      const { extracted } = imported;

      if (extracted.name) {
        setName(extracted.name);
      } else if (extracted.urlSlugHint && !name) {
        setName(extracted.urlSlugHint);
      }
      if (extracted.imageUrl) setImageUrl(extracted.imageUrl);
      if (extracted.brand) setBrand(extracted.brand);
      if (extracted.category) setCategory(extracted.category);

      const priceStr = extracted.priceInr !== null ? String(extracted.priceInr) : '';

      setOfferRows((prev) => {
        const hasSingleBlank =
          prev.length === 1 && !prev[0].productUrl.trim() && !prev[0].priceInput.trim();
        const newRow = createEmptyOfferRow(
          imported.storeId,
          imported.normalizedUrl,
          priceStr
        );
        if (hasSingleBlank) {
          return [newRow];
        }
        const existingIndex = prev.findIndex((r) => r.storeId === imported.storeId);
        if (existingIndex >= 0) {
          const updated = [...prev];
          updated[existingIndex] = {
            ...updated[existingIndex],
            productUrl: imported.normalizedUrl,
            priceInput: priceStr || updated[existingIndex].priceInput,
          };
          return updated;
        }
        return [...prev, newRow];
      });

      setImportNotice({
        type: imported.importMode === 'auto_imported' ? 'success' : 'info',
        text: imported.message,
      });
    } catch (err) {
      setImportNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Import failed.',
      });
    } finally {
      setImporting(false);
    }
  };

  const handleLoadForEdit = (product: ProductItem) => {
    setEditingProductId(product.id);
    setName(product.name);
    setBrand(product.brand);
    setModel(product.model);
    setCategory(product.category);
    setImageUrl(product.imageUrl || '');
    setShortSummary(product.shortSummary);
    setIsTrending(product.isTrending);
    setIsBestDeal(product.isBestDeal);
    setSpecs(product.specs.length > 0 ? product.specs : [{ label: '', value: '' }]);
    setOfferRows(productToOfferRows(product.offers));
    setImportNotice(null);
    setSaveFeedback(null);
    document.getElementById('admin-product-editor')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleOfferRowChange = (
    rowKey: string,
    patch: Partial<EditableOfferRow>
  ) => {
    setOfferRows((prev) =>
      prev.map((row) => {
        if (row.rowKey !== rowKey) return row;
        const next = { ...row, ...patch };
        if (patch.productUrl !== undefined) {
          const detected = detectStoreClientSide(patch.productUrl);
          if (detected) {
            next.storeId = detected;
          }
        }
        return next;
      })
    );
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;

    if (name.trim().length < 2) {
      setSaveFeedback({ type: 'error', text: 'Please enter a valid product name.' });
      return;
    }

    const builtOffers: StoreOffer[] = [];
    for (const row of offerRows) {
      const cleanUrl = row.productUrl.trim();
      const rawPrice = row.priceInput.trim();
      const parsedPrice = rawPrice === '' ? null : Number(rawPrice);

      if (row.status === 'available' && (parsedPrice === null || !Number.isFinite(parsedPrice) || parsedPrice <= 0)) {
        setSaveFeedback({
          type: 'error',
          text: `Enter a valid positive INR price for ${STORES[row.storeId].name}, or mark its status as Out of stock / Price unavailable.`,
        });
        return;
      }

      if (!cleanUrl) {
        setSaveFeedback({
          type: 'error',
          text: `Please enter the ${STORES[row.storeId].name} product URL.`,
        });
        return;
      }

      const parsedMrp = row.mrpInput.trim() === '' ? null : Number(row.mrpInput);
      const parsedDelivery =
        row.deliveryInput.trim() === '' ? 0 : Math.max(0, Number(row.deliveryInput) || 0);

      let discountPct: number | null = null;
      if (
        row.status === 'available' &&
        parsedPrice !== null &&
        parsedMrp !== null &&
        Number.isFinite(parsedMrp) &&
        parsedMrp > parsedPrice
      ) {
        discountPct = Math.round(((parsedMrp - parsedPrice) / parsedMrp) * 100);
      }

      builtOffers.push({
        storeId: row.storeId,
        status: row.status,
        priceInr: row.status === 'available' && parsedPrice !== null ? Math.round(parsedPrice) : null,
        mrpInr: parsedMrp !== null && Number.isFinite(parsedMrp) && parsedMrp > 0 ? Math.round(parsedMrp) : null,
        deliveryChargeInr: row.status === 'available' ? Math.round(parsedDelivery) : null,
        verifiedDiscountPct: discountPct,
        lastUpdated: `Admin verified · ${new Date().toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
        })}`,
        sellerNote: row.sellerNote.trim() || `${STORES[row.storeId].name} Link Added by Admin`,
        productUrl: cleanUrl,
      });
    }

    if (builtOffers.length === 0) {
      setSaveFeedback({ type: 'error', text: 'Add at least one store link.' });
      return;
    }

    setSaving(true);
    setSaveFeedback(null);

    try {
      const cleanSpecs = specs.filter(
        (s) => s.label.trim().length > 0 && s.value.trim().length > 0
      );

      const payload = {
        name: name.trim(),
        brand: brand.trim() || 'Generic',
        model: model.trim() || 'Standard',
        category,
        imageUrl: imageUrl.trim(),
        shortSummary: shortSummary.trim(),
        isTrending,
        isBestDeal,
        specs: cleanSpecs,
        offers: builtOffers,
      };

      if (editingProductId) {
        await updateFirestoreProduct(editingProductId, payload);
        setSaveFeedback({
          type: 'success',
          text: `Updated "${payload.name}" in Firebase Firestore.`,
        });
      } else {
        const slugId = sanitizeSlugId(`${brand || ''}-${name}-${Date.now().toString(36).slice(-4)}`);
        await createFirestoreProduct({ id: slugId, ...payload }, user);
        setSaveFeedback({
          type: 'success',
          text: `Saved "${payload.name}" to Firebase Firestore. It is now live on Smart Deals India.`,
        });
        resetForm();
      }
    } catch (err) {
      setSaveFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save product to Firestore.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    setDeletingId(productId);
    try {
      await deleteFirestoreProduct(productId);
      if (editingProductId === productId) {
        resetForm();
      }
      setConfirmDeleteId(null);
    } catch (err) {
      setSaveFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to delete product.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <main className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-blue-600 transition-colors cursor-pointer min-h-[40px]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Public Storefront</span>
          </button>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Add Product Link &amp; Admin Panel
          </h1>
          <p className="text-sm text-slate-600">
            Import links from 7 Indian stores, compare prices, and manage live Firestore listings.
          </p>
        </div>

        {user && (
          <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5">
            <div className="text-right">
              <div className="text-xs font-semibold text-slate-900">{user.email}</div>
              <div className="text-[11px] text-slate-500">
                {isAdmin ? 'Verified Admin Session' : 'Standard Account (Read-Only)'}
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={authBusy}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </div>

      {/* Authentication Gate */}
      {!authReady ? (
        <div className="border border-slate-200 rounded-2xl p-10 text-center bg-slate-50">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto mb-2" />
          <p className="text-sm text-slate-600">Checking admin session...</p>
        </div>
      ) : !user ? (
        <section className="max-w-lg mx-auto border border-slate-200 rounded-2xl p-6 sm:p-8 bg-white shadow-xs text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Admin Sign-In Required
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Only the authorized Smart Deals India admin (<span className="font-mono text-xs text-slate-800">{ADMIN_EMAIL}</span>) can add, edit, or delete products in Firestore.
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700 text-left">
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={handleSignIn}
            disabled={authBusy}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
          >
            {authBusy ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Sign in with Google</span>
          </button>
        </section>
      ) : !isAdmin ? (
        <section className="max-w-lg mx-auto border border-amber-200 bg-amber-50/50 rounded-2xl p-6 sm:p-8 text-center space-y-4">
          <ShieldAlert className="w-10 h-10 text-amber-600 mx-auto" aria-hidden="true" />
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Admin Access Restricted
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              You are signed in as <strong>{user.email}</strong>. Firestore write rules permit catalog edits only for the verified admin account (
              <span className="font-mono text-xs">{ADMIN_EMAIL}</span>).
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="px-4 py-2.5 min-h-[42px] bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
          >
            Switch Google Account
          </button>
        </section>
      ) : (
        <div className="space-y-8">
          {/* 1. ADD PRODUCT LINK IMPORTER */}
          <section className="bg-gradient-to-br from-blue-50/60 via-white to-purple-50/50 border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                  <Link2 className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    Add Product Link
                  </h2>
                  <p className="text-xs text-slate-600">
                    Paste a product URL from Flipkart, Amazon, Meesho, Myntra, AJIO, Tata CLiQ, or Croma.
                  </p>
                </div>
              </div>

              {detectedStoreLive && (
                <div className="text-xs font-semibold text-blue-700">
                  Detected Platform: {STORES[detectedStoreLive].name}
                </div>
              )}
            </div>

            <form onSubmit={handleImportLink} className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="url"
                value={linkInput}
                onChange={(e) => setLinkInput(e.target.value)}
                placeholder="https://www.flipkart.com/... or https://www.amazon.in/..."
                aria-label="Paste product link"
                className="flex-1 px-4 py-2.5 min-h-[44px] bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <button
                type="submit"
                disabled={importing || !linkInput.trim()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {importing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Importing...</span>
                  </>
                ) : (
                  <span>Import Product</span>
                )}
              </button>
            </form>

            {importNotice && (
              <div
                className={`p-3.5 rounded-xl border text-xs sm:text-sm ${
                  importNotice.type === 'success'
                    ? 'border-blue-200 bg-blue-50 text-blue-900'
                    : importNotice.type === 'error'
                      ? 'border-red-200 bg-red-50 text-red-700'
                      : 'border-purple-200 bg-purple-50 text-purple-900'
                }`}
              >
                {importNotice.text}
              </div>
            )}
          </section>

          {/* 2. PRODUCT DETAILS & MULTI-STORE LINKS FORM (AUTO-FILLED OR MANUAL ENTRY) */}
          <section
            id="admin-product-editor"
            className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {editingProductId ? 'Edit Product & Store Links' : 'Product Details & Store Links (Auto or Manual Entry)'}
                </h2>
                <p className="text-xs text-slate-500">
                  Add multiple store links for the same product to enable automatic lowest-price highlighting.
                </p>
              </div>
              {editingProductId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg cursor-pointer"
                >
                  Cancel Editing
                </button>
              )}
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Sony WH-1000XM5 Wireless Headphones"
                    className="w-full px-3.5 py-2.5 min-h-[42px] border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Brand *
                  </label>
                  <input
                    type="text"
                    required
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="e.g. Sony"
                    className="w-full px-3.5 py-2.5 min-h-[42px] border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Model / SKU *
                  </label>
                  <input
                    type="text"
                    required
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="e.g. WH1000XM5/B"
                    className="w-full px-3.5 py-2.5 min-h-[42px] border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ProductCategory)}
                    className="w-full px-3.5 py-2.5 min-h-[42px] bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {CATEGORIES.filter((c): c is ProductCategory => c !== 'All').map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Image URL (optional)
                  </label>
                  <input
                    type="text"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://... or leave blank for clean category card"
                    className="w-full px-3.5 py-2.5 min-h-[42px] border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Short Description
                  </label>
                  <input
                    type="text"
                    value={shortSummary}
                    onChange={(e) => setShortSummary(e.target.value)}
                    placeholder="Key highlights for shoppers comparing stores"
                    className="w-full px-3.5 py-2.5 min-h-[42px] border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 text-sm text-slate-700">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isBestDeal}
                    onChange={(e) => setIsBestDeal(e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600"
                  />
                  <span>Feature in Best Price Deals</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isTrending}
                    onChange={(e) => setIsTrending(e.target.checked)}
                    className="w-4 h-4 rounded text-purple-600"
                  />
                  <span>Feature in Trending Products</span>
                </label>
              </div>

              {/* Store Links Builder */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      Store Links &amp; Prices ({offerRows.length}/14)
                    </h3>
                    {previewLowest && (
                      <p className="text-xs text-blue-700 mt-0.5">
                        Lowest Verified Total Preview:{' '}
                        <strong className="tabular-nums">{formatInr(previewLowest.total)}</strong> on{' '}
                        {previewLowest.storeName}
                      </p>
                    )}
                  </div>

                  {offerRows.length < 14 && (
                    <button
                      type="button"
                      onClick={() => {
                        const used = new Set(offerRows.map((r) => r.storeId));
                        const nextStore =
                          STORE_LIST.find((s) => !used.has(s.id))?.id ?? 'amazon';
                        setOfferRows((prev) => [...prev, createEmptyOfferRow(nextStore)]);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Add Store Link</span>
                    </button>
                  )}
                </div>

                <div className="space-y-3">
                  {offerRows.map((row, idx) => (
                    <div
                      key={row.rowKey}
                      className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700">
                          Store Link #{idx + 1}
                        </span>
                        {offerRows.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setOfferRows((prev) =>
                                prev.filter((r) => r.rowKey !== row.rowKey)
                              )
                            }
                            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Store
                          </label>
                          <select
                            value={row.storeId}
                            onChange={(e) =>
                              handleOfferRowChange(row.rowKey, {
                                storeId: e.target.value as StoreId,
                              })
                            }
                            className="w-full px-3 py-2 min-h-[40px] bg-white border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-900"
                          >
                            {STORE_LIST.map((store) => (
                              <option key={store.id} value={store.id}>
                                {store.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Availability
                          </label>
                          <select
                            value={row.status}
                            onChange={(e) =>
                              handleOfferRowChange(row.rowKey, {
                                status: e.target.value as OfferStatus,
                              })
                            }
                            className="w-full px-3 py-2 min-h-[40px] bg-white border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-900"
                          >
                            <option value="available">Available</option>
                            <option value="out_of_stock">Out of stock</option>
                            <option value="unavailable">Price unavailable</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Current Price (₹)
                          </label>
                          <input
                            type="number"
                            min={0}
                            disabled={row.status !== 'available'}
                            value={row.priceInput}
                            onChange={(e) =>
                              handleOfferRowChange(row.rowKey, { priceInput: e.target.value })
                            }
                            placeholder={row.status === 'available' ? 'e.g. 24990' : 'Unavailable'}
                            className="w-full px-3 py-2 min-h-[40px] bg-white disabled:bg-slate-100 border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-900 tabular-nums"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Delivery Fee (₹)
                          </label>
                          <input
                            type="number"
                            min={0}
                            disabled={row.status !== 'available'}
                            value={row.deliveryInput}
                            onChange={(e) =>
                              handleOfferRowChange(row.rowKey, {
                                deliveryInput: e.target.value,
                              })
                            }
                            placeholder="0"
                            className="w-full px-3 py-2 min-h-[40px] bg-white disabled:bg-slate-100 border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-900 tabular-nums"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            MRP (₹, optional)
                          </label>
                          <input
                            type="number"
                            min={0}
                            disabled={row.status !== 'available'}
                            value={row.mrpInput}
                            onChange={(e) =>
                              handleOfferRowChange(row.rowKey, { mrpInput: e.target.value })
                            }
                            placeholder="Optional"
                            className="w-full px-3 py-2 min-h-[40px] bg-white disabled:bg-slate-100 border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-900 tabular-nums"
                          />
                        </div>

                        <div className="sm:col-span-2 lg:col-span-3">
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Product URL *
                          </label>
                          <input
                            type="url"
                            required
                            value={row.productUrl}
                            onChange={(e) =>
                              handleOfferRowChange(row.rowKey, {
                                productUrl: e.target.value,
                              })
                            }
                            placeholder="https://..."
                            className="w-full px-3 py-2 min-h-[40px] bg-white border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-900"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Seller / Offer Note
                          </label>
                          <input
                            type="text"
                            value={row.sellerNote}
                            onChange={(e) =>
                              handleOfferRowChange(row.rowKey, {
                                sellerNote: e.target.value,
                              })
                            }
                            placeholder="e.g. Verified Brand Store · Free Delivery"
                            className="w-full px-3 py-2 min-h-[40px] bg-white border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-900"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Specifications Builder */}
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    Key Specifications (Optional)
                  </span>
                  {specs.length < 10 && (
                    <button
                      type="button"
                      onClick={() => setSpecs((prev) => [...prev, { label: '', value: '' }])}
                      className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                    >
                      + Add Spec
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {specs.map((spec, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={spec.label}
                        onChange={(e) =>
                          setSpecs((prev) =>
                            prev.map((s, i) => (i === idx ? { ...s, label: e.target.value } : s))
                          )
                        }
                        placeholder="Label (e.g. Display)"
                        className="w-1/2 px-3 py-2 min-h-[38px] border border-slate-200 rounded-lg text-xs"
                      />
                      <input
                        type="text"
                        value={spec.value}
                        onChange={(e) =>
                          setSpecs((prev) =>
                            prev.map((s, i) => (i === idx ? { ...s, value: e.target.value } : s))
                          )
                        }
                        placeholder="Value (e.g. 6.7 AMOLED)"
                        className="w-1/2 px-3 py-2 min-h-[38px] border border-slate-200 rounded-lg text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {saveFeedback && (
                <div
                  className={`p-3.5 rounded-xl border text-xs sm:text-sm flex items-center gap-2 ${
                    saveFeedback.type === 'success'
                      ? 'border-blue-200 bg-blue-50 text-blue-900'
                      : 'border-red-200 bg-red-50 text-red-700'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{saveFeedback.text}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2.5 min-h-[42px] border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-medium rounded-xl cursor-pointer"
                >
                  Clear Form
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-6 py-2.5 min-h-[42px] bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Save className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {editingProductId ? 'Update Product in Firestore' : 'Save Product to Firestore'}
                  </span>
                </button>
              </div>
            </form>
          </section>

          {/* 3. ADMIN DASHBOARD: VIEW / EDIT / UPDATE PRICES / DELETE SAVED PRODUCTS */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Admin Dashboard — Saved Products ({firestoreProducts.length})
                </h2>
                <p className="text-xs text-slate-500">
                  All products below are persisted in Firebase Firestore and appear live on the public storefront.
                </p>
              </div>
            </div>

            {firestoreProducts.length === 0 ? (
              <div className="border border-slate-200 border-dashed rounded-xl p-8 text-center text-sm text-slate-500">
                No products saved in Firestore yet. Paste a product link or enter details above to add your first live listing.
              </div>
            ) : (
              <div className="space-y-4">
                {firestoreProducts.map((item) => {
                  const lowest = getLowestVerifiedOffer(item, STORES);
                  const isConfirming = confirmDeleteId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-4 min-w-0">
                        <div className="w-24 shrink-0 rounded-lg overflow-hidden border border-slate-100">
                          <ProductMedia product={item} />
                        </div>

                        <div className="min-w-0 space-y-1">
                          <div className="text-xs text-slate-500">
                            {item.brand} · {item.category} ·{' '}
                            <span className="font-mono text-slate-700">{item.model}</span>
                          </div>
                          <h3 className="font-display text-base font-semibold text-slate-900 truncate">
                            {item.name}
                          </h3>
                          <div className="flex flex-wrap items-center gap-3 text-xs">
                            <span className="font-semibold text-blue-700 tabular-nums">
                              Lowest:{' '}
                              {lowest
                                ? `${formatInr(lowest.totalPriceInr)} (${lowest.storeName})`
                                : 'Unavailable'}
                            </span>
                            <span className="text-slate-400" aria-hidden="true">·</span>
                            <span className="text-slate-600">
                              {item.offers.length}{' '}
                              {item.offers.length === 1 ? 'store link' : 'store links'}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2 pt-1">
                            {item.offers.map((o, i) => (
                              <span
                                key={`${o.storeId}-${i}`}
                                className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 bg-slate-100 px-2 py-0.5 rounded"
                              >
                                <StoreWordmark storeId={o.storeId} compact />
                                <span className="font-mono tabular-nums">
                                  {o.priceInr !== null ? formatInr(o.priceInr) : o.status}
                                </span>
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onViewPublicProduct(item.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                        >
                          <span>View Public</span>
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleLoadForEdit(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Edit / Prices</span>
                        </button>

                        {isConfirming ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingId === item.id}
                              onClick={() => void handleDeleteProduct(item.id)}
                              className="px-3 py-2 min-h-[38px] text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
                            >
                              {deletingId === item.id ? 'Deleting...' : 'Confirm Delete'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-2 min-h-[38px] text-xs text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
