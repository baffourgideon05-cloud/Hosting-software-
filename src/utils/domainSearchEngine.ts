import { DomainResult, TLDDetail } from '../types';
import { TLD_CATALOG } from '../data/tlds';
import { systemDatabase } from '../services/systemDatabase';
import { verifyDomainAvailabilityBatch, LiveDomainVerificationResult } from '../services/universalDomainVerifier';

// Currency exchange rates relative to USD (dynamically updated by liveCurrencyService)
export const CURRENCY_RATES: Record<string, { symbol: string; rate: number; name: string; flag?: string }> = {
  USD: { symbol: '$', rate: 1.0, name: 'USD - United States Dollar' },
  GHS: { symbol: 'GH₵', rate: 15.5, name: 'GHS - Ghanaian Cedi' },
  EUR: { symbol: '€', rate: 0.8596, name: 'EUR - Euro' },
  GBP: { symbol: '£', rate: 0.7380, name: 'GBP - British Pound' },
  JPY: { symbol: '¥', rate: 153.59, name: 'JPY - Japanese Yen' },
  INR: { symbol: '₹', rate: 83.42, name: 'INR - Indian Rupee' },
  CAD: { symbol: 'CA$', rate: 1.3795, name: 'CAD - Canadian Dollar' },
  AUD: { symbol: 'AU$', rate: 1.3847, name: 'AUD - Australian Dollar' },
  NGN: { symbol: '₦', rate: 1325.98, name: 'NGN - Nigerian Naira' },
  ZAR: { symbol: 'R', rate: 18.05, name: 'ZAR - South African Rand' },
};

export function updateCurrencyRate(currency: string, newRate: number) {
  if (CURRENCY_RATES[currency] && typeof newRate === 'number' && newRate > 0) {
    CURRENCY_RATES[currency].rate = Number(newRate.toFixed(6));
  }
}

export function updateAllCurrencyRates(rates: Record<string, number>) {
  if (!rates) return;
  Object.keys(rates).forEach((code) => {
    if (CURRENCY_RATES[code] && typeof rates[code] === 'number' && rates[code] > 0) {
      CURRENCY_RATES[code].rate = Number(rates[code].toFixed(6));
    }
  });
}

export function convertPrice(priceInUsd: number, currency: string = 'USD'): number {
  const curr = CURRENCY_RATES[currency] || CURRENCY_RATES.USD;
  return Number((priceInUsd * curr.rate).toFixed(2));
}

export function formatCurrencyAmount(amountInTargetCurrency: number, currency: string = 'USD'): string {
  const curr = CURRENCY_RATES[currency] || CURRENCY_RATES.USD;
  if (currency === 'JPY') {
    return `${curr.symbol}${Math.round(amountInTargetCurrency).toLocaleString()}`;
  }
  if (currency === 'GHS') {
    return `${curr.symbol} ${amountInTargetCurrency.toFixed(2)}`;
  }
  return `${curr.symbol}${amountInTargetCurrency.toFixed(2)}`;
}

export function formatPrice(priceInUsd: number, currency: string = 'USD', authoritativeGhs?: number): string {
  const curr = CURRENCY_RATES[currency] || CURRENCY_RATES.USD;
  if (currency === 'GHS' && typeof authoritativeGhs === 'number' && !isNaN(authoritativeGhs) && authoritativeGhs > 0) {
    return `${curr.symbol} ${authoritativeGhs.toFixed(2)}`;
  }
  const converted = priceInUsd * curr.rate;
  if (currency === 'JPY') {
    return `${curr.symbol}${Math.round(converted).toLocaleString()}`;
  }
  if (currency === 'GHS') {
    return `${curr.symbol} ${converted.toFixed(2)}`;
  }
  return `${curr.symbol}${converted.toFixed(2)}`;
}

/**
 * Single authoritative TLD catalog getter (filters out unsupported extensions)
 */
export function getActiveTldCatalog(): TLDDetail[] {
  const raw =
    systemDatabase && typeof systemDatabase.getTlds === 'function'
      ? systemDatabase.getTlds()
      : TLD_CATALOG;
  const list = Array.isArray(raw) && raw.length > 0 ? raw : TLD_CATALOG;
  return list.filter((t) => t && t.tld && t.status !== 'hidden');
}

/**
 * Normalize an extension (e.g. "com", ".com", "example.com", "shop.co.uk")
 * and resolve its authoritative TLDDetail record.
 */
