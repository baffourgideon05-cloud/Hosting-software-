import { CartItem } from '../types';
import { cPanelService } from '../services/cPanelService';
import { systemDatabase } from '../services/systemDatabase';
import { CURRENCY_RATES } from './domainSearchEngine';

export const PLACEHOLDER_HOSTING_DOMAINS = new Set([
  'mysite.com',
  'mysite.online',
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'demo.com',
  'domain.com',
  'yourdomain.com',
  'nexustech.io',
  'localhost',
]);

export function normalizeHostingDomainInput(raw: string): string {
  return (raw || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0]
    .split('?')[0]
    .trim();
}

export function isPlaceholderHostingDomain(raw: string): boolean {
  const clean = normalizeHostingDomainInput(raw);
  if (!clean) return true;
  if (PLACEHOLDER_HOSTING_DOMAINS.has(clean)) return true;
  if (clean.startsWith('mysite-') || clean.startsWith('demo-') || clean.startsWith('placeholder')) {
    return true;
  }
  return false;
}

export function validateHostingDomain(raw: string): {
  valid: boolean;
  normalized: string;
  reason?: string;
} {
  const normalized = normalizeHostingDomainInput(raw);
  if (!normalized) {
    return {
      valid: false,
      normalized: '',
      reason: 'Please choose or enter a real domain name before continuing.',
    };
  }
  if (isPlaceholderHostingDomain(normalized)) {
    return {
      valid: false,
      normalized,
      reason: `"${normalized}" is a demo/placeholder domain. Please register a new domain or enter your own real domain.`,
    };
  }
  // Strict FQDN check (supports multi-level TLDs like .co.uk, .com.gh, etc.)
  const fqdnRegex = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;
  if (!fqdnRegex.test(normalized)) {
    return {
      valid: false,
      normalized,
      reason: 'Enter a valid domain name including its extension (e.g. mybrand.com or shop.co.uk).',
    };
  }
  return { valid: true, normalized };
}

export const DEFAULT_SYSTEM_NAMESERVERS: [string, string] = ['ns1.azevoro.com', 'ns2.azevoro.com'];

export async function resolveSystemNameservers(): Promise<{
  nameservers: string[];
  serverIp: string;
  serverHostname: string;
  source: 'whm_live' | 'system_settings';
}> {
  const rawSettingsNs = systemDatabase.getSettings()?.hostingProvisioning?.defaultNameservers;
  const settingsNs: string[] = Array.isArray(rawSettingsNs)
    ? rawSettingsNs.filter((ns): ns is string => typeof ns === 'string' && ns.trim().length > 0)
    : [];

  try {
    const pub = await cPanelService.getPublicConfig();
    const rawWhmNs = pub?.nameservers;
    const whmNs: string[] = Array.isArray(rawWhmNs)
      ? rawWhmNs.filter((ns): ns is string => typeof ns === 'string' && ns.trim().length > 0)
      : [];
    if (pub?.isConfigured && whmNs.length >= 2) {
      return {
        nameservers: whmNs,
        serverIp: pub.serverIp || '',
        serverHostname: pub.hostname || '',
        source: 'whm_live',
      };
    }
    const fallbackNs =
      whmNs.length >= 2
        ? whmNs
        : settingsNs.length >= 2
        ? settingsNs
        : [...DEFAULT_SYSTEM_NAMESERVERS];
    return {
      nameservers: fallbackNs,
      serverIp: pub?.serverIp || '',
      serverHostname: pub?.hostname || '',
      source: whmNs.length >= 2 ? 'whm_live' : 'system_settings',
    };
  } catch {
    return {
      nameservers: settingsNs.length >= 2 ? settingsNs : [...DEFAULT_SYSTEM_NAMESERVERS],
      serverIp: '',
      serverHostname: '',
      source: 'system_settings',
    };
  }
}

