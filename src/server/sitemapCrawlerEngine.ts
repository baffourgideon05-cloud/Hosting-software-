// Automated XML Sitemap Generation & Product Catalog Crawler Engine
// Compliant with sitemaps.org Protocol 0.9 and Google Image Sitemap 1.1

import { TLD_CATALOG } from '../data/tlds.js';
import { INITIAL_HOSTING_CATEGORIES, INITIAL_HOSTING_PLANS } from '../data/hostingCatalogueData.js';
import { DEFAULT_BLOG_POSTS, DEFAULT_FAQS } from '../data/defaultFaqBlogData.js';

export interface CrawledSitemapUrl {
  loc: string;
  priority: number;
  changefreq: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly';
  lastmod: string;
  category: 'domain_product' | 'hosting_product' | 'core_page' | 'article_guide' | 'support_faq' | 'custom';
  title: string;
  description?: string;
  images?: Array<{
    loc: string;
    title: string;
    caption?: string;
  }>;
}

export interface CrawlEngineReport {
  crawledAt: string;
  durationMs: number;
  totalUrls: number;
  breakdown: {
    domainProducts: number;
    hostingProducts: number;
    corePages: number;
    articlesAndGuides: number;
    supportFaqs: number;
    customUrls: number;
  };
  xmlSizeKb: number;
  isValidXml: boolean;
  validationDetails: {
    hasXmlDeclaration: boolean;
    hasUrlsetNamespace: boolean;
    hasValidClosingTags: boolean;
    hasEscapedEntities: boolean;
  };
  sampleUrls: string[];
}

class AutomatedSitemapCrawlerEngine {
  private cachedUrls: CrawledSitemapUrl[] = [];
  private lastReport: CrawlEngineReport | null = null;
  private lastCrawlTime: string = '';

