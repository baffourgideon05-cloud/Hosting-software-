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
import { Currency } from '../types';
import { homepageMediaService, HomepageSlide, SliderSettings } from '../services/homepageMediaService';
import { systemDatabase } from '../services/systemDatabase';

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

  // Touch swipe support for mobile
  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);
  const progressIntervalRef = useRef<any>(null);

  // Sync with service updates
  useEffect(() => {
    const unsub = homepageMediaService.subscribe((cfg) => {
      const active = (cfg.slides || []).filter(s => s.isActive);
      setSlides(active.length > 0 ? active : cfg.slides);
      setSettings(cfg.sliderSettings);
      setIsPlaying(cfg.sliderSettings.autoPlay);
    });
    return unsub;
  }, []);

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
            window.open(payload, '_blank', 'noopener,noreferrer');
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
      className="relative overflow-hidden text-white border-b border-slate-800 select-none"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      aria-label="Promotional Image Slider"
    >
      {/* BACKGROUND IMAGE SLIDER ENGINE */}
      <div className="relative w-full min-h-[500px] sm:min-h-[540px] lg:min-h-[580px] flex items-center justify-center">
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
        <div className="relative z-20 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 text-center space-y-6">
          
          {/* Slide Badge / Eyebrow */}
          {currentSlide.badge && (
            <div className="inline-flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-500">
              <span className={`inline-flex items-center gap-1.5 ${getBadgeClasses(currentSlide.badgeColor)} px-3.5 py-1 rounded-full text-xs font-black uppercase tracking-wider backdrop-blur-md shadow-md`}>
                <Sparkles className="w-3.5 h-3.5" />
                <span>{currentSlide.badge}</span>
              </span>
            </div>
          )}

          {/* Main Slide Heading with Gradient Highlights */}
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-[1.15] drop-shadow-lg max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-3 duration-500">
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
          <p className="text-sm sm:text-lg text-slate-200/90 max-w-2xl mx-auto font-normal drop-shadow leading-relaxed animate-in fade-in slide-in-from-bottom-4 duration-500">
            {currentSlide.subtitle}
          </p>

          {/* INTEGRATED QUICK DOMAIN SEARCH BAR */}
          <form onSubmit={handleSearchSubmit} className="max-w-2xl mx-auto w-full pt-2 animate-in fade-in slide-in-from-bottom-5 duration-500">
            <div className="relative flex flex-col sm:flex-row items-stretch sm:items-center bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-2xl p-2 shadow-2xl border border-white/20 focus-within:ring-2 focus-within:ring-blue-400 transition-all gap-2 sm:gap-0">
              <div className="flex items-center flex-1 min-w-0">
                <div className="pl-3 pr-2 text-slate-400 shrink-0">
                  <Search className="w-5 h-5 text-blue-500" />
                </div>
                <input
                  id="slider-domain-input"
                  type="text"
                  value={quickSearchInput}
                  onChange={(e) => setQuickSearchInput(e.target.value)}
                  placeholder="Search your brand or domain (e.g. startup, brand.com)..."
                  className="w-full bg-transparent text-slate-900 dark:text-white placeholder-slate-500 text-xs sm:text-sm font-bold outline-none py-2 px-1 min-h-[44px]"
                />
              </div>
              <button
                type="submit"
                className="w-full sm:w-auto px-7 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-xs sm:text-sm rounded-xl shadow-lg shadow-blue-600/30 flex items-center justify-center gap-2 transition-all shrink-0 hover:scale-[1.02] min-h-[44px]"
              >
                <span>Search</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* DYNAMIC ACTION BUTTONS */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {currentSlide.primaryCtaText && (
              <button
                type="button"
                onClick={() => handleCtaClick(currentSlide.primaryCtaAction, currentSlide.primaryCtaPayload, currentSlide.primaryCtaText)}
                className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs sm:text-sm flex items-center gap-2 shadow-lg shadow-blue-600/30 transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                <Zap className="w-4 h-4 text-amber-300 fill-current" />
                <span>{currentSlide.primaryCtaText}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            {currentSlide.secondaryCtaText && (
              <button
                type="button"
                onClick={() => handleCtaClick(currentSlide.secondaryCtaAction, currentSlide.secondaryCtaPayload, currentSlide.secondaryCtaText)}
                className="px-6 py-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-800/90 border border-slate-700/90 text-slate-200 hover:text-white font-bold text-xs sm:text-sm flex items-center gap-2 backdrop-blur-md transition-all shadow-sm hover:border-slate-500"
              >
                <span>{currentSlide.secondaryCtaText}</span>
              </button>
            )}
          </div>

          {/* POPULAR GLOBAL TLD QUICK CHIPS */}
          <div className="flex items-center justify-center gap-2 flex-wrap text-xs pt-1">
            <span className="text-slate-400 font-bold uppercase text-[10px] tracking-wider mr-1">Popular:</span>
            {[
              { tld: '.com', price: 'GH₵ 160' },
              { tld: '.net', price: 'GH₵ 180' },
              { tld: '.org', price: 'GH₵ 155' },
              { tld: '.online', price: 'GH₵ 90' },
              { tld: '.site', price: 'GH₵ 91' },
            ].map((chip) => (
              <button
                key={chip.tld}
                type="button"
                onClick={() => handleTldChipClick(chip.tld)}
                className="px-3 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 text-slate-200 hover:text-white font-bold flex items-center gap-1.5 transition-all shadow-sm backdrop-blur-sm group"
              >
                <span className="text-cyan-300 font-black group-hover:text-cyan-200">{chip.tld}</span>
                <span className="text-[10px] text-slate-400 font-mono">{chip.price}</span>
              </button>
            ))}
          </div>

        </div>

        {/* NAVIGATION CONTROLS: PREVIOUS / NEXT ARROWS */}
        {settings.showArrows && totalSlides > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-slate-900/60 hover:bg-slate-900/90 text-white/80 hover:text-white border border-white/10 hover:border-white/30 backdrop-blur-md flex items-center justify-center transition-all shadow-lg hover:scale-105 active:scale-95"
              aria-label="Previous Slide"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>

            <button
              type="button"
              onClick={handleNext}
              className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-slate-900/60 hover:bg-slate-900/90 text-white/80 hover:text-white border border-white/10 hover:border-white/30 backdrop-blur-md flex items-center justify-center transition-all shadow-lg hover:scale-105 active:scale-95"
              aria-label="Next Slide"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </>
        )}

        {/* BOTTOM CONTROLS: DOTS, AUTO-PLAY TOGGLE & ADMIN CUSTOMIZER SHORTCUT */}
        <div className="absolute bottom-4 left-0 right-0 z-30 px-4 flex flex-wrap items-center justify-between gap-3 max-w-5xl mx-auto">
          
          {/* Play / Pause Toggle & Slide Count */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying(!isPlaying)}
              className="w-8 h-8 rounded-xl bg-slate-900/70 hover:bg-slate-900 border border-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors backdrop-blur-md"
              title={isPlaying ? 'Pause Slider Auto-play' : 'Play Slider Auto-play'}
              aria-label={isPlaying ? 'Pause Auto-play' : 'Resume Auto-play'}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>

            <span className="text-[11px] font-mono text-slate-400 bg-slate-900/70 px-2.5 py-1 rounded-lg border border-slate-800 backdrop-blur-md">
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
            <div className="flex items-center gap-2 bg-slate-900/60 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10">
              {slides.map((slide, idx) => {
                const isActive = idx === currentIndex;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => goToSlide(idx)}
                    className={`transition-all rounded-full ${
                      isActive 
                        ? 'w-7 h-2.5 bg-gradient-to-r from-blue-400 to-cyan-400 shadow-sm' 
                        : 'w-2.5 h-2.5 bg-slate-600 hover:bg-slate-400'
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
