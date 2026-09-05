// Homepage Media & Banner Customization Service

export interface HomepageVisualConfig {
  heroBannerUrl: string;
  heroBannerOverlay: number; // 0 to 1
  heroBannerHeight: 'compact' | 'normal' | 'cinematic';
  featureGraphicUrl: string;
  datacenterGraphicUrl: string;
  accentBadgeUrl?: string;
  customUploadedImages: {
    id: string;
    name: string;
    url: string;
    uploadedAt: string;
    category: 'hero' | 'feature' | 'datacenter' | 'custom';
  }[];
}

const STORAGE_KEY = 'celoxa_homepage_visuals_config_v1';

// Default initial image includes the generated high-tech cloud infrastructure asset
export const DEFAULT_HOMEPAGE_VISUALS: HomepageVisualConfig = {
  heroBannerUrl: '/src/assets/images/hosting_cloud_hero_1787558639300.jpg',
  heroBannerOverlay: 0.65,
  heroBannerHeight: 'normal',
  featureGraphicUrl: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=1200&auto=format&fit=crop&q=80',
  datacenterGraphicUrl: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=1200&auto=format&fit=crop&q=80',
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
      const data = localStorage.getItem(STORAGE_KEY);
      if (data) {
        return { ...DEFAULT_HOMEPAGE_VISUALS, ...JSON.parse(data) };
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

  public updateHeroBanner(url: string, overlay?: number, height?: 'compact' | 'normal' | 'cinematic') {
    this.config.heroBannerUrl = url;
    if (overlay !== undefined) this.config.heroBannerOverlay = overlay;
    if (height !== undefined) this.config.heroBannerHeight = height;
    this.saveConfig();
  }

  public updateFeatureGraphic(url: string) {
    this.config.featureGraphicUrl = url;
    this.saveConfig();
  }

  public updateDatacenterGraphic(url: string) {
    this.config.datacenterGraphicUrl = url;
    this.saveConfig();
  }

  public addUploadedImage(name: string, dataUrl: string, category: 'hero' | 'feature' | 'datacenter' | 'custom' = 'hero') {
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
    this.config.customUploadedImages = this.config.customUploadedImages.filter(img => img.id !== id);
    this.saveConfig();
  }

  public resetToDefaults() {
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