export function getAuthoritativeTldDetail(tldOrDomain: string): TLDDetail | undefined {
  if (!tldOrDomain) return undefined;
  const clean = tldOrDomain.toLowerCase().trim();
  const catalog = getActiveTldCatalog();

  // Direct extension match (e.g. ".com" or "com")
  const normalizedExt = clean.startsWith('.') && !clean.slice(1).includes('.') ? clean : undefined;
  if (normalizedExt) {
    const exact = catalog.find((t) => t.tld.toLowerCase() === normalizedExt);
    if (exact) return exact;
  }

  // Sort by longest TLD first so ".co.uk" matches before ".uk"
  const sortedByLen = [...catalog].sort((a, b) => b.tld.length - a.tld.length);
  for (const entry of sortedByLen) {
    const ext = entry.tld.toLowerCase();
    if (clean === ext || clean === ext.replace(/^\./, '') || clean.endsWith(ext)) {
      return entry;
    }
  }
  return undefined;
}

export function getTldAuthoritativeGhs(tldOrDomain: string): number | undefined {
  const entry = getAuthoritativeTldDetail(tldOrDomain);
  if (!entry) return undefined;
  const val = entry.totalPriceGhs ?? entry.priceGhs ?? Number((entry.registrationPrice * 15.5).toFixed(2));
  return typeof val === 'number' && !isNaN(val) ? Number(val.toFixed(2)) : undefined;
}

export function getTldRenewalGhs(tldOrDomain: string): number | undefined {
  const entry = getAuthoritativeTldDetail(tldOrDomain);
  if (!entry) return undefined;
  const val = entry.renewalPriceGhs ?? Number((entry.renewalPrice * 15.5).toFixed(2));
  return typeof val === 'number' && !isNaN(val) ? Number(val.toFixed(2)) : undefined;
}

export function getTldTransferGhs(tldOrDomain: string): number | undefined {
  const entry = getAuthoritativeTldDetail(tldOrDomain);
  if (!entry) return undefined;
  const val = entry.transferPriceGhs ?? Number((entry.transferPrice * 15.5).toFixed(2));
  return typeof val === 'number' && !isNaN(val) ? Number(val.toFixed(2)) : undefined;
}

/**
 * Resolve exact unit GHS price for any cart/search item so Cart & Checkout always
 * match the exact GHS extension price displayed on sliders & search cards.
 */
export function getCartItemUnitGhs(item: {
  itemType?: string;
  tld?: string;
  domain?: string;
  registrationPrice: number;
  priceGhs?: number;
  totalPriceGhs?: number;
  isPremium?: boolean;
}): number {
  if (typeof item.totalPriceGhs === 'number' && !isNaN(item.totalPriceGhs) && item.totalPriceGhs > 0) {
    return Number(item.totalPriceGhs.toFixed(2));
  }
  if (typeof item.priceGhs === 'number' && !isNaN(item.priceGhs) && item.priceGhs > 0) {
    return Number(item.priceGhs.toFixed(2));
  }
  if (item.itemType !== 'hosting' && !item.isPremium) {
    const authGhs = getTldAuthoritativeGhs(item.domain || item.tld || '');
    if (typeof authGhs === 'number' && authGhs > 0) {
      return authGhs;
    }
  }
  const ghsRate = CURRENCY_RATES.GHS?.rate || 15.5;
  return Number(((Number(item.registrationPrice) || 0) * ghsRate).toFixed(2));
}

export function getCartItemLineGhs(item: {
  itemType?: string;
  tld?: string;
  domain?: string;
  registrationPrice: number;
  priceGhs?: number;
  totalPriceGhs?: number;
  isPremium?: boolean;
  years?: number;
  hostingAddon?: boolean;
}): number {
  const unitGhs = getCartItemUnitGhs(item);
  if (item.itemType === 'hosting') {
    return unitGhs;
  }
  const years = typeof item.years === 'number' && !isNaN(item.years) ? item.years : 1;
  const ghsRate = CURRENCY_RATES.GHS?.rate || 15.5;
  const addonGhs = item.hostingAddon ? Number((4.99 * 12 * ghsRate).toFixed(2)) : 0;
  return Number((unitGhs * years + addonGhs).toFixed(2));
}

/**
 * Authoritative Multi-Currency Matrix based on Ghanaian Cedis (GHS) Anchor
 * Calculates GHS base, 2% tax toggle (or custom %), total GHS, and converts into USD, GBP, EUR, etc.
 */
