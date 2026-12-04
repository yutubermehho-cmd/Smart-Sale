import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { DEMO_PRODUCTS, STORES } from './src/data/demoCatalog.ts';
import { getLowestVerifiedOffer } from './src/types/deals.ts';
import type { ImportedLinkResult, ProductCategory, StoreId } from './src/types/deals.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_EMAIL = 'devn21739@gmail.com';

const VALID_CATEGORIES = new Set<ProductCategory>([
  'Mobiles',
  'Electronics',
  'Shoes',
  'Fashion',
  'Home',
]);
const VALID_STORE_IDS = new Set<StoreId>([
  'flipkart',
  'amazon',
  'meesho',
  'myntra',
  'ajio',
  'tatacliq',
  'croma',
]);

const STORE_DOMAIN_ALLOWLIST: Array<{ storeId: StoreId; hosts: string[] }> = [
  { storeId: 'flipkart', hosts: ['flipkart.com', 'dl.flipkart.com'] },
  { storeId: 'amazon', hosts: ['amazon.in', 'amzn.in', 'amzn.to'] },
  { storeId: 'meesho', hosts: ['meesho.com'] },
  { storeId: 'myntra', hosts: ['myntra.com'] },
  { storeId: 'ajio', hosts: ['ajio.com'] },
  { storeId: 'tatacliq', hosts: ['tatacliq.com'] },
  { storeId: 'croma', hosts: ['croma.com'] },
];

function getFirebaseProjectId(): string | null {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { projectId?: string };
    if (parsed.projectId && parsed.projectId !== 'remixed-project-id') {
      return parsed.projectId;
    }
    return null;
  } catch {
    return null;
  }
}

function getFirebaseAdminAuth() {
  const projectId = getFirebaseProjectId();
  if (!projectId) return null;
  const adminApp = getApps().length ? getApp() : initializeApp({ projectId });
  return getAdminAuth(adminApp);
}

async function requireVerifiedAdmin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const authHeader = req.header('authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Admin sign-in is required.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Missing Firebase ID token.' });
    return;
  }

  const adminAuth = getFirebaseAdminAuth();
  if (!adminAuth) {
    res.status(503).json({ error: 'Firebase project is not configured on the server.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email_verified || decoded.email?.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
      res.status(403).json({ error: 'Restricted to authorized Smart Deals India admin account.' });
      return;
    }
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired admin session. Please sign in again.' });
  }
}

function detectStoreFromUrl(rawUrl: string): { storeId: StoreId; parsedUrl: URL } | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  if (parsed.username || parsed.password) return null;

  const hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
  if (
    hostname === 'localhost' ||
    /^\d+\.\d+\.\d+\.\d+$/.test(hostname) ||
    hostname.includes(':')
  ) {
    return null;
  }

  for (const entry of STORE_DOMAIN_ALLOWLIST) {
    for (const allowedHost of entry.hosts) {
      if (hostname === allowedHost || hostname.endsWith(`.${allowedHost}`)) {
        return { storeId: entry.storeId, parsedUrl: parsed };
      }
    }
  }
  return null;
}

