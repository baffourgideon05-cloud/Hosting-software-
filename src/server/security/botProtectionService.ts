import { Request, Response, NextFunction } from 'express';

/**
 * Enterprise Bot Protection & Scraper Defense Engine
 * Distinguishes verified legitimate search engine crawlers from abusive scrapers,
 * headless automation tools, and vulnerability probes.
 */

export interface BotDetectionRecord {
  id: string;
  ip: string;
  userAgent: string;
  path: string;
  botType: 'VERIFIED_CRAWLER' | 'MALICIOUS_BOT' | 'AGGRESSIVE_SCRAPER' | 'HEADLESS_CLIENT' | 'HONEYPOT_TRAP';
  botName: string;
  actionTaken: 'ALLOWED' | 'BLOCKED' | 'CHALLENGED' | 'THROTTLED';
  confidenceScore: number; // 0-100
  reason: string;
  timestamp: string;
}

export interface BotProtectionStats {
  status: 'ACTIVE_SHIELD';
  totalInspectedRequests: number;
  verifiedCrawlersCount: number;
  maliciousBotsBlocked: number;
  scrapersThrottled: number;
  honeypotTriggersCount: number;
  mode: 'BLOCK_AGGRESSIVE' | 'MONITOR' | 'CHALLENGE';
  activeHoneypotsCount: number;
}

class BotProtectionService {
  private detectionLogs: BotDetectionRecord[] = [];
  private totalInspected = 0;
  private verifiedCrawlers = 0;
  private maliciousBlocked = 0;
  private scrapersThrottled = 0;
  private honeypotTriggers = 0;
  private protectionMode: BotProtectionStats['mode'] = 'BLOCK_AGGRESSIVE';

  // IP request velocity tracker: ip -> { timestamps: number[] }
  private ipVelocity: Map<string, number[]> = new Map();

  // Known verified search engine signatures
  private verifiedBotSignatures = [
    { name: 'Googlebot', regex: /Googlebot|Google-InspectionTool|Mediapartners-Google/i },
    { name: 'Bingbot', regex: /bingbot|BingPreview/i },
    { name: 'DuckDuckBot', regex: /DuckDuckBot|DuckDuckGo/i },
    { name: 'Applebot', regex: /Applebot/i },
    { name: 'YandexBot', regex: /YandexBot|YandexImages/i },
    { name: 'Twitterbot', regex: /Twitterbot/i },
    { name: 'FacebookBot', regex: /facebookexternalhit|facebookcatalog/i },
    { name: 'WhatsApp', regex: /WhatsApp/i },
    { name: 'Slackbot', regex: /Slackbot/i },
    { name: 'LinkedInBot', regex: /LinkedInBot/i }
  ];

  // Abusive automation & scraper signatures
  private maliciousBotSignatures = [
    { name: 'Python Scraper (Requests)', regex: /python-requests|aiohttp|urllib|httpx/i },
    { name: 'Go Script / Client', regex: /Go-http-client/i },
    { name: 'cURL / Wget Automation', regex: /curl\/|Wget\//i },
    { name: 'Scrapy Framework', regex: /Scrapy/i },
    { name: 'Headless Chrome / Puppeteer', regex: /HeadlessChrome|PhantomJS|Selenium/i },
    { name: 'Java HTTP Client', regex: /Java\/|Apache-HttpClient/i },
    { name: 'Perl Libwww', regex: /libwww-perl|lwp-trivial/i },
    { name: 'Ruby Net::HTTP', regex: /Ruby|Mechanize/i },
    { name: 'Postman Runtime Scanner', regex: /PostmanRuntime/i }
  ];

  // Honeypot trap endpoints that legitimate human users never visit
  private honeypotPaths = new Set([
    '/trap-honeypot-bot-catcher',
    '/admin/secret-backdoor-hidden.php',
    '/hidden-scraper-trap',
    '/wp-includes/wlwmanifest.xml',
    '/.well-known/internal-vault'
  ]);

  public isHoneypot(path: string): boolean {
    return this.honeypotPaths.has(path.toLowerCase().split('?')[0]);
  }

  public getClientIp(req: Request): string {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string') {
      return forwarded.split(',')[0].trim();
    }
    return req.ip || req.socket.remoteAddress || '127.0.0.1';
  }

