import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  Globe,
  HelpCircle,
  Landmark,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tag,
  Wallet,
  AlertCircle,
  UserCheck,
  Printer,
} from 'lucide-react';
import {
  CartItem,
  Coupon,
  Currency,
  DomainResult,
  HostingBillingCycle,
  HostingPlan,
  PaymentMethodSettings,
  PaymentSubmission,
} from '../types';
import { systemDatabase } from '../services/systemDatabase';
import { commerceEngine } from '../services/commerceEngine';
import {
  CURRENCY_RATES,
  calculateTaxBreakdown,
  enrichResultsWithLiveAvailability,
  formatPrice,
  generateDomainResults,
  getActiveTldCatalog,
  getAuthoritativeTldDetail,
} from '../utils/domainSearchEngine';
import {
  DEFAULT_SYSTEM_NAMESERVERS,
  checkDomainPlatformAvailability,
  getCustomerDomainInventory,
  normalizeHostingDomainInput,
  resolveSystemNameservers,
  validateHostingDomain,
} from '../utils/hostingDomainValidation';
import { PaystackCheckoutModal, VerifiedPaystackResult } from './PaystackCheckoutModal';

interface HostingCheckoutPageProps {
  plan: HostingPlan | null;
  initialBillingCycle?: HostingBillingCycle | 'monthly' | 'annually' | 'triennially';
  currency: Currency;
  paymentSettings: PaymentMethodSettings;
  paymentSubmissions: PaymentSubmission[];
  onBack: () => void;
  onGoToDashboard: () => void;
  onOpenAuthModal: () => void;
  onAddSubmission?: (submission: PaymentSubmission) => void;
  onOrderComplete?: () => void;
  onChangePlan?: (plan: HostingPlan) => void;
}

type DomainChoiceMode = 'buy_new' | 'own_domain' | 'skip_later';

const BILLING_CYCLE_LABELS: Record<HostingBillingCycle, { label: string; months: number; tag?: string }> = {
  monthly: { label: '1 Month', months: 1 },
  quarterly: { label: '3 Months', months: 3 },
  semiAnnual: { label: '6 Months', months: 6 },
  annual: { label: '12 Months', months: 12, tag: 'Save 20%' },
  biennial: { label: '24 Months', months: 24, tag: 'Best Value' },
  triennial: { label: '36 Months', months: 36, tag: 'Max Savings' },
};

function normalizeCycleInput(
  c?: HostingBillingCycle | 'monthly' | 'annually' | 'triennially'
): HostingBillingCycle {
  if (!c) return 'annual';
  if (c === 'annually') return 'annual';
  if (c === 'triennially') return 'triennial';
  return c;
}

