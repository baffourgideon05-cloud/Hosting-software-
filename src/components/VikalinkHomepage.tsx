import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Zap, 
  ShieldCheck, 
  Server, 
  Globe, 
  CheckCircle2, 
  MessageCircle, 
  ArrowRight, 
  Sparkles, 
  Headphones, 
  HardDrive, 
  Lock, 
  Cpu, 
  DollarSign, 
  Star,
  Building,
  Check,
  ChevronRight,
  TrendingUp,
  CreditCard,
  ShoppingCart,
  Layers,
  ChevronLeft
} from 'lucide-react';
import { Currency, WhmcsHostingPackage, HostingPlan, CartItem, TLDDetail } from '../types';
import { formatPrice, getActiveTldCatalog } from '../utils/domainSearchEngine';
import { systemDatabase } from '../services/systemDatabase';
import { homepageMediaService, HomepageVisualConfig } from '../services/homepageMediaService';
import { FrontendImageSlider } from './FrontendImageSlider';
import {
  HostingDomainSelectorModal,
  HostingDomainSelectionResult,
} from './HostingDomainSelectorModal';
import {
  normalizeHostingDomainInput,
  validateHostingDomain,
} from '../utils/hostingDomainValidation';

interface VikalinkHomepageProps {
  onExecuteSearch: (query: string) => void;
  currency: Currency;
  onOpenAuthModal?: () => void;
  onOpenHostingModal?: () => void;
  onAddToCart?: (item: any, openCart?: boolean) => void;
  onOpenCart?: () => void;
  hostingPackages?: WhmcsHostingPackage[];
  cartItems?: any[];
  userDomains?: string[];
  onNavigateView?: (view: string) => void;
  onStartHostingCheckout?: (plan: HostingPlan, cycle: 'monthly' | 'annually') => void;
}

