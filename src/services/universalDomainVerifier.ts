import { WhoisData } from '../types';
import { systemDatabase } from './systemDatabase';

export interface LiveDomainVerificationResult {
  domain: string;
  isAvailable: boolean;
  isBrandRegistered?: boolean;
  brandRegistrar?: string;
  ownerEmail?: string;
  registrar?: string;
  status: string;
  creationDate?: string;
  expirationDate?: string;
  nameservers?: string[];
  unableToVerify?: boolean;
  authoritativeSource?:
    | 'API_SERVER'
    | 'NETLIFY_SERVERLESS'
    | 'BROWSER_DOH_CLOUDFLARE'
    | 'BROWSER_DOH_GOOGLE'
    | 'PUBLIC_RDAP'
    | 'IN_HOUSE_REGISTRY';
}

// In-memory verification cache for session duration (never stores unableToVerify)
const verificationCache = new Map<string, { result: LiveDomainVerificationResult; timestamp: number; ttlMs: number }>();
const TAKEN_CACHE_TTL_MS = 1000 * 60 * 10; // 10 minutes
const AVAILABLE_CACHE_TTL_MS = 1000 * 60 * 2; // 2 minutes

export function clearDomainVerificationCache(domain?: string) {
  if (domain) {
    verificationCache.delete(domain.toLowerCase().trim());
  } else {
    verificationCache.clear();
  }
}

// Helper: Run fetch with timeout
async function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 4500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(timer);
    return res;
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

// Exact registry-reserved infrastructure domains
const GLOBAL_RESERVED_DOMAINS = new Set([
  'icann.org',
  'iana.org',
  'root-servers.net',
  'example.com',
  'example.org',
  'example.net',
  'localhost',
  'nic.uk',
  'nic.gh',
]);

// Direct authoritative RDAP endpoints (CORS-friendly fallback when backend API is unavailable)
const DIRECT_RDAP_BASE: Record<string, string> = {
  com: 'https://rdap.verisign.com/com/v1/',
  net: 'https://rdap.verisign.com/net/v1/',
  org: 'https://rdap.publicinterestregistry.org/rdap/',
  info: 'https://rdap.identitydigital.services/rdap/',
  xyz: 'https://rdap.centralnic.com/xyz/',
  online: 'https://rdap.radix.host/rdap/',
  site: 'https://rdap.radix.host/rdap/',
  tech: 'https://rdap.radix.host/rdap/',
  store: 'https://rdap.radix.host/rdap/',
  app: 'https://pubapi.registry.google/rdap/',
  dev: 'https://pubapi.registry.google/rdap/',
  ai: 'https://rdap.identitydigital.services/rdap/',
  live: 'https://rdap.identitydigital.services/rdap/',
  uk: 'https://rdap.nominet.uk/uk/',
};

function cacheResult(domain: string, result: LiveDomainVerificationResult) {
  if (result.unableToVerify) return; // Never cache unverified failures
  verificationCache.set(domain.toLowerCase().trim(), {
    result,
    timestamp: Date.now(),
    ttlMs: result.isAvailable ? AVAILABLE_CACHE_TTL_MS : TAKEN_CACHE_TTL_MS,
  });
}

/**
 * Direct DNS-over-HTTPS (DoH) Resolver via Cloudflare
 */
async function queryDohCloudflare(domain: string, recordType = 'NS'): Promise<{ Status: number; Answer?: any[]; Authority?: any[] } | null> {
  try {
    const res = await fetchWithTimeout(
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${recordType}`,
      {
        headers: { Accept: 'application/dns-json' },
      },
      2500
    );

    if (!res.ok) return null;
    return await res.json();
  } catch {
    try {
      const fallbackRes = await fetchWithTimeout(
        `https://1.1.1.1/dns-query?name=${encodeURIComponent(domain)}&type=${recordType}`,
        {
          headers: { Accept: 'application/dns-json' },
        },
        2000
      );
      if (!fallbackRes.ok) return null;
      return await fallbackRes.json();
    } catch {
      return null;
    }
  }
}

/**
 * Direct DNS-over-HTTPS Resolver via Google Public DNS
 */