export function getSyncSystemNameservers(): string[] {
  const rawSettingsNs = systemDatabase.getSettings()?.hostingProvisioning?.defaultNameservers;
  const settingsNs: string[] = Array.isArray(rawSettingsNs)
    ? rawSettingsNs.filter((ns): ns is string => typeof ns === 'string' && ns.trim().length > 0)
    : [];
  return settingsNs.length >= 2 ? settingsNs : [...DEFAULT_SYSTEM_NAMESERVERS];
}

export interface CustomerPendingDomainItem {
  domain: string;
  orderId: string;
  status: 'Payment Pending' | 'Payment Failed';
  paymentStatus: 'pending' | 'failed';
  createdAt: string;
  amount?: number;
  currency?: string;
}

export interface CustomerVerifiedDomainItem {
  id: string;
  domain: string;
  status: 'active';
  nameserverStatus: 'active' | 'pending_update';
  freeSslStatus: 'active' | 'pending_dns';
  nameservers: string[];
  expiryDate: string;
  autoRenew: boolean;
}

/**
 * Strictly separates customer domains into:
 * 1. verifiedDomains: paymentVerified === true && status === 'active' (ONLY selectable domains)
 * 2. pendingPaymentDomains: unpaid / pending approval / failed domain orders (read-only, NOT selectable)
 */
