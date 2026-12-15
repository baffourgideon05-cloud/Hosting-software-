import React, { useState, useEffect, useRef } from 'react';
import { 
  Search, 
  Sparkles, 
  Globe, 
  ShieldCheck, 
  ShoppingCart, 
  Zap, 
  ArrowRight, 
  Lock, 
  RefreshCw, 
  HelpCircle, 
  Layers, 
  ChevronLeft,
  ChevronRight,
  X
} from 'lucide-react';
import { DomainResult, ViewMode, Currency, TLDDetail } from '../types';
import { formatPrice, getActiveTldCatalog, parseDomainSearchInput } from '../utils/domainSearchEngine';
import { HeroSearch } from './HeroSearch';
import { SearchFiltersBar } from './SearchFiltersBar';
import { DomainCard } from './DomainCard';
import { systemDatabase } from '../services/systemDatabase';

interface DomainSearchSystemPageProps {
  searchQuery: string;
  activeQuery: string;
  onQueryChange: (query: string) => void;
  onExecuteSearch: (queryToSearch?: string) => void;
  onClearSearch: () => void;
  suggestions: DomainResult[];
  searchHistory: string[];
  onClearHistory: () => void;
  onOpenAiBrain: () => void;
  
  // Results & Filters
  filteredResults: DomainResult[];
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  categoryFilter: string;
  onCategoryFilterChange: (cat: string) => void;
  tldFilter: string;
  onTldFilterChange: (tld: string) => void;
  priceRange: [number, number];
  onPriceRangeChange: (range: [number, number]) => void;
  sortBy: any;
  onSortByChange: (sort: any) => void;
  availabilityOnly: boolean;
  onAvailabilityOnlyChange: (val: boolean) => void;
  onResetFilters: () => void;

  // Cart & Actions
  currency: Currency;
  cartItemIds: string[];
  cartCount: number;
  wishlist: DomainResult[];
  compareList: DomainResult[];
  onAddToCart: (domain: DomainResult) => void;
  onCheckoutNowDirect: (domain: DomainResult) => void;
  onToggleWishlist: (domain: DomainResult) => void;
  onToggleCompare: (domain: DomainResult) => void;
  onOpenWhois: (domainName: string) => void;
  onOpenBroker?: (domainName: string) => void;
  onOpenTransfer?: (domainName: string) => void;
  onRetryCheck?: (domainName: string) => void;
  onOpenCart: () => void;
  onNavigateView: (view: string) => void;
}

