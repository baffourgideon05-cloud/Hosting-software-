// Homepage Media, Image Slider & Banner Customization Service
import { systemDatabase } from './systemDatabase';

export interface HomepageSlide {
  id: string;
  badge?: string;
  badgeColor?: 'blue' | 'emerald' | 'amber' | 'purple' | 'cyan' | 'rose';
  title: string;
  highlightText?: string;
  subtitle: string;
  imageUrl: string;
  overlayOpacity?: number; // 0 to 1, default 0.65
  textAlign?: 'left' | 'center' | 'right';
  primaryCtaText?: string;
  primaryCtaAction?: 'search' | 'hosting' | 'cart' | 'tld_filter' | 'custom_url' | 'custom_view';
  primaryCtaPayload?: string;
  secondaryCtaText?: string;
  secondaryCtaAction?: 'search' | 'hosting' | 'cart' | 'tld_filter' | 'custom_url' | 'custom_view';
  secondaryCtaPayload?: string;
  isActive: boolean;
  order: number;
}

export interface SliderSettings {
  autoPlay: boolean;
  intervalSeconds: number; // e.g. 6
  showDots: boolean;
  showArrows: boolean;
  pauseOnHover: boolean;
  transitionEffect: 'fade' | 'slide';
  showProgressBar: boolean;
}

export interface HomepageVisualConfig {
  heroBannerUrl: string;
  heroBannerOverlay: number; // 0 to 1
  heroBannerHeight: 'compact' | 'normal' | 'cinematic';
  featureGraphicUrl: string;
  datacenterGraphicUrl: string;
  accentBadgeUrl?: string;
  sliderEnabled: boolean;
  sliderSettings: SliderSettings;
  slides: HomepageSlide[];
  customUploadedImages: {
    id: string;
    name: string;
    url: string;
    uploadedAt: string;
    category: 'hero' | 'feature' | 'datacenter' | 'slider' | 'custom';
  }[];
}

const STORAGE_KEY = 'celoxa_homepage_visuals_config_v5';

export const DEFAULT_SLIDER_SETTINGS: SliderSettings = {
  autoPlay: true,
  intervalSeconds: 5,
  showDots: true,
  showArrows: true,
  pauseOnHover: true,
  transitionEffect: 'fade',
  showProgressBar: true,
};

export const DEFAULT_HOMEPAGE_SLIDES: HomepageSlide[] = [
  {
    id: 'slide-1',
    badge: '⚡ OFFICIAL GHANA REGISTRY (.GH)',
    badgeColor: 'cyan',
    title: 'Find & Register Your Dream Domain in Ghana & Globally',
    highlightText: 'Domain in Ghana',
    subtitle: 'Instant automated registration for .com.gh, .gh, .com & .org with Free WHOIS ID Shield and Anycast DNS.',
    imageUrl: '/src/assets/images/hosting_cloud_hero_1787558639300.jpg',
    overlayOpacity: 0.65,
    textAlign: 'center',
    primaryCtaText: 'Search Domains',
    primaryCtaAction: 'search',
    primaryCtaPayload: '',
    secondaryCtaText: 'Explore .com.gh (GH₵ 120)',
    secondaryCtaAction: 'tld_filter',
    secondaryCtaPayload: '.com.gh',
    isActive: true,
    order: 1,
  },
  {
    id: 'slide-2',
    badge: '🚀 PURE NVMe CLOUD CLUSTERS',
    badgeColor: 'blue',
    title: 'Ultra-Fast Web Hosting with Real cPanel & Free SSL',
    highlightText: 'Ultra-Fast Web Hosting',
    subtitle: 'Lightning-fast load times with pure NVMe storage, daily backups, Redis caching, and 99.99% uptime guarantee.',
    imageUrl: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=1600&auto=format&fit=crop&q=80',
    overlayOpacity: 0.70,
    textAlign: 'center',
    primaryCtaText: 'View Hosting Plans',
    primaryCtaAction: 'hosting',
    primaryCtaPayload: 'hosting_packages',
    secondaryCtaText: 'Check Domain Names',
    secondaryCtaAction: 'search',
    secondaryCtaPayload: '',
    isActive: true,
    order: 2,
  },
  {
    id: 'slide-3',
    badge: '💳 1-CLICK PAYSTACK & MOMO',
    badgeColor: 'emerald',
    title: 'Instant Checkout with MTN MoMo, Telecel Cash & Cards',
    highlightText: 'MTN MoMo, Telecel Cash',
    subtitle: 'Zero payment friction. Your domains and cloud hosting servers are automatically provisioned within seconds of authorization.',
    imageUrl: 'https://images.unsplash.com/photo-1563986768609-322da13575f3?w=1600&auto=format&fit=crop&q=80',
    overlayOpacity: 0.68,
    textAlign: 'center',
    primaryCtaText: 'Start Registration',
    primaryCtaAction: 'search',
    primaryCtaPayload: '',
    secondaryCtaText: 'Prepaid Wallet (GH₵ 500 Bonus)',
    secondaryCtaAction: 'custom_view',
    secondaryCtaPayload: 'client_portal',
    isActive: true,
    order: 3,
  },
  {
    id: 'slide-4',
    badge: '🛡️ ZERO-LEAK SECURITY & PRIVACY',
    badgeColor: 'purple',
    title: 'Free Identity WHOIS Shield & High-Speed Anycast DNS',
    highlightText: 'Identity WHOIS Shield',
    subtitle: 'Protect your contact details from spammers and attackers. Included completely free with every qualified domain registration.',
    imageUrl: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=1600&auto=format&fit=crop&q=80',
    overlayOpacity: 0.72,
    textAlign: 'center',
    primaryCtaText: 'Secure Your Brand',
    primaryCtaAction: 'search',
    primaryCtaPayload: '',
    secondaryCtaText: 'Transfer Existing Domain',
    secondaryCtaAction: 'custom_view',
    secondaryCtaPayload: 'transfer',
    isActive: true,
    order: 4,
  }
];

