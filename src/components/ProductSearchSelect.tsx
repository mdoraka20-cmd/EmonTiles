import React, { useState, useRef, useEffect } from 'react';
import { Product } from '../types';
import { formatMoney } from '../utils/numberWords';
import { Search, X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { DBL_CERAMICS_MIN_ID, DBL_CERAMICS_MAX_ID } from '../data/dblCeramicsProducts';

interface ProductSearchSelectProps {
  products: Product[];
  selectedProductId: number | string | null;
  onSelectProduct: (product: Product | null) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  addedProductIds?: number[];
  addedProductCodes?: string[];
  defaultInStockOnly?: boolean;
}

const normalizeSearchToken = (s: string) => s.toLowerCase().replace(/[\s\-_*]+/g, '');

export const ProductSearchSelect: React.FC<ProductSearchSelectProps> = ({
  products,
  selectedProductId,
  onSelectProduct,
  placeholder,
  className = '',
  disabled = false,
  addedProductIds = [],
  addedProductCodes = [],
  defaultInStockOnly = false,
}) => {
  const { tr } = useLanguage();
  const resolvedPlaceholder =
    placeholder ||
    tr(
      'পণ্য কোড বা নাম লিখুন (কিবোর্ড দিয়ে খুঁজুন)...',
      'Type product code or name (search with keyboard)...'
    );
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [inStockOnly, setInStockOnly] = useState<boolean>(defaultInStockOnly);
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [visibleLimit, setVisibleLimit] = useState(() => Math.max(2000, products.length));

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // Find currently selected product
  const selectedProd = products.find((p) => String(p.id) === String(selectedProductId)) || null;

  const categories = React.useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.category && p.category.trim()) {
        set.add(p.category.trim());
      }
    });
    return Array.from(set).sort();
  }, [products]);

  // Filter & rank ALL matching products (no hard 40/50 cap hiding catalog or newly added products)
  const filteredProducts = React.useMemo(() => {
    let base =
      selectedCategory === 'all'
        ? products
        : products.filter((p) => (p.category || '').trim() === selectedCategory);
    if (inStockOnly) {
      base = base.filter((p) => (p.stockBox || 0) > 0 || (p.stockPiece || 0) > 0 || (p.stockSft || 0) > 0);
    }

    const q = query.toLowerCase().trim();
    if (!q) {
      // Show newly added custom products (outside built-in catalog IDs, newest first) at top, followed by full catalog
      const isCustomId = (id: number) =>
        id > 3010770 && (id < DBL_CERAMICS_MIN_ID || id > DBL_CERAMICS_MAX_ID);
      return [...base].sort((a, b) => {
        const aCustom = isCustomId(a.id) ? 1 : 0;
        const bCustom = isCustomId(b.id) ? 1 : 0;
        if (aCustom !== bCustom) return bCustom - aCustom;
        if (aCustom && bCustom) return b.id - a.id;
        return a.id - b.id;
      });
    }

    const qNorm = normalizeSearchToken(q);

    const scored: Array<{ prod: Product; score: number }> = [];
    for (const p of base) {
      const code = (p.code || '').toLowerCase();
      const name = (p.name || '').toLowerCase();
      const cat = (p.category || '').toLowerCase();
      const vendor = (p.vendor || '').toLowerCase();
      const idStr = String(p.id);
      const sizeTokens = p.w && p.h ? [`${p.w}x${p.h}`, `${p.w}*${p.h}`, `${p.w} x ${p.h}`] : [];

      const codeNorm = normalizeSearchToken(code);
      const nameNorm = normalizeSearchToken(name);

      let score = 0;
      if (code === q || idStr === q || (qNorm && codeNorm === qNorm)) {
        score = 100;
      } else if (code.startsWith(q) || (qNorm && codeNorm.startsWith(qNorm))) {
        score = 80;
      } else if (name.startsWith(q) || (qNorm && nameNorm.startsWith(qNorm))) {
        score = 65;
      } else if (
        code.includes(q) ||
        name.includes(q) ||
        (qNorm && (codeNorm.includes(qNorm) || nameNorm.includes(qNorm)))
      ) {
        score = 45;
      } else if (
        cat.includes(q) ||
        vendor.includes(q) ||
        idStr.includes(q) ||
        sizeTokens.some((sz) => sz.includes(q) || (qNorm && normalizeSearchToken(sz).includes(qNorm)))
      ) {
        score = 25;
      }

      if (score > 0) {
        scored.push({ prod: p, score });
      }
    }

    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.prod.id - b.prod.id;
    });

    return scored.map((s) => s.prod);
  }, [products, query, selectedCategory, inStockOnly]);

  const visibleProducts = React.useMemo(
    () => filteredProducts.slice(0, visibleLimit),
    [filteredProducts, visibleLimit]
  );

  // Reset highlighted index & visible window when filter changes
  useEffect(() => {
    setHighlightedIndex(0);
    setVisibleLimit(Math.max(2000, products.length));
  }, [query, selectedCategory, inStockOnly, products.length]);

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Focus search input only when dropdown opens
  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    }
  }, [isOpen]);

  // Scroll active item into view
  useEffect(() => {
    if (isOpen && listRef.current && listRef.current.children[highlightedIndex]) {
      const activeEl = listRef.current.children[highlightedIndex] as HTMLElement;
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [highlightedIndex, isOpen]);

  const handleListScroll = () => {
    const el = listRef.current;
    if (!el) return;
    if (visibleLimit < filteredProducts.length && el.scrollTop + el.clientHeight >= el.scrollHeight - 80) {
      setVisibleLimit((prev) => Math.min(filteredProducts.length, prev + 120));
    }
  };

  const handleSelect = (prod: Product) => {
    onSelectProduct(prod);
    setQuery('');
    setIsOpen(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelectProduct(null);
    setQuery('');
    setIsOpen(false);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;

    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter') {
        setIsOpen(true);
        e.preventDefault();
        return;
      }
    }

    if (isOpen) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightedIndex((prev) => {
          const next = prev < filteredProducts.length - 1 ? prev + 1 : 0;
          if (next >= visibleLimit) {
            setVisibleLimit(Math.min(filteredProducts.length, next + 120));
          }
          return next;
        });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedIndex((prev) => {
          const next = prev > 0 ? prev - 1 : Math.max(0, filteredProducts.length - 1);
          if (next >= visibleLimit) {
            setVisibleLimit(filteredProducts.length);
          }
          return next;
        });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filteredProducts[highlightedIndex]) {
          handleSelect(filteredProducts[highlightedIndex]);
        }
      } else if (e.key === 'Escape') {
        setIsOpen(false);
      }
    }
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {/* Search Input Box */}
      <div
        onClick={() => {
          if (!disabled) {
            setIsOpen(true);
            inputRef.current?.focus();
          }
        }}
        className={`flex items-center gap-1.5 bg-white border rounded px-2.5 py-1 text-xs transition cursor-text shadow-2xs ${
          isOpen ? 'border-emerald-600 ring-1 ring-emerald-500' : 'border-slate-300 hover:border-slate-400'
        } ${disabled ? 'opacity-60 cursor-not-allowed bg-slate-100' : ''}`}
      >
        <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />

        {selectedProd && !isOpen ? (
          <div className="flex items-center justify-between gap-1.5 flex-1 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
              <span className="font-mono font-bold text-emerald-900 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded text-[11px] shrink-0">
                {selectedProd.code}
              </span>
              <span className="font-semibold text-slate-900 truncate text-[11px] min-w-0">
                {selectedProd.name}
              </span>
              {selectedProd.isTile && selectedProd.w && selectedProd.h && (
                <span className="text-[10px] text-slate-500 bg-slate-100 px-1 rounded font-mono shrink-0">
                  {selectedProd.w}x{selectedProd.h}"
                </span>
              )}
              {selectedProd.grade && (
                <span
                  className={`text-[10px] font-bold px-1 rounded shrink-0 ${
                    selectedProd.grade === 'A'
                      ? 'bg-emerald-100 text-emerald-800'
                      : selectedProd.grade === 'B'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  Gr-{selectedProd.grade}
                </span>
              )}
            </div>
            <span className="text-[10px] font-mono font-bold text-blue-700 shrink-0 whitespace-nowrap">
              [{tr('স্টক:', 'Stock:')} {selectedProd.stockBox || 0}/{String(selectedProd.stockPiece || 0).padStart(2, '0')}]
            </span>
            {!disabled && (
              <button
                type="button"
                onClick={handleClear}
                className="p-0.5 hover:bg-slate-200 rounded text-slate-400 hover:text-slate-600 cursor-pointer shrink-0"
                title={tr('মুছুন', 'Clear')}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ) : (
          <input
            ref={inputRef}
            type="text"
            disabled={disabled}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
            onKeyDown={handleKeyDown}
            placeholder={selectedProd ? `${selectedProd.code} - ${selectedProd.name}` : resolvedPlaceholder}
            className="w-full bg-transparent border-none outline-none font-medium text-slate-900 placeholder:text-slate-400 text-xs"
          />
        )}

        {isOpen && query && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setQuery('');
              inputRef.current?.focus();
            }}
            className="p-0.5 text-slate-400 hover:text-slate-600 rounded"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Dropdown Suggestions List */}
      {isOpen && !disabled && (
        <div className="absolute left-0 top-full mt-1 z-50 w-[min(92vw,540px)] min-w-full bg-white border border-slate-300 rounded-lg shadow-xl overflow-hidden max-h-80 flex flex-col text-xs animate-in fade-in duration-100">
          <div className="bg-slate-100 px-2.5 py-1.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-semibold text-slate-600">
            <div className="flex items-center gap-1.5">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                className="bg-white border border-slate-300 rounded px-1.5 py-0.5 text-[11px] text-slate-800 font-semibold max-w-[150px]"
              >
                <option value="all">{tr(`সব ক্যাটাগরি (${products.length})`, `All Categories (${products.length})`)}</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <label
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1 bg-white border border-slate-300 rounded px-1.5 py-0.5 text-[10px] font-bold text-slate-700 cursor-pointer select-none"
              >
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => setInStockOnly(e.target.checked)}
                  className="accent-emerald-700"
                />
                {tr('স্টক আছে', 'In Stock')}
              </label>
              <span className="hidden sm:inline text-[10px] text-slate-500">
                {tr('↑ ↓ Enter', '↑ ↓ Enter')}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-emerald-800 font-bold">
                {visibleProducts.length}/{filteredProducts.length} {tr('টি পণ্য', 'Items')}
              </span>
              {visibleLimit < filteredProducts.length && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setVisibleLimit(filteredProducts.length);
                  }}
                  className="px-1.5 py-0.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded text-[10px] font-bold cursor-pointer"
                >
                  {tr('সব দেখুন', 'Show All')}
                </button>
              )}
            </div>
          </div>

          <ul
            ref={listRef}
            onScroll={handleListScroll}
            className="overflow-y-auto divide-y divide-slate-100 flex-1"
          >
            {visibleProducts.map((p, idx) => {
              const isSelected = String(p.id) === String(selectedProductId);
              const isHighlighted = idx === highlightedIndex;
              const isAlreadyAdded =
                addedProductIds.includes(p.id) ||
                (Boolean(p.code?.trim()) &&
                  addedProductCodes.includes(p.code.trim().toLowerCase()));

              return (
                <li
                  key={p.id}
                  onClick={() => handleSelect(p)}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  className={`px-3 py-2 cursor-pointer transition flex items-center justify-between gap-2 ${
                    isAlreadyAdded
                      ? 'bg-amber-50/70 text-slate-600'
                      : isHighlighted
                      ? 'bg-emerald-50 text-emerald-950 font-medium'
                      : 'hover:bg-slate-50 text-slate-800'
                  } ${isSelected ? 'border-l-4 border-emerald-600 bg-emerald-50/70' : ''}`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="font-mono font-bold text-xs bg-slate-200 text-slate-800 px-1.5 py-0.5 rounded shrink-0">
                      {p.code}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-slate-900 text-xs truncate">{p.name}</span>
                        {isAlreadyAdded && (
                          <span className="text-[10px] font-bold text-rose-700 bg-rose-100 border border-rose-200 px-1.5 rounded">
                            {tr('ইতিমধ্যে যোগ করা', 'Already Added')}
                          </span>
                        )}
                        {p.vendor && (
                          <span className="text-[10px] text-purple-700 bg-purple-50 border border-purple-200 px-1.5 rounded font-medium">
                            {p.vendor}
                          </span>
                        )}
                        {p.grade && (
                          <span
                            className={`text-[10px] font-bold px-1.5 rounded ${
                              p.grade === 'A'
                                ? 'bg-emerald-100 text-emerald-800'
                                : p.grade === 'B'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {tr(`গ্রেড ${p.grade}`, `Grade ${p.grade}`)}
                          </span>
                        )}
                        {p.isTile && p.w && p.h && (
                          <span className="text-[10px] text-slate-500 bg-slate-100 px-1 rounded font-mono">
                            ({p.w}x{p.h}")
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-500 flex items-center gap-3 mt-0.5">
                        <span>{tr('ক্যাটাগরি:', 'Category:')} {p.category || 'Tiles'}</span>
                        <span className="text-emerald-700 font-semibold font-mono">
                          {tr('দর:', 'Rate:')} ৳{formatMoney(p.price || 0)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Stock Information Pills */}
                  <div className="text-right shrink-0">
                    <div className="font-mono text-[11px] font-bold text-cyan-900 bg-cyan-50 border border-cyan-200 px-2 py-0.5 rounded">
                      {p.stockBox || 0} {tr('বক্স', 'Box')} | {p.stockPiece || 0} {tr('পিস', 'Pcs')}
                    </div>
                    {p.isTile && (
                      <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                        {(p.stockSft || 0).toFixed(1)} SFT
                      </div>
                    )}
                  </div>
                </li>
              );
            })}

            {visibleLimit < filteredProducts.length && (
              <li className="p-2 text-center bg-slate-50">
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setVisibleLimit((prev) => Math.min(filteredProducts.length, prev + 150));
                  }}
                  className="px-3 py-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-bold rounded text-[11px] cursor-pointer"
                >
                  {tr(
                    `আরও ${filteredProducts.length - visibleLimit} টি পণ্য দেখুন...`,
                    `Load ${filteredProducts.length - visibleLimit} more items...`
                  )}
                </button>
              </li>
            )}

            {filteredProducts.length === 0 && (
              <li className="p-4 text-center text-slate-400">
                {tr(
                  `"${query}" নামে কোনো পণ্য পাওয়া যায়নি।`,
                  `No product found matching "${query}".`
                )}
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
};
