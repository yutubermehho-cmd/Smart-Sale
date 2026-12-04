import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase.ts';
import type { ProductCategory, ProductItem, ProductSpec, StoreOffer } from '../types/deals.ts';

const VALID_CATEGORIES = new Set<ProductCategory>([
  'Mobiles',
  'Electronics',
  'Shoes',
  'Fashion',
  'Home',
]);

export function sanitizeSlugId(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
  return cleaned.length >= 2 ? cleaned : `product-${Date.now().toString(36)}`;
}

function sanitizeOffers(offers: StoreOffer[]): StoreOffer[] {
  return offers.slice(0, 14).map((o) => ({
    storeId: o.storeId,
    status: o.status,
    priceInr:
      typeof o.priceInr === 'number' && Number.isFinite(o.priceInr) && o.priceInr >= 0
        ? Math.min(Math.round(o.priceInr), 10000000)
        : null,
    mrpInr:
      typeof o.mrpInr === 'number' && Number.isFinite(o.mrpInr) && o.mrpInr >= 0
        ? Math.min(Math.round(o.mrpInr), 10000000)
        : null,
    deliveryChargeInr:
      typeof o.deliveryChargeInr === 'number' &&
      Number.isFinite(o.deliveryChargeInr) &&
      o.deliveryChargeInr >= 0
        ? Math.min(Math.round(o.deliveryChargeInr), 100000)
        : null,
    verifiedDiscountPct:
      typeof o.verifiedDiscountPct === 'number' &&
      Number.isFinite(o.verifiedDiscountPct) &&
      o.verifiedDiscountPct >= 0
        ? Math.min(Math.round(o.verifiedDiscountPct), 99)
        : null,
    lastUpdated: (o.lastUpdated || 'Verified by Admin').slice(0, 80),
    sellerNote: (o.sellerNote || '').slice(0, 200),
    productUrl: (o.productUrl || '').slice(0, 600),
  }));
}

function sanitizeSpecs(specs: ProductSpec[]): ProductSpec[] {
  return specs
    .filter((s) => s.label.trim().length > 0 && s.value.trim().length > 0)
    .slice(0, 12)
    .map((s) => ({
      label: s.label.trim().slice(0, 60),
      value: s.value.trim().slice(0, 200),
    }));
}

export interface ProductWritePayload {
  id: string;
  name: string;
  brand: string;
  model: string;
  category: ProductCategory;
  imageUrl: string;
  shortSummary: string;
  isTrending: boolean;
  isBestDeal: boolean;
  specs: ProductSpec[];
  offers: StoreOffer[];
  priceHistoryNote?: string;
}

export function subscribeFirestoreProducts(
  onProducts: (items: ProductItem[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'products';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const items: ProductItem[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const category = VALID_CATEGORIES.has(data.category as ProductCategory)
          ? (data.category as ProductCategory)
          : 'Electronics';

        items.push({
          id: typeof data.id === 'string' ? data.id : docSnap.id,
          name: typeof data.name === 'string' ? data.name : 'Untitled Product',
          brand: typeof data.brand === 'string' ? data.brand : 'Unknown',
          model: typeof data.model === 'string' ? data.model : 'N/A',
          category,
          imageUrl: typeof data.imageUrl === 'string' && data.imageUrl ? data.imageUrl : undefined,
          shortSummary: typeof data.shortSummary === 'string' ? data.shortSummary : '',
          isTrending: Boolean(data.isTrending),
          isBestDeal: Boolean(data.isBestDeal),
          isDemoData: Boolean(data.isDemoData),
          specs: Array.isArray(data.specs) ? data.specs : [],
          offers: Array.isArray(data.offers) ? data.offers : [],
          priceHistory: null,
          priceHistoryNote:
            typeof data.priceHistoryNote === 'string'
              ? data.priceHistoryNote
              : 'Reliable 30-day verified price history is not yet available for this product.',
        });
      });
      onProducts(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export async function createFirestoreProduct(
  payload: ProductWritePayload,
  user: User
): Promise<string> {
  const id = sanitizeSlugId(payload.id || payload.name);
  const path = `products/${id}`;
  const offers = sanitizeOffers(payload.offers);
  if (offers.length === 0) {
    throw new Error('At least one store link is required.');
  }

  const docData = {
    id,
    name: payload.name.trim().slice(0, 200),
    brand: payload.brand.trim().slice(0, 80) || 'Generic',
    model: payload.model.trim().slice(0, 80) || 'Standard',
    category: VALID_CATEGORIES.has(payload.category) ? payload.category : 'Electronics',
    imageUrl: payload.imageUrl.trim().slice(0, 600),
    shortSummary: payload.shortSummary.trim().slice(0, 400),
    isTrending: Boolean(payload.isTrending),
    isBestDeal: Boolean(payload.isBestDeal),
    isDemoData: false,
    specs: sanitizeSpecs(payload.specs),
    offers,
    priceHistoryNote: (
      payload.priceHistoryNote ||
      'Added by Smart Deals India Admin. 30-day historical price series starts after tracking.'
    ).slice(0, 200),
    createdByUid: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'products', id), docData);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFirestoreProduct(
  productId: string,
  payload: Omit<ProductWritePayload, 'id'>
): Promise<void> {
  const path = `products/${productId}`;
  const offers = sanitizeOffers(payload.offers);
  if (offers.length === 0) {
    throw new Error('At least one store link is required.');
  }

  const updateData = {
    name: payload.name.trim().slice(0, 200),
    brand: payload.brand.trim().slice(0, 80) || 'Generic',
    model: payload.model.trim().slice(0, 80) || 'Standard',
    category: VALID_CATEGORIES.has(payload.category) ? payload.category : 'Electronics',
    imageUrl: payload.imageUrl.trim().slice(0, 600),
    shortSummary: payload.shortSummary.trim().slice(0, 400),
    isTrending: Boolean(payload.isTrending),
    isBestDeal: Boolean(payload.isBestDeal),
    specs: sanitizeSpecs(payload.specs),
    offers,
    priceHistoryNote: (
      payload.priceHistoryNote ||
      'Updated by Smart Deals India Admin. 30-day historical price series tracks verified changes.'
    ).slice(0, 200),
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'products', productId), updateData);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFirestoreProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeUserWishlist(
  uid: string,
  onIds: (productIds: string[]) => void
): Unsubscribe {
  const path = `users/${uid}/wishlist`;
  const q = query(collection(db, 'users', uid, 'wishlist'), where('ownerUid', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const ids: string[] = [];
      snapshot.forEach((docSnap) => {
        ids.push(docSnap.id);
      });
      onIds(ids);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function setWishlistEntryInFirestore(
  uid: string,
  productId: string,
  save: boolean
): Promise<void> {
  const cleanId = sanitizeSlugId(productId);
  const path = `users/${uid}/wishlist/${cleanId}`;
  try {
    if (save) {
      await setDoc(doc(db, 'users', uid, 'wishlist', cleanId), {
        productId: cleanId,
        ownerUid: uid,
        createdAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(doc(db, 'users', uid, 'wishlist', cleanId));
    }
  } catch (error) {
    handleFirestoreError(error, save ? OperationType.CREATE : OperationType.DELETE, path);
  }
}