  /**
   * Evaluates request against bot heuristics
   */
  public inspectRequest(req: Request): { isBot: boolean; shouldBlock: boolean; record?: BotDetectionRecord } {
    this.totalInspected++;
    const userAgent = req.headers['user-agent'] || '';
    const ip = this.getClientIp(req);
    const path = req.originalUrl || req.url;
    const now = Date.now();

    // 1. Check Honeypot Trap hit
    if (this.isHoneypot(path)) {
      this.honeypotTriggers++;
      this.maliciousBlocked++;
      const record: BotDetectionRecord = {
        id: `bot-${now}-${Math.random().toString(36).substr(2, 5)}`,
        ip,
        userAgent,
        path,
        botType: 'HONEYPOT_TRAP',
        botName: 'Automated Crawler Trap',
        actionTaken: 'BLOCKED',
        confidenceScore: 100,
        reason: `Accessed forbidden honeypot trap URL: ${path}`,
        timestamp: new Date().toISOString()
      };
      this.logDetection(record);
      return { isBot: true, shouldBlock: true, record };
    }

    // 2. Check for Verified Search Engine Crawlers
    for (const crawler of this.verifiedBotSignatures) {
      if (crawler.regex.test(userAgent)) {
        this.verifiedCrawlers++;
        const record: BotDetectionRecord = {
          id: `bot-${now}-${Math.random().toString(36).substr(2, 5)}`,
          ip,
          userAgent,
          path,
          botType: 'VERIFIED_CRAWLER',
          botName: crawler.name,
          actionTaken: 'ALLOWED',
          confidenceScore: 95,
          reason: `Legitimate search engine bot (${crawler.name}) identified`,
          timestamp: new Date().toISOString()
        };
        this.logDetection(record);
        return { isBot: true, shouldBlock: false, record };
      }
    }

    // 3. Check for Malicious Scrapers & Headless Tools
    for (const badBot of this.maliciousBotSignatures) {
      if (badBot.regex.test(userAgent)) {
        this.maliciousBlocked++;
        const shouldBlock = this.protectionMode === 'BLOCK_AGGRESSIVE';
        const record: BotDetectionRecord = {
          id: `bot-${now}-${Math.random().toString(36).substr(2, 5)}`,
          ip,
          userAgent,
          path,
          botType: 'MALICIOUS_BOT',
          botName: badBot.name,
          actionTaken: shouldBlock ? 'BLOCKED' : 'CHALLENGED',
          confidenceScore: 90,
          reason: `Automated scraper client signature matched: ${badBot.name}`,
          timestamp: new Date().toISOString()
        };
        this.logDetection(record);
        return { isBot: true, shouldBlock, record };
      }
    }

    // 4. Rate-based Scraper Velocity Heuristic (> 80 requests in 3 seconds for unauthenticated scrapers)
    const hasSessionAuth =
      Boolean(req.headers.cookie?.includes('celoxa_session')) ||
      Boolean(req.headers['x-session-id']);
    const isSecurityOrAuthApi = path.startsWith('/api/security/') || path.startsWith('/api/auth/') || path === '/api/health';

    if (!hasSessionAuth && !isSecurityOrAuthApi) {
      let timestamps = this.ipVelocity.get(ip) || [];
      timestamps = timestamps.filter(t => now - t < 3000);
      timestamps.push(now);
      this.ipVelocity.set(ip, timestamps);

      if (timestamps.length > 80) {
      this.scrapersThrottled++;
      const record: BotDetectionRecord = {
        id: `bot-${now}-${Math.random().toString(36).substr(2, 5)}`,
        ip,
        userAgent,
        path,
        botType: 'AGGRESSIVE_SCRAPER',
        botName: 'High-Frequency Content Scraper',
        actionTaken: 'THROTTLED',
        confidenceScore: 85,
        reason: `Excessive request velocity: ${timestamps.length} requests in 3s`,
        timestamp: new Date().toISOString()
      };
      this.logDetection(record);
      return { isBot: true, shouldBlock: this.protectionMode === 'BLOCK_AGGRESSIVE', record };
      }
    }

    // 5. Missing standard browser headers check on sensitive page requests
    if (
      !userAgent ||
      userAgent.length < 5 ||
      (!req.headers['accept'] && !path.startsWith('/api'))
    ) {
      this.maliciousBlocked++;
      const record: BotDetectionRecord = {
        id: `bot-${now}-${Math.random().toString(36).substr(2, 5)}`,
        ip,
        userAgent: userAgent || 'EMPTY_USER_AGENT',
        path,
        botType: 'HEADLESS_CLIENT',
        botName: 'Anomalous Headless Client',
        actionTaken: 'BLOCKED',
        confidenceScore: 78,
        reason: 'Missing browser headers or empty User-Agent string',
        timestamp: new Date().toISOString()
      };
      this.logDetection(record);
      return { isBot: true, shouldBlock: this.protectionMode === 'BLOCK_AGGRESSIVE', record };
    }

    return { isBot: false, shouldBlock: false };
  }

  private logDetection(record: BotDetectionRecord) {
    this.detectionLogs.unshift(record);
    if (this.detectionLogs.length > 300) {
      this.detectionLogs.pop();
    }
  }

  public middleware() {
    return (req: Request, res: Response, next: NextFunction) => {
      // Allow internal dev, Vite modules, and static asset requests without bot inspection
      if (
        req.path.startsWith('/@') || 
        req.path.startsWith('/src/') ||
        req.path.startsWith('/node_modules/') ||
        req.path.startsWith('/vite/') ||
        req.path.match(/\.(png|jpg|jpeg|gif|svg|css|js|mjs|ts|tsx|jsx|map|woff2?|ico|json)$/i)
      ) {
        return next();
      }

      // Check honeypot directly
      if (this.isHoneypot(req.path)) {
        const { record } = this.inspectRequest(req);
        return res.status(403).json({
          error: 'Forbidden by Bot Defense',
          code: 'HONEYPOT_TRIGGERED',
          message: 'Automated crawler detected and trapped.',
          record
        });
      }

      // Check for bots
      const check = this.inspectRequest(req);
      if (check.shouldBlock) {
        return res.status(403).json({
          error: 'Access Denied: Bot Traffic Detected',
          code: 'BOT_TRAFFIC_INTERCEPTED',
          botName: check.record?.botName,
          reason: check.record?.reason,
          message: 'Your automated client has been flagged by Celoxa Anti-Scraping Shield.'
        });
      }

      next();
    };
  }

  public getStats(): BotProtectionStats {
    return {
      status: 'ACTIVE_SHIELD',
      totalInspectedRequests: this.totalInspected,
      verifiedCrawlersCount: this.verifiedCrawlers,
      maliciousBotsBlocked: this.maliciousBlocked,
      scrapersThrottled: this.scrapersThrottled,
      honeypotTriggersCount: this.honeypotTriggers,
      mode: this.protectionMode,
      activeHoneypotsCount: this.honeypotPaths.size
    };
  }

  public getRecentLogs(): BotDetectionRecord[] {
    return this.detectionLogs;
  }

  public setMode(mode: BotProtectionStats['mode']) {
    this.protectionMode = mode;
  }
}

export const botProtectionService = new BotProtectionService();