export const VikalinkHomepage: React.FC<VikalinkHomepageProps> = ({
  onExecuteSearch,
  currency,
  onOpenAuthModal,
  onOpenHostingModal,
  onAddToCart,
  onOpenCart,
  cartItems = [],
  userDomains = [],
  onNavigateView,
  onStartHostingCheckout
}) => {
  const [heroSearchInput, setHeroSearchInput] = useState('');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annually'>('annually');
  const [addedSuccessId, setAddedSuccessId] = useState<string | null>(null);
  const [domainSelectorState, setDomainSelectorState] = useState<{
    isOpen: boolean;
    plan: HostingPlan | null;
    checkoutImmediately: boolean;
  }>({ isOpen: false, plan: null, checkoutImmediately: true });

  const validUserDomains = (userDomains || [])
    .map((d) => normalizeHostingDomainInput(d))
    .filter((d) => validateHostingDomain(d).valid);

  // Dynamic Homepage Visual Customization State (Configured via Admin Portal)
  const [visualConfig, setVisualConfig] = useState<HomepageVisualConfig>(() => homepageMediaService.getConfig());
  const [catalogTlds, setCatalogTlds] = useState<TLDDetail[]>(() => getActiveTldCatalog());
  const extensionSliderRef = React.useRef<HTMLDivElement>(null);

  // Shared Web Hosting Plans directly from Web Hosting & Cloud VPS Catalogue
  const [sharedPlans, setSharedPlans] = useState<HostingPlan[]>(() => {
    const active = systemDatabase.getHostingPlans({ categoryId: 'cat-shared', status: 'active' });
    if (active.length > 0) return active;
    return systemDatabase.getHostingPlans({ status: 'active' }).slice(0, 3);
  });

  useEffect(() => {
    const unsubMedia = homepageMediaService.subscribe((cfg) => {
      setVisualConfig(cfg);
    });
    const unsubDb = systemDatabase.subscribe(() => {
      const active = systemDatabase.getHostingPlans({ categoryId: 'cat-shared', status: 'active' });
      if (active.length > 0) setSharedPlans(active);
      else setSharedPlans(systemDatabase.getHostingPlans({ status: 'active' }).slice(0, 3));
      setCatalogTlds(getActiveTldCatalog());
    });
    return () => {
      unsubMedia();
      unsubDb();
    };
  }, []);

  const scrollExtensionSlider = (dir: 'left' | 'right') => {
    if (!extensionSliderRef.current) return;
    extensionSliderRef.current.scrollBy({ left: dir === 'left' ? -320 : 320, behavior: 'smooth' });
  };

  const handleAddPlanToCart = (plan: HostingPlan) => {
    setDomainSelectorState({ isOpen: true, plan, checkoutImmediately: false });
  };

  const handleOrderNowDirect = (plan: HostingPlan) => {
    if (onStartHostingCheckout) {
      onStartHostingCheckout(plan, billingCycle);
      return;
    }
    setDomainSelectorState({ isOpen: true, plan, checkoutImmediately: true });
  };

  const handleConfirmDomainSelection = (selection: HostingDomainSelectionResult) => {
    const itemsToAdd: CartItem[] = [];
    if (selection.domainItem) itemsToAdd.push(selection.domainItem);
    itemsToAdd.push(selection.hostingItem);

    onAddToCart?.(itemsToAdd, selection.checkoutImmediately);
    setAddedSuccessId(selection.hostingItem.planId || selection.hostingItem.id);
    setDomainSelectorState({ isOpen: false, plan: null, checkoutImmediately: true });
    setTimeout(() => {
      setAddedSuccessId(null);
    }, 2000);
    if (selection.checkoutImmediately) {
      onOpenCart?.();
    }
  };

  const isPlanInCart = (planId: string) => {
    return cartItems.some(item => item.itemType === 'hosting' && item.planId === planId);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (heroSearchInput.trim()) {
      onExecuteSearch(heroSearchInput.trim());
    }
  };

  const handleTldQuickSearch = (tld: string) => {
    const term = heroSearchInput.trim() ? `${heroSearchInput.split('.')[0]}${tld}` : `mybrand${tld}`;
    onExecuteSearch(term);
  };

  const dbTlds = catalogTlds;
  const globalFeatured = [
    { ext: '.com', defaultPriceUsd: 10.32, defaultPriceGhs: 160.00, tag: 'Most Popular' },
    { ext: '.net', defaultPriceUsd: 11.61, defaultPriceGhs: 180.00, tag: 'Infrastructure' },
    { ext: '.org', defaultPriceUsd: 10.00, defaultPriceGhs: 155.00, tag: 'Non-Profit' },
    { ext: '.online', defaultPriceUsd: 5.81, defaultPriceGhs: 90.00, tag: 'Versatile Web' },
  ].map((item) => {
    const matched = dbTlds.find((t) => t.tld.toLowerCase() === item.ext.toLowerCase());
    const rawPriceUsd = matched ? matched.registrationPrice : item.defaultPriceUsd;
    const rawPriceGhs = matched ? (matched.totalPriceGhs ?? matched.priceGhs) : item.defaultPriceGhs;
    return {
      ext: item.ext,
      price: formatPrice(rawPriceUsd, currency, rawPriceGhs),
      tag: item.tag,
    };
  });

  const currentUser = systemDatabase.getCurrentUser();

  return (
    <div className="space-y-12 pb-20 text-slate-900 dark:text-slate-100 w-full min-w-0 overflow-x-hidden">

      {/* HOMEPAGE MAIN HERO WITH DYNAMIC HIGH-TECH IMAGE SLIDER SYSTEM */}
      {visualConfig.sliderEnabled !== false ? (
        <FrontendImageSlider
          onExecuteSearch={onExecuteSearch}
          currency={currency}
          onOpenHostingModal={onOpenHostingModal}
          onOpenCart={onOpenCart}
          onNavigateView={onNavigateView}
        />
      ) : (
        <section className={`relative overflow-hidden text-white px-4 sm:px-6 lg:px-8 border-b border-slate-800 flex items-center justify-center ${
          visualConfig.heroBannerHeight === 'compact' ? 'py-12 sm:py-16' :
          visualConfig.heroBannerHeight === 'cinematic' ? 'py-24 sm:py-32 min-h-[550px]' :
          'py-16 sm:py-20 min-h-[460px]'
        }`}>
          {/* Dynamic Background Image Asset */}
          <div className="absolute inset-0 z-0 overflow-hidden">
            <img 
              src={visualConfig.heroBannerUrl} 
              alt="High-Tech Cloud Infrastructure" 
              className="w-full h-full object-cover object-center scale-105 filter brightness-90 animate-in fade-in duration-700"
              referrerPolicy="no-referrer"
            />
            {/* Dynamic Darkness Overlay */}
            <div 
              className="absolute inset-0 bg-gradient-to-b from-slate-950/90 via-slate-900/80 to-slate-950/95"
              style={{ opacity: visualConfig.heroBannerOverlay }}
            />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(59,130,246,0.3),rgba(0,0,0,0))]" />
          </div>
          
          <div className="w-full min-w-0 max-w-4xl mx-auto text-center space-y-5 sm:space-y-6 relative z-10 px-1 sm:px-0">
            <h1 className="text-2xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-tight drop-shadow-md">
              Find the Perfect <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-cyan-300 to-indigo-300">Domain Name</span> in Ghana & Globally
            </h1>

            <p className="text-xs sm:text-base text-slate-200 max-w-2xl mx-auto font-normal drop-shadow leading-relaxed">
              Instant automated domain registration, full WHOIS privacy protection, real WHM/cPanel server automation, Ghana Mobile Money checkout, and ultra-fast NVMe cloud clusters.
            </p>

            {/* Quick Search Bar */}
            <form onSubmit={handleSearchSubmit} className="w-full min-w-0 max-w-full sm:max-w-xl lg:max-w-2xl mx-auto">
              <div className="relative flex items-center bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-xl sm:rounded-2xl p-1 sm:p-1.5 shadow-2xl border border-white/20 focus-within:ring-2 focus-within:ring-blue-400 transition-all w-full min-w-0 overflow-hidden gap-1 sm:gap-2">
                <div className="flex items-center flex-1 min-w-0">
                  <div className="pl-2 sm:pl-3 pr-1 sm:pr-2 text-slate-400 shrink-0">
                    <Search className="w-4 h-4 sm:w-5 sm:h-5 text-blue-500" />
                  </div>
                  <input
                    type="text"
                    value={heroSearchInput}
                    onChange={(e) => setHeroSearchInput(e.target.value)}
                    placeholder="Search domain (e.g. mybrand.com)..."
                    className="w-full min-w-0 bg-transparent text-slate-900 dark:text-white placeholder-slate-500 text-base sm:text-sm md:text-base font-bold outline-none py-1.5 sm:py-2 px-1 min-h-[40px] sm:min-h-[44px]"
                  />
                </div>
                <button
                  type="submit"
                  className="px-3.5 sm:px-6 py-2 sm:py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-extrabold text-xs sm:text-sm rounded-lg sm:rounded-xl shadow-lg shadow-blue-600/40 flex items-center justify-center gap-1.5 transition-all shrink-0 hover:scale-[1.02] min-h-[40px] sm:min-h-[44px]"
                >
                  <span>Search</span>
                  <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
              </div>
            </form>
          </div>
        </section>
      )}
      
      {/* GLOBAL PREMIER DOMAIN EXTENSIONS SHOWCASE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-gradient-to-r from-blue-900/20 via-indigo-900/20 to-slate-900/40 border border-blue-500/30 rounded-3xl p-6 sm:p-8 relative overflow-hidden">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
            <div className="space-y-3 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 text-xs font-black">
                <Globe className="w-4 h-4" /> Premier Global Domain Extensions
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                Establish Your Brand with a <span className="text-blue-500 dark:text-cyan-400">.com</span> or <span className="text-indigo-500 dark:text-indigo-400">.online</span> Domain
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-xl">
                Boost search rankings, build maximum customer trust, and secure your company identity with official .com, .net, .org, and .online extensions.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full lg:w-auto shrink-0">
              {globalFeatured.map((item) => (
                <button
                  key={item.ext}
                  onClick={() => handleTldQuickSearch(item.ext)}
                  className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 transition-all text-center group shadow-sm"
                >
                  <span className="text-xs font-extrabold uppercase text-blue-500 block">{item.tag}</span>
                  <span className="text-lg font-black text-slate-900 dark:text-white group-hover:text-blue-500 transition-colors block">
                    {item.ext}
                  </span>
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400 block mt-1 font-mono">
                    {item.price} /yr
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* INTERACTIVE ALL-EXTENSIONS PRICING SLIDER (100% Synced with Search Results) */}
          <div className="mt-6 pt-5 border-t border-blue-500/20 space-y-3 w-full min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                <span>All Domain Extension Prices</span>
                <span className="px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-600 dark:text-cyan-300 text-[10px]">
                  {dbTlds.length} Extensions
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => scrollExtensionSlider('left')}
                  className="w-8 h-8 rounded-xl bg-white/90 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors shadow-sm"
                  aria-label="Slide domain extensions left"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollExtensionSlider('right')}
                  className="w-8 h-8 rounded-xl bg-white/90 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors shadow-sm"
                  aria-label="Slide domain extensions right"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              ref={extensionSliderRef}
              className="flex items-stretch gap-3 overflow-x-auto pb-1 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden w-full min-w-0"
            >
              {dbTlds.map((tldItem) => {
                const regFormatted = formatPrice(
                  tldItem.registrationPrice,
                  currency,
                  tldItem.totalPriceGhs ?? tldItem.priceGhs
                );
                const renewFormatted = formatPrice(
                  tldItem.renewalPrice,
                  currency,
                  tldItem.renewalPriceGhs
                );
                return (
                  <button
                    key={tldItem.tld}
                    type="button"
                    onClick={() => handleTldQuickSearch(tldItem.tld)}
                    className="min-w-[148px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-cyan-400 transition-all text-left group shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-base font-black text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-cyan-400 transition-colors">
                        {tldItem.tld}
                      </span>
                      {tldItem.promoTag && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 text-[9px] font-black uppercase">
                          {tldItem.promoTag}
                        </span>
                      )}
                    </div>
                    <div className="text-sm font-black text-blue-600 dark:text-cyan-400 font-mono mt-1.5">
                      {regFormatted}
                      <span className="text-[10px] text-slate-400 font-sans font-semibold"> /yr</span>
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 font-medium truncate">
                      Renew: {renewFormatted}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* WEB HOSTING PRICING PACKAGES - AUTHENTIC SHARED WEB HOSTING FROM CATALOGUE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 text-xs font-black border border-blue-500/20">
            <Server className="w-4 h-4" /> Shared Web Hosting & Cloud Platform
          </div>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white">
            High-Performance Shared NVMe Web Hosting
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-2xl mx-auto">
            Powered by enterprise AMD EPYC & NVMe storage, cPanel control panel, 1-click installer, automated backups, and 24/7 technical support.
          </p>

          {/* Monthly / Annual Toggle */}
          <div className="flex items-center justify-center pt-2">
            <div className="bg-slate-100 dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 inline-flex items-center gap-2 shadow-sm">
              <button
                onClick={() => setBillingCycle('monthly')}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${
                  billingCycle === 'monthly'
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Monthly Billing
              </button>
              <button
                onClick={() => setBillingCycle('annually')}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 ${
                  billingCycle === 'annually'
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>Annual Billing</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 font-black text-[9px] uppercase tracking-wider">
                  SAVE UP TO 30%
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* SHARED WEB HOSTING PLAN CARDS (SHARED FROM WEB HOSTING CATALOGUE) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch">
          {sharedPlans.map((plan, idx) => {
            const isPopular = plan.badge === 'Most Popular';
            const inCart = isPlanInCart(plan.id);
            const isAnnual = billingCycle === 'annually';
            const rawPrice = isAnnual ? (plan.pricing.annual ?? 0) : (plan.pricing.monthly ?? 0);
            const isFreePlan = Boolean(plan.isFreePackage || rawPrice === 0);
            const displayPrice = formatPrice(rawPrice, currency);
            const monthlyEquivalent = isAnnual ? formatPrice(rawPrice / 12, currency) : displayPrice;

            return (
              <div
                key={plan.id}
                className={`rounded-3xl p-6 sm:p-8 space-y-6 flex flex-col justify-between transition-all relative ${
                  isPopular
                    ? 'bg-slate-900 text-white border-2 border-cyan-500 shadow-2xl md:scale-105 z-10'
                    : isFreePlan
                    ? 'bg-white dark:bg-slate-900 border-2 border-emerald-500/60 shadow-lg hover:shadow-xl'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-md hover:shadow-xl'
                }`}
              >
                {/* Badge */}
                {(plan.badge || isFreePlan) && (
                  <div className={`absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full font-black text-[10px] uppercase tracking-wider shadow-md whitespace-nowrap ${
                    isPopular 
                      ? 'bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950'
                      : isFreePlan
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950'
                      : 'bg-indigo-600 text-white'
                  }`}>
                    {isPopular ? `★ ${plan.badge} in Ghana` : (isFreePlan ? systemDatabase.formatFreePlanDuration(plan) : plan.badge)}
                  </div>
                )}

                <div className="space-y-4 pt-1">
                  <div className="flex items-center justify-between">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black ${
                      isPopular ? 'bg-cyan-500/20 text-cyan-400' : isFreePlan ? 'bg-emerald-500/15 text-emerald-500' : 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                    }`}>
                      {idx === 0 ? <Globe className="w-6 h-6" /> : idx === 1 ? <Zap className="w-6 h-6" /> : <ShieldCheck className="w-6 h-6" />}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="px-2.5 py-1 rounded-full bg-slate-800 text-slate-300 border border-slate-700 text-[10px] font-mono font-bold uppercase">
                        cPanel
                      </span>
                      {plan.freeDomainEligible && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[9px] font-black uppercase border border-emerald-500/30">
                          Free Domain
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className={`text-xl font-black ${isPopular ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                      {plan.name}
                    </h3>
                    <p className={`text-xs mt-1 leading-relaxed ${isPopular ? 'text-cyan-200' : 'text-slate-500 dark:text-slate-400'}`}>
                      {plan.shortDescription}
                    </p>
                  </div>

                  {/* Pricing Box */}
                  <div className={`pt-3 pb-1 border-t ${isPopular ? 'border-slate-800' : 'border-slate-100 dark:border-slate-800'}`}>
                    {isFreePlan ? (
                      <>
                        <div className="flex items-baseline gap-2">
                          <span className="text-3xl sm:text-4xl font-black text-emerald-500">
                            FREE
                          </span>
                          <span className="text-xs font-bold text-slate-400">
                            ({displayPrice})
                          </span>
                        </div>
                        <p className="text-[11px] font-bold mt-0.5 text-emerald-600 dark:text-emerald-400">
                          {systemDatabase.formatFreePlanDuration(plan)} • Instant Activation
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="flex items-baseline gap-1.5">
                          <span className={`text-3xl sm:text-4xl font-black ${isPopular ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                            {displayPrice}
                          </span>
                          <span className="text-xs font-bold text-slate-400">
                            {isAnnual ? '/ year' : '/ month'}
                          </span>
                        </div>
                        {isAnnual && (
                          <p className={`text-[11px] font-bold mt-0.5 ${isPopular ? 'text-cyan-300' : 'text-emerald-600 dark:text-emerald-400'}`}>
                            Equivalent to {monthlyEquivalent}/mo (Billed annually)
                          </p>
                        )}
                      </>
                    )}
                  </div>

                  {/* Quotas & Features */}
                  <ul className={`space-y-2.5 text-xs font-medium ${isPopular ? 'text-slate-200' : 'text-slate-600 dark:text-slate-300'}`}>
                    <li className="flex items-center gap-2.5">
                      <Check className={`w-4 h-4 shrink-0 ${isPopular ? 'text-cyan-400' : 'text-emerald-500'}`} />
                      <span><strong>{plan.resources.storageGb} GB</strong> Pure PCIe NVMe Storage</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check className={`w-4 h-4 shrink-0 ${isPopular ? 'text-cyan-400' : 'text-emerald-500'}`} />
                      <span><strong>{plan.resources.websites === 'unlimited' ? 'Unlimited' : plan.resources.websites}</strong> {plan.resources.websites === 1 ? 'Website Hosted' : 'Websites Hosted'}</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check className={`w-4 h-4 shrink-0 ${isPopular ? 'text-cyan-400' : 'text-emerald-500'}`} />
                      <span><strong>{plan.resources.bandwidthGb === 'unlimited' ? 'Unmetered' : `${plan.resources.bandwidthGb} GB`}</strong> High-Speed Bandwidth</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check className={`w-4 h-4 shrink-0 ${isPopular ? 'text-cyan-400' : 'text-emerald-500'}`} />
                      <span><strong>{plan.resources.ramGb} GB RAM</strong> &amp; <strong>{plan.resources.cpuCores} vCPU</strong> Compute</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check className={`w-4 h-4 shrink-0 ${isPopular ? 'text-cyan-400' : 'text-emerald-500'}`} />
                      <span><strong>{plan.resources.emailAccounts === 'unlimited' ? 'Unlimited' : `${plan.resources.emailAccounts}`}</strong> Business Mailboxes</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check className={`w-4 h-4 shrink-0 ${isPopular ? 'text-cyan-400' : 'text-emerald-500'}`} />
                      <span>{plan.resources.ssl || 'Free AutoSSL Certificate'}</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check className={`w-4 h-4 shrink-0 ${isPopular ? 'text-cyan-400' : 'text-emerald-500'}`} />
                      <span>{plan.resources.backups || 'Automated Daily Backups'}</span>
                    </li>
                    {plan.freeDomainEligible && (
                      <li className="flex items-center gap-2.5 font-bold text-emerald-600 dark:text-emerald-400">
                        <Check className="w-4 h-4 shrink-0 text-emerald-500" />
                        <span>FREE Domain Name (.com / .online)</span>
                      </li>
                    )}
                  </ul>
                </div>

                {/* Actions */}
                <div className="pt-4 space-y-2">
                  <button
                    onClick={() => handleOrderNowDirect(plan)}
                    className={`w-full py-3.5 px-4 rounded-2xl font-black text-xs transition-all flex items-center justify-center gap-2 shadow-lg ${
                      isPopular
                        ? 'bg-gradient-to-r from-cyan-400 to-blue-500 hover:from-cyan-300 hover:to-blue-400 text-slate-950 shadow-cyan-500/20 hover:scale-[1.02]'
                        : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/30 hover:scale-[1.02]'
                    }`}
                  >
                    <span>{isFreePlan ? 'Claim Free Hosting' : 'Order Now & Direct Checkout'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => handleAddPlanToCart(plan)}
                    className={`w-full py-2.5 px-4 rounded-2xl font-bold text-xs transition-all flex items-center justify-center gap-2 ${
                      addedSuccessId === plan.id
                        ? 'bg-emerald-500 text-slate-950 font-black'
                        : inCart
                        ? 'bg-slate-800 text-indigo-300 border border-indigo-500/50'
                        : isPopular
                        ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                        : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {addedSuccessId === plan.id ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-slate-950" />
                        <span>Added to Cart!</span>
                      </>
                    ) : inCart ? (
                      <>
                        <ShoppingCart className="w-4 h-4 text-indigo-400" />
                        <span>In Cart - Add Extra</span>
                      </>
                    ) : (
                      <>
                        <ShoppingCart className="w-4 h-4" />
                        <span>Add to Cart</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Link to Full Web Hosting & Cloud VPS Storefront */}
        <div className="p-6 rounded-3xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="space-y-1">
            <h4 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center justify-center sm:justify-start gap-2">
              <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Looking for Cloud VPS, WordPress Cloud, Reseller, or Dedicated Servers?</span>
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Browse our complete catalogue of 20+ enterprise hosting solutions with instant provisioning.
            </p>
          </div>

          <button
            onClick={() => onNavigateView?.('hosting_packages')}
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-black rounded-xl shadow-md transition-all shrink-0 flex items-center gap-2 hover:scale-105"
          >
            <span>Explore All Web Hosting &amp; Cloud VPS Plans</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

      </section>

      {/* WHY CHOOSE CELOXA FEATURES GRID */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        
        <div className="text-center space-y-2">
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
            Why Ghanaian Businesses Choose Celoxa Hosting
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 max-w-xl mx-auto">
            Engineered for high performance, local Ghana mobile money payments, and zero-downtime website hosting.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-3 shadow-sm hover:shadow-md transition-all">
            <div className="w-10 h-10 rounded-2xl bg-blue-600/10 text-blue-500 flex items-center justify-center">
              <Zap className="w-5 h-5" />
            </div>
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">LiteSpeed & NVMe Storage</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Experience up to 10x faster page loading speeds with our pure NVMe SSD arrays and LiteSpeed Web Server with built-in LSCache.
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-3 shadow-sm hover:shadow-md transition-all">
            <div className="w-10 h-10 rounded-2xl bg-emerald-600/10 text-emerald-500 flex items-center justify-center">
              <CreditCard className="w-5 h-5" />
            </div>
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">Ghana MoMo & Paystack Integration</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Pay seamlessly using MTN Mobile Money, Telecel Cash, AT Money, or Visa/Mastercard. Instant automatic account activation upon payment.
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-3 shadow-sm hover:shadow-md transition-all">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600/10 text-indigo-500 flex items-center justify-center">
              <Headphones className="w-5 h-5" />
            </div>
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">24/7 Local WhatsApp Support</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Never wait for email responses. Get immediate assistance via WhatsApp or phone directly from Ghanaian hosting experts in Kumasi & Accra.
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-3 shadow-sm hover:shadow-md transition-all">
            <div className="w-10 h-10 rounded-2xl bg-amber-600/10 text-amber-500 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">99.99% Guaranteed Server Uptime</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Our cloud servers are deployed across Tier-4 enterprise datacenters in the EU, UK, and USA with redundant network routing.
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-3 shadow-sm hover:shadow-md transition-all">
            <div className="w-10 h-10 rounded-2xl bg-cyan-600/10 text-cyan-500 flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">Free SSL & Daily Cloud Backups</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Automated Let's Encrypt SSL certificates issued for every domain, paired with daily offsite backup snapshots for peace of mind.
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-3 shadow-sm hover:shadow-md transition-all">
            <div className="w-10 h-10 rounded-2xl bg-rose-600/10 text-rose-500 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">Free Website Migration</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Switching from another host? Our technical team will migrate your WordPress files, databases, and emails to Celoxa completely free!
            </p>
          </div>

        </div>

      </section>

      {/* TIER-3 GHANA & GLOBAL CLOUD INFRASTRUCTURE SHOWCASE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-3xl overflow-hidden border border-slate-800 bg-slate-950 text-white shadow-2xl">
          {/* Background Visual Graphic */}
          <div className="absolute inset-0 z-0">
            <img 
              src={visualConfig.datacenterGraphicUrl} 
              alt="Tier-3 Datacenter Infrastructure" 
              className="w-full h-full object-cover object-center opacity-30 filter brightness-90"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/80 to-transparent" />
          </div>

          <div className="relative z-10 p-8 sm:p-12 lg:p-14 flex flex-col lg:flex-row items-center justify-between gap-10">
            <div className="space-y-4 max-w-xl text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/20 border border-cyan-400/30 text-cyan-300 text-xs font-black uppercase tracking-wider">
                <Server className="w-3.5 h-3.5" /> High-Density NVMe Hosting Engine
              </div>
              <h2 className="text-2xl sm:text-4xl font-black text-white leading-tight">
                Enterprise Cloud Powering <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-400">Ghana & West Africa</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-normal">
                Direct integration with WHM & cPanel control panels, automated account provisioning, isolated CloudLinux cages, and redundant Tier-3 subsea cable connectivity.
              </p>
              
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                <div className="p-3 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm">
                  <div className="text-lg font-black text-cyan-300 font-mono">10 Gbps</div>
                  <div className="text-[11px] text-slate-400">Fiber Uplink</div>
                </div>
                <div className="p-3 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm">
                  <div className="text-lg font-black text-emerald-300 font-mono">99.99%</div>
                  <div className="text-[11px] text-slate-400">SLA Uptime</div>
                </div>
                <div className="p-3 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm col-span-2 sm:col-span-1">
                  <div className="text-lg font-black text-indigo-300 font-mono">&lt; 15 ms</div>
                  <div className="text-[11px] text-slate-400">Ghana Latency</div>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigateView ? onNavigateView('hosting_packages') : (onOpenHostingModal ? onOpenHostingModal() : window.scrollTo({ top: 1200, behavior: 'smooth' }))}
                className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-black text-xs sm:text-sm shadow-xl shadow-cyan-500/20 flex items-center justify-center gap-2.5 transition-all hover:scale-105 min-h-[44px]"
              >
                <Server className="w-4 h-4" />
                <span>Explore cPanel Cloud Packages</span>
              </button>
              <span className="text-[11px] text-slate-400 font-medium text-center">Instant setup &amp; free cPanel migrations</span>
            </div>
          </div>
        </div>
      </section>

      {/* WHATSAPP SUPPORT DIRECT CTA BANNER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-emerald-950 text-white border border-emerald-500/30 rounded-3xl p-6 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl relative overflow-hidden">
          <div className="space-y-2 text-center md:text-left z-10">
            <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 text-xs font-black uppercase tracking-wider">
              Instant Ghana Client Support
            </span>
            <h3 className="text-xl sm:text-3xl font-black text-white">
              Need Help Choosing a Plan or Migrating Your Site?
            </h3>
            <p className="text-xs sm:text-sm text-emerald-200 max-w-lg">
              Our local Ghanaian technical team is available 24/7 on WhatsApp to guide your domain registration or server setup.
            </p>
          </div>

          <a
            href={`https://wa.me/${(systemDatabase.getSettings()?.whatsappSupport?.phoneNumber || '+233 266842517').replace(/[^0-9]/g, '')}?text=${encodeURIComponent(systemDatabase.getSettings()?.whatsappSupport?.customMessage || 'Hello Celoxa Cloud Support, I need help choosing a domain or hosting plan.')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full md:w-auto px-6 py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm shadow-lg transition-all flex items-center justify-center gap-2 shrink-0 z-10 hover:scale-105 min-h-[48px]"
          >
            <MessageCircle className="w-5 h-5 fill-current" />
            <span>Chat on WhatsApp ({systemDatabase.getSettings()?.whatsappSupport?.phoneNumber || '+233 266842517'})</span>
          </a>
        </div>
      </section>

      {domainSelectorState.isOpen && domainSelectorState.plan && (() => {
        const plan = domainSelectorState.plan;
        const isAnnual = billingCycle === 'annually';
        const price = isAnnual ? (plan.pricing.annual ?? 0) : (plan.pricing.monthly ?? 0);
        return (
          <HostingDomainSelectorModal
            isOpen={domainSelectorState.isOpen}
            onClose={() =>
              setDomainSelectorState({ isOpen: false, plan: null, checkoutImmediately: true })
            }
            plan={plan}
            billingCycle={isAnnual ? 'annual' : 'monthly'}
            calculatedHostingPriceUsd={price}
            calculatedHostingRawUsd={price}
            serverRegion="Accra MDXi Datacenter"
            userDomains={validUserDomains}
            currency={currency}
            checkoutImmediatelyDefault={domainSelectorState.checkoutImmediately}
            onConfirmSelection={handleConfirmDomainSelection}
          />
        );
      })()}

    </div>
  );
};