export function getCustomerDomainInventory(params: {
  userId?: string;
  userEmail?: string;
  orders?: Array<{
    id: string;
    orderNumber?: string;
    customerId?: string;
    customerEmail?: string;
    status: string;
    paymentStatus?: string;
    createdAt: string;
    total?: number;
    currency?: string;
    items: Array<{ type?: string; domain?: string; domainBindingMode?: string }>;
  }>;
  paymentSubmissions?: Array<{
    id: string;
    orderId?: string;
    domains: string[];
    customerEmail?: string;
    status: 'completed' | 'pending_approval' | 'failed' | 'refunded';
    createdAt: string;
    amount?: number;
    currency?: string;
  }>;
}): {
  verifiedDomains: CustomerVerifiedDomainItem[];
  pendingPaymentDomains: CustomerPendingDomainItem[];
} {
  const cleanEmail = (params.userEmail || '').toLowerCase().trim();
  const sysNs = getSyncSystemNameservers().slice(0, 2).map((n) => n.toLowerCase());

  const ownedVerified = systemDatabase.getDomainOwnershipRecordsForUser(params.userId, cleanEmail);
  const verifiedSet = new Set<string>();
  const verifiedDomains: CustomerVerifiedDomainItem[] = [];

  for (const rec of ownedVerified) {
    const dom = normalizeHostingDomainInput(rec.domain);
    if (!dom || verifiedSet.has(dom)) continue;
    verifiedSet.add(dom);

    const recNs = (rec.nameservers || []).map((n) => n.toLowerCase().trim());
    const nsMatchesSystem =
      recNs.length >= 2 &&
      (sysNs.some((s) => recNs.includes(s)) || rec.nameserverStatus === 'active');

    verifiedDomains.push({
      id: rec.id,
      domain: dom,
      status: 'active',
      nameserverStatus: rec.nameserverStatus || (nsMatchesSystem ? 'active' : 'pending_update'),
      freeSslStatus: rec.freeSslStatus || (nsMatchesSystem ? 'active' : 'pending_dns'),
      nameservers: rec.nameservers && rec.nameservers.length >= 2 ? rec.nameservers : [...DEFAULT_SYSTEM_NAMESERVERS],
      expiryDate: rec.expiryDate,
      autoRenew: rec.autoRenew !== false,
    });
  }

  // Also cross-check verified purchases ledger for completeness
  if (cleanEmail) {
    const ledgerPurchases = systemDatabase.getPurchasedDomainsForCustomer(cleanEmail);
    for (const p of ledgerPurchases) {
      const dom = normalizeHostingDomainInput(p.domain);
      if (!dom || p.status !== 'active' || verifiedSet.has(dom)) continue;
      verifiedSet.add(dom);
      verifiedDomains.push({
        id: p.id,
        domain: dom,
        status: 'active',
        nameserverStatus: 'active',
        freeSslStatus: 'active',
        nameservers: p.nameservers && p.nameservers.length >= 2 ? p.nameservers : [...DEFAULT_SYSTEM_NAMESERVERS],
        expiryDate: p.expiryDate,
        autoRenew: true,
      });
    }
  }

  const pendingMap = new Map<string, CustomerPendingDomainItem>();

  // Scan unverified / pending domain ownership records (e.g. pending_registration or !paymentVerified)
  for (const rec of systemDatabase.getDomainOwnershipRecords()) {
    const isOwner =
      (params.userId && rec.ownerUserId === params.userId) ||
      (cleanEmail && rec.ownerEmail.toLowerCase().trim() === cleanEmail);
    if (!isOwner) continue;
    const dom = normalizeHostingDomainInput(rec.domain);
    if (!dom || verifiedSet.has(dom)) continue;
    if (rec.paymentVerified !== true || rec.status === 'pending_registration') {
      pendingMap.set(dom, {
        domain: dom,
        orderId: rec.orderId || rec.id,
        status: 'Payment Pending',
        paymentStatus: 'pending',
        createdAt: rec.createdAt || rec.registeredDate || new Date().toISOString().slice(0, 10),
      });
    }
  }

  // Scan commerce orders belonging to this customer that are awaiting payment or failed
  if (Array.isArray(params.orders)) {
    for (const ord of params.orders) {
      const matchesUser =
        (params.userId && ord.customerId === params.userId) ||
        (cleanEmail && (ord.customerEmail || '').toLowerCase().trim() === cleanEmail);
      if (!matchesUser) continue;
      const isPaid = ord.status === 'PAID' || ord.status === 'COMPLETED' || ord.paymentStatus === 'SUCCESS';
      if (isPaid || ord.status === 'CANCELLED' || ord.status === 'REFUNDED') continue;

      const isFailed = ord.paymentStatus === 'FAILED' || ord.status === 'PROVISIONING_FAILED';
      for (const item of ord.items || []) {
        const isDomainOrderItem =
          item.type === 'domain' ||
          item.domainBindingMode === 'register_bundle' ||
          item.domainBindingMode === 'transfer';
        if (!isDomainOrderItem) continue;
        const dom = normalizeHostingDomainInput(item.domain || '');
        if (!dom || verifiedSet.has(dom)) continue;
        if (!pendingMap.has(dom)) {
          pendingMap.set(dom, {
            domain: dom,
            orderId: ord.orderNumber || ord.id,
            status: isFailed ? 'Payment Failed' : 'Payment Pending',
            paymentStatus: isFailed ? 'failed' : 'pending',
            createdAt: (ord.createdAt || '').slice(0, 10),
            amount: ord.total,
            currency: ord.currency,
          });
        }
      }
    }
  }

  // Scan pending/failed manual payment submissions
  if (Array.isArray(params.paymentSubmissions)) {
    for (const sub of params.paymentSubmissions) {
      const matchesEmail = cleanEmail && (sub.customerEmail || '').toLowerCase().trim() === cleanEmail;
      if (!matchesEmail) continue;
      if (sub.status === 'completed' || sub.status === 'refunded') continue;
      for (const rawDom of sub.domains || []) {
        const dom = normalizeHostingDomainInput(rawDom);
        if (!dom || verifiedSet.has(dom)) continue;
        if (!pendingMap.has(dom)) {
          pendingMap.set(dom, {
            domain: dom,
            orderId: sub.orderId || sub.id,
            status: sub.status === 'failed' ? 'Payment Failed' : 'Payment Pending',
            paymentStatus: sub.status === 'failed' ? 'failed' : 'pending',
            createdAt: sub.createdAt,
            amount: sub.amount,
            currency: sub.currency,
          });
        }
      }
    }
  }

  return {
    verifiedDomains,
    pendingPaymentDomains: Array.from(pendingMap.values()),
  };
}

/**
 * Checks if a domain is already owned/used in the platform before allowing duplicate purchase or external binding.
 */