async function queryDohGoogle(domain: string, recordType = 'NS'): Promise<{ Status: number; Answer?: any[]; Authority?: any[] } | null> {
  try {
    const res = await fetchWithTimeout(
      `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=${recordType}`,
      {},
      2500
    );
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * Direct browser RDAP query (hits direct registry RDAP server first, then rdap.org)
 */
async function queryDirectRdapBrowser(clean: string): Promise<{ status: 'found' | 'not_found' | 'error'; data?: any }> {
  const parts = clean.split('.');
  const rootTld = parts[parts.length - 1]?.toLowerCase() || '';
  const directBase = DIRECT_RDAP_BASE[rootTld];

  const urls = directBase
    ? [`${directBase}domain/${encodeURIComponent(clean)}`, `https://rdap.org/domain/${encodeURIComponent(clean)}`]
    : [`https://rdap.org/domain/${encodeURIComponent(clean)}`];

  for (const url of urls) {
    try {
      const rdapRes = await fetchWithTimeout(url, { headers: { Accept: 'application/rdap+json, application/json' } }, 3500);
      if (rdapRes.ok) {
        const data = await rdapRes.json().catch(() => null);
        return { status: 'found', data };
      }
      if (rdapRes.status === 404) {
        return { status: 'not_found' };
      }
    } catch {
      // Try next RDAP endpoint
    }
  }

  return { status: 'error' };
}

/**
 * Universal Authoritative Domain Availability Prober
 * 1. In-house platform registry
 * 2. Express / Netlify authoritative RDAP + Port-43 WHOIS + Anycast DNS server endpoint
 * 3. Direct Browser DoH + Direct Registry RDAP (only if backend is unreachable)
 */
export async function probeSingleDomainAvailability(domain: string): Promise<LiveDomainVerificationResult> {
  const clean = domain
    .toLowerCase()
    .trim()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split(/[/?#]/)[0]
    .replace(/\.+$/, '');

  // 1. Check local cache
  const cached = verificationCache.get(clean);
  if (cached && Date.now() - cached.timestamp < cached.ttlMs) {
    return cached.result;
  }

  // 2. Check internal platform registry (systemDatabase ownership)
  const ownership = systemDatabase.findDomainOwnership(clean);
  if (ownership) {
    const result: LiveDomainVerificationResult = {
      domain: clean,
      isAvailable: false,
      isBrandRegistered: true,
      brandRegistrar: 'ApexDomain Enterprise / Celoxa Technology Group Ltd',
      ownerEmail: ownership.ownerEmail,
      registrar: ownership.registrarName || 'ApexDomain Enterprise / Celoxa Registry (IANA ID 9942)',
      status: 'REGISTERED (In-House Platform Registry)',
      creationDate: ownership.registeredDate,
      expirationDate: ownership.expiryDate,
      nameservers: ownership.nameservers || ['ns1.apexdomain.com', 'ns2.apexdomain.com'],
      authoritativeSource: 'IN_HOUSE_REGISTRY',
    };
    cacheResult(clean, result);
    return result;
  }

  // 3. Check exact reserved domain list
  if (GLOBAL_RESERVED_DOMAINS.has(clean)) {
    const result: LiveDomainVerificationResult = {
      domain: clean,
      isAvailable: false,
      isBrandRegistered: false,
      registrar: 'Restricted Registry Operator',
      status: 'RESTRICTED / RESERVED BY REGISTRY POLICY',
      authoritativeSource: 'IN_HOUSE_REGISTRY',
    };
    cacheResult(clean, result);
    return result;
  }

  // 4. Try backend API server authoritative lookup (DNS + Direct RDAP + Port-43 WHOIS + Reseller API)
  try {
    const apiRes = await fetchWithTimeout(
      '/api/domains/check-availability',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: clean }),
      },
      7500
    );
    const contentType = apiRes.headers.get('content-type') || '';
    if (apiRes.ok && contentType.includes('application/json')) {
      const data = await apiRes.json();
      if (typeof data.isAvailable === 'boolean') {
        const result: LiveDomainVerificationResult = {
          domain: clean,
          isAvailable: data.isAvailable && !data.unableToVerify,
          unableToVerify: Boolean(data.unableToVerify),
          isBrandRegistered: data.isBrandRegistered,
          brandRegistrar: data.brandRegistrar,
          registrar: data.registrar,
          status: data.status || (data.isAvailable ? 'AVAILABLE FOR REGISTRATION' : 'REGISTERED'),
          creationDate: data.creationDate,
          expirationDate: data.expirationDate,
          nameservers: data.nameservers,
          authoritativeSource: 'API_SERVER',
        };
        cacheResult(clean, result);
        return result;
      }
    }
  } catch {
    // Proceed to browser-direct authoritative verification if server unavailable
  }

  // 5. Query DNS-over-HTTPS (Cloudflare / Google) for active delegation
  try {
    let dohResult = await queryDohCloudflare(clean, 'NS');
    if (!dohResult) {
      dohResult = await queryDohGoogle(clean, 'NS');
    }

    if (dohResult && dohResult.Status === 0) {
      if (Array.isArray(dohResult.Answer) && dohResult.Answer.length > 0) {
        const nameservers = dohResult.Answer.map((a: any) => String(a.data || '').replace(/\.$/, '')).filter(Boolean);
        const result: LiveDomainVerificationResult = {
          domain: clean,
          isAvailable: false,
          isBrandRegistered: false,
          registrar: 'Accredited Registrar (Active DNS Zone)',
          status: 'REGISTERED (Active DNS Zone Delegated)',
          nameservers: nameservers.length > 0 ? nameservers : undefined,
          authoritativeSource: 'BROWSER_DOH_CLOUDFLARE',
        };
        cacheResult(clean, result);
        return result;
      }

      const [soaResult, aResult] = await Promise.all([
        queryDohCloudflare(clean, 'SOA'),
        queryDohCloudflare(clean, 'A'),
      ]);

      if (soaResult?.Status === 0 && Array.isArray(soaResult.Answer) && soaResult.Answer.length > 0) {
        const result: LiveDomainVerificationResult = {
          domain: clean,
          isAvailable: false,
          isBrandRegistered: false,
          registrar: 'Accredited Registrar',
          status: 'REGISTERED (Active SOA Record)',
          authoritativeSource: 'BROWSER_DOH_CLOUDFLARE',
        };
        cacheResult(clean, result);
        return result;
      }

      if (aResult?.Status === 0 && Array.isArray(aResult.Answer) && aResult.Answer.length > 0) {
        const result: LiveDomainVerificationResult = {
          domain: clean,
          isAvailable: false,
          isBrandRegistered: false,
          registrar: 'Accredited Registrar',
          status: 'REGISTERED (Active IP Address / Web Server)',
          authoritativeSource: 'BROWSER_DOH_CLOUDFLARE',
        };
        cacheResult(clean, result);
        return result;
      }
    }
  } catch (dohErr) {
    console.warn(`DoH query skipped for ${clean}:`, dohErr);
  }

  // 6. DNS returned NXDOMAIN or had no records -> MUST verify via authoritative RDAP before claiming Available
  //    (parked, serverHold/clientHold, and newly registered domains often return NXDOMAIN in DNS!)
  try {
    const rdapCheck = await queryDirectRdapBrowser(clean);
    if (rdapCheck.status === 'found') {
      const result: LiveDomainVerificationResult = {
        domain: clean,
        isAvailable: false,
        isBrandRegistered: false,
        registrar: rdapCheck.data?.entities?.[0]?.handle || 'Accredited Registrar (RDAP Registered)',
        status: 'REGISTERED (Authoritative RDAP Registry Confirmed)',
        authoritativeSource: 'PUBLIC_RDAP',
      };
      cacheResult(clean, result);
      return result;
    }

    if (rdapCheck.status === 'not_found') {
      const result: LiveDomainVerificationResult = {
        domain: clean,
        isAvailable: true,
        isBrandRegistered: false,
        registrar: 'ApexDomain Enterprise (Ready to Register)',
        status: 'AVAILABLE FOR REGISTRATION',
        authoritativeSource: 'PUBLIC_RDAP',
      };
      cacheResult(clean, result);
      return result;
    }
  } catch (rdapErr) {
    console.warn(`RDAP fallback skipped for ${clean}:`, rdapErr);
  }

  // 7. Never fabricate "Available" if neither backend nor direct RDAP could verify!
  return {
    domain: clean,
    isAvailable: false,
    unableToVerify: true,
    isBrandRegistered: false,
    registrar: 'Registry Verification Incomplete',
    status: 'UNABLE_TO_VERIFY',
    authoritativeSource: 'PUBLIC_RDAP',
  };
}

/**
 * Universal Batch Domain Availability Verifier
 * 1. Uses local /api/domains/batch-check endpoint (which runs DNS + IANA RDAP + Port-43 WHOIS + Reseller API).
 * 2. Falls back to parallel browser-direct verification if backend is unreachable (e.g. static SPA hosting).
 */
export async function verifyDomainAvailabilityBatch(
  domains: string[]
): Promise<LiveDomainVerificationResult[]> {
  if (!domains || domains.length === 0) return [];
  const cleanDomains = Array.from(new Set(domains.map((d) => d.toLowerCase().trim()).filter(Boolean)));

  // Strategy A: Try API server endpoint first (Express container or Netlify functions)
  try {
    const res = await fetchWithTimeout(
      '/api/domains/batch-check',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domains: cleanDomains }),
      },
      15000
    );

    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const data = await res.json();
      if (data.success && Array.isArray(data.results)) {
        const normalized: LiveDomainVerificationResult[] = data.results.map((item: LiveDomainVerificationResult) => {
          const ownership = systemDatabase.findDomainOwnership(item.domain);
          if (ownership) {
            return {
              ...item,
              isAvailable: false,
              unableToVerify: false,
              isBrandRegistered: true,
              registrar: ownership.registrarName || item.registrar,
            };
          }
          return item;
        });

        normalized.forEach((item) => {
          cacheResult(item.domain, item);
        });
        return normalized;
      }
    }
  } catch {
    // Fall back to Strategy B: Browser-Direct Verification
  }

  // Strategy B: Browser-Direct Verification Engine
  const parallelLimit = 6;
  const results: LiveDomainVerificationResult[] = [];

  for (let i = 0; i < cleanDomains.length; i += parallelLimit) {
    const chunk = cleanDomains.slice(i, i + parallelLimit);
    const chunkResults = await Promise.all(chunk.map((dom) => probeSingleDomainAvailability(dom)));
    results.push(...chunkResults);
  }

  return results;
}