function extractSlugHint(parsedUrl: URL): string | null {
  const segments = parsedUrl.pathname
    .split('/')
    .map((s) => decodeURIComponent(s).trim())
    .filter((s) => s.length >= 4 && !/^(p|dp|gp|product|buy|s|search|itm[a-z0-9]+|b0[a-z0-9]+)$/i.test(s));

  const candidate = segments.find((s) => /[a-zA-Z]/.test(s) && s.includes('-'));
  if (!candidate) return null;
  const cleaned = candidate
    .replace(/[-_]+/g, ' ')
    .replace(/\b[0-9a-f]{8,}\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length >= 4 ? cleaned.slice(0, 120) : null;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

function extractMetaTag(html: string, key: string): string | null {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patternA = new RegExp(
    `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
    'i'
  );
  const patternB = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`,
    'i'
  );
  const match = html.match(patternA) || html.match(patternB);
  return match?.[1] ? decodeHtmlEntities(match[1]) : null;
}

function parseCategoryHint(text: string): ProductCategory | null {
  const lower = text.toLowerCase();
  if (/(iphone|smartphone|mobile|5g phone|oneplus|pixel|redmi|galaxy s|galaxy a)/.test(lower)) {
    return 'Mobiles';
  }
  if (/(shoe|sneaker|running|footwear|trainer|sandal|boot)/.test(lower)) {
    return 'Shoes';
  }
  if (/(shirt|kurta|jacket|denim|jeans|dress|hoodie|overshirt|t-shirt|apparel)/.test(lower)) {
    return 'Fashion';
  }
  if (/(purifier|air fryer|fridge|refrigerator|washing machine|kettle|mixer|vacuum|home|kitchen)/.test(lower)) {
    return 'Home';
  }
  if (/(headphone|earbud|watch|laptop|tv|monitor|camera|speaker|tablet|electronics)/.test(lower)) {
    return 'Electronics';
  }
  return null;
}

function extractJsonLdProduct(html: string): {
  name?: string;
  image?: string;
  brand?: string;
  price?: number;
} | null {
  const scriptRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = scriptRegex.exec(html)) !== null) {
    try {
      const rawJson = match[1].trim();
      if (!rawJson || rawJson.length > 150000) continue;
      const parsed = JSON.parse(rawJson);
      const nodes = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.['@graph'])
          ? parsed['@graph']
          : [parsed];

      for (const node of nodes) {
        if (!node || typeof node !== 'object') continue;
        const nodeType = String(node['@type'] || '').toLowerCase();
        if (nodeType.includes('product')) {
          const name = typeof node.name === 'string' ? decodeHtmlEntities(node.name) : undefined;
          let image: string | undefined;
          if (typeof node.image === 'string') image = node.image;
          else if (Array.isArray(node.image) && typeof node.image[0] === 'string') image = node.image[0];
          else if (node.image && typeof node.image.url === 'string') image = node.image.url;

          let brand: string | undefined;
          if (typeof node.brand === 'string') brand = node.brand;
          else if (node.brand && typeof node.brand.name === 'string') brand = node.brand.name;

          let price: number | undefined;
          const offers = Array.isArray(node.offers) ? node.offers[0] : node.offers;
          if (offers && typeof offers === 'object') {
            const rawPrice = Number(offers.price ?? offers.lowPrice);
            const currency = String(offers.priceCurrency || 'INR').toUpperCase();
            if (currency === 'INR' && Number.isFinite(rawPrice) && rawPrice > 0) {
              price = Math.round(rawPrice);
            }
          }
          return { name, image, brand, price };
        }
      }
    } catch {
      // Ignore malformed JSON-LD block
    }
  }
  return null;
}

// Server-side in-memory wishlist store keyed by validated workspace ID
const wishlistStore = new Map<string, Set<string>>();