export const DomainSearchSystemPage: React.FC<DomainSearchSystemPageProps> = ({
  searchQuery,
  activeQuery,
  onQueryChange,
  onExecuteSearch,
  onClearSearch,
  suggestions,
  searchHistory,
  onClearHistory,
  onOpenAiBrain,
  filteredResults,
  viewMode,
  onViewModeChange,
  categoryFilter,
  onCategoryFilterChange,
  tldFilter,
  onTldFilterChange,
  priceRange,
  onPriceRangeChange,
  sortBy,
  onSortByChange,
  availabilityOnly,
  onAvailabilityOnlyChange,
  onResetFilters,
  currency,
  cartItemIds,
  cartCount,
  wishlist,
  compareList,
  onAddToCart,
  onCheckoutNowDirect,
  onToggleWishlist,
  onToggleCompare,
  onOpenWhois,
  onOpenBroker,
  onOpenTransfer,
  onRetryCheck,
  onOpenCart,
  onNavigateView,
}) => {
  const [activeFaq, setActiveFaq] = useState<number | null>(null);
  const [quickTransferInput, setQuickTransferInput] = useState('');
  const [catalogTlds, setCatalogTlds] = useState<TLDDetail[]>(() => getActiveTldCatalog());
  const extensionSliderRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsub = systemDatabase.subscribe(() => {
      setCatalogTlds(getActiveTldCatalog());
    });
    return () => unsub();
  }, []);

  const scrollExtensionsSlider = (direction: 'left' | 'right') => {
    if (!extensionSliderRef.current) return;
    const distance = direction === 'left' ? -320 : 320;
    extensionSliderRef.current.scrollBy({ left: distance, behavior: 'smooth' });
  };

  // All active catalog TLD pricing chips for horizontal slider
  const popularTldChips = catalogTlds.map((t) => {
    const ghsVal = t.totalPriceGhs ?? t.priceGhs;
    const isHighlight = ['.com', '.net', '.org', '.online', '.ai'].includes(t.tld.toLowerCase());
    return {
      tld: t.tld,
      tag: t.promoTag || t.category || 'Standard',
      highlight: isHighlight,
      formattedPrice: formatPrice(t.registrationPrice, currency, ghsVal),
    };
  });

  // Premier Global Extensions
  const popularGlobalExtensions = [
    { ext: '.com', name: 'Commercial Standard', fallbackPrice: 10.32, fallbackGhs: 160, desc: 'The gold standard for international business' },
    { ext: '.net', name: 'Network Infrastructure', fallbackPrice: 11.61, fallbackGhs: 180, desc: 'High-authority tech, cloud & platform identity' },
    { ext: '.org', name: 'Organization & Non-Profit', fallbackPrice: 10.00, fallbackGhs: 155, desc: 'Trusted worldwide for communities & projects' },
    { ext: '.online', name: 'Modern Digital Space', fallbackPrice: 5.81, fallbackGhs: 90, desc: 'Dynamic identity for modern websites & platforms' },
  ].map((item) => {
    const matched = catalogTlds.find((t) => t.tld.toLowerCase() === item.ext.toLowerCase());
    const rawPrice = matched ? matched.registrationPrice : item.fallbackPrice;
    const rawGhs = matched ? (matched.totalPriceGhs ?? matched.priceGhs) : item.fallbackGhs;
    return {
      ...item,
      formattedPrice: formatPrice(rawPrice, currency, rawGhs),
    };
  });

  const handleTldQuickClick = (tld: string) => {
    const parsed = parseDomainSearchInput(searchQuery || activeQuery, catalogTlds);
    const baseName = parsed.name || 'mybrand';
    const finalQuery = `${baseName}${tld}`;
    onQueryChange(finalQuery);
    onExecuteSearch(finalQuery);
  };

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (quickTransferInput.trim()) {
      onQueryChange(quickTransferInput.trim());
      onExecuteSearch(quickTransferInput.trim());
    }
  };

  const isSearchActive = searchQuery.trim().length > 0 || activeQuery.trim().length > 0;

  const faqs = [
    {
      q: 'How fast is domain name activation and DNS propagation?',
      a: 'Domain registration is instantaneous through our real-time ICANN registrar API. Anycast DNS zones activate immediately, and global DNS propagation typically completes within 5 to 30 minutes.'
    },
    {
      q: 'Is WHOIS Privacy Protection really included free of charge?',
      a: 'Yes, 100% free forever. We automatically mask your personal phone, address, and email address from public WHOIS databases to protect you from spam and identity harvesting.'
    },
    {
      q: 'Can I transfer my existing domain to Celoxa Ghana Cloud?',
      a: 'Absolutely. You can initiate a domain transfer in minutes. We provide automated EPP authorization key verification and extend your domain registration by a full additional year upon successful transfer.'
    },
    {
      q: 'What payment methods do you accept for domain registration?',
      a: 'We accept Ghana Mobile Money (MTN MoMo, Telecel Cash, AT Money), Bank Wire Transfers, Debit/Credit Cards (Visa & Mastercard), and Client Account Credit Wallet balances.'
    }
  ];

  return (
    <div className="space-y-10 pb-20 text-slate-900 dark:text-slate-100 min-h-screen">
      
      {/* ========================================================================= */}
      {/* 1. HERO SEARCH SYSTEM BAR                                                 */}
      {/* ========================================================================= */}
      <HeroSearch
        query={searchQuery}
        onQueryChange={onQueryChange}
        onSearch={(term) => onExecuteSearch(term)}
        suggestions={suggestions}
        onSelectSuggestion={(sugg) => {
          onQueryChange(sugg.domain);
          onExecuteSearch(sugg.domain);
        }}
        searchHistory={searchHistory}
        onClearHistory={onClearHistory}
        onOpenAiBrain={onOpenAiBrain}
        currency={currency}
      />

      {/* ========================================================================= */}
      {/* 2. POPULAR TLD EXTENSIONS SLIDER & 1-CLICK SEARCH                         */}
      {/* ========================================================================= */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-500" />
              <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                Domain Extension Prices Slider
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollExtensionsSlider('left')}
                aria-label="Scroll extensions left"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollExtensionsSlider('right')}
                aria-label="Scroll extensions right"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => onNavigateView('tlds')}
                className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline flex items-center gap-1 ml-1"
              >
                <span>Browse All Extensions</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div
            ref={extensionSliderRef}
            className="flex items-stretch gap-2.5 overflow-x-auto pb-1 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {popularTldChips.map((chip) => (
              <button
                key={chip.tld}
                onClick={() => handleTldQuickClick(chip.tld)}
                className={`min-w-[116px] shrink-0 p-2.5 rounded-xl text-center border transition-all hover:scale-[1.03] ${
                  chip.highlight
                    ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-cyan-300 shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-blue-400'
                }`}
              >
                <span className="text-[9px] font-black uppercase text-slate-400 block truncate">{chip.tag}</span>
                <span className="text-sm font-black text-slate-900 dark:text-white block mt-0.5">{chip.tld}</span>
                <span className="text-[11px] font-bold text-blue-600 dark:text-cyan-400 block mt-0.5 font-mono">{chip.formattedPrice}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 2b. AI DOMAIN BRAIN QUICK LAUNCH BANNER                                   */}
      {/* ========================================================================= */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-purple-950 border border-indigo-500/30 rounded-2xl p-4 sm:p-5 text-white flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-gradient-to-tr from-indigo-500 to-pink-500 text-white shadow-lg shadow-indigo-500/30 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-black text-white">AI Domain Brain</span>
                <span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-wider bg-gradient-to-r from-indigo-500 to-pink-500 text-white rounded-full">
                  Smart Generator
                </span>
              </div>
              <p className="text-xs text-indigo-200/80 mt-0.5">
                Stuck on naming? Let AI Domain Brain brainstorm high-converting startup names, market valuations, and brand scores.
              </p>
            </div>
          </div>
          <button
            onClick={onOpenAiBrain}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:from-indigo-500 hover:to-pink-500 text-white text-xs font-black shadow-lg shadow-indigo-500/30 flex items-center gap-2 transition-all hover:scale-105 active:scale-95 shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            <span>Launch AI Domain Brain</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 3. ACTIVE SEARCH RESULTS GRID & FILTERS                                   */}
      {/* ========================================================================= */}
      {isSearchActive && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 animate-in fade-in">
          
          {/* Active Query Status Bar */}
          <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 border border-blue-500/30 rounded-2xl p-4 sm:p-5 text-white flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-blue-600/30 border border-blue-400/30 text-cyan-400">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[10px] text-blue-300 font-extrabold uppercase tracking-wider">Search Query Results</div>
                <h3 className="text-base sm:text-lg font-black text-white flex flex-wrap items-center gap-2">
                  <span>"{activeQuery || searchQuery}"</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 text-xs font-bold border border-cyan-500/30">
                    {filteredResults.length} TLDs Found
                  </span>
                  {filteredResults.some((r) => r.isCheckingLive) && (
                    <span className="px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-200 text-[11px] font-bold border border-blue-400/30 animate-pulse">
                      Verifying Live Registry...
                    </span>
                  )}
                </h3>
              </div>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
              {cartCount > 0 && (
                <button
                  onClick={onOpenCart}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-emerald-600/30 flex items-center gap-2 transition-all hover:scale-105"
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>Checkout ({cartCount})</span>
                </button>
              )}

              <button
                onClick={onClearSearch}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-extrabold text-xs rounded-xl border border-slate-700 hover:border-slate-500 transition-all flex items-center gap-2"
              >
                <X className="w-4 h-4 text-rose-400" />
                <span>Clear Search</span>
              </button>
            </div>
          </div>

          {/* Results Filter Bar */}
          <SearchFiltersBar
            resultsCount={filteredResults.length}
            viewMode={viewMode}
            onViewModeChange={onViewModeChange}
            selectedCategory={categoryFilter}
            onCategoryChange={onCategoryFilterChange}
            tldFilter={tldFilter}
            onTldFilterChange={onTldFilterChange}
            priceRange={priceRange}
            onPriceRangeChange={onPriceRangeChange}
            sortBy={sortBy}
            onSortByChange={onSortByChange}
            availabilityOnly={availabilityOnly}
            onAvailabilityOnlyChange={onAvailabilityOnlyChange}
            onResetFilters={onResetFilters}
          />

          {/* Results Display */}
          {filteredResults.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-12 text-center space-y-4 shadow-sm">
              <div className="w-16 h-16 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto text-slate-400">
                <Search className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-slate-800 dark:text-slate-200">No Domains Match Your Filters</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Try adjusting your price range, resetting TLD extensions, or unchecking availability-only filter.
              </p>
              <button
                onClick={onResetFilters}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md"
              >
                Reset All Filters
              </button>
            </div>
          ) : viewMode === 'table' ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
              <table className="w-full text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-400 font-bold uppercase text-[10px] border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="py-3 px-4">Domain</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Price</th>
                    <th className="py-3 px-4 hidden md:table-cell">Setup</th>
                    <th className="py-3 px-4 text-right">Quick Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredResults.map((domain) => (
                    <DomainCard
                      key={domain.id}
                      domain={domain}
                      viewMode={viewMode}
                      currency={currency}
                      isInCart={cartItemIds.includes(domain.id)}
                      isWishlisted={wishlist.some((w) => w.id === domain.id)}
                      isCompared={compareList.some((c) => c.id === domain.id)}
                      onAddToCart={onAddToCart}
                      onCheckoutNow={onCheckoutNowDirect}
                      onToggleWishlist={onToggleWishlist}
                      onToggleCompare={onToggleCompare}
                      onOpenWhois={onOpenWhois}
                      onOpenBroker={onOpenBroker}
                      onOpenTransfer={onOpenTransfer}
                      onRetryCheck={onRetryCheck}
                      onManageDomain={() => onNavigateView('management')}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className={
              viewMode === 'card' 
                ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6'
                : viewMode === 'compact'
                ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3'
                : 'space-y-4'
            }>
              {filteredResults.map((domain) => (
                <DomainCard
                  key={domain.id}
                  domain={domain}
                  viewMode={viewMode}
                  currency={currency}
                  isInCart={cartItemIds.includes(domain.id)}
                  isWishlisted={wishlist.some((w) => w.id === domain.id)}
                  isCompared={compareList.some((c) => c.id === domain.id)}
                  onAddToCart={onAddToCart}
                  onCheckoutNow={onCheckoutNowDirect}
                  onToggleWishlist={onToggleWishlist}
                  onToggleCompare={onToggleCompare}
                  onOpenWhois={onOpenWhois}
                  onOpenBroker={onOpenBroker}
                  onOpenTransfer={onOpenTransfer}
                  onRetryCheck={onRetryCheck}
                  onManageDomain={() => onNavigateView('management')}
                />
              ))}
            </div>
          )}

        </section>
      )}

      {/* ========================================================================= */}
      {/* 4. PREMIER GLOBAL DOMAINS SHOWCASE & ADVANTAGES                           */}
      {/* ========================================================================= */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-gradient-to-r from-blue-900/20 via-indigo-900/20 to-slate-900/40 border border-blue-500/30 rounded-3xl p-6 sm:p-8 relative overflow-hidden">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
            <div className="space-y-3 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 text-xs font-black">
                <Globe className="w-4 h-4" /> Premier Global Domain Extensions
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                Establish Universal Credibility with a <span className="text-blue-500 dark:text-cyan-400">.com</span> or <span className="text-indigo-500 dark:text-indigo-400">.net</span> Domain
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-xl">
                Maximize search engine rankings, establish international consumer trust, and secure your brand identity with official registrar delegation.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 w-full lg:w-auto shrink-0">
              {popularGlobalExtensions.map((item) => (
                <button
                  key={item.ext}
                  onClick={() => handleTldQuickClick(item.ext)}
                  className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 transition-all text-center group shadow-sm"
                >
                  <span className="text-xs font-extrabold uppercase text-blue-500 block">{item.name}</span>
                  <span className="text-xl font-black text-slate-900 dark:text-white group-hover:text-blue-500 transition-colors block mt-1">
                    {item.ext}
                  </span>
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400 block mt-1 font-mono">
                    {item.formattedPrice} /yr
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 5. DOMAIN TRANSFER & BULK OPERATIONS TOOLS                                */}
      {/* ========================================================================= */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* Transfer Box */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 space-y-4 shadow-sm flex flex-col justify-between">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-black">
                <RefreshCw className="w-3.5 h-3.5" /> Transfer Domains to Celoxa
              </div>
              <h3 className="text-xl font-black text-slate-900 dark:text-white">
                Transfer Your Existing Domains with Zero Downtime
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Consolidate your domains under one powerful, accredited dashboard. Get automated EPP verification, free DNS transfer, and an extra year of registration added.
              </p>
            </div>

            <form onSubmit={handleTransferSubmit} className="flex items-center gap-2 pt-2">
              <input
                type="text"
                value={quickTransferInput}
                onChange={(e) => setQuickTransferInput(e.target.value)}
                placeholder="Enter domain to transfer (e.g. mycompany.com)"
                className="flex-1 px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="submit"
                className="px-5 py-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-md transition-all shrink-0 flex items-center gap-1.5"
              >
                <span>Transfer</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>

          {/* Bulk Search Box */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 space-y-4 shadow-sm flex flex-col justify-between">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-black">
                <Layers className="w-3.5 h-3.5" /> Multi-Domain Bulk Search
              </div>
              <h3 className="text-xl font-black text-slate-900 dark:text-white">
                Need to Register Up to 50 Domains at Once?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Use our professional bulk lookup tool to search multiple domain names, batch import lists, check multi-TLD availability simultaneously, and checkout in one click.
              </p>
            </div>

            <div className="pt-2">
              <button
                onClick={() => onNavigateView('bulk')}
                className="w-full py-3 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
              >
                <Layers className="w-4 h-4 text-amber-400" />
                <span>Launch Bulk Domain Lookup Tool</span>
              </button>
            </div>
          </div>

        </div>
      </section>

      {/* ========================================================================= */}
      {/* 6. EVERYTHING INCLUDED WITH EVERY DOMAIN                                   */}
      {/* ========================================================================= */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center space-y-3 mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-cyan-400 text-xs font-black">
            <ShieldCheck className="w-4 h-4" /> Registrar Excellence
          </div>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
            Everything Included with Every Domain Registration
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-2xl mx-auto">
            No hidden upcharges or surprise fees. Every domain comes fully loaded with enterprise DNS and security features.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-cyan-400 flex items-center justify-center border border-blue-200 dark:border-blue-800">
              <Lock className="w-5 h-5" />
            </div>
            <h4 className="text-base font-bold text-slate-900 dark:text-white">Free WHOIS Privacy</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              We mask your contact information on public WHOIS registers forever to prevent telemarketing and spam.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-200 dark:border-emerald-800">
              <Globe className="w-5 h-5" />
            </div>
            <h4 className="text-base font-bold text-slate-900 dark:text-white">Anycast DNS Management</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Manage A, AAAA, CNAME, MX, TXT, SRV, and CAA records directly with lightning-fast Anycast routing.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center border border-purple-200 dark:border-purple-800">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h4 className="text-base font-bold text-slate-900 dark:text-white">Domain Theft Protection</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Registrar transfer locking prevents unauthorized domain hijacking and rogue transfer requests.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-200 dark:border-amber-800">
              <Zap className="w-5 h-5" />
            </div>
            <h4 className="text-base font-bold text-slate-900 dark:text-white">Email & URL Forwarding</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Redirect incoming traffic or forward domain emails to your Gmail/Outlook with zero setup fees.
            </p>
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 7. FREQUENTLY ASKED QUESTIONS                                             */}
      {/* ========================================================================= */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-black">
            <HelpCircle className="w-3.5 h-3.5 text-blue-500" /> Domain Search & Registration FAQ
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
            Common Questions About Domain Names
          </h2>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, idx) => (
            <div 
              key={idx}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm"
            >
              <button
                onClick={() => setActiveFaq(activeFaq === idx ? null : idx)}
                className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 font-bold text-xs sm:text-sm text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-cyan-400 transition-colors"
              >
                <span>{faq.q}</span>
                <ChevronRight className={`w-4 h-4 shrink-0 transition-transform ${activeFaq === idx ? 'rotate-90 text-blue-600' : 'text-slate-400'}`} />
              </button>
              {activeFaq === idx && (
                <div className="px-4 pb-4 sm:px-5 sm:pb-5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed border-t border-slate-100 dark:border-slate-800 pt-3 animate-in fade-in">
                  {faq.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

    </div>
  );
};