/**
 * Universal WHOIS Query Engine
 */
export async function lookupWhoisAuthoritative(domainInput: string): Promise<WhoisData> {
  const domain = (domainInput || '')
    .toLowerCase()
    .trim()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split(/[/?#]/)[0]
    .replace(/\.+$/, '');

  // 1. Check in-house platform registry FIRST
  const ownership = systemDatabase.findDomainOwnership(domain);
  if (ownership) {
    const currentUser = systemDatabase.getCurrentUser();
    const isOwner = !!currentUser && (
      ownership.ownerUserId === currentUser.id ||
      ownership.ownerEmail.toLowerCase().trim() === currentUser.email.toLowerCase().trim()
    );

    const isDnssecSigned = Boolean(ownership.dnsRecords?.some((r) => r.type === 'TXT' && r.value.toLowerCase().includes('dnssec')));

    const rawWhois = `Domain Name: ${domain.toUpperCase()}
Registry Domain ID: APX_${ownership.id.toUpperCase()}
Registrar WHOIS Server: whois.apexdomain.com
Registrar URL: https://celoxaghana.online
Updated Date: ${new Date().toISOString().split('T')[0]}T00:00:00Z
Creation Date: ${ownership.registeredDate}
Registry Expiry Date: ${ownership.expiryDate}
Registrar: ${ownership.registrarName || 'ApexDomain Enterprise / Celoxa Technology Group Ltd (IANA ID 9942)'}
Registrar IANA ID: 9942
Registrar Abuse Contact Email: abuse@celoxaghana.online
Registrar Abuse Contact Phone: +233.302918840
Domain Status: ${ownership.locked ? 'clientTransferProhibited' : 'ok'}
Domain In-House Registration: REGISTERED WITH APEXDOMAIN / CELOXA TECHNOLOGY GROUP
Owner Account: ${isOwner ? `${ownership.ownerName || 'Account Owner'} (${ownership.ownerEmail})` : 'ApexDomain Privacy Guard (PII Redacted)'}
${(ownership.nameservers || ['ns1.apexdomain.com', 'ns2.apexdomain.com']).map((ns) => `Name Server: ${ns.toUpperCase()}`).join('\n')}
DNSSEC: ${isDnssecSigned ? 'signedDelegation' : 'unsigned'}
Authoritative DNS Zone: Celoxa Anycast DNS Cluster (Tier-3 Cloud DC Accra)`;

    return {
      domainName: domain.toUpperCase(),
      status: 'REGISTERED (In-House Platform Registry / Active)',
      detailedStatus: isOwner ? 'owned_by_you' : 'owned_by_platform_customer',
      statusMessage: isOwner ? 'You own this domain on ApexDomain.' : 'Registered through our platform by another customer.',
      isAvailable: false,
      isBrandRegistered: true,
      isOwnedByCurrentUser: isOwner,
      brandRegistrar: 'ApexDomain Enterprise / Celoxa Technology Group Ltd',
      brandAccountEmail: isOwner ? ownership.ownerEmail : undefined,
      registrar: ownership.registrarName || 'ApexDomain Enterprise / Celoxa Technology Group Ltd (IANA ID 9942)',
      registrarIanaId: '9942',
      creationDate: ownership.registeredDate,
      updatedDate: new Date().toISOString().split('T')[0],
      expirationDate: ownership.expiryDate,
      registrantOrganization: isOwner ? (ownership.ownerName || 'Your Account') : 'ApexDomain Privacy Protection / Celoxa Registry',
      registrantCountry: 'GH',
      nameServers: ownership.nameservers || ['ns1.apexdomain.com', 'ns2.apexdomain.com', 'ns3.apexdomain.com'],
      dnssec: isDnssecSigned ? 'signedDelegation' : 'unsigned',
      rawWhoisText: rawWhois,
      dnsRecords: ownership.dnsRecords || [
        { type: 'A', name: '@', value: '198.51.100.42', ttl: 3600 },
        { type: 'CNAME', name: 'www', value: domain, ttl: 3600 }
      ],
      authoritativeSource: 'IN_HOUSE_BRAND_DATABASE',
    };
  }

  // 2. Try Server API endpoint (which runs Live RDAP + Port-43 WHOIS + DNS)
  try {
    const res = await fetchWithTimeout(`/api/whois/${encodeURIComponent(domain)}`, {}, 6500);
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const data = await res.json();
      if (data.whois) {
        return data.whois;
      }
    }
  } catch {
    // Fall back to client-side DoH + direct RDAP probing
  }

  // 3. Browser-Direct DoH + RDAP Fallback
  const [nsRes, aRes, mxRes, soaRes, rdapCheck] = await Promise.all([
    queryDohCloudflare(domain, 'NS'),
    queryDohCloudflare(domain, 'A'),
    queryDohCloudflare(domain, 'MX'),
    queryDohCloudflare(domain, 'SOA'),
    queryDirectRdapBrowser(domain),
  ]);

  const nameservers: string[] = [];
  if (nsRes && Array.isArray(nsRes.Answer)) {
    nsRes.Answer.forEach((a: any) => {
      if (a.data) nameservers.push(String(a.data).replace(/\.$/, ''));
    });
  }

  const aRecords: string[] = [];
  if (aRes && Array.isArray(aRes.Answer)) {
    aRes.Answer.forEach((a: any) => {
      if (a.data) aRecords.push(String(a.data));
    });
  }

  const mxRecords: { exchange: string; priority: number }[] = [];
  if (mxRes && Array.isArray(mxRes.Answer)) {
    mxRes.Answer.forEach((m: any) => {
      if (m.data) {
        const parts = String(m.data).split(' ');
        const prio = parseInt(parts[0], 10) || 10;
        const host = (parts[1] || parts[0]).replace(/\.$/, '');
        mxRecords.push({ exchange: host, priority: prio });
      }
    });
  }

  const dnsRecordsList: { type: string; name: string; value: string; ttl?: number; priority?: number }[] = [];
  nameservers.forEach((ns) => dnsRecordsList.push({ type: 'NS', name: '@', value: ns, ttl: 86400 }));
  aRecords.forEach((ip) => dnsRecordsList.push({ type: 'A', name: '@', value: ip, ttl: 300 }));
  mxRecords.forEach((mx) => dnsRecordsList.push({ type: 'MX', name: '@', value: mx.exchange, ttl: 3600, priority: mx.priority }));

  const hasDns = nameservers.length > 0 || aRecords.length > 0 || mxRecords.length > 0 || (soaRes?.Status === 0 && soaRes?.Answer?.length);

  if (rdapCheck.status === 'found' || hasDns) {
    const rawWhois = `========================================================================
AUTHORITATIVE WHOIS / RDAP RECORD
========================================================================
Domain Name: ${domain.toUpperCase()}
Registry Status: REGISTERED (${rdapCheck.status === 'found' ? 'RDAP Confirmed' : 'Authoritative Delegation Active'})
Authoritative Nameservers:
${nameservers.map((ns) => `  - ${ns.toUpperCase()}`).join('\n')}
Web Server IP (A Records):
${aRecords.map((ip) => `  - ${ip}`).join('\n')}
Mail Exchangers (MX Records):
${mxRecords.map((m) => `  - ${m.exchange} (Priority ${m.priority})`).join('\n')}
${rdapCheck.data ? `\n--- RDAP DATA ---\n${JSON.stringify(rdapCheck.data, null, 2)}` : ''}
========================================================================`;

    return {
      domainName: domain.toUpperCase(),
      status: 'REGISTERED (Active Registry Record)',
      detailedStatus: 'external_registered',
      statusMessage: 'Registered externally with an accredited registrar.',
      isAvailable: false,
      isBrandRegistered: false,
      registrar: rdapCheck.data?.entities?.[0]?.handle || 'Accredited Registrar',
      creationDate: 'Active Record',
      updatedDate: new Date().toISOString().split('T')[0],
      expirationDate: 'Active Registration',
      registrantOrganization: 'Protected by Privacy Guard',
      registrantCountry: 'Global',
      nameServers: nameservers.length > 0 ? nameservers : ['ns1.external-dns.com', 'ns2.external-dns.com'],
      dnssec: 'unsigned',
      rawWhoisText: rawWhois,
      dnsRecords: dnsRecordsList,
      httpStatus: { isOnline: aRecords.length > 0, ipAddress: aRecords[0] },
      authoritativeSource: rdapCheck.status === 'found' ? 'LIVE_RDAP_DNS' : 'AUTHORITATIVE_DNS',
    };
  }

  if (rdapCheck.status === 'not_found') {
    return {
      domainName: domain.toUpperCase(),
      status: 'AVAILABLE FOR REGISTRATION',
      detailedStatus: 'available',
      statusMessage: 'Confirmed available for immediate registration.',
      isAvailable: true,
      isBrandRegistered: false,
      registrar: 'ApexDomain Enterprise (Ready to Register)',
      creationDate: 'N/A (Unregistered)',
      updatedDate: 'N/A',
      expirationDate: 'N/A',
      registrantOrganization: 'N/A (Available)',
      registrantCountry: 'N/A',
      nameServers: ['ns1.apexdomain.com', 'ns2.apexdomain.com', 'ns3.apexdomain.com'],
      dnssec: 'Supported',
      rawWhoisText: `Domain Name: ${domain.toUpperCase()}\nStatus: AVAILABLE FOR IMMEDIATE REGISTRATION\nVerified unregistered via Global RDAP Registry.`,
      dnsRecords: [],
      httpStatus: { isOnline: false },
      authoritativeSource: 'LIVE_RDAP_DNS',
    };
  }

  return {
    domainName: domain.toUpperCase(),
    status: 'UNABLE TO VERIFY',
    detailedStatus: 'unable_to_verify',
    statusMessage: 'Unable to confirm live WHOIS/RDAP status right now.',
    isAvailable: false,
    isBrandRegistered: false,
    registrar: 'Registry Lookup Timed Out',
    creationDate: 'Unknown',
    updatedDate: 'Unknown',
    expirationDate: 'Unknown',
    registrantOrganization: 'Unknown',
    registrantCountry: 'Unknown',
    nameServers: [],
    dnssec: 'Unknown',
    rawWhoisText: `Unable to retrieve authoritative WHOIS/RDAP record for ${domain.toUpperCase()}. Please retry.`,
    dnsRecords: [],
    httpStatus: { isOnline: false },
    authoritativeSource: 'LIVE_RDAP_DNS',
  };
}
