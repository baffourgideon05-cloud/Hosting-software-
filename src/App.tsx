import React, { useState, useEffect, useRef } from 'react';
import { X, Sparkles, ShoppingCart, ArrowRight, Zap, CheckCircle2 } from 'lucide-react';
import { 
  validateHostingDomain, 
  normalizeHostingDomainInput, 
  DEFAULT_SYSTEM_NAMESERVERS 
} from './utils/hostingDomainValidation';
import { commerceEngine } from './services/commerceEngine';
import { 
  Navbar, 
  HeroSearch, 
  SearchFiltersBar, 
  DomainCard, 
  DomainComparisonModal, 
  WhoisModal, 
  RegistrationWizardModal, 
  FloatingCartDrawer, 
  AiDomainBrainModal, 
  BulkDomainTools, 
  DomainManagementHub, 
  TldDirectoryView, 
  LearningHubView, 
  Footer,
  GlobalAccountSearchModal,
  AdminImpersonationBanner,
  SystemSettingsView,
  HostingProvisionSystem,
  AuthModal,
  VikalinkHomepage,
  StaffPortalView,
  AdminIamManagement,
  InactivityLockModal,
  ClientDashboard,
  VisitorAnalyticsDashboard,
  HostingPackagesFrontendPage,
  AdminHostingPackagesManager,
  AccessDeniedModal,
  PrivilegedPortalGatewayModal,
  WebsiteBackupManagerHub,
  DomainSearchSystemPage,
  BlogSystemView,
  FaqPageView,
  AdminFaqManager,
  AdminBlogManager,
  FloatingWhatsAppWidget,
  AdminTldPricingManager,
  AdminSystemUpdateCenter,
  DomainTransferLandingView,
  SearsifyHostingHub,
  SeoSystemDashboard,
  PrivacyPolicyView,
  AdminSecurityCommandCenter,
  DomainBrokerModal,
  DomainTransferModal,
  HostingCheckoutPage
} from './components';

import { 
  DomainResult, 
  CartItem, 
  Currency, 
  ViewMode, 
  RegisteredDomain,
  PaymentMethodSettings,
  PaymentSubmission,
  ImpersonationState,
  GlobalSearchResultItem,
  WhmcsHostingPackage,
  HostingPlan,
  HostingBillingCycle
} from './types';

import { 
  generateDomainResults, 
  filterAndSortResults, 
  getLiveSearchSuggestions,
  enrichResultsWithLiveAvailability,
  formatPrice,
  getCartItemLineGhs,
  CURRENCY_RATES
} from './utils/domainSearchEngine';

import { INITIAL_REGISTERED_DOMAINS } from './data/mockRegisteredDomains';
import { DEFAULT_PAYMENT_SETTINGS, INITIAL_PAYMENT_SUBMISSIONS } from './data/paymentSettings';
import { MOCK_HOSTING_SERVICES, MOCK_INVOICES, MOCK_SUPPORT_TICKETS } from './data/mockCustomerServices';
import { MOCK_WHMCS_PACKAGES } from './data/mockWhmcsData';
import { systemDatabase, SystemUser } from './services/systemDatabase';
import { cartScopeManager } from './services/cartScopeManager';
import { AccessControlEngine } from './services/accessControlEngine';
import { sessionSecurityManager } from './services/sessionSecurityManager';
import { realTimeAnalyticsEngine } from './services/realTimeAnalyticsEngine';
import { ShieldAlert, LogIn, X as CloseIcon } from 'lucide-react';

