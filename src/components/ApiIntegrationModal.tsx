import { Database, ExternalLink, Layers, ShieldCheck, X } from 'lucide-react';
import { STORE_LIST } from '../data/demoCatalog.ts';

interface ApiIntegrationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ApiIntegrationModal({ isOpen, onClose }: ApiIntegrationModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-guide-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
              <Layers className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id="api-guide-title" className="font-display text-lg font-bold text-slate-900">
                Connecting Official Indian Shopping APIs
              </h2>
              <p className="text-xs text-slate-500">
                Production integration blueprint for replacing demo catalog pricing
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close API guide"
            className="w-10 h-10 rounded-lg text-slate-500 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 text-sm text-slate-700">
          <div className="border border-blue-200 bg-blue-50/50 rounded-xl p-4">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                All prices currently displayed in <strong>Smart Deals India</strong> are clearly labelled{' '}
                <strong>Demo Data</strong>. In production, fetch prices exclusively from authorized affiliate APIs or partner product feeds on the Node.js backend (<code className="font-mono text-xs bg-white px-1.5 py-0.5 rounded border border-slate-200">server.ts</code>) and cache responses with explicit <code className="font-mono text-xs bg-white px-1.5 py-0.5 rounded border border-slate-200">lastUpdated</code> timestamps.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="font-display text-base font-semibold text-slate-900">
              1. Store-by-Store Authorized Integration Channels
            </h3>
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="py-2.5 px-4 font-semibold">Marketplace</th>
                    <th className="py-2.5 px-4 font-semibold">Authorized Feed / API</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {STORE_LIST.map((store) => (
                    <tr key={store.id}>
                      <td className="py-2.5 px-4 font-medium text-slate-900">{store.name}</td>
                      <td className="py-2.5 px-4 text-slate-600">{store.apiMethod}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="border border-slate-200 rounded-xl p-4 space-y-2">
              <h4 className="font-display font-semibold text-slate-900">
                2. Server-Side Adapter Pattern
              </h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Store affiliate partner credentials as server environment variables (never in browser code). Add an adapter module in <code className="font-mono bg-slate-100 px-1 rounded">server.ts</code> that polls or fetches verified SKU prices, normalizes delivery charges, and sets <code className="font-mono bg-slate-100 px-1 rounded">status: &apos;unavailable&apos;</code> whenever a store returns no match.
              </p>
            </div>

            <div className="border border-slate-200 rounded-xl p-4 space-y-2">
              <div className="flex items-center gap-1.5">
                <Database className="w-4 h-4 text-purple-700" aria-hidden="true" />
                <h4 className="font-display font-semibold text-slate-900">
                  3. Persistent Price History & Wishlists
                </h4>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Connect Firebase Firestore or a scheduled backend job to snapshot daily lowest verified prices per SKU for reliable 30-day price history charts and multi-device user wishlists.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <a
              href="https://affiliate.flipkart.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline"
            >
              <span>Flipkart Affiliate Portal</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <a
              href="https://affiliate-program.amazon.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline"
            >
              <span>Amazon Associates India</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 min-h-[40px] bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
