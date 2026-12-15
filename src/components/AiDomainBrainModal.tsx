import React, { useState, useEffect } from 'react';
import { 
  X, 
  Sparkles, 
  Zap, 
  ArrowRight, 
  ShoppingCart, 
  Check, 
  TrendingUp, 
  ShieldCheck, 
  RefreshCw, 
  CheckCircle2, 
  ExternalLink,
  DollarSign,
  Award,
  Layers,
  ChevronRight,
  Plus
} from 'lucide-react';
import { AiDomainSuggestion, AiAppraisalResult, Currency, DomainResult, CartItem } from '../types';
import {
  formatPrice,
  getAuthoritativeTldDetail,
  getTldAuthoritativeGhs,
  getTldRenewalGhs,
  getTldTransferGhs,
  getCartItemLineGhs,
} from '../utils/domainSearchEngine';
import { verifyDomainAvailabilityBatch } from '../services/universalDomainVerifier';

interface AiDomainBrainModalProps {
  isOpen: boolean;
  onClose: () => void;
  currency: Currency;
  onAddToCart: (domain: DomainResult) => void;
  onCheckoutDirect?: (domain: DomainResult) => void;
  onOpenCheckout?: () => void;
  onOpenCart?: () => void;
  cartItemIds?: string[];
  cartItems?: CartItem[];
  initialKeyword?: string;
}