export const HostingCheckoutPage: React.FC<HostingCheckoutPageProps> = ({
  plan: propPlan,
  initialBillingCycle,
  currency,
  paymentSettings,
  paymentSubmissions,
  onBack,
  onGoToDashboard,
  onOpenAuthModal,
  onAddSubmission,
  onOrderComplete,
  onChangePlan,
}) => {
  const allActivePlans = useMemo(
    () => systemDatabase.getHostingPlans({ status: 'active' }),
    []
  );

  const activePlan = propPlan || allActivePlans[0] || null;
  const currentUser = systemDatabase.getCurrentUser();
  const [dbRevision, setDbRevision] = useState(0);

  useEffect(() => {
    const unsubDb = systemDatabase.subscribe(() => setDbRevision((r) => r + 1));
    const unsubOrders = commerceEngine.subscribe(() => setDbRevision((r) => r + 1));
    return () => {
      unsubDb();
      unsubOrders();
    };
  }, []);

  // Authoritative system nameservers
  const [systemNs, setSystemNs] = useState<string[]>([...DEFAULT_SYSTEM_NAMESERVERS]);
  const [serverIp, setServerIp] = useState<string>('102.176.88.10');

  useEffect(() => {
    resolveSystemNameservers().then((res) => {
      if (res.nameservers && res.nameservers.length >= 2) {
        setSystemNs(res.nameservers);
      }
      if (res.serverIp) setServerIp(res.serverIp);
    });
  }, []);

  // Billing Cycle state
  const [billingCycle, setBillingCycle] = useState<HostingBillingCycle>(() =>
    normalizeCycleInput(initialBillingCycle)
  );

  useEffect(() => {
    if (initialBillingCycle) {
      setBillingCycle(normalizeCycleInput(initialBillingCycle));
    }
  }, [initialBillingCycle]);

  // Domain Option State (Option A / B / C)
  const [domainChoice, setDomainChoice] = useState<DomainChoiceMode>('buy_new');

  // Option A — Buy New Domain state
  const [domainSearchInput, setDomainSearchInput] = useState('');
  const [selectedTld, setSelectedTld] = useState('.com');
  const [domainYears, setDomainYears] = useState<number>(1);
  const [isSearchingDomain, setIsSearchingDomain] = useState(false);
  const [searchResults, setSearchResults] = useState<DomainResult[]>([]);
  const [selectedNewDomain, setSelectedNewDomain] = useState<DomainResult | null>(null);
  const [domainSearchError, setDomainSearchError] = useState<string | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const domainSearchSeqRef = useRef(0);

  // TLD catalog for quick comparison & TLD picker (includes .com, .net, .org, .gh, .com.gh, etc.)
  const tldCatalog = useMemo(() => {
    const catalog = getActiveTldCatalog();
    const priority = ['.com', '.net', '.org', '.gh', '.com.gh', '.online', '.io', '.store', '.cloud', '.co.uk'];
    return [...catalog].sort((a, b) => {
      const ia = priority.indexOf(a.tld.toLowerCase());
      const ib = priority.indexOf(b.tld.toLowerCase());
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return 0;
    });
  }, [dbRevision]);

  // Verified vs Payment Pending domain inventory for logged-in customer
  const domainInventory = useMemo(() => {
    if (!currentUser) {
      return { verifiedDomains: [], pendingPaymentDomains: [] };
    }
    return getCustomerDomainInventory({
      userId: currentUser.id,
      userEmail: currentUser.email,
      orders: commerceEngine.getOrders(),
      paymentSubmissions,
    });
  }, [currentUser?.id, currentUser?.email, paymentSubmissions, dbRevision]);

  // Option B — Own Domain state
  const [ownSubMode, setOwnSubMode] = useState<'my_verified' | 'external'>(
    domainInventory.verifiedDomains.length > 0 ? 'my_verified' : 'external'
  );
  const [selectedVerifiedDomain, setSelectedVerifiedDomain] = useState<string>(
    domainInventory.verifiedDomains[0]?.domain || ''
  );
  const [externalDomainInput, setExternalDomainInput] = useState('');
  const [externalNsConfirmed, setExternalNsConfirmed] = useState(false);

  useEffect(() => {
    if (domainInventory.verifiedDomains.length > 0 && !selectedVerifiedDomain) {
      setSelectedVerifiedDomain(domainInventory.verifiedDomains[0].domain);
    }
  }, [domainInventory.verifiedDomains, selectedVerifiedDomain]);

  // Option C — Update Nameservers Later
  const [skipLaterConfirmed, setSkipLaterConfirmed] = useState(true);

  // Auto-Renew & Promo State
  const [autoRenew, setAutoRenew] = useState(true);
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);

  // Payment State
  const [paymentMethod, setPaymentMethod] = useState<'paystack' | 'wallet' | 'custom_manual'>('paystack');
  const [customProofRef, setCustomProofRef] = useState('');
  const [isPaystackOpen, setIsPaystackOpen] = useState(false);
  const [isProcessingOrder, setIsProcessingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Completed Order / Receipt State
  const [completedReceipt, setCompletedReceipt] = useState<{
    orderId: string;
    orderNumber: string;
    status: 'verified_active' | 'pending_verification';
    domain: string;
    domainChoice: DomainChoiceMode;
    planName: string;
    billingCycleLabel: string;
    nameservers: string[];
    cpanelUser: string;
    cpanelUrl: string;
    sslStatus: string;
    totalFormatted: string;
    paymentMethodLabel: string;
    reference?: string;
    isExternalNameserverRequired: boolean;
  } | null>(null);

  const handleCopy = (val: string, key: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(val).catch(() => {});
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Real-time domain availability check (Option A)
  const executeDomainSearch = async (rawQuery: string, tldOverride?: string) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) {
      setSearchResults([]);
      setSelectedNewDomain(null);
      setDomainSearchError(null);
      return;
    }

    if (/\s/.test(trimmed)) {
      setDomainSearchError('Domain names cannot contain spaces. Remove spaces and try again.');
      setSearchResults([]);
      setSelectedNewDomain(null);
      return;
    }

    const strippedLabel = trimmed
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split('/')[0];

    if (/[^a-z0-9.-]/.test(strippedLabel)) {
      setDomainSearchError('Use only letters (a-z), numbers (0-9), and hyphens (-) in a domain name.');
      setSearchResults([]);
      setSelectedNewDomain(null);
      return;
    }

    setDomainSearchError(null);
    const hasDot = strippedLabel.includes('.');
    const queryToUse = hasDot
      ? strippedLabel
      : `${strippedLabel}${tldOverride || selectedTld}`;

    const seq = ++domainSearchSeqRef.current;
    setIsSearchingDomain(true);
    try {
      const baseResults = generateDomainResults(queryToUse);
      // Merge verified-platform status & live RDAP/WHOIS availability
      const enriched = await enrichResultsWithLiveAvailability(baseResults);
      if (seq !== domainSearchSeqRef.current) return;

      // Ensure current user ownership or duplicate platform ownership is strictly reflected
      const verifiedChecked = enriched.map((item) => {
        const platCheck = checkDomainPlatformAvailability(item.domain, currentUser?.email);
        if (platCheck.isOwnedByAnotherCustomer) {
          return {
            ...item,
            isAvailable: false,
            detailedStatus: 'owned_by_platform_customer' as const,
            statusMessage: 'Already Taken — registered in our system.',
          };
        }
        if (platCheck.isOwnedByCurrentUser) {
          return {
            ...item,
            isAvailable: false,
            isOwnedByCurrentUser: true,
            detailedStatus: 'owned_by_you' as const,
            statusMessage: 'You already own this verified domain. Use Option B ("I Already Own A Domain") to attach it free.',
          };
        }
        if (item.detailedStatus === 'unable_to_verify') {
          return { ...item, isAvailable: false };
        }
        return item;
      });

      setSearchResults(verifiedChecked);

      // Auto-highlight exact searched domain if confirmed available
      const exactMatch = verifiedChecked.find(
        (r) => r.domain.toLowerCase() === queryToUse.toLowerCase()
      );
      if (exactMatch && exactMatch.isAvailable && exactMatch.detailedStatus !== 'unable_to_verify') {
        setSelectedNewDomain(exactMatch);
      } else if (selectedNewDomain) {
        const updatedSel = verifiedChecked.find(
          (r) => r.domain.toLowerCase() === selectedNewDomain.domain.toLowerCase()
        );
        setSelectedNewDomain(
          updatedSel && updatedSel.isAvailable && updatedSel.detailedStatus !== 'unable_to_verify' ? updatedSel : null
        );
      }
    } catch {
      if (seq === domainSearchSeqRef.current) {
        setDomainSearchError('Unable to check live availability right now. Please try again.');
      }
    } finally {
      if (seq === domainSearchSeqRef.current) {
        setIsSearchingDomain(false);
      }
    }
  };

  const handleDomainInputChange = (val: string) => {
    setDomainSearchInput(val);
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      if (val.trim().length >= 2) {
        executeDomainSearch(val);
      } else {
        setSearchResults([]);
        setSelectedNewDomain(null);
      }
    }, 320);
  };

  const handleTldClick = (tld: string) => {
    setSelectedTld(tld);
    const label = domainSearchInput
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split('.')[0];
    if (label && label.length >= 2) {
      const nextFull = `${label}${tld}`;
      setDomainSearchInput(nextFull);
      executeDomainSearch(nextFull, tld);
    }
  };

  // Calculate hosting plan price cleanly
  const hostingPricing = useMemo(() => {
    if (!activePlan) {
      return {
        usd: 0,
        ghs: 0,
        months: 12,
        years: 1,
        isFree: false,
      };
    }
    const ghsRate = CURRENCY_RATES.GHS?.rate || 15.5;
    let usd = 0;
    let months = BILLING_CYCLE_LABELS[billingCycle].months;
    let years = Math.max(1, Math.round(months / 12));

    switch (billingCycle) {
      case 'monthly':
        usd = activePlan.pricing.monthly ?? (activePlan.pricing.annual ? activePlan.pricing.annual / 12 : 7.99);
        break;
      case 'quarterly':
        usd = activePlan.pricing.quarterly ?? (activePlan.pricing.monthly ? activePlan.pricing.monthly * 3 : 22.5);
        break;
      case 'semiAnnual':
        usd = activePlan.pricing.semiAnnual ?? (activePlan.pricing.monthly ? activePlan.pricing.monthly * 6 : 43.15);
        break;
      case 'annual':
        usd = activePlan.pricing.annual ?? (activePlan.pricing.monthly ? activePlan.pricing.monthly * 10 : 79.9);
        break;
      case 'biennial':
        usd = activePlan.pricing.biennial ?? (activePlan.pricing.annual ? activePlan.pricing.annual * 1.8 : 143.8);
        break;
      case 'triennial':
        usd = activePlan.pricing.triennial ?? (activePlan.pricing.annual ? activePlan.pricing.annual * 2.4 : 191.7);
        break;
    }

    const isFree = Boolean(activePlan.isFreePackage || usd === 0);
    if (isFree) usd = 0;

    return {
      usd: Number(usd.toFixed(2)),
      ghs: Number((usd * ghsRate).toFixed(2)),
      months,
      years,
      isFree,
    };
  }, [activePlan, billingCycle]);

  // Free domain bundle eligibility (Option A)
  const isAnnualOrLonger =
    billingCycle === 'annual' || billingCycle === 'biennial' || billingCycle === 'triennial';

  const domainQualifiesFree = useMemo(() => {
    if (!activePlan || !selectedNewDomain || hostingPricing.isFree || !isAnnualOrLonger) return false;
    if (!activePlan.freeDomainEligible) return false;
    const allowedFree = (
      activePlan.freeDomainTlds && activePlan.freeDomainTlds.length > 0
        ? activePlan.freeDomainTlds
        : ['.com', '.online', '.org', '.site']
    ).map((t) => (t.startsWith('.') ? t.toLowerCase() : `.${t.toLowerCase()}`));
    return allowedFree.includes(selectedNewDomain.tld.toLowerCase());
  }, [activePlan, selectedNewDomain, hostingPricing.isFree, isAnnualOrLonger]);

  // Calculate domain line price (Option A only charges; Option B & Option C = $0)
  const domainPricing = useMemo(() => {
    const ghsRate = CURRENCY_RATES.GHS?.rate || 15.5;
    if (domainChoice !== 'buy_new' || !selectedNewDomain) {
      return { unitUsd: 0, unitGhs: 0, totalUsd: 0, totalGhs: 0, icannUsd: 0, icannGhs: 0 };
    }
    const authTld = getAuthoritativeTldDetail(selectedNewDomain.tld);
    const unitUsd = Number((authTld?.registrationPrice ?? selectedNewDomain.registrationPrice ?? 12.99).toFixed(2));
    const unitGhs = Number(
      (authTld?.totalPriceGhs ?? authTld?.priceGhs ?? selectedNewDomain.totalPriceGhs ?? selectedNewDomain.priceGhs ?? unitUsd * ghsRate).toFixed(2)
    );
    const chargeableYears = domainQualifiesFree ? Math.max(0, domainYears - 1) : domainYears;
    const renewalUsd = Number((authTld?.renewalPrice ?? selectedNewDomain.renewalPrice ?? unitUsd).toFixed(2));
    const renewalGhs = Number((authTld?.renewalPriceGhs ?? renewalUsd * ghsRate).toFixed(2));

    const firstYrUsd = domainQualifiesFree ? 0 : unitUsd;
    const firstYrGhs = domainQualifiesFree ? 0 : unitGhs;
    const extraYrsUsd = Math.max(0, domainYears - 1) * renewalUsd;
    const extraYrsGhs = Math.max(0, domainYears - 1) * renewalGhs;

    const totalUsd = Number((firstYrUsd + extraYrsUsd).toFixed(2));
    const totalGhs = Number((firstYrGhs + extraYrsGhs).toFixed(2));
    const icannPerYr = selectedNewDomain.icannFee ?? authTld?.icannFee ?? 0.18;
    const icannUsd = chargeableYears > 0 ? Number((icannPerYr * chargeableYears).toFixed(2)) : 0;
    const icannGhs = Number((icannUsd * ghsRate).toFixed(2));

    return {
      unitUsd,
      unitGhs,
      totalUsd,
      totalGhs,
      icannUsd,
      icannGhs,
    };
  }, [domainChoice, selectedNewDomain, domainYears, domainQualifiesFree]);

  // Evaluate Option B External Domain status
  const externalDomainCheck = useMemo(() => {
    if (domainChoice !== 'own_domain' || ownSubMode !== 'external') {
      return {
        normalized: '',
        validFormat: false,
        reason: undefined as string | undefined,
        isOwnedByCurrentUser: false,
        isOwnedByAnotherCustomer: false,
        isAttachedToActiveHosting: false,
      };
    }
    return checkDomainPlatformAvailability(externalDomainInput, currentUser?.email);
  }, [domainChoice, ownSubMode, externalDomainInput, currentUser?.email]);

  // Validation: Is a valid Domain Option selected before allowing Checkout?
  const domainSelectionValidation = useMemo((): { ready: boolean; domainName: string; issue?: string } => {
    if (domainChoice === 'buy_new') {
      if (!selectedNewDomain) {
        return {
          ready: false,
          domainName: '',
          issue: 'Search and select an available new domain name above (Option A) or choose Option B / Option C.',
        };
      }
      if (!selectedNewDomain.isAvailable) {
        return {
          ready: false,
          domainName: selectedNewDomain.domain,
          issue: `${selectedNewDomain.domain} is not available for new registration.`,
        };
      }
      return { ready: true, domainName: selectedNewDomain.domain };
    }

    if (domainChoice === 'own_domain') {
      if (ownSubMode === 'my_verified') {
        if (!selectedVerifiedDomain) {
          return {
            ready: false,
            domainName: '',
            issue: 'Select one of your verified paid domains or enter your own external domain.',
          };
        }
        return { ready: true, domainName: selectedVerifiedDomain };
      }
      if (!externalDomainInput.trim()) {
        return {
          ready: false,
          domainName: '',
          issue: 'Enter your existing domain name (e.g. example.com).',
        };
      }
      if (!externalDomainCheck.validFormat) {
        return {
          ready: false,
          domainName: externalDomainCheck.normalized,
          issue: externalDomainCheck.reason || 'Enter a valid domain name (e.g. example.com).',
        };
      }
      if (externalDomainCheck.isOwnedByAnotherCustomer) {
        return {
          ready: false,
          domainName: externalDomainCheck.normalized,
          issue: `${externalDomainCheck.normalized} belongs to another customer on this platform and cannot be attached.`,
        };
      }
      if (externalDomainCheck.isAttachedToActiveHosting) {
        return {
          ready: false,
          domainName: externalDomainCheck.normalized,
          issue: `${externalDomainCheck.normalized} is already attached to an active hosting package.`,
        };
      }
      if (!externalNsConfirmed) {
        return {
          ready: false,
          domainName: externalDomainCheck.normalized,
          issue: `Confirm that you will point ${externalDomainCheck.normalized} to ${systemNs.slice(0, 2).join(' and ')}.`,
        };
      }
      return { ready: true, domainName: externalDomainCheck.normalized };
    }

    // Option C: Update Nameservers Later
    if (!skipLaterConfirmed) {
      return {
        ready: false,
        domainName: '',
        issue: 'Confirm skipping domain selection for now.',
      };
    }
    return { ready: true, domainName: '' };
  }, [
    domainChoice,
    selectedNewDomain,
    ownSubMode,
    selectedVerifiedDomain,
    externalDomainInput,
    externalDomainCheck,
    externalNsConfirmed,
    skipLaterConfirmed,
    systemNs,
  ]);

  // Build provisional CartItems matching current live configuration
  const checkoutCartItems = useMemo((): CartItem[] => {
    if (!activePlan) return [];
    const ghsRate = CURRENCY_RATES.GHS?.rate || 15.5;
    const targetDomain = domainSelectionValidation.domainName;
    const bindingMode: CartItem['domainBindingMode'] =
      domainChoice === 'skip_later'
        ? 'skip_later'
        : domainChoice === 'buy_new'
        ? 'register_bundle'
        : ownSubMode === 'my_verified'
        ? 'existing_account'
        : 'existing_external';

    const items: CartItem[] = [];

    if (domainChoice === 'buy_new' && selectedNewDomain) {
      items.push({
        id: `chk-dom-${selectedNewDomain.domain}`,
        domain: selectedNewDomain.domain,
        tld: selectedNewDomain.tld,
        registrationPrice: domainQualifiesFree ? 0 : domainPricing.unitUsd,
        renewalPrice: selectedNewDomain.renewalPrice,
        years: domainYears,
        privacyProtection: true,
        emailForwarding: true,
        dnssecEnabled: true,
        hostingAddon: false,
        icannFee: domainPricing.icannUsd > 0 ? Number((domainPricing.icannUsd / Math.max(1, domainYears)).toFixed(2)) : 0,
        isPremium: selectedNewDomain.isPremium,
        itemType: 'domain',
        priceGhs: domainQualifiesFree ? 0 : domainPricing.unitGhs,
        totalPriceGhs: domainPricing.totalGhs,
        bundledFreeDomain: domainQualifiesFree,
        bundledWithPlanId: activePlan.id,
        requiredNameservers: systemNs,
        autoRenew,
      });
    }

    items.push({
      id: `chk-host-${activePlan.id}`,
      domain: targetDomain,
      tld: targetDomain ? `.${targetDomain.split('.').slice(1).join('.')}` : '',
      registrationPrice: hostingPricing.usd,
      renewalPrice: hostingPricing.usd,
      years: hostingPricing.years,
      privacyProtection: true,
      emailForwarding: true,
      dnssecEnabled: true,
      hostingAddon: false,
      icannFee: 0,
      isPremium: false,
      itemType: 'hosting',
      packageName: activePlan.name,
      planId: activePlan.id,
      billingCycle,
      diskLimitMb:
        activePlan.resources.storageGb === 'unlimited'
          ? 0
          : Number(activePlan.resources.storageGb) * 1024,
      bandwidthLimitGb:
        activePlan.resources.bandwidthGb === 'unlimited'
          ? 0
          : Number(activePlan.resources.bandwidthGb),
      module: 'cpanel',
      priceGhs: hostingPricing.ghs,
      totalPriceGhs: hostingPricing.ghs,
      domainBindingMode: bindingMode,
      requiredNameservers: systemNs,
      nameserverConfirmed: domainChoice !== 'own_domain' || ownSubMode === 'my_verified' || externalNsConfirmed,
      autoRenew,
    });

    return items;
  }, [
    activePlan,
    domainChoice,
    ownSubMode,
    domainSelectionValidation.domainName,
    selectedNewDomain,
    domainQualifiesFree,
    domainPricing,
    domainYears,
    hostingPricing,
    billingCycle,
    systemNs,
    externalNsConfirmed,
    autoRenew,
  ]);

  // Live Subtotal, Coupon, Tax & Grand Total
  const taxSettingsRate = systemDatabase.getSettings()?.billing?.defaultTaxRate ?? 15;
  const ghsRate = CURRENCY_RATES.GHS?.rate || 15.5;
  const subtotalUsd = Number((hostingPricing.usd + domainPricing.totalUsd).toFixed(2));
  const subtotalGhs = Number((hostingPricing.ghs + domainPricing.totalGhs).toFixed(2));

  const discountCalc = useMemo(() => {
    if (!appliedCoupon || subtotalUsd <= 0) {
      return { usd: 0, ghs: 0 };
    }
    const validation = systemDatabase.validatePromoCodeForCart(appliedCoupon.code, checkoutCartItems);
    if (!validation.valid) {
      return { usd: 0, ghs: 0 };
    }
    return {
      usd: Math.min(subtotalUsd, validation.discountUsd),
      ghs: Math.min(subtotalGhs, validation.discountGhs),
    };
  }, [appliedCoupon, checkoutCartItems, subtotalUsd, subtotalGhs]);

  const taxBreakdown = useMemo(() => {
    return calculateTaxBreakdown({
      subtotalUsd,
      currency,
      taxRatePercent: subtotalUsd === 0 ? 0 : taxSettingsRate,
      discountUsd: discountCalc.usd,
      icannFeeUsd: domainPricing.icannUsd,
      authoritativeSubtotalGhs: subtotalGhs,
      authoritativeDiscountGhs: discountCalc.ghs,
      authoritativeIcannGhs: domainPricing.icannGhs,
    });
  }, [
    subtotalUsd,
    subtotalGhs,
    currency,
    taxSettingsRate,
    discountCalc,
    domainPricing.icannUsd,
    domainPricing.icannGhs,
  ]);

  const grandTotalUsd = taxBreakdown.grandTotalUsd;
  const grandTotalGhs = Number(
    (
      Math.max(0, subtotalGhs - discountCalc.ghs) * (1 + (subtotalUsd === 0 ? 0 : taxSettingsRate) / 100) +
      domainPricing.icannGhs
    ).toFixed(2)
  );

  // Wallet metrics
  const userWalletGhs = Number(currentUser?.walletBalanceGhs ?? (currentUser?.walletBalanceUsd ?? 0) * ghsRate);
  const hasEnoughWalletBalance = Boolean(currentUser && userWalletGhs >= grandTotalGhs);

  // Coupon handlers
  const handleApplyCoupon = (e?: React.FormEvent, directCode?: string) => {
    if (e) e.preventDefault();
    const code = (directCode ?? couponCode).trim().toUpperCase();
    if (!code) return;
    const res = systemDatabase.validatePromoCodeForCart(code, checkoutCartItems);
    if (res.valid && res.coupon) {
      setCouponCode(code);
      setAppliedCoupon(res.coupon);
      setCouponError(null);
    } else {
      setAppliedCoupon(null);
      setCouponError(res.message || 'Promo code is not valid for these items.');
    }
  };

  // Finalize Order helpers
  const buildReceipt = (
    orderNumber: string,
    status: 'verified_active' | 'pending_verification',
    methodLabel: string,
    ref?: string
  ) => {
    const dom = domainSelectionValidation.domainName;
    const isExternal = domainChoice === 'own_domain' && ownSubMode === 'external';
    const isSkip = domainChoice === 'skip_later';
    setCompletedReceipt({
      orderId: orderNumber,
      orderNumber,
      status,
      domain: dom,
      domainChoice,
      planName: activePlan?.name || 'Web Hosting Plan',
      billingCycleLabel: BILLING_CYCLE_LABELS[billingCycle].label,
      nameservers: systemNs,
      cpanelUser: isSkip
        ? `cx${orderNumber.replace(/[^0-9]/g, '').slice(-6)}`
        : dom.replace(/[^a-z0-9]/gi, '').slice(0, 8).toLowerCase(),
      cpanelUrl: isSkip ? 'https://server.azevoro.com:2083' : `https://${dom}:2083`,
      sslStatus: isSkip
        ? 'Pending Domain Connection'
        : isExternal
        ? 'AutoSSL Pending Nameserver Update'
        : 'Free AutoSSL Active',
      totalFormatted: taxBreakdown.grandTotalFormatted,
      paymentMethodLabel: methodLabel,
      reference: ref,
      isExternalNameserverRequired: isExternal,
    });
  };

  const handleCheckoutSubmit = async () => {
    setCheckoutError(null);
    if (!activePlan) return;

    if (!domainSelectionValidation.ready) {
      setCheckoutError(domainSelectionValidation.issue || 'Please choose a domain option first.');
      return;
    }

    if (!currentUser) {
      onOpenAuthModal();
      return;
    }

    // Re-check Option A availability before charging
    if (domainChoice === 'buy_new' && selectedNewDomain) {
      const recheck = checkDomainPlatformAvailability(selectedNewDomain.domain, currentUser.email);
      if (recheck.isOwnedByAnotherCustomer || recheck.isOwnedByCurrentUser) {
        setCheckoutError(
          recheck.isOwnedByCurrentUser
            ? 'You already own this domain. Switch to Option B ("I Already Own A Domain") to attach it free.'
            : 'This domain was just registered by another customer and is already taken.'
        );
        return;
      }
    }

    // Case 1: $0.00 Free Hosting Package (or 100% discounted)
    if (grandTotalUsd <= 0) {
      setIsProcessingOrder(true);
      try {
        const order = commerceEngine.createOrderFromCart({
          items: checkoutCartItems,
          currency,
          user: currentUser,
          customerName: currentUser.fullName,
          customerEmail: currentUser.email,
          customerPhone: currentUser.phone,
          paymentMethod: 'wallet',
          couponDiscount: discountCalc.usd,
          icannFee: domainPricing.icannUsd,
          tax: taxBreakdown.taxAmountUsd,
        });
        commerceEngine.markOrderPaidAndProvision(order.id, `FREE-${order.orderNumber}`, 'Free Plan Activation', 0);
        if (appliedCoupon?.code) systemDatabase.incrementPromoUsage(appliedCoupon.code);
        onAddSubmission?.({
          id: `sub-${Date.now()}`,
          orderId: order.id,
          domains: checkoutCartItems.filter((i) => i.domain).map((i) => i.domain),
          amount: 0,
          currency,
          paymentMethod: 'wallet',
          status: 'completed',
          createdAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
          customerName: currentUser.fullName,
          customerEmail: currentUser.email,
        });
        onOrderComplete?.();
        buildReceipt(order.orderNumber, 'verified_active', 'Free Tier Verified Activation', `FREE-${order.orderNumber}`);
      } finally {
        setIsProcessingOrder(false);
      }
      return;
    }

    // Case 2: Paystack Gateway
    if (paymentMethod === 'paystack') {
      setIsPaystackOpen(true);
      return;
    }

    // Case 3: Prepaid Wallet
    if (paymentMethod === 'wallet') {
      if (!hasEnoughWalletBalance) {
        setCheckoutError(
          `Insufficient Prepaid Wallet balance (GH₵ ${userWalletGhs.toFixed(2)}). Please top up or select Paystack.`
        );
        return;
      }
      setIsProcessingOrder(true);
      try {
        const order = commerceEngine.createOrderFromCart({
          items: checkoutCartItems,
          currency,
          user: currentUser,
          customerName: currentUser.fullName,
          customerEmail: currentUser.email,
          customerPhone: currentUser.phone,
          paymentMethod: 'wallet',
          couponDiscount: discountCalc.usd,
          icannFee: domainPricing.icannUsd,
          tax: taxBreakdown.taxAmountUsd,
        });

        const walletRef = `WALLET-${Date.now()}`;
        const paidWithWallet = systemDatabase.deductUserWallet(
          currentUser.id,
          grandTotalGhs,
          grandTotalUsd,
          {
            paymentChannel: 'Prepaid Wallet',
            reference: walletRef,
            description: `Order #${order.orderNumber} (${activePlan.name})`,
          }
        );

        if (!paidWithWallet) {
          setCheckoutError('Insufficient Prepaid Wallet balance or wallet debit could not be completed.');
          return;
        }

        commerceEngine.markOrderPaidAndProvision(order.id, walletRef, 'Prepaid Wallet', grandTotalUsd);
        if (appliedCoupon?.code) systemDatabase.incrementPromoUsage(appliedCoupon.code);
        onAddSubmission?.({
          id: `sub-${Date.now()}`,
          orderId: order.id,
          domains: domainChoice === 'buy_new' && selectedNewDomain ? [selectedNewDomain.domain] : [],
          amount: currency === 'GHS' ? grandTotalGhs : grandTotalUsd,
          currency,
          paymentMethod: 'wallet',
          paystackReference: walletRef,
          status: 'completed',
          createdAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
          customerName: currentUser.fullName,
          customerEmail: currentUser.email,
        });
        onOrderComplete?.();
        buildReceipt(order.orderNumber, 'verified_active', 'Prepaid Wallet Balance', walletRef);
      } finally {
        setIsProcessingOrder(false);
      }
      return;
    }

    // Case 4: Custom Bank / MoMo Manual Submission — DOES NOT activate hosting or domain until verified!
    setIsProcessingOrder(true);
    try {
      const order = commerceEngine.createOrderFromCart({
        items: checkoutCartItems,
        currency,
        user: currentUser,
        customerName: currentUser.fullName,
        customerEmail: currentUser.email,
        customerPhone: currentUser.phone,
        paymentMethod: 'custom_manual',
        couponDiscount: discountCalc.usd,
        icannFee: domainPricing.icannUsd,
        tax: taxBreakdown.taxAmountUsd,
      });

      const submissionDomains =
        domainChoice === 'buy_new' && selectedNewDomain ? [selectedNewDomain.domain] : [];

      onAddSubmission?.({
        id: `sub-${Date.now()}`,
        orderId: order.id,
        domains: submissionDomains,
        amount: currency === 'GHS' ? grandTotalGhs : grandTotalUsd,
        currency,
        paymentMethod: 'custom_manual',
        customProofText: customProofRef.trim() || `Manual Proof submitted for Order ${order.orderNumber}`,
        momoNumberUsed: currentUser.phone,
        status: 'pending_approval',
        createdAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
        customerName: currentUser.fullName,
        customerEmail: currentUser.email,
      });
      if (appliedCoupon?.code) systemDatabase.incrementPromoUsage(appliedCoupon.code);
      onOrderComplete?.();
      buildReceipt(
        order.orderNumber,
        'pending_verification',
        'Direct Bank / MoMo Transfer (Pending Verification)',
        customProofRef.trim() || order.orderNumber
      );
    } finally {
      setIsProcessingOrder(false);
    }
  };

  const handlePaystackSuccess = (ref: string, verifiedPayment?: VerifiedPaystackResult) => {
    setIsPaystackOpen(false);
    if (!activePlan || !currentUser) return;

    const paidDisplayAmount =
      verifiedPayment?.paidAmount ||
      (currency === 'GHS' ? grandTotalGhs : grandTotalUsd);

    const order = commerceEngine.createOrderFromCart({
      items: checkoutCartItems,
      currency,
      user: currentUser,
      customerName: currentUser.fullName,
      customerEmail: currentUser.email,
      customerPhone: currentUser.phone,
      paymentMethod: 'paystack',
      couponDiscount: discountCalc.usd,
      icannFee: domainPricing.icannUsd,
      tax: taxBreakdown.taxAmountUsd,
    });

    commerceEngine.markOrderPaidAndProvision(
      order.id,
      ref,
      verifiedPayment?.channel || 'Paystack',
      paidDisplayAmount
    );

    if (appliedCoupon?.code) {
      systemDatabase.incrementPromoUsage(appliedCoupon.code);
    }

    onAddSubmission?.({
      id: `sub-${Date.now()}`,
      orderId: order.id,
      domains: domainChoice === 'buy_new' && selectedNewDomain ? [selectedNewDomain.domain] : [],
      amount: paidDisplayAmount,
      currency,
      paymentMethod: 'paystack',
      paystackReference: ref,
      status: 'completed',
      createdAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      customerName: currentUser.fullName,
      customerEmail: currentUser.email,
    });

    onOrderComplete?.();
    buildReceipt(order.orderNumber, 'verified_active', 'Paystack Verified Payment', ref);
  };

  if (!activePlan) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <Server className="w-12 h-12 mx-auto text-slate-400" />
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">No Hosting Plan Selected</h2>
        <p className="text-sm text-slate-500">Choose a hosting package first to start domain selection and checkout.</p>
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-2.5 bg-blue-600 text-white rounded-xl text-xs font-bold whitespace-nowrap shrink-0"
        >
          Browse Hosting Plans
        </button>
      </div>
    );
  }

  // ===========================================================================
  // COMPLETED RECEIPT / POST-CHECKOUT VIEW
  // ===========================================================================
  if (completedReceipt) {
    const isPendingVerification = completedReceipt.status === 'pending_verification';
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6 animate-in fade-in">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-6">
            <div className="flex items-start gap-4">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                  isPendingVerification
                    ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                    : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {isPendingVerification ? <Clock className="w-6 h-6" /> : <CheckCircle2 className="w-6 h-6" />}
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Order {completedReceipt.orderNumber} · {completedReceipt.paymentMethodLabel}
                </p>
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
                  {isPendingVerification
                    ? 'Order Submitted — Payment Pending Verification'
                    : completedReceipt.domainChoice === 'skip_later'
                    ? 'Hosting Activated — Pending Domain Connection'
                    : 'Payment Verified & Services Activated'}
                </h1>
              </div>
            </div>
            <div className="text-left sm:text-right shrink-0">
              <div className="text-xs text-slate-500">Total</div>
              <div className="text-xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                {completedReceipt.totalFormatted}
              </div>
            </div>
          </div>

          {isPendingVerification ? (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs sm:text-sm text-amber-900 dark:text-amber-200 space-y-2">
              <p className="font-semibold">
                Your payment proof is awaiting verification.
              </p>
              <p className="text-amber-800 dark:text-amber-300 leading-relaxed">
                For security and registry protection, your cPanel hosting account and domain registration will remain marked as <strong>Payment Pending</strong> until our billing team verifies the transaction. You can monitor status inside your Client Dashboard.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2">
                  <div className="font-semibold text-slate-500">Hosting Account</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {completedReceipt.planName} ({completedReceipt.billingCycleLabel})
                  </div>
                  <div className="text-slate-600 dark:text-slate-300">
                    Hosting Status:{' '}
                    <strong className="text-emerald-600 dark:text-emerald-400">
                      {completedReceipt.domainChoice === 'skip_later' ? 'Active (Pending Domain)' : 'Active'}
                    </strong>
                  </div>
                  <div className="text-slate-600 dark:text-slate-300">
                    Control Panel User: <span className="font-mono font-semibold">{completedReceipt.cpanelUser}</span>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2">
                  <div className="font-semibold text-slate-500">Domain &amp; AutoSSL</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white font-mono">
                    {completedReceipt.domain || 'Pending Domain Selection'}
                  </div>
                  <div className="text-slate-600 dark:text-slate-300">
                    SSL Status: <strong className="text-emerald-600 dark:text-emerald-400">{completedReceipt.sslStatus}</strong>
                  </div>
                  <div className="text-slate-600 dark:text-slate-300">
                    Confirmation email dispatched with login, domain &amp; DNS instructions.
                  </div>
                </div>
              </div>

              {/* Nameserver Setup Card with Copy Button */}
              <div className="p-5 rounded-xl bg-slate-900 text-slate-100 border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-cyan-300">Nameserver Configuration</div>
                    <h3 className="text-sm font-bold text-white">
                      Point your domain to {completedReceipt.nameservers[0]} and {completedReceipt.nameservers[1]}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(completedReceipt.nameservers.slice(0, 2).join('\n'), 'receipt-ns')}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-cyan-300 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    {copiedKey === 'receipt-ns' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'receipt-ns' ? 'Copied' : 'Copy Nameservers'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono text-xs">
                  {completedReceipt.nameservers.slice(0, 2).map((ns, idx) => (
                    <div
                      key={ns}
                      className="px-3 py-2 rounded-lg bg-slate-950/70 border border-slate-800 flex items-center justify-between"
                    >
                      <span className="text-slate-400">NS{idx + 1}:</span>
                      <span className="font-bold text-white">{ns}</span>
                    </div>
                  ))}
                </div>

                {completedReceipt.domainChoice === 'skip_later' && (
                  <p className="text-xs text-amber-300">
                    You chose to update nameservers later. A reminder email has been sent, and you can click &ldquo;Connect Domain Now&rdquo; from your dashboard at any time.
                  </p>
                )}
              </div>
            </>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              <span>Print Receipt</span>
            </button>
            <button
              type="button"
              onClick={onGoToDashboard}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <span>Go to Client Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ===========================================================================
  // MAIN HOSTING CHECKOUT & DOMAIN SELECTION FLOW
  // ===========================================================================
  const enabledCycles =
    activePlan.pricing.enabledCycles && activePlan.pricing.enabledCycles.length > 0
      ? activePlan.pricing.enabledCycles
      : (['monthly', 'annual', 'biennial', 'triennial'] as HostingBillingCycle[]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-in fade-in">
      {/* Top Breadcrumb & Plan Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Hosting Packages</span>
          </button>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Hosting Checkout &amp; Domain Setup
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Select a domain option for <strong>{activePlan.name}</strong> to configure DNS routing and Free AutoSSL before payment.
          </p>
        </div>

        {/* Optional Quick Plan Switcher */}
        {allActivePlans.length > 1 && onChangePlan && (
          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="switch-plan-select" className="text-xs font-semibold text-slate-500 whitespace-nowrap">
              Hosting Plan:
            </label>
            <select
              id="switch-plan-select"
              value={activePlan.id}
              onChange={(e) => {
                const next = allActivePlans.find((p) => p.id === e.target.value);
                if (next) onChangePlan(next);
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white"
            >
              {allActivePlans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN (7 cols): Billing Cycle + Mandatory Domain Selection */}
        <div className="lg:col-span-7 space-y-6">
          {/* Step 1: Billing Cycle Selector */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  1. Choose Your Billing Cycle
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {activePlan.freeDomainEligible && !hostingPricing.isFree
                    ? 'Select 12 Months or longer to unlock a free 1st-year domain registration.'
                    : 'Total price in your summary updates immediately when you change billing term.'}
                </p>
              </div>
              {hostingPricing.isFree && (
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  Complimentary Free Plan
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {enabledCycles.map((cyc) => {
                const meta = BILLING_CYCLE_LABELS[cyc] || { label: cyc, months: 12 };
                const active = billingCycle === cyc;
                const rawPriceUsd = activePlan.isFreePackage
                  ? 0
                  : activePlan.pricing[cyc] ??
                    (activePlan.pricing.annual ? (activePlan.pricing.annual / 12) * meta.months : 9.99 * meta.months);
                return (
                  <button
                    key={cyc}
                    type="button"
                    onClick={() => setBillingCycle(cyc)}
                    className={`p-3.5 rounded-xl border text-left transition-all ${
                      active
                        ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 ring-1 ring-blue-600'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {meta.label}
                      </span>
                      {meta.tag && !activePlan.isFreePackage && (
                        <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                          {meta.tag}
                        </span>
                      )}
                    </div>
                    <div className="text-sm font-bold text-blue-600 dark:text-cyan-400 font-mono tabular-nums mt-1">
                      {activePlan.isFreePackage ? 'FREE' : formatPrice(rawPriceUsd, currency)}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 2: Choose ONE Domain Option (Mandatory) */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                2. Choose a Domain Option (Required)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Select one option below to connect a domain with your hosting package before checkout.
              </p>
            </div>

            {/* Three Domain Options Radio Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setDomainChoice('buy_new')}
                className={`p-3.5 rounded-xl border text-left transition-all space-y-1 ${
                  domainChoice === 'buy_new'
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 ring-1 ring-blue-600'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-blue-600 dark:text-cyan-400">Option A</span>
                  <Search className="w-4 h-4 text-blue-500" />
                </div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">Buy a New Domain</div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Register and bundle a new domain with hosting
                </p>
              </button>

              <button
                type="button"
                onClick={() => setDomainChoice('own_domain')}
                className={`p-3.5 rounded-xl border text-left transition-all space-y-1 ${
                  domainChoice === 'own_domain'
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 ring-1 ring-blue-600'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-blue-600 dark:text-cyan-400">Option B</span>
                  <Globe className="w-4 h-4 text-blue-500" />
                </div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">I Already Own A Domain</div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Use a verified domain or point an existing one
                </p>
              </button>

              <button
                type="button"
                onClick={() => setDomainChoice('skip_later')}
                className={`p-3.5 rounded-xl border text-left transition-all space-y-1 ${
                  domainChoice === 'skip_later'
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 ring-1 ring-blue-600'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-blue-600 dark:text-cyan-400">Option C</span>
                  <Clock className="w-4 h-4 text-amber-500" />
                </div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">Update Nameservers Later</div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Skip for now &amp; connect from dashboard later
                </p>
              </button>
            </div>

            {/* ------------------------------------------------------------- */}
            {/* OPTION A CONTENT: Buy a New Domain */}
            {/* ------------------------------------------------------------- */}
            {domainChoice === 'buy_new' && (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    executeDomainSearch(domainSearchInput);
                  }}
                  className="flex flex-col sm:flex-row gap-2.5"
                >
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={domainSearchInput}
                      onChange={(e) => handleDomainInputChange(e.target.value)}
                      placeholder="Type your desired domain (e.g. mybrand.com or shop.gh)"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSearchingDomain}
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                  >
                    {isSearchingDomain ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                    <span>Check Availability</span>
                  </button>
                </form>

                {/* TLD Extension Price Strip (.com, .net, .org, .gh, etc.) */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Domain Extensions &amp; Annual Prices (click to check)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2">
                    {tldCatalog.slice(0, 10).map((tldItem) => {
                      const isSel = selectedTld.toLowerCase() === tldItem.tld.toLowerCase();
                      const formatted = formatPrice(
                        tldItem.registrationPrice,
                        currency,
                        tldItem.totalPriceGhs ?? tldItem.priceGhs
                      );
                      return (
                        <button
                          key={tldItem.tld}
                          type="button"
                          onClick={() => handleTldClick(tldItem.tld)}
                          className={`px-3 py-2 rounded-xl border text-left transition-all ${
                            isSel
                              ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40'
                              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <div className="text-xs font-bold text-slate-900 dark:text-white">{tldItem.tld}</div>
                          <div className="text-[11px] font-mono tabular-nums text-blue-600 dark:text-cyan-400 font-semibold">
                            {formatted}/yr
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {domainSearchError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{domainSearchError}</span>
                  </div>
                )}

                {/* Real-Time Availability Results */}
                {searchResults.length > 0 && (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {searchResults.slice(0, 8).map((res) => {
                      const isChosen = selectedNewDomain?.domain === res.domain;
                      const resQualifiesFree =
                        activePlan.freeDomainEligible &&
                        !hostingPricing.isFree &&
                        isAnnualOrLonger &&
                        (activePlan.freeDomainTlds?.length
                          ? activePlan.freeDomainTlds
                          : ['.com', '.online', '.org', '.site']
                        )
                          .map((t) => (t.startsWith('.') ? t.toLowerCase() : `.${t.toLowerCase()}`))
                          .includes(res.tld.toLowerCase());

                      const authTld = getAuthoritativeTldDetail(res.tld);
                      const priceStr = resQualifiesFree
                        ? 'FREE (1st Year)'
                        : formatPrice(
                            authTld?.registrationPrice ?? res.registrationPrice,
                            currency,
                            authTld?.totalPriceGhs ?? authTld?.priceGhs ?? res.totalPriceGhs ?? res.priceGhs
                          );

                      return (
                        <div
                          key={res.domain}
                          className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            isChosen
                              ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/30'
                          }`}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-sm font-bold text-slate-900 dark:text-white truncate">
                                {res.domain}
                              </span>
                              <span className="text-xs text-slate-400">·</span>
                              <span
                                className={`text-xs font-semibold ${
                                  res.isAvailable
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                {res.isAvailable
                                  ? 'Available'
                                  : res.isOwnedByCurrentUser
                                  ? 'You Already Own This'
                                  : 'Already Taken'}
                              </span>
                            </div>
                            {!res.isAvailable && res.statusMessage && (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {res.statusMessage}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <span
                              className={`text-sm font-bold font-mono tabular-nums ${
                                resQualifiesFree && res.isAvailable
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              {priceStr}
                            </span>
                            {res.isAvailable ? (
                              <button
                                type="button"
                                onClick={() => setSelectedNewDomain(res)}
                                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                                  isChosen
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white'
                                }`}
                              >
                                {isChosen ? 'Selected' : 'Select Domain'}
                              </button>
                            ) : res.isOwnedByCurrentUser ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setDomainChoice('own_domain');
                                  setOwnSubMode('my_verified');
                                  setSelectedVerifiedDomain(res.domain);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0"
                              >
                                Attach via Option B
                              </button>
                            ) : (
                              <span className="text-xs font-semibold text-slate-400 whitespace-nowrap">
                                Unavailable
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {selectedNewDomain && (
                  <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs">
                      <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                        Selected for registration:{' '}
                      </span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {selectedNewDomain.domain}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <label htmlFor="dom-years-select" className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Registration Term:
                      </label>
                      <select
                        id="dom-years-select"
                        value={domainYears}
                        onChange={(e) => setDomainYears(Number(e.target.value))}
                        className="px-2.5 py-1 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 text-xs font-bold"
                      >
                        {[1, 2, 3, 5].map((y) => (
                          <option key={y} value={y}>
                            {y} Year{y > 1 ? 's' : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* OPTION B CONTENT: I Already Own A Domain */}
            {/* ------------------------------------------------------------- */}
            {domainChoice === 'own_domain' && (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setOwnSubMode('my_verified')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                      ownSubMode === 'my_verified'
                        ? 'bg-slate-900 dark:bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    My Verified Domains ({domainInventory.verifiedDomains.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setOwnSubMode('external')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                      ownSubMode === 'external'
                        ? 'bg-slate-900 dark:bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Enter External Domain
                  </button>
                </div>

                {ownSubMode === 'my_verified' ? (
                  <div className="space-y-4">
                    {/* VERIFIED / COMPLETED DOMAINS ONLY */}
                    {domainInventory.verifiedDomains.length > 0 ? (
                      <div className="space-y-2">
                        <label htmlFor="verified-dom-select" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                          Select a Verified Active Domain
                        </label>
                        <select
                          id="verified-dom-select"
                          value={selectedVerifiedDomain}
                          onChange={(e) => setSelectedVerifiedDomain(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono font-bold text-slate-900 dark:text-white"
                        >
                          {domainInventory.verifiedDomains.map((d) => (
                            <option key={d.id} value={d.domain}>
                              {d.domain} — Verified &amp; Paid (Expires {d.expiryDate})
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
                        You do not have any verified paid domains in your account yet. Switch to{' '}
                        <button
                          type="button"
                          onClick={() => setOwnSubMode('external')}
                          className="text-blue-600 dark:text-cyan-400 font-bold hover:underline"
                        >
                          Enter External Domain
                        </button>{' '}
                        to connect a domain registered elsewhere, or choose Option A to buy a new domain.
                      </div>
                    )}

                    {/* SEPARATE READ-ONLY SECTION FOR PAYMENT PENDING DOMAINS (NOT SELECTABLE) */}
                    {domainInventory.pendingPaymentDomains.length > 0 && (
                      <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-amber-800 dark:text-amber-300">
                            Payment Pending Domains (Not Selectable Until Verified)
                          </span>
                          <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                            Unverified
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {domainInventory.pendingPaymentDomains.map((p) => (
                            <div
                              key={`${p.orderId}-${p.domain}`}
                              className="px-3 py-2 rounded-lg bg-white/80 dark:bg-slate-900/60 border border-amber-200/80 dark:border-amber-900 flex items-center justify-between gap-2 opacity-75 cursor-not-allowed"
                            >
                              <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                                {p.domain}
                              </span>
                              <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400">
                                {p.status} · Order #{p.orderId}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="ext-domain-input" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                        Enter Your Existing Domain Name
                      </label>
                      <input
                        id="ext-domain-input"
                        type="text"
                        value={externalDomainInput}
                        onChange={(e) => setExternalDomainInput(e.target.value)}
                        placeholder="example.com (or paste https://example.com)"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>

                    {externalDomainInput.trim() && !externalDomainCheck.validFormat && (
                      <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                        {externalDomainCheck.reason}
                      </p>
                    )}

                    {/* Authoritative Nameserver Instructions + Copy */}
                    <div className="p-4 rounded-xl bg-slate-900 text-slate-100 border border-slate-800 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-cyan-300">Required Nameserver Update</div>
                          <div className="text-xs text-slate-300">
                            Point your domain to {systemNs[0]} and {systemNs[1]} at your domain registrar
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(systemNs.slice(0, 2).join('\n'), 'optb-ns')}
                          className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-cyan-300 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          {copiedKey === 'optb-ns' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedKey === 'optb-ns' ? 'Copied' : 'Copy Nameservers'}</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-xs">
                        {systemNs.slice(0, 2).map((ns, idx) => (
                          <div key={ns} className="px-3 py-2 rounded-lg bg-slate-950/70 border border-slate-800 flex justify-between">
                            <span className="text-slate-400">NS{idx + 1}:</span>
                            <span className="font-bold text-white">{ns}</span>
                          </div>
                        ))}
                      </div>

                      <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-200 pt-1">
                        <input
                          type="checkbox"
                          checked={externalNsConfirmed}
                          onChange={(e) => setExternalNsConfirmed(e.target.checked)}
                          className="mt-0.5 rounded text-blue-600"
                        />
                        <span>
                          I confirm I will update my domain&apos;s nameservers to {systemNs.slice(0, 2).join(' and ')} so my site and Free AutoSSL activate cleanly.
                        </span>
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* OPTION C CONTENT: Update Nameservers Later */}
            {/* ------------------------------------------------------------- */}
            {domainChoice === 'skip_later' && (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  <div className="font-bold text-amber-900 dark:text-amber-200 text-sm">
                    Skip Domain Selection For Now (Pending Domain)
                  </div>
                  <p className="leading-relaxed">
                    Your hosting package will be created after payment verification without a domain attached and marked as <strong>Pending Domain</strong>. You will receive an email reminder and see a <strong>&ldquo;Connect Domain Now&rdquo;</strong> button inside your Client Dashboard whenever you are ready to bind your domain and point nameservers to <strong>{systemNs[0]}</strong> and <strong>{systemNs[1]}</strong>.
                  </p>
                  <label className="flex items-start gap-2 cursor-pointer pt-1 font-semibold text-slate-900 dark:text-white">
                    <input
                      type="checkbox"
                      checked={skipLaterConfirmed}
                      onChange={(e) => setSkipLaterConfirmed(e.target.checked)}
                      className="mt-0.5 rounded text-blue-600"
                    />
                    <span>I will connect my domain and update nameservers later from my dashboard.</span>
                  </label>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN (5 cols): Sticky Live Checkout Summary & Verified Payment Gate */}
        <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-24">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Checkout Summary</h2>
              <span className="text-xs font-semibold text-slate-500">Live Calculation</span>
            </div>

            {/* Itemized Summary Lines */}
            <div className="space-y-3 text-xs">
              {/* Hosting Line */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">{activePlan.name}</div>
                  <div className="text-slate-500 dark:text-slate-400">
                    Billing Cycle: {BILLING_CYCLE_LABELS[billingCycle].label}
                  </div>
                </div>
                <div className="font-mono font-bold text-slate-900 dark:text-white tabular-nums shrink-0">
                  {hostingPricing.isFree ? 'FREE' : formatPrice(hostingPricing.usd, currency, hostingPricing.ghs)}
                </div>
              </div>

              {/* Domain Line */}
              <div className="flex items-start justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 dark:text-white truncate">
                    {domainChoice === 'skip_later'
                      ? 'Domain: Pending Domain'
                      : domainSelectionValidation.domainName || 'No Domain Selected Yet'}
                  </div>
                  <div className="text-slate-500 dark:text-slate-400">
                    {domainChoice === 'buy_new'
                      ? `New Registration (${domainYears} Year${domainYears > 1 ? 's' : ''})`
                      : domainChoice === 'own_domain'
                      ? ownSubMode === 'my_verified'
                        ? 'Verified Account Domain'
                        : 'External Domain (NS Update)'
                      : 'Connect Domain Later from Dashboard'}
                  </div>
                </div>
                <div className="font-mono font-bold text-slate-900 dark:text-white tabular-nums shrink-0">
                  {domainChoice === 'buy_new' && selectedNewDomain
                    ? domainQualifiesFree && domainYears === 1
                      ? 'FREE'
                      : formatPrice(domainPricing.totalUsd, currency, domainPricing.totalGhs)
                    : formatPrice(0, currency)}
                </div>
              </div>

              {/* Free AutoSSL indicator */}
              <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400 font-semibold pt-1">
                <span>Free AutoSSL Certificate</span>
                <span>Included</span>
              </div>
            </div>

            {/* Auto-Renew Toggle */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Auto-Renew Domain &amp; Hosting
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Prevent accidental expiration and downtime
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={autoRenew}
                onClick={() => setAutoRenew((a) => !a)}
                className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                  autoRenew ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-600'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    autoRenew ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Discount / Coupon Box */}
            <div className="space-y-2 pt-1">
              <form onSubmit={(e) => handleApplyCoupon(e)} className="flex gap-2">
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder="Promo or Coupon Code"
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold uppercase text-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold whitespace-nowrap shrink-0"
                >
                  Apply
                </button>
              </form>
              {appliedCoupon && (
                <div className="flex items-center justify-between text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                  <span>Applied: {appliedCoupon.code}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedCoupon(null);
                      setCouponCode('');
                    }}
                    className="text-rose-500 hover:underline"
                  >
                    Remove
                  </button>
                </div>
              )}
              {couponError && <p className="text-[11px] text-rose-500 font-semibold">{couponError}</p>}
            </div>

            {/* Totals Breakdown */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>Subtotal</span>
                <span className="font-mono font-semibold tabular-nums">{taxBreakdown.subtotalFormatted}</span>
              </div>
              {discountCalc.usd > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                  <span>Discount / Coupon</span>
                  <span className="font-mono tabular-nums">-{taxBreakdown.discountFormatted}</span>
                </div>
              )}
              {domainPricing.icannUsd > 0 && (
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>ICANN &amp; Registry Fee</span>
                  <span className="font-mono font-semibold tabular-nums">{taxBreakdown.icannFeeFormatted}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>Tax &amp; Fees ({subtotalUsd === 0 ? 0 : taxSettingsRate}%)</span>
                <span className="font-mono font-semibold tabular-nums">{taxBreakdown.taxAmountFormatted}</span>
              </div>
              <div className="pt-2.5 border-t border-slate-200 dark:border-slate-700 flex items-baseline justify-between">
                <span className="text-sm font-bold text-slate-900 dark:text-white">Total Price</span>
                <div className="text-right">
                  <div className="text-xl font-bold text-blue-600 dark:text-cyan-400 font-mono tabular-nums">
                    {taxBreakdown.grandTotalFormatted}
                  </div>
                  {currency !== 'GHS' && grandTotalGhs > 0 && (
                    <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                      GH₵ {grandTotalGhs.toFixed(2)}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Payment Method Selection */}
            {grandTotalUsd > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-300">Payment Method</div>

                <label
                  className={`p-3 rounded-xl border flex items-center gap-3 cursor-pointer ${
                    paymentMethod === 'paystack'
                      ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <input
                    type="radio"
                    name="hostingPayMethod"
                    checked={paymentMethod === 'paystack'}
                    onChange={() => setPaymentMethod('paystack')}
                    className="text-blue-600"
                  />
                  <Smartphone className="w-4 h-4 text-emerald-600 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">Paystack (MoMo &amp; Cards)</div>
                    <div className="text-[11px] text-slate-500 truncate">Instant verification &amp; auto-activation</div>
                  </div>
                </label>

                <label
                  className={`p-3 rounded-xl border flex items-center gap-3 cursor-pointer ${
                    paymentMethod === 'wallet'
                      ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <input
                    type="radio"
                    name="hostingPayMethod"
                    checked={paymentMethod === 'wallet'}
                    onChange={() => setPaymentMethod('wallet')}
                    className="text-blue-600"
                  />
                  <Wallet className="w-4 h-4 text-blue-600 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      Prepaid Wallet (GH₵ {userWalletGhs.toFixed(2)})
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {hasEnoughWalletBalance ? 'Ready for instant settlement' : 'Insufficient balance'}
                    </div>
                  </div>
                </label>

                <label
                  className={`p-3 rounded-xl border flex items-center gap-3 cursor-pointer ${
                    paymentMethod === 'custom_manual'
                      ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <input
                    type="radio"
                    name="hostingPayMethod"
                    checked={paymentMethod === 'custom_manual'}
                    onChange={() => setPaymentMethod('custom_manual')}
                    className="text-blue-600"
                  />
                  <Landmark className="w-4 h-4 text-purple-600 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">Manual MoMo / Bank Transfer</div>
                    <div className="text-[11px] text-slate-500">Activates once billing verifies deposit</div>
                  </div>
                </label>

                {paymentMethod === 'custom_manual' && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                    <div className="font-semibold text-slate-700 dark:text-slate-300">
                      Send to: {paymentSettings.customPayment.momoNumber} ({paymentSettings.customPayment.momoName})
                    </div>
                    <input
                      type="text"
                      value={customProofRef}
                      onChange={(e) => setCustomProofRef(e.target.value)}
                      placeholder="Enter MoMo / Bank Reference ID"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Blocking Validation Notice */}
            {(!domainSelectionValidation.ready || checkoutError) && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{checkoutError || domainSelectionValidation.issue}</span>
              </div>
            )}

            {/* Primary Checkout Button */}
            {!currentUser ? (
              <button
                type="button"
                onClick={onOpenAuthModal}
                disabled={!domainSelectionValidation.ready}
                className="w-full py-3.5 px-5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:bg-slate-300 dark:disabled:bg-slate-800 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <UserCheck className="w-4 h-4" />
                <span>Sign In to Complete Purchase</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCheckoutSubmit}
                disabled={
                  !domainSelectionValidation.ready ||
                  isProcessingOrder ||
                  (grandTotalUsd > 0 && paymentMethod === 'wallet' && !hasEnoughWalletBalance)
                }
                className="w-full py-3.5 px-5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:bg-slate-300 dark:disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                {isProcessingOrder ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Processing Verified Order...</span>
                  </>
                ) : grandTotalUsd <= 0 ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Activate Free Hosting ({taxBreakdown.grandTotalFormatted})</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>Complete Checkout ({taxBreakdown.grandTotalFormatted})</span>
                  </>
                )}
              </button>
            )}

            <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
              Hosting and domains are activated strictly after payment verification.
            </p>
          </div>
        </div>
      </div>

      {/* Paystack Checkout Modal */}
      {isPaystackOpen && currentUser && (
        <PaystackCheckoutModal
          amount={currency === 'GHS' ? grandTotalGhs : undefined}
          amountGhs={grandTotalGhs}
          amountInUsd={grandTotalUsd}
          currency={currency}
          customerEmail={currentUser.email}
          customerName={currentUser.fullName}
          paystackConfig={paymentSettings.paystack}
          orderId={`ORD-${Date.now().toString().slice(-6)}`}
          onSuccess={handlePaystackSuccess}
          onClose={() => setIsPaystackOpen(false)}
        />
      )}
    </div>
  );
};