export function checkDomainPlatformAvailability(
  rawDomain: string,
  currentUserEmail?: string
): {
  normalized: string;
  validFormat: boolean;
  reason?: string;
  isOwnedByCurrentUser: boolean;
  isOwnedByAnotherCustomer: boolean;
  isAttachedToActiveHosting: boolean;
} {
  const format = validateHostingDomain(rawDomain);
  if (!format.valid) {
    return {
      normalized: format.normalized,
      validFormat: false,
      reason: format.reason,
      isOwnedByCurrentUser: false,
      isOwnedByAnotherCustomer: false,
      isAttachedToActiveHosting: false,
    };
  }

  const dom = format.normalized;
  const cleanEmail = (currentUserEmail || '').toLowerCase().trim();
  const ownership = systemDatabase.findDomainOwnership(dom);
  const purchased = systemDatabase.isDomainActuallyPurchased(dom);

  const isOwnedByCurrentUser = Boolean(
    ownership &&
      ownership.paymentVerified === true &&
      ownership.status === 'active' &&
      cleanEmail &&
      ownership.ownerEmail.toLowerCase().trim() === cleanEmail
  );

  const isOwnedByAnotherCustomer = Boolean(
    (purchased && !isOwnedByCurrentUser) ||
      (ownership &&
        ownership.status === 'active' &&
        ownership.paymentVerified === true &&
        (!cleanEmail || ownership.ownerEmail.toLowerCase().trim() !== cleanEmail))
  );

  const provisioned = systemDatabase.getProvisionedAccounts();
  const isAttachedToActiveHosting = provisioned.some(
    (p) => normalizeHostingDomainInput(p.domain) === dom && p.status !== 'failed'
  );

  return {
    normalized: dom,
    validFormat: true,
    isOwnedByCurrentUser,
    isOwnedByAnotherCustomer,
    isAttachedToActiveHosting,
  };
}

export function checkHostingCartItemReadiness(
  item: CartItem,
  allCartItems: CartItem[] = [],
  ownedAccountDomains: string[] = []
): {
  ready: boolean;
  issue?: string;
  needsNameserverUpdate: boolean;
  matchedInCartDomain: boolean;
  isPendingDomainLater?: boolean;
} {
  if (item.itemType !== 'hosting') {
    return { ready: true, needsNameserverUpdate: false, matchedInCartDomain: false };
  }

  // Option C: Customer explicitly chose "Update Nameservers Later" / skip domain for now
  if (item.domainBindingMode === 'skip_later') {
    return {
      ready: true,
      needsNameserverUpdate: false,
      matchedInCartDomain: false,
      isPendingDomainLater: true,
    };
  }

  const check = validateHostingDomain(item.domain || '');
  if (!check.valid) {
    return {
      ready: false,
      issue: check.reason,
      needsNameserverUpdate: false,
      matchedInCartDomain: false,
    };
  }

  const normalizedDom = check.normalized;
  const matchedInCart = allCartItems.some(
    (other) =>
      other.id !== item.id &&
      other.itemType !== 'hosting' &&
      normalizeHostingDomainInput(other.domain) === normalizedDom
  );
  const ownedInAccount = ownedAccountDomains.some(
    (d) => normalizeHostingDomainInput(d) === normalizedDom
  );

  const mode = item.domainBindingMode;
  const isExternal =
    mode === 'existing_external' ||
    (!matchedInCart && !ownedInAccount && mode !== 'register_bundle' && mode !== 'transfer');

  if (isExternal && !item.nameserverConfirmed) {
    return {
      ready: false,
      issue: `External domain ${normalizedDom} requires nameserver acknowledgement before checkout so your website is not unreachable.`,
      needsNameserverUpdate: true,
      matchedInCartDomain: false,
    };
  }

  return {
    ready: true,
    needsNameserverUpdate: isExternal,
    matchedInCartDomain: matchedInCart,
  };
}

export function getCycleDisplayPriceGhs(priceUsd: number): number {
  const rate = CURRENCY_RATES.GHS?.rate || 15.5;
  return Number((priceUsd * rate).toFixed(2));
}
