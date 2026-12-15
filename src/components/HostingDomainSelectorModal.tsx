import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Globe,
  Server,
  Search,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Copy,
  Check,
  ArrowRight,
  ArrowRightLeft,
  ShieldCheck,
  Info,
  Loader2,
  ExternalLink,
  Clock,
} from 'lucide-react';
import {
  CartItem,
  Currency,
  DomainResult,
  HostingBillingCycle,
  HostingPlan,
} from '../types';
import {
  CURRENCY_RATES,
  enrichResultsWithLiveAvailability,
  formatPrice,
  generateDomainResults,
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
import { systemDatabase } from '../services/systemDatabase';
import { commerceEngine } from '../services/commerceEngine';

export interface HostingDomainSelectionResult {
  hostingItem: CartItem;
  domainItem?: CartItem;
  checkoutImmediately: boolean;
}

interface HostingDomainSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  plan: HostingPlan | null;
  billingCycle: HostingBillingCycle | 'monthly' | 'annually' | 'triennially';
  calculatedHostingPriceUsd: number;
  calculatedHostingRawUsd: number;
  serverRegion: string;
  userDomains: string[];
  currency: Currency;
  checkoutImmediatelyDefault?: boolean;
  onConfirmSelection: (result: HostingDomainSelectionResult) => void;
}

type DomainTabMode = 'register' | 'existing' | 'transfer' | 'skip_later';

