/**
 * Centralized Brand & Custom Domain Configuration Engine
 * Provides single-source-of-truth brand identity, app naming, custom domain adaptation,
 * and live document head synchronization across all environments (Netlify, GitHub, Local, VPS).
 */

export interface BrandConfig {
  appName: string;
  appShortName: string;
  companyName: string;
  siteUrl: string;
  customDomain?: string;
  supportEmail: string;
  supportPhone: string;
  logoUrl?: string;
  tagline: string;
  registrarName: string;
  currency: string;
  isCustomDomainConfigured: boolean;
  detectedHostname: string;
  detectedOrigin: string;
}

const STORAGE_KEY = 'CELOXA_SYSTEM_DATABASE_V1';

class BrandConfigService {
  private listeners: Array<(config: BrandConfig) => void> = [];

  /**
   * Retrieves the effective brand configuration combining:
   * 1. Environment variables (VITE_APP_NAME, VITE_SITE_URL, etc.)
   * 2. Live database settings stored in localStorage
   * 3. Runtime browser location detection (window.location.origin)
   */
  public getConfig(): BrandConfig {
    // 1. Check environment variables
    const metaEnv = (typeof import.meta !== 'undefined' && (import.meta as any).env) || {};
    const envAppName = metaEnv.VITE_APP_NAME;
    const envAppShortName = metaEnv.VITE_APP_SHORT_NAME;
    const envSiteUrl = metaEnv.VITE_SITE_URL;
    const envCompanyName = metaEnv.VITE_COMPANY_NAME;
    const envSupportEmail = metaEnv.VITE_SUPPORT_EMAIL;
    const envLogoUrl = metaEnv.VITE_LOGO_URL;
    const envRegistrar = metaEnv.VITE_DEFAULT_REGISTRAR;

    // 2. Check local database settings
    let dbGeneral: any = {};
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.settings?.general) {
            dbGeneral = parsed.settings.general;
          }
        }
      } catch (e) {
        // Safe fallback
      }
    }

    // 3. Runtime location detection
    const detectedOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://celoxaghana.online';
    const detectedHostname = typeof window !== 'undefined' ? window.location.hostname : 'celoxaghana.online';

    const customDomain = dbGeneral.customDomain || envSiteUrl || '';
    const isCustomDomainConfigured = Boolean(customDomain && !customDomain.includes('run.app') && !customDomain.includes('aistudio'));

    const effectiveSiteUrl = customDomain
      ? (customDomain.startsWith('http') ? customDomain : `https://${customDomain}`)
      : detectedOrigin;

    const appName = envAppName || dbGeneral.siteName || 'Celoxa Ghana Cloud Systems';
    const appShortName = envAppShortName || dbGeneral.appShortName || (appName.split(' ')[0] || 'Celoxa');
    const companyName = envCompanyName || dbGeneral.companyName || 'Celoxa Technologies Ltd';
    const supportEmail = envSupportEmail || dbGeneral.contactEmail || 'admin@celoxaghana.online';
    const supportPhone = dbGeneral.supportPhone || '+233 266842517';
    const logoUrl = envLogoUrl || dbGeneral.logoUrl || '';
    const tagline = dbGeneral.tagline || 'Enterprise Domain Registrar & NVMe Cloud Systems';
    const registrarName = envRegistrar || dbGeneral.brandRegistrarName || `${appName} Enterprise / Celoxa Technology Group Ltd (IANA ID 9942)`;
    const currency = dbGeneral.defaultCurrency || 'USD';

    return {
      appName,
      appShortName,
      companyName,
      siteUrl: effectiveSiteUrl,
      customDomain: customDomain || undefined,
      supportEmail,
      supportPhone,
      logoUrl: logoUrl || undefined,
      tagline,
      registrarName,
      currency,
      isCustomDomainConfigured,
      detectedHostname,
      detectedOrigin,
    };
  }

  /**
   * Synchronizes document.title and meta tags to reflect current custom brand & app name
   */
  public syncDocumentHead(): void {
    if (typeof document === 'undefined') return;

    const config = this.getConfig();
    const titleText = `${config.appName} - ${config.tagline}`;
    document.title = titleText;

    // Update OpenGraph Title
    let ogTitle = document.querySelector('meta[property="og:title"]');
    if (!ogTitle) {
      ogTitle = document.createElement('meta');
      ogTitle.setAttribute('property', 'og:title');
      document.head.appendChild(ogTitle);
    }
    ogTitle.setAttribute('content', titleText);

    // Update Meta Description
    let metaDesc = document.querySelector('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.setAttribute('name', 'description');
      document.head.appendChild(metaDesc);
    }
    const descText = `${config.appName} — Commercial-grade domain registrar, domain transfers, and cloud hosting platform operated by ${config.companyName}.`;
    metaDesc.setAttribute('content', descText);

    let ogDesc = document.querySelector('meta[property="og:description"]');
    if (!ogDesc) {
      ogDesc = document.createElement('meta');
      ogDesc.setAttribute('property', 'og:description');
      document.head.appendChild(ogDesc);
    }
    ogDesc.setAttribute('content', descText);
  }

  /**
   * Updates brand settings live in the local database and notifies listeners
   */
  public updateBrandSettings(updates: {
    siteName?: string;
    appShortName?: string;
    companyName?: string;
    customDomain?: string;
    contactEmail?: string;
    supportPhone?: string;
    logoUrl?: string;
    tagline?: string;
    brandRegistrarName?: string;
  }): BrandConfig {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : { settings: { general: {} } };
        parsed.settings = parsed.settings || {};
        parsed.settings.general = {
          ...(parsed.settings.general || {}),
          ...updates,
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
      } catch (e) {
        console.error('Failed to save brand settings:', e);
      }
    }

    this.syncDocumentHead();
    const newConfig = this.getConfig();
    this.notify(newConfig);
    return newConfig;
  }

  /**
   * Subscribe to brand configuration changes
   */
  public subscribe(callback: (config: BrandConfig) => void): () => void {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter((cb) => cb !== callback);
    };
  }

  private notify(config: BrandConfig) {
    this.listeners.forEach((cb) => {
      try {
        cb(config);
      } catch (err) {
        console.error('Error notifying brand listener:', err);
      }
    });
  }
}

export const brandConfigService = new BrandConfigService();