export const DEFAULT_HOMEPAGE_VISUALS: HomepageVisualConfig = {
  heroBannerUrl: '/src/assets/images/hosting_cloud_hero_1787558639300.jpg',
  heroBannerOverlay: 0.65,
  heroBannerHeight: 'normal',
  featureGraphicUrl: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=1200&auto=format&fit=crop&q=80',
  datacenterGraphicUrl: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=1200&auto=format&fit=crop&q=80',
  sliderEnabled: true,
  sliderSettings: DEFAULT_SLIDER_SETTINGS,
  slides: DEFAULT_HOMEPAGE_SLIDES,
  customUploadedImages: [
    {
      id: 'gen-hero-1',
      name: 'Tier-4 Ghana Cloud & cPanel Cluster (Generated)',
      url: '/src/assets/images/hosting_cloud_hero_1787558639300.jpg',
      uploadedAt: new Date().toISOString(),
      category: 'hero'
    },
    {
      id: 'stock-dc-1',
      name: 'Enterprise Ultra-Dense Server Racks',
      url: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=1200&auto=format&fit=crop&q=80',
      uploadedAt: new Date().toISOString(),
      category: 'datacenter'
    },
    {
      id: 'stock-fiber-2',
      name: 'Subsea Fiber Optical High-Speed Network',
      url: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=1200&auto=format&fit=crop&q=80',
      uploadedAt: new Date().toISOString(),
      category: 'feature'
    }
  ]
};

type Listener = (config: HomepageVisualConfig) => void;

class HomepageMediaService {
  private listeners: Set<Listener> = new Set();
  private config: HomepageVisualConfig;

  constructor() {
    this.config = this.loadConfig();
  }