export default function App() {
  // Navigation & View Mode - Defaults to 'home' showcasing the frontend image slider & portal
  const [currentView, setCurrentView] = useState<string>('home');
  const [viewMode, setViewMode] = useState<ViewMode>('card');

  // RBAC Access Denied State
  const [accessDeniedState, setAccessDeniedState] = useState<{
    isOpen: boolean;
    reason: string;
    attemptedView: string;
    redirectView: string;
  }>({
    isOpen: false,
    reason: '',
    attemptedView: '',
    redirectView: 'client_portal',
  });

  // Central Router Handler with RBAC Guard
  const handleNavigateView = (targetViewKey: string) => {
    let normalized = targetViewKey;
    if (normalized === 'client-portal' || normalized === 'dashboard') normalized = 'client_portal';
    if (normalized === 'domain-transfer' || normalized === 'domain_transfer' || normalized === 'transfers') normalized = 'transfer';
    if (normalized === 'hosting' || normalized === 'hosting-packages') normalized = 'hosting_packages';
    if (normalized === 'seo' || normalized === 'seo_manager' || normalized === 'seo_optimizer' || normalized === 'sitemap' || normalized === 'sitemaps') normalized = 'seo_system';
    if (normalized === 'ai_brain' || normalized === 'ai-brain' || normalized === 'ai_domain_brain' || normalized === 'domain_brain') {
      setIsAiBrainOpen(true);
      return;
    }
    if (normalized === 'privacy-policy' || normalized === 'privacy_policy') normalized = 'privacy';

    const user = systemDatabase.getCurrentUser();
    const isStaffOrAdmin = Boolean(
      user && (
        ['admin', 'super_admin', 'administrator', 'staff'].includes(user.role) ||
        ['admin', 'super_admin', 'administrator', 'staff'].includes(user.platformRole || '')
      )
    );

    // If an unauthorized client attempts to navigate to hosting_provision, redirect seamlessly to client hosting packages
    if (normalized === 'hosting_provision' && !isStaffOrAdmin) {
      normalized = 'hosting_packages';
    }

    const result = AccessControlEngine.canAccessView(user, normalized);

    if (!result.allowed) {
      if (normalized === 'hosting_provision' || normalized === 'admin_hosting_packages') {
        setCurrentView('hosting_packages');
        return;
      }
      setAccessDeniedState({
        isOpen: true,
        reason: result.reason || 'Access to this portal view is restricted.',
        attemptedView: targetViewKey,
        redirectView: result.redirectView || 'client_portal',
      });
      return;
    }

    setCurrentView(normalized);
    try {
      realTimeAnalyticsEngine.trackPageView(normalized);
    } catch {}
  };

  // System Database State & Settings Sync
  const [systemSettings, setSystemSettings] = useState(() => systemDatabase.getSettings());
  const systemSettingsRef = useRef(systemSettings);
  systemSettingsRef.current = systemSettings;

  // Universal Search Modal State & Impersonation State
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [sessionTimeoutNotice, setSessionTimeoutNotice] = useState<string | null>(() => {
    return sessionSecurityManager.consumeLogoutNotice();
  });

  // Listen for auto-logout events (after 5 minutes of leaving the site or idle inactivity)
  useEffect(() => {
    // Initialize session security listeners safely after component mount
    sessionSecurityManager.init();

    // Initial check on mount
    const pendingNotice = sessionSecurityManager.consumeLogoutNotice();
    if (pendingNotice) {
      setSessionTimeoutNotice(pendingNotice);
    }

    const unsubscribe = sessionSecurityManager.onAutoLogout((reason) => {
      setSessionTimeoutNotice(reason);
      setCurrentView('search');
      setIsLocked(false);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const [impersonation, setImpersonation] = useState<ImpersonationState>({
    isActive: false,
    adminName: '',
    targetCustomerName: '',
    targetCustomerEmail: '',
    reason: '',
    startedAt: '',
  });

  // Privileged Staff / Admin Gateway State & Undisclosed Path Listeners
  const [isPrivilegedGatewayOpen, setIsPrivilegedGatewayOpen] = useState(false);
  const [privilegedTargetPortal, setPrivilegedTargetPortal] = useState<'staff' | 'admin'>('admin');

  // Listen for hidden / undisclosed staff and admin portal URLs, hashes, and hotkeys
  useEffect(() => {
    const checkPrivilegedPath = () => {
      const hash = window.location.hash.toLowerCase();
      const search = window.location.search.toLowerCase();
      const pathname = window.location.pathname.toLowerCase();

      const staffPath = systemSettings.securityAntiSpam?.staffPortalPath?.toLowerCase() || '/staff/login';
      const adminPath = systemSettings.securityAntiSpam?.adminPortalPath?.toLowerCase() || '/admin/login';

      if (
        hash.includes('staff-login') || 
        hash.includes('staff-portal') || 
        search.includes('portal=staff') || 
        pathname === staffPath ||
        hash === `#${staffPath.replace(/^\//, '')}`
      ) {
        setPrivilegedTargetPortal('staff');
        setIsPrivilegedGatewayOpen(true);
      } else if (
        hash.includes('admin-login') || 
        hash.includes('admin-portal') || 
        search.includes('portal=admin') || 
        pathname === adminPath ||
        hash === `#${adminPath.replace(/^\//, '')}`
      ) {
        setPrivilegedTargetPortal('admin');
        setIsPrivilegedGatewayOpen(true);
      }
    };

    checkPrivilegedPath();
    window.addEventListener('hashchange', checkPrivilegedPath);
    window.addEventListener('popstate', checkPrivilegedPath);

    const handleKeyDown = (e: KeyboardEvent) => {
      // Global Ctrl+K Shortcut for Universal Search
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsGlobalSearchOpen((prev) => !prev);
      }
      // Privileged Hotkeys: Ctrl+Alt+A (Admin) and Ctrl+Alt+S (Staff)
      if ((e.ctrlKey || e.metaKey) && e.altKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setPrivilegedTargetPortal('admin');
        setIsPrivilegedGatewayOpen(true);
      }
      if ((e.ctrlKey || e.metaKey) && e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        setPrivilegedTargetPortal('staff');
        setIsPrivilegedGatewayOpen(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('hashchange', checkPrivilegedPath);
      window.removeEventListener('popstate', checkPrivilegedPath);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [systemSettings.securityAntiSpam?.staffPortalPath, systemSettings.securityAntiSpam?.adminPortalPath]);

  const handleTriggerImpersonation = (custName: string, custEmail: string) => {
    setImpersonation({
      isActive: true,
      adminName: 'Chief Administrator',
      targetCustomerName: custName,
      targetCustomerEmail: custEmail,
      reason: 'Staff Diagnostic Session',
      startedAt: new Date().toLocaleTimeString(),
    });
    setCurrentView('management');
  };

  const handleExitImpersonation = () => {
    setImpersonation({
      isActive: false,
      adminName: '',
      targetCustomerName: '',
      targetCustomerEmail: '',
      reason: '',
      startedAt: '',
    });
  };

  const handleNavigateFromSearch = (item: GlobalSearchResultItem) => {
    if (item.category === 'domain') {
      setCurrentView('management');
    } else if (item.category === 'hosting') {
      setCurrentView('hosting_packages');
    } else {
      setCurrentView('management');
    }
  };

  // Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [searchHistory, setSearchHistory] = useState<string[]>(['celoxaghana.online', 'nexusapp.com', 'venturelabs.ai', 'cloudstack.io']);
  const [suggestions, setSuggestions] = useState<DomainResult[]>([]);
  const [domainResults, setDomainResults] = useState<DomainResult[]>([]);

  // Filter & Sorting State
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [tldFilter, setTldFilter] = useState('All');
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 200]);
  const [sortBy, setSortBy] = useState<'price_asc' | 'price_desc' | 'popular' | 'alpha' | 'score'>('popular');
  const [availabilityOnly, setAvailabilityOnly] = useState(false);

  // Currency & Theme State
  const [currency, setCurrency] = useState<Currency>('GHS');
  const [isDarkMode, setIsDarkMode] = useState(false);

  // Global Cart State: Loaded based on active user authentication (visible only after login)
  const [currentUser, setCurrentUser] = useState<SystemUser | null>(() => systemDatabase.getCurrentUser());
  const currentUserRef = useRef<SystemUser | null>(currentUser);
  currentUserRef.current = currentUser;

  const [cart, setCart] = useState<CartItem[]>(() => {
    const user = systemDatabase.getCurrentUser();
    return user ? cartScopeManager.getCart(user) : [];
  });
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  // Sync cart changes to persistent database storage and scoped manager when logged in
  useEffect(() => {
    if (currentUser) {
      cartScopeManager.setCart(cart, currentUser);
      systemDatabase.savePersistentCart(cart);
    }
  }, [cart, currentUser?.id]);

  // Keep system database state changes (including users, settings) synced
  useEffect(() => {
    const unsubscribe = systemDatabase.subscribe((db) => {
      if (db.settings) {
        setSystemSettings(db.settings);
      }
      const newUser = db.currentUser;
      const prevId = currentUserRef.current?.id;
      const newId = newUser?.id;
      
      if (prevId !== newId) {
        currentUserRef.current = newUser;
        setCurrentUser(newUser);
        if (newUser) {
          cartScopeManager.migrateGuestCartToUser(newUser.id);
          setCart(cartScopeManager.getCart(newUser));
        } else {
          setCart([]);
        }
      }
    });
    return () => unsubscribe();
  }, []);

  const isUserAdminOrStaff = Boolean(
    currentUser && (
      ['admin', 'super_admin', 'administrator', 'staff'].includes(currentUser.role) ||
      ['admin', 'super_admin', 'administrator', 'staff'].includes(currentUser.platformRole || '')
    )
  );

  // Wishlist & Compare State
  const [wishlist, setWishlist] = useState<DomainResult[]>([]);
  const [compareList, setCompareList] = useState<DomainResult[]>([]);
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);

  // Modals
  const [whoisDomain, setWhoisDomain] = useState<string | null>(null);
  const [brokerDomain, setBrokerDomain] = useState<string | null>(null);
  const [transferDomain, setTransferDomain] = useState<string | null>(null);
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [isAiBrainOpen, setIsAiBrainOpen] = useState(false);

  // Hosting Checkout dedicated selection state (Buy New / Already Own / Update Later)
  const [checkoutHostingState, setCheckoutHostingState] = useState<{
    plan: HostingPlan;
    cycle?: HostingBillingCycle | 'monthly' | 'annually' | 'triennially';
  } | null>(null);

  const handleStartHostingCheckout = (
    plan: HostingPlan,
    cycle?: HostingBillingCycle | 'monthly' | 'annually' | 'triennially'
  ) => {
    setCheckoutHostingState({ plan, cycle });
    setCurrentView('hosting_checkout');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // User Registered Domains state (strictly scoped to verified purchases of signed-in user)
  const [userDomains, setUserDomains] = useState<RegisteredDomain[]>(() => {
    const activeU = systemDatabase.getCurrentUser();
    if (!activeU) return [];
    const verified = systemDatabase.getDomainOwnershipRecordsForUser(activeU.id, activeU.email);
    return verified.map((rec) => ({
      id: rec.id,
      domain: rec.domain,
      registeredDate: rec.registeredDate,
      expiryDate: rec.expiryDate,
      autoRenew: rec.autoRenew,
      status: rec.status,
      nameservers: rec.nameservers?.length >= 2 ? rec.nameservers : [...DEFAULT_SYSTEM_NAMESERVERS],
      whoisPrivacy: rec.whoisPrivacy,
      locked: rec.locked,
      authCode: rec.authCode,
      dnsRecords: rec.dnsRecords || [],
      emailForwarding: [],
    }));
  });

  // Keep userDomains reactive to verified purchases in systemDatabase
  useEffect(() => {
    const syncUserDomains = () => {
      const ownedRecords = currentUser
        ? systemDatabase.getDomainOwnershipRecordsForUser(currentUser.id, currentUser.email)
        : [];
      const mappedDomains: RegisteredDomain[] = ownedRecords.map((rec) => ({
        id: rec.id,
        domain: rec.domain,
        registeredDate: rec.registeredDate,
        expiryDate: rec.expiryDate,
        autoRenew: rec.autoRenew,
        status: rec.status,
        nameservers: rec.nameservers,
        whoisPrivacy: rec.whoisPrivacy,
        locked: rec.locked,
        authCode: rec.authCode,
        dnsRecords: rec.dnsRecords || [],
        emailForwarding: [],
      }));
      setUserDomains(mappedDomains);
    };

    syncUserDomains();
    const unsub = systemDatabase.subscribe(syncUserDomains);
    return () => unsub();
  }, [currentUser?.id, currentUser?.email]);
  const [hostingStoreCategory, setHostingStoreCategory] = useState<string>('all');

  // Hosting Packages Catalog State
  const [hostingPackages, setHostingPackages] = useState<WhmcsHostingPackage[]>(() => {
    const stored = systemDatabase.getHostingPackages();
    return stored && stored.length > 0 ? stored : MOCK_WHMCS_PACKAGES;
  });

  const handleAddHostingPackage = (newPkg: WhmcsHostingPackage) => {
    setHostingPackages((prev) => [newPkg, ...prev]);
    systemDatabase.saveHostingPackage(newPkg);
  };

  const handleUpdateHostingPackage = (updatedPkg: WhmcsHostingPackage) => {
    setHostingPackages((prev) => prev.map((p) => (p.id === updatedPkg.id ? updatedPkg : p)));
    systemDatabase.saveHostingPackage(updatedPkg);
  };

  const handleDeleteHostingPackage = (id: string) => {
    setHostingPackages((prev) => prev.filter((p) => p.id !== id));
    systemDatabase.deleteHostingPackage(id);
  };

  // Payment Settings & Submissions State
  const [paymentSettings, setPaymentSettings] = useState<PaymentMethodSettings>(DEFAULT_PAYMENT_SETTINGS);
  const [paymentSubmissions, setPaymentSubmissions] = useState<PaymentSubmission[]>(INITIAL_PAYMENT_SUBMISSIONS);

  const handleAddSubmission = (submission: PaymentSubmission) => {
    setPaymentSubmissions((prev) => [submission, ...prev]);

    // Track checkout conversion telemetry in real-time engine
    try {
      const isUsd = submission.currency === 'USD';
      const ghsRate = CURRENCY_RATES.GHS?.rate || 14.5;
      const currRate = CURRENCY_RATES[submission.currency]?.rate || 1.0;
      const usdAmount = isUsd ? submission.amount : submission.amount / currRate;
      const ghsAmount = isUsd ? submission.amount * ghsRate : submission.amount;
      realTimeAnalyticsEngine.trackCheckoutConversion({
        orderId: submission.orderId || submission.id,
        customerEmail: submission.customerEmail,
        totalUsd: usdAmount,
        totalGhs: ghsAmount,
        itemsCount: submission.domains.length || 1,
        domainNames: submission.domains,
        paymentMethod: submission.paymentMethod,
      });
    } catch {}

    // Only activate domain records if payment is explicitly verified/completed
    if (submission.status === 'completed') {
      const matchedOrder = submission.orderId
        ? commerceEngine.getOrders().find((o) => o.id === submission.orderId)
        : undefined;
      if (matchedOrder && matchedOrder.status !== 'PAID' && matchedOrder.status !== 'COMPLETED') {
        commerceEngine.markOrderPaidAndProvision(
          matchedOrder.id,
          submission.paystackReference || submission.id,
          submission.paymentMethod === 'wallet' ? 'wallet' : 'custom_manual',
          submission.amount
        );
        return;
      }

      if (!matchedOrder) {
        submission.domains.forEach((domName) => {
          const newDom: RegisteredDomain = {
            id: `dom-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
            domain: domName,
            registeredDate: new Date().toISOString().split('T')[0],
            expiryDate: new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString().split('T')[0],
            autoRenew: true,
            status: 'active',
            nameservers: [...DEFAULT_SYSTEM_NAMESERVERS],
            whoisPrivacy: true,
            locked: true,
            authCode: `EPP-${Math.random().toString(36).substring(2, 10).toUpperCase()}`,
            dnsRecords: [
              { id: '1', type: 'A', name: '@', value: '192.0.2.1', ttl: 3600 },
              { id: '2', type: 'CNAME', name: 'www', value: domName, ttl: 3600 },
            ],
            emailForwarding: [],
          };

          setUserDomains((prevD) => {
            if (prevD.some((d) => d.domain === domName)) return prevD;
            return [newDom, ...prevD];
          });

          systemDatabase.recordVerifiedDomainPurchase({
            id: `pur-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            domain: domName,
            orderId: submission.orderId || submission.id,
            paymentId: submission.id,
            customerEmail: submission.customerEmail,
            customerName: submission.customerName || 'Verified Client',
            amountPaid: submission.amount,
            currency: submission.currency,
            paymentMethod: submission.paymentMethod,
            paymentReference: submission.paystackReference || submission.id,
            purchasedAt: new Date().toISOString(),
            registrationYears: 1,
            expiryDate: new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString().split('T')[0],
            status: 'active',
            receiptNumber: `REC-${Date.now().toString().slice(-6)}`,
            nameservers: [...DEFAULT_SYSTEM_NAMESERVERS],
          });
        });
      }
    }
  };

  const handleApproveSubmission = (submissionId: string) => {
    setPaymentSubmissions((prev) =>
      prev.map((sub) => {
        if (sub.id === submissionId) {
          const matchedOrder = sub.orderId
            ? commerceEngine.getOrders().find((o) => o.id === sub.orderId)
            : undefined;
          if (matchedOrder) {
            // Unified provisioning triggers HostingService creation (Active/Pending Domain) + Verified Domains + Emails
            commerceEngine.markOrderPaidAndProvision(
              matchedOrder.id,
              sub.paystackReference || sub.id,
              'custom_manual',
              sub.amount
            );
          } else {
            sub.domains.forEach((domName) => {
              const newDom: RegisteredDomain = {
                id: `dom-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
                domain: domName,
                registeredDate: new Date().toISOString().split('T')[0],
                expiryDate: new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString().split('T')[0],
                autoRenew: true,
                status: 'active',
                nameservers: [...DEFAULT_SYSTEM_NAMESERVERS],
                whoisPrivacy: true,
                locked: true,
                authCode: `EPP-${Math.random().toString(36).substring(2, 10).toUpperCase()}`,
                dnsRecords: [
                  { id: '1', type: 'A', name: '@', value: '192.0.2.1', ttl: 3600 },
                  { id: '2', type: 'CNAME', name: 'www', value: domName, ttl: 3600 },
                ],
                emailForwarding: [],
              };

              setUserDomains((prevD) => {
                if (prevD.some((d) => d.domain === domName)) return prevD;
                return [newDom, ...prevD];
              });

              systemDatabase.recordVerifiedDomainPurchase({
                id: `pur-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                domain: domName,
                orderId: sub.orderId || sub.id,
                paymentId: sub.id,
                customerEmail: sub.customerEmail,
                customerName: sub.customerName || 'Verified Client',
                amountPaid: sub.amount,
                currency: sub.currency,
                paymentMethod: sub.paymentMethod,
                paymentReference: sub.paystackReference || sub.id,
                purchasedAt: new Date().toISOString(),
                registrationYears: 1,
                expiryDate: new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString().split('T')[0],
                status: 'active',
                receiptNumber: `REC-${Date.now().toString().slice(-6)}`,
                nameservers: [...DEFAULT_SYSTEM_NAMESERVERS],
              });
            });
          }

          return { ...sub, status: 'completed' };
        }
        return sub;
      })
    );
  };

  const handleRejectSubmission = (submissionId: string) => {
    setPaymentSubmissions((prev) =>
      prev.map((sub) => (sub.id === submissionId ? { ...sub, status: 'failed' } : sub))
    );
  };

  // Initialize Dark Mode Class
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  // Sequence guards prevent out-of-order async verification responses from overwriting newer searches
  const searchSeqRef = useRef(0);
  const suggestionSeqRef = useRef(0);

  // Initial default domain results
  useEffect(() => {
    const seq = ++searchSeqRef.current;
    const initial = generateDomainResults('apexdomain');
    setDomainResults(initial);
    enrichResultsWithLiveAvailability(initial).then((enriched) => {
      if (seq !== searchSeqRef.current) return;
      setDomainResults(enriched);
    });
  }, []);

  // Handle Search Input Change & Live Verified Suggestions
  const suggestionDebounceRef = useRef<any>(null);

  const handleQueryChange = (text: string) => {
    setSearchQuery(text);
    if (text.trim().length >= 2) {
      const seq = ++suggestionSeqRef.current;
      const liveSugg = getLiveSearchSuggestions(text);
      setSuggestions(liveSugg);

      if (suggestionDebounceRef.current) {
        clearTimeout(suggestionDebounceRef.current);
      }
      suggestionDebounceRef.current = setTimeout(() => {
        enrichResultsWithLiveAvailability(liveSugg).then((enriched) => {
          if (seq !== suggestionSeqRef.current) return;
          setSuggestions(enriched);
        });
      }, 180);
    } else {
      suggestionSeqRef.current++;
      if (suggestionDebounceRef.current) {
        clearTimeout(suggestionDebounceRef.current);
      }
      setSuggestions([]);
    }
  };

  // Perform Search with Authoritative Live Registry Enrichment
  const handleExecuteSearch = (queryToSearch?: string) => {
    const q = (queryToSearch ?? searchQuery).trim();
    if (!q) return;

    const seq = ++searchSeqRef.current;
    setActiveQuery(q);
    setSearchQuery(q);
    const results = generateDomainResults(q);
    setDomainResults(results);
    setSuggestions([]);

    // Query live authoritative DNS / RDAP / WHOIS & brand database asynchronously
    enrichResultsWithLiveAvailability(results).then((enriched) => {
      if (seq !== searchSeqRef.current) return;
      setDomainResults(enriched);
      try {
        const availableTlds = enriched.filter((r) => r.isAvailable).map((r) => r.tld);
        realTimeAnalyticsEngine.trackDomainSearch(q, enriched.length, availableTlds);
      } catch {}
    });

    // Update history
    setSearchHistory((prev) => Array.from(new Set([q, ...prev])).slice(0, 8));
    setCurrentView('search');
  };

  // Retry live registry check for a single unverified domain
  const handleRetryDomainCheck = async (domainName: string) => {
    const target = domainName.toLowerCase().trim();
    const seq = searchSeqRef.current;
    setDomainResults((prev) =>
      prev.map((d) =>
        d.domain.toLowerCase() === target ? { ...d, isCheckingLive: true, statusMessage: 'Retrying live registry check...' } : d
      )
    );
    try {
      const { clearDomainVerificationCache } = await import('./services/universalDomainVerifier');
      clearDomainVerificationCache(target);
      const matching = domainResults.filter((d) => d.domain.toLowerCase() === target);
      if (matching.length === 0) return;
      const enriched = await enrichResultsWithLiveAvailability(matching);
      if (seq !== searchSeqRef.current || enriched.length === 0) return;
      const updatedItem = enriched[0];
      setDomainResults((prev) =>
        prev.map((d) => (d.domain.toLowerCase() === target ? updatedItem : d))
      );
    } catch {
      if (seq !== searchSeqRef.current) return;
      setDomainResults((prev) =>
        prev.map((d) => (d.domain.toLowerCase() === target ? { ...d, isCheckingLive: false } : d))
      );
    }
  };

  const handleClearHistory = () => {
    setSearchHistory([]);
  };

  // Cart Operations (Cart visibility gated by user login status)
  const handleAddToCart = (domain: DomainResult) => {
    const newItem: CartItem = {
      ...domain,
      years: 1,
      privacyProtection: true,
      emailForwarding: true,
      dnssecEnabled: false,
      hostingAddon: false,
    };

    // Track cart addition telemetry
    try {
      const ghsRate = CURRENCY_RATES.GHS?.rate || 15.5;
      realTimeAnalyticsEngine.trackCartAdd({
        name: domain.domain,
        type: 'domain',
        priceUsd: domain.registrationPrice,
        priceGhs: domain.totalPriceGhs ?? domain.priceGhs ?? Number((domain.registrationPrice * ghsRate).toFixed(2)),
      });
    } catch {}

    const activeUser = systemDatabase.getCurrentUser();
    if (!activeUser) {
      // Buffer in guest scope so items migrate seamlessly upon sign in
      cartScopeManager.addItem(newItem, null);
      setIsCartOpen(true);
      return;
    }

    setCart((prev) => {
      const targetDomain = domain.domain?.toLowerCase().trim();
      const exists = prev.some(
        (item) =>
          item.id === newItem.id ||
          (targetDomain &&
            item.domain?.toLowerCase().trim() === targetDomain &&
            item.itemType === newItem.itemType)
      );
      return exists ? prev : [...prev, newItem];
    });
    setIsCartOpen(true);
  };

  const handleHostingAddToCart = (
    pkgOrItemOrList: WhmcsHostingPackage | CartItem | CartItem[],
    boundDomainOrOpenCart?: string | boolean,
    billingCycle: 'monthly' | 'annually' | 'triennially' = 'annually',
    serverRegion: string = 'US-East Equinix NY4'
  ) => {
    const itemsList = Array.isArray(pkgOrItemOrList) ? pkgOrItemOrList : [pkgOrItemOrList];
    const resolvedItems: CartItem[] = [];

    for (const entry of itemsList) {
      if ('itemType' in entry && (entry.itemType === 'hosting' || entry.itemType === 'domain' || !entry.itemType)) {
        const cartEntry = { ...(entry as CartItem) };
        if (cartEntry.itemType === 'hosting' && cartEntry.domainBindingMode !== 'skip_later') {
          const domCheck = validateHostingDomain(cartEntry.domain || '');
          if (!domCheck.valid) {
            return;
          }
          cartEntry.domain = domCheck.normalized;
        } else if (cartEntry.itemType === 'hosting' && cartEntry.domainBindingMode === 'skip_later') {
          cartEntry.domain = '';
        }
        resolvedItems.push(cartEntry);
      } else {
        const pkg = entry as WhmcsHostingPackage;
        const explicitDomain = typeof boundDomainOrOpenCart === 'string' ? boundDomainOrOpenCart : '';
        const targetDomRaw = explicitDomain || userDomains[0]?.domain || '';
        const domCheck = validateHostingDomain(targetDomRaw);
        if (!domCheck.valid) {
          setCurrentView('hosting_packages');
          return;
        }
        const targetDom = domCheck.normalized;
        let price = pkg.priceAnnually;
        let years = 1;

        if (billingCycle === 'monthly') {
          price = pkg.priceMonthly;
          years = 1;
        } else if (billingCycle === 'annually') {
          price = pkg.priceAnnually;
          years = 1;
        } else if (billingCycle === 'triennially') {
          price = pkg.priceAnnually * 2.5;
          years = 3;
        }

        resolvedItems.push({
          id: `cart-hosting-${pkg.id}-${Date.now()}`,
          domain: targetDom,
          tld: targetDom.split('.').pop() || 'com',
          registrationPrice: price,
          renewalPrice: price,
          years,
          privacyProtection: true,
          emailForwarding: true,
          dnssecEnabled: true,
          hostingAddon: false,
          icannFee: 0,
          isPremium: false,
          itemType: 'hosting',
          packageName: pkg.name,
          planId: pkg.id,
          billingCycle,
          serverRegion,
          diskLimitMb: pkg.diskLimitMb,
          bandwidthLimitGb: pkg.bandwidthLimitGb,
          module: pkg.module,
          domainBindingMode: userDomains.some((d) => normalizeHostingDomainInput(d.domain) === targetDom)
            ? 'existing_account'
            : 'existing_external',
        });
      }
    }

    if (resolvedItems.length === 0) return;

    // Track cart addition telemetry
    resolvedItems.forEach((newItem) => {
      try {
        const ghsRate = CURRENCY_RATES.GHS?.rate || 15.5;
        realTimeAnalyticsEngine.trackCartAdd({
          name: newItem.packageName || newItem.domain,
          type: newItem.itemType === 'hosting' ? 'hosting' : 'domain',
          priceUsd: newItem.registrationPrice,
          priceGhs: newItem.totalPriceGhs ?? newItem.priceGhs ?? Number((newItem.registrationPrice * ghsRate).toFixed(2)),
        });
      } catch {}
    });

    const activeUser = systemDatabase.getCurrentUser();
    if (!activeUser) {
      resolvedItems.forEach((item) => cartScopeManager.addItem(item, null));
      setIsCartOpen(true);
      return;
    }

    setCart((prev) => {
      const next = [...prev];
      resolvedItems.forEach((newItem) => {
        const normDom = (newItem.domain || '').toLowerCase().trim();
        const exists = next.some(
          (item) =>
            item.id === newItem.id ||
            (normDom &&
              item.domain?.toLowerCase().trim() === normDom &&
              item.itemType === newItem.itemType)
        );
        if (!exists) next.push(newItem);
      });
      return next;
    });

    setIsCartOpen(true);
  };

  const handleUpdateCartItem = (id: string, patch: Partial<CartItem>) => {
    setCart((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const handleRemoveFromCart = (id: string) => {
    const itemToRemove = cart.find((item) => item.id === id);
    if (itemToRemove) {
      try {
        realTimeAnalyticsEngine.trackCartRemove(itemToRemove.domain || itemToRemove.packageName || id);
      } catch {}
    }
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const handleCheckoutNowDirect = (domain: DomainResult) => {
    const newItem: CartItem = {
      ...domain,
      years: 1,
      privacyProtection: true,
      emailForwarding: true,
      dnssecEnabled: false,
      hostingAddon: false,
    };

    const activeUser = systemDatabase.getCurrentUser();
    if (!activeUser) {
      cartScopeManager.addItem(newItem, null);
      setIsAuthModalOpen(true);
      return;
    }

    setCart((prev) => {
      const targetDomain = domain.domain?.toLowerCase().trim();
      const exists = prev.some(
        (item) =>
          item.id === newItem.id ||
          (targetDomain &&
            item.domain?.toLowerCase().trim() === targetDomain &&
            item.itemType === newItem.itemType)
      );
      return exists ? prev : [...prev, newItem];
    });

    setIsCartOpen(false);
    setIsWizardOpen(true);
  };

  const handleUpdateCartYears = (id: string, years: number) => {
    setCart((prev) =>
      prev.map((item) => (item.id === id ? { ...item, years } : item))
    );
  };

  const handleClearCart = () => {
    setCart([]);
  };

  // Wishlist Toggle
  const handleToggleWishlist = (domain: DomainResult) => {
    setWishlist((prev) => {
      const exists = prev.some((d) => d.id === domain.id);
      if (exists) {
        return prev.filter((d) => d.id !== domain.id);
      } else {
        return [...prev, domain];
      }
    });
  };

  // Compare Toggle
  const handleToggleCompare = (domain: DomainResult) => {
    setCompareList((prev) => {
      const exists = prev.some((d) => d.id === domain.id);
      if (exists) {
        return prev.filter((d) => d.id !== domain.id);
      } else {
        if (prev.length >= 10) return prev; // max 10
        return [...prev, domain];
      }
    });
  };

  const handleRemoveFromCompare = (id: string) => {
    setCompareList((prev) => prev.filter((d) => d.id !== id));
  };

  // Reset Filters
  const handleResetFilters = () => {
    setCategoryFilter('All');
    setTldFilter('All');
    setPriceRange([0, 200]);
    setSortBy('popular');
    setAvailabilityOnly(false);
  };

  // Apply filters and sorting to search results
  const filteredResults = filterAndSortResults(domainResults, {
    category: categoryFilter,
    tld: tldFilter,
    minPrice: priceRange[0],
    maxPrice: priceRange[1],
    sortBy,
    availabilityOnly,
  });

  const cartItemIds = cart.map((i) => i.id);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors duration-200">
      
      {/* Staff Impersonation Sticky Warning Banner */}
      <AdminImpersonationBanner
        impersonation={impersonation}
        onExitImpersonation={handleExitImpersonation}
      />

      {/* Navigation Header */}
      <Navbar
        currentView={currentView}
        setCurrentView={setCurrentView}
        siteName={systemSettings.general.siteName}
        logoUrl={systemSettings.general.logoUrl}
        cartCount={currentUser ? cart.length : 0}
        compareCount={compareList.length}
        wishlistCount={wishlist.length}
        userDomainsCount={userDomains.length}
        currency={currency}
        setCurrency={setCurrency}
        isDarkMode={isDarkMode}
        setIsDarkMode={setIsDarkMode}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenAiBrain={() => setIsAiBrainOpen(true)}
        onOpenSearch={() => setIsGlobalSearchOpen(true)}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
        onLockSession={() => setIsLocked(true)}
      />

      {/* Security Auto-Logout Notification Banner */}
      {sessionTimeoutNotice && (
        <div className="bg-amber-500/10 dark:bg-amber-950/40 border-b border-amber-500/30 text-amber-900 dark:text-amber-200 px-4 py-3 text-xs sm:text-sm animate-in slide-in-from-top-2 relative z-30">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-center sm:text-left">
              <div className="p-1.5 rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400 shrink-0">
                <ShieldAlert className="w-4 h-4" />
              </div>
              <span className="font-semibold">{sessionTimeoutNotice}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => {
                  setSessionTimeoutNotice(null);
                  setIsAuthModalOpen(true);
                }}
                className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-lg shadow-sm flex items-center gap-1.5 transition-all text-xs"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Log In Again</span>
              </button>
              <button
                onClick={() => setSessionTimeoutNotice(null)}
                className="p-1.5 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20 rounded-lg transition-colors"
                title="Dismiss notice"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Maintenance Mode Alert Banner */}
      {systemSettings.general.maintenanceMode && (
        <div className="bg-amber-600 text-white px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-md flex items-center justify-between z-40">
          <div className="flex items-center space-x-2.5 mx-auto">
            <span className="w-2.5 h-2.5 rounded-full bg-white animate-pulse" />
            <span>
              SYSTEM MAINTENANCE IN PROGRESS: An administrator is running a software update or database migration. Normal operations will resume shortly.
            </span>
            {(currentUser?.role === 'administrator' || currentUser?.role === 'super_admin' || currentUser?.platformRole === 'administrator' || currentUser?.platformRole === 'super_admin' || currentUser?.platformRole === 'staff') && (
              <button
                onClick={() => setCurrentView('system_updates')}
                className="ml-3 px-2.5 py-1 bg-white/20 hover:bg-white/30 rounded-lg text-xs font-bold transition-all underline"
              >
                Open Update Center
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 overflow-x-hidden">

        {/* VIEW 0: CLIENT DASHBOARD & CLIENT AREA */}
        {(currentView === 'client_portal' || currentView === 'dashboard') && (
          <ClientDashboard
            registeredDomains={userDomains}
            paymentSubmissions={paymentSubmissions}
            onOpenDomainHub={(domainName) => setCurrentView('management')}
            onNavigateToHostingStore={(catSlug) => {
              if (catSlug) setHostingStoreCategory(catSlug);
              setCurrentView('hosting_packages');
            }}
            onNavigateView={(v) => setCurrentView(v)}
            onExecuteSearch={(query) => {
              setSearchQuery(query);
              handleExecuteSearch(query);
            }}
            isAdmin={currentUser?.role === 'admin' || currentUser?.role === 'super_admin'}
            onTriggerImpersonation={handleTriggerImpersonation}
            currency={currency}
            onOpenSearch={() => setIsGlobalSearchOpen(true)}
            initialTab={currentView}
          />
        )}

        {/* VIEW: DEDICATED HOSTING CHECKOUT & DOMAIN SELECTION */}
        {currentView === 'hosting_checkout' && (
          <HostingCheckoutPage
            plan={checkoutHostingState?.plan || null}
            initialBillingCycle={checkoutHostingState?.cycle}
            currency={currency}
            paymentSettings={paymentSettings}
            paymentSubmissions={paymentSubmissions}
            onBack={() => setCurrentView('hosting_packages')}
            onGoToDashboard={() => setCurrentView('client_portal')}
            onOpenAuthModal={() => setIsAuthModalOpen(true)}
            onAddSubmission={handleAddSubmission}
            onChangePlan={(nextPlan) =>
              setCheckoutHostingState((prev) => ({ plan: nextPlan, cycle: prev?.cycle }))
            }
          />
        )}

        {/* VIEW: OFFICIAL CELOXA HOMEPAGE */}
        {currentView === 'home' && (
          <VikalinkHomepage
            onExecuteSearch={(term) => {
              setSearchQuery(term);
              handleExecuteSearch(term);
              setCurrentView('search');
            }}
            currency={currency}
            onOpenAuthModal={() => setIsAuthModalOpen(true)}
            onOpenHostingModal={() => setCurrentView('hosting_packages')}
            onAddToCart={handleHostingAddToCart}
            onStartHostingCheckout={handleStartHostingCheckout}
            onOpenCart={() => {
              if (!currentUser) {
                setIsAuthModalOpen(true);
              } else {
                setIsCartOpen(true);
              }
            }}
            hostingPackages={hostingPackages}
            cartItems={currentUser ? cart : []}
            userDomains={userDomains.map((d) => d.domain)}
            onNavigateView={(v) => {
              if (
                v === 'hosting' || 
                v === 'hosting-packages' || 
                v === 'hosting_packages' || 
                v === 'hosting_provision' || 
                v === 'hosting_store' ||
                v === 'admin_hosting_packages'
              ) {
                setCurrentView('hosting_packages');
              } else {
                handleNavigateView(v);
              }
            }}
          />
        )}

        {/* VIEW 1: DEDICATED DOMAIN SEARCH SYSTEM PAGE */}
        {(currentView === 'search' || currentView === 'domain_search') && (
          <DomainSearchSystemPage
            searchQuery={searchQuery}
            activeQuery={activeQuery}
            onQueryChange={handleQueryChange}
            onExecuteSearch={handleExecuteSearch}
            onClearSearch={() => {
              setSearchQuery('');
              setActiveQuery('');
            }}
            suggestions={suggestions}
            searchHistory={searchHistory}
            onClearHistory={handleClearHistory}
            onOpenAiBrain={() => setIsAiBrainOpen(true)}
            filteredResults={filteredResults}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            categoryFilter={categoryFilter}
            onCategoryFilterChange={setCategoryFilter}
            tldFilter={tldFilter}
            onTldFilterChange={setTldFilter}
            priceRange={priceRange}
            onPriceRangeChange={setPriceRange}
            sortBy={sortBy}
            onSortByChange={setSortBy}
            availabilityOnly={availabilityOnly}
            onAvailabilityOnlyChange={setAvailabilityOnly}
            onResetFilters={handleResetFilters}
            currency={currency}
            cartItemIds={cartItemIds}
            cartCount={cart.length}
            wishlist={wishlist}
            compareList={compareList}
            onAddToCart={handleAddToCart}
            onCheckoutNowDirect={handleCheckoutNowDirect}
            onToggleWishlist={handleToggleWishlist}
            onToggleCompare={handleToggleCompare}
            onOpenWhois={(dName) => setWhoisDomain(dName)}
            onOpenBroker={(dName) => setBrokerDomain(dName)}
            onOpenTransfer={(dName) => setTransferDomain(dName)}
            onRetryCheck={handleRetryDomainCheck}
            onOpenCart={() => setIsWizardOpen(true)}
            onNavigateView={(v) => handleNavigateView(v)}
          />
        )}

        {/* VIEW 2: BULK DOMAIN TOOLS */}
        {currentView === 'bulk' && (
          <BulkDomainTools
            currency={currency}
            onAddToCart={handleAddToCart}
            cartItemIds={cartItemIds}
          />
        )}

        {/* VIEW: INBOUND DOMAIN TRANSFERS PAGE */}
        {(currentView === 'transfer' || currentView === 'domain_transfer' || currentView === 'transfers') && (
          <DomainTransferLandingView
            currency={currency}
            onNavigateView={(v) => setCurrentView(v)}
            onTransferCompleted={() => {
              setCurrentView('client_portal');
            }}
          />
        )}

        {/* VIEW 3: DOMAIN MANAGEMENT HUB */}
        {currentView === 'management' && (
          <DomainManagementHub
            domains={userDomains}
            setDomains={setUserDomains}
            paymentSubmissions={paymentSubmissions}
            currency={currency}
            onNavigateToHosting={(domain) => setCurrentView('hosting_packages')}
            onOpenSupportTicket={(domain) => setCurrentView('search')}
          />
        )}

        {/* VIEW 4: TLD DIRECTORY */}
        {currentView === 'tlds' && (
          <TldDirectoryView
            currency={currency}
            onSearchTld={(tld) => {
              setSearchQuery(tld);
              handleExecuteSearch(tld);
            }}
            onNavigateAdminTlds={() => setCurrentView('admin_tld_pricing')}
          />
        )}

        {/* VIEW 5: ACADEMY & LEARNING HUB */}
        {currentView === 'academy' && <LearningHubView />}

        {/* VIEW 6: VISITOR ANALYTICS DASHBOARD */}
        {currentView === 'visitor_analytics' && (
          <VisitorAnalyticsDashboard
            currency={currency}
            onNavigate={(view) => setCurrentView(view)}
          />
        )}

        {/* VIEW 7: SYSTEM SETTINGS CONTROL PANEL */}
        {currentView === 'settings' && (
          <SystemSettingsView
            currency={currency}
            settings={systemSettings}
            onSaveSettings={(newSettings) => systemDatabase.updateSettings(newSettings)}
            paymentSettings={paymentSettings}
            onUpdatePaymentSettings={setPaymentSettings}
            paymentSubmissions={paymentSubmissions}
            onApproveSubmission={handleApproveSubmission}
            onRejectSubmission={handleRejectSubmission}
          />
        )}

        {/* SEARSIFY HOSTING AUTOMATION & MULTI-SERVER MANAGEMENT */}
        {(currentView === 'searsify_hosting' || currentView === 'searsify') && (
          <SearsifyHostingHub
            onClose={() => setCurrentView('client_portal')}
          />
        )}

        {/* VIEW 8: HOSTING PROVISION SYSTEM (ADMIN & STAFF INFRASTRUCTURE ONLY) */}
        {currentView === 'hosting_provision' && (
          isUserAdminOrStaff ? (
            <HostingProvisionSystem
              currency={currency}
              onNavigateToSettings={() => handleNavigateView('settings')}
              onNavigateToClientStore={() => setCurrentView('hosting_packages')}
            />
          ) : (
            // Client automatically redirected to the client hosting packages page
            <HostingPackagesFrontendPage
              hostingPackages={hostingPackages}
              cartItems={currentUser ? cart : []}
              onAddToCart={handleHostingAddToCart}
              onStartHostingCheckout={handleStartHostingCheckout}
              onOpenCart={() => {
                if (!currentUser) {
                  setIsAuthModalOpen(true);
                } else {
                  setIsCartOpen(true);
                }
              }}
              userDomains={userDomains.map((d) => d.domain)}
              currency={currency}
              onNavigateView={(v) => handleNavigateView(v)}
              initialCategorySlug={hostingStoreCategory}
            />
          )
        )}

        {/* VIEW 9: STAFF INTERNAL OPERATIONS PORTAL */}
        {currentView === 'staff_portal' && (
          isUserAdminOrStaff ? (
            <StaffPortalView
              currentUser={currentUser || {
                id: 'staff-demo-1',
                email: 'support@celoxaghana.online',
                fullName: 'Kofi Mensah',
                role: 'staff',
                platformRole: 'staff',
                department: 'Technical Support',
                staffTitle: 'Senior Infrastructure Engineer',
                permissions: systemDatabase.getUserPermissions('staff-demo-1')
              }}
              onTriggerImpersonation={(custName, custEmail) => {
                handleTriggerImpersonation(custName, custEmail);
                setCurrentView('management');
              }}
              paymentSettings={paymentSettings}
              onUpdatePaymentSettings={setPaymentSettings}
              paymentSubmissions={paymentSubmissions}
              onApproveSubmission={handleApproveSubmission}
              onRejectSubmission={handleRejectSubmission}
              currency={currency}
            />
          ) : (
            // Non-staff redirected to client portal
            <ClientDashboard
              registeredDomains={userDomains}
              paymentSubmissions={paymentSubmissions}
              currency={currency}
              onOpenDomainHub={(domainName) => setCurrentView('management')}
              onNavigateToHostingStore={(catSlug) => {
                if (catSlug) setHostingStoreCategory(catSlug);
                setCurrentView('hosting_packages');
              }}
              onNavigateView={(v) => handleNavigateView(v)}
              onExecuteSearch={(query) => {
                setSearchQuery(query);
                handleExecuteSearch(query);
              }}
              isAdmin={false}
              onTriggerImpersonation={handleTriggerImpersonation}
              onOpenSearch={() => setIsGlobalSearchOpen(true)}
              initialTab="overview"
            />
          )
        )}

        {/* VIEW 10: ADMIN IDENTITY & ACCESS MANAGEMENT (IAM) */}
        {currentView === 'admin_iam' && (
          isUserAdminOrStaff ? (
            <AdminIamManagement
              currentUser={currentUser || {
                id: 'usr-admin-1',
                email: 'admin@celoxaghana.online',
                fullName: 'Chief Super Admin',
                role: 'super_admin',
                platformRole: 'super_admin',
                department: 'Executive Leadership',
                staffTitle: 'Head of Infrastructure & Security',
                permissions: systemDatabase.getUserPermissions('usr-admin-1')
              }}
            />
          ) : (
            <HostingPackagesFrontendPage
              hostingPackages={hostingPackages}
              cartItems={currentUser ? cart : []}
              onAddToCart={handleHostingAddToCart}
              onStartHostingCheckout={handleStartHostingCheckout}
              onOpenCart={() => {
                if (!currentUser) {
                  setIsAuthModalOpen(true);
                } else {
                  setIsCartOpen(true);
                }
              }}
              userDomains={userDomains.map((d) => d.domain)}
              currency={currency}
              onNavigateView={(v) => handleNavigateView(v)}
              initialCategorySlug={hostingStoreCategory}
            />
          )
        )}

        {/* VIEW 11: FRONTEND HOSTING PACKAGES STOREFRONT */}
        {currentView === 'hosting_packages' && (
          <HostingPackagesFrontendPage
            hostingPackages={hostingPackages}
            cartItems={currentUser ? cart : []}
            onAddToCart={handleHostingAddToCart}
            onStartHostingCheckout={handleStartHostingCheckout}
            onOpenCart={() => {
              if (!currentUser) {
                setIsAuthModalOpen(true);
              } else {
                setIsCartOpen(true);
              }
            }}
            userDomains={userDomains.map((d) => d.domain)}
            currency={currency}
            onNavigateView={(v) => handleNavigateView(v)}
            initialCategorySlug={hostingStoreCategory}
          />
        )}

        {/* VIEW 12: ADMIN HOSTING PACKAGES & SERVER CLUSTER MANAGER */}
        {currentView === 'admin_hosting_packages' && (
          <AdminHostingPackagesManager
            hostingPackages={hostingPackages}
            onAddPackage={handleAddHostingPackage}
            onUpdatePackage={handleUpdateHostingPackage}
            onDeletePackage={handleDeleteHostingPackage}
            currency={currency}
          />
        )}

        {/* VIEW 13: ADMIN WEBSITE BACKUPS & DISASTER RECOVERY STUDIO */}
        {(currentView === 'admin_backups' || currentView === 'website_backups' || currentView === 'backups') && (
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 space-y-6">
            {/* Top Admin Hub Breadcrumbs & Return Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                  <button 
                    onClick={() => setCurrentView('staff_portal')} 
                    className="hover:text-blue-500 transition-colors"
                  >
                    Staff & Admin Area
                  </button>
                  <span>/</span>
                  <span className="text-teal-600 dark:text-teal-400 font-extrabold">Disaster Recovery & Website Backups</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-1 flex items-center gap-2.5">
                  <span>Enterprise Disaster Recovery & Website Backup Studio</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20">
                    Admin Restricted
                  </span>
                </h1>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => setCurrentView('staff_portal')}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 hover:border-slate-600 transition-all shadow-sm"
                >
                  Return to Staff Portal
                </button>
                <button
                  onClick={() => setCurrentView('settings')}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-md shadow-indigo-600/20 transition-all"
                >
                  System Settings
                </button>
              </div>
            </div>

            {/* Hub Component in Staff/Admin Mode */}
            <WebsiteBackupManagerHub 
              isStaffPortal={true} 
              isStaffView={true}
              onBack={() => setCurrentView('staff_portal')}
            />
          </div>
        )}

        {/* VIEW 14: FRONTEND BLOG & ARTICLES READER */}
        {(currentView === 'blog' || currentView === 'articles') && (
          <BlogSystemView
            onNavigateHome={() => setCurrentView('home')}
            onNavigateToHosting={() => setCurrentView('hosting_packages')}
            onNavigateToAdmin={() => setCurrentView('settings')}
          />
        )}

        {/* VIEW 15: FREQUENTLY ASKED QUESTIONS KNOWLEDGEBASE */}
        {(currentView === 'faq' || currentView === 'faqs' || currentView === 'knowledgebase') && (
          <FaqPageView
            onNavigateHome={() => setCurrentView('home')}
            onNavigateToHosting={() => setCurrentView('hosting_packages')}
            onNavigateToBlog={() => setCurrentView('blog')}
            onNavigateToAdmin={() => setCurrentView('settings')}
          />
        )}

        {/* VIEW 16: DIRECT ADMIN FAQ MANAGER */}
        {currentView === 'admin_faq' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <AdminFaqManager onNavigateToPreview={() => setCurrentView('faq')} />
          </div>
        )}

        {/* VIEW 17: DIRECT ADMIN BLOG MANAGER */}
        {currentView === 'admin_blog' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <AdminBlogManager onNavigateToBlog={() => setCurrentView('blog')} />
          </div>
        )}

        {/* VIEW 18: DOMAIN TLD PRICING & TAX CONTROL (GH₵) */}
        {(currentView === 'admin_tld_pricing' || currentView === 'admin_tlds') && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <AdminTldPricingManager 
              currentUser={systemDatabase.getCurrentUser()}
              currency={currency}
              onBack={() => setCurrentView('staff_portal')}
            />
          </div>
        )}

        {/* VIEW 19: ENTERPRISE SOFTWARE UPDATE & AUTOMATIC UPDATE MANAGEMENT SYSTEM */}
        {(currentView === 'admin_updates' || currentView === 'system_updates' || currentView === 'update_center') && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <AdminSystemUpdateCenter onNavigate={setCurrentView} />
          </div>
        )}

        {/* VIEW 20: SEARCH ENGINE OPTIMIZATION (SEO) & XML SITEMAP EXTENSION SUITE (ADMIN ONLY) */}
        {(currentView === 'seo_system' || currentView === 'seo' || currentView === 'sitemaps') && (
          isUserAdminOrStaff ? (
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                  <button 
                    onClick={() => setCurrentView('staff_portal')} 
                    className="hover:text-blue-500 transition-colors cursor-pointer"
                  >
                    Admin Operations Portal
                  </button>
                  <span>/</span>
                  <span className="text-slate-800 dark:text-white font-black">Search Engine Optimization (SEO) &amp; XML Sitemaps</span>
                </div>
                <button
                  onClick={() => setCurrentView('staff_portal')}
                  className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  Return to Admin Area
                </button>
              </div>
              <SeoSystemDashboard
                onClose={() => setCurrentView('staff_portal')}
                onNavigateView={(v) => handleNavigateView(v)}
              />
            </div>
          ) : (
            <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-4">
              <div className="w-16 h-16 bg-rose-500/10 border border-rose-500/30 rounded-3xl text-rose-500 flex items-center justify-center mx-auto shadow-sm">
                <ShieldAlert className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-black text-slate-900 dark:text-white">Administrator Access Required</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                The Search Engine Optimization (SEO) &amp; XML Sitemap Suite (Google Search Console page, XML sitemaps, keyword ranking, and AI optimizer) is restricted exclusively to authorized administrators.
              </p>
              <div className="pt-2 flex justify-center gap-3">
                <button
                  onClick={() => setCurrentView('home')}
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  Return to Home
                </button>
                <button
                  onClick={() => {
                    setPrivilegedTargetPortal('admin');
                    setIsPrivilegedGatewayOpen(true);
                  }}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-md transition-all cursor-pointer"
                >
                  Authenticate as Administrator
                </button>
              </div>
            </div>
          )
        )}

        {/* VIEW 21: PRIVACY POLICY & DATA PROTECTION CHARTER */}
        {(currentView === 'privacy' || currentView === 'privacy_policy' || currentView === 'privacy-policy') && (
          <PrivacyPolicyView
            onBack={() => setCurrentView('home')}
            onNavigateView={(v) => handleNavigateView(v)}
          />
        )}

        {/* VIEW 22: CENTRAL ADMIN SECURITY COMMAND CENTER (SOC & WAF) */}
        {(currentView === 'security_center' || currentView === 'security_command_center' || currentView === 'security' || currentView === 'soc') && (
          <AdminSecurityCommandCenter
            currentUser={currentUser}
            onNavigateView={(v) => handleNavigateView(v)}
            onBack={() => setCurrentView('staff_portal')}
          />
        )}

      </main>

      {/* Footer */}
      <Footer 
        onNavigate={setCurrentView} 
        siteName={systemSettings.general.siteName}
        companyName={systemSettings.general.companyName}
        logoUrl={systemSettings.general.logoUrl}
      />

      {/* Floating Compare Button Bar */}
      {compareList.length > 0 && (
        <div className="fixed bottom-6 right-6 z-40 bg-slate-900 text-white rounded-2xl p-4 shadow-2xl border border-indigo-500/40 flex items-center gap-4 animate-in slide-in-from-bottom-5">
          <div className="text-xs">
            <span className="font-extrabold text-indigo-400">{compareList.length} Domains</span> selected to compare
          </div>
          <button
            onClick={() => setIsCompareModalOpen(true)}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-md transition-all"
          >
            Compare Side-by-Side
          </button>
        </div>
      )}

      {/* Side-by-Side Comparison Modal */}
      {isCompareModalOpen && (
        <DomainComparisonModal
          compareList={compareList}
          currency={currency}
          onClose={() => setIsCompareModalOpen(false)}
          onRemoveFromCompare={handleRemoveFromCompare}
          onAddToCart={handleAddToCart}
          cartItemIds={cartItemIds}
        />
      )}

      {/* WHOIS Modal */}
      {whoisDomain && (
        <WhoisModal
          domainName={whoisDomain}
          onClose={() => setWhoisDomain(null)}
          onManageDomain={(dName) => setCurrentView('management')}
        />
      )}

      {/* Domain Acquisition & Brokerage Modal */}
      {brokerDomain && (
        <DomainBrokerModal
          isOpen={Boolean(brokerDomain)}
          onClose={() => setBrokerDomain(null)}
          domainName={brokerDomain}
          currency={currency}
          onSuccess={() => {
            // Brokerage request successfully logged
          }}
        />
      )}

      {/* Domain Inbound Transfer Modal */}
      {transferDomain && (
        <DomainTransferModal
          isOpen={Boolean(transferDomain)}
          onClose={() => setTransferDomain(null)}
          prefilledDomain={transferDomain}
          currency={currency}
          onTransferSuccess={() => {
            setTransferDomain(null);
            setCurrentView('client_portal');
          }}
        />
      )}

      {/* Slide-over Cart Drawer (Login-Gated Item Visibility) */}
      <FloatingCartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cartItems={currentUser ? cart : []}
        onRemoveItem={handleRemoveFromCart}
        onUpdateYears={handleUpdateCartYears}
        onUpdateCartItem={handleUpdateCartItem}
        userDomains={userDomains.map((d) => d.domain)}
        onStartWizard={() => {
          if (!currentUser) {
            setIsCartOpen(false);
            setIsAuthModalOpen(true);
            return;
          }
          setIsWizardOpen(true);
        }}
        currency={currency}
        currentUser={currentUser}
        onOpenAuthModal={() => {
          setIsCartOpen(false);
          setIsAuthModalOpen(true);
        }}
      />

      {/* Persistent Quick-Checkout Dock on screen when cart has items - Only visible after login */}
      {currentUser && cart.length > 0 && !isWizardOpen && !isCartOpen && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[94%] max-w-xl animate-in slide-in-from-bottom-5">
          <div className="p-3.5 bg-slate-900/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl border border-slate-700 shadow-2xl flex items-center justify-between gap-3 text-white">
            <div className="flex items-center gap-3 pl-2">
              <div className="relative">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md">
                  <ShoppingCart className="w-4 h-4" />
                </div>
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-emerald-500 text-slate-950 font-black text-[10px] flex items-center justify-center border-2 border-slate-900">
                  {cart.length}
                </span>
              </div>
              <div>
                <div className="text-xs font-black flex items-center gap-1.5">
                  <span>{cart.length} {cart.length === 1 ? 'item' : 'items'} in Cart</span>
                  <span className="text-emerald-400 font-mono">
                    ({formatPrice(
                      cart.reduce((acc, item) => {
                        if (item.itemType === 'hosting') return acc + item.registrationPrice;
                        return acc + item.registrationPrice * (item.years || 1);
                      }, 0),
                      currency,
                      cart.reduce((acc, item) => acc + getCartItemLineGhs(item), 0)
                    )})
                  </span>
                </div>
                <p className="text-[10px] text-slate-400">Ready for instant automated setup</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsCartOpen(true)}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all border border-slate-700"
              >
                View
              </button>
              <button
                onClick={() => setIsWizardOpen(true)}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-lg shadow-blue-500/25 transition-all"
              >
                <span>Checkout</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Registration Checkout Wizard */}
      {isWizardOpen && (
        <RegistrationWizardModal
          cartItems={cart}
          currency={currency}
          paymentSettings={paymentSettings}
          userDomains={userDomains}
          onClose={() => setIsWizardOpen(false)}
          onClearCart={handleClearCart}
          onOrderComplete={() => {
            setCurrentView('management');
          }}
          onAddSubmission={handleAddSubmission}
        />
      )}

      {/* AI Domain Brain Modal */}
      <AiDomainBrainModal
        isOpen={isAiBrainOpen}
        onClose={() => setIsAiBrainOpen(false)}
        currency={currency}
        onAddToCart={handleAddToCart}
        onCheckoutDirect={(dom) => {
          setIsAiBrainOpen(false);
          handleCheckoutNowDirect(dom);
        }}
        onOpenCheckout={() => {
          setIsAiBrainOpen(false);
          if (!currentUser) {
            setIsAuthModalOpen(true);
          } else {
            setIsWizardOpen(true);
          }
        }}
        onOpenCart={() => {
          setIsAiBrainOpen(false);
          if (!currentUser) {
            setIsAuthModalOpen(true);
          } else {
            setIsCartOpen(true);
          }
        }}
        initialKeyword={searchQuery || activeQuery || 'TRARY'}
        cartItemIds={cartItemIds}
        cartItems={cart}
      />

      {/* Global Account Search Modal */}
      <GlobalAccountSearchModal
        isOpen={isGlobalSearchOpen}
        onClose={() => setIsGlobalSearchOpen(false)}
        registeredDomains={userDomains}
        hostingServices={MOCK_HOSTING_SERVICES}
        invoices={MOCK_INVOICES}
        tickets={MOCK_SUPPORT_TICKETS}
        isAdmin={true}
        onNavigateItem={handleNavigateFromSearch}
      />

      {/* Account System & Authentication Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        currency={currency}
        onNavigateToView={setCurrentView}
      />

      {/* Security Session Lock Screen Modal */}
      <InactivityLockModal
        isOpen={isLocked}
        user={systemDatabase.getCurrentUser() || {
          id: 'usr-session-locked',
          email: '',
          fullName: 'Active Account',
          role: 'client',
          avatarUrl: 'https://api.dicebear.com/7.x/initials/svg?seed=Celoxa',
          status: 'active',
          mfaEnabled: true,
          createdAt: new Date().toISOString()
        }}
        onUnlock={(pwd) => {
          const userEmail = systemDatabase.getCurrentUser()?.email || '';
          if (!userEmail) return false;
          const valid = systemDatabase.verifyUserPassword(userEmail, pwd);
          if (valid) {
            setIsLocked(false);
            return true;
          }
          return false;
        }}
        onUnlockWithGoogle={async () => {
          const activeUser = systemDatabase.getCurrentUser();
          if (!activeUser?.email) {
            return { success: false, error: 'No active locked session found.' };
          }
          const { googleAuthService } = await import('./lib/googleAuthService');
          const res = await googleAuthService.signInWithGooglePopup();
          if (!res.success || !res.user) {
            return {
              success: false,
              error: res.error === 'IFRAME_SANDBOX_RESTRICTED'
                ? 'Google popup was blocked by browser sandbox restrictions. Please enter your password to unlock.'
                : (res.error === 'CANCELLED_BY_USER' ? 'Google sign-in was cancelled.' : (res.error || 'Google verification failed.'))
            };
          }
          if (res.user.email.toLowerCase() !== activeUser.email.toLowerCase()) {
            return {
              success: false,
              error: `Signed-in Google account (${res.user.email}) does not match locked session (${activeUser.email}).`
            };
          }
          setIsLocked(false);
          return { success: true };
        }}
        onLogout={() => {
          systemDatabase.logoutUser();
          setIsLocked(false);
        }}
      />

      {/* Privileged Staff & Admin Gateway Modal */}
      <PrivilegedPortalGatewayModal
        isOpen={isPrivilegedGatewayOpen}
        onClose={() => setIsPrivilegedGatewayOpen(false)}
        targetPortal={privilegedTargetPortal}
        currency={currency}
        onSuccessfulAuth={(user, targetPortal) => {
          setIsPrivilegedGatewayOpen(false);
          if (targetPortal === 'staff') {
            setCurrentView('staff_portal');
          } else {
            setCurrentView('settings');
          }
        }}
      />

      {/* RBAC Access Denied Warning Modal */}
      <AccessDeniedModal
        isOpen={accessDeniedState.isOpen}
        onClose={() => setAccessDeniedState((prev) => ({ ...prev, isOpen: false }))}
        reason={accessDeniedState.reason}
        attemptedView={accessDeniedState.attemptedView}
        currentUser={systemDatabase.getCurrentUser()}
        onRedirectToAllowedView={() => {
          setCurrentView(accessDeniedState.redirectView || 'client_portal');
        }}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
      />

      {/* Floating WhatsApp Support Hub (Managed in Admin Settings) */}
      <FloatingWhatsAppWidget onNavigateView={(v) => setCurrentView(v as any)} />

    </div>
  );
}
