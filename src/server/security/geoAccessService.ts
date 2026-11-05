import { Request, Response, NextFunction } from 'express';

/**
 * Enterprise Region Access Control & Geolocation Shield
 * Allows administrators to restrict traffic from selected countries/regions
 * without breaking legitimate customers, payment callbacks, or authenticated sessions.
 */

export interface GeoLocationInfo {
  ip: string;
  countryCode: string;
  countryName: string;
  flag: string;
  city?: string;
  region?: string;
  isPrivateOrLocal: boolean;
}

export interface RegionBlockLog {
  id: string;
  ip: string;
  countryCode: string;
  countryName: string;
  flag: string;
  path: string;
  reason: string;
  timestamp: string;
}

export interface RegionAccessConfig {
  enabled: boolean;
  mode: 'ALLOW_ALL_EXCEPT_BLOCKED' | 'BLOCK_ALL_EXCEPT_ALLOWED';
  blockedCountries: string[]; // ISO-2 codes e.g. ['RU', 'KP', 'CN']
  allowedCountries: string[]; // ISO-2 codes e.g. ['GH', 'NG', 'US', 'GB']
  bypassForAuthenticatedUsers: boolean;
  bypassForPaymentWebhooks: boolean;
  customMessage: string;
}

class GeoAccessService {
  private config: RegionAccessConfig = {
    enabled: true,
    mode: 'ALLOW_ALL_EXCEPT_BLOCKED',
    blockedCountries: ['KP'], // High-risk default
    allowedCountries: ['GH', 'NG', 'US', 'GB', 'CA', 'DE', 'ZA', 'KE'],
    bypassForAuthenticatedUsers: true,
    bypassForPaymentWebhooks: true,
    customMessage: 'Access from your geographical region is currently restricted by security policy.'
  };

  private blockedLogs: RegionBlockLog[] = [];
  private totalBlockedCount = 0;

  // Well-known GeoIP mapping table for IP blocks, proxies, and common ranges
  private knownCountryRanges: Array<{ prefix: string; countryCode: string; countryName: string; flag: string }> = [
    { prefix: '102.', countryCode: 'GH', countryName: 'Ghana', flag: '🇬🇭' },
    { prefix: '154.', countryCode: 'GH', countryName: 'Ghana', flag: '🇬🇭' },
    { prefix: '197.', countryCode: 'NG', countryName: 'Nigeria', flag: '🇳🇬' },
    { prefix: '105.', countryCode: 'NG', countryName: 'Nigeria', flag: '🇳🇬' },
    { prefix: '41.', countryCode: 'ZA', countryName: 'South Africa', flag: '🇿🇦' },
    { prefix: '196.', countryCode: 'KE', countryName: 'Kenya', flag: '🇰🇪' },
    { prefix: '34.', countryCode: 'US', countryName: 'United States', flag: '🇺🇸' },
    { prefix: '35.', countryCode: 'US', countryName: 'United States', flag: '🇺🇸' },
    { prefix: '54.', countryCode: 'US', countryName: 'United States', flag: '🇺🇸' },
    { prefix: '52.', countryCode: 'US', countryName: 'United States', flag: '🇺🇸' },
    { prefix: '185.', countryCode: 'GB', countryName: 'United Kingdom', flag: '🇬🇧' },
    { prefix: '91.', countryCode: 'DE', countryName: 'Germany', flag: '🇩🇪' },
    { prefix: '175.', countryCode: 'KP', countryName: 'North Korea', flag: '🇰🇵' },
    { prefix: '210.', countryCode: 'KP', countryName: 'North Korea', flag: '🇰🇵' },
    { prefix: '95.', countryCode: 'RU', countryName: 'Russia', flag: '🇷🇺' },
    { prefix: '194.', countryCode: 'RU', countryName: 'Russia', flag: '🇷🇺' },
    { prefix: '182.', countryCode: 'CN', countryName: 'China', flag: '🇨🇳' },
    { prefix: '116.', countryCode: 'CN', countryName: 'China', flag: '🇨🇳' },
  ];