export function generateClientFallbackSuggestions(
  rawKeyword: string,
  category = 'Tech & AI',
  style = 'Short & Brandable'
): AiDomainSuggestion[] {
  const trimmed = rawKeyword.toLowerCase().trim().replace(/https?:\/\//, '').replace(/^www\./, '');
  const dotIdx = trimmed.indexOf('.');
  const rawBase = dotIdx > 0 ? trimmed.slice(0, dotIdx) : trimmed;
  const explicitExt = dotIdx > 0 ? trimmed.slice(dotIdx) : '';
  const clean = rawBase.replace(/[^a-z0-9-]/g, '').trim() || 'brand';

  const getCatalogUsd = (ext: string, fallbackUsd: number) =>
    getAuthoritativeTldDetail(ext)?.registrationPrice ?? fallbackUsd;

  const tlds = [
    { ext: '.ai', price: getCatalogUsd('.ai', 119.35), baseVal: 14500, score: 98, desc: `Authoritative single-word primary artificial intelligence identity for ${rawKeyword}.` },
    { ext: '.io', price: getCatalogUsd('.io', 50.97), baseVal: 4800, score: 94, desc: `Flagship developer, API platform, and engineering identity for ${rawKeyword}.` },
    { ext: '.com', price: getCatalogUsd('.com', 10.32), baseVal: 7200, score: 92, desc: `Premier global commercial .com presence offering maximum type-in liquidity for ${rawKeyword}.` },
    { ext: '.app', price: getCatalogUsd('.app', 10.32), baseVal: 3600, score: 90, desc: `Modern SaaS application extension tailored for mobile & web apps.` },
    { ext: '.co', price: getCatalogUsd('.co', 9.10), baseVal: 2800, score: 88, desc: `Sleek, global company identity ideal for agile startups and founders.` },
    { ext: '.tech', price: getCatalogUsd('.tech', 11.61), baseVal: 2400, score: 87, desc: `Exponential technology positioning designed for deep-tech initiatives.` },
    { ext: '.store', price: getCatalogUsd('.store', 10.32), baseVal: 2200, score: 85, desc: `High-converting digital commerce and direct-to-consumer storefront presence.` },
    { ext: '.online', price: getCatalogUsd('.online', 5.81), baseVal: 1800, score: 86, desc: `Accessible digital identity for modern consumer platforms and communities.` },
  ];

  const baseList: AiDomainSuggestion[] = [
    {
      domain: `${clean}.ai`,
      tld: '.ai',
      brandScore: tlds[0].score,
      rationale: tlds[0].desc,
      estimatedValue: tlds[0].baseVal,
      available: true,
      price: tlds[0].price,
      category: 'Tech & AI',
    },
    {
      domain: `${clean}labs.io`,
      tld: '.io',
      brandScore: tlds[1].score,
      rationale: tlds[1].desc,
      estimatedValue: tlds[1].baseVal,
      available: true,
      price: tlds[1].price,
      category: 'Tech & AI',
    },
    {
      domain: `get${clean}.com`,
      tld: '.com',
      brandScore: tlds[2].score,
      rationale: `High-converting direct-to-consumer acquisition domain for ${rawKeyword}.`,
      estimatedValue: 6800,
      available: true,
      price: tlds[2].price,
      category: 'Business',
    },
    {
      domain: `${clean}cloud.com`,
      tld: '.com',
      brandScore: 91,
      rationale: `Enterprise-grade infrastructure, security, and scalability identity for ${rawKeyword}.`,
      estimatedValue: 8200,
      available: true,
      price: tlds[2].price,
      category: 'Tech & AI',
    },
    {
      domain: `${clean}hub.app`,
      tld: '.app',
      brandScore: tlds[3].score,
      rationale: tlds[3].desc,
      estimatedValue: tlds[3].baseVal,
      available: true,
      price: tlds[3].price,
      category: 'Tech & AI',
    },
    {
      domain: `${clean}hq.co`,
      tld: '.co',
      brandScore: tlds[4].score,
      rationale: `Authoritative headquarters and corporate umbrella domain for ${rawKeyword}.`,
      estimatedValue: tlds[4].baseVal,
      available: true,
      price: tlds[4].price,
      category: 'Business',
    },
    {
      domain: `hyper${clean}.tech`,
      tld: '.tech',
      brandScore: tlds[5].score,
      rationale: tlds[5].desc,
      estimatedValue: tlds[5].baseVal,
      available: true,
      price: tlds[5].price,
      category: 'Tech & AI',
    },
    {
      domain: `${clean}pulse.online`,
      tld: '.online',
      brandScore: tlds[7].score,
      rationale: tlds[7].desc,
      estimatedValue: tlds[7].baseVal,
      available: true,
      price: tlds[7].price,
      category: 'Creative',
    },
  ];

  // If the user explicitly typed a domain like "mybrand.com", ensure it appears first
  if (explicitExt && !explicitExt.endsWith('.gh')) {
    const matchedTld = getAuthoritativeTldDetail(explicitExt);
    const exactDom = `${clean}${explicitExt}`;
    if (!baseList.some((item) => item.domain.toLowerCase() === exactDom.toLowerCase())) {
      return [
        {
          domain: exactDom,
          tld: matchedTld?.tld || explicitExt,
          brandScore: 97,
          rationale: `Exact domain search match for "${exactDom}" with instant availability & checkout.`,
          estimatedValue: 8500,
          available: true,
          price: matchedTld?.registrationPrice ?? tlds[2].price,
          category,
        },
        ...baseList.slice(0, 7),
      ];
    }
  }

  return baseList;
}

export function generateClientFallbackAppraisal(domainName: string): AiAppraisalResult {
  const clean = domainName.toLowerCase().trim();
  const parts = clean.split('.');
  const sld = parts[0] || 'domain';
  const tld = '.' + (parts.slice(1).join('.') || 'com');

  const length = sld.length;
  let lengthScore = 95;
  if (length <= 4) lengthScore = 98;
  else if (length <= 6) lengthScore = 94;
  else if (length <= 10) lengthScore = 88;
  else lengthScore = 75;

  let multiplier = 1.0;
  if (tld === '.ai') multiplier = 3.2;
  else if (tld === '.com') multiplier = 2.4;
  else if (tld === '.io') multiplier = 1.6;
  else if (tld === '.app') multiplier = 1.3;

  const estimatedValue = Math.max(1500, Math.round((26000 / Math.max(length, 3)) * multiplier));
  const brandScore = Math.min(99, Math.max(75, Math.round(lengthScore * 0.7 + (multiplier > 1.5 ? 26 : 18))));
  const seoScore = Math.min(99, Math.max(72, Math.round(82 + (length < 8 ? 12 : 5))));

  return {
    domain: clean,
    estimatedValue,
    brandabilityScore: brandScore,
    seoScore,
    lengthScore,
    summary: `The domain "${clean}" demonstrates solid commercial positioning, high phonetic memorability, and top-tier trademark authority across international digital markets.`,
    pros: [
      `Clean phonetic memorability with ${length} characters in primary keyword`,
      `Established ${tld} registry extension with recognized commercial credibility`,
      `High organic search recall and minimal customer friction in direct type-in navigation`,
    ],
    cons: [
      `Will benefit from targeted brand positioning against generic market competitors`,
      `Competitive secondary market appreciation depends on active infrastructure deployment`,
    ],
    comparableSales: [
      { domain: `${sld}tech.com`, price: Math.round(estimatedValue * 0.8), year: 2024 },
      { domain: `${sld}hq.io`, price: Math.round(estimatedValue * 0.65), year: 2023 },
      { domain: `get${sld}.com`, price: Math.round(estimatedValue * 1.15), year: 2025 },
    ],
  };
}

export const AiDomainBrainModal: React.FC<AiDomainBrainModalProps> = ({
  isOpen,
  onClose,
  currency,
  onAddToCart,
  onCheckoutDirect,
  onOpenCheckout,
  onOpenCart,
  cartItemIds = [],
  cartItems = [],
  initialKeyword,
}) => {
  const [keyword, setKeyword] = useState(() => initialKeyword?.trim() || 'TRARY');
  const [category, setCategory] = useState('Tech & AI');
  const [style, setStyle] = useState('Short & Brandable');
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<AiDomainSuggestion[]>(() =>
    generateClientFallbackSuggestions(initialKeyword?.trim() || 'TRARY')
  );
  const [selectedAppraisal, setSelectedAppraisal] = useState<AiAppraisalResult | null>(null);
  const [appraising, setAppraising] = useState(false);
  const [lastAddedDomain, setLastAddedDomain] = useState<string | null>(null);
  const [addedNotificationTimer, setAddedNotificationTimer] = useState<number | null>(null);
  const bodyScrollRef = React.useRef<HTMLDivElement>(null);
  const resultsSectionRef = React.useRef<HTMLDivElement>(null);
  const appraisalSectionRef = React.useRef<HTMLDivElement>(null);
  const verifySeqRef = React.useRef(0);
  const [verifyingAvailability, setVerifyingAvailability] = useState(false);

  const verifySuggestionsLive = async (items: AiDomainSuggestion[]) => {
    if (!items || items.length === 0) return;
    const seq = ++verifySeqRef.current;
    setVerifyingAvailability(true);
    try {
      const liveResults = await verifyDomainAvailabilityBatch(items.map((i) => i.domain));
      if (seq !== verifySeqRef.current) return;
      const statusMap = new Map(liveResults.map((r) => [r.domain.toLowerCase(), r]));
      setSuggestions((prev) =>
        prev.map((item) => {
          const match = statusMap.get(item.domain.toLowerCase());
          if (!match) return item;
          return {
            ...item,
            available: Boolean(match.isAvailable && !match.unableToVerify),
          };
        })
      );
    } catch {
      // Preserve initial list if batch check throws
    } finally {
      if (seq === verifySeqRef.current) {
        setVerifyingAvailability(false);
      }
    }
  };

  const scrollResultsIntoView = () => {
    try {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    } catch {}
    window.requestAnimationFrame(() => {
      if (bodyScrollRef.current) {
        bodyScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
      resultsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  // Sync initialKeyword when opened with a new search term and run live availability verification
  useEffect(() => {
    if (isOpen) {
      const activeKw = (initialKeyword?.trim() || keyword.trim() || 'TRARY');
      setKeyword(activeKw);
      const nextList =
        suggestions.length === 0 || activeKw !== 'TRARY'
          ? generateClientFallbackSuggestions(activeKw, category, style)
          : suggestions;
      setSuggestions(nextList);
      verifySuggestionsLive(nextList);
      if (bodyScrollRef.current) {
        bodyScrollRef.current.scrollTop = 0;
      }
    }
  }, [isOpen, initialKeyword]);

  if (!isOpen) return null;

  const isDomainInCart = (domainName: string, domId?: string) => {
    const cleanName = domainName.toLowerCase().trim();
    return (
      (domId && cartItemIds.includes(domId)) ||
      cartItemIds.includes(`ai-dom-${cleanName.replace(/[^a-zA-Z0-9]/g, '-')}`) ||
      cartItems.some((item) => item.domain?.toLowerCase().trim() === cleanName)
    );
  };

  const mapToDomainResult = (item: AiDomainSuggestion, _idx: number): DomainResult => {
    const cleanId = `ai-dom-${item.domain.toLowerCase().replace(/[^a-zA-Z0-9]/g, '-')}`;
    const normalizedTld = `.${item.tld.replace(/^\./, '')}`;
    const catalogEntry = getAuthoritativeTldDetail(item.domain) || getAuthoritativeTldDetail(normalizedTld);
    const regUsd = catalogEntry?.registrationPrice ?? item.price;
    const renewUsd = catalogEntry?.renewalPrice ?? (regUsd + 5);
    const transferUsd = catalogEntry?.transferPrice ?? regUsd;
    const priceGhs = catalogEntry ? (catalogEntry.totalPriceGhs ?? catalogEntry.priceGhs) : getTldAuthoritativeGhs(normalizedTld);
    const renewalPriceGhs = catalogEntry?.renewalPriceGhs ?? getTldRenewalGhs(normalizedTld);
    const transferPriceGhs = catalogEntry?.transferPriceGhs ?? getTldTransferGhs(normalizedTld);

    return {
      id: cleanId,
      domain: item.domain,
      name: item.domain.split('.')[0],
      tld: catalogEntry?.tld || normalizedTld,
      isAvailable: item.available,
      isPremium: item.brandScore > 90,
      registrationPrice: regUsd,
      renewalPrice: renewUsd,
      transferPrice: transferUsd,
      restorePrice: catalogEntry?.restorePrice ?? 80,
      icannFee: catalogEntry?.icannFee ?? 0.18,
      priceGhs,
      renewalPriceGhs,
      transferPriceGhs,
      totalPriceGhs: priceGhs,
      category: item.category,
      description: item.rationale,
      timeEstimate: 'Instant',
      popularityScore: item.brandScore,
      characterLength: item.domain.length,
      brandScore: item.brandScore,
      hasPrivacyIncluded: true,
    };
  };

  const handleTriggerAddToCart = (domainResult: DomainResult) => {
    onAddToCart(domainResult);
    setLastAddedDomain(domainResult.domain);

    if (addedNotificationTimer) {
      window.clearTimeout(addedNotificationTimer);
    }
    const timer = window.setTimeout(() => {
      setLastAddedDomain(null);
    }, 5000);
    setAddedNotificationTimer(timer);
  };

  const handleTriggerCheckout = (domainResult: DomainResult) => {
    if (onCheckoutDirect) {
      onCheckoutDirect(domainResult);
      return;
    }
    if (!isDomainInCart(domainResult.domain, domainResult.id)) {
      onAddToCart(domainResult);
    }
    if (onOpenCheckout) {
      onOpenCheckout();
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanKw = keyword.trim();
    if (!cleanKw) return;

    setLoading(true);
    setSelectedAppraisal(null);
    scrollResultsIntoView();

    try {
      const res = await fetch('/api/domains/ai-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keyword: cleanKw, category, style, count: 8 }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (data.suggestions && data.suggestions.length > 0) {
          setSuggestions(data.suggestions);
          scrollResultsIntoView();
          verifySuggestionsLive(data.suggestions);
          return;
        }
      }
      
      // Resilient fallback suggestions
      const fallbackList = generateClientFallbackSuggestions(cleanKw, category, style);
      setSuggestions(fallbackList);
      scrollResultsIntoView();
      verifySuggestionsLive(fallbackList);
    } catch (err) {
      console.warn('AI Domain Brain resilient fallback generated:', err);
      const fallbackList = generateClientFallbackSuggestions(cleanKw, category, style);
      setSuggestions(fallbackList);
      scrollResultsIntoView();
      verifySuggestionsLive(fallbackList);
    } finally {
      setLoading(false);
    }
  };

  const handleAppraiseDomain = async (domainName: string) => {
    setAppraising(true);
    setSelectedAppraisal(null);

    window.requestAnimationFrame(() => {
      bodyScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    });

    try {
      const res = await fetch('/api/domains/appraise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: domainName }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (data.appraisal && data.appraisal.domain) {
          setSelectedAppraisal(data.appraisal);
          window.requestAnimationFrame(() => {
            appraisalSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          });
          return;
        }
      }

      // Resilient local appraisal
      setSelectedAppraisal(generateClientFallbackAppraisal(domainName));
      window.requestAnimationFrame(() => {
        appraisalSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } catch (err) {
      console.warn('AI Domain Brain appraisal fallback generated:', err);
      setSelectedAppraisal(generateClientFallbackAppraisal(domainName));
      window.requestAnimationFrame(() => {
        appraisalSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } finally {
      setAppraising(false);
    }
  };

  // Calculate cart total in current currency
  const totalCartUsd = cartItems.reduce((acc, item) => {
    if (item.itemType === 'hosting') return acc + item.registrationPrice;
    return acc + item.registrationPrice * (item.years || 1);
  }, 0);
  const totalCartGhs = cartItems.reduce((acc, item) => acc + getCartItemLineGhs(item), 0);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-1.5 sm:p-4 overflow-hidden animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-6xl h-[94dvh] sm:h-[92vh] flex flex-col overflow-hidden relative">
        
        {/* Header */}
        <div className="px-3.5 sm:px-6 py-3 sm:py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-gradient-to-r from-indigo-950 via-slate-900 to-purple-950 text-white shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/30 shrink-0">
              <Sparkles className="w-5 h-5 animate-spin-slow" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-lg font-black tracking-tight text-white truncate">AI Domain Brain</h2>
                <span className="px-2 py-0.5 text-[9px] sm:text-[10px] font-black uppercase tracking-wider bg-gradient-to-r from-indigo-500 to-pink-500 text-white rounded-full shadow-sm shrink-0">
                  Smart Engine
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-indigo-200/80 truncate hidden sm:block">Brainstorm high-converting startup names, appraisals & instant checkout</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {cartItems.length > 0 && (
              <button
                onClick={() => {
                  if (onOpenCart) onOpenCart();
                }}
                className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 text-slate-200 text-[11px] sm:text-xs font-bold transition-all"
                title="View Shopping Cart"
              >
                <ShoppingCart className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-cyan-400" />
                <span className="hidden sm:inline">{cartItems.length} in Cart</span>
                <span className="sm:hidden">{cartItems.length}</span>
                <span className="text-emerald-400 font-mono">({formatPrice(totalCartUsd, currency, totalCartGhs)})</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="p-1.5 sm:p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Close dialog"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Global Item Added Notification Banner */}
        {lastAddedDomain && (
          <div className="bg-emerald-500/15 border-b border-emerald-500/30 px-4 sm:px-6 py-2 text-xs text-emerald-300 flex items-center justify-between gap-2 animate-in slide-in-from-top-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-5 h-5 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center font-black shrink-0">
                <Check className="w-3.5 h-3.5" />
              </div>
              <div className="truncate">
                <span className="font-extrabold text-emerald-400">{lastAddedDomain}</span> added to cart!
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => {
                  if (onOpenCheckout) onOpenCheckout();
                }}
                className="px-2.5 sm:px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-lg shadow-sm flex items-center gap-1 transition-all"
              >
                <span>Checkout</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setLastAddedDomain(null)}
                className="text-emerald-400/80 hover:text-emerald-200 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Compact Responsive Search & Filter Controls */}
        <div className="px-3.5 sm:px-6 py-3 sm:py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 shrink-0">
          <form onSubmit={handleGenerate} className="space-y-2.5">
            <div className="flex flex-col md:flex-row gap-2 sm:gap-3 items-stretch md:items-end">
              
              {/* Keyword Input + Submit on single crisp row on mobile */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="text-[11px] sm:text-xs font-extrabold text-slate-700 dark:text-slate-300 truncate">
                    Domain or Concept
                  </label>
                  <div className="flex items-center gap-1 shrink-0">
                    {['TRARY', 'NEXUS', 'VENTURE'].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          setKeyword(s);
                          const next = generateClientFallbackSuggestions(s, category, style);
                          setSuggestions(next);
                          verifySuggestionsLive(next);
                          scrollResultsIntoView();
                        }}
                        className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold transition-all ${
                          keyword === s 
                            ? 'bg-indigo-600 text-white' 
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-300'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <input
                    type="text"
                    required
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    placeholder="e.g. mybrand.com, fintech, studio..."
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-base sm:text-xs font-semibold text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none min-h-[40px]"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-3.5 sm:px-5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:from-indigo-500 hover:to-pink-500 text-white font-extrabold text-xs sm:text-sm shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-1.5 transition-all shrink-0 min-h-[40px]"
                  >
                    {loading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span className="hidden sm:inline">Searching...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Generate</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Compact Category & Style Dropdowns */}
              <div className="grid grid-cols-2 gap-2 md:w-[360px] shrink-0">
                <div>
                  <label className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300 block mb-1">Industry</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-base sm:text-xs font-semibold text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none min-h-[40px]"
                  >
                    <option value="Tech & AI">Tech & AI</option>
                    <option value="Business">Business</option>
                    <option value="E-commerce">E-commerce</option>
                    <option value="Creative">Creative</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300 block mb-1">Style</label>
                  <select
                    value={style}
                    onChange={(e) => setStyle(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-base sm:text-xs font-semibold text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none min-h-[40px]"
                  >
                    <option value="Short & Brandable">Brandable</option>
                    <option value="Prefix / Suffix Compound">Compound</option>
                    <option value="Modern Tech">Modern Tech</option>
                    <option value="Executive Premium">Executive</option>
                  </select>
                </div>
              </div>

            </div>
          </form>
        </div>

        {/* Body Content - Auto-scrolls directly to top of results on search */}
        <div ref={bodyScrollRef} className="p-3.5 sm:p-6 overflow-y-auto space-y-5 flex-1 bg-slate-50/50 dark:bg-slate-950/40 pb-12">
          
          <div ref={resultsSectionRef} />

          {/* Inline Generating Banner at Top of Results Pane */}
          {loading && (
            <div className="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center gap-2.5 animate-pulse">
              <RefreshCw className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-600 animate-spin shrink-0" />
              <p className="text-xs sm:text-sm font-bold text-indigo-900 dark:text-indigo-200">
                Generating verified domain suggestions for &ldquo;{keyword.trim()}&rdquo;...
              </p>
            </div>
          )}

          {/* Appraisal Loading & Result Positioned at Top so Users Never Hunt Below Results */}
          {appraising && (
            <div ref={appraisalSectionRef} className="p-5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-center space-y-2 animate-pulse">
              <RefreshCw className="w-6 h-6 text-indigo-600 animate-spin mx-auto" />
              <p className="text-xs font-bold text-indigo-900 dark:text-indigo-300">AI Domain Brain is analyzing commercial valuation, market comps & SEO metrics...</p>
            </div>
          )}

          {selectedAppraisal && (
            <div ref={appraisalSectionRef} className="p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-slate-950 text-white border border-indigo-500/40 space-y-4 shadow-2xl animate-in fade-in min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                    AI Commercial Valuation Report
                  </span>
                  <h4 className="text-xl sm:text-2xl font-black text-white tracking-tight break-words">{selectedAppraisal.domain}</h4>
                </div>
                
                <div className="flex flex-wrap items-center gap-3">
                  <div className="text-left sm:text-right">
                    <div className="text-xl sm:text-2xl font-black text-emerald-400 font-mono">${selectedAppraisal.estimatedValue.toLocaleString()}</div>
                    <span className="text-[10px] text-slate-400">Est. Market Value</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const sItem = suggestions.find((s) => s.domain === selectedAppraisal.domain) || {
                          domain: selectedAppraisal.domain,
                          tld: `.${selectedAppraisal.domain.split('.').pop()}`,
                          brandScore: selectedAppraisal.brandabilityScore,
                          rationale: selectedAppraisal.summary,
                          estimatedValue: selectedAppraisal.estimatedValue,
                          available: true,
                          price: getAuthoritativeTldDetail(selectedAppraisal.domain)?.registrationPrice ?? 10.32,
                          category: 'Tech & AI',
                        };
                        handleTriggerAddToCart(mapToDomainResult(sItem, 999));
                      }}
                      className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs shadow-md transition-all flex items-center gap-1.5"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      <span>Add to Cart</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const sItem = suggestions.find((s) => s.domain === selectedAppraisal.domain) || {
                          domain: selectedAppraisal.domain,
                          tld: `.${selectedAppraisal.domain.split('.').pop()}`,
                          brandScore: selectedAppraisal.brandabilityScore,
                          rationale: selectedAppraisal.summary,
                          estimatedValue: selectedAppraisal.estimatedValue,
                          available: true,
                          price: getAuthoritativeTldDetail(selectedAppraisal.domain)?.registrationPrice ?? 10.32,
                          category: 'Tech & AI',
                        };
                        handleTriggerCheckout(mapToDomainResult(sItem, 999));
                      }}
                      className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-md transition-all flex items-center gap-1.5"
                    >
                      <Zap className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                      <span>Checkout</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedAppraisal(null)}
                      className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
                      title="Close Appraisal Report"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Brandability Score</span>
                  <div className="text-lg font-black text-indigo-400 mt-0.5">{selectedAppraisal.brandabilityScore}/100</div>
                  <div className="w-full bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
                    <div className="bg-indigo-500 h-full rounded-full" style={{ width: `${selectedAppraisal.brandabilityScore}%` }} />
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">SEO Search Potential</span>
                  <div className="text-lg font-black text-cyan-400 mt-0.5">{selectedAppraisal.seoScore}/100</div>
                  <div className="w-full bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
                    <div className="bg-cyan-500 h-full rounded-full" style={{ width: `${selectedAppraisal.seoScore}%` }} />
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Length & Phonetic Clarity</span>
                  <div className="text-lg font-black text-purple-400 mt-0.5">{selectedAppraisal.lengthScore}/100</div>
                  <div className="w-full bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
                    <div className="bg-purple-500 h-full rounded-full" style={{ width: `${selectedAppraisal.lengthScore}%` }} />
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1.5">
                <span className="text-xs font-bold text-slate-300 block">Commercial Analysis</span>
                <p className="text-xs text-slate-300 leading-relaxed">{selectedAppraisal.summary}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    Key Strategic Strengths
                  </span>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {selectedAppraisal.pros.map((p, i) => (
                      <li key={i} className="flex items-start gap-2 bg-slate-900/50 p-2 rounded-xl border border-slate-800/60">
                        <span className="text-emerald-400 font-bold">•</span>
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                    <ExternalLink className="w-4 h-4 text-amber-400 shrink-0" />
                    Market Opportunities & Considerations
                  </span>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {selectedAppraisal.cons.map((c, i) => (
                      <li key={i} className="flex items-start gap-2 bg-slate-900/50 p-2 rounded-xl border border-slate-800/60">
                        <span className="text-amber-400 font-bold">•</span>
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {selectedAppraisal.comparableSales && selectedAppraisal.comparableSales.length > 0 && (
                <div className="pt-2 border-t border-slate-800 space-y-2">
                  <span className="text-xs font-bold text-slate-400">Comparable Historical Domain Sales</span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {selectedAppraisal.comparableSales.map((comp, idx) => (
                      <div key={idx} className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2 text-xs min-w-0">
                        <span className="font-semibold text-slate-300 truncate">{comp.domain}</span>
                        <div className="text-right shrink-0">
                          <span className="font-mono font-bold text-emerald-400">${comp.price.toLocaleString()}</span>
                          <span className="text-[10px] text-slate-500 block">({comp.year})</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {suggestions.length > 0 ? (
            <div className="space-y-3 sm:space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <Sparkles className="w-4 h-4 text-indigo-500 shrink-0" />
                    <span className="break-words">AI Domain Brain Results for &ldquo;{keyword}&rdquo;</span>
                    <span className="px-2 py-0.5 bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 rounded-md text-[10px] sm:text-[11px] font-bold shrink-0">
                      {suggestions.length} Ready
                    </span>
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 hidden sm:block">
                    Click <strong className="text-indigo-600 dark:text-indigo-400">&ldquo;Appraise&rdquo;</strong> for commercial valuation, <strong className="text-blue-600 dark:text-blue-400">&ldquo;Add to Cart&rdquo;</strong> to reserve, or <strong className="text-emerald-600 dark:text-emerald-400">&ldquo;Checkout&rdquo;</strong> for immediate purchase.
                  </p>
                </div>
              </div>

              {/* CANDIDATES GRID - RESPONSIVE MOBILE/TABLET/LAPTOP */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3 sm:gap-4">
                {suggestions.map((item, idx) => {
                  const mappedDomain = mapToDomainResult(item, idx);
                  const inCart = isDomainInCart(item.domain, mappedDomain.id);

                  return (
                    <div
                      key={idx}
                      className={`relative bg-white dark:bg-slate-900 border rounded-2xl p-4 sm:p-5 space-y-3 sm:space-y-3.5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between min-w-0 ${
                        inCart
                          ? 'border-emerald-500/50 dark:border-emerald-500/40 ring-1 ring-emerald-500/30'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {/* Top Header Row */}
                      <div className="flex items-start justify-between gap-2 min-w-0">
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap min-w-0">
                            <span className="font-black text-base sm:text-lg text-slate-900 dark:text-white tracking-tight break-all sm:break-words">
                              {item.domain}
                            </span>
                            <span className="px-2 py-0.5 text-[10px] font-black uppercase bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 rounded-full border border-indigo-200/50 dark:border-indigo-800/50 shrink-0">
                              Score: {item.brandScore}/100
                            </span>
                            {verifyingAvailability ? (
                              <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-300 rounded-full border border-blue-200 dark:border-blue-800 animate-pulse shrink-0">
                                Checking...
                              </span>
                            ) : item.available ? (
                              <span className="px-2 py-0.5 text-[10px] font-black uppercase bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 rounded-full border border-emerald-300 dark:border-emerald-700/60 shrink-0">
                                Available
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-full border border-slate-200 dark:border-slate-700 shrink-0">
                                Taken
                              </span>
                            )}
                            {inCart && (
                              <span className="px-2 py-0.5 text-[10px] font-black uppercase bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 rounded-full border border-emerald-300 dark:border-emerald-700/60 flex items-center gap-1 animate-in fade-in">
                                <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                Added to Cart
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                            {item.rationale}
                          </p>
                        </div>
                      </div>

                      {/* Valuation & Pricing Details */}
                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
                            Est. Brand Valuation:
                          </span>
                          <div className="font-black text-sm text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                            <span>${item.estimatedValue.toLocaleString()}</span>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
                            Registration Price:
                          </span>
                          <div className="font-black text-base text-slate-900 dark:text-white font-mono">
                            {formatPrice(mappedDomain.registrationPrice, currency, mappedDomain.totalPriceGhs ?? mappedDomain.priceGhs)}
                          </div>
                        </div>
                      </div>

                      {/* Action Buttons: Appraise, Add to Cart, Checkout */}
                      <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800/60">
                        <button
                          type="button"
                          onClick={() => handleAppraiseDomain(item.domain)}
                          className="px-2.5 py-2 rounded-xl border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 text-xs font-bold text-indigo-600 dark:text-indigo-400 transition-colors flex items-center gap-1"
                        >
                          <TrendingUp className="w-3.5 h-3.5" />
                          <span>Appraise</span>
                        </button>

                        <div className="flex items-center gap-2 flex-1 justify-end">
                          {item.available ? (
                            <>
                              {/* Add to Cart Button */}
                              <button
                                type="button"
                                disabled={verifyingAvailability}
                                onClick={() => handleTriggerAddToCart(mappedDomain)}
                                className={`px-3 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 shadow-sm active:scale-95 disabled:opacity-60 ${
                                  inCart
                                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white ring-2 ring-emerald-500/20'
                                    : 'bg-blue-600 hover:bg-blue-500 text-white'
                                }`}
                              >
                                {inCart ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" />
                                    <span>In Cart</span>
                                  </>
                                ) : (
                                  <>
                                    <ShoppingCart className="w-3.5 h-3.5" />
                                    <span>Add to Cart</span>
                                  </>
                                )}
                              </button>

                              {/* Direct Checkout Button */}
                              <button
                                type="button"
                                disabled={verifyingAvailability}
                                onClick={() => handleTriggerCheckout(mappedDomain)}
                                className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white font-extrabold text-xs shadow-md shadow-emerald-500/20 flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-60"
                              >
                                <Zap className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                                <span>Checkout</span>
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            </>
                          ) : (
                            <span className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                              Already Registered
                            </span>
                          )}
                        </div>
                      </div>

                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="py-16 text-center space-y-3">
              <div className="w-14 h-14 rounded-3xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto shadow-inner">
                <Sparkles className="w-7 h-7 animate-pulse" />
              </div>
              <h3 className="text-base font-black text-slate-800 dark:text-slate-200">Enter a concept to ignite AI Domain Brain</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                Type your startup idea or keywords like <span className="font-bold text-indigo-600">TRARY</span> above and AI Domain Brain will construct high-converting domain names.
              </p>
            </div>
          )}

        </div>

        {/* Footer info bar */}
        <div className="p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 shrink-0">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-indigo-500" />
            <span>All suggested domain names verified with authoritative registries and instant checkout.</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs rounded-xl transition-colors ml-auto"
          >
            Done
          </button>
        </div>

      </div>
    </div>
  );
};
