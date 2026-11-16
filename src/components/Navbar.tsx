import React, { useState, useEffect } from 'react';
import { 
  Globe, 
  Search, 
  FolderGit2, 
  Sparkles, 
  Layers, 
  BookOpen, 
  ShoppingCart, 
  User, 
  ChevronDown, 
  Building2, 
  Menu, 
  X, 
  LayoutGrid, 
  Server, 
  Zap, 
  CreditCard, 
  Headphones, 
  HelpCircle, 
  ShieldCheck, 
  Compass, 
  Settings, 
  ShieldAlert, 
  TrendingUp,
  LogOut,
  FolderArchive,
  Link as LinkIcon,
  Database,
  Mail,
  Terminal,
  Sliders,
  FileText,
  RefreshCw,
  ArrowRightLeft
} from 'lucide-react';
import { Currency, Language } from '../types';
import { CURRENCY_RATES } from '../utils/domainSearchEngine';
import { FeatureAuditMatrixModal } from './FeatureAuditMatrixModal';
import { SmartDropdown } from './SmartDropdown';
import { CurrencyConverterModal } from './CurrencyConverterModal';
import { systemDatabase } from '../services/systemDatabase';
import { menuManagerService, MenuItem } from '../services/menuManagerService';
import { brandConfigService } from '../services/brandConfigService';

const NAV_ICON_MAP: { [key: string]: React.ElementType } = {
  Globe,
  Search,
  FolderGit2,
  Sparkles,
  Layers,
  Server,
  Building2,
  BookOpen,
  LayoutGrid,
  ShieldCheck,
  CreditCard,
  Headphones,
  Settings,
  Database,
  Mail,
  Terminal,
  FolderArchive,
  LinkIcon,
  Sliders,
  FileText,
  HelpCircle,
};

