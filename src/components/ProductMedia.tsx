import { useState } from 'react';
import { Package } from 'lucide-react';
import type { ProductItem } from '../types/deals.ts';

interface ProductMediaProps {
  product: Pick<ProductItem, 'name' | 'brand' | 'category' | 'imageUrl' | 'svgIllustrationKey'>;
  className?: string;
}

function CustomSvgIllustration({
  kind,
}: {
  kind: 'iphone' | 'sneaker' | 'kurta' | 'airfryer';
}) {
  if (kind === 'iphone') {
    return (
      <svg viewBox="0 0 320 240" className="w-full h-full" role="img" aria-label="Smartphone illustration">
        <defs>
          <linearGradient id="phoneBody" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#4F46E5" />
          </linearGradient>
        </defs>
        <rect width="320" height="240" fill="#F8FAFC" />
        <ellipse cx="160" cy="206" rx="68" ry="10" fill="#E2E8F0" />
        <rect x="108" y="24" width="104" height="180" rx="20" fill="#1E293B" />
        <rect x="114" y="30" width="92" height="168" rx="15" fill="url(#phoneBody)" />
        <rect x="142" y="36" width="36" height="9" rx="4.5" fill="#0F172A" />
        <circle cx="136" cy="70" r="14" fill="#1E293B" stroke="#93C5FD" strokeWidth="2" />
        <circle cx="136" cy="102" r="14" fill="#1E293B" stroke="#93C5FD" strokeWidth="2" />
        <circle cx="136" cy="70" r="5" fill="#60A5FA" />
        <circle cx="136" cy="102" r="5" fill="#818CF8" />
        <rect x="126" y="148" width="68" height="32" rx="8" fill="#FFFFFF" fillOpacity="0.16" />
      </svg>
    );
  }

  if (kind === 'sneaker') {
    return (
      <svg viewBox="0 0 320 240" className="w-full h-full" role="img" aria-label="Running shoe illustration">
        <rect width="320" height="240" fill="#F8FAFC" />
        <ellipse cx="160" cy="186" rx="108" ry="12" fill="#E2E8F0" />
        <path
          d="M58 148 C72 108, 108 92, 134 74 L166 102 C194 114, 224 120, 260 132 C268 136, 270 156, 256 164 L68 164 C56 164, 54 156, 58 148 Z"
          fill="#FFFFFF"
          stroke="#CBD5E1"
          strokeWidth="2.5"
        />
        <path d="M62 158 L262 158 C264 168, 254 176, 238 176 L72 176 C60 176, 58 168, 62 158 Z" fill="#2563EB" />
        <path d="M108 132 C138 142, 174 134, 212 118" stroke="#6D28D9" strokeWidth="7" strokeLinecap="round" fill="none" />
        <line x1="142" y1="88" x2="156" y2="96" stroke="#94A3B8" strokeWidth="3" strokeLinecap="round" />
        <line x1="152" y1="96" x2="166" y2="104" stroke="#94A3B8" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }

  if (kind === 'kurta') {
    return (
      <svg viewBox="0 0 320 240" className="w-full h-full" role="img" aria-label="Handloom kurta illustration">
        <rect width="320" height="240" fill="#F8FAFC" />
        <path
          d="M126 36 L144 28 L176 28 L194 36 L246 76 L226 104 L204 88 L204 206 L116 206 L116 88 L94 104 L74 76 Z"
          fill="#312E81"
        />
        <path d="M144 28 L160 44 L176 28" fill="none" stroke="#E0E7FF" strokeWidth="3" />
        <line x1="160" y1="44" x2="160" y2="108" stroke="#A5B4FC" strokeWidth="2.5" />
        <circle cx="160" cy="60" r="2.5" fill="#E0E7FF" />
        <circle cx="160" cy="76" r="2.5" fill="#E0E7FF" />
        <circle cx="160" cy="92" r="2.5" fill="#E0E7FF" />
        <line x1="116" y1="196" x2="204" y2="196" stroke="#6366F1" strokeWidth="2" strokeDasharray="5 4" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 320 240" className="w-full h-full" role="img" aria-label="Digital air fryer illustration">
      <rect width="320" height="240" fill="#F8FAFC" />
      <ellipse cx="160" cy="202" rx="68" ry="10" fill="#E2E8F0" />
      <rect x="102" y="38" width="116" height="156" rx="28" fill="#1E293B" />
      <rect x="118" y="54" width="84" height="34" rx="10" fill="#0F172A" stroke="#475569" strokeWidth="1.5" />
      <text x="160" y="76" textAnchor="middle" fill="#60A5FA" fontSize="14" fontFamily="monospace" fontWeight="bold">
        180°C · 15m
      </text>
      <rect x="114" y="122" width="92" height="58" rx="14" fill="#334155" />
      <rect x="148" y="136" width="24" height="36" rx="6" fill="#94A3B8" />
    </svg>
  );
}

export function ProductMedia({ product, className = '' }: ProductMediaProps) {
  const [imgError, setImgError] = useState(false);

  if (product.imageUrl && !imgError) {
    return (
      <div className={`relative aspect-[4/3] w-full overflow-hidden bg-slate-50 ${className}`}>
        <img
          src={product.imageUrl}
          alt={`${product.brand} ${product.name}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </div>
    );
  }

  if (product.svgIllustrationKey) {
    return (
      <div className={`relative aspect-[4/3] w-full overflow-hidden bg-slate-50 ${className}`}>
        <CustomSvgIllustration kind={product.svgIllustrationKey} />
      </div>
    );
  }

  return (
    <div
      className={`relative aspect-[4/3] w-full overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50/40 to-purple-50/40 flex flex-col items-center justify-center p-6 text-center ${className}`}
    >
      <Package className="w-9 h-9 text-blue-600/70 mb-2" aria-hidden="true" />
      <span className="text-xs font-medium text-slate-500">{product.brand}</span>
      <span className="text-sm font-semibold text-slate-800 line-clamp-2 mt-0.5">
        {product.name}
      </span>
    </div>
  );
}