  private loadConfig(): HomepageVisualConfig {
    try {
      const data = localStorage.getItem(STORAGE_KEY) || 
                   localStorage.getItem('celoxa_homepage_visuals_config_v4') ||
                   localStorage.getItem('celoxa_homepage_visuals_config_v3') ||
                   localStorage.getItem('celoxa_homepage_visuals_config_v2') || 
                   localStorage.getItem('celoxa_homepage_visuals_config_v1');
      if (data) {
        const parsed = JSON.parse(data);
        const rawSlides = Array.isArray(parsed.slides) && parsed.slides.length > 0 ? parsed.slides : DEFAULT_HOMEPAGE_SLIDES;
        
        // Sanitize all slides so buttons strictly lead to client areas
        const sanitizedSlides = rawSlides.map((slide: HomepageSlide) => {
          const s = { ...slide };
          const pText = (s.primaryCtaText || '').toLowerCase();
          const sText = (s.secondaryCtaText || '').toLowerCase();

          // ANY hosting button must route strictly to customer storefront 'hosting_packages'
          if (
            pText.includes('hosting') || 
            s.primaryCtaAction === 'hosting' || 
            (s.primaryCtaAction as string) === 'hosting_provision' ||
            s.primaryCtaPayload === 'hosting_provision' ||
            s.primaryCtaPayload === 'hosting-packages' ||
            s.primaryCtaPayload === 'hosting' ||
            s.primaryCtaPayload === 'hosting_store' ||
            s.primaryCtaPayload === 'admin_hosting_packages'
          ) {
            s.primaryCtaAction = 'hosting';
            s.primaryCtaPayload = 'hosting_packages';
          }

          if (
            sText.includes('hosting') || 
            s.secondaryCtaAction === 'hosting' || 
            (s.secondaryCtaAction as string) === 'hosting_provision' ||
            s.secondaryCtaPayload === 'hosting_provision' ||
            s.secondaryCtaPayload === 'hosting-packages' ||
            s.secondaryCtaPayload === 'hosting' ||
            s.secondaryCtaPayload === 'hosting_store' ||
            s.secondaryCtaPayload === 'admin_hosting_packages'
          ) {
            s.secondaryCtaAction = 'hosting';
            s.secondaryCtaPayload = 'hosting_packages';
          }

          if (s.primaryCtaPayload === 'client-portal') s.primaryCtaPayload = 'client_portal';
          if (s.secondaryCtaPayload === 'client-portal') s.secondaryCtaPayload = 'client_portal';
          if (s.primaryCtaPayload === 'domain-transfer') s.primaryCtaPayload = 'transfer';
          if (s.secondaryCtaPayload === 'domain-transfer') s.secondaryCtaPayload = 'transfer';
          
          // Never allow admin views in frontend slides
          const adminForbidden = ['staff_portal', 'hosting_provision', 'admin_iam', 'admin_hosting_packages', 'admin_backups', 'admin_tld_pricing', 'admin_updates', 'settings', 'searsify_hosting', 'searsify'];
          if (adminForbidden.includes(s.primaryCtaPayload || '')) {
            s.primaryCtaAction = 'hosting';
            s.primaryCtaPayload = 'hosting_packages';
          }
          if (adminForbidden.includes(s.secondaryCtaPayload || '')) {
            s.secondaryCtaAction = 'hosting';
            s.secondaryCtaPayload = 'hosting_packages';
          }
          return s;
        });

        const finalConfig: HomepageVisualConfig = {
          ...DEFAULT_HOMEPAGE_VISUALS,
          ...parsed,
          sliderSettings: {
            ...DEFAULT_SLIDER_SETTINGS,
            ...(parsed.sliderSettings || {}),
            intervalSeconds: (parsed.sliderSettings?.intervalSeconds === 6 || !parsed.sliderSettings?.intervalSeconds) ? 5 : parsed.sliderSettings.intervalSeconds,
            pauseOnHover: parsed.sliderSettings?.pauseOnHover !== undefined ? parsed.sliderSettings.pauseOnHover : true,
            autoPlay: parsed.sliderSettings?.autoPlay !== undefined ? parsed.sliderSettings.autoPlay : true,
          },
          slides: sanitizedSlides,
        };

        // Immediately update storage with sanitized config
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(finalConfig));
        } catch {}

        return finalConfig;
      }
    } catch (e) {
      console.warn('Failed to load homepage media config:', e);
    }
    return DEFAULT_HOMEPAGE_VISUALS;
  }

  private saveConfig() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.config));
      this.notify();
    } catch (e) {
      console.error('Failed to save homepage media config:', e);
    }
  }

  public getConfig(): HomepageVisualConfig {
    return { ...this.config };
  }

  // SLIDER METHODS
  public getSlides(activeOnly = false): HomepageSlide[] {
    const list = this.config.slides || DEFAULT_HOMEPAGE_SLIDES;
    const sorted = [...list].sort((a, b) => (a.order || 0) - (b.order || 0));
    if (activeOnly) {
      return sorted.filter(s => s.isActive);
    }
    return sorted;
  }

  /**
   * Evaluates if the current active session belongs to an authorized Admin or Staff
   */
  public isUserAuthorizedAdmin(): boolean {
    const user = systemDatabase.getCurrentUser();
    if (!user) return false;
    const role = user.platformRole || user.role;
    return ['admin', 'super_admin', 'administrator', 'staff'].includes(role);
  }

  public addSlide(slideData: Omit<HomepageSlide, 'id' | 'order'>): HomepageSlide {
    if (!this.isUserAuthorizedAdmin()) {
      console.warn('[RBAC Denied] Unauthorized user or client attempted to add a frontend slide.');
      return {} as HomepageSlide;
    }
    const currentSlides = this.config.slides || [];
    const maxOrder = currentSlides.reduce((max, s) => Math.max(max, s.order || 0), 0);
    const newSlide: HomepageSlide = {
      ...slideData,
      id: `slide-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      order: maxOrder + 1,
    };
    this.config.slides = [...currentSlides, newSlide];
    this.saveConfig();
    return newSlide;
  }

  public updateSlide(id: string, updates: Partial<HomepageSlide>): boolean {
    if (!this.isUserAuthorizedAdmin()) {
      console.warn('[RBAC Denied] Unauthorized user or client attempted to update a slide.');
      return false;
    }
    let found = false;
    this.config.slides = (this.config.slides || []).map(s => {
      if (s.id === id) {
        found = true;
        return { ...s, ...updates };
      }
      return s;
    });
    if (found) {
      this.saveConfig();
    }
    return found;
  }

  public deleteSlide(id: string): boolean {
    if (!this.isUserAuthorizedAdmin()) {
      console.warn('[RBAC Denied] Unauthorized user or client attempted to delete a slide.');
      return false;
    }
    const initialLen = (this.config.slides || []).length;
    this.config.slides = (this.config.slides || []).filter(s => s.id !== id);
    if (this.config.slides.length !== initialLen) {
      this.saveConfig();
      return true;
    }
    return false;
  }

  public toggleSlideActive(id: string): boolean {
    if (!this.isUserAuthorizedAdmin()) {
      console.warn('[RBAC Denied] Unauthorized user or client attempted to toggle slide status.');
      return false;
    }
    let newState = false;
    this.config.slides = (this.config.slides || []).map(s => {
      if (s.id === id) {
        newState = !s.isActive;
        return { ...s, isActive: newState };
      }
      return s;
    });
    this.saveConfig();
    return newState;
  }

  public reorderSlides(slideIds: string[]) {
    if (!this.isUserAuthorizedAdmin()) {
      console.warn('[RBAC Denied] Unauthorized user or client attempted to reorder slides.');
      return;
    }
    const map = new Map<string, HomepageSlide>();
    (this.config.slides || []).forEach(s => map.set(s.id, s));
    const reordered: HomepageSlide[] = [];
    slideIds.forEach((id, index) => {
      const slide = map.get(id);
      if (slide) {
        reordered.push({ ...slide, order: index + 1 });
        map.delete(id);
      }
    });
    // Append any unreferenced
    map.forEach(slide => {
      reordered.push({ ...slide, order: reordered.length + 1 });
    });
    this.config.slides = reordered;
    this.saveConfig();
  }

  public updateSliderSettings(settings: Partial<SliderSettings>) {
    if (!this.isUserAuthorizedAdmin()) {
      console.warn('[RBAC Denied] Unauthorized user or client attempted to modify slider settings.');
      return;
    }
    this.config.sliderSettings = {
      ...DEFAULT_SLIDER_SETTINGS,
      ...this.config.sliderSettings,
      ...settings,
    };
    this.saveConfig();
  }

  public setSliderEnabled(enabled: boolean) {
    if (!this.isUserAuthorizedAdmin()) {
      console.warn('[RBAC Denied] Unauthorized user or client attempted to toggle slider state.');
      return;
    }
    this.config.sliderEnabled = enabled;
    this.saveConfig();
  }

  public resetSlidesToDefaults() {
    if (!this.isUserAuthorizedAdmin()) {
      console.warn('[RBAC Denied] Unauthorized user or client attempted to reset slides.');
      return;
    }
    this.config.slides = [...DEFAULT_HOMEPAGE_SLIDES];
    this.config.sliderSettings = { ...DEFAULT_SLIDER_SETTINGS };
    this.config.sliderEnabled = true;
    this.saveConfig();
  }

  // LEGACY BANNER CUSTOMIZATION METHODS
  public updateHeroBanner(url: string, overlay?: number, height?: 'compact' | 'normal' | 'cinematic') {
    if (!this.isUserAuthorizedAdmin()) return;
    this.config.heroBannerUrl = url;
    if (overlay !== undefined) this.config.heroBannerOverlay = overlay;
    if (height !== undefined) this.config.heroBannerHeight = height;
    this.saveConfig();
  }

  public updateFeatureGraphic(url: string) {
    if (!this.isUserAuthorizedAdmin()) return;
    this.config.featureGraphicUrl = url;
    this.saveConfig();
  }

  public updateDatacenterGraphic(url: string) {
    if (!this.isUserAuthorizedAdmin()) return;
    this.config.datacenterGraphicUrl = url;
    this.saveConfig();
  }

  public addUploadedImage(name: string, dataUrl: string, category: 'hero' | 'feature' | 'datacenter' | 'slider' | 'custom' = 'hero') {
    if (!this.isUserAuthorizedAdmin()) return null as any;
    const newImage = {
      id: `img-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      name,
      url: dataUrl,
      uploadedAt: new Date().toISOString(),
      category
    };
    this.config.customUploadedImages.unshift(newImage);
    this.saveConfig();
    return newImage;
  }

  public deleteUploadedImage(id: string) {
    if (!this.isUserAuthorizedAdmin()) return;
    this.config.customUploadedImages = this.config.customUploadedImages.filter(img => img.id !== id);
    this.saveConfig();
  }

  public resetToDefaults() {
    if (!this.isUserAuthorizedAdmin()) return;
    this.config = { ...DEFAULT_HOMEPAGE_VISUALS };
    this.saveConfig();
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach(fn => fn(this.getConfig()));
  }
}

export const homepageMediaService = new HomepageMediaService();
