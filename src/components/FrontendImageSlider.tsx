import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Search, 
  ArrowRight, 
  ChevronLeft, 
  ChevronRight, 
  Pause, 
  Play, 
  Sparkles, 
  Sliders, 
  Zap, 
  ShieldCheck, 
  Server, 
  Globe, 
  Layers, 
  ExternalLink,
  Plus
} from 'lucide-react';
import { Currency, TLDDetail } from '../types';
import { homepageMediaService, HomepageSlide, SliderSettings } from '../services/homepageMediaService';
import { systemDatabase } from '../services/systemDatabase';
import { formatPrice, getActiveTldCatalog, getAuthoritativeTldDetail } from '../utils/domainSearchEngine';

export interface FrontendImageSliderProps {
  onExecuteSearch: (query: string) => void;
  currency: Currency;
  onOpenHostingModal?: () => void;
  onOpenCart?: () => void;
  onNavigateView?: (view: string) => void;
}

export const FrontendImageSlider: React.FC<FrontendImageSliderProps> = ({
  onExecuteSearch,
  currency,
  onOpenHostingModal,
  onOpenCart,
  onNavigateView,
}) => {
  const [slides, setSlides] = useState<HomepageSlide[]>(() => homepageMediaService.getSlides(true));
  const [settings, setSettings] = useState<SliderSettings>(() => homepageMediaService.getConfig().sliderSettings);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(settings.autoPlay);
  const [isHovered, setIsHovered] = useState(false);
  const [progress, setProgress] = useState(0);
  const [quickSearchInput, setQuickSearchInput] = useState('');
  const [catalogTlds, setCatalogTlds] = useState<TLDDetail[]>(() => getActiveTldCatalog());

  // Touch swipe support for mobile
  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);
  const progressIntervalRef = useRef<any>(null);
  const tldSliderRef = useRef<HTMLDivElement>(null);

  // Sync with service & TLD database updates
  useEffect(() => {
    const unsub = homepageMediaService.subscribe((cfg) => {
      const active = (cfg.slides || []).filter(s => s.isActive);
      setSlides(active.length > 0 ? active : cfg.slides);
      setSettings(cfg.sliderSettings);
      setIsPlaying(cfg.sliderSettings.autoPlay);
    });
    const unsubDb = systemDatabase.subscribe(() => {
      setCatalogTlds(getActiveTldCatalog());
    });
    return () => {
      unsub();
      unsubDb();
    };
  }, []);

  const scrollTldSlider = (dir: 'left' | 'right') => {
    if (!tldSliderRef.current) return;
    tldSliderRef.current.scrollBy({ left: dir === 'left' ? -240 : 240, behavior: 'smooth' });
  };

  const totalSlides = slides.length;
  const currentSlide = slides[currentIndex] || slides[0];

  const handleNext = useCallback(() => {
    if (totalSlides <= 1) return;
    setCurrentIndex((prev) => (prev + 1) % totalSlides);
    setProgress(0);
  }, [totalSlides]);

  const handlePrev = useCallback(() => {
    if (totalSlides <= 1) return;
    setCurrentIndex((prev) => (prev - 1 + totalSlides) % totalSlides);
    setProgress(0);
  }, [totalSlides]);

  const goToSlide = (index: number) => {
    setCurrentIndex(index);
    setProgress(0);
  };

  // Auto-play timer and smooth progress bar (cycles every 5 seconds, pauses on hover)
  useEffect(() => {
    const isPausedByHover = (settings.pauseOnHover ?? true) && isHovered;
    if (!isPlaying || isPausedByHover || totalSlides <= 1) {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
      return;
    }

    const intervalMs = (settings.intervalSeconds || 5) * 1000;
    const stepMs = 50;
    const increment = (stepMs / intervalMs) * 100;

    progressIntervalRef.current = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          handleNext();
          return 0;
        }
        return prev + increment;
      });
    }, stepMs);

    return () => {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
    };
  }, [isPlaying, isHovered, settings.intervalSeconds, settings.pauseOnHover, totalSlides, handleNext]);

  // Touch Swipe Handlers for Mobile
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.targetTouches[0].clientX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.targetTouches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (!touchStartX.current || !touchEndX.current) return;
    const distance = touchStartX.current - touchEndX.current;
    const minSwipeDistance = 50;
    if (distance > minSwipeDistance) {
      handleNext();
    } else if (distance < -minSwipeDistance) {
      handlePrev();
    }
    touchStartX.current = null;
    touchEndX.current = null;
  };

  // CTA Click Dispatcher
  const handleCtaClick = (action?: string, payload?: string, buttonText?: string) => {
    const textLower = (buttonText || '').toLowerCase();
    const actionLower = (action || '').toLowerCase();
    const payloadLower = (payload || '').toLowerCase();

    // 1. STRICT CLIENT ROUTING: Any hosting button on the front-end slider MUST go to the customer hosting packages storefront
    if (
      textLower.includes('hosting') ||
      actionLower === 'hosting' ||
      actionLower === 'hosting_provision' ||
      actionLower === 'admin_hosting_packages' ||
      payloadLower === 'hosting' ||
      payloadLower === 'hosting_provision' ||
      payloadLower === 'hosting_packages' ||
      payloadLower === 'hosting-packages' ||
      payloadLower === 'hosting_store' ||
      payloadLower === 'admin_hosting_packages' ||
      payloadLower === 'cpanel'
    ) {
      if (onNavigateView) {
        onNavigateView('hosting_packages');
      } else if (onOpenHostingModal) {
        onOpenHostingModal();
      }
      return;
    }

    if (!action) return;
    switch (action) {
      case 'search':
        if (payload) {
          onExecuteSearch(payload);
        } else if (quickSearchInput.trim()) {
          onExecuteSearch(quickSearchInput.trim());
        } else {
          // Focus search input
          const el = document.getElementById('slider-domain-input');
          if (el) el.focus();
        }
        break;
      case 'tld_filter':
        const targetTld = payload || '.com';
        const term = quickSearchInput.trim() ? `${quickSearchInput.split('.')[0]}${targetTld}` : `mybrand${targetTld}`;
        onExecuteSearch(term);
        break;
      case 'hosting':
        // Crucial: "View Hosting Plans" must strictly lead to client hosting packages
        if (onNavigateView) {
          onNavigateView('hosting_packages');
        } else if (onOpenHostingModal) {
          onOpenHostingModal();
        }
        break;
      case 'cart':
        onOpenCart?.();
        break;
      case 'custom_view':
        if (payload) {
          let target = payload.trim();
          // Normalize client views
          if (target === 'client-portal' || target === 'dashboard' || target === 'client_portal') {
            target = 'client_portal';
          } else if (target === 'domain-transfer' || target === 'domain_transfer' || target === 'transfers') {
            target = 'transfer';
          } else if (
            target === 'hosting' || 
            target === 'hosting-packages' || 
            target === 'hosting_packages' || 
            target === 'hosting_provision' || 
            target === 'hosting_store' ||
            target === 'admin_hosting_packages'
          ) {
            target = 'hosting_packages';
          }

          // Strict Security Filter: Block any admin or staff views from ever being reached by front-end slider clicks
          const forbiddenAdminViews = [
            'staff_portal', 'hosting_provision', 'admin_iam', 'admin_hosting_packages',
            'admin_backups', 'website_backups', 'backups', 'admin_faq', 'admin_blog',
            'admin_tld_pricing', 'admin_tlds', 'system_updates', 'admin_updates',
            'update_center', 'settings', 'searsify_hosting', 'searsify', 'feature_audit'
          ];
          if (forbiddenAdminViews.includes(target)) {
            // Re-route safely to the client hosting packages
            target = 'hosting_packages';
          }

          if (target === 'hosting_packages') {
            if (onNavigateView) {
              onNavigateView('hosting_packages');
            } else if (onOpenHostingModal) {
              onOpenHostingModal();
            }
          } else {
            onNavigateView?.(target);
          }
        }
        break;
      case 'custom_url':
        if (payload) {
          if (payload.includes('/admin') || payload.includes('#admin') || payload.includes('staff') || payload.includes('provision')) {
            if (onNavigateView) {
              onNavigateView('hosting_packages');
            } else if (onOpenHostingModal) {
              onOpenHostingModal();
            }
          } else {
            const link = document.createElement('a');
            link.href = payload;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
          }
        }
        break;
      default:
        if (textLower.includes('hosting')) {
          onNavigateView ? onNavigateView('hosting_packages') : onOpenHostingModal?.();
        }
        break;
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = quickSearchInput.trim().toLowerCase().replace(/https?:\/\//, '').replace(/^www\./, '');
    if (clean) {
      onExecuteSearch(clean);
    }
  };

  const handleTldChipClick = (tld: string) => {
    const raw = quickSearchInput.trim().toLowerCase().replace(/https?:\/\//, '').replace(/^www\./, '');
    const term = raw ? `${raw.split('.')[0]}${tld}` : `startup${tld}`;
    setQuickSearchInput(term);
    onExecuteSearch(term);
  };

  if (!currentSlide) return null;

  // Badge color helper
  const getBadgeClasses = (color?: string) => {
    switch (color) {
      case 'cyan':
        return 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40 shadow-cyan-500/20';
      case 'emerald':
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40 shadow-emerald-500/20';
      case 'amber':
        return 'bg-amber-500/20 text-amber-300 border-amber-400/40 shadow-amber-500/20';
      case 'purple':
        return 'bg-purple-500/20 text-purple-300 border-purple-400/40 shadow-purple-500/20';
      case 'rose':
        return 'bg-rose-500/20 text-rose-300 border-rose-400/40 shadow-rose-500/20';
      case 'blue':
      default:
        return 'bg-blue-500/20 text-blue-300 border-blue-400/40 shadow-blue-500/20';
    }
  };

  return (
    <section 
      className="relative overflow-hidden text-white border-b border-slate-800 select-none w-full max-w-full"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      aria-label="Promotional Image Slider"
    >
      {/* BACKGROUND IMAGE SLIDER ENGINE */}
      <div className="relative w-full min-h-[440px] sm:min-h-[500px] lg:min-h-[560px] flex items-center justify-center overflow-hidden">
        {slides.map((slide, idx) => {
          const isActive = idx === currentIndex;
          return (
            <div
              key={slide.id}
              className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
                isActive ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none z-0'
              }`}
              aria-hidden={!isActive}
            >
              {/* Background Image Asset */}
              <img
                src={slide.imageUrl}
                alt={slide.title}
                className="w-full h-full object-cover object-center scale-105 filter brightness-95 animate-in fade-in duration-1000"
                referrerPolicy="no-referrer"
              />

              {/* Dynamic Gradient & Darkness Overlay */}
              <div
                className="absolute inset-0 bg-gradient-to-b from-slate-950/90 via-slate-900/80 to-slate-950/95 transition-opacity duration-700"
                style={{ opacity: slide.overlayOpacity ?? 0.68 }}
              />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(59,130,246,0.25),rgba(0,0,0,0))]" />
            </div>
          );
        })}

        {/* ACTIVE SLIDE CONTENT LAYER */}
        <div className="relative z-20 w-full min-w-0 max-w-5xl mx-auto px-3 sm:px-14 lg:px-16 pt-8 pb-16 sm:py-20 text-center space-y-3.5 sm:space-y-6">
          
          {/* Slide Badge / Eyebrow */}
          {currentSlide.badge && (
            <div className="inline-flex items-center justify-center max-w-full animate-in fade-in slide-in-from-bottom-2 duration-500">
              <span className={`inline-flex items-center gap-1.5 ${getBadgeClasses(currentSlide.badgeColor)} px-3 py-1 rounded-full text-[10px] sm:text-xs font-black uppercase tracking-wider backdrop-blur-md shadow-md max-w-full truncate`}>
                <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="truncate">{currentSlide.badge}</span>
              </span>
            </div>
          )}

          {/* Main Slide Heading with Gradient Highlights */}
          <h1 className="text-2xl sm:text-4xl lg:text-5xl xl:text-6xl font-black tracking-tight text-white leading-[1.15] drop-shadow-lg max-w-4xl mx-auto break-words animate-in fade-in slide-in-from-bottom-3 duration-500">
            {currentSlide.highlightText && currentSlide.title.includes(currentSlide.highlightText) ? (
              <>
                {currentSlide.title.split(currentSlide.highlightText)[0]}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-cyan-300 to-indigo-300">
                  {currentSlide.highlightText}
                </span>
                {currentSlide.title.split(currentSlide.highlightText)[1]}
              </>
            ) : (
              currentSlide.title
            )}
          </h1>

          {/* Slide Description Subtitle */}
          <p className="text-xs sm:text-base lg:text-lg text-slate-200/90 max-w-2xl mx-auto font-normal drop-shadow leading-relaxed px-1 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {currentSlide.subtitle}
          </p>

          {/* INTEGRATED QUICK DOMAIN SEARCH BAR */}
          <form onSubmit={handleSearchSubmit} className="w-full min-w-0 max-w-full sm:max-w-xl lg:max-w-2xl mx-auto pt-1 sm:pt-2 animate-in fade-in slide-in-from-bottom-5 duration-500">
            <div className="relative flex items-center bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-xl sm:rounded-2xl p-1 sm:p-1.5 shadow-2xl border border-white/20 focus-within:ring-2 focus-within:ring-blue-400 transition-all w-full min-w-0 overflow-hidden gap-1 sm:gap-2">
              <div className="flex items-center flex-1 min-w-0">
                <div className="pl-2 sm:pl-3 pr-1 sm:pr-2 text-slate-400 shrink-0">
                  <Search className="w-4 h-4 sm:w-5 sm:h-5 text-blue-500" />
                </div>
                <input
                  id="slider-domain-input"
                  type="text"
                  value={quickSearchInput}
                  onChange={(e) => setQuickSearchInput(e.target.value)}
                  placeholder="Search domain (e.g. mybrand.com)..."
                  className="w-full min-w-0 bg-transparent text-slate-900 dark:text-white placeholder-slate-500 text-base sm:text-sm md:text-base font-bold outline-none py-1.5 sm:py-2 px-1 min-h-[40px] sm:min-h-[44px]"
                />
              </div>
              <button
                type="submit"
                className="px-3.5 sm:px-6 py-2 sm:py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-xs sm:text-sm rounded-lg sm:rounded-xl shadow-lg shadow-blue-600/30 flex items-center justify-center gap-1.5 transition-all shrink-0 hover:scale-[1.02] min-h-[40px] sm:min-h-[44px]"
              >
                <span>Search</span>
                <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            </div>
          </form>

          {/* DYNAMIC ACTION BUTTONS */}
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 pt-1">
            {currentSlide.primaryCtaText && (
              <button
                type="button"
                onClick={() => handleCtaClick(currentSlide.primaryCtaAction, currentSlide.primaryCtaPayload, currentSlide.primaryCtaText)}
                className="px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs sm:text-sm flex items-center gap-1.5 sm:gap-2 shadow-lg shadow-blue-600/30 transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300 fill-current shrink-0" />
                <span>{currentSlide.primaryCtaText}</span>
                <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              </button>
            )}

            {currentSlide.secondaryCtaText && (() => {
              let resolvedSecondaryLabel = currentSlide.secondaryCtaText;
              if (currentSlide.secondaryCtaAction === 'tld_filter' && currentSlide.secondaryCtaPayload) {
                const matchedCtaTld = getAuthoritativeTldDetail(currentSlide.secondaryCtaPayload);
                if (matchedCtaTld) {
                  resolvedSecondaryLabel = `Explore ${matchedCtaTld.tld} (${formatPrice(matchedCtaTld.registrationPrice, currency, matchedCtaTld.totalPriceGhs ?? matchedCtaTld.priceGhs)})`;
                }
              }
              return (
                <button
                  type="button"
                  onClick={() => handleCtaClick(currentSlide.secondaryCtaAction, currentSlide.secondaryCtaPayload, currentSlide.secondaryCtaText)}
                  className="px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-800/90 border border-slate-700/90 text-slate-200 hover:text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 sm:gap-2 backdrop-blur-md transition-all shadow-sm hover:border-slate-500"
                >
                  <span>{resolvedSecondaryLabel}</span>
                </button>
              );
            })()}
          </div>

          {/* AUTHORITATIVE DOMAIN EXTENSIONS PRICE SLIDER */}
          <div className="w-full min-w-0 max-w-4xl mx-auto pt-1 sm:pt-2">
            <div className="flex items-center gap-1.5 sm:gap-2 bg-slate-950/60 backdrop-blur-md border border-white/10 rounded-xl sm:rounded-2xl px-2 sm:px-2.5 py-1.5 sm:py-2 shadow-xl w-full min-w-0 overflow-hidden">
              <span className="hidden md:inline-block text-slate-400 font-black uppercase text-[10px] tracking-wider px-2 shrink-0">
                Extensions:
              </span>
              <button
                type="button"
                onClick={() => scrollTldSlider('left')}
                className="w-7 h-7 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white flex items-center justify-center shrink-0 transition-colors"
                aria-label="Scroll extensions left"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div
                ref={tldSliderRef}
                className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden scroll-smooth flex-1 min-w-0 py-0.5"
              >
                {catalogTlds.map((tldItem) => {
                  const priceLabel = formatPrice(
                    tldItem.registrationPrice,
                    currency,
                    tldItem.totalPriceGhs ?? tldItem.priceGhs
                  );
                  return (
                    <button
                      key={tldItem.tld}
                      type="button"
                      onClick={() => handleTldChipClick(tldItem.tld)}
                      className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl bg-slate-900/85 hover:bg-slate-800 border border-slate-700/80 hover:border-cyan-400/50 text-slate-200 hover:text-white font-bold flex items-center gap-1.5 transition-all shadow-sm shrink-0 group text-xs"
                    >
                      <span className="text-cyan-300 font-black group-hover:text-cyan-200">{tldItem.tld}</span>
                      <span className="text-[11px] text-slate-300 font-mono">{priceLabel}</span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => scrollTldSlider('right')}
                className="w-7 h-7 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white flex items-center justify-center shrink-0 transition-colors"
                aria-label="Scroll extensions right"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

        </div>

        {/* NAVIGATION CONTROLS: PREVIOUS / NEXT ARROWS (Tablet & Desktop side rails) */}
        {settings.showArrows && totalSlides > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              className="hidden sm:flex absolute left-3 lg:left-5 top-1/2 -translate-y-1/2 z-30 w-10 h-10 lg:w-12 lg:h-12 rounded-2xl bg-slate-900/60 hover:bg-slate-900/90 text-white/80 hover:text-white border border-white/10 hover:border-white/30 backdrop-blur-md items-center justify-center transition-all shadow-lg hover:scale-105 active:scale-95"
              aria-label="Previous Slide"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>

            <button
              type="button"
              onClick={handleNext}
              className="hidden sm:flex absolute right-3 lg:right-5 top-1/2 -translate-y-1/2 z-30 w-10 h-10 lg:w-12 lg:h-12 rounded-2xl bg-slate-900/60 hover:bg-slate-900/90 text-white/80 hover:text-white border border-white/10 hover:border-white/30 backdrop-blur-md items-center justify-center transition-all shadow-lg hover:scale-105 active:scale-95"
              aria-label="Next Slide"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </>
        )}

        {/* BOTTOM CONTROLS: DOTS, MOBILE SLIDE ARROWS & AUTO-PLAY TOGGLE */}
        <div className="absolute bottom-3 sm:bottom-4 left-0 right-0 z-30 px-3 sm:px-6 flex items-center justify-between gap-2 max-w-5xl mx-auto">
          
          {/* Play / Pause Toggle & Slide Count */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying(!isPlaying)}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-slate-900/70 hover:bg-slate-900 border border-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors backdrop-blur-md"
              title={isPlaying ? 'Pause Slider Auto-play' : 'Play Slider Auto-play'}
              aria-label={isPlaying ? 'Pause Auto-play' : 'Resume Auto-play'}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>

            {settings.showArrows && totalSlides > 1 && (
              <div className="flex sm:hidden items-center gap-1">
                <button
                  type="button"
                  onClick={handlePrev}
                  className="w-7 h-7 rounded-lg bg-slate-900/70 hover:bg-slate-900 border border-slate-700 text-slate-300 hover:text-white flex items-center justify-center backdrop-blur-md"
                  aria-label="Previous Slide"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  className="w-7 h-7 rounded-lg bg-slate-900/70 hover:bg-slate-900 border border-slate-700 text-slate-300 hover:text-white flex items-center justify-center backdrop-blur-md"
                  aria-label="Next Slide"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <span className="text-[11px] font-mono text-slate-400 bg-slate-900/70 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg border border-slate-800 backdrop-blur-md">
              {currentIndex + 1} / {totalSlides}
            </span>

            {isHovered && isPlaying && (settings.pauseOnHover ?? true) && (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-[10px] font-bold text-amber-300 bg-amber-500/20 border border-amber-500/30 px-2.5 py-0.5 rounded-lg backdrop-blur-md animate-in fade-in duration-200">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                <span>Paused on hover</span>
              </span>
            )}
          </div>

          {/* DOT / PILL INDICATORS */}
          {settings.showDots && totalSlides > 1 && (
            <div className="flex items-center gap-1.5 sm:gap-2 bg-slate-900/60 backdrop-blur-md px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full border border-white/10">
              {slides.map((slide, idx) => {
                const isActive = idx === currentIndex;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => goToSlide(idx)}
                    className={`transition-all rounded-full ${
                      isActive 
                        ? 'w-5 sm:w-7 h-2 sm:h-2.5 bg-gradient-to-r from-blue-400 to-cyan-400 shadow-sm' 
                        : 'w-2 sm:w-2.5 h-2 sm:h-2.5 bg-slate-600 hover:bg-slate-400'
                    }`}
                    aria-label={`Go to Slide ${idx + 1}: ${slide.title}`}
                    title={slide.title}
                  />
                );
              })}
            </div>
          )}

        </div>

        {/* TOP PROGRESS BAR (Shows time elapsed before next slide) */}
        {settings.showProgressBar && isPlaying && totalSlides > 1 && (
          <div className="absolute top-0 left-0 right-0 h-1 bg-white/10 z-30 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-500 via-cyan-400 to-indigo-500 transition-all duration-75 ease-linear"
              style={{ width: `${progress}%` }}
            />
          </div>
        )}

      </div>
    </section>
  );
};