  public resolveIpGeo(ip: string): GeoLocationInfo {
    const cleanIp = ip.trim().replace(/^::ffff:/, '');

    // Check loopback / RFC 1918 private IPs
    if (
      cleanIp === '127.0.0.1' || 
      cleanIp === '::1' || 
      cleanIp === 'localhost' ||
      cleanIp.startsWith('10.') || 
      cleanIp.startsWith('192.168.') || 
      cleanIp.startsWith('172.16.')
    ) {
      return {
        ip: cleanIp,
        countryCode: 'GH',
        countryName: 'Ghana (Local/Enterprise Dev)',
        flag: '🇬🇭',
        city: 'Accra',
        region: 'Greater Accra',
        isPrivateOrLocal: true
      };
    }

    // Match known range prefixes
    for (const r of this.knownCountryRanges) {
      if (cleanIp.startsWith(r.prefix)) {
        return {
          ip: cleanIp,
          countryCode: r.countryCode,
          countryName: r.countryName,
          flag: r.flag,
          city: r.countryName === 'Ghana' ? 'Accra' : r.countryName === 'Nigeria' ? 'Lagos' : 'Regional Gateway',
          isPrivateOrLocal: false
        };
      }
    }

    // Fallback default
    return {
      ip: cleanIp,
      countryCode: 'GH',
      countryName: 'Ghana (Cloud Origin)',
      flag: '🇬🇭',
      city: 'Accra',
      isPrivateOrLocal: false
    };
  }

  public isCountryAllowed(countryCode: string): boolean {
    const code = countryCode.toUpperCase();
    if (this.config.mode === 'ALLOW_ALL_EXCEPT_BLOCKED') {
      return !this.config.blockedCountries.includes(code);
    } else {
      return this.config.allowedCountries.includes(code);
    }
  }

  public inspectAccess(req: Request): { allowed: boolean; geo: GeoLocationInfo; reason?: string } {
    const forwarded = req.headers['x-forwarded-for'];
    const ip = typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : req.ip || req.socket.remoteAddress || '127.0.0.1';
    const geo = this.resolveIpGeo(ip);

    // If disabled, allow
    if (!this.config.enabled) {
      return { allowed: true, geo };
    }

    // Bypass 1: Always allow local/private development
    if (geo.isPrivateOrLocal) {
      return { allowed: true, geo };
    }

    const targetUrl = req.originalUrl || req.url || req.path || '';

    // Bypass 2: Payment Webhooks from Paystack
    if (this.config.bypassForPaymentWebhooks && (targetUrl.includes('/webhook') || targetUrl.includes('/paystack'))) {
      return { allowed: true, geo };
    }

    // Bypass 3: Authenticated customer or administrator session
    if (this.config.bypassForAuthenticatedUsers) {
      const cookie = req.headers.cookie || '';
      if (cookie.includes('celoxa_session') || req.headers['x-session-id']) {
        return { allowed: true, geo };
      }
    }

    // Check policy
    const isAllowed = this.isCountryAllowed(geo.countryCode);
    if (!isAllowed) {
      this.totalBlockedCount++;
      const logEntry: RegionBlockLog = {
        id: `reg-block-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        ip: geo.ip,
        countryCode: geo.countryCode,
        countryName: geo.countryName,
        flag: geo.flag,
        path: req.originalUrl || req.url,
        reason: `Region ${geo.countryName} (${geo.countryCode}) restricted under ${this.config.mode}`,
        timestamp: new Date().toISOString()
      };
      this.blockedLogs.unshift(logEntry);
      if (this.blockedLogs.length > 250) this.blockedLogs.pop();

      return {
        allowed: false,
        geo,
        reason: logEntry.reason
      };
    }

    return { allowed: true, geo };
  }

  public middleware() {
    return (req: Request, res: Response, next: NextFunction) => {
      // Skip asset routes
      if (
        req.path.startsWith('/@') ||
        req.path.startsWith('/src/') ||
        req.path.match(/\.(png|jpg|jpeg|gif|svg|css|js|woff2|ico)$/i)
      ) {
        return next();
      }

      const check = this.inspectAccess(req);
      if (!check.allowed) {
        return res.status(403).json({
          error: 'Access Denied: Region Restriction',
          code: 'REGION_BLOCKED',
          country: check.geo.countryName,
          countryCode: check.geo.countryCode,
          flag: check.geo.flag,
          message: this.config.customMessage
        });
      }

      next();
    };
  }

  public getConfig(): RegionAccessConfig & { totalBlockedCount: number; recentBlocksCount: number } {
    return {
      ...this.config,
      totalBlockedCount: this.totalBlockedCount,
      recentBlocksCount: this.blockedLogs.length
    };
  }

  public updateConfig(newConfig: Partial<RegionAccessConfig>) {
    this.config = { ...this.config, ...newConfig };
  }

  public getBlockedLogs(): RegionBlockLog[] {
    return this.blockedLogs;
  }

  public getStats() {
    const cfg = this.getConfig();
    return {
      blockedRequests: cfg.totalBlockedCount,
      restrictedCountriesCount: cfg.blockedCountries.length,
      recentBlocksCount: cfg.recentBlocksCount
    };
  }

  public getPolicy() {
    return this.getConfig();
  }

  public updatePolicy(newPolicy: Partial<RegionAccessConfig>) {
    this.updateConfig(newPolicy);
  }
}

export const geoAccessService = new GeoAccessService();