export function calculateTldPriceMatrix(
  priceGhs: number,
  applyTax: boolean = true,
  taxPercent: number = 2.0,
  taxInclusive: boolean = false,
  exchangeRateGhsToUsd: number = CURRENCY_RATES.GHS?.rate || 11.4134
) {
  const baseGhs = Math.max(0, Number(priceGhs) || 0);
  const taxRate = Math.max(0, Number(taxPercent) || 0);
  
  let taxAmountGhs = 0;
  let totalGhs = baseGhs;
  
  if (applyTax && taxRate > 0) {
    if (taxInclusive) {
      taxAmountGhs = Number((baseGhs - (baseGhs / (1 + taxRate / 100))).toFixed(2));
      totalGhs = baseGhs;
    } else {
      taxAmountGhs = Number(((baseGhs * taxRate) / 100).toFixed(2));
      totalGhs = Number((baseGhs + taxAmountGhs).toFixed(2));
    }
  }
  
  const totalUsd = exchangeRateGhsToUsd > 0 ? Number((totalGhs / exchangeRateGhsToUsd).toFixed(2)) : totalGhs;
  
  return {
    baseGhs,
    applyTax,
    taxPercent: taxRate,
    taxInclusive,
    taxAmountGhs,
    totalGhs,
    totalUsd,
    currencyBreakdown: {
      GHS: totalGhs,
      USD: totalUsd,
      GBP: Number((totalUsd * (CURRENCY_RATES.GBP?.rate || 0.79)).toFixed(2)),
      EUR: Number((totalUsd * (CURRENCY_RATES.EUR?.rate || 0.92)).toFixed(2)),
      CAD: Number((totalUsd * (CURRENCY_RATES.CAD?.rate || 1.36)).toFixed(2)),
      AUD: Number((totalUsd * (CURRENCY_RATES.AUD?.rate || 1.52)).toFixed(2)),
      NGN: Number((totalUsd * (CURRENCY_RATES.NGN?.rate || 1450)).toFixed(2)),
      ZAR: Number((totalUsd * (CURRENCY_RATES.ZAR?.rate || 18.2)).toFixed(2)),
      JPY: Math.round(totalUsd * (CURRENCY_RATES.JPY?.rate || 154.5)),
    }
  };
}

export interface TaxBreakdown {
  subtotalUsd: number;
  subtotalFormatted: string;
  discountUsd: number;
  discountFormatted: string;
  taxableAmountUsd: number;
  taxRatePercent: number;
  taxAmountUsd: number;
  taxAmountFormatted: string;
  icannFeeUsd: number;
  icannFeeFormatted: string;
  grandTotalUsd: number;
  grandTotalFormatted: string;
  grandTotalInTargetCurrency: number;
  currency: string;
  currencySymbol: string;
}

