import { STORES } from '../data/demoCatalog.ts';
import type { StoreId } from '../types/deals.ts';

interface StoreWordmarkProps {
  storeId: StoreId;
  compact?: boolean;
}

const STORE_ABBR: Record<StoreId, string> = {
  flipkart: 'FK',
  amazon: 'AZ',
  meesho: 'MS',
  myntra: 'MY',
  ajio: 'AJ',
  tatacliq: 'TC',
  croma: 'CR',
};

export function StoreWordmark({ storeId, compact = false }: StoreWordmarkProps) {
  const store = STORES[storeId];

  return (
    <div className="inline-flex items-center gap-2.5 min-w-0">
      <span
        className="inline-flex items-center justify-center w-7 h-7 rounded-md text-[11px] font-mono font-semibold text-white shrink-0"
        style={{ backgroundColor: store.accentHex }}
        aria-hidden="true"
      >
        {STORE_ABBR[storeId]}
      </span>
      <div className="min-w-0">
        <span className="font-semibold text-sm text-slate-900 whitespace-nowrap block truncate">
          {store.name}
        </span>
        {!compact && (
          <span className="text-xs text-slate-500 block truncate">{store.domain}</span>
        )}
      </div>
    </div>
  );
}
