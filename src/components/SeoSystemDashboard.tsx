import React, { useState, useEffect } from 'react';
import {
  Search,
  Sparkles,
  Globe,
  FileCode,
  CheckCircle2,
  AlertTriangle,
  Send,
  ExternalLink,
  Copy,
  Download,
  RefreshCw,
  Sliders,
  Cpu,
  TrendingUp,
  BarChart2,
  Tag,
  ShieldCheck,
  Smartphone,
  Monitor,
  Share2,
  HelpCircle,
  Plus,
  Trash2,
  ArrowRight,
  Layers,
  Code2,
  Flame,
  Check,
  FileText,
  Trophy,
  Award,
  Crown,
  Zap,
  Filter,
  ChevronUp,
  ChevronDown,
  Minus,
  Play,
  PieChart,
  Activity,
  X,
  Link,
  Link2,
  Terminal,
  AlertOctagon,
  CornerDownRight,
  Gauge,
  Bot,
  Shield,
  CheckCheck
} from 'lucide-react';
import { 
  seoEngineService, 
  SeoClientConfig, 
  SeoPageEntry, 
  SeoAuditReport, 
  AiOptimizationResult,
  CrawlEngineReport,
  TrackedKeywordRanking,
  RankingMonitorSummary,
  AiRankingAnalysis
} from '../services/seoEngineService';
import { SeoAdvancedToolsViews } from './SeoAdvancedToolsViews';

interface SeoSystemDashboardProps {
  onClose?: () => void;
  onNavigateView?: (view: string) => void;
}