export function calculateTaxBreakdown(params: {
  subtotalUsd: number;
  currency?: string;
  taxRatePercent?: number;
  discountUsd?: number;
  icannFeeUsd?: number;
  authoritativeSubtotalGhs?: number;
  authoritativeDiscountGhs?: number;
  authoritativeIcannGhs?: number;
}): TaxBreakdown {
  const currency = params.currency || 'USD';
  const subtotalUsd = (typeof params.subtotalUsd === 'number' && !isNaN(params.subtotalUsd)) ? Math.max(0, params.subtotalUsd) : 0;
  const taxRate = (typeof params.taxRatePercent === 'number' && !isNaN(params.taxRatePercent)) ? params.taxRatePercent : 15;
  const discountUsd = (typeof params.discountUsd === 'number' && !isNaN(params.discountUsd)) ? Math.max(0, params.discountUsd) : 0;
  const icannFeeUsd = (typeof params.icannFeeUsd === 'number' && !isNaN(params.icannFeeUsd)) ? Math.max(0, params.icannFeeUsd) : 0;

  const taxableAmountUsd = Math.max(0, subtotalUsd - discountUsd);
  const taxAmountUsd = Number(((taxableAmountUsd * taxRate) / 100).toFixed(2));
  const grandTotalUsd = Number(Math.max(0, taxableAmountUsd + taxAmountUsd + icannFeeUsd).toFixed(2));
  const curr = CURRENCY_RATES[currency] || CURRENCY_RATES.USD;
  const rate = (curr && typeof curr.rate === 'number' && !isNaN(curr.rate)) ? curr.rate : 1;

  if (currency === 'GHS' && typeof params.authoritativeSubtotalGhs === 'number' && params.authoritativeSubtotalGhs >= 0) {
    const subGhs = Number(params.authoritativeSubtotalGhs.toFixed(2));
    const discGhs = typeof params.authoritativeDiscountGhs === 'number'
      ? Number(params.authoritativeDiscountGhs.toFixed(2))
      : Number((discountUsd * rate).toFixed(2));
    const icannGhs = typeof params.authoritativeIcannGhs === 'number'
      ? Number(params.authoritativeIcannGhs.toFixed(2))
      : Number((icannFeeUsd * rate).toFixed(2));
    const taxableGhs = Math.max(0, subGhs - discGhs);
    const taxGhs = Number(((taxableGhs * taxRate) / 100).toFixed(2));
    const grandTotalGhs = Number(Math.max(0, taxableGhs + taxGhs + icannGhs).toFixed(2));

    return {
      subtotalUsd,
      subtotalFormatted: formatPrice(subtotalUsd, currency, subGhs),
      discountUsd,
      discountFormatted: formatPrice(discountUsd, currency, discGhs),
      taxableAmountUsd,
      taxRatePercent: taxRate,
      taxAmountUsd,
      taxAmountFormatted: formatPrice(taxAmountUsd, currency, taxGhs),
      icannFeeUsd,
      icannFeeFormatted: formatPrice(icannFeeUsd, currency, icannGhs),
      grandTotalUsd,
      grandTotalFormatted: formatPrice(grandTotalUsd, currency, grandTotalGhs),
      grandTotalInTargetCurrency: grandTotalGhs,
      currency,
      currencySymbol: curr?.symbol || 'GH₵',
    };
  }

  const grandTotalInTargetCurrency = Number((grandTotalUsd * rate).toFixed(2));

  return {
    subtotalUsd,
    subtotalFormatted: formatPrice(subtotalUsd, currency),
    discountUsd,
    discountFormatted: formatPrice(discountUsd, currency),
    taxableAmountUsd,
    taxRatePercent: taxRate,
    taxAmountUsd,
    taxAmountFormatted: formatPrice(taxAmountUsd, currency),
    icannFeeUsd,
    icannFeeFormatted: formatPrice(icannFeeUsd, currency),
    grandTotalUsd,
    grandTotalFormatted: formatPrice(grandTotalUsd, currency),
    grandTotalInTargetCurrency,
    currency,
    currencySymbol: curr?.symbol || '$',
  };
}

/**
 * Parse any user input (plain label, domain.com, shop.co.uk, https://www.example.com/path?x=1)
 * cleanly into a sanitized SLD label and optional explicit TLD.
 */