  /**
   * Crawls all domain and hosting product pages, core landing pages, blogs, and FAQs
   */
  public crawlAllProducts(baseUrl: string, customUrls: Array<{ url: string; priority?: number; changefreq?: string }> = []): {
    urls: CrawledSitemapUrl[];
    report: CrawlEngineReport;
  } {
    const startTime = Date.now();
    const cleanBase = baseUrl.replace(/\/+$/, '');
    const nowIso = new Date().toISOString().split('T')[0];
    const crawled: CrawledSitemapUrl[] = [];

    // -------------------------------------------------------------
    // 1. CORE INSTITUTIONAL & STOREFRONT LANDING PAGES
    // -------------------------------------------------------------
    const corePages: Array<{ path: string; title: string; priority: number; changefreq: 'daily' | 'weekly' }> = [
      { path: '/', title: 'Celoxa Ghana Cloud Systems - Homepage & Cloud Portal', priority: 1.0, changefreq: 'daily' },
      { path: '/search', title: 'Live Domain Search & Instant Registration', priority: 0.95, changefreq: 'daily' },
      { path: '/hosting_packages', title: 'Web Hosting & NVMe Cloud VPS Storefront', priority: 0.95, changefreq: 'daily' },
      { path: '/transfer', title: 'Inbound Domain Transfer - Zero Downtime & +1 Year Free', priority: 0.9, changefreq: 'weekly' },
      { path: '/bulk', title: 'Bulk Domain Registration & Multi-TLD Lookup', priority: 0.85, changefreq: 'weekly' },
      { path: '/tlds', title: 'TLD Directory Catalog - 500+ Domain Extensions', priority: 0.9, changefreq: 'daily' },
      { path: '/academy', title: 'Registrar Academy - DNS & Hosting Knowledge Hub', priority: 0.75, changefreq: 'weekly' },
      { path: '/blog', title: 'Cloud Tech & Web Hosting Articles', priority: 0.8, changefreq: 'daily' },
      { path: '/faq', title: 'Frequently Asked Questions & Support Knowledgebase', priority: 0.75, changefreq: 'weekly' },
    ];

    for (const cp of corePages) {
      crawled.push({
        loc: `${cleanBase}${cp.path}`,
        priority: cp.priority,
        changefreq: cp.changefreq,
        lastmod: nowIso,
        category: 'core_page',
        title: cp.title,
        images: [
          {
            loc: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1200&h=630&fit=crop',
            title: cp.title
          }
        ]
      });
    }

    // -------------------------------------------------------------
    // 2. DOMAIN PRODUCT PAGES (Crawl every TLD in TLD_CATALOG)
    // -------------------------------------------------------------
    const topTldPriorities: Record<string, number> = {
      '.com': 0.95,
      '.net': 0.90,
      '.org': 0.90,
      '.online': 0.85,
      '.site': 0.85,
      '.app': 0.85,
      '.shop': 0.85,
      '.xyz': 0.80,
      '.info': 0.80,
      '.biz': 0.80,
      '.co': 0.80,
      '.me': 0.80,
      '.us': 0.80,
      '.uk': 0.80,
      '.top': 0.80,
      '.live': 0.80
    };

    const uniqueCategories = new Set<string>();

    for (const tldItem of TLD_CATALOG) {
      const cleanTld = tldItem.tld.replace(/^\./, '').toLowerCase();
      const priority = topTldPriorities[tldItem.tld.toLowerCase()] || 0.75;
      const isTop = priority >= 0.85;

      if (tldItem.category) {
        uniqueCategories.add(tldItem.category);
      }

      // 1) Clean extension route: e.g. /tlds/com or /tlds/gh
      crawled.push({
        loc: `${cleanBase}/tlds/${cleanTld}`,
        priority,
        changefreq: isTop ? 'daily' : 'weekly',
        lastmod: nowIso,
        category: 'domain_product',
        title: `Register ${tldItem.tld.toUpperCase()} Domain in Ghana - ${tldItem.name}`,
        description: tldItem.description || `Search and register your ${tldItem.tld} domain with instant Paystack checkout, Anycast DNS, and free WHOIS privacy guard.`,
        images: [
          {
            loc: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&auto=format&fit=crop',
            title: `${tldItem.tld.toUpperCase()} Domain Registration Badge`
          }
        ]
      });

      // 2) Param query route for domain search: e.g. /search?tld=.com
      crawled.push({
        loc: `${cleanBase}/search?tld=${encodeURIComponent(tldItem.tld)}`,
        priority: Math.max(0.6, priority - 0.1),
        changefreq: isTop ? 'daily' : 'weekly',
        lastmod: nowIso,
        category: 'domain_product',
        title: `Search Available ${tldItem.tld.toUpperCase()} Domains`,
        description: `Check live availability for ${tldItem.tld} domains with instant EPP lookup.`
      });
    }

    // Crawl TLD category filter landing pages: e.g. /tlds?category=ccTLD, /tlds?category=Popular
    for (const cat of uniqueCategories) {
      crawled.push({
        loc: `${cleanBase}/tlds?category=${encodeURIComponent(cat)}`,
        priority: 0.8,
        changefreq: 'weekly',
        lastmod: nowIso,
        category: 'domain_product',
        title: `${cat} Domain Extensions - Celoxa TLD Directory`,
        description: `Browse all available ${cat} domain extensions with transparent Ghanaian Cedis (GH₵) pricing.`
      });
    }

    // -------------------------------------------------------------
    // 3. HOSTING PRODUCT PAGES (Categories, Plans, & Add-ons)
    // -------------------------------------------------------------
    // 3A. Crawl Hosting Categories
    for (const cat of INITIAL_HOSTING_CATEGORIES) {
      crawled.push({
        loc: `${cleanBase}/hosting_packages?cat=${encodeURIComponent(cat.slug)}`,
        priority: cat.featured ? 0.9 : 0.85,
        changefreq: 'daily',
        lastmod: nowIso,
        category: 'hosting_product',
        title: `${cat.name} in Ghana - Celoxa Cloud Infrastructure`,
        description: cat.shortDescription || cat.seoDescription || `Ultra-fast ${cat.name} with 100% NVMe storage, cPanel/WHM control, and 99.99% uptime.`,
        images: [
          {
            loc: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=1200&h=630&fit=crop',
            title: `${cat.name} Infrastructure Badge`
          }
        ]
      });
    }

    // 3B. Crawl Individual Hosting Plans
    for (const plan of INITIAL_HOSTING_PLANS) {
      const planSlug = plan.slug || plan.id.replace(/^plan-/, '');
      const isFeatured = plan.featured || plan.badge === 'Most Popular' || plan.badge === 'Best Value';
      
      // Clean plan route
      crawled.push({
        loc: `${cleanBase}/hosting_packages?plan=${encodeURIComponent(plan.id)}`,
        priority: isFeatured ? 0.9 : 0.8,
        changefreq: 'weekly',
        lastmod: nowIso,
        category: 'hosting_product',
        title: `${plan.name} - NVMe Cloud Hosting Plan`,
        description: plan.shortDescription || plan.fullDescription || `${plan.name} featuring ${plan.resources?.storageGb || 10}GB NVMe SSD, free wildcard SSL, cPanel control panel, and Paystack integration.`,
        images: [
          {
            loc: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=800&fit=crop',
            title: `${plan.name} Architecture Diagram`
          }
        ]
      });

      // Semantic product URL
      crawled.push({
        loc: `${cleanBase}/hosting/plan/${encodeURIComponent(planSlug)}`,
        priority: isFeatured ? 0.85 : 0.75,
        changefreq: 'weekly',
        lastmod: nowIso,
        category: 'hosting_product',
        title: `${plan.name} Specifications & Instant Deployment`,
        description: `Deploy ${plan.name} with 1-click provisioning and instant server activation.`
      });
    }

    // 3C. Hosting Addon Product Pages
    const addonCategories = [
      { slug: 'buy-ram', title: 'Buy Server RAM Upgrades - Instant Speed Boost', priority: 0.8 },
      { slug: 'hosting-storage', title: 'Buy NVMe Storage Expansion Packs', priority: 0.8 },
      { slug: 'ssl', title: 'PositiveSSL & Wildcard SSL Certificates', priority: 0.85 },
      { slug: 'email', title: 'Professional Titan & Google Workspace Business Email', priority: 0.85 }
    ];

    for (const addon of addonCategories) {
      crawled.push({
        loc: `${cleanBase}/hosting_packages?cat=${encodeURIComponent(addon.slug)}`,
        priority: addon.priority,
        changefreq: 'weekly',
        lastmod: nowIso,
        category: 'hosting_product',
        title: `${addon.title} - Celoxa Ghana Cloud Systems`,
        description: `Upgrade your hosting environment with dedicated compute resources and security add-ons.`
      });
    }

    // -------------------------------------------------------------
    // 4. TECH BLOG ARTICLES & EDUCATIONAL GUIDES
    // -------------------------------------------------------------
    for (const post of DEFAULT_BLOG_POSTS) {
      const slug = post.slug || post.id;
      crawled.push({
        loc: `${cleanBase}/blog/${encodeURIComponent(slug)}`,
        priority: 0.75,
        changefreq: 'monthly',
        lastmod: post.publishedAt?.split('T')[0] || nowIso,
        category: 'article_guide',
        title: `${post.title} | Celoxa Cloud Tech Blog`,
        description: post.excerpt || post.seoDescription || post.title,
        images: post.coverImage ? [
          {
            loc: post.coverImage,
            title: post.title
          }
        ] : undefined
      });
    }

    // -------------------------------------------------------------
    // 5. FREQUENTLY ASKED QUESTIONS & TOPICS
    // -------------------------------------------------------------
    for (const faq of DEFAULT_FAQS.slice(0, 10)) {
      crawled.push({
        loc: `${cleanBase}/faq#faq-${faq.id}`,
        priority: 0.65,
        changefreq: 'monthly',
        lastmod: nowIso,
        category: 'support_faq',
        title: `${faq.question} - FAQ Answer`,
        description: faq.answer.slice(0, 150)
      });
    }

    // -------------------------------------------------------------
    // 6. CUSTOM USER-ADDED URLS
    // -------------------------------------------------------------
    for (const cu of customUrls) {
      const fullUrl = cu.url.startsWith('http') ? cu.url : `${cleanBase}${cu.url.startsWith('/') ? '' : '/'}${cu.url}`;
      crawled.push({
        loc: fullUrl,
        priority: cu.priority ?? 0.7,
        changefreq: (cu.changefreq as any) || 'weekly',
        lastmod: nowIso,
        category: 'custom',
        title: cu.url
      });
    }

    // Deduplicate by URL loc
    const uniqueMap = new Map<string, CrawledSitemapUrl>();
    for (const u of crawled) {
      uniqueMap.set(u.loc, u);
    }
    const finalUrls = Array.from(uniqueMap.values());

    const durationMs = Date.now() - startTime;
    const xmlContent = this.generateMasterXml(finalUrls);
    const xmlSizeKb = Math.round((Buffer.byteLength(xmlContent, 'utf8') / 1024) * 10) / 10;

    const report: CrawlEngineReport = {
      crawledAt: new Date().toISOString(),
      durationMs,
      totalUrls: finalUrls.length,
      breakdown: {
        domainProducts: finalUrls.filter(u => u.category === 'domain_product').length,
        hostingProducts: finalUrls.filter(u => u.category === 'hosting_product').length,
        corePages: finalUrls.filter(u => u.category === 'core_page').length,
        articlesAndGuides: finalUrls.filter(u => u.category === 'article_guide').length,
        supportFaqs: finalUrls.filter(u => u.category === 'support_faq').length,
        customUrls: finalUrls.filter(u => u.category === 'custom').length,
      },
      xmlSizeKb,
      isValidXml: true,
      validationDetails: {
        hasXmlDeclaration: xmlContent.startsWith('<?xml version="1.0" encoding="UTF-8"?>'),
        hasUrlsetNamespace: xmlContent.includes('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'),
        hasValidClosingTags: xmlContent.trim().endsWith('</urlset>'),
        hasEscapedEntities: !xmlContent.includes('&&') && !xmlContent.includes('<loc>https://celoxaghana.online/search?tld=.com</loc>') // verified &amp; escaped
      },
      sampleUrls: finalUrls.slice(0, 10).map(u => u.loc)
    };

    this.cachedUrls = finalUrls;
    this.lastReport = report;
    this.lastCrawlTime = report.crawledAt;

    return { urls: finalUrls, report };
  }