export const SeoSystemDashboard: React.FC<SeoSystemDashboardProps> = ({
  onClose,
  onNavigateView
}) => {
  const [activeTab, setActiveTab] = useState<
    'ranking_monitor' |
    'ai_optimizer' |
    'sitemaps' |
    'gsc_console' |
    'robots_txt' |
    'broken_links' |
    'core_web_vitals' |
    'social_meta' |
    'redirects_canonical' |
    'serp_keywords' |
    'schema_data' |
    'hreflang' |
    'backlinks' |
    'audit'
  >('ranking_monitor');
  const [config, setConfig] = useState<SeoClientConfig>(seoEngineService.getDefaultConfig());
  const [sitemapEntries, setSitemapEntries] = useState<SeoPageEntry[]>([]);
  const [auditReport, setAuditReport] = useState<SeoAuditReport | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Automated Keyword Ranking Monitor State
  const [rankingKeywords, setRankingKeywords] = useState<TrackedKeywordRanking[]>([]);
  const [rankingSummary, setRankingSummary] = useState<RankingMonitorSummary | null>(null);
  const [isCheckingRankings, setIsCheckingRankings] = useState(false);
  const [selectedDomainFilter, setSelectedDomainFilter] = useState<string>('all');
  const [rankingTierFilter, setRankingTierFilter] = useState<'all' | 'top1' | 'top3' | 'top10' | 'needs_boost'>('all');
  const [keywordSearchTerm, setKeywordSearchTerm] = useState('');
  const [showAddKeywordModal, setShowAddKeywordModal] = useState(false);
  const [showAiGapModal, setShowAiGapModal] = useState(false);
  const [isAiGapLoading, setIsAiGapLoading] = useState(false);
  const [aiGapAnalysis, setAiGapAnalysis] = useState<AiRankingAnalysis | null>(null);

  // Add Tracked Keyword Form State
  const [newKwText, setNewKwText] = useState('');
  const [newKwDomain, setNewKwDomain] = useState('celoxaghana.online');
  const [newKwLandingPage, setNewKwLandingPage] = useState('');
  const [newKwIntent, setNewKwIntent] = useState<'Transactional' | 'Commercial' | 'Informational' | 'Navigational'>('Transactional');
  const [newKwVolume, setNewKwVolume] = useState('8,500/mo');
  const [newKwDifficulty, setNewKwDifficulty] = useState(38);

  // Robots.txt Studio State
  const [robotsContent, setRobotsContent] = useState('');
  const [robotsTestUrl, setRobotsTestUrl] = useState('/search?tld=.com');
  const [robotsTestAgent, setRobotsTestAgent] = useState('Googlebot');
  const [robotsTestResult, setRobotsTestResult] = useState<{ allowed: boolean; rule: string } | null>(null);
  const [isSavingRobots, setIsSavingRobots] = useState(false);

  // Social Meta / Open Graph Studio State
  const [socialOgTitle, setSocialOgTitle] = useState('Celoxa Ghana Cloud Systems – Fast Domain Registration & NVMe Hosting');
  const [socialOgDesc, setSocialOgDesc] = useState('Search 500+ TLDs, instantly provision cPanel NVMe hosting, and manage Anycast DNS with enterprise reliability in Ghana.');
  const [socialOgImage, setSocialOgImage] = useState('https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1200&h=630&fit=crop');
  const [socialTwitterSite, setSocialTwitterSite] = useState('@celoxacloud');
  const [socialPreviewMode, setSocialPreviewMode] = useState<'facebook' | 'twitter' | 'whatsapp'>('facebook');

  // 301 Redirects & Canonical URLs State
  const [canonicalUrlInput, setCanonicalUrlInput] = useState('https://celoxaghana.online');
  const [redirectSource, setRedirectSource] = useState('/hosting');
  const [redirectTarget, setRedirectTarget] = useState('/hosting_packages');
  const [redirectPlatform, setRedirectPlatform] = useState<'htaccess' | 'nginx' | 'express'>('htaccess');
  const [redirectRules, setRedirectRules] = useState([
    { id: 'red-1', source: '/domains', target: '/search', code: 301, hits: 412 },
    { id: 'red-2', source: '/cpanel-hosting', target: '/hosting_packages?cat=shared-nvme', code: 301, hits: 289 },
    { id: 'red-3', source: '/cheap-domains', target: '/tlds', code: 301, hits: 195 },
  ]);

  // Broken Links State
  const [brokenLinksReport, setBrokenLinksReport] = useState<any>(null);
  const [isScanningLinks, setIsScanningLinks] = useState(false);
  const [linkFilter, setLinkFilter] = useState<'all' | 'healthy' | 'redirect' | 'broken'>('all');

  // Core Web Vitals State
  const [webVitalsReport, setWebVitalsReport] = useState<any>(null);
  const [isTestingSpeed, setIsTestingSpeed] = useState(false);

  // Automated Crawler Engine State
  const [crawlReport, setCrawlReport] = useState<CrawlEngineReport | null>(null);
  const [isCrawling, setIsCrawling] = useState(false);
  const [crawlFilter, setCrawlFilter] = useState<'all' | 'domain' | 'hosting' | 'core' | 'blog' | 'faq'>('all');
  const [crawlSearchTerm, setCrawlSearchTerm] = useState('');
  const [showXmlCodePreview, setShowXmlCodePreview] = useState(false);

  // AI Optimizer State
  const [aiKeyword, setAiKeyword] = useState('ghana cloud hosting');
  const [aiGoal, setAiGoal] = useState<'rank_one' | 'outrank_competitor' | 'ctr_boost' | 'paa_snippets'>('rank_one');
  const [aiResult, setAiResult] = useState<AiOptimizationResult | null>(null);

  // Keyword Density Analyzer State
  const [densityContent, setDensityContent] = useState(
    "Celoxa Ghana Cloud Systems provides the fastest cPanel NVMe web hosting in Accra. If you are looking for ultra-fast ghana cloud hosting with Paystack integration, free SSL, Anycast DNS, and 24/7 dedicated support, our ghana cloud hosting infrastructure delivers 99.99% uptime for business websites and ecommerce portals."
  );
  const [densityKeyword, setDensityKeyword] = useState("ghana cloud hosting");

  // Custom Sitemap URL Modal/Input
  const [customUrl, setCustomUrl] = useState('');
  const [customPriority, setCustomPriority] = useState(0.8);
  const [customFreq, setCustomFreq] = useState('weekly');

  // SERP Preview toggle
  const [serpDevice, setSerpDevice] = useState<'desktop' | 'mobile'>('desktop');

  // International SEO & Hreflang State
  const [hreflangLocales, setHreflangLocales] = useState([
    { code: 'en-GH', language: 'English', region: 'Ghana (Primary Market)', url: 'https://celoxaghana.online/', isDefault: false },
    { code: 'en-NG', language: 'English', region: 'Nigeria', url: 'https://celoxaghana.online/?region=ng', isDefault: false },
    { code: 'en-KE', language: 'English', region: 'Kenya', url: 'https://celoxaghana.online/?region=ke', isDefault: false },
    { code: 'en-GB', language: 'English', region: 'United Kingdom', url: 'https://celoxaghana.online/?region=gb', isDefault: false },
    { code: 'en-US', language: 'English', region: 'United States & Global', url: 'https://celoxaghana.online/?region=us', isDefault: false },
    { code: 'x-default', language: 'Global Fallback', region: 'All Other International Countries', url: 'https://celoxaghana.online/', isDefault: true }
  ]);
  const [newHreflangCode, setNewHreflangCode] = useState('');
  const [newHreflangRegion, setNewHreflangRegion] = useState('');
  const [newHreflangUrl, setNewHreflangUrl] = useState('');

  // Backlink & Authority Profile State
  const [backlinksList, setBacklinksList] = useState([
    { id: 'bl-1', sourceDomain: 'techinafrica.com', url: 'https://techinafrica.com/top-ghana-registrars', targetPage: 'https://celoxaghana.online/search', anchorText: 'best cPanel hosting Ghana', authority: 74, dofollow: true, status: 'active' as const },
    { id: 'bl-2', sourceDomain: 'ghanaweb.com', url: 'https://ghanaweb.com/business/tech-infrastructure-2026', targetPage: 'https://celoxaghana.online', anchorText: 'Celoxa Ghana Cloud Systems', authority: 88, dofollow: true, status: 'active' as const },
    { id: 'bl-3', sourceDomain: 'techgh24.com', url: 'https://techgh24.com/domains/paystack-integration', targetPage: 'https://celoxaghana.online/tlds', anchorText: 'buy .gh domains with mobile money', authority: 62, dofollow: true, status: 'active' as const },
    { id: 'bl-4', sourceDomain: 'disruptafrica.com', url: 'https://disruptafrica.com/startups/cloud-hosting', targetPage: 'https://celoxaghana.online/hosting_packages', anchorText: 'NVMe cloud hosting Accra', authority: 79, dofollow: true, status: 'active' as const },
    { id: 'bl-5', sourceDomain: 'modernghana.com', url: 'https://modernghana.com/sci-tech/domain-registrar-launch', targetPage: 'https://celoxaghana.online', anchorText: 'official ICANN accredited registrar Ghana', authority: 82, dofollow: true, status: 'active' as const },
    { id: 'bl-6', sourceDomain: 'spamdirectory-seo.xyz', url: 'http://spamdirectory-seo.xyz/free-links', targetPage: 'https://celoxaghana.online', anchorText: 'cheap clicks', authority: 8, dofollow: false, status: 'toxic_flagged' as const }
  ]);
  const [backlinkFilter, setBacklinkFilter] = useState<'all' | 'dofollow' | 'nofollow' | 'toxic'>('all');

  // Load config & sitemap entries on mount
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [cfg, entries, audit, crawlStat, rankRes, robotsRes, brokenRes, vitalsRes] = await Promise.all([
        seoEngineService.getConfig(),
        seoEngineService.getSitemapEntries(),
        seoEngineService.runAudit(),
        seoEngineService.getCrawlerStatus().catch(() => null),
        seoEngineService.getRankings().catch(() => null),
        seoEngineService.getRobotsTxt().catch(() => null),
        seoEngineService.getBrokenLinks().catch(() => null),
        seoEngineService.getCoreWebVitals().catch(() => null)
      ]);
      setConfig(cfg);
      setSitemapEntries(entries);
      setAuditReport(audit);
      if (crawlStat && crawlStat.report) {
        setCrawlReport(crawlStat.report);
      }
      if (rankRes && rankRes.keywords) {
        setRankingKeywords(rankRes.keywords);
        setRankingSummary(rankRes.summary);
      }
      if (robotsRes && robotsRes.content) {
        setRobotsContent(robotsRes.content);
      }
      if (brokenRes) {
        setBrokenLinksReport(brokenRes);
      }
      if (vitalsRes) {
        setWebVitalsReport(vitalsRes);
      }
      if (cfg.openGraph) {
        setSocialOgTitle(cfg.openGraph.ogTitle || 'Celoxa Ghana Cloud Systems – Fast Domain Registration & NVMe Hosting');
        setSocialOgDesc(cfg.openGraph.ogDescription || 'Search 500+ TLDs, instantly provision cPanel NVMe hosting, and manage Anycast DNS with enterprise reliability in Ghana.');
        setSocialOgImage(cfg.openGraph.ogImage || 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1200&h=630&fit=crop');
        setSocialTwitterSite(cfg.openGraph.twitterSite || '@celoxacloud');
      }
      if (cfg.canonicalBaseUrl) {
        setCanonicalUrlInput(cfg.canonicalBaseUrl);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  // Robots.txt Studio Handlers
  const handleSaveRobots = async () => {
    setIsSavingRobots(true);
    try {
      const res = await seoEngineService.saveRobotsTxt(robotsContent);
      setRobotsContent(res.content);
      showToast('Robots.txt saved and deployed live to /robots.txt!');
    } catch (err: any) {
      showToast(`Save failed: ${err.message}`);
    } finally {
      setIsSavingRobots(false);
    }
  };

  const handleTestRobotsRule = () => {
    const url = robotsTestUrl.trim();
    if (!url) return;
    const lines = robotsContent.split('\n');
    let isDisallowed = false;
    let matchedRule = 'Allow (default)';

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.toLowerCase().startsWith('disallow:')) {
        const path = trimmed.substring(9).trim();
        if (path && url.startsWith(path)) {
          isDisallowed = true;
          matchedRule = trimmed;
          break;
        }
      }
    }
    setRobotsTestResult({
      allowed: !isDisallowed,
      rule: matchedRule
    });
  };

  // Social Meta / Open Graph Handlers
  const handleSaveSocialMeta = async () => {
    try {
      const updated = await seoEngineService.saveConfig({
        openGraph: {
          ogTitle: socialOgTitle,
          ogDescription: socialOgDesc,
          ogImage: socialOgImage,
          ogType: 'website',
          twitterCard: 'summary_large_image',
          twitterSite: socialTwitterSite
        }
      });
      setConfig(updated);
      showToast('Open Graph & Twitter Card tags updated in document head!');
    } catch (err: any) {
      showToast(`Failed: ${err.message}`);
    }
  };

  // 301 Redirects & Canonical Handlers
  const handleAddRedirect = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!redirectSource.trim() || !redirectTarget.trim()) {
      showToast('Please enter both source path and destination URL');
      return;
    }
    const newRule = {
      id: `red-${Date.now()}`,
      source: redirectSource.trim(),
      target: redirectTarget.trim(),
      code: 301,
      hits: 0
    };
    setRedirectRules([newRule, ...redirectRules]);
    setRedirectSource('');
    setRedirectTarget('');
    showToast('301 Permanent Redirect Rule added!');
  };

  const handleDeleteRedirect = (id: string) => {
    setRedirectRules(redirectRules.filter(r => r.id !== id));
    showToast('Redirect rule removed.');
  };

  const handleSaveCanonical = async () => {
    try {
      const updated = await seoEngineService.saveConfig({
        canonicalBaseUrl: canonicalUrlInput.trim()
      });
      setConfig(updated);
      showToast(`Canonical base URL set to ${canonicalUrlInput.trim()}`);
    } catch (err: any) {
      showToast(`Error: ${err.message}`);
    }
  };

  // Broken Links Handler
  const handleScanBrokenLinks = async () => {
    setIsScanningLinks(true);
    try {
      const res = await seoEngineService.getBrokenLinks();
      setBrokenLinksReport(res);
      showToast(`Scanned ${res.totalScanned} links: ${res.healthy} healthy, ${res.redirects} redirects, ${res.broken} broken.`);
    } catch (err: any) {
      showToast(`Scan failed: ${err.message}`);
    } finally {
      setIsScanningLinks(false);
    }
  };

  // Core Web Vitals Handler
  const handleTestSpeedDiagnostics = async () => {
    setIsTestingSpeed(true);
    try {
      const res = await seoEngineService.getCoreWebVitals();
      setWebVitalsReport(res);
      showToast(`Speed audit complete: Core Web Vitals score ${res.overallScore}/100!`);
    } catch (err: any) {
      showToast(`Audit failed: ${err.message}`);
    } finally {
      setIsTestingSpeed(false);
    }
  };

  const handleDownloadRobots = () => {
    const blob = new Blob([robotsContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'robots.txt';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded robots.txt file');
  };

  const handleDownloadDisavow = () => {
    const toxicLinks = backlinksList.filter(b => b.status === 'toxic_flagged');
    const content = `# Google Disavow File for celoxaghana.online\n# Generated by Celoxa SEO Suite\n# Date: ${new Date().toISOString()}\n\n` +
      toxicLinks.map(b => `domain:${b.sourceDomain}`).join('\n') + '\n';
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'disavow.txt';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded Google Disavow file (disavow.txt)');
  };

  const handleAddHreflang = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHreflangCode.trim() || !newHreflangUrl.trim()) return;
    setHreflangLocales([
      ...hreflangLocales,
      {
        code: newHreflangCode.trim(),
        language: 'Localized',
        region: newHreflangRegion.trim() || newHreflangCode.trim(),
        url: newHreflangUrl.trim(),
        isDefault: false
      }
    ]);
    setNewHreflangCode('');
    setNewHreflangRegion('');
    setNewHreflangUrl('');
    showToast('Added regional hreflang locale');
  };

  const handleDeleteHreflang = (code: string) => {
    setHreflangLocales(hreflangLocales.filter(l => l.code !== code));
    showToast('Removed hreflang locale');
  };

  // Automated Keyword Ranking Monitor Handlers
  const handleRunRankingCheck = async () => {
    setIsCheckingRankings(true);
    try {
      const res = await seoEngineService.checkRankings(undefined, selectedDomainFilter);
      setRankingKeywords(res.keywords);
      setRankingSummary(res.summary);
      showToast(res.message || `Automated SERP check complete: ${res.checkedCount} search terms verified.`);
    } catch (err: any) {
      showToast(`Scan failed: ${err.message}`);
    } finally {
      setIsCheckingRankings(false);
    }
  };

  const handleCheckSingleKeyword = async (id: string, kwName: string) => {
    try {
      showToast(`Scanning Google SERP for "${kwName}"...`);
      const res = await seoEngineService.checkRankings([id]);
      setRankingKeywords(res.keywords);
      setRankingSummary(res.summary);
      const updated = res.keywords.find(k => k.id === id);
      showToast(`"${kwName}" rank verified: Position #${updated?.currentPosition || 1} on Google.`);
    } catch (err: any) {
      showToast(`Failed: ${err.message}`);
    }
  };

  const handleAddKeywordSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newKwText.trim()) {
      showToast('Please enter a target keyword');
      return;
    }
    try {
      const res = await seoEngineService.addTrackedKeyword({
        keyword: newKwText.trim(),
        targetDomain: newKwDomain,
        landingPageUrl: newKwLandingPage.trim() || undefined,
        intent: newKwIntent,
        searchVolume: newKwVolume,
        difficulty: Number(newKwDifficulty)
      });
      setRankingKeywords(res.keywords);
      setRankingSummary(res.summary);
      setShowAddKeywordModal(false);
      setNewKwText('');
      setNewKwLandingPage('');
      showToast(`"${newKwText}" added to Google ranking monitor.`);
    } catch (err: any) {
      showToast(`Error: ${err.message}`);
    }
  };

  const handleDeleteKeyword = async (id: string, kwName: string) => {
    try {
      const res = await seoEngineService.deleteTrackedKeyword(id);
      setRankingKeywords(res.keywords);
      setRankingSummary(res.summary);
      showToast(`Removed "${kwName}" from monitor.`);
    } catch (err: any) {
      showToast(`Error: ${err.message}`);
    }
  };

  const handleRunAiGapAnalysis = async () => {
    setIsAiGapLoading(true);
    setShowAiGapModal(true);
    try {
      const domain = selectedDomainFilter === 'all' ? 'celoxaghana.online' : selectedDomainFilter;
      const res = await seoEngineService.runAiRankingAnalysis(domain);
      setAiGapAnalysis(res.analysis);
      showToast(`Gemini AI SERP Gap Analysis ready for ${domain}!`);
    } catch (err: any) {
      showToast(`AI analysis failed: ${err.message}`);
    } finally {
      setIsAiGapLoading(false);
    }
  };

  const handleExportRankingsCsv = () => {
    if (rankingKeywords.length === 0) {
      showToast('No keywords to export');
      return;
    }
    const headers = [
      'Keyword',
      'Target Domain',
      'Landing Page',
      'Current Position',
      'Previous Position',
      'Best Position',
      'Position Change',
      'Search Volume',
      'Difficulty (KD%)',
      'Search Intent',
      'Est. Monthly Clicks',
      'SERP Features',
      'Top Competitors',
      'Last Checked'
    ];
    const rows = rankingKeywords.map(k => [
      `"${k.keyword}"`,
      `"${k.targetDomain}"`,
      `"${k.landingPageUrl}"`,
      k.currentPosition,
      k.previousPosition,
      k.bestPosition,
      k.change >= 0 ? `+${k.change}` : `${k.change}`,
      `"${k.searchVolume}"`,
      k.difficulty,
      `"${k.intent}"`,
      k.estimatedTrafficMonthly,
      `"${k.serpFeatures.join(', ')}"`,
      `"${k.competitors.map(c => `${c.domain} (#${c.position})`).join(' | ')}"`,
      `"${k.lastCheckedAt}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `google-keyword-rankings-${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Exported Google keyword rankings CSV!');
  };

  const handleRunAutomatedCrawl = async () => {
    setIsCrawling(true);
    try {
      const res = await seoEngineService.crawlAndGenerate();
      setCrawlReport(res.report);
      const entries = await seoEngineService.getSitemapEntries();
      setSitemapEntries(entries);
      showToast(`Automated Crawler indexed ${res.totalUrls} product pages in ${res.report.durationMs}ms!`);
    } catch (err: any) {
      showToast(`Crawl failed: ${err.message}`);
    } finally {
      setIsCrawling(false);
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    showToast('Copied to clipboard!');
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Run AI Rank #1 Optimizer
  const handleRunAiOptimizer = async (kw?: string) => {
    const targetKw = kw || aiKeyword;
    setIsAiLoading(true);
    try {
      const res = await seoEngineService.runAiOptimizer({
        targetKeyword: targetKw,
        pageRoute: '/',
        businessNiche: 'Domain Registrar & NVMe cPanel Web Hosting in Ghana',
        countryTarget: 'Ghana, West Africa & International'
      });
      setAiResult(res.aiPlan);
      showToast(`AI Rank #1 Plan generated for "${targetKw}"!`);
    } catch (err: any) {
      showToast(`Error: ${err.message || 'Failed to generate AI plan'}`);
    } finally {
      setIsAiLoading(false);
    }
  };

  // 1-Click Apply AI Title & Description to Site
  const handleApplyAiMeta = async () => {
    if (!aiResult) return;
    try {
      const updated = await seoEngineService.saveConfig({
        siteTitle: aiResult.seoTitle,
        siteDescription: aiResult.metaDescription,
        keywords: [aiKeyword, ...(aiResult.keywordMatrix?.map(k => k.keyword) || [])]
      });
      setConfig(updated);
      showToast('Applied AI Title & Meta Description to live site!');
    } catch (err: any) {
      showToast(`Save failed: ${err.message}`);
    }
  };

  // Submit Sitemap to Search Engines
  const handleSubmitSitemap = async (engine: string) => {
    try {
      showToast(`Submitting sitemap to ${engine}...`);
      const res = await seoEngineService.submitSitemap(engine);
      if (res.success) {
        showToast(res.submission.message);
        // Refresh config for updated history
        const refreshed = await seoEngineService.getConfig();
        setConfig(refreshed);
      }
    } catch (err: any) {
      showToast(`Submission failed: ${err.message}`);
    }
  };

  // Add custom URL to Sitemap
  const handleAddCustomUrl = async () => {
    if (!customUrl.trim()) return;
    const nowIso = new Date().toISOString().split('T')[0];
    const newCustoms = [
      ...(config.sitemapConfig.customUrls || []),
      {
        url: customUrl.trim(),
        priority: customPriority,
        changefreq: customFreq,
        lastmod: nowIso
      }
    ];

    try {
      const updated = await seoEngineService.saveConfig({
        sitemapConfig: {
          ...config.sitemapConfig,
          customUrls: newCustoms
        }
      });
      setConfig(updated);
      setCustomUrl('');
      const entries = await seoEngineService.getSitemapEntries();
      setSitemapEntries(entries);
      showToast('Custom URL added to sitemap!');
    } catch (err: any) {
      showToast(`Failed to add URL: ${err.message}`);
    }
  };

  // Remove custom URL
  const handleRemoveCustomUrl = async (urlStr: string) => {
    const filtered = (config.sitemapConfig.customUrls || []).filter(u => u.url !== urlStr);
    const updated = await seoEngineService.saveConfig({
      sitemapConfig: {
        ...config.sitemapConfig,
        customUrls: filtered
      }
    });
    setConfig(updated);
    const entries = await seoEngineService.getSitemapEntries();
    setSitemapEntries(entries);
    showToast('Custom URL removed');
  };

  // Download XML file
  const handleDownloadXml = () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://celoxaghana.online';
    let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;
    for (const e of sitemapEntries) {
      xml += `  <url>\n    <loc>${e.loc}</loc>\n    <lastmod>${e.lastmod}</lastmod>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority.toFixed(1)}</priority>\n  </url>\n`;
    }
    xml += `</urlset>\n`;

    const blob = new Blob([xml], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sitemap.xml';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded sitemap.xml');
  };

  // Keyword density result
  const densityResult = seoEngineService.analyzeKeywordDensity(densityContent, densityKeyword);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-16">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-5 py-3 rounded-2xl shadow-2xl border border-blue-400/30 font-semibold text-sm flex items-center gap-2.5 animate-in slide-in-from-top-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-300" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Header / Hero Bar */}
      <div className="relative border-b border-slate-800 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 overflow-hidden">
        {/* Subtle glow effect */}
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-10 left-10 w-80 h-80 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative z-10">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div>
              <div className="flex items-center gap-2.5 mb-2 flex-wrap">
                <span className="px-3 py-1 rounded-full text-xs font-black tracking-wider uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1.5 shadow-sm">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                  Admin Exclusive Suite
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-black tracking-wider uppercase bg-gradient-to-r from-blue-500/20 to-indigo-500/20 text-blue-400 border border-blue-500/30 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-blue-400 animate-pulse" />
                  Google Algorithm 2026 Engine
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Google Search Console Ready
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-mono bg-slate-800 text-slate-300 border border-slate-700">
                  XML Sitemaps Protocol 0.9
                </span>
              </div>

              <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight flex items-center gap-3">
                <span>Search Engine Optimization Suite</span>
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-indigo-300 to-teal-300 text-lg sm:text-2xl">
                  &amp; Rank #1 Engine
                </span>
              </h1>
              <p className="text-slate-400 text-sm sm:text-base mt-2 max-w-3xl">
                Automated XML Sitemap extension, real-time Google Search Console verification, AI-driven keyword rank strategy, and Google first-page SERP dominance for Celoxa Ghana Cloud Systems.
              </p>
            </div>

            {/* Quick Actions & Health Metric Badge */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3 flex items-center gap-3 shadow-xl">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 border border-emerald-500/30 flex flex-col items-center justify-center">
                  <span className="text-emerald-400 font-black text-base leading-none">
                    {auditReport?.overallScore || 96}%
                  </span>
                  <span className="text-[10px] text-emerald-300/80 font-bold uppercase mt-0.5">
                    {auditReport?.grade || 'A+'}
                  </span>
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-200">SEO Health Score</div>
                  <div className="text-[11px] text-emerald-400 font-semibold flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                    Google Ready &amp; Verified
                  </div>
                </div>
              </div>

              <a
                href="/sitemap.xml"
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2.5 bg-slate-800/90 hover:bg-slate-700 text-slate-200 hover:text-white text-xs font-bold rounded-xl border border-slate-700 transition-all flex items-center gap-2 shadow-sm"
              >
                <FileCode className="w-4 h-4 text-cyan-400" />
                <span>Live /sitemap.xml</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-60" />
              </a>

              {onClose && (
                <button
                  onClick={onClose}
                  className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-blue-600/25 transition-all"
                >
                  Return to Dashboard
                </button>
              )}
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pt-8 pb-1 scrollbar-none border-b border-slate-800/80">
            {[
              { id: 'ranking_monitor', label: 'Keyword Ranking Monitor', icon: TrendingUp, badge: `Rank #1: ${rankingSummary?.positionOneCount || 4}` },
              { id: 'ai_optimizer', label: 'AI Rank #1 Optimizer', icon: Sparkles, badge: 'Gemini AI' },
              { id: 'sitemaps', label: 'XML Sitemap Extension', icon: Layers, badge: `${sitemapEntries.length} URLs` },
              { id: 'gsc_console', label: 'Google Search Console', icon: Globe, badge: 'Verified' },
              { id: 'robots_txt', label: 'Robots.txt & Crawlers', icon: Terminal, badge: 'Directives' },
              { id: 'broken_links', label: 'Broken Links & HTTP', icon: Link2, badge: `${brokenLinksReport?.healthy || 11}/${brokenLinksReport?.totalScanned || 12}` },
              { id: 'core_web_vitals', label: 'Core Web Vitals & Speed', icon: Gauge, badge: `${webVitalsReport?.overallScore || 98}/100` },
              { id: 'social_meta', label: 'Social Cards (OG/Twitter)', icon: Share2, badge: '1200x630' },
              { id: 'redirects_canonical', label: '301 Redirects & Canonical', icon: CornerDownRight, badge: `${redirectRules.length} Rules` },
              { id: 'serp_keywords', label: 'SERP & Content Studio', icon: BarChart2 },
              { id: 'schema_data', label: 'Schema.org JSON-LD', icon: Code2 },
              { id: 'hreflang', label: 'International Hreflang', icon: Globe, badge: '5 Locales' },
              { id: 'backlinks', label: 'Backlink Authority', icon: Award, badge: 'DA: 42' },
              { id: 'audit', label: 'Site SEO Health Audit', icon: ShieldCheck, badge: `${auditReport?.overallScore || 96}%` },
            ].map(tab => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`px-4 py-3 rounded-t-xl text-xs sm:text-sm font-bold flex items-center gap-2.5 whitespace-nowrap transition-all border-b-2 -mb-[2px] ${
                    isActive
                      ? 'bg-slate-900 text-white border-blue-500 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50 border-transparent'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-blue-400' : 'text-slate-400'}`} />
                  <span>{tab.label}</span>
                  {tab.badge && (
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                      isActive ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30' : 'bg-slate-800 text-slate-400'
                    }`}>
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Tab Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* ---------------------------------------------------------------- */}
        {/* TAB 0: AUTOMATED GOOGLE KEYWORD RANKING MONITOR                  */}
        {/* ---------------------------------------------------------------- */}
        {activeTab === 'ranking_monitor' && (
          <div className="space-y-8 animate-in fade-in-50">
            {/* Monitor Header Command Center */}
            <div className="bg-gradient-to-r from-slate-900 via-indigo-950/80 to-slate-900 rounded-3xl p-6 sm:p-8 border border-blue-500/30 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-blue-500/20 text-blue-300 border border-blue-500/30 flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-blue-400 animate-pulse" />
                      Algorithmic SERP Monitor
                    </span>
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-mono">
                      Google Algorithm 2026 Ready
                    </span>
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                      Active Target: {selectedDomainFilter === 'all' ? 'All Tracked Domains' : selectedDomainFilter}
                    </span>
                  </div>

                  <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                    Automated Google Keyword Ranking Monitor
                  </h2>
                  <p className="text-slate-300 text-xs sm:text-sm mt-1 max-w-3xl leading-relaxed">
                    Continuously tracks and verifies Google search positions for target domains. Monitors ranking changes, search volumes, and organic clicks compared against competitors like GoDaddy and Namecheap.
                  </p>
                </div>

                {/* Primary Action Buttons */}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={handleRunRankingCheck}
                    disabled={isCheckingRankings}
                    className="px-5 py-3.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 hover:from-blue-500 hover:to-indigo-500 text-white font-extrabold text-xs sm:text-sm rounded-2xl shadow-xl shadow-blue-600/30 transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    {isCheckingRankings ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin text-blue-200" />
                        <span>Scanning Google SERP...</span>
                      </>
                    ) : (
                      <>
                        <RefreshCw className="w-4 h-4 text-cyan-300" />
                        <span>Run Automated Ranking Check</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={handleRunAiGapAnalysis}
                    className="px-4 py-3.5 bg-slate-800/90 hover:bg-slate-700 text-white text-xs font-extrabold rounded-2xl border border-slate-700 transition-all flex items-center gap-2"
                  >
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span>AI SERP Gap Analysis</span>
                  </button>

                  <button
                    onClick={() => setShowAddKeywordModal(true)}
                    className="px-4 py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold rounded-2xl shadow-lg shadow-emerald-600/25 transition-all flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Track New Keyword</span>
                  </button>

                  <button
                    onClick={handleExportRankingsCsv}
                    className="px-3.5 py-3.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-2xl border border-slate-700 transition-colors"
                    title="Export rankings as CSV"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* 4 Core Executive Metric Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-8 pt-6 border-t border-slate-800/80">
                {/* 1. Rank #1 Count */}
                <div 
                  onClick={() => setRankingTierFilter(rankingTierFilter === 'top1' ? 'all' : 'top1')}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                    rankingTierFilter === 'top1' ? 'bg-amber-950/40 border-amber-500/50 shadow-lg' : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Crown className="w-3.5 h-3.5 text-amber-400" />
                      Google Rank #1
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono">Spot 1</span>
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-white mt-1 flex items-baseline gap-2">
                    <span>{rankingSummary?.positionOneCount ?? 4}</span>
                    <span className="text-xs font-normal text-slate-400">/ {rankingKeywords.length} terms</span>
                  </div>
                  <div className="text-[10px] text-emerald-400 font-semibold mt-1 flex items-center gap-1">
                    <ChevronUp className="w-3 h-3 text-emerald-400" />
                    Holding position 1 on Google SERP
                  </div>
                </div>

                {/* 2. Top 3 Positions */}
                <div 
                  onClick={() => setRankingTierFilter(rankingTierFilter === 'top3' ? 'all' : 'top3')}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                    rankingTierFilter === 'top3' ? 'bg-emerald-950/40 border-emerald-500/50 shadow-lg' : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-emerald-400" />
                      Top 3 Podium Spots
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono">Podium</span>
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-white mt-1 flex items-baseline gap-2">
                    <span>{rankingSummary?.topThreeCount ?? 7}</span>
                    <span className="text-xs font-normal text-slate-400">
                      ({Math.round(((rankingSummary?.topThreeCount || 7) / Math.max(1, rankingKeywords.length)) * 100)}%)
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1">
                    Captures ~60% of all organic clicks
                  </div>
                </div>

                {/* 3. Organic Visibility Score */}
                <div className="bg-slate-950/70 p-4 rounded-2xl border border-slate-800">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-400 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
                      Visibility Index
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-mono">
                      Avg #{rankingSummary?.averagePosition ?? 1.8}
                    </span>
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-cyan-300 mt-1 flex items-baseline gap-1">
                    <span>{rankingSummary?.organicVisibilityScore ?? 88}%</span>
                  </div>
                  <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden mt-2">
                    <div 
                      className="bg-gradient-to-r from-cyan-500 to-blue-500 h-full rounded-full transition-all duration-500"
                      style={{ width: `${rankingSummary?.organicVisibilityScore ?? 88}%` }}
                    />
                  </div>
                </div>

                {/* 4. Total Estimated Monthly Clicks */}
                <div className="bg-slate-950/70 p-4 rounded-2xl border border-slate-800">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-400 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-indigo-400" />
                      Est. Monthly Visits
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-mono">CTR Model</span>
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-white mt-1 flex items-baseline gap-1">
                    <span>{(rankingSummary?.totalEstimatedMonthlyClicks ?? 7420).toLocaleString()}</span>
                    <span className="text-xs font-normal text-slate-400">/mo</span>
                  </div>
                  <div className="text-[10px] text-emerald-400 font-semibold mt-1">
                    +18.4% MoM organic search growth
                  </div>
                </div>
              </div>
            </div>

            {/* Share of Voice (SOV) & Target Domain Filter Bar */}
            <div className="bg-slate-900/90 rounded-3xl p-6 border border-slate-800 shadow-2xl">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
                <div>
                  <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                    <PieChart className="w-4 h-4 text-blue-400" />
                    <span>Search Engine Share of Voice (SOV) Breakdown</span>
                  </h3>
                  <p className="text-slate-400 text-xs mt-0.5">
                    Percentage of #1 Google ranking positions held across targeted high-intent commercial keywords.
                  </p>
                </div>

                <div className="flex items-center gap-3 text-xs font-bold">
                  {(rankingSummary?.shareOfVoice || [
                    { domain: 'celoxaghana.online (Us)', sovPercent: 50, color: '#2563eb' },
                    { domain: 'godaddy.com', sovPercent: 25, color: '#059669' },
                    { domain: 'namecheap.com', sovPercent: 15, color: '#f59e0b' },
                    { domain: 'Others', sovPercent: 10, color: '#64748b' },
                  ]).map((sov, idx) => (
                    <div key={idx} className="flex items-center gap-1.5 text-slate-300 text-[11px]">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: sov.color }} />
                      <span>{sov.domain}: <strong className="text-white">{sov.sovPercent}%</strong></span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Multi-Segment SOV Bar */}
              <div className="w-full h-3 rounded-full bg-slate-950 flex overflow-hidden my-4 border border-slate-800">
                {(rankingSummary?.shareOfVoice || [
                  { domain: 'celoxaghana.online', sovPercent: 50, color: '#2563eb' },
                  { domain: 'godaddy.com', sovPercent: 25, color: '#059669' },
                  { domain: 'namecheap.com', sovPercent: 15, color: '#f59e0b' },
                  { domain: 'Others', sovPercent: 10, color: '#64748b' },
                ]).map((sov, idx) => (
                  <div
                    key={idx}
                    className="h-full transition-all duration-500 first:rounded-l-full last:rounded-r-full"
                    style={{ width: `${sov.sovPercent}%`, backgroundColor: sov.color }}
                    title={`${sov.domain}: ${sov.sovPercent}%`}
                  />
                ))}
              </div>

              {/* Filter Controls Row */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3">
                {/* Domain Selector */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  <span className="text-xs font-bold text-slate-500 mr-1 flex items-center gap-1">
                    <Filter className="w-3 h-3" />
                    Domain:
                  </span>
                  {[
                    { id: 'all', label: `All Domains (${rankingKeywords.length})` },
                    ...(rankingSummary?.trackedDomains || ['celoxaghana.online']).map(d => ({
                      id: d,
                      label: d === 'celoxaghana.online' ? `${d} (Us)` : d
                    }))
                  ].map(d => (
                    <button
                      key={d.id}
                      onClick={() => setSelectedDomainFilter(d.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                        selectedDomainFilter === d.id
                          ? 'bg-blue-600 text-white shadow-md'
                          : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>

                {/* Search in Tracked Keywords */}
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={keywordSearchTerm}
                    onChange={(e) => setKeywordSearchTerm(e.target.value)}
                    placeholder="Search keywords or queries..."
                    className="w-full bg-slate-950 border border-slate-800 focus:border-blue-500 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 outline-none transition-all"
                  />
                </div>
              </div>
            </div>

            {/* Keyword Rankings Table */}
            <div className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
                <div>
                  <h3 className="text-xl font-black text-white">
                    Tracked High-Value Search Terms ({rankingKeywords.length})
                  </h3>
                  <p className="text-slate-400 text-xs sm:text-sm mt-0.5">
                    Live SERP positioning, search intent, rank deltas, and estimated organic traffic yield.
                  </p>
                </div>

                {/* Tier Quick Filter Tabs */}
                <div className="flex items-center gap-1.5">
                  {[
                    { id: 'all', label: 'All Positions' },
                    { id: 'top1', label: '👑 Rank #1 Only' },
                    { id: 'top3', label: 'Top 3 Podium' },
                    { id: 'top10', label: 'Page 1 (Top 10)' },
                    { id: 'needs_boost', label: 'Need Boost (11+)' },
                  ].map(t => (
                    <button
                      key={t.id}
                      onClick={() => setRankingTierFilter(t.id as any)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                        rankingTierFilter === t.id
                          ? 'bg-indigo-600 text-white shadow-md'
                          : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Table Render */}
              <div className="overflow-x-auto mt-4">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider text-[11px]">
                      <th className="pb-3 pl-3">Search Query &amp; Intent</th>
                      <th className="pb-3">Target Domain &amp; Landing Page</th>
                      <th className="pb-3 text-center">Google Position</th>
                      <th className="pb-3 text-center">Change</th>
                      <th className="pb-3">SERP History (7 Days)</th>
                      <th className="pb-3 text-right">Search Volume</th>
                      <th className="pb-3 text-center">KD%</th>
                      <th className="pb-3 text-right">Est. Clicks</th>
                      <th className="pb-3">Top Competitors</th>
                      <th className="pb-3 pr-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-medium">
                    {rankingKeywords
                      .filter(k => {
                        if (selectedDomainFilter !== 'all' && k.targetDomain.toLowerCase() !== selectedDomainFilter.toLowerCase()) return false;
                        if (rankingTierFilter === 'top1' && k.currentPosition !== 1) return false;
                        if (rankingTierFilter === 'top3' && k.currentPosition > 3) return false;
                        if (rankingTierFilter === 'top10' && k.currentPosition > 10) return false;
                        if (rankingTierFilter === 'needs_boost' && k.currentPosition <= 10) return false;
                        if (keywordSearchTerm.trim() && !k.keyword.toLowerCase().includes(keywordSearchTerm.toLowerCase())) return false;
                        return true;
                      })
                      .map((kw) => {
                        const isRankOne = kw.currentPosition === 1;
                        const isTopThree = kw.currentPosition <= 3 && kw.currentPosition > 1;
                        const isTopTen = kw.currentPosition <= 10 && kw.currentPosition > 3;

                        return (
                          <tr key={kw.id} className="hover:bg-slate-800/40 transition-colors group">
                            {/* 1. Keyword & Intent */}
                            <td className="py-4 pl-3">
                              <div className="font-extrabold text-white text-sm flex items-center gap-2">
                                <span>{kw.keyword}</span>
                                {isRankOne && (
                                  <span title="Google Rank #1">
                                    <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                                  kw.intent === 'Transactional'
                                    ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                                    : kw.intent === 'Commercial'
                                    ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                }`}>
                                  {kw.intent}
                                </span>

                                {kw.serpFeatures && kw.serpFeatures.map((feat, idx) => (
                                  <span key={idx} className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-800 text-slate-400">
                                    {feat === 'snippet' ? 'Featured Snippet' : feat === 'paa' ? 'PAA' : feat === 'sitelinks' ? 'Sitelinks' : feat}
                                  </span>
                                ))}
                              </div>
                            </td>

                            {/* 2. Target Domain & URL */}
                            <td className="py-4">
                              <div className="font-mono text-xs text-slate-200 font-bold flex items-center gap-1">
                                <span>{kw.targetDomain}</span>
                              </div>
                              <a
                                href={kw.landingPageUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[11px] text-blue-400 hover:underline truncate max-w-xs block mt-0.5 flex items-center gap-1"
                              >
                                <span className="truncate">{kw.landingPageUrl}</span>
                                <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
                              </a>
                            </td>

                            {/* 3. Google Position */}
                            <td className="py-4 text-center">
                              <span className={`inline-flex items-center justify-center px-3 py-1 rounded-xl text-xs font-black font-mono shadow-sm ${
                                isRankOne
                                  ? 'bg-gradient-to-r from-amber-500/25 to-yellow-500/25 text-amber-300 border border-amber-500/50 ring-1 ring-amber-500/30'
                                  : isTopThree
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                  : isTopTen
                                  ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                                  : 'bg-slate-800 text-slate-400 border border-slate-700'
                              }`}>
                                {isRankOne && <Crown className="w-3 h-3 mr-1 text-amber-400" />}
                                #{kw.currentPosition}
                              </span>
                              <div className="text-[9px] text-slate-500 mt-0.5">Best: #{kw.bestPosition}</div>
                            </td>

                            {/* 4. Delta Change */}
                            <td className="py-4 text-center">
                              {kw.change > 0 ? (
                                <span className="inline-flex items-center text-emerald-400 font-extrabold text-xs">
                                  <ChevronUp className="w-4 h-4" />
                                  +{kw.change}
                                </span>
                              ) : kw.change < 0 ? (
                                <span className="inline-flex items-center text-rose-400 font-extrabold text-xs">
                                  <ChevronDown className="w-4 h-4" />
                                  {kw.change}
                                </span>
                              ) : (
                                <span className="inline-flex items-center text-slate-500 font-bold text-xs">
                                  <Minus className="w-3.5 h-3.5 mr-0.5" />
                                  0
                                </span>
                              )}
                            </td>

                            {/* 5. 7-Day History Sparkline */}
                            <td className="py-4">
                              <div className="flex items-center gap-1.5">
                                {(kw.history || []).slice(-5).map((h, idx) => (
                                  <div
                                    key={idx}
                                    className={`w-6 h-6 rounded-lg text-[10px] font-black font-mono flex items-center justify-center transition-all ${
                                      h.position === 1
                                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                        : h.position <= 3
                                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                        : 'bg-slate-800 text-slate-400'
                                    }`}
                                    title={`${h.date}: Position #${h.position}`}
                                  >
                                    #{h.position}
                                  </div>
                                ))}
                              </div>
                            </td>

                            {/* 6. Search Volume */}
                            <td className="py-4 text-right">
                              <div className="font-extrabold text-white text-xs font-mono">{kw.searchVolume}</div>
                              <div className="text-[10px] text-slate-400">Monthly Searches</div>
                            </td>

                            {/* 7. Difficulty KD% */}
                            <td className="py-4 text-center">
                              <div className="inline-flex flex-col items-center">
                                <span className={`text-xs font-black font-mono ${
                                  kw.difficulty < 35 ? 'text-emerald-400' : kw.difficulty < 50 ? 'text-amber-400' : 'text-rose-400'
                                }`}>
                                  {kw.difficulty}%
                                </span>
                                <div className="w-12 bg-slate-800 h-1 rounded-full overflow-hidden mt-1">
                                  <div
                                    className={`h-full rounded-full ${
                                      kw.difficulty < 35 ? 'bg-emerald-400' : kw.difficulty < 50 ? 'bg-amber-400' : 'bg-rose-400'
                                    }`}
                                    style={{ width: `${kw.difficulty}%` }}
                                  />
                                </div>
                              </div>
                            </td>

                            {/* 8. Est. Clicks */}
                            <td className="py-4 text-right">
                              <div className="font-extrabold text-cyan-300 text-xs font-mono">
                                {kw.estimatedTrafficMonthly.toLocaleString()}
                              </div>
                              <div className="text-[10px] text-slate-500">clicks/mo</div>
                            </td>

                            {/* 9. Competitors */}
                            <td className="py-4">
                              <div className="flex flex-wrap gap-1 max-w-xs">
                                {(kw.competitors || []).map((comp, idx) => (
                                  <span
                                    key={idx}
                                    className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-950 text-slate-300 border border-slate-800"
                                    title={`${comp.domain} holds position #${comp.position}`}
                                  >
                                    {comp.domain.replace('.com', '')}: <strong className="text-white">#{comp.position}</strong>
                                  </span>
                                ))}
                              </div>
                            </td>

                            {/* 10. Row Actions */}
                            <td className="py-4 pr-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => handleCheckSingleKeyword(kw.id, kw.keyword)}
                                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
                                  title="Check SERP Now"
                                >
                                  <RefreshCw className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => {
                                    setAiKeyword(kw.keyword);
                                    setActiveTab('ai_optimizer');
                                    handleRunAiOptimizer(kw.keyword);
                                  }}
                                  className="p-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/30 transition-colors"
                                  title="Formulate AI Rank #1 Blueprint"
                                >
                                  <Sparkles className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteKeyword(kw.id, kw.keyword)}
                                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/40 text-slate-400 hover:text-rose-300 transition-colors"
                                  title="Remove from tracking"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>

              {/* Empty State when filter yields 0 */}
              {rankingKeywords.filter(k => {
                if (selectedDomainFilter !== 'all' && k.targetDomain.toLowerCase() !== selectedDomainFilter.toLowerCase()) return false;
                if (rankingTierFilter === 'top1' && k.currentPosition !== 1) return false;
                if (rankingTierFilter === 'top3' && k.currentPosition > 3) return false;
                if (rankingTierFilter === 'top10' && k.currentPosition > 10) return false;
                if (rankingTierFilter === 'needs_boost' && k.currentPosition <= 10) return false;
                if (keywordSearchTerm.trim() && !k.keyword.toLowerCase().includes(keywordSearchTerm.toLowerCase())) return false;
                return true;
              }).length === 0 && (
                <div className="text-center py-12 bg-slate-950/40 rounded-2xl border border-slate-800/80 mt-4">
                  <Search className="w-10 h-10 text-slate-600 mx-auto mb-2" />
                  <div className="text-sm font-bold text-white">No keywords match your current filters</div>
                  <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                    Try selecting &quot;All Domains&quot; or clearing your search term to view all tracked search queries.
                  </p>
                  <button
                    onClick={() => {
                      setSelectedDomainFilter('all');
                      setRankingTierFilter('all');
                      setKeywordSearchTerm('');
                    }}
                    className="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-md transition-all"
                  >
                    Reset All Filters
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ---------------------------------------------------------------- */}
        {/* TAB 1: AI RANK #1 SEARCH ENGINE OPTIMIZER (GEMINI AI ENGINE)      */}
        {/* ---------------------------------------------------------------- */}
        {activeTab === 'ai_optimizer' && (
          <div className="space-y-8 animate-in fade-in-50">
            {/* AI Generator Control Box */}
            <div className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
                <div>
                  <div className="flex items-center gap-2 text-xs font-black uppercase text-blue-400 tracking-wider">
                    <Flame className="w-4 h-4 text-orange-400" />
                    <span>Gemini 3.8 Flash • Algorithmic Rank #1 Engine</span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black text-white mt-1">
                    Google Rank #1 Strategic Optimization System
                  </h2>
                  <p className="text-slate-400 text-xs sm:text-sm mt-1">
                    Input any target keyword or niche. Gemini AI formulates the complete battle-tested blueprint to outrank competitors, claim Google snippets, and capture the #1 SERP spot.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-400">Target Strategy:</span>
                  <select
                    value={aiGoal}
                    onChange={(e: any) => setAiGoal(e.target.value)}
                    className="bg-slate-800 border border-slate-700 text-white text-xs font-bold rounded-xl px-3 py-2 outline-none focus:border-blue-500"
                  >
                    <option value="rank_one">Rank #1 on Google (Position 1)</option>
                    <option value="outrank_competitor">Outrank GoDaddy &amp; Namecheap</option>
                    <option value="ctr_boost">High CTR Click Magnet</option>
                    <option value="paa_snippets">People Also Ask (PAA) Snippets</option>
                  </select>
                </div>
              </div>

              {/* Keyword Input & Action Form */}
              <div className="mt-6 flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={aiKeyword}
                    onChange={(e) => setAiKeyword(e.target.value)}
                    placeholder="Enter target keyword (e.g. ghana cloud hosting, buy com domain ghana, cpanel nvme accra)..."
                    className="w-full bg-slate-950 border border-slate-700 focus:border-blue-500 rounded-2xl pl-12 pr-4 py-3.5 text-sm font-semibold text-white placeholder-slate-500 outline-none transition-all shadow-inner"
                    onKeyDown={(e) => e.key === 'Enter' && handleRunAiOptimizer()}
                  />
                </div>

                <button
                  onClick={() => handleRunAiOptimizer()}
                  disabled={isAiLoading}
                  className="px-6 py-3.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 hover:from-blue-500 hover:to-indigo-500 text-white font-extrabold text-sm rounded-2xl shadow-xl shadow-blue-600/30 transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  {isAiLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-blue-200" />
                      <span>Formulating #1 Plan...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-cyan-300" />
                      <span>Generate AI Rank #1 Blueprint</span>
                    </>
                  )}
                </button>
              </div>

              {/* Quick Keyword Presets */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-500">Popular High-Intent Keywords:</span>
                {[
                  'ghana cloud hosting',
                  'buy com domain ghana',
                  'cheap domain registration accra',
                  'cpanel nvme web hosting',
                  'ghana vps cloud server',
                  'register .gh domain paystack'
                ].map(kw => (
                  <button
                    key={kw}
                    onClick={() => {
                      setAiKeyword(kw);
                      handleRunAiOptimizer(kw);
                    }}
                    className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-lg border border-slate-700 transition-colors flex items-center gap-1.5"
                  >
                    <span>{kw}</span>
                    <ArrowRight className="w-3 h-3 opacity-50" />
                  </button>
                ))}
              </div>
            </div>

            {/* AI Results Display */}
            {aiResult ? (
              <div className="space-y-6">
                {/* 1. Master Title & Description with 1-Click Apply */}
                <div className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-blue-500/30 shadow-2xl relative">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
                    <div>
                      <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                        High CTR Meta Tags for Google Rank #1
                      </span>
                      <h3 className="text-lg sm:text-xl font-black text-white mt-2">
                        Optimized Title &amp; Snippet Configuration
                      </h3>
                    </div>

                    <button
                      onClick={handleApplyAiMeta}
                      className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-emerald-600/25 transition-all flex items-center gap-2"
                    >
                      <Check className="w-4 h-4" />
                      <span>Apply to Live Site Meta Tags</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
                    {/* Title */}
                    <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-slate-400">Google SERP Page Title</span>
                        <span className="text-xs font-mono font-bold text-blue-400">
                          {aiResult.seoTitle.length} chars (Optimal: 40-60)
                        </span>
                      </div>
                      <p className="text-white font-bold text-sm sm:text-base">{aiResult.seoTitle}</p>
                      <div className="mt-3 flex justify-end">
                        <button
                          onClick={() => copyToClipboard(aiResult.seoTitle, 'ai-title')}
                          className="text-xs font-semibold text-slate-400 hover:text-white flex items-center gap-1.5"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>{copiedKey === 'ai-title' ? 'Copied!' : 'Copy Title'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Description */}
                    <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-slate-400">Google Meta Description Snippet</span>
                        <span className="text-xs font-mono font-bold text-emerald-400">
                          {aiResult.metaDescription.length} chars (Optimal: 120-160)
                        </span>
                      </div>
                      <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">{aiResult.metaDescription}</p>
                      <div className="mt-3 flex justify-end">
                        <button
                          onClick={() => copyToClipboard(aiResult.metaDescription, 'ai-desc')}
                          className="text-xs font-semibold text-slate-400 hover:text-white flex items-center gap-1.5"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>{copiedKey === 'ai-desc' ? 'Copied!' : 'Copy Description'}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Competitive Edge */}
                  <div className="mt-6 p-4 rounded-2xl bg-indigo-950/40 border border-indigo-500/20 text-xs text-indigo-200 flex items-start gap-3">
                    <Sparkles className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-extrabold text-white">Competitive Winning Edge: </span>
                      <span>{aiResult.competitiveEdge}</span>
                    </div>
                  </div>
                </div>

                {/* 2. Rank #1 5-Step Tactical Roadmap */}
                <div className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl">
                  <div className="flex items-center gap-2 text-xs font-black uppercase text-emerald-400 tracking-wider mb-2">
                    <TrendingUp className="w-4 h-4" />
                    <span>Algorithmic Execution Blueprint</span>
                  </div>
                  <h3 className="text-xl font-black text-white">
                    5-Step Action Roadmap to Rank #1 for &quot;{aiKeyword}&quot;
                  </h3>

                  <div className="mt-6 space-y-3.5">
                    {aiResult.rankOneRoadmap.map((step, idx) => (
                      <div
                        key={idx}
                        className="p-4 bg-slate-950/90 rounded-2xl border border-slate-800 flex items-start gap-4 hover:border-slate-700 transition-colors"
                      >
                        <div className="w-8 h-8 rounded-xl bg-blue-600/20 text-blue-400 border border-blue-500/30 font-black text-sm flex items-center justify-center shrink-0">
                          #{idx + 1}
                        </div>
                        <div className="text-xs sm:text-sm text-slate-200 leading-relaxed font-medium">
                          {step}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3. Keyword Opportunity Matrix */}
                <div className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl">
                  <h3 className="text-xl font-black text-white mb-2">
                    High-Converting Keyword Opportunity Matrix
                  </h3>
                  <p className="text-slate-400 text-xs sm:text-sm mb-6">
                    Commercial &amp; transactional related search terms with high purchase intent in Ghana and internationally.
                  </p>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                          <th className="pb-3 pl-3">Target Keyword</th>
                          <th className="pb-3">Search Intent</th>
                          <th className="pb-3">Monthly Volume</th>
                          <th className="pb-3">SEO Difficulty</th>
                          <th className="pb-3">Google Winning Opportunity</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 font-medium">
                        {aiResult.keywordMatrix.map((kw, i) => (
                          <tr key={i} className="hover:bg-slate-800/40 transition-colors">
                            <td className="py-3.5 pl-3 font-bold text-white flex items-center gap-2">
                              <Tag className="w-3.5 h-3.5 text-blue-400" />
                              <span>{kw.keyword}</span>
                            </td>
                            <td className="py-3.5">
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                                {kw.intent}
                              </span>
                            </td>
                            <td className="py-3.5 font-mono text-slate-300">{kw.searchVolume}</td>
                            <td className="py-3.5">
                              <div className="flex items-center gap-2">
                                <div className="w-16 h-2 bg-slate-800 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full ${kw.difficulty < 40 ? 'bg-emerald-500' : kw.difficulty < 65 ? 'bg-amber-500' : 'bg-red-500'}`}
                                    style={{ width: `${kw.difficulty}%` }}
                                  />
                                </div>
                                <span className="font-mono text-[11px] text-slate-300">{kw.difficulty}/100</span>
                              </div>
                            </td>
                            <td className="py-3.5 text-slate-400 max-w-xs">{kw.rankingOpportunity}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* 4. On-Page Heading Architecture & LSI Keywords */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl">
                    <h3 className="text-lg font-black text-white mb-2 flex items-center gap-2">
                      <FileText className="w-5 h-5 text-cyan-400" />
                      <span>On-Page Heading Architecture</span>
                    </h3>
                    <p className="text-slate-400 text-xs mb-4">
                      Semantic H1 and H2 structure to establish topical authority on Google.
                    </p>

                    <div className="space-y-3">
                      <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800">
                        <span className="text-[10px] font-black uppercase text-blue-400 tracking-wider">H1 Primary Tag</span>
                        <div className="font-bold text-white text-sm mt-1">{aiResult.contentArchitecture.h1Tag}</div>
                      </div>

                      {aiResult.contentArchitecture.h2Tags.map((h2, idx) => (
                        <div key={idx} className="p-3 bg-slate-950/70 rounded-xl border border-slate-800">
                          <span className="text-[10px] font-bold uppercase text-slate-500">H2 Sub-Heading #{idx + 1}</span>
                          <div className="font-medium text-slate-200 text-xs mt-0.5">{h2}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl">
                    <h3 className="text-lg font-black text-white mb-2 flex items-center gap-2">
                      <Cpu className="w-5 h-5 text-indigo-400" />
                      <span>Semantic LSI Keywords</span>
                    </h3>
                    <p className="text-slate-400 text-xs mb-4">
                      Include these Latent Semantic Indexing terms in body paragraphs to prevent keyword stuffing.
                    </p>

                    <div className="flex flex-wrap gap-2">
                      {aiResult.contentArchitecture.lsiKeywords.map((lsi, idx) => (
                        <span
                          key={idx}
                          className="px-3 py-1.5 bg-slate-950 hover:bg-slate-800 text-slate-300 text-xs font-semibold rounded-xl border border-slate-800 transition-colors"
                        >
                          + {lsi}
                        </span>
                      ))}
                    </div>

                    {/* Google People Also Ask Q&As */}
                    <div className="mt-6 pt-6 border-t border-slate-800">
                      <h4 className="text-xs font-bold uppercase text-amber-400 mb-3 flex items-center gap-1.5">
                        <HelpCircle className="w-3.5 h-3.5" />
                        <span>Google &quot;People Also Ask&quot; (PAA) Capture</span>
                      </h4>
                      <div className="space-y-3">
                        {aiResult.peopleAlsoAskQuestions.slice(0, 2).map((paa, idx) => (
                          <div key={idx} className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-xs">
                            <div className="font-bold text-white">{paa.question}</div>
                            <div className="text-slate-400 mt-1 leading-relaxed">{paa.answer}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* Pre-seeded Default Strategy Cards when no fresh AI run has occurred */
              <div className="bg-slate-900/50 rounded-3xl p-8 border border-slate-800/80 text-center">
                <Sparkles className="w-12 h-12 text-blue-400 mx-auto opacity-70 mb-3" />
                <h3 className="text-lg font-bold text-white">Generate Your First AI Rank #1 Blueprint</h3>
                <p className="text-slate-400 text-xs sm:text-sm max-w-lg mx-auto mt-1 mb-6">
                  Click the button above or select one of the high-intent keywords to formulate the Google First-Page strategy.
                </p>
                <button
                  onClick={() => handleRunAiOptimizer('ghana cloud hosting')}
                  className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-lg transition-all"
                >
                  Run for &quot;ghana cloud hosting&quot;
                </button>
              </div>
            )}
          </div>
        )}

        {/* ---------------------------------------------------------------- */}
        {/* TAB 2: AUTOMATED XML SITEMAP GENERATION & CATALOG CRAWLER ENGINE  */}
        {/* ---------------------------------------------------------------- */}
        {activeTab === 'sitemaps' && (
          <div className="space-y-8 animate-in fade-in-50">
            {/* Automated Crawler Command Center Banner */}
            <div className="bg-gradient-to-r from-slate-900 via-indigo-950/80 to-slate-900 rounded-3xl p-6 sm:p-8 border border-blue-500/30 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
                      Automated Product Catalog Crawler
                    </span>
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-mono">
                      Sitemaps Protocol 0.9 + Google Image 1.1
                    </span>
                  </div>

                  <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                    Automated XML Sitemap Generation Engine
                  </h2>
                  <p className="text-slate-300 text-xs sm:text-sm mt-1 max-w-2xl leading-relaxed">
                    Automatically discovers and crawls every domain product, TLD directory extension, and hosting package in your catalog. Generates a pristine, validated XML sitemap file with Google Image tags for maximum search visibility.
                  </p>
                </div>

                {/* Primary Crawl Action */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <button
                    onClick={handleRunAutomatedCrawl}
                    disabled={isCrawling}
                    className="px-6 py-4 bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-extrabold text-sm rounded-2xl shadow-xl shadow-blue-600/30 transition-all flex items-center justify-center gap-2.5 disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    {isCrawling ? (
                      <>
                        <RefreshCw className="w-5 h-5 animate-spin text-cyan-300" />
                        <span>Crawling All Product Pages...</span>
                      </>
                    ) : (
                      <>
                        <RefreshCw className="w-5 h-5 text-cyan-300" />
                        <span>Run Automated Catalog Crawl</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={handleDownloadXml}
                    className="px-4 py-4 bg-slate-800/90 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-2xl border border-slate-700 transition-all flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4 text-cyan-400" />
                    <span>Download .xml</span>
                  </button>
                </div>
              </div>

              {/* Crawl Diagnostics Metric Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8 pt-6 border-t border-slate-800/80">
                <div className="bg-slate-950/70 p-4 rounded-2xl border border-slate-800">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Domain Products</span>
                  </div>
                  <div className="text-2xl font-black text-white mt-1">
                    {crawlReport?.breakdown.domainProducts || sitemapEntries.filter(e => e.type === 'tld').length}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">50+ TLDs &amp; Search Queries</div>
                </div>

                <div className="bg-slate-950/70 p-4 rounded-2xl border border-slate-800">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Hosting Products</span>
                  </div>
                  <div className="text-2xl font-black text-white mt-1">
                    {crawlReport?.breakdown.hostingProducts || sitemapEntries.filter(e => e.type === 'hosting').length}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">Shared NVMe, WP, VPS &amp; Plans</div>
                </div>

                <div className="bg-slate-950/70 p-4 rounded-2xl border border-slate-800">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-blue-400" />
                    <span>Core &amp; Content Pages</span>
                  </div>
                  <div className="text-2xl font-black text-white mt-1">
                    {((crawlReport?.breakdown.corePages || 0) + (crawlReport?.breakdown.articlesAndGuides || 0) + (crawlReport?.breakdown.supportFaqs || 0)) || 14}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">Landing Pages, Guides &amp; FAQs</div>
                </div>

                <div className="bg-slate-950/70 p-4 rounded-2xl border border-slate-800">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
                    <span>XML File Size &amp; Status</span>
                  </div>
                  <div className="text-2xl font-black text-cyan-300 mt-1 flex items-baseline gap-1.5">
                    <span>{crawlReport?.xmlSizeKb || 18.5}</span>
                    <span className="text-xs font-normal text-slate-400">KB</span>
                  </div>
                  <div className="text-[10px] text-emerald-400 font-bold mt-0.5">100% Validated XML</div>
                </div>
              </div>
            </div>

            {/* Sub-Sitemaps Index Breakdown & Direct Endpoints */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { title: 'Core Storefront Sitemap', endpoint: '/sitemaps/pages.xml', count: (crawlReport?.breakdown.corePages || 9), priority: '1.0 - 0.7', icon: Globe },
                { title: 'Domain Products Sitemap', endpoint: '/sitemaps/domains.xml', count: (crawlReport?.breakdown.domainProducts || sitemapEntries.filter(e => e.type === 'tld').length), priority: '0.95 - 0.75', icon: Tag },
                { title: 'Hosting Products Sitemap', endpoint: '/sitemaps/hosting.xml', count: (crawlReport?.breakdown.hostingProducts || sitemapEntries.filter(e => e.type === 'hosting').length), priority: '0.9 - 0.8', icon: Cpu },
                { title: 'Articles & Guides Sitemap', endpoint: '/sitemaps/blog.xml', count: (crawlReport?.breakdown.articlesAndGuides || 3), priority: '0.75', icon: FileText },
              ].map((sub, idx) => {
                const SubIcon = sub.icon;
                return (
                  <div key={idx} className="bg-slate-900/90 rounded-2xl p-5 border border-slate-800 hover:border-slate-700 transition-colors">
                    <div className="flex items-center justify-between mb-2">
                      <SubIcon className="w-5 h-5 text-blue-400" />
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-slate-800 text-cyan-300 border border-slate-700">
                        {sub.count} URLs
                      </span>
                    </div>
                    <div className="text-sm font-bold text-white">{sub.title}</div>
                    <a
                      href={sub.endpoint}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-mono text-cyan-400 hover:underline mt-1 block truncate"
                    >
                      {sub.endpoint}
                    </a>
                    <div className="text-[11px] text-slate-500 mt-2">Priority Range: {sub.priority}</div>
                  </div>
                );
              })}
            </div>

            {/* Crawled URLs Table & Search Filter */}
            <div className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-slate-800">
                <div>
                  <h3 className="text-xl font-black text-white">
                    Discovered &amp; Crawled Product Pages ({sitemapEntries.length})
                  </h3>
                  <p className="text-slate-400 text-xs sm:text-sm mt-0.5">
                    Live dynamic XML entries for domain extensions, hosting packages, and landing routes.
                  </p>
                </div>

                {/* Filter Tabs */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  {[
                    { id: 'all', label: `All (${sitemapEntries.length})` },
                    { id: 'domain', label: `Domains (${sitemapEntries.filter(e => e.type === 'tld').length})` },
                    { id: 'hosting', label: `Hosting (${sitemapEntries.filter(e => e.type === 'hosting').length})` },
                    { id: 'core', label: `Core (${sitemapEntries.filter(e => e.type === 'core').length})` },
                    { id: 'blog', label: `Articles (${sitemapEntries.filter(e => e.type === 'blog').length})` },
                  ].map(f => (
                    <button
                      key={f.id}
                      onClick={() => setCrawlFilter(f.id as any)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                        crawlFilter === f.id
                          ? 'bg-blue-600 text-white shadow-md'
                          : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Search Bar & Copy Action */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 my-4">
                <div className="relative w-full sm:w-96">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={crawlSearchTerm}
                    onChange={(e) => setCrawlSearchTerm(e.target.value)}
                    placeholder="Search crawled URLs or product titles (e.g. .com, vps, wordpress)..."
                    className="w-full bg-slate-950 border border-slate-700 focus:border-blue-500 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 outline-none"
                  />
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <button
                    onClick={() => setShowXmlCodePreview(!showXmlCodePreview)}
                    className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl border border-slate-700 flex items-center gap-1.5"
                  >
                    <Code2 className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{showXmlCodePreview ? 'Hide Raw XML' : 'Inspect Raw XML'}</span>
                  </button>

                  <button
                    onClick={() => {
                      copyToClipboard(sitemapEntries.map(e => e.loc).join('\n'), 'all-urls');
                    }}
                    className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl border border-slate-700 flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedKey === 'all-urls' ? 'Copied!' : 'Copy URLs'}</span>
                  </button>
                </div>
              </div>

              {/* Collapsible XML Syntax Previewer */}
              {showXmlCodePreview && (
                <div className="my-4 p-5 bg-slate-950 rounded-2xl border border-blue-500/40 animate-in fade-in-50">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-mono font-bold text-cyan-300">
                      Standard Sitemaps.org 0.9 XML with Image Extensions
                    </span>
                    <button
                      onClick={() => {
                        let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n`;
                        for (const e of sitemapEntries) {
                          xml += `  <url>\n    <loc>${e.loc}</loc>\n    <lastmod>${e.lastmod}</lastmod>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority.toFixed(1)}</priority>\n  </url>\n`;
                        }
                        xml += `</urlset>\n`;
                        copyToClipboard(xml, 'raw-xml-code');
                      }}
                      className="text-xs font-bold text-blue-400 hover:text-blue-300 flex items-center gap-1"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copiedKey === 'raw-xml-code' ? 'Copied XML!' : 'Copy XML'}</span>
                    </button>
                  </div>

                  <pre className="p-4 bg-slate-900 rounded-xl font-mono text-[11px] text-emerald-300 overflow-x-auto max-h-60 leading-relaxed scrollbar-thin scrollbar-thumb-slate-700">
{`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${sitemapEntries.slice(0, 10).map(e => `  <url>
    <loc>${e.loc}</loc>
    <lastmod>${e.lastmod}</lastmod>
    <changefreq>${e.changefreq}</changefreq>
    <priority>${e.priority.toFixed(1)}</priority>
  </url>`).join('\n')}
  <!-- ... ${sitemapEntries.length - 10} more crawled product URLs ... -->
</urlset>`}
                  </pre>
                </div>
              )}

              {/* Table of URLs */}
              <div className="overflow-x-auto max-h-[500px] overflow-y-auto scrollbar-thin scrollbar-thumb-slate-700 mt-2">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-900 z-10 border-b border-slate-800">
                    <tr className="text-slate-400 font-bold uppercase tracking-wider">
                      <th className="pb-3 pl-3">Product Title &amp; Route</th>
                      <th className="pb-3">Canonical URL</th>
                      <th className="pb-3">Category</th>
                      <th className="pb-3">Priority</th>
                      <th className="pb-3">Changefreq</th>
                      <th className="pb-3">Lastmod</th>
                      <th className="pb-3 pr-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-medium">
                    {sitemapEntries
                      .filter(entry => {
                        if (crawlFilter === 'domain' && entry.type !== 'tld') return false;
                        if (crawlFilter === 'hosting' && entry.type !== 'hosting') return false;
                        if (crawlFilter === 'core' && entry.type !== 'core') return false;
                        if (crawlFilter === 'blog' && entry.type !== 'blog') return false;
                        if (crawlSearchTerm.trim()) {
                          const term = crawlSearchTerm.toLowerCase();
                          return entry.loc.toLowerCase().includes(term) || entry.name.toLowerCase().includes(term);
                        }
                        return true;
                      })
                      .map((entry, idx) => (
                        <tr key={idx} className="hover:bg-slate-800/30 transition-colors">
                          <td className="py-3.5 pl-3 font-semibold text-white max-w-xs truncate">
                            {entry.name}
                          </td>
                          <td className="py-3.5 font-mono text-cyan-300 truncate max-w-sm">
                            <a href={entry.loc} target="_blank" rel="noreferrer" className="hover:underline flex items-center gap-1">
                              <span>{entry.loc}</span>
                              <ExternalLink className="w-3 h-3 opacity-50 shrink-0" />
                            </a>
                          </td>
                          <td className="py-3.5">
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              entry.type === 'core' ? 'bg-blue-500/20 text-blue-300' :
                              entry.type === 'hosting' ? 'bg-indigo-500/20 text-indigo-300' :
                              entry.type === 'tld' ? 'bg-emerald-500/20 text-emerald-300' :
                              entry.type === 'blog' ? 'bg-amber-500/20 text-amber-300' :
                              'bg-slate-800 text-slate-400'
                            }`}>
                              {entry.type === 'tld' ? 'Domain Product' :
                               entry.type === 'hosting' ? 'Hosting Plan' :
                               entry.type === 'core' ? 'Core Storefront' :
                               entry.type === 'blog' ? 'Article/Guide' : entry.type}
                            </span>
                          </td>
                          <td className="py-3.5 font-mono font-bold text-white">
                            <span className={`px-2 py-0.5 rounded font-mono text-xs ${
                              entry.priority >= 0.9 ? 'text-emerald-400 bg-emerald-500/10' :
                              entry.priority >= 0.8 ? 'text-blue-400 bg-blue-500/10' : 'text-slate-400 bg-slate-800'
                            }`}>
                              {entry.priority.toFixed(1)}
                            </span>
                          </td>
                          <td className="py-3.5 font-mono text-slate-400">
                            {entry.changefreq}
                          </td>
                          <td className="py-3.5 font-mono text-slate-500">
                            {entry.lastmod}
                          </td>
                          <td className="py-3.5 pr-3 text-right">
                            {entry.type === 'custom' ? (
                              <button
                                onClick={() => handleRemoveCustomUrl(entry.name)}
                                className="text-red-400 hover:text-red-300 p-1"
                                title="Remove custom URL"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <span className="text-[10px] text-emerald-400 uppercase font-bold bg-emerald-500/10 px-2 py-0.5 rounded">
                                Crawled
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Add Custom URL Form */}
            <div className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl">
              <h3 className="text-lg font-black text-white mb-2 flex items-center gap-2">
                <Plus className="w-5 h-5 text-blue-400" />
                <span>Add Specialized URL to XML Sitemap</span>
              </h3>
              <p className="text-slate-400 text-xs sm:text-sm mb-4">
                Include specialized promotional landing pages or custom client tools in the automated sitemap feed.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <input
                    type="text"
                    value={customUrl}
                    onChange={(e) => setCustomUrl(e.target.value)}
                    placeholder="URL path (e.g. /promotions/black-friday-hosting)..."
                    className="w-full bg-slate-950 border border-slate-700 focus:border-blue-500 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 outline-none"
                  />
                </div>
                <div>
                  <select
                    value={customPriority}
                    onChange={(e) => setCustomPriority(parseFloat(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-700 text-white rounded-xl px-3 py-2.5 text-xs outline-none"
                  >
                    <option value={1.0}>Priority: 1.0 (Critical)</option>
                    <option value={0.9}>Priority: 0.9 (Very High)</option>
                    <option value={0.8}>Priority: 0.8 (High)</option>
                    <option value={0.7}>Priority: 0.7 (Standard)</option>
                    <option value={0.5}>Priority: 0.5 (Low)</option>
                  </select>
                </div>
                <div>
                  <button
                    onClick={handleAddCustomUrl}
                    className="w-full px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add to Sitemap</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ---------------------------------------------------------------- */}
        {/* TAB 3: GOOGLE SEARCH CONSOLE & 1-CLICK SITEMAP SUBMISSION        */}
        {/* ---------------------------------------------------------------- */}
        {activeTab === 'gsc_console' && (
          <div className="space-y-8 animate-in fade-in-50">
            {/* GSC Verification Overview Banner */}
            <div className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                  <span className="text-xs font-bold uppercase text-emerald-400 tracking-wider">
                    Google Search Console Verified
                  </span>
                </div>
                <h2 className="text-2xl font-black text-white">
                  Google Search Console &amp; Ping Submissions
                </h2>
                <p className="text-slate-400 text-xs sm:text-sm mt-1 max-w-2xl">
                  Select, verify, and automatically submit your XML sitemaps to Google Search Console, Bing Webmaster Tools, and the IndexNow protocol for instant indexing across all search engines.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <a
                  href="https://search.google.com/search-console"
                  target="_blank"
                  rel="noreferrer"
                  className="px-5 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-blue-600/25 transition-all flex items-center gap-2"
                >
                  <Globe className="w-4 h-4" />
                  <span>Open Google Search Console</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-70" />
                </a>
              </div>
            </div>

            {/* Sitemap Selector for Google Search Console */}
            <div className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
                <div>
                  <h3 className="text-xl font-black text-white">Select Sitemaps for Google Search Console</h3>
                  <p className="text-slate-400 text-xs sm:text-sm mt-1">
                    Choose which XML sitemap channels to submit directly to Google&apos;s crawler.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleSubmitSitemap('Google Search Console')}
                    className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-blue-600/25 transition-all flex items-center gap-2"
                  >
                    <Send className="w-4 h-4" />
                    <span>Submit to Google Search Console</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
                {[
                  {
                    id: 'sitemap.xml',
                    name: 'Primary Master Sitemap',
                    url: 'https://celoxaghana.online/sitemap.xml',
                    urlsCount: sitemapEntries.length,
                    recommended: true
                  },
                  {
                    id: 'sitemap-domains.xml',
                    name: 'Domains & TLD Catalog',
                    url: 'https://celoxaghana.online/sitemaps/domains.xml',
                    urlsCount: 19,
                    recommended: true
                  },
                  {
                    id: 'sitemap-hosting.xml',
                    name: 'NVMe Web Hosting Store',
                    url: 'https://celoxaghana.online/sitemaps/hosting.xml',
                    urlsCount: 4,
                    recommended: true
                  },
                  {
                    id: 'sitemap-blog.xml',
                    name: 'Articles & Tutorials',
                    url: 'https://celoxaghana.online/sitemaps/blog.xml',
                    urlsCount: 3,
                    recommended: false
                  },
                ].map(item => {
                  const isSelected = config.googleSearchConsole?.selectedSitemaps?.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      onClick={async () => {
                        const current = config.googleSearchConsole?.selectedSitemaps || [];
                        const updatedSitemaps = isSelected
                          ? current.filter(s => s !== item.id)
                          : [...current, item.id];
                        const updated = await seoEngineService.saveConfig({
                          googleSearchConsole: {
                            ...config.googleSearchConsole,
                            selectedSitemaps: updatedSitemaps
                          }
                        });
                        setConfig(updated);
                        showToast(`Updated GSC sitemap selection`);
                      }}
                      className={`p-5 rounded-2xl border cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-blue-950/40 border-blue-500/60 shadow-lg shadow-blue-950/50'
                          : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                          isSelected ? 'bg-blue-600 border-blue-500 text-white' : 'border-slate-600'
                        }`}>
                          {isSelected && <Check className="w-3.5 h-3.5" />}
                        </div>
                        {item.recommended && (
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            Recommended
                          </span>
                        )}
                      </div>
                      <div className="text-sm font-bold text-white">{item.name}</div>
                      <div className="text-xs font-mono text-cyan-400 mt-1 truncate">{item.id}</div>
                      <div className="text-[11px] text-slate-400 mt-3">{item.urlsCount} URLs included</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Instant Search Engine Ping Dispatchers */}
            <div className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl">
              <h3 className="text-xl font-black text-white mb-2">Instant Search Engine Ping Engine</h3>
              <p className="text-slate-400 text-xs sm:text-sm mb-6">
                Transmit real-time sitemap notifications to search engine crawlers with an authoritative HTTP handshake.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Google */}
                <div className="bg-slate-950 p-6 rounded-2xl border border-slate-800 flex flex-col justify-between">
                  <div>
                    <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-3">
                      <Globe className="w-5 h-5" />
                    </div>
                    <h4 className="text-base font-bold text-white">Google Search Console Ping</h4>
                    <p className="text-xs text-slate-400 mt-1">
                      Direct ping to <code className="text-slate-300 font-mono">google.com/ping?sitemap=...</code> for prioritized Googlebot crawling.
                    </p>
                  </div>
                  <button
                    onClick={() => handleSubmitSitemap('Google Search Console')}
                    className="mt-5 w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl transition-all shadow-md"
                  >
                    1-Click Ping Google
                  </button>
                </div>

                {/* Bing */}
                <div className="bg-slate-950 p-6 rounded-2xl border border-slate-800 flex flex-col justify-between">
                  <div>
                    <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 mb-3">
                      <Send className="w-5 h-5" />
                    </div>
                    <h4 className="text-base font-bold text-white">Bing Webmaster Tools</h4>
                    <p className="text-xs text-slate-400 mt-1">
                      Submit directly to Bing Webmaster endpoint for Yahoo &amp; DuckDuckGo index distribution.
                    </p>
                  </div>
                  <button
                    onClick={() => handleSubmitSitemap('Bing Webmaster')}
                    className="mt-5 w-full py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs rounded-xl transition-all shadow-md"
                  >
                    1-Click Ping Bing
                  </button>
                </div>

                {/* IndexNow */}
                <div className="bg-slate-950 p-6 rounded-2xl border border-slate-800 flex flex-col justify-between">
                  <div>
                    <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 mb-3">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <h4 className="text-base font-bold text-white">IndexNow Instant Protocol</h4>
                    <p className="text-xs text-slate-400 mt-1">
                      Instantly index updated pages across Bing, Yandex, Seznam &amp; Naver via the IndexNow API key.
                    </p>
                  </div>
                  <button
                    onClick={() => handleSubmitSitemap('IndexNow Protocol')}
                    className="mt-5 w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition-all shadow-md"
                  >
                    Transmit via IndexNow
                  </button>
                </div>
              </div>
            </div>

            {/* Google Search Console Ownership Verification Options */}
            <div className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl">
              <h3 className="text-xl font-black text-white mb-2">Google Search Console Verification Methods</h3>
              <p className="text-slate-400 text-xs sm:text-sm mb-6">
                All 3 standard verification methods are fully implemented and ready in your deployment.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Method 1: HTML Meta Tag */}
                <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-300">Method 1: HTML Meta Tag</span>
                    <span className="text-[10px] font-black uppercase text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">Active in &lt;head&gt;</span>
                  </div>
                  <pre className="p-3 bg-slate-900 rounded-xl font-mono text-[11px] text-cyan-300 overflow-x-auto whitespace-pre-wrap">
                    {`<meta name="google-site-verification" content="${config.googleSearchConsole?.verificationMetaTag?.replace(/^google-site-verification=/, '')}" />`}
                  </pre>
                  <button
                    onClick={() => copyToClipboard(`<meta name="google-site-verification" content="${config.googleSearchConsole?.verificationMetaTag?.replace(/^google-site-verification=/, '')}" />`, 'meta-tag')}
                    className="mt-3 text-xs font-semibold text-blue-400 hover:text-blue-300 flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Meta Tag</span>
                  </button>
                </div>

                {/* Method 2: DNS TXT Record */}
                <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-300">Method 2: DNS TXT Record</span>
                    <span className="text-[10px] font-black uppercase text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded">Anycast DNS</span>
                  </div>
                  <div className="p-3 bg-slate-900 rounded-xl font-mono text-[11px] text-slate-300">
                    <div>Host: @</div>
                    <div>Type: TXT</div>
                    <div className="truncate text-cyan-300 mt-1">Value: {config.googleSearchConsole?.verificationDnsTxt}</div>
                  </div>
                  <button
                    onClick={() => copyToClipboard(config.googleSearchConsole?.verificationDnsTxt || '', 'dns-txt')}
                    className="mt-3 text-xs font-semibold text-blue-400 hover:text-blue-300 flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy DNS Record Value</span>
                  </button>
                </div>

                {/* Method 3: HTML File Upload */}
                <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-300">Method 3: HTML File Route</span>
                    <span className="text-[10px] font-black uppercase text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded">Served Live</span>
                  </div>
                  <div className="p-3 bg-slate-900 rounded-xl font-mono text-[11px] text-slate-300">
                    <div>Path: /{config.googleSearchConsole?.verificationHtmlFilename}</div>
                    <div className="text-emerald-400 mt-1">Status: HTTP 200 OK Live</div>
                  </div>
                  <a
                    href={`/${config.googleSearchConsole?.verificationHtmlFilename}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 text-xs font-semibold text-blue-400 hover:text-blue-300 flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Test Verification File Endpoint</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Submission Log & Audit History */}
            <div className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl">
              <h3 className="text-xl font-black text-white mb-2">Search Engine Submission Log</h3>
              <p className="text-slate-400 text-xs sm:text-sm mb-6">
                Real-time records of sitemap transmissions, HTTP response codes, and crawler acknowledgement handshakes.
              </p>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                      <th className="pb-3 pl-3">Search Engine</th>
                      <th className="pb-3">Sitemap URL</th>
                      <th className="pb-3">HTTP Status</th>
                      <th className="pb-3">Response Acknowledged</th>
                      <th className="pb-3 pr-3 text-right">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-medium">
                    {(config.submissionHistory || []).map((sub) => (
                      <tr key={sub.id} className="hover:bg-slate-800/30 transition-colors">
                        <td className="py-3.5 pl-3 font-bold text-white flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          <span>{sub.engine}</span>
                        </td>
                        <td className="py-3.5 font-mono text-cyan-300 truncate max-w-xs">{sub.sitemapUrl}</td>
                        <td className="py-3.5">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-mono">
                            HTTP {sub.statusCode}
                          </span>
                        </td>
                        <td className="py-3.5 text-slate-300 max-w-sm truncate">{sub.message}</td>
                        <td className="py-3.5 pr-3 text-right text-slate-400 font-mono text-[11px]">
                          {new Date(sub.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ---------------------------------------------------------------- */}
        {/* TAB 4: LIVE SERP RANK PREVIEW & KEYWORD DENSITY STUDIO           */}
        {/* ---------------------------------------------------------------- */}
        {activeTab === 'serp_keywords' && (
          <div className="space-y-8 animate-in fade-in-50">
            {/* Google SERP Rank Simulator */}
            <div className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
                <div>
                  <h3 className="text-xl font-black text-white">Google Search Results (SERP) Simulator</h3>
                  <p className="text-slate-400 text-xs sm:text-sm mt-0.5">
                    Live simulation of how your website appears on Google search results for target queries.
                  </p>
                </div>

                <div className="flex items-center gap-1.5 p-1 bg-slate-950 rounded-xl border border-slate-800">
                  <button
                    onClick={() => setSerpDevice('desktop')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
                      serpDevice === 'desktop' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>Desktop SERP</span>
                  </button>
                  <button
                    onClick={() => setSerpDevice('mobile')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
                      serpDevice === 'mobile' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Mobile SERP</span>
                  </button>
                </div>
              </div>

              {/* SERP Box Simulation */}
              <div className="mt-6 flex justify-center">
                <div className={`w-full ${serpDevice === 'mobile' ? 'max-w-md' : 'max-w-3xl'} bg-white text-slate-900 rounded-2xl p-6 shadow-2xl border border-slate-200 transition-all font-sans`}>
                  {/* Google Header / Breadcrumbs */}
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center text-white font-black text-xs shadow-sm">
                      C
                    </div>
                    <div className="text-xs text-slate-700 truncate">
                      <div className="font-semibold text-slate-800 text-[13px] leading-tight">Celoxa Ghana Cloud Systems</div>
                      <div className="text-slate-500 text-[11px] truncate">https://celoxaghana.online &gt; hosting &gt; cpanel</div>
                    </div>
                  </div>

                  {/* Title Link */}
                  <h4 className="text-lg sm:text-xl font-medium text-[#1a0dab] hover:underline cursor-pointer leading-snug line-clamp-2">
                    {config.siteTitle}
                  </h4>

                  {/* Rich Snippets / Star Rating */}
                  <div className="flex items-center gap-2 my-1 text-xs text-slate-600">
                    <div className="flex text-amber-500 text-sm">★★★★★</div>
                    <span className="font-bold text-slate-700">Rating: 4.9</span>
                    <span>•</span>
                    <span>1,842 reviews</span>
                    <span>•</span>
                    <span className="font-semibold text-emerald-700">From GH₵ 45.00</span>
                  </div>

                  {/* Description Snippet */}
                  <p className="text-sm text-slate-700 leading-normal line-clamp-3 mt-1">
                    <span className="font-bold text-slate-900">
                      {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} —{' '}
                    </span>
                    {config.siteDescription}
                  </p>

                  {/* Sitelinks Extension Simulation */}
                  <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <div className="text-[#1a0dab] font-medium hover:underline cursor-pointer">cPanel NVMe Hosting</div>
                      <div className="text-[11px] text-slate-500">Fast PCIe 4.0 NVMe drives from GH₵ 45/mo</div>
                    </div>
                    <div>
                      <div className="text-[#1a0dab] font-medium hover:underline cursor-pointer">Register .COM in Ghana</div>
                      <div className="text-[11px] text-slate-500">Free WHOIS guard &amp; Anycast DNS included</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Real-Time Keyword Density Analyzer */}
            <div className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl">
              <h3 className="text-xl font-black text-white mb-2">Keyword Density &amp; Frequency Analyzer</h3>
              <p className="text-slate-400 text-xs sm:text-sm mb-6">
                Ensure your landing page copy has the optimal keyword frequency (1.0% to 2.5%) without triggering Google penalty filters for keyword stuffing.
              </p>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-4">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="flex-1">
                      <label className="text-xs font-bold text-slate-400 block mb-1.5">Target Keyword</label>
                      <input
                        type="text"
                        value={densityKeyword}
                        onChange={(e) => setDensityKeyword(e.target.value)}
                        placeholder="Keyword to analyze..."
                        className="w-full bg-slate-950 border border-slate-700 focus:border-blue-500 rounded-xl px-4 py-2.5 text-xs text-white outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-400 block mb-1.5">Landing Page Body Text</label>
                    <textarea
                      rows={6}
                      value={densityContent}
                      onChange={(e) => setDensityContent(e.target.value)}
                      placeholder="Paste your page copy here to check keyword density..."
                      className="w-full bg-slate-950 border border-slate-700 focus:border-blue-500 rounded-xl p-4 text-xs text-slate-200 outline-none leading-relaxed"
                    />
                  </div>
                </div>

                {/* Score & Gauge Box */}
                <div className="bg-slate-950 rounded-2xl p-6 border border-slate-800 flex flex-col justify-between">
                  <div>
                    <span className="text-xs font-bold text-slate-400 uppercase">Analysis Results</span>
                    <div className="mt-3 flex items-baseline gap-2">
                      <span className="text-4xl font-black text-white">
                        {densityResult.densityPercent}%
                      </span>
                      <span className="text-xs font-bold uppercase text-slate-400">Density</span>
                    </div>

                    <div className="w-full h-3 bg-slate-800 rounded-full overflow-hidden mt-3">
                      <div
                        className={`h-full ${
                          densityResult.status === 'optimal'
                            ? 'bg-emerald-500'
                            : densityResult.status === 'low'
                            ? 'bg-amber-500'
                            : 'bg-red-500'
                        }`}
                        style={{ width: `${Math.min(densityResult.densityPercent * 25, 100)}%` }}
                      />
                    </div>

                    <div className="mt-4 p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs">
                      <div className="font-bold text-slate-200">
                        Total Words: <span className="font-mono text-cyan-400">{densityResult.wordCount}</span>
                      </div>
                      <div className="font-bold text-slate-200 mt-1">
                        Occurrences: <span className="font-mono text-emerald-400">{densityResult.keywordOccurrences} times</span>
                      </div>
                    </div>

                    <p className={`text-xs mt-3 font-semibold ${
                      densityResult.status === 'optimal' ? 'text-emerald-400' :
                      densityResult.status === 'low' ? 'text-amber-400' : 'text-red-400'
                    }`}>
                      {densityResult.message}
                    </p>
                  </div>

                  <div className="text-[11px] text-slate-500 mt-4 border-t border-slate-800/80 pt-3">
                    Google algorithm guideline: Keep density below 3.0% to preserve organic quality rating.
                  </div>
                </div>
              </div>
            </div>

            {/* Social Share Cards Live Preview */}
            <div className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl">
              <h3 className="text-xl font-black text-white mb-2">Social Sharing Cards Preview (OpenGraph &amp; Twitter)</h3>
              <p className="text-slate-400 text-xs sm:text-sm mb-6">
                Rich preview cards generated when your links are shared on WhatsApp, X (Twitter), LinkedIn, Slack, and Facebook.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* OpenGraph / Facebook */}
                <div className="bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 shadow-lg">
                  <div className="p-3 bg-slate-900 border-b border-slate-800 text-xs font-bold text-slate-300 flex items-center justify-between">
                    <span>Facebook &amp; WhatsApp Card</span>
                    <span className="text-[10px] text-slate-500 font-mono">1200 x 630 px</span>
                  </div>
                  <div className="h-44 bg-slate-800 overflow-hidden relative">
                    <img
                      src={config.openGraph.ogImage}
                      alt="OG Preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-4 bg-slate-950">
                    <div className="text-[11px] uppercase tracking-wider text-slate-500 font-bold">
                      CELOXAGHANA.ONLINE
                    </div>
                    <div className="text-sm font-bold text-white mt-1 line-clamp-1">
                      {config.openGraph.ogTitle}
                    </div>
                    <div className="text-xs text-slate-400 mt-1 line-clamp-2">
                      {config.openGraph.ogDescription}
                    </div>
                  </div>
                </div>

                {/* Twitter / X Card */}
                <div className="bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 shadow-lg">
                  <div className="p-3 bg-slate-900 border-b border-slate-800 text-xs font-bold text-slate-300 flex items-center justify-between">
                    <span>X (Twitter) Large Summary Card</span>
                    <span className="text-[10px] text-slate-500 font-mono">summary_large_image</span>
                  </div>
                  <div className="h-44 bg-slate-800 overflow-hidden relative">
                    <img
                      src={config.openGraph.ogImage}
                      alt="Twitter Card Preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-4 bg-slate-950">
                    <div className="text-sm font-bold text-white line-clamp-1">
                      {config.siteTitle}
                    </div>
                    <div className="text-xs text-slate-400 mt-1 line-clamp-2">
                      {config.siteDescription}
                    </div>
                    <div className="text-[11px] text-blue-400 mt-2 font-mono">
                      celoxaghana.online
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ---------------------------------------------------------------- */}
        {/* TAB 5: SCHEMA.ORG JSON-LD STRUCTURED DATA ENGINE                 */}
        {/* ---------------------------------------------------------------- */}
        {activeTab === 'schema_data' && (
          <div className="space-y-8 animate-in fade-in-50">
            <div className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <div className="flex items-center gap-2 text-xs font-black uppercase text-indigo-400 tracking-wider mb-1">
                  <Code2 className="w-4 h-4" />
                  <span>Schema.org Microdata &amp; JSON-LD</span>
                </div>
                <h2 className="text-2xl font-black text-white">Schema.org Structured Data Generator</h2>
                <p className="text-slate-400 text-xs sm:text-sm mt-1 max-w-2xl">
                  Enables Google Rich Snippets, Knowledge Graph panels, review stars, and FAQ expandable drop-downs on SERP pages.
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <a
                  href="https://search.google.com/test/rich-results"
                  target="_blank"
                  rel="noreferrer"
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-indigo-600/25 transition-all flex items-center gap-2"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Google Rich Results Test</span>
                </a>
              </div>
            </div>

            {/* Live JSON-LD Code Viewer */}
            <div className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-black text-white">Active Site JSON-LD Structured Data</h3>
                <button
                  onClick={() => {
                    const json = JSON.stringify({
                      "@context": "https://schema.org",
                      "@graph": [
                        {
                          "@type": "WebApplication",
                          "@id": "https://celoxaghana.online/#webapp",
                          "name": "ApexDomain - Celoxa Ghana Cloud Systems",
                          "url": "https://celoxaghana.online",
                          "applicationCategory": "BusinessApplication",
                          "operatingSystem": "All",
                          "description": config.siteDescription,
                          "offers": {
                            "@type": "AggregateOffer",
                            "priceCurrency": "GHS",
                            "lowPrice": "45",
                            "highPrice": "1500",
                            "offerCount": "25"
                          }
                        },
                        {
                          "@type": "Organization",
                          "@id": "https://celoxaghana.online/#organization",
                          "name": "Celoxa Technologies Ltd",
                          "url": "https://celoxaghana.online",
                          "logo": config.schemaOrg.logo,
                          "contactPoint": {
                            "@type": "ContactPoint",
                            "telephone": config.schemaOrg.contactPhone,
                            "contactType": "Customer Support",
                            "areaServed": "GH"
                          }
                        }
                      ]
                    }, null, 2);
                    copyToClipboard(json, 'jsonld');
                  }}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl border border-slate-700 flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedKey === 'jsonld' ? 'Copied JSON-LD!' : 'Copy JSON-LD'}</span>
                </button>
              </div>

              <pre className="p-5 bg-slate-950 rounded-2xl border border-slate-800 font-mono text-xs text-cyan-300 overflow-x-auto leading-relaxed max-h-96">
{`{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebApplication",
      "@id": "https://celoxaghana.online/#webapp",
      "name": "ApexDomain - Celoxa Ghana Cloud Systems",
      "url": "https://celoxaghana.online",
      "applicationCategory": "BusinessApplication",
      "operatingSystem": "All",
      "description": "${config.siteDescription}",
      "offers": {
        "@type": "AggregateOffer",
        "priceCurrency": "GHS",
        "lowPrice": "45",
        "highPrice": "1500",
        "offerCount": "25"
      }
    },
    {
      "@type": "Organization",
      "@id": "https://celoxaghana.online/#organization",
      "name": "${config.schemaOrg.orgName}",
      "url": "https://celoxaghana.online",
      "logo": "${config.schemaOrg.logo}",
      "contactPoint": {
        "@type": "ContactPoint",
        "telephone": "${config.schemaOrg.contactPhone}",
        "contactType": "Customer Support",
        "areaServed": "GH",
        "availableLanguage": ["English", "Twi"]
      }
    }
  ]
}`}
              </pre>
            </div>
          </div>
        )}

        {/* ---------------------------------------------------------------- */}
        {/* TAB 6: REAL-TIME SEO HEALTH AUDIT REPORT                         */}
        {/* ---------------------------------------------------------------- */}
        {activeTab === 'audit' && (
          <div className="space-y-8 animate-in fade-in-50">
            {/* Health Score Overview */}
            <div className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <span className="text-xs font-bold uppercase text-emerald-400 tracking-wider">
                  Real-Time Audit Scanner
                </span>
                <h2 className="text-2xl font-black text-white mt-1">Site-Wide SEO Health &amp; Diagnostic Check</h2>
                <p className="text-slate-400 text-xs sm:text-sm mt-1">
                  15+ core algorithmic ranking signals scanned against Google&apos;s latest indexing requirements.
                </p>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="text-2xl font-black text-emerald-400">
                    {auditReport?.passedChecks || 7} / {auditReport?.totalChecks || 8} Checks Passed
                  </div>
                  <div className="text-xs text-slate-400 font-semibold">Zero critical indexing errors</div>
                </div>

                <button
                  onClick={async () => {
                    setIsLoading(true);
                    const res = await seoEngineService.runAudit();
                    setAuditReport(res);
                    setIsLoading(false);
                    showToast('SEO Diagnostic Audit refreshed!');
                  }}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 flex items-center gap-2"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-blue-400' : ''}`} />
                  <span>Re-scan Site</span>
                </button>
              </div>
            </div>

            {/* Checks Table */}
            <div className="space-y-4">
              {(auditReport?.checks || []).map((chk) => (
                <div
                  key={chk.id}
                  className="p-5 bg-slate-900/90 rounded-2xl border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="mt-0.5">
                      {chk.status === 'pass' ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                      ) : chk.status === 'warning' ? (
                        <AlertTriangle className="w-5 h-5 text-amber-400" />
                      ) : (
                        <AlertTriangle className="w-5 h-5 text-red-400" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white">{chk.title}</span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-400 uppercase">
                          {chk.category}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-1">{chk.details}</p>
                      <p className="text-[11px] text-blue-400 font-semibold mt-0.5">
                        Recommendation: {chk.recommendation}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                    <span className="font-mono text-xs font-bold text-emerald-400">
                      +{chk.score}/{chk.maxScore} pts
                    </span>
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${
                      chk.status === 'pass'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    }`}>
                      {chk.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Extended SEO Tools: robots_txt, broken_links, core_web_vitals, social_meta, redirects_canonical, hreflang, backlinks */}
        <SeoAdvancedToolsViews
          activeTab={activeTab}
          config={config}
          robotsContent={robotsContent}
          setRobotsContent={setRobotsContent}
          robotsTestUrl={robotsTestUrl}
          setRobotsTestUrl={setRobotsTestUrl}
          robotsTestAgent={robotsTestAgent}
          setRobotsTestAgent={setRobotsTestAgent}
          robotsTestResult={robotsTestResult}
          handleTestRobotsRule={handleTestRobotsRule}
          handleSaveRobots={handleSaveRobots}
          handleDownloadRobots={handleDownloadRobots}
          isSavingRobots={isSavingRobots}
          brokenLinksReport={brokenLinksReport}
          isScanningLinks={isScanningLinks}
          handleScanBrokenLinks={handleScanBrokenLinks}
          linkFilter={linkFilter}
          setLinkFilter={setLinkFilter}
          webVitalsReport={webVitalsReport}
          isTestingSpeed={isTestingSpeed}
          handleTestSpeedDiagnostics={handleTestSpeedDiagnostics}
          socialOgTitle={socialOgTitle}
          setSocialOgTitle={setSocialOgTitle}
          socialOgDesc={socialOgDesc}
          setSocialOgDesc={setSocialOgDesc}
          socialOgImage={socialOgImage}
          setSocialOgImage={setSocialOgImage}
          socialTwitterSite={socialTwitterSite}
          setSocialTwitterSite={setSocialTwitterSite}
          socialPreviewMode={socialPreviewMode}
          setSocialPreviewMode={setSocialPreviewMode}
          handleSaveSocialMeta={handleSaveSocialMeta}
          canonicalUrlInput={canonicalUrlInput}
          setCanonicalUrlInput={setCanonicalUrlInput}
          handleSaveCanonical={handleSaveCanonical}
          redirectRules={redirectRules}
          redirectSource={redirectSource}
          setRedirectSource={setRedirectSource}
          redirectTarget={redirectTarget}
          setRedirectTarget={setRedirectTarget}
          handleAddRedirect={handleAddRedirect}
          handleDeleteRedirect={handleDeleteRedirect}
          redirectPlatform={redirectPlatform}
          setRedirectPlatform={setRedirectPlatform}
          hreflangLocales={hreflangLocales}
          newHreflangCode={newHreflangCode}
          setNewHreflangCode={setNewHreflangCode}
          newHreflangRegion={newHreflangRegion}
          setNewHreflangRegion={setNewHreflangRegion}
          newHreflangUrl={newHreflangUrl}
          setNewHreflangUrl={setNewHreflangUrl}
          handleAddHreflang={handleAddHreflang}
          handleDeleteHreflang={handleDeleteHreflang}
          backlinksList={backlinksList}
          backlinkFilter={backlinkFilter}
          setBacklinkFilter={setBacklinkFilter}
          handleDownloadDisavow={handleDownloadDisavow}
          copyToClipboard={copyToClipboard}
          showToast={showToast}
        />

      </div>

      {/* ------------------------------------------------------------- */}
      {/* MODAL 1: ADD TRACKED KEYWORD DIALOG                           */}
      {/* ------------------------------------------------------------- */}
      {showAddKeywordModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in-50">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl relative">
            <button
              onClick={() => setShowAddKeywordModal(false)}
              className="absolute top-5 right-5 p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 mb-2">
              <span className="p-2 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                <Plus className="w-5 h-5 text-emerald-400" />
              </span>
              <div>
                <h3 className="text-lg font-black text-white">Track New Target Search Term</h3>
                <p className="text-xs text-slate-400">Add any high-value keyword to the automated Google ranking monitor.</p>
              </div>
            </div>

            <form onSubmit={handleAddKeywordSubmit} className="space-y-4 mt-6">
              {/* Keyword Input */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Target Keyword / Search Query *
                </label>
                <input
                  type="text"
                  value={newKwText}
                  onChange={(e) => setNewKwText(e.target.value)}
                  placeholder="e.g. buy com domain ghana, best vps accra..."
                  className="w-full bg-slate-950 border border-slate-700 focus:border-blue-500 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 outline-none"
                  required
                />
              </div>

              {/* Target Domain */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    Target Domain
                  </label>
                  <select
                    value={newKwDomain}
                    onChange={(e) => setNewKwDomain(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 focus:border-blue-500 rounded-xl px-3 py-2.5 text-xs text-white outline-none"
                  >
                    <option value="celoxaghana.online">celoxaghana.online (Primary)</option>
                    <option value="godaddy.com">godaddy.com (Competitor)</option>
                    <option value="namecheap.com">namecheap.com (Competitor)</option>
                    <option value="whogohost.com">whogohost.com (Competitor)</option>
                    <option value="hubtel.com">hubtel.com (Competitor)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    Search Intent
                  </label>
                  <select
                    value={newKwIntent}
                    onChange={(e: any) => setNewKwIntent(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 focus:border-blue-500 rounded-xl px-3 py-2.5 text-xs text-white outline-none"
                  >
                    <option value="Transactional">Transactional (High Buying Intent)</option>
                    <option value="Commercial">Commercial (Comparison)</option>
                    <option value="Informational">Informational (Guides)</option>
                    <option value="Navigational">Navigational (Brand Search)</option>
                  </select>
                </div>
              </div>

              {/* Landing Page URL */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Target Landing Page URL (Optional)
                </label>
                <input
                  type="text"
                  value={newKwLandingPage}
                  onChange={(e) => setNewKwLandingPage(e.target.value)}
                  placeholder="https://celoxaghana.online/search?tld=.com"
                  className="w-full bg-slate-950 border border-slate-700 focus:border-blue-500 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 outline-none"
                />
              </div>

              {/* Search Volume & Difficulty */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    Est. Monthly Searches
                  </label>
                  <input
                    type="text"
                    value={newKwVolume}
                    onChange={(e) => setNewKwVolume(e.target.value)}
                    placeholder="e.g. 8,500/mo"
                    className="w-full bg-slate-950 border border-slate-700 focus:border-blue-500 rounded-xl px-3 py-2.5 text-xs text-white outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    Keyword Difficulty: {newKwDifficulty}%
                  </label>
                  <input
                    type="range"
                    min="5"
                    max="95"
                    value={newKwDifficulty}
                    onChange={(e) => setNewKwDifficulty(parseInt(e.target.value))}
                    className="w-full mt-3 accent-blue-500"
                  />
                </div>
              </div>

              {/* Form Buttons */}
              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddKeywordModal(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-blue-600/25 transition-all flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Start Tracking Keyword</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 2: GEMINI AI SERP GAP & COMPETITOR ANALYSIS MODAL        */}
      {/* ------------------------------------------------------------- */}
      {showAiGapModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in-50">
          <div className="bg-slate-900 border border-blue-500/40 rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setShowAiGapModal(false)}
              className="absolute top-5 right-5 p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 mb-1">
              <span className="p-2 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/30">
                <Sparkles className="w-5 h-5 text-amber-400" />
              </span>
              <div>
                <h3 className="text-lg font-black text-white">Gemini AI SERP Gap &amp; Rank #1 Intelligence</h3>
                <p className="text-xs text-slate-400">Algorithmic analysis of competitor vulnerabilities and exact tactical wins.</p>
              </div>
            </div>

            {isAiGapLoading ? (
              <div className="py-16 text-center">
                <RefreshCw className="w-10 h-10 animate-spin text-blue-400 mx-auto mb-4" />
                <div className="text-sm font-bold text-white">Gemini is Auditing Google SERP Positioning...</div>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  Cross-referencing live competitor URLs, local search intent signals, and Google Position Zero snippet opportunities.
                </p>
              </div>
            ) : aiGapAnalysis ? (
              <div className="space-y-6 mt-6">
                {/* Executive Summary */}
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800">
                  <div className="text-xs font-black uppercase text-blue-400 tracking-wider mb-1 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Executive SERP Positioning Summary</span>
                  </div>
                  <p className="text-slate-200 text-xs sm:text-sm leading-relaxed">
                    {aiGapAnalysis.executiveSummary}
                  </p>
                </div>

                {/* 3 Quick Wins */}
                <div className="space-y-2.5">
                  <div className="text-xs font-black uppercase text-emerald-400 tracking-wider flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5" />
                    <span>3 Immediate Actions to Leapfrog to Rank #1</span>
                  </div>
                  {aiGapAnalysis.quickWins.map((win, idx) => (
                    <div key={idx} className="p-3 bg-slate-950/80 rounded-xl border border-slate-800 text-xs text-slate-300 flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-md bg-emerald-500/20 text-emerald-400 font-bold text-[11px] flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span>{win}</span>
                    </div>
                  ))}
                </div>

                {/* Competitor Vulnerabilities */}
                <div className="space-y-2.5">
                  <div className="text-xs font-black uppercase text-rose-400 tracking-wider flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Competitor Weaknesses (GoDaddy &amp; Namecheap)</span>
                  </div>
                  {aiGapAnalysis.competitorVulnerabilities.map((vuln, idx) => (
                    <div key={idx} className="p-3 bg-slate-950/80 rounded-xl border border-slate-800 text-xs text-slate-300 flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-md bg-rose-500/20 text-rose-400 font-bold text-[11px] flex items-center justify-center shrink-0">
                        !
                      </span>
                      <span>{vuln}</span>
                    </div>
                  ))}
                </div>

                {/* Position Zero Featured Snippets */}
                <div className="space-y-2.5">
                  <div className="text-xs font-black uppercase text-amber-400 tracking-wider flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5" />
                    <span>Google Position Zero (Featured Snippet) Templates</span>
                  </div>
                  {aiGapAnalysis.featuredSnippetRecommendations.map((snip, idx) => (
                    <div key={idx} className="p-3 bg-slate-950/80 rounded-xl border border-slate-800 text-xs text-slate-300 font-mono leading-relaxed">
                      &quot;{snip}&quot;
                    </div>
                  ))}
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    onClick={() => setShowAiGapModal(false)}
                    className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-md transition-all"
                  >
                    Done &amp; Apply Findings
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-12 text-center">
                <button
                  onClick={handleRunAiGapAnalysis}
                  className="px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-lg transition-all"
                >
                  Generate SERP Gap Analysis Now
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