export function parseDomainSearchInput(
  searchTerm: string,
  catalogOverride?: TLDDetail[]
): { name: string; explicitTld: string; fullExplicitDomain: string } {
  if (!searchTerm || typeof searchTerm !== 'string') {
    return { name: '', explicitTld: '', fullExplicitDomain: '' };
  }

  const stripped = searchTerm
    .toLowerCase()
    .trim()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split(/[/?#]/)[0]
    .split(':')[0]
    .replace(/\.+$/, '')
    .trim();

  if (!stripped) {
    return { name: '', explicitTld: '', fullExplicitDomain: '' };
  }

  const catalog = catalogOverride && catalogOverride.length > 0 ? catalogOverride : getActiveTldCatalog();
  const sortedTlds = [...catalog]
    .map((t) => t.tld.toLowerCase())
    .sort((a, b) => b.length - a.length);

  // Check multi-level catalog TLDs (e.g. .com.gh, .co.uk) before single-level dots
  for (const ext of sortedTlds) {
    if (stripped.endsWith(ext) && stripped.length > ext.length) {
      const prefix = stripped.slice(0, stripped.length - ext.length);
      // If user typed a subdomain like "app.mybrand.com", use the primary SLD label or cleaned prefix
      const cleanLabel = prefix
        .split('.')
        .filter(Boolean)
        .join('')
        .replace(/[^a-z0-9-]/g, '')
        .replace(/^-+|-+$/g, '');
      if (cleanLabel) {
        return {
          name: cleanLabel,
          explicitTld: ext,
          fullExplicitDomain: `${cleanLabel}${ext}`,
        };
      }
    }
  }

  // Check generic / custom TLDs not in catalog (e.g. .ca, .ng, .gov.gh, .org.uk)
  const firstDot = stripped.indexOf('.');
  if (firstDot > 0) {
    const rawSld = stripped.slice(0, firstDot).replace(/[^a-z0-9-]/g, '').replace(/^-+|-+$/g, '');
    const rawExt = stripped.slice(firstDot).replace(/[^a-z0-9.-]/g, '');
    if (rawSld && rawExt.length > 1) {
      return {
        name: rawSld,
        explicitTld: rawExt,
        fullExplicitDomain: `${rawSld}${rawExt}`,
      };
    }
  }

  const cleanOnly = stripped.replace(/[^a-z0-9-]/g, '').replace(/^-+|-+$/g, '');
  return { name: cleanOnly, explicitTld: '', fullExplicitDomain: '' };
}

export function generateDomainResults(searchTerm: string): DomainResult[] {
  if (!searchTerm || typeof searchTerm !== 'string' || !searchTerm.trim()) return [];

  const activeCatalog = getActiveTldCatalog();
  const { name, explicitTld } = parseDomainSearchInput(searchTerm, activeCatalog);

  if (!name) return [];

  const results: DomainResult[] = [];

  // In-house registered brand domains
  const inHouseBrandDomains = [
    'celoxaghana.online',
    'celoxaghana.com',
  ];

  const premiumKeywords = ['ai', 'cloud', 'nexus', 'app', 'dev', 'meta', 'pay', 'coin', 'trade', 'shop', 'tech', 'smart', 'data', 'block', 'hub', 'bot', 'flow'];

  const buildResultForTld = (tldInfo: TLDDetail): DomainResult => {
    const fullDomain = `${name}${tldInfo.tld}`.toLowerCase();
    const isExplicit = Boolean(explicitTld && explicitTld.toLowerCase() === tldInfo.tld.toLowerCase());

    // Evaluate authoritative internal status & ownership
    const evalStatus = systemDatabase.evaluateDomainStatus(fullDomain);
    const isBrand = evalStatus.isOwnedByPlatformCustomer || inHouseBrandDomains.includes(fullDomain);
    const isKnownInternalOrReserved =
      isBrand ||
      evalStatus.isOwnedByYou ||
      evalStatus.detailedStatus === 'registration_pending' ||
      evalStatus.detailedStatus === 'reserved';

    const isReserved = evalStatus.detailedStatus === 'reserved' || (name.length <= 2 && tldInfo.tld === '.com');
    const isPremium = !isBrand && !isReserved && premiumKeywords.includes(name) && (tldInfo.tld === '.com' || tldInfo.tld === '.ai' || tldInfo.tld === '.io');

    let initialDetailedStatus = evalStatus.detailedStatus;
    let initialStatusMessage = isKnownInternalOrReserved
      ? evalStatus.statusMessage
      : 'Checking live registry availability...';

    if (isPremium && initialDetailedStatus === 'available') {
      initialDetailedStatus = 'premium';
    } else if (isReserved && initialDetailedStatus === 'available') {
      initialDetailedStatus = 'reserved';
      initialStatusMessage = 'This short domain is reserved by registry policy.';
    }

    let regPrice = tldInfo.registrationPrice;
    if (isPremium) {
      regPrice = regPrice * 25 + 499;
    }

    // Only treat as immediately available if not reserved/brand/owned; UI waits for isCheckingLive: false
    const isAvail = (initialDetailedStatus === 'available' || initialDetailedStatus === 'premium') && !isBrand;

    // Priority scoring: explicit search gets 100, then top global TLDs
    let popularityScore = 80;
    if (isExplicit) popularityScore = 100;
    else if (tldInfo.tld === '.com') popularityScore = 98;
    else if (tldInfo.tld === '.net') popularityScore = 96;
    else if (tldInfo.tld === '.org') popularityScore = 95;
    else if (tldInfo.tld === '.ai') popularityScore = 94;
    else if (tldInfo.tld === '.io') popularityScore = 93;
    else if (tldInfo.tld === '.online') popularityScore = 91;
    else if (tldInfo.tld === '.site' || tldInfo.tld === '.store' || tldInfo.tld === '.tech') popularityScore = 88;

    const standardPriceGhs = tldInfo.totalPriceGhs || tldInfo.priceGhs || Number((tldInfo.registrationPrice * 15.5).toFixed(2));
    const resolvedPriceGhs = isPremium
      ? Number((standardPriceGhs * 25 + 499 * 15.5).toFixed(2))
      : standardPriceGhs;

    return {
      id: `search-dom-${fullDomain.replace(/[^a-z0-9]/g, '-')}`,
      domain: fullDomain,
      name: name,
      tld: tldInfo.tld,
      isAvailable: isAvail,
      isPremium: isPremium,
      detailedStatus: initialDetailedStatus,
      statusMessage: initialStatusMessage,
      isOwnedByCurrentUser: evalStatus.isOwnedByYou,
      ownershipRecordId: evalStatus.ownership?.id,
      expiryDate: evalStatus.expiryDate,
      creationDate: evalStatus.creationDate,
      timelineStep: evalStatus.timelineStep,
      isBrandRegistered: isBrand,
      brandRegistrar: isBrand ? 'ApexDomain Enterprise / Celoxa Technology Group Ltd' : undefined,
      registrationPrice: Number(regPrice.toFixed(2)),
      renewalPrice: tldInfo.renewalPrice,
      transferPrice: tldInfo.transferPrice,
      restorePrice: tldInfo.restorePrice,
      icannFee: tldInfo.icannFee,
      priceGhs: resolvedPriceGhs,
      renewalPriceGhs: tldInfo.renewalPriceGhs ?? Number((tldInfo.renewalPrice * 15.5).toFixed(2)),
      transferPriceGhs: tldInfo.transferPriceGhs ?? Number((tldInfo.transferPrice * 15.5).toFixed(2)),
      totalPriceGhs: resolvedPriceGhs,
      category: tldInfo.category,
      description: isBrand
        ? (evalStatus.isOwnedByYou ? 'Managed in your ApexDomain Account' : 'Registered in-house with ApexDomain / Celoxa Group')
        : tldInfo.description,
      timeEstimate: tldInfo.tld === '.com' || tldInfo.tld === '.net' || tldInfo.tld === '.org' ? 'Instant' : '1-3 minutes',
      popularityScore,
      characterLength: fullDomain.length,
      brandScore: Math.min(99, Math.max(70, 100 - name.length * 2 + (tldInfo.tld === '.com' || tldInfo.tld === '.net' ? 10 : 5))),
      hasPrivacyIncluded: true,
      isCheckingLive: !isKnownInternalOrReserved && !isReserved,
    };
  };

  // If the user explicitly typed an extension not in the standard catalog (e.g. .ca, .ng, .gov.gh), include it first
  if (explicitTld && !activeCatalog.some((t) => t.tld.toLowerCase() === explicitTld.toLowerCase())) {
    const customTld: TLDDetail = {
      tld: explicitTld,
      name: `${explicitTld.toUpperCase()} Extension`,
      category: 'International',
      priceGhs: 250,
      renewalPriceGhs: 250,
      transferPriceGhs: 250,
      totalPriceGhs: 250,
      registrationPrice: 16.13,
      renewalPrice: 16.13,
      transferPrice: 16.13,
      restorePrice: 80,
      icannFee: 0.18,
      description: `Direct registry lookup for ${name}${explicitTld}.`,
      status: 'active',
    };
    results.push(buildResultForTld(customTld));
  }

  // Direct TLD variations across active catalog
  activeCatalog.forEach((tldInfo) => {
    results.push(buildResultForTld(tldInfo));
  });

  // Ensure strict uniqueness and sort by priority
  const seen = new Set<string>();
  const uniqueResults = results.filter((item) => {
    if (seen.has(item.domain)) return false;
    seen.add(item.domain);
    return true;
  });

  // Sort: explicit match first, then by popularityScore descending
  return uniqueResults.sort((a, b) => {
    if (explicitTld) {
      if (a.tld.toLowerCase() === explicitTld.toLowerCase()) return -1;
      if (b.tld.toLowerCase() === explicitTld.toLowerCase()) return 1;
    }
    return (b.popularityScore || 0) - (a.popularityScore || 0);
  });
}

// Real-Time Live Server & Browser-Direct Batch Verification Helper
export async function enrichResultsWithLiveAvailability(
  results: DomainResult[]
): Promise<DomainResult[]> {
  if (!results || results.length === 0) return [];

  // Verify ALL searched TLD extensions in real time in batches of 50
  const allDomains = Array.from(new Set(results.map((r) => r.domain.toLowerCase())));
  const statusMap = new Map<string, LiveDomainVerificationResult>();

  try {
    for (let i = 0; i < allDomains.length; i += 50) {
      const batch = allDomains.slice(i, i + 50);
      const verifiedResults = await verifyDomainAvailabilityBatch(batch);
      verifiedResults.forEach((item) => {
        statusMap.set(item.domain.toLowerCase(), item);
      });
    }

    return results.map((r) => {
      const match = statusMap.get(r.domain.toLowerCase());
      if (match) {
        const evalStatus = systemDatabase.evaluateDomainStatus(r.domain, undefined, {
          isAvailable: match.isAvailable,
          isBrandRegistered: match.isBrandRegistered,
          registrar: match.registrar,
          creationDate: match.creationDate,
          expirationDate: match.expirationDate,
          unableToVerify: match.unableToVerify,
        });

        let finalStatus = evalStatus.detailedStatus;
        if (finalStatus === 'available' && r.isPremium) {
          finalStatus = 'premium';
        }
        const isAvail = finalStatus === 'available' || finalStatus === 'premium';

        return {
          ...r,
          isAvailable: isAvail,
          detailedStatus: finalStatus,
          statusMessage: evalStatus.statusMessage,
          isOwnedByCurrentUser: evalStatus.isOwnedByYou,
          ownershipRecordId: evalStatus.ownership?.id,
          expiryDate: evalStatus.expiryDate,
          creationDate: evalStatus.creationDate,
          timelineStep: evalStatus.timelineStep,
          isBrandRegistered: evalStatus.isOwnedByPlatformCustomer || Boolean(match.isBrandRegistered),
          brandRegistrar: match.brandRegistrar || r.brandRegistrar,
          registeredOwnerEmail: evalStatus.isOwnedByYou ? evalStatus.ownership?.ownerEmail : undefined,
          realRegistrarName: match.registrar,
          isCheckingLive: false,
        };
      }
      return {
        ...r,
        isAvailable: false,
        detailedStatus: 'unable_to_verify',
        statusMessage: 'Unable to confirm live registry status right now. Retry verification.',
        isCheckingLive: false,
      };
    });
  } catch (err) {
    console.error('Failed to verify live domain availability batch:', err);
    return results.map((r) => {
      const evalStatus = systemDatabase.evaluateDomainStatus(r.domain, undefined, {
        unableToVerify: true,
      });
      return {
        ...r,
        detailedStatus: evalStatus.detailedStatus,
        statusMessage: evalStatus.statusMessage,
        isAvailable: false,
        isCheckingLive: false,
      };
    });
  }
}

export function getLiveSearchSuggestions(query: string): DomainResult[] {
  if (!query || query.trim().length < 2) return [];
  const all = generateDomainResults(query);
  return all.slice(0, 5);
}

export interface FilterOptions {
  category?: string;
  tld?: string;
  minPrice?: number;
  maxPrice?: number;
  sortBy?: 'price_asc' | 'price_desc' | 'popular' | 'alpha' | 'score';
  availabilityOnly?: boolean;
}

export function filterAndSortResults(
  results: DomainResult[],
  filters: FilterOptions
): DomainResult[] {
  let filtered = [...results];

  if (filters.availabilityOnly) {
    filtered = filtered.filter((r) => r.isAvailable);
  }

  if (filters.category && filters.category !== 'All') {
    filtered = filtered.filter((r) => r.category === filters.category);
  }

  if (filters.tld && filters.tld !== 'All') {
    filtered = filtered.filter((r) => (r.tld || '').toLowerCase() === (filters.tld || '').toLowerCase());
  }

  if (filters.minPrice !== undefined && filters.maxPrice !== undefined) {
    filtered = filtered.filter(
      (r) => r.registrationPrice >= filters.minPrice! && r.registrationPrice <= filters.maxPrice!
    );
  }

  if (filters.sortBy) {
    switch (filters.sortBy) {
      case 'price_asc':
        filtered.sort((a, b) => a.registrationPrice - b.registrationPrice);
        break;
      case 'price_desc':
        filtered.sort((a, b) => b.registrationPrice - a.registrationPrice);
        break;
      case 'alpha':
        filtered.sort((a, b) => a.domain.localeCompare(b.domain));
        break;
      case 'score':
        filtered.sort((a, b) => b.brandScore - a.brandScore);
        break;
      case 'popular':
      default:
        filtered.sort((a, b) => b.popularityScore - a.popularityScore);
        break;
    }
  }

  return filtered;
}