function getClientKey(req: express.Request): string | null {
  const raw = req.header('x-client-id');
  if (!raw || !/^[a-zA-Z0-9_-]{8,64}$/.test(raw)) {
    return null;
  }
  return raw;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractGeminiErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message:
        'Gemini API access was denied. Please check GEMINI_API_KEY in the Settings > Secrets panel.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message:
        'Gemini API quota limit reached. Please try again shortly or upgrade your key in Settings > Secrets.',
    };
  }
  return {
    status: 502,
    message: 'Unable to complete Gemini request right now. Please try again.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'smart-deals-india' });
  });

  // Admin-only authorized link importer (strict allowlist + zero price fabrication)
  app.post('/api/admin/import-link', requireVerifiedAdmin, async (req, res) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim().slice(0, 600) : '';
    if (!rawUrl) {
      res.status(400).json({ error: 'Please paste a product URL.' });
      return;
    }

    const detected = detectStoreFromUrl(rawUrl);
    if (!detected) {
      res.status(400).json({
        error:
          'Unsupported URL. Please paste a valid link from Flipkart, Amazon India, Meesho, Myntra, AJIO, Tata CLiQ, or Croma.',
      });
      return;
    }

    const { storeId, parsedUrl } = detected;
    const storeName = STORES[storeId].name;
    const normalizedUrl = parsedUrl.toString();
    const urlSlugHint = extractSlugHint(parsedUrl);

    let name: string | null = null;
    let imageUrl: string | null = null;
    let brand: string | null = null;
    let priceInr: number | null = null;

    // Attempt authorized public metadata fetch only from the allowlisted store URL
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4500);
      const response = await fetch(normalizedUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (compatible; SmartDealsIndiaBot/1.0; +https://smartdealsindia.example)',
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Language': 'en-IN,en;q=0.9',
        },
      });
      clearTimeout(timeout);

      // Follow at most 1 redirect ONLY if it stays inside the same 7-store allowlist
      let htmlResponse = response;
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (location) {
          const resolvedRedirect = new URL(location, normalizedUrl).toString();
          const allowedRedirect = detectStoreFromUrl(resolvedRedirect);
          if (allowedRedirect) {
            const c2 = new AbortController();
            const t2 = setTimeout(() => c2.abort(), 4000);
            htmlResponse = await fetch(allowedRedirect.parsedUrl.toString(), {
              method: 'GET',
              redirect: 'manual',
              signal: c2.signal,
              headers: {
                Accept: 'text/html,application/xhtml+xml',
                'Accept-Language': 'en-IN,en;q=0.9',
              },
            });
            clearTimeout(t2);
          }
        }
      }

      if (htmlResponse.ok) {
        const html = (await htmlResponse.text()).slice(0, 450000);
        const jsonLd = extractJsonLdProduct(html);
        const ogTitle = extractMetaTag(html, 'og:title');
        const ogImage = extractMetaTag(html, 'og:image');
        const metaBrand = extractMetaTag(html, 'product:brand');
        const metaPriceRaw = extractMetaTag(html, 'product:price:amount');

        name = jsonLd?.name || (ogTitle && ogTitle.length >= 4 ? ogTitle.slice(0, 180) : null);
        if (jsonLd?.image && jsonLd.image.startsWith('https://')) {
          imageUrl = jsonLd.image.slice(0, 550);
        } else if (ogImage && ogImage.startsWith('https://')) {
          imageUrl = ogImage.slice(0, 550);
        }
        brand = jsonLd?.brand || metaBrand || null;
        if (jsonLd?.price) {
          priceInr = jsonLd.price;
        } else if (metaPriceRaw) {
          const num = Math.round(Number(metaPriceRaw.replace(/,/g, '')));
          if (Number.isFinite(num) && num > 0) priceInr = num;
        }
      }
    } catch {
      // Store blocked automated fetch or timed out — fall back transparently to manual entry
    }

    const category = parseCategoryHint([name, urlSlugHint, normalizedUrl].filter(Boolean).join(' '));
    const hasFullAuto = Boolean(name && priceInr !== null);
    const hasPartial = Boolean(name || imageUrl || brand || priceInr !== null);

    const payload: ImportedLinkResult = {
      storeId,
      storeName,
      normalizedUrl,
      importMode: hasFullAuto ? 'auto_imported' : hasPartial ? 'partial' : 'manual_required',
      message: hasFullAuto
        ? `Retrieved verified metadata from ${storeName}. Review fields below before saving.`
        : hasPartial
          ? `Detected ${storeName} and retrieved partial page metadata. Enter missing fields (such as price) manually.`
          : `Detected ${storeName} link. Live product details were not exposed publicly by the store; enter product details and price manually below.`,
      extracted: {
        name,
        imageUrl,
        brand,
        priceInr,
        category,
        urlSlugHint,
      },
    };

    res.json(payload);
  });

  // Catalog search, filter & sort
  app.get('/api/products', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120).toLowerCase() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : 'All';
    const brand = typeof req.query.brand === 'string' ? req.query.brand.trim() : 'All';
    const sort = typeof req.query.sort === 'string' ? req.query.sort.trim() : 'lowest_price';

    let results = DEMO_PRODUCTS.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (brand !== 'All' && item.brand !== brand) return false;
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
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    results = results.sort((a, b) => {
      const lowA = getLowestVerifiedOffer(a, STORES);
      const lowB = getLowestVerifiedOffer(b, STORES);

      if (sort === 'lowest_price') {
        return (lowA?.totalPriceInr ?? Infinity) - (lowB?.totalPriceInr ?? Infinity);
      }
      if (sort === 'highest_discount') {
        return (lowB?.verifiedDiscountPct ?? 0) - (lowA?.verifiedDiscountPct ?? 0);
      }
      if (sort === 'trending') {
        if (a.isTrending !== b.isTrending) return a.isTrending ? -1 : 1;
        return (lowA?.totalPriceInr ?? Infinity) - (lowB?.totalPriceInr ?? Infinity);
      }
      if (sort === 'stores_count') {
        const countA = a.offers.filter((o) => o.status === 'available').length;
        const countB = b.offers.filter((o) => o.status === 'available').length;
        return countB - countA;
      }
      return 0;
    });

    res.json({
      products: results,
      total: results.length,
    });
  });

  app.get('/api/products/:id', (req, res) => {
    const id = req.params.id?.trim();
    if (!id || !/^[a-zA-Z0-9_-]{2,80}$/.test(id)) {
      res.status(400).json({ error: 'Invalid product ID format.' });
      return;
    }
    const product = DEMO_PRODUCTS.find((p) => p.id === id);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    res.json({
      product,
      lowestOffer: getLowestVerifiedOffer(product, STORES),
    });
  });

  app.post('/api/search-assist', async (req, res) => {
    const query = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 200) : '';
    if (!query) {
      res.status(400).json({ error: 'Please enter a search query.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets to enable AI search assistance.',
      });
      return;
    }

    const catalogSnapshot = DEMO_PRODUCTS.map((p) => {
      const lowest = getLowestVerifiedOffer(p, STORES);
      return {
        id: p.id,
        name: p.name,
        brand: p.brand,
        model: p.model,
        category: p.category,
        lowestTotalInr: lowest?.totalPriceInr ?? null,
        lowestStore: lowest?.storeName ?? null,
        summary: p.shortSummary,
      };
    });

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `You are a product search assistant for Smart Deals India, an Indian multi-store price comparison platform comparing Flipkart, Amazon India, Meesho, Myntra, AJIO, Tata CLiQ, and Croma.

User query: "${query}"

Available catalog products (JSON):
${JSON.stringify(catalogSnapshot)}

Analyze the user's intent, identify the closest matching product IDs from the catalog (ordered best match first, empty array if none are relevant), suggest the best matching category ('All', 'Mobiles', 'Electronics', 'Shoes', 'Fashion', or 'Home'), suggested brand ('All' if unspecified), optional max budget in INR (null if unspecified), and a concise 1-sentence explanation for each matched product.`,
        config: {
          systemInstruction:
            'Be strictly factual about catalog items. Never invent prices or product IDs that are not in the provided catalog snapshot.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              interpretedIntent: { type: Type.STRING },
              suggestedCategory: { type: Type.STRING },
              suggestedBrand: { type: Type.STRING },
              maxBudgetInr: { type: Type.NUMBER, nullable: true },
              matchedItems: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    productId: { type: Type.STRING },
                    reason: { type: Type.STRING },
                  },
                  required: ['productId', 'reason'],
                },
              },
            },
            required: [
              'interpretedIntent',
              'suggestedCategory',
              'suggestedBrand',
              'matchedItems',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        interpretedIntent?: string;
        suggestedCategory?: string;
        suggestedBrand?: string;
        maxBudgetInr?: number | null;
        matchedItems?: Array<{ productId: string; reason: string }>;
      };

      const validIds = new Set(DEMO_PRODUCTS.map((p) => p.id));
      const matchedProductIds: string[] = [];
      const matchReasons: Record<string, string> = {};

      for (const entry of parsed.matchedItems ?? []) {
        if (validIds.has(entry.productId) && !matchedProductIds.includes(entry.productId)) {
          matchedProductIds.push(entry.productId);
          matchReasons[entry.productId] = entry.reason;
        }
      }

      const categoryCandidate = parsed.suggestedCategory as ProductCategory | 'All' | undefined;
      const suggestedCategory: ProductCategory | 'All' =
        categoryCandidate && (categoryCandidate === 'All' || VALID_CATEGORIES.has(categoryCandidate))
          ? categoryCandidate
          : 'All';

      res.json({
        interpretedIntent: parsed.interpretedIntent || `Showing matches for "${query}"`,
        suggestedCategory,
        suggestedBrand: parsed.suggestedBrand || 'All',
        maxBudgetInr:
          typeof parsed.maxBudgetInr === 'number' && parsed.maxBudgetInr > 0
            ? parsed.maxBudgetInr
            : null,
        matchedProductIds,
        matchReasons,
      });
    } catch (err) {
      const mapped = extractGeminiErrorMessage(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/match-product', async (req, res) => {
    const input = typeof req.body?.input === 'string' ? req.body.input.trim().slice(0, 300) : '';
    if (!input || input.length < 3) {
      res.status(400).json({ error: 'Enter a product title, model number, or store link.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets to use cross-store matching.',
      });
      return;
    }

    const catalogSummary = DEMO_PRODUCTS.map((p) => ({
      id: p.id,
      name: p.name,
      brand: p.brand,
      model: p.model,
      category: p.category,
    }));

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `You are a SKU and product normalization engine for Smart Deals India.
A shopper entered: "${input}"

Normalize this into a canonical product identity for Indian e-commerce comparison across: flipkart, amazon, meesho, myntra, ajio, tatacliq, croma.
Also check if it matches any existing product in our demo catalog:
${JSON.stringify(catalogSummary)}

Rules:
- Never invent or guess product prices.
- Only set catalogMatchId if the input clearly refers to one of the exact products in the catalog list; otherwise set catalogMatchId to null.
- Extract 3 to 5 concise canonical specifications (e.g. Storage, Driver Size, Fabric, Model Code).
- List the store IDs (from: flipkart, amazon, meesho, myntra, ajio, tatacliq, croma) that officially carry this product category in India.`,
        config: {
          systemInstruction:
            'Return accurate, structured canonical product metadata. Never fabricate prices or store URLs.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              canonicalName: { type: Type.STRING },
              brand: { type: Type.STRING },
              modelNumber: { type: Type.STRING },
              category: { type: Type.STRING },
              matchingConfidenceNote: { type: Type.STRING },
              catalogMatchId: { type: Type.STRING, nullable: true },
              extractedSpecs: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    value: { type: Type.STRING },
                  },
                  required: ['label', 'value'],
                },
              },
              recommendedStores: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              'canonicalName',
              'brand',
              'modelNumber',
              'category',
              'matchingConfidenceNote',
              'extractedSpecs',
              'recommendedStores',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        canonicalName?: string;
        brand?: string;
        modelNumber?: string;
        category?: string;
        matchingConfidenceNote?: string;
        catalogMatchId?: string | null;
        extractedSpecs?: Array<{ label: string; value: string }>;
        recommendedStores?: string[];
      };

      const validIds = new Set(DEMO_PRODUCTS.map((p) => p.id));
      const catalogMatchId =
        parsed.catalogMatchId && validIds.has(parsed.catalogMatchId)
          ? parsed.catalogMatchId
          : null;

      const category: ProductCategory = VALID_CATEGORIES.has(parsed.category as ProductCategory)
        ? (parsed.category as ProductCategory)
        : 'Electronics';

      const recommendedStores = (parsed.recommendedStores ?? []).filter((s): s is StoreId =>
        VALID_STORE_IDS.has(s as StoreId)
      );

      res.json({
        canonicalName: parsed.canonicalName || input,
        brand: parsed.brand || 'Unverified Brand',
        modelNumber: parsed.modelNumber || 'SKU Pending Verification',
        category,
        matchingConfidenceNote:
          parsed.matchingConfidenceNote || 'Normalized via Gemini SKU matching.',
        catalogMatchId,
        extractedSpecs: (parsed.extractedSpecs ?? []).slice(0, 6),
        recommendedStores:
          recommendedStores.length > 0 ? recommendedStores : ['amazon', 'flipkart'],
        priceDisclosure: catalogMatchId
          ? 'Matched to verified demo catalog item with multi-store comparison.'
          : 'Live prices are unavailable until official store affiliate feeds are connected for this SKU.',
      });
    } catch (err) {
      const mapped = extractGeminiErrorMessage(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.get('/api/wishlist', (req, res) => {
    const clientKey = getClientKey(req);
    if (!clientKey) {
      res.status(400).json({ error: 'Missing or invalid x-client-id header.' });
      return;
    }
    const items = Array.from(wishlistStore.get(clientKey) ?? []);
    res.json({ productIds: items });
  });

  app.post('/api/wishlist', (req, res) => {
    const clientKey = getClientKey(req);
    if (!clientKey) {
      res.status(400).json({ error: 'Missing or invalid x-client-id header.' });
      return;
    }
    const productId = typeof req.body?.productId === 'string' ? req.body.productId.trim() : '';
    if (!productId || !/^[a-zA-Z0-9_-]{2,128}$/.test(productId)) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    if (!wishlistStore.has(clientKey)) {
      wishlistStore.set(clientKey, new Set());
    }
    const set = wishlistStore.get(clientKey)!;
    if (set.has(productId)) {
      set.delete(productId);
    } else {
      set.add(productId);
    }
    res.json({ productIds: Array.from(set) });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Smart Deals India server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
