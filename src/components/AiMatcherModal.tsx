import { useState, type FormEvent } from 'react';
import { ArrowRight, Loader2, Search, Sparkles, X } from 'lucide-react';
import { STORES } from '../data/demoCatalog.ts';
import type { ProductMatchResult } from '../types/deals.ts';

interface AiMatcherModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectMatchedProduct: (productId: string) => void;
}

const EXAMPLE_INPUTS = [
  'Sony WH-1000XM5 Midnight Blue',
  'OnePlus 13 5G 256GB CPH2653',
  'Samsung Galaxy S24 Ultra 256GB Titanium',
];

export function AiMatcherModal({
  isOpen,
  onClose,
  onSelectMatchedProduct,
}: AiMatcherModalProps) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ProductMatchResult | null>(null);

  if (!isOpen) return null;

  const runMatch = async (queryText: string) => {
    const trimmed = queryText.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch('/api/match-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to match product.');
      }
      setResult(data as ProductMatchResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to match product.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runMatch(input);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-matcher-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id="ai-matcher-title" className="font-display text-lg font-bold text-slate-900">
                Cross-Store Product Matcher
              </h2>
              <p className="text-xs text-slate-500">
                Powered by Google Gemini to normalize SKUs and match identical products
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close product matcher"
            className="w-10 h-10 rounded-lg text-slate-500 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <form onSubmit={handleSubmit} className="space-y-3">
            <label htmlFor="matcher-input" className="block text-sm font-medium text-slate-700">
              Paste a product name, model number, or Indian store title
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="matcher-input"
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="e.g. Sony WH1000XM5/L or iPhone 16 128GB Ultramarine"
                  className="w-full pl-10 pr-4 py-2.5 min-h-[44px] border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-purple-600"
                />
              </div>
              <button
                type="submit"
                disabled={loading || input.trim().length < 3}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] bg-purple-700 hover:bg-purple-800 disabled:opacity-50 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Matching...</span>
                  </>
                ) : (
                  <span>Match Product</span>
                )}
              </button>
            </div>
          </form>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500">Try:</span>
            {EXAMPLE_INPUTS.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => {
                  setInput(sample);
                  void runMatch(sample);
                }}
                className="px-2.5 py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
              >
                {sample}
              </button>
            ))}
          </div>

          {error && (
            <div className="p-4 rounded-xl border border-red-200 bg-red-50 text-sm text-red-700">
              {error}
            </div>
          )}

          {result && (
            <div className="border border-slate-200 rounded-xl p-5 bg-slate-50/60 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-500">
                    {result.brand} · {result.category} ·{' '}
                    <span className="font-mono text-slate-700">{result.modelNumber}</span>
                  </div>
                  <h3 className="mt-1 font-display text-lg font-bold text-slate-900">
                    {result.canonicalName}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">{result.matchingConfidenceNote}</p>
                </div>

                {result.catalogMatchId && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectMatchedProduct(result.catalogMatchId!);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Open Price Table</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              {result.extractedSpecs.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3 border-t border-slate-200">
                  {result.extractedSpecs.map((spec) => (
                    <div key={spec.label} className="bg-white border border-slate-200 rounded-lg px-3 py-2">
                      <div className="text-[11px] text-slate-500">{spec.label}</div>
                      <div className="text-xs font-medium text-slate-900">{spec.value}</div>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 space-y-2">
                <div className="text-xs font-medium text-slate-700">
                  Eligible Indian Stores for this Category:
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-slate-700">
                  {result.recommendedStores.map((storeId) => (
                    <span
                      key={storeId}
                      className="px-2.5 py-1 rounded-md bg-white border border-slate-200 font-medium"
                    >
                      {STORES[storeId]?.name ?? storeId}
                    </span>
                  ))}
                </div>
                <p className="text-xs text-slate-500 pt-1">{result.priceDisclosure}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