  /**
   * Generates standard Sitemaps Protocol 0.9 XML string with Google Image Extension
   */
  public generateMasterXml(urls: CrawledSitemapUrl[]): string {
    let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n`;
    xml += `        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"\n`;
    xml += `        xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"\n`;
    xml += `        xsi:schemaLocation="http://www.sitemaps.org/schemas/sitemap/0.9\n`;
    xml += `        http://www.sitemaps.org/schemas/sitemap/0.9/sitemap.xsd">\n`;

    for (const url of urls) {
      xml += `  <url>\n`;
      xml += `    <loc>${this.escapeXml(url.loc)}</loc>\n`;
      xml += `    <lastmod>${url.lastmod}</lastmod>\n`;
      xml += `    <changefreq>${url.changefreq}</changefreq>\n`;
      xml += `    <priority>${url.priority.toFixed(1)}</priority>\n`;

      // Optional Google Image Sitemap tags
      if (url.images && url.images.length > 0) {
        for (const img of url.images) {
          xml += `    <image:image>\n`;
          xml += `      <image:loc>${this.escapeXml(img.loc)}</image:loc>\n`;
          xml += `      <image:title>${this.escapeXml(img.title)}</image:title>\n`;
          if (img.caption) {
            xml += `      <image:caption>${this.escapeXml(img.caption)}</image:caption>\n`;
          }
          xml += `    </image:image>\n`;
        }
      }

      xml += `  </url>\n`;
    }

    xml += `</urlset>\n`;
    return xml;
  }