export const HostingDomainSelectorModal: React.FC<HostingDomainSelectorModalProps> = ({
  isOpen,
  onClose,
  plan,
  billingCycle,
  calculatedHostingPriceUsd,
  calculatedHostingRawUsd,
  serverRegion,
  userDomains,
  currency,
  checkoutImmediatelyDefault = true,
  onConfirmSelection,
}) => {
  const currentUser = systemDatabase.getCurrentUser();
  const domainInventory = useMemo(
    () =>
      getCustomerDomainInventory({
        userId: currentUser?.id,
        userEmail: currentUser?.email,
        orders: commerceEngine.getOrders(),
      }),
    [currentUser?.id, currentUser?.email, isOpen]
  );

  const cleanOwnedDomains = useMemo(() => {
    if (domainInventory.verifiedDomains.length > 0) {
      return domainInventory.verifiedDomains.map((d) => d.domain);
    }
    return Array.from(
      new Set(
        (userDomains || [])
          .map((d) => normalizeHostingDomainInput(d))
          .filter((d) => validateHostingDomain(d).valid)
      )
    );
  }, [domainInventory.verifiedDomains, userDomains]);

  const pendingPaymentDomains = domainInventory.pendingPaymentDomains;

  const [mode, setMode] = useState<DomainTabMode>('register');

  // Register new domain bundle state
  const [searchInput, setSearchInput] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<DomainResult[]>([]);
  const [selectedNewDomain, setSelectedNewDomain] = useState<DomainResult | null>(null);

  // Use existing domain state (either owned in account OR external registrar + NS update)
  const [existingSubMode, setExistingSubMode] = useState<'account' | 'external'>(
    cleanOwnedDomains.length > 0 ? 'account' : 'external'
  );
  const [selectedAccountDomain, setSelectedAccountDomain] = useState<string>(
    cleanOwnedDomains[0] || ''
  );
  const [externalDomainInput, setExternalDomainInput] = useState('');
  const [nsConfirmed, setNsConfirmed] = useState(false);
  const [skipLaterConfirmed, setSkipLaterConfirmed] = useState(true);

  // Transfer domain state
  const [transferDomainInput, setTransferDomainInput] = useState('');
  const [transferEppCode, setTransferEppCode] = useState('');

  // System Nameservers state
  const [systemNs, setSystemNs] = useState<string[]>([...DEFAULT_SYSTEM_NAMESERVERS]);
  const [serverIp, setServerIp] = useState('');
  const [serverHostname, setServerHostname] = useState('');
  const [copiedNs, setCopiedNs] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    setNsConfirmed(false);
    setSkipLaterConfirmed(true);
    setExistingSubMode(cleanOwnedDomains.length > 0 ? 'account' : 'external');
    setSelectedAccountDomain(cleanOwnedDomains[0] || '');
    resolveSystemNameservers().then((res) => {
      if (res.nameservers.length > 0) setSystemNs(res.nameservers);
      setServerIp(res.serverIp);
      setServerHostname(res.serverHostname);
    });
  }, [isOpen, cleanOwnedDomains]);

  const domainSearchSeqRef = React.useRef(0);

  if (!isOpen || !plan) return null;

  const isFreePlan = Boolean(plan.isFreePackage || calculatedHostingPriceUsd === 0);
  const isAnnualOrLonger =
    billingCycle === 'annual' ||
    billingCycle === 'annually' ||
    billingCycle === 'biennial' ||
    billingCycle === 'triennial' ||
    billingCycle === 'triennially';

  const eligibleFreeTlds = (
    plan.freeDomainTlds && plan.freeDomainTlds.length > 0
      ? plan.freeDomainTlds
      : ['.com', '.online', '.org', '.site']
  ).map((t) => (t.startsWith('.') ? t.toLowerCase() : `.${t.toLowerCase()}`));

  const qualifiesForBundledFreeDomain = (tld: string) =>
    Boolean(
      plan.freeDomainEligible &&
        !isFreePlan &&
        isAnnualOrLonger &&
        eligibleFreeTlds.includes(tld.toLowerCase())
    );

  const handleDomainSearch = async (e?: React.FormEvent, quickQuery?: string) => {
    if (e) e.preventDefault();
    const raw = (quickQuery ?? searchInput).trim();
    if (!raw) {
      setFormError('Enter a domain name to check availability (e.g. mybusiness.com).');
      return;
    }
    setFormError(null);
    setIsSearching(true);
    setSelectedNewDomain(null);

    const seq = ++domainSearchSeqRef.current;
    const initial = generateDomainResults(raw).slice(0, 8);
    setSearchResults(initial);

    try {
      const enriched = await enrichResultsWithLiveAvailability(initial);
      if (seq !== domainSearchSeqRef.current) return;
      setSearchResults(enriched);
      const firstAvail = enriched.find((r) => r.isAvailable && r.detailedStatus !== 'unable_to_verify');
      if (firstAvail) setSelectedNewDomain(firstAvail);
    } catch {
      if (seq !== domainSearchSeqRef.current) return;
      setSearchResults(initial.map((item) => ({ ...item, isCheckingLive: false, isAvailable: false, detailedStatus: 'unable_to_verify' as const })));
    } finally {
      if (seq === domainSearchSeqRef.current) {
        setIsSearching(false);
      }
    }
  };

  const copyValue = (text: string, label: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedNs(label);
    setTimeout(() => setCopiedNs(null), 1800);
  };

  const buildHostingItem = (
    domain: string,
    bindingMode: 'register_bundle' | 'existing_external' | 'existing_account' | 'transfer' | 'skip_later',
    options?: { bundledFreeDomain?: boolean; nameserverConfirmed?: boolean }
  ): CartItem => {
    const years =
      billingCycle === 'biennial'
        ? 2
        : billingCycle === 'triennial' || billingCycle === 'triennially'
        ? 3
        : 1;
    const ghsRate = CURRENCY_RATES.GHS?.rate || 15.5;
    const totalPriceGhs = Number((calculatedHostingPriceUsd * ghsRate).toFixed(2));

    return {
      id: `cart-hosting-${plan.id}-${Date.now()}`,
      domain,
      tld: domain ? domain.split('.').pop() || 'com' : '',
      registrationPrice: calculatedHostingPriceUsd,
      renewalPrice: calculatedHostingRawUsd,
      years,
      privacyProtection: true,
      emailForwarding: true,
      dnssecEnabled: true,
      hostingAddon: false,
      icannFee: 0,
      isPremium: false,
      itemType: 'hosting',
      packageName: plan.name,
      planId: plan.id,
      billingCycle,
      serverRegion,
      diskLimitMb:
        plan.resources.storageGb === 'unlimited'
          ? 0
          : Number(plan.resources.storageGb) * 1024,
      bandwidthLimitGb:
        plan.resources.bandwidthGb === 'unlimited'
          ? 0
          : Number(plan.resources.bandwidthGb),
      module: plan.controlPanels?.[0] || 'cpanel',
      domainBindingMode: bindingMode,
      bundledFreeDomain: Boolean(options?.bundledFreeDomain),
      requiredNameservers: systemNs,
      nameserverConfirmed: Boolean(options?.nameserverConfirmed),
      priceGhs: totalPriceGhs,
      totalPriceGhs,
    };
  };

  const handleConfirm = (checkoutImmediately: boolean) => {
    setFormError(null);

    if (mode === 'skip_later') {
      if (!skipLaterConfirmed) {
        setFormError('Please confirm creating the hosting account in Pending Domain status.');
        return;
      }
      const hostingItem = buildHostingItem('', 'skip_later', {
        nameserverConfirmed: true,
      });
      onConfirmSelection({ hostingItem, checkoutImmediately });
      return;
    }

    if (mode === 'register') {
      if (!selectedNewDomain) {
        setFormError('Search and select an available domain name to bundle with this hosting plan.');
        return;
      }
      const platCheck = checkDomainPlatformAvailability(selectedNewDomain.domain, currentUser?.email);
      if (!selectedNewDomain.isAvailable || platCheck.isOwnedByAnotherCustomer || platCheck.isOwnedByCurrentUser) {
        setFormError(
          platCheck.isOwnedByCurrentUser
            ? `${selectedNewDomain.domain} is already in your verified account. Switch to "Use My Own Domain".`
            : `${selectedNewDomain.domain} is already taken. Pick another available domain or switch to "Use My Own Domain".`
        );
        return;
      }
      const domCheck = validateHostingDomain(selectedNewDomain.domain);
      if (!domCheck.valid) {
        setFormError(domCheck.reason || 'Selected domain is invalid.');
        return;
      }

      const isBundledFree = qualifiesForBundledFreeDomain(selectedNewDomain.tld);
      const domainItem: CartItem = {
        ...selectedNewDomain,
        domain: domCheck.normalized,
        registrationPrice: isBundledFree ? 0 : selectedNewDomain.registrationPrice,
        priceGhs: isBundledFree ? 0 : selectedNewDomain.priceGhs,
        totalPriceGhs: isBundledFree ? 0 : (selectedNewDomain.totalPriceGhs ?? selectedNewDomain.priceGhs),
        years: 1,
        privacyProtection: true,
        emailForwarding: true,
        dnssecEnabled: false,
        hostingAddon: false,
        itemType: 'domain',
        bundledWithPlanId: plan.id,
        bundledFreeDomain: isBundledFree,
        requiredNameservers: systemNs,
      };
      const hostingItem = buildHostingItem(domCheck.normalized, 'register_bundle', {
        bundledFreeDomain: isBundledFree,
        nameserverConfirmed: true,
      });

      onConfirmSelection({ hostingItem, domainItem, checkoutImmediately });
      return;
    }

    if (mode === 'existing') {
      if (existingSubMode === 'account' && cleanOwnedDomains.length > 0) {
        const domCheck = validateHostingDomain(selectedAccountDomain);
        if (!domCheck.valid) {
          setFormError(domCheck.reason || 'Please select a valid domain from your account.');
          return;
        }
        const hostingItem = buildHostingItem(domCheck.normalized, 'existing_account', {
          nameserverConfirmed: true,
        });
        onConfirmSelection({ hostingItem, checkoutImmediately });
        return;
      }

      const extCheck = validateHostingDomain(externalDomainInput);
      if (!extCheck.valid) {
        setFormError(extCheck.reason || 'Enter a valid domain name you own.');
        return;
      }
      const extPlatformCheck = checkDomainPlatformAvailability(extCheck.normalized, currentUser?.email);
      if (extPlatformCheck.isOwnedByAnotherCustomer) {
        setFormError(`${extCheck.normalized} is owned by another customer on this platform.`);
        return;
      }
      if (!nsConfirmed) {
        setFormError(
          'Please confirm that you will update your domain registrar nameservers to the servers shown below.'
        );
        return;
      }
      const hostingItem = buildHostingItem(extCheck.normalized, 'existing_external', {
        nameserverConfirmed: true,
      });
      onConfirmSelection({ hostingItem, checkoutImmediately });
      return;
    }

    // Transfer mode
    const trCheck = validateHostingDomain(transferDomainInput);
    if (!trCheck.valid) {
      setFormError(trCheck.reason || 'Enter a valid domain name to transfer.');
      return;
    }
    if (!transferEppCode.trim() || transferEppCode.trim().length < 4) {
      setFormError('Enter your EPP / Authorization code from your current registrar (min 4 characters).');
      return;
    }
    const tldInfo = getAuthoritativeTldDetail(trCheck.normalized);
    const trPriceUsd = tldInfo?.transferPrice ?? 12.99;
    const ghsRate = CURRENCY_RATES.GHS?.rate || 15.5;
    const trPriceGhs = tldInfo?.transferPriceGhs ?? Number((trPriceUsd * ghsRate).toFixed(2));

    const domainItem: CartItem = {
      id: `cart-transfer-${trCheck.normalized}-${Date.now()}`,
      domain: trCheck.normalized,
      tld: `.${trCheck.normalized.split('.').slice(1).join('.')}`,
      registrationPrice: trPriceUsd,
      renewalPrice: tldInfo?.renewalPrice ?? trPriceUsd,
      years: 1,
      privacyProtection: true,
      emailForwarding: true,
      dnssecEnabled: false,
      hostingAddon: false,
      icannFee: tldInfo?.icannFee ?? 0.18,
      isPremium: false,
      itemType: 'domain',
      priceGhs: trPriceGhs,
      totalPriceGhs: trPriceGhs,
      bundledWithPlanId: plan.id,
      requiredNameservers: systemNs,
    };
    const hostingItem = buildHostingItem(trCheck.normalized, 'transfer', {
      nameserverConfirmed: true,
    });
    onConfirmSelection({ hostingItem, domainItem, checkoutImmediately });
  };

  // Compute live bundle pricing preview
  const newDomainUsd =
    mode === 'register' && selectedNewDomain
      ? qualifiesForBundledFreeDomain(selectedNewDomain.tld)
        ? 0
        : selectedNewDomain.registrationPrice
      : mode === 'transfer' && validateHostingDomain(transferDomainInput).valid
      ? getAuthoritativeTldDetail(validateHostingDomain(transferDomainInput).normalized)?.transferPrice ?? 12.99
      : 0;

  const newDomainGhs =
    mode === 'register' && selectedNewDomain
      ? qualifiesForBundledFreeDomain(selectedNewDomain.tld)
        ? 0
        : selectedNewDomain.totalPriceGhs ??
          selectedNewDomain.priceGhs ??
          Number((selectedNewDomain.registrationPrice * (CURRENCY_RATES.GHS?.rate || 15.5)).toFixed(2))
      : mode === 'transfer' && validateHostingDomain(transferDomainInput).valid
      ? getAuthoritativeTldDetail(validateHostingDomain(transferDomainInput).normalized)?.transferPriceGhs ??
        Number((newDomainUsd * (CURRENCY_RATES.GHS?.rate || 15.5)).toFixed(2))
      : 0;

  const hostingGhs = Number((calculatedHostingPriceUsd * (CURRENCY_RATES.GHS?.rate || 15.5)).toFixed(2));
  const combinedUsd = Number((calculatedHostingPriceUsd + newDomainUsd).toFixed(2));
  const combinedGhs = Number((hostingGhs + newDomainGhs).toFixed(2));

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-3xl max-h-[94vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-cyan-500 text-white flex items-center justify-center shrink-0 shadow-md">
              <Globe className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
                  Choose a Domain for {plan.name}
                </h2>
                {plan.freeDomainEligible && !isFreePlan && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-300 text-[10px] font-black uppercase">
                    Free Domain Bundle Eligible
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Every hosting account requires a real working domain so your website and SSL activate properly.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {/* Plan Summary Strip */}
          <div className="p-3.5 rounded-2xl bg-slate-900 text-white border border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              <Server className="w-4 h-4 text-cyan-400 shrink-0" />
              <div>
                <div className="font-black">
                  {plan.name}{' '}
                  <span className="text-cyan-300 font-semibold capitalize">({billingCycle})</span>
                </div>
                <div className="text-[11px] text-slate-400">
                  {plan.resources.storageGb} GB {plan.resources.storageType} • {serverRegion}
                </div>
              </div>
            </div>
            <div className="text-right font-mono">
              {isFreePlan ? (
                <span className="text-sm font-black text-emerald-400">
                  FREE ({systemDatabase.formatFreePlanDuration(plan)})
                </span>
              ) : (
                <span className="text-sm font-black text-cyan-300">
                  {formatPrice(calculatedHostingPriceUsd, currency, hostingGhs)}
                </span>
              )}
            </div>
          </div>

          {/* Domain Mode Tabs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setFormError(null);
              }}
              className={`p-3 rounded-2xl border text-left transition-all ${
                mode === 'register'
                  ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-500 ring-2 ring-blue-500/30 shadow-sm'
                  : 'bg-white dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                  <span>Buy a New Domain</span>
                </span>
                <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-blue-600 text-white">
                  Bundle
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {plan.freeDomainEligible && !isFreePlan && isAnnualOrLonger
                  ? `1st year FREE on ${eligibleFreeTlds.slice(0, 3).join(', ')}`
                  : 'Auto-connects DNS & cPanel immediately'}
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('existing');
                setFormError(null);
              }}
              className={`p-3 rounded-2xl border text-left transition-all ${
                mode === 'existing'
                  ? 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-500 ring-2 ring-indigo-500/30 shadow-sm'
                  : 'bg-white dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 hover:border-slate-300'
              }`}
            >
              <div className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-indigo-500" />
                <span>I Already Own One</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Use verified account or external domain
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('skip_later');
                setFormError(null);
              }}
              className={`p-3 rounded-2xl border text-left transition-all ${
                mode === 'skip_later'
                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-500 ring-2 ring-amber-500/30 shadow-sm'
                  : 'bg-white dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 hover:border-slate-300'
              }`}
            >
              <div className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-500" />
                <span>Update NS Later</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Skip domain now, connect from dashboard
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('transfer');
                setFormError(null);
              }}
              className={`p-3 rounded-2xl border text-left transition-all ${
                mode === 'transfer'
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 ring-2 ring-emerald-500/30 shadow-sm'
                  : 'bg-white dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 hover:border-slate-300'
              }`}
            >
              <div className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <ArrowRightLeft className="w-3.5 h-3.5 text-emerald-500" />
                <span>Transfer Domain</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Move your domain to us with EPP code
              </p>
            </button>
          </div>

          {/* MODE 1: REGISTER NEW DOMAIN (BUNDLE) */}
          {mode === 'register' && (
            <div className="space-y-4">
              {plan.freeDomainEligible && !isFreePlan && !isAnnualOrLonger && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
                  <Info className="w-4 h-4 shrink-0" />
                  <span>
                    Tip: Switch this plan to <strong>Annual</strong> billing to unlock a{' '}
                    <strong>FREE 1st-year domain</strong> ({eligibleFreeTlds.join(', ')}).
                  </span>
                </div>
              )}

              {isFreePlan && (
                <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs text-blue-800 dark:text-blue-200 flex items-center gap-2">
                  <Info className="w-4 h-4 shrink-0" />
                  <span>
                    Complimentary hosting is $0.00. Pair it with a domain below or switch to{' '}
                    <strong>Use My Own Domain</strong> to point an existing domain&apos;s nameservers.
                  </span>
                </div>
              )}

              <form onSubmit={handleDomainSearch} className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Find your new domain (e.g. mycompany.com)..."
                    className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSearching}
                  className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs flex items-center gap-1.5 shrink-0 shadow-md disabled:opacity-60"
                >
                  {isSearching ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Checking...</span>
                    </>
                  ) : (
                    <span>Check Availability</span>
                  )}
                </button>
              </form>

              {searchResults.length > 0 && (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {searchResults.map((res) => {
                    const isSelected = selectedNewDomain?.domain === res.domain;
                    const freeBundle = res.isAvailable && qualifiesForBundledFreeDomain(res.tld);
                    return (
                      <button
                        key={res.domain}
                        type="button"
                        disabled={!res.isAvailable}
                        onClick={() => setSelectedNewDomain(res)}
                        className={`w-full p-3 rounded-xl border flex items-center justify-between gap-3 text-left transition-all ${
                          !res.isAvailable
                            ? 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-60 cursor-not-allowed'
                            : isSelected
                            ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-500 ring-2 ring-blue-500/30'
                            : 'bg-white dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-black text-sm text-slate-900 dark:text-white truncate">
                              {res.domain}
                            </span>
                            {res.isCheckingLive ? (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold">
                                Checking...
                              </span>
                            ) : res.isAvailable ? (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 font-black">
                                Available
                              </span>
                            ) : (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300 font-black">
                                Taken
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {res.isAvailable
                              ? 'Instant DNS & AutoSSL setup with hosting bundle'
                              : res.statusMessage || 'Already registered'}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          {freeBundle ? (
                            <div>
                              <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 block">
                                FREE 1st Year
                              </span>
                              <span className="text-[10px] line-through text-slate-400 font-mono">
                                {formatPrice(res.registrationPrice, currency, res.totalPriceGhs ?? res.priceGhs)}
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs font-black font-mono text-slate-900 dark:text-white">
                              {formatPrice(res.registrationPrice, currency, res.totalPriceGhs ?? res.priceGhs)}/yr
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* MODE 2: USE EXISTING DOMAIN (IN-ACCOUNT OR EXTERNAL NAMESERVER UPDATE) */}
          {mode === 'existing' && (
            <div className="space-y-4">
              {cleanOwnedDomains.length > 0 && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setExistingSubMode('account')}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold border ${
                      existingSubMode === 'account'
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    Owned in My Account ({cleanOwnedDomains.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setExistingSubMode('external')}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold border ${
                      existingSubMode === 'external'
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    External Domain (Update Nameservers)
                  </button>
                </div>
              )}

              {existingSubMode === 'account' && cleanOwnedDomains.length > 0 ? (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      Select one of your VERIFIED account domains:
                    </label>
                    <select
                      value={selectedAccountDomain}
                      onChange={(e) => setSelectedAccountDomain(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono font-bold text-slate-900 dark:text-white"
                    >
                      {cleanOwnedDomains.map((dom) => (
                        <option key={dom} value={dom}>
                          {dom} (Verified &amp; Active)
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Only verified &amp; completed paid domains can be selected here.
                    </p>
                  </div>

                  {pendingPaymentDomains.length > 0 && (
                    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-1.5">
                      <div className="text-[11px] font-bold text-amber-800 dark:text-amber-300 flex items-center justify-between">
                        <span>Domains Awaiting Payment Verification (Not Selectable)</span>
                        <span>{pendingPaymentDomains.length}</span>
                      </div>
                      <div className="space-y-1">
                        {pendingPaymentDomains.map((p) => (
                          <div key={p.domain} className="flex items-center justify-between text-xs font-mono text-slate-600 dark:text-slate-400">
                            <span>{p.domain}</span>
                            <span className="px-2 py-0.5 rounded bg-amber-200/70 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 text-[10px] font-sans font-bold">
                              {p.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Your Existing Domain Name (Registered Elsewhere) *
                    </label>
                    <input
                      type="text"
                      value={externalDomainInput}
                      onChange={(e) => setExternalDomainInput(e.target.value)}
                      placeholder="e.g. yourcompany.com"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  {/* Authoritative Nameserver Instructions */}
                  <div className="p-4 rounded-2xl bg-slate-900 text-white border border-slate-700 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-cyan-300 uppercase tracking-wider">
                        Required Nameservers for Your Domain
                      </span>
                      {serverHostname && (
                        <span className="text-[10px] font-mono text-slate-400">
                          {serverHostname}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      Update these nameservers at your current registrar (GoDaddy, Namecheap, Cloudflare, etc.) so your domain resolves to our server and receives its free SSL certificate:
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {systemNs.slice(0, 4).map((ns, idx) => (
                        <div
                          key={`${ns}-${idx}`}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 font-mono text-xs"
                        >
                          <span className="truncate">
                            <span className="text-slate-400 mr-1.5">NS{idx + 1}:</span>
                            <strong className="text-white">{ns}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => copyValue(ns, `ns-${idx}`)}
                            className="text-cyan-400 hover:text-cyan-300 shrink-0"
                            title="Copy nameserver"
                          >
                            {copiedNs === `ns-${idx}` ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      ))}
                    </div>
                    {serverIp && (
                      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                        <span>
                          Or point an <strong>A Record (@ &amp; www)</strong> to Server IP:{' '}
                          <span className="font-mono text-cyan-300 font-bold">{serverIp}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => copyValue(serverIp, 'srv-ip')}
                          className="text-cyan-400 hover:underline font-bold"
                        >
                          {copiedNs === 'srv-ip' ? 'Copied IP' : 'Copy IP'}
                        </button>
                      </div>
                    )}
                  </div>

                  <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 cursor-pointer text-xs text-amber-900 dark:text-amber-200">
                    <input
                      type="checkbox"
                      checked={nsConfirmed}
                      onChange={(e) => setNsConfirmed(e.target.checked)}
                      className="mt-0.5 rounded text-indigo-600"
                    />
                    <span>
                      I confirm this is my real domain and I will point its nameservers (
                      <span className="font-mono font-bold">{systemNs.slice(0, 2).join(', ')}</span>) before visiting the live site.
                    </span>
                  </label>
                </div>
              )}
            </div>
          )}

          {/* MODE 3: TRANSFER DOMAIN */}
          {mode === 'transfer' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Domain to Transfer *
                  </label>
                  <input
                    type="text"
                    value={transferDomainInput}
                    onChange={(e) => setTransferDomainInput(e.target.value)}
                    placeholder="e.g. mybrand.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono font-bold text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    EPP / Authorization Code *
                  </label>
                  <input
                    type="text"
                    value={transferEppCode}
                    onChange={(e) => setTransferEppCode(e.target.value)}
                    placeholder="Unlock domain & paste EPP code"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono font-bold text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Make sure Registrar Lock is disabled at your old registrar. Your transfer adds 1 extra renewal year automatically.
              </p>
            </div>
          )}

          {/* MODE 4: OPTION C — UPDATE NAMESERVERS LATER */}
          {mode === 'skip_later' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-2 text-xs">
                <div className="font-bold text-amber-900 dark:text-amber-200 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Hosting Created as &ldquo;Pending Domain&rdquo;</span>
                </div>
                <p className="text-amber-800 dark:text-amber-300 leading-relaxed">
                  After payment is verified, we will activate your hosting package without attaching a domain yet. You will receive an email reminder and can click <strong>Connect Domain Now</strong> anytime inside your Client Dashboard.
                </p>
                <div className="font-mono text-[11px] text-slate-700 dark:text-slate-300 pt-1">
                  Nameservers to use when ready: <strong>{systemNs.slice(0, 2).join(' • ')}</strong>
                </div>
              </div>
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipLaterConfirmed}
                  onChange={(e) => setSkipLaterConfirmed(e.target.checked)}
                  className="mt-0.5 rounded text-blue-600"
                />
                <span className="text-slate-700 dark:text-slate-300 font-semibold">
                  Create my hosting package as &ldquo;Pending Domain&rdquo; and connect my domain later from my Dashboard.
                </span>
              </label>
            </div>
          )}

          {/* Best Practice Recommendation Box */}
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 text-[11px] text-slate-600 dark:text-slate-300 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
            <div>
              <strong>Recommendation:</strong> Bundling a new domain or pre-updating nameservers prevents 404 errors and ensures AutoSSL issues your HTTPS certificate immediately after provisioning.
            </div>
          </div>

          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 sm:px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs">
            <span className="text-slate-500 dark:text-slate-400">Bundle Total: </span>
            <span className="text-base font-black font-mono text-slate-900 dark:text-white">
              {combinedUsd === 0 ? 'FREE ($0.00)' : formatPrice(combinedUsd, currency, combinedGhs)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={() => handleConfirm(false)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-black text-slate-800 dark:text-slate-200"
            >
              Add to Cart
            </button>
            <button
              type="button"
              onClick={() => handleConfirm(true)}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-black shadow-lg flex items-center gap-1.5"
            >
              <span>
                {mode === 'skip_later'
                  ? 'Continue (Pending Domain)'
                  : mode === 'register' || mode === 'transfer'
                  ? 'Continue with Bundle'
                  : 'Bind Domain & Continue'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
