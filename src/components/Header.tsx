import { useState } from 'react';
import { Heart, Menu, X } from 'lucide-react';

interface HeaderProps {
  wishlistCount: number;
  activeView: 'discover' | 'deals' | 'admin' | 'product';
  onNavigateHome: (section?: 'discover' | 'deals') => void;
  onNavigateAdmin: () => void;
  onOpenMatcher: () => void;
  onOpenApiGuide: () => void;
  onOpenWishlist: () => void;
}

export function Header({
  wishlistCount,
  activeView,
  onNavigateHome,
  onNavigateAdmin,
  onOpenMatcher,
  onOpenApiGuide,
  onOpenWishlist,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (fn: () => void) => {
    setMobileMenuOpen(false);
    fn();
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleNav(() => onNavigateHome('discover'));
          }}
          className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
        >
          Smart Deals <span className="text-blue-600">India</span>
        </a>

        {/* Zone 2: Concise single-line nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={() => onNavigateHome('discover')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
              activeView === 'discover'
                ? 'text-blue-600 border-blue-600'
                : 'border-transparent hover:text-slate-900 hover:border-slate-300'
            }`}
          >
            Discover
          </button>
          <button
            type="button"
            onClick={() => onNavigateHome('deals')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
              activeView === 'deals'
                ? 'text-blue-600 border-blue-600'
                : 'border-transparent hover:text-slate-900 hover:border-slate-300'
            }`}
          >
            Best Deals
          </button>
          <button
            type="button"
            onClick={onNavigateAdmin}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
              activeView === 'admin'
                ? 'text-purple-700 border-purple-600'
                : 'border-transparent hover:text-purple-700 hover:border-purple-300'
            }`}
          >
            Add Product Link
          </button>
          <button
            type="button"
            onClick={onOpenMatcher}
            className="py-1 border-b-2 border-transparent hover:text-purple-700 hover:border-purple-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            AI Matcher
          </button>
          <button
            type="button"
            onClick={onOpenApiGuide}
            className="py-1 border-b-2 border-transparent hover:text-slate-900 hover:border-slate-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            API Guide
          </button>
        </nav>

        {/* Zone 3: 1 Primary Action (+ mobile menu trigger on <md) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenWishlist}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            <Heart className="w-4 h-4" aria-hidden="true" />
            <span>Wishlist</span>
            <span className="tabular-nums font-mono text-xs bg-white/20 px-1.5 py-0.5 rounded">
              {wishlistCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Panel */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          <button
            type="button"
            onClick={() => handleNav(() => onNavigateHome('discover'))}
            className="w-full text-left px-3 py-2.5 min-h-[44px] rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            Discover
          </button>
          <button
            type="button"
            onClick={() => handleNav(() => onNavigateHome('deals'))}
            className="w-full text-left px-3 py-2.5 min-h-[44px] rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            Best Deals
          </button>
          <button
            type="button"
            onClick={() => handleNav(onNavigateAdmin)}
            className="w-full text-left px-3 py-2.5 min-h-[44px] rounded-lg text-sm font-semibold text-purple-700 hover:bg-purple-50 cursor-pointer"
          >
            Add Product Link (Admin Panel)
          </button>
          <button
            type="button"
            onClick={() => handleNav(onOpenMatcher)}
            className="w-full text-left px-3 py-2.5 min-h-[44px] rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            AI Product Matcher
          </button>
          <button
            type="button"
            onClick={() => handleNav(onOpenApiGuide)}
            className="w-full text-left px-3 py-2.5 min-h-[44px] rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            Connect Real APIs
          </button>
        </div>
      )}
    </header>
  );
}