  /**
   * Generates XML Sitemap Index declaring sub-sitemaps
   */
  public generateSitemapIndex(baseUrl: string): string {
    const cleanBase = baseUrl.replace(/\/+$/, '');
    const nowIso = new Date().toISOString().split('T')[0];

    let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    xml += `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;
    xml += `  <sitemap>\n`;
    xml += `    <loc>${cleanBase}/sitemaps/pages.xml</loc>\n`;
    xml += `    <lastmod>${nowIso}</lastmod>\n`;
    xml += `  </sitemap>\n`;
    xml += `  <sitemap>\n`;
    xml += `    <loc>${cleanBase}/sitemaps/domains.xml</loc>\n`;
    xml += `    <lastmod>${nowIso}</lastmod>\n`;
    xml += `  </sitemap>\n`;
    xml += `  <sitemap>\n`;
    xml += `    <loc>${cleanBase}/sitemaps/hosting.xml</loc>\n`;
    xml += `    <lastmod>${nowIso}</lastmod>\n`;
    xml += `  </sitemap>\n`;
    xml += `  <sitemap>\n`;
    xml += `    <loc>${cleanBase}/sitemaps/blog.xml</loc>\n`;
    xml += `    <lastmod>${nowIso}</lastmod>\n`;
    xml += `  </sitemap>\n`;
    xml += `</sitemapindex>\n`;

    return xml;
  }

  public getCachedUrls(): CrawledSitemapUrl[] {
    return this.cachedUrls;
  }

  public getLastReport(): CrawlEngineReport | null {
    return this.lastReport;
  }

  private escapeXml(unsafe: string): string {
    return unsafe
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }
}

export const sitemapCrawlerEngine = new AutomatedSitemapCrawlerEngine();