interface NavbarProps {
  currentView?: string;
  activeTab?: string;
  siteName?: string;
  logoUrl?: string;
  setCurrentView?: (view: any) => void;
  setActiveTab?: (tab: string) => void;
  cartCount?: number;
  wishlistCount?: number;
  compareCount?: number;
  userDomainsCount?: number;
  onOpenCart?: () => void;
  openCart?: () => void;
  onOpenCompare?: () => void;
  openCompare?: () => void;
  openAiBrain?: () => void;
  onOpenAiBrain?: () => void;
  currency?: Currency;
  setCurrency?: (curr: Currency) => void;
  language?: Language;
  setLanguage?: (lang: Language) => void;
  isDarkMode?: boolean;
  darkMode?: boolean;
  setIsDarkMode?: (val: boolean) => void;
  setDarkMode?: (val: boolean) => void;
  onOpenSearch?: () => void;
  onOpenAuthModal?: () => void;
  onLockSession?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  activeTab,
  siteName = 'Celoxa Ghana Cloud Systems',
  logoUrl,
  setCurrentView,
  setActiveTab,
  cartCount = 0,
  wishlistCount = 0,
  compareCount = 0,
  userDomainsCount = 0,
  onOpenCart,
  openCart,
  onOpenCompare,
  openCompare,
  openAiBrain,
  onOpenAiBrain,
  currency = 'USD',
  setCurrency,
  language = 'EN',
  setLanguage,
  isDarkMode,
  darkMode,
  setIsDarkMode,
  setDarkMode,
  onOpenSearch,
  onOpenAuthModal,
  onLockSession,
}) => {
  const [currencyDropdownOpen, setCurrencyDropdownOpen] = useState(false);
  const [isCurrencyConverterOpen, setIsCurrencyConverterOpen] = useState(false);
  const [allPagesOpen, setAllPagesOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [auditModalOpen, setAuditModalOpen] = useState(false);

  // Dynamic WordPress-Style Navigation Menu
  const [primaryMenuItems, setPrimaryMenuItems] = useState<MenuItem[]>(() =>
    menuManagerService.getMenuByLocation('primary_navbar')
  );
  const [brand, setBrand] = useState(() => brandConfigService.getConfig());

  useEffect(() => {
    const updateMenu = () => {
      setPrimaryMenuItems(menuManagerService.getMenuByLocation('primary_navbar'));
    };
    updateMenu();
    const unsub = menuManagerService.subscribe(updateMenu);
    const unsubBrand = brandConfigService.subscribe((cfg) => setBrand(cfg));
    return () => {
      unsub();
      unsubBrand();
    };
  }, []);

  const activeView = currentView || activeTab || 'search';
  const currentUser = systemDatabase.getCurrentUser();
  const isAdminOrStaff = currentUser && ['admin', 'super_admin', 'administrator', 'staff'].includes(currentUser.role);

  const [accessNotice, setAccessNotice] = useState<string | null>(null);
  const triggerAccessNotice = (msg: string) => {
    setAccessNotice(msg);
    setTimeout(() => setAccessNotice((prev) => (prev === msg ? null : prev)), 5000);
  };

  const handleMenuItemClick = (item: MenuItem) => {
    if (item.url.startsWith('http://') || item.url.startsWith('https://')) {
      const a = document.createElement('a');
      a.href = item.url;
      a.target = item.target || '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
      return;
    }
    handleNavigate(item.url, item.visibility === 'admin');
  };

  const handleNavigate = (view: string, isAdminOnly = false) => {
    let target = view;
    if (view === 'ai_brain' || view === 'ai-brain' || view === 'ai_domain_brain' || view === 'domain_brain') {
      handleAiClick();
      return;
    }
    if (view === 'directory') target = 'tlds';
    if (view === 'guides') target = 'academy';
    if (view === 'hosting' || view === 'hosting-packages') target = 'hosting_packages';

    const adminViews = [
      'staff_portal', 'hosting_provision', 'admin_iam', 'admin_hosting_packages',
      'admin_backups', 'website_backups', 'backups', 'admin_faq', 'admin_blog',
      'admin_tld_pricing', 'admin_tlds', 'system_updates', 'admin_updates',
      'update_center', 'settings', 'searsify_hosting', 'searsify', 'feature_audit'
    ];

    if ((isAdminOnly || adminViews.includes(target)) && !isAdminOrStaff) {
      if (target === 'hosting_provision' || target === 'admin_hosting_packages') {
        target = 'hosting_packages';
      } else {
        triggerAccessNotice(`Access restricted: "${view}" requires authorized Administrator or Staff sign-in.`);
        if (onOpenAuthModal) onOpenAuthModal();
        return;
      }
    }

    const clientProtectedViews = ['client_portal', 'dashboard', 'management'];
    if (clientProtectedViews.includes(target) && !currentUser) {
      if (onOpenAuthModal) onOpenAuthModal();
      setAllPagesOpen(false);
      setMobileMenuOpen(false);
      return;
    }

    if (setCurrentView) setCurrentView(target);
    if (setActiveTab) setActiveTab(target);
    setAllPagesOpen(false);
    setMobileMenuOpen(false);
  };

  const handleCartClick = () => {
    if (onOpenCart) onOpenCart();
    else if (openCart) openCart();
  };

  const handleCompareClick = () => {
    if (onOpenCompare) onOpenCompare();
    else if (openCompare) openCompare();
  };

  const handleAiClick = () => {
    if (onOpenAiBrain) onOpenAiBrain();
    else if (openAiBrain) openAiBrain();
    setAllPagesOpen(false);
    setMobileMenuOpen(false);
  };

  const darkVal = isDarkMode ?? darkMode ?? false;
  const handleToggleDark = () => {
    if (setIsDarkMode) setIsDarkMode(!darkVal);
    else if (setDarkMode) setDarkMode(!darkVal);
  };

  const clientPagesList = [
    {
      id: 'home',
      title: 'Celoxa Home & Cloud Portal',
      subtitle: 'Official homepage, featured packages, stats & hosting',
      icon: Globe,
      badge: 'Home',
      color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/80',
      action: () => handleNavigate('home'),
    },
    {
      id: 'client_portal',
      title: 'Client Account Dashboard',
      subtitle: 'Overview, Wallet Balance, Active Services & Orders',
      icon: LayoutGrid,
      badge: 'Client Area',
      color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/80',
      action: () => handleNavigate('client_portal'),
    },
    {
      id: 'search',
      title: 'Domain Search & Registration',
      subtitle: 'Dedicated search system, live TLD availability & instant checkout',
      icon: Search,
      badge: 'Domain System',
      color: 'text-cyan-600 bg-cyan-50 dark:bg-cyan-950/60',
      action: () => handleNavigate('search'),
    },
    {
      id: 'transfer',
      title: 'Transfer Domains to Us',
      subtitle: 'Zero downtime transfer, free WHOIS privacy & +1 Year extension',
      icon: RefreshCw,
      badge: '+1 Year Free',
      color: 'text-blue-500 bg-blue-50 dark:bg-blue-950/60',
      action: () => handleNavigate('transfer'),
    },
    {
      id: 'tlds',
      title: 'TLD Directory Catalog',
      subtitle: 'Browse 500+ extensions (.com, .ai, .io, .online, .org)',
      icon: FolderGit2,
      badge: 'Catalog',
      color: 'text-emerald-500 bg-emerald-50 dark:bg-emerald-950/60',
      action: () => handleNavigate('tlds'),
    },
    {
      id: 'ai_brain',
      title: 'AI Domain Brain Generator',
      subtitle: 'Smart startup naming, valuation & brand generator',
      icon: Sparkles,
      badge: 'AI Powered',
      color: 'text-indigo-500 bg-indigo-50 dark:bg-indigo-950/60',
      action: handleAiClick,
    },
    {
      id: 'bulk',
      title: 'Bulk Operations Hub',
      subtitle: 'Batch domain search, multi-TLD lookup & registration',
      icon: Layers,
      badge: 'Pro Tool',
      color: 'text-amber-500 bg-amber-50 dark:bg-amber-950/60',
      action: () => handleNavigate('bulk'),
    },
    {
      id: 'hosting_packages',
      title: 'Web Hosting & Cloud VPS',
      subtitle: 'cPanel NVMe shared hosting, Managed WordPress & KVM VPS servers',
      icon: Server,
      badge: 'NVMe Speed',
      color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/80',
      action: () => handleNavigate('hosting_packages'),
    },
    {
      id: 'academy',
      title: 'Learning Hub & Academy',
      subtitle: 'Registrar tutorials, ICANN compliance & DNS guides',
      icon: BookOpen,
      badge: 'Docs',
      color: 'text-sky-500 bg-sky-50 dark:bg-sky-950/60',
      action: () => handleNavigate('academy'),
    },
    {
      id: 'blog',
      title: 'Blog & Technical Guides',
      subtitle: 'WordPress optimization, NVMe hosting guides & tech insights',
      icon: FileText,
      badge: 'Articles',
      color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/80',
      action: () => handleNavigate('blog'),
    },
    {
      id: 'faq',
      title: 'Frequently Asked Questions',
      subtitle: 'Domain registrations, migrations, billing & server locations',
      icon: HelpCircle,
      badge: 'Help',
      color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/80',
      action: () => handleNavigate('faq'),
    },
    {
      id: 'privacy',
      title: 'Privacy Policy & Act 843',
      subtitle: 'Data protection charter, GDPR compliance, WHOIS privacy & DPO',
      icon: ShieldCheck,
      badge: 'Legal',
      color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/80',
      action: () => handleNavigate('privacy'),
    },
  ];

  const adminPagesList = [
    {
      id: 'management',
      title: 'Domain Infrastructure & Registrar Hub',
      subtitle: 'Registrar API sync, EPP authorization keys, authoritative DNS audits',
      icon: Building2,
      badge: 'Admin Only',
      color: 'text-purple-600 bg-purple-50 dark:bg-purple-950/80',
      action: () => handleNavigate('management', true),
    },
    {
      id: 'admin_faq',
      title: 'FAQ Admin Manager',
      subtitle: 'Manage and update frequently asked questions shown on the site',
      icon: HelpCircle,
      badge: 'Admin FAQ',
      color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/80',
      action: () => handleNavigate('settings'),
    },
    {
      id: 'admin_blog',
      title: 'Blog Editorial System',
      subtitle: 'Write, publish, and moderate articles and reader comments',
      icon: FileText,
      badge: 'Admin Blog',
      color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/80',
      action: () => handleNavigate('settings'),
    },
    {
      id: 'backups',
      title: 'Website Backups & Disaster Recovery Studio',
      subtitle: 'Full site snapshots, MySQL database archives, 1-click restore & offsite cloud replication',
      icon: FolderArchive,
      badge: 'Admin DR',
      color: 'text-teal-600 bg-teal-50 dark:bg-teal-950/80',
      action: () => handleNavigate('admin_backups', true),
    },
    {
      id: 'visitor_analytics',
      title: 'Visitor Analytics & Trends',
      subtitle: 'Monthly domain search trends, conversion rates & traffic insights',
      icon: TrendingUp,
      badge: 'Admin Analytics',
      color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/80',
      action: () => handleNavigate('visitor_analytics', true),
    },
    {
      id: 'admin_hosting_packages',
      title: 'Hosting Packages Manager',
      subtitle: 'Create, edit & publish Web Hosting and KVM VPS plans live',
      icon: Server,
      badge: 'Admin Catalog',
      color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/80',
      action: () => handleNavigate('admin_hosting_packages', true),
    },
    {
      id: 'searsify_hosting',
      title: 'Searsify Hosting Automation (WHM/cPanel)',
      subtitle: 'Multi-server cluster, smart allocation, capacity alerts & auto-provisioning',
      icon: Server,
      badge: 'Searsify Cluster',
      color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/80',
      action: () => handleNavigate('searsify_hosting', true),
    },
    {
      id: 'hosting_provision',
      title: 'Hosting Auto-Provisioning System',
      subtitle: 'cPanel, DirectAdmin, Plesk & Cloud instant account builds',
      icon: Server,
      badge: 'Admin Only',
      color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/80',
      action: () => handleNavigate('hosting_provision', true),
    },
    {
      id: 'staff_portal',
      title: 'Staff Operations Portal',
      subtitle: 'Internal ticketing desk, server health & client lookup',
      icon: Headphones,
      badge: 'Staff Only',
      color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/80',
      action: () => handleNavigate('staff_portal', true),
    },
    {
      id: 'security_center',
      title: 'Security Command Center (SOC)',
      subtitle: 'Central security status, WAF, rate limits, brute-force, active sessions & audits',
      icon: ShieldAlert,
      badge: 'SOC & WAF',
      color: 'text-rose-600 bg-rose-50 dark:bg-rose-950/80',
      action: () => handleNavigate('security_center', true),
    },
    {
      id: 'admin_iam',
      title: 'Admin IAM & Staff Access',
      subtitle: 'Manage RBAC permissions, invite staff & audit security logs',
      icon: ShieldCheck,
      badge: 'Admin IAM',
      color: 'text-purple-600 bg-purple-50 dark:bg-purple-950/80',
      action: () => handleNavigate('admin_iam', true),
    },
    {
      id: 'admin_seo',
      title: 'Search Engine Optimization (SEO) & XML Sitemaps',
      subtitle: 'Google Search Console verification, XML sitemaps, SERP rankings & AI keyword optimizer',
      icon: Sparkles,
      badge: 'Rank #1',
      color: 'text-cyan-600 bg-cyan-50 dark:bg-cyan-950/80',
      action: () => handleNavigate('seo_system', true),
    },
    {
      id: 'settings',
      title: 'System Settings Control Panel',
      subtitle: 'Global parameters, anti-spam, SMTP, security & currency sync',
      icon: Settings,
      badge: 'Admin Panel',
      color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/80',
      action: () => handleNavigate('settings', true),
    },
    {
      id: 'feature_audit',
      title: 'System Feature Capability Audit Matrix',
      subtitle: 'Specs for Currency, Anti-Spam, Hosting, Domains & PDFs',
      icon: ShieldAlert,
      badge: 'Audit Specs',
      color: 'text-rose-600 bg-rose-50 dark:bg-rose-950/80',
      action: () => {
        if (!isAdminOrStaff) {
          triggerAccessNotice('Access restricted: Capability matrix logs require Admin or Staff sign-in.');
          if (onOpenAuthModal) onOpenAuthModal();
          return;
        }
        setAuditModalOpen(true);
        setAllPagesOpen(false);
        setMobileMenuOpen(false);
      },
    },
  ];

  const effectiveSiteName = brand.appName || siteName;
  const effectiveLogoUrl = logoUrl || brand.logoUrl;

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md transition-colors">
      {accessNotice && (
        <div className="bg-amber-600 text-white text-xs font-bold px-4 py-2 flex items-center justify-between gap-3">
          <span>{accessNotice}</span>
          <button onClick={() => setAccessNotice(null)} className="p-0.5 hover:bg-white/20 rounded">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-2 sm:gap-4">
          
          {/* Logo & Brand */}
          <div className="flex items-center gap-3 xl:gap-6 min-w-0">
            <button 
              onClick={() => handleNavigate('home')}
              className="flex items-center gap-2 sm:gap-2.5 text-left focus:outline-none group shrink-0 min-w-0"
            >
              {effectiveLogoUrl ? (
                <div className="h-9 sm:h-10 px-1.5 sm:px-2 bg-slate-900/10 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-center overflow-hidden shadow-sm group-hover:scale-105 transition-transform shrink-0">
                  <img src={effectiveLogoUrl} alt={effectiveSiteName} className="h-6 sm:h-7 w-auto object-contain max-w-[100px] sm:max-w-[140px]" />
                </div>
              ) : (
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20 group-hover:scale-105 transition-transform shrink-0">
                  <Globe className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className="font-extrabold text-sm sm:text-base lg:text-xl tracking-tight text-slate-900 dark:text-white truncate max-w-[160px] xs:max-w-[220px] sm:max-w-[300px] md:max-w-none">{effectiveSiteName}</span>
                </div>
                <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 font-medium -mt-0.5 truncate hidden sm:block">Accredited Cloud & Domain Platform</p>
              </div>
            </button>

            {/* Desktop Navigation Links - Dynamically Rendered from WordPress Menu Manager */}
            <nav className="hidden lg:flex items-center gap-1">
              {primaryMenuItems.map((item) => {
                const IconComponent = NAV_ICON_MAP[item.icon || 'Globe'] || Globe;
                const isCurrent = activeView === item.url || (item.url === 'client_portal' && activeView === 'dashboard');

                // Check role visibility
                if (item.visibility === 'admin' && !isAdminOrStaff) return null;
                if (item.visibility === 'authenticated' && !currentUser) return null;
                if (item.visibility === 'guest' && currentUser) return null;

                return (
                  <button
                    key={item.id}
                    onClick={() => handleMenuItemClick(item)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs ${
                      isCurrent
                        ? 'bg-blue-600 text-white font-extrabold shadow-sm'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <IconComponent className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                    {item.badge && (
                      <span className={`px-1.5 py-0.2 text-[9px] font-black rounded ${item.badgeColor || 'bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-200'}`}>
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}

              {/* ALL PAGES MEGA MENU DROPDOWN BUTTON */}
              <SmartDropdown
                isOpen={allPagesOpen}
                onClose={() => setAllPagesOpen(false)}
                title="Site Directory & Navigation"
                width={384}
                align="left"
                trigger={
                  <button
                    onClick={() => setAllPagesOpen(!allPagesOpen)}
                    className={`px-3 py-2 rounded-lg text-xs font-extrabold transition-all flex items-center gap-1.5 border ${
                      allPagesOpen
                        ? 'bg-indigo-600 text-white border-indigo-500 shadow-md'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                    title="View All Site Pages"
                    aria-haspopup="true"
                    aria-expanded={allPagesOpen}
                  >
                    <LayoutGrid className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" />
                    <span>All Pages</span>
                    <ChevronDown className={`w-3 h-3 transition-transform ${allPagesOpen ? 'rotate-180' : ''}`} />
                  </button>
                }
              >
                <div className="p-3 text-xs">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800 px-1">
                    <div className="flex items-center gap-2">
                      <Compass className="w-4 h-4 text-indigo-500" />
                      <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">Site Directory & Navigation</span>
                    </div>
                    <span className="text-[10px] font-bold text-slate-400">12 Total Pages</span>
                  </div>

                  {/* SECTION 1: CLIENT ACCESSIBLE PAGES */}
                  <div className="space-y-1 mb-3">
                    <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/40 rounded-lg flex items-center justify-between">
                      <span>Client Portal Pages</span>
                      <span className="text-[9px] font-bold text-slate-400">Public / Client Access</span>
                    </div>

                    {clientPagesList.map((page) => {
                      const PageIcon = page.icon;
                      const isCurrent = activeView === page.id;
                      return (
                        <button
                          key={page.id}
                          onClick={() => {
                            setAllPagesOpen(false);
                            page.action();
                          }}
                          className={`w-full text-left p-2 rounded-xl transition-all flex items-start gap-2.5 group ${
                            isCurrent
                              ? 'bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/60'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-transparent'
                          }`}
                        >
                          <div className={`p-1.5 rounded-lg shrink-0 ${page.color}`}>
                            <PageIcon className="w-3.5 h-3.5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                                {page.title}
                              </span>
                              {page.badge && (
                                <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                                  {page.badge}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5 line-clamp-1">
                              {page.subtitle}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* SECTION 2: ADMIN & STAFF RESTRICTED SYSTEM - ONLY DISPLAYED FOR ADMIN/STAFF */}
                  {isAdminOrStaff && (
                    <div className="space-y-1">
                      <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400 bg-rose-50/50 dark:bg-rose-950/40 rounded-lg flex items-center justify-between">
                        <div className="flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3 text-rose-500" />
                          <span>Admin & Staff System Control</span>
                        </div>
                        <span className="text-[9px] font-bold text-amber-500">
                          Admin Granted
                        </span>
                      </div>

                      {adminPagesList.map((page) => {
                        const PageIcon = page.icon;
                        const isCurrent = activeView === page.id;
                        return (
                          <button
                            key={page.id}
                            onClick={() => {
                              setAllPagesOpen(false);
                              page.action();
                            }}
                            className={`w-full text-left p-2 rounded-xl transition-all flex items-start gap-2.5 group relative ${
                              isCurrent
                                ? 'bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/60'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-transparent'
                            }`}
                          >
                            <div className={`p-1.5 rounded-lg shrink-0 ${page.color}`}>
                              <PageIcon className="w-3.5 h-3.5" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors flex items-center gap-1">
                                  {page.title}
                                </span>
                                {page.badge && (
                                  <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 shrink-0">
                                    {page.badge}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5 line-clamp-1">
                                {page.subtitle}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </SmartDropdown>
            </nav>
          </div>

          {/* Right Action Bar */}
          <div className="flex items-center gap-1.5 sm:gap-3">
            {/* Global Search Button - Compact on Mobile */}
            {onOpenSearch && (
              <button
                onClick={onOpenSearch}
                className="p-2 sm:px-2.5 sm:py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center gap-1.5 transition-colors text-xs font-bold shrink-0"
                title="Global Search (Ctrl+K)"
                aria-label="Search"
              >
                <Search className="w-4 h-4 text-emerald-500" />
                <span className="hidden sm:inline">Search</span>
              </button>
            )}
            
            {/* Currency Selector & Real-Time Converter - Hidden on mobile screens, accessible inside Mobile Drawer */}
            <div className="hidden sm:flex items-center gap-1.5">
              <SmartDropdown
                isOpen={currencyDropdownOpen}
                onClose={() => setCurrencyDropdownOpen(false)}
                title="Select Currency"
                width={220}
                align="right"
                trigger={
                  <button
                    onClick={() => setCurrencyDropdownOpen(!currencyDropdownOpen)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 transition-colors shrink-0"
                    aria-haspopup="true"
                    aria-expanded={currencyDropdownOpen}
                  >
                    <span>{currency} ({CURRENCY_RATES[currency]?.symbol})</span>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                  </button>
                }
              >
                <div className="py-1">
                  <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">Select Currency</div>
                  {Object.keys(CURRENCY_RATES).map((curr) => (
                    <button
                      key={curr}
                      onClick={() => {
                        if (setCurrency) setCurrency(curr as Currency);
                        setCurrencyDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 text-xs font-medium flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors ${
                        currency === curr ? 'text-blue-600 dark:text-blue-400 font-bold bg-blue-50/50 dark:bg-blue-900/20' : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span>{CURRENCY_RATES[curr].name}</span>
                      <span className="font-mono text-slate-400">{CURRENCY_RATES[curr].symbol}</span>
                    </button>
                  ))}
                  <div className="p-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      onClick={() => {
                        setCurrencyDropdownOpen(false);
                        setIsCurrencyConverterOpen(true);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-blue-600 dark:text-blue-400 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-colors"
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                      <span>Currency Converter</span>
                    </button>
                  </div>
                </div>
              </SmartDropdown>

              <button
                onClick={() => setIsCurrencyConverterOpen(true)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 transition-colors shrink-0"
                title="Open Real-Time Currency Converter"
                aria-label="Open Currency Converter"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Cart Drawer Button - Prominent & Compact */}
            <button
              onClick={handleCartClick}
              className="relative p-2 sm:px-3 sm:py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center gap-1.5 sm:gap-2 shadow-md shadow-blue-600/20 transition-all hover:scale-[1.02] active:scale-[0.98] shrink-0"
              title={currentUser ? 'Shopping Cart' : 'Sign in to View Cart'}
              aria-label="Shopping Cart"
            >
              <ShoppingCart className="w-4 h-4" />
              <span className="hidden sm:inline">Cart</span>
              {currentUser ? (
                <span className="px-1.5 py-0.2 sm:py-0.5 rounded-full bg-white/20 text-white text-[10px] sm:text-[11px] font-bold">
                  {cartCount}
                </span>
              ) : (
                <span className="px-1.5 py-0.2 sm:py-0.5 rounded-full bg-amber-400/30 text-amber-100 text-[10px] sm:text-[11px] font-bold flex items-center gap-0.5" title="Login Required">
                  <User className="w-2.5 h-2.5" />
                </span>
              )}
            </button>

            {/* Direct Google Login Quick Button on Frontend Header */}
            {!currentUser && (
              <button
                type="button"
                onClick={onOpenAuthModal}
                className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-extrabold text-xs shadow-sm hover:shadow transition-all shrink-0"
                title="Sign in with Google"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <span>Google Login</span>
              </button>
            )}

            {/* User Account / Auth Button - Compact on Mobile */}
            <button
              onClick={onOpenAuthModal}
              className="p-1.5 sm:px-3 sm:py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-extrabold text-xs flex items-center gap-2 transition-all shadow-sm shrink-0"
              title="Client Account & Profile"
              aria-label="User Profile"
            >
              {currentUser ? (
                <>
                  <img
                    src={currentUser.avatarUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(currentUser.fullName || currentUser.email)}`}
                    alt="User Avatar"
                    className="w-6 h-6 sm:w-5 sm:h-5 rounded-full object-cover border border-blue-500"
                  />
                  <span className="hidden md:inline">{currentUser.fullName.split(' ')[0]}</span>
                  <span className="hidden md:inline px-1.5 py-0.2 text-[9px] bg-emerald-500/20 text-emerald-400 rounded font-black uppercase">
                    {currentUser.role}
                  </span>
                </>
              ) : (
                <>
                  <User className="w-4 h-4 text-indigo-500" />
                  <span className="hidden sm:inline">Sign In</span>
                </>
              )}
            </button>

            {/* Mobile Menu Toggle - Clean Touch Target */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 flex items-center justify-center shrink-0"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5 text-rose-500" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu - COMPLETE CLEAN CONTROLS */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-4 space-y-4 max-h-[85vh] overflow-y-auto animate-in slide-in-from-top-2 shadow-2xl">
          
          {/* USER ACCOUNT QUICK CARD */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
            {currentUser ? (
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={currentUser.avatarUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(currentUser.fullName || currentUser.email)}`}
                  alt={currentUser.fullName}
                  className="w-10 h-10 rounded-full object-cover border-2 border-blue-500 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-black text-slate-900 dark:text-white truncate">
                    {currentUser.fullName}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {currentUser.email}
                  </div>
                  <span className="inline-block mt-0.5 px-1.5 py-0.2 text-[9px] bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 rounded font-black uppercase">
                    {currentUser.role}
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-black text-slate-900 dark:text-white">Guest User</div>
                  <div className="text-[11px] text-slate-500">Sign in to manage domains & billing</div>
                </div>
              </div>
            )}

            <button
              onClick={() => {
                if (onOpenAuthModal) onOpenAuthModal();
                setMobileMenuOpen(false);
              }}
              className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm shrink-0"
            >
              {currentUser ? 'Manage' : 'Sign In'}
            </button>
          </div>

          {/* QUICK PREFERENCES TOOLBAR: CURRENCY & THEME & LOCK */}
          <div className="space-y-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Display Currency
              </span>
              <span className="text-[10px] font-mono font-bold text-blue-600 dark:text-blue-400">
                Active: {currency} ({CURRENCY_RATES[currency]?.symbol})
              </span>
            </div>

            {/* Interactive Currency Chips for Mobile */}
            <div className="grid grid-cols-3 gap-1.5">
              {Object.keys(CURRENCY_RATES).map((curr) => {
                const isSelected = currency === curr;
                return (
                  <button
                    key={curr}
                    onClick={() => {
                      if (setCurrency) setCurrency(curr as Currency);
                    }}
                    className={`py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-all ${
                      isSelected
                        ? 'bg-blue-600 text-white shadow-sm ring-1 ring-blue-400'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <span>{curr}</span>
                    <span className="text-[10px] opacity-75 font-mono">({CURRENCY_RATES[curr].symbol})</span>
                  </button>
                );
              })}
            </div>

            {/* Quick Button to Open Live Currency Converter */}
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                setIsCurrencyConverterOpen(true);
              }}
              className="w-full mt-2 py-2 px-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-bold flex items-center justify-center gap-2 hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-colors shadow-sm"
            >
              <ArrowRightLeft className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Open Currency Converter (Live FX Rates)</span>
            </button>
          </div>

          {/* GLOBAL SEARCH TRIGGER */}
          {onOpenSearch && (
            <button
              onClick={() => {
                onOpenSearch();
                setMobileMenuOpen(false);
              }}
              className="w-full p-2.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs font-extrabold text-emerald-800 dark:text-emerald-300 flex items-center justify-center gap-2 shadow-sm"
            >
              <Search className="w-4 h-4 text-emerald-500" />
              <span>Universal Search (Domains, Billing, Hosting)</span>
            </button>
          )}

          {/* GROUP 1: CLIENT PORTAL PAGES */}
          <div className="space-y-1">
            <div className="text-[10px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400 px-2 pb-1 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span>Client Services & Tools ({clientPagesList.length})</span>
              <span className="text-blue-500 font-bold">Fast Access</span>
            </div>

            <div className="space-y-1 pt-1">
              {clientPagesList.map((page) => {
                const PageIcon = page.icon;
                const isCurrent = activeView === page.id;
                return (
                  <button
                    key={page.id}
                    onClick={page.action}
                    className={`w-full text-left p-2.5 rounded-xl transition-all flex items-center justify-between gap-3 ${
                      isCurrent
                        ? 'bg-blue-600 text-white font-extrabold shadow-sm'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${isCurrent ? 'bg-white/20 text-white' : page.color}`}>
                        <PageIcon className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold leading-tight">{page.title}</div>
                        <p className={`text-[10px] leading-tight mt-0.5 ${isCurrent ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'}`}>
                          {page.subtitle}
                        </p>
                      </div>
                    </div>
                    {page.badge && (
                      <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full ${
                        isCurrent ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}>
                        {page.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* GROUP 2: ADMIN & STAFF SYSTEM CONTROL - ONLY DISPLAYED FOR ADMIN/STAFF */}
          {isAdminOrStaff && (
            <div className="space-y-1">
              <div className="text-[10px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400 px-2 pb-1 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-rose-500" />
                  <span>Admin & Staff Control ({adminPagesList.length})</span>
                </span>
                <span className="text-amber-500 font-bold">Granted</span>
              </div>

              <div className="space-y-1 pt-1">
                {adminPagesList.map((page) => {
                  const PageIcon = page.icon;
                  const isCurrent = activeView === page.id;
                  return (
                    <button
                      key={page.id}
                      onClick={page.action}
                      className={`w-full text-left p-2.5 rounded-xl transition-all flex items-center justify-between gap-3 ${
                        isCurrent
                          ? 'bg-rose-600 text-white font-extrabold shadow-sm'
                          : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-lg ${isCurrent ? 'bg-white/20 text-white' : page.color}`}>
                          <PageIcon className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-xs font-bold leading-tight flex items-center gap-1">
                            {page.title}
                          </div>
                          <p className={`text-[10px] leading-tight mt-0.5 ${isCurrent ? 'text-rose-100' : 'text-slate-500 dark:text-slate-400'}`}>
                            {page.subtitle}
                          </p>
                        </div>
                      </div>
                      {page.badge && (
                        <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full ${
                          isCurrent ? 'bg-white/20 text-white' : 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                        }`}>
                          {page.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SYSTEM FEATURE AUDIT MATRIX MODAL */}
      <FeatureAuditMatrixModal
        isOpen={auditModalOpen}
        onClose={() => setAuditModalOpen(false)}
      />

      {/* REAL-TIME CURRENCY CONVERTER MODAL */}
      <CurrencyConverterModal
        isOpen={isCurrencyConverterOpen}
        onClose={() => setIsCurrencyConverterOpen(false)}
        activeCurrency={currency}
        onSelectCurrency={(curr) => {
          if (setCurrency) setCurrency(curr);
        }}
      />
    </header>
  );
};
