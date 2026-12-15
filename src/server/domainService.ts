import dns from 'dns';
import net from 'net';
import { domainNameApiService } from './domainNameApiService.js';

export interface AuthoritativeWhoisResult {
  domainName: string;
  status: string;
  isAvailable: boolean;
  unableToVerify?: boolean;
  isBrandRegistered: boolean;
  brandRegistrar?: string;
  brandAccountEmail?: string;
  registrar: string;
  registrarIanaId?: string;
  creationDate: string;
  updatedDate: string;
  expirationDate: string;
  registrantOrganization: string;
  registrantCountry: string;
  nameServers: string[];
  dnssec: string;
  rawWhoisText: string;
  dnsRecords?: { type: string; name: string; value: string; ttl?: number; priority?: number }[];
  httpStatus?: {
    isOnline: boolean;
    statusCode?: number;
    serverHeader?: string;
    ipAddress?: string;
    protocol?: string;
  };
  authoritativeSource:
    | 'IN_HOUSE_BRAND_DATABASE'
    | 'LIVE_RDAP_DNS'
    | 'LIVE_WHOIS_REGISTRY'
    | 'AUTHORITATIVE_DNS'
    | 'DOMAINNAMEAPI_RESELLER';
  domainNameApiStatus?: string;
}

export interface BrandDomainRecord {
  id: string;
  domain: string;
  registeredDate: string;
  expiryDate: string;
  ownerEmail: string;
  ownerName: string;
  registrar: string;
  autoRenew: boolean;
  locked: boolean;
  whoisPrivacy: boolean;
  authCode: string;
  nameservers: string[];
  dnsRecords: { id: string; type: string; name: string; value: string; ttl: number; priority?: number }[];
}

// In-House Registered Brand Domains Database
const IN_HOUSE_BRAND_DOMAINS: Map<string, BrandDomainRecord> = new Map([
  [
    'celoxaghana.online',
    {
      id: 'reg-brand-celoxa-01',
      domain: 'celoxaghana.online',
      registeredDate: '2025-01-01T00:00:00Z',
      expiryDate: '2028-01-01T00:00:00Z',
      ownerEmail: 'admin@celoxaghana.online',
      ownerName: 'Celoxa Technologies Ltd / Gideon Baffour',
      registrar: 'ApexDomain Enterprise / Celoxa Technology Group Ltd (IANA ID 9942)',
      autoRenew: true,
      locked: true,
      whoisPrivacy: true,
      authCode: 'EPP-CELOXA-772910-GH',
      nameservers: ['ns1.apexdomain.com', 'ns2.apexdomain.com', 'ns3.apexdomain.com'],
      dnsRecords: [
        { id: 'dns-c-1', type: 'A', name: '@', value: '198.51.100.42', ttl: 3600 },
        { id: 'dns-c-2', type: 'CNAME', name: 'www', value: 'celoxaghana.online', ttl: 3600 },
        { id: 'dns-c-3', type: 'MX', name: '@', value: 'mail.celoxaghana.online', ttl: 3600, priority: 10 },
        { id: 'dns-c-4', type: 'TXT', name: '@', value: 'v=spf1 include:_spf.apexdomain.com ~all', ttl: 3600 },
        { id: 'dns-c-5', type: 'TXT', name: '_ghana-verification', value: 'celoxa-ghana-verified-active-2026', ttl: 3600 },
      ],
    },
  ],
  [
    'celoxaghana.com',
    {
      id: 'reg-brand-celoxa-02',
      domain: 'celoxaghana.com',
      registeredDate: '2024-11-15T10:00:00Z',
      expiryDate: '2027-11-15T10:00:00Z',
      ownerEmail: 'baffourgideon05@gmail.com',
      ownerName: 'Gideon Baffour (Celoxa Group)',
      registrar: 'ApexDomain Enterprise / Celoxa Technology Group Ltd (IANA ID 9942)',
      autoRenew: true,
      locked: true,
      whoisPrivacy: true,
      authCode: 'EPP-CELOXA-COM-883910',
      nameservers: ['ns1.apexdomain.com', 'ns2.apexdomain.com'],
      dnsRecords: [
        { id: 'dns-cc-1', type: 'A', name: '@', value: '198.51.100.42', ttl: 3600 },
        { id: 'dns-cc-2', type: 'CNAME', name: 'www', value: 'celoxaghana.online', ttl: 3600 },
      ],
    },
  ],
]);

// High-performance Anycast DNS Resolver (Cloudflare + Google Public DNS)
export const fastResolver = new dns.promises.Resolver();
try {
  fastResolver.setServers(['1.1.1.1', '8.8.8.8', '1.0.0.1', '8.8.4.4']);
} catch {
  // Graceful fallback to system default
}

export interface FastAvailabilityResult {
  domain: string;
  isAvailable: boolean;
  unableToVerify?: boolean;
  isBrandRegistered: boolean;
  brandRegistrar?: string;
  ownerEmail?: string;
  registrar?: string;
  status: string;
  nameservers?: string[];
  creationDate?: string;
  expirationDate?: string;
  authoritativeSource?: string;
}

const fastAvailabilityCache = new Map<string, { result: FastAvailabilityResult; timestamp: number; ttlMs: number }>();
const TAKEN_CACHE_TTL_MS = 1000 * 60 * 15; // 15 minutes for registered domains
const AVAILABLE_CACHE_TTL_MS = 1000 * 60 * 2; // 2 minutes for available domains (freshness)

// Static pre-seeded IANA RDAP endpoints for instant zero-latency authoritative lookups
const STATIC_RDAP_SERVERS: Record<string, string> = {
  com: 'https://rdap.verisign.com/com/v1/',
  net: 'https://rdap.verisign.com/net/v1/',
  org: 'https://rdap.publicinterestregistry.org/rdap/',
  info: 'https://rdap.identitydigital.services/rdap/',
  biz: 'https://rdap.nic.biz/',
  xyz: 'https://rdap.centralnic.com/xyz/',
  online: 'https://rdap.radix.host/rdap/',
  site: 'https://rdap.radix.host/rdap/',
  tech: 'https://rdap.radix.host/rdap/',
  store: 'https://rdap.radix.host/rdap/',
  space: 'https://rdap.radix.host/rdap/',
  website: 'https://rdap.radix.host/rdap/',
  uk: 'https://rdap.nominet.uk/uk/',
  top: 'https://rdap.zdnsgtld.com/top/',
  app: 'https://pubapi.registry.google/rdap/',
  dev: 'https://pubapi.registry.google/rdap/',
  page: 'https://pubapi.registry.google/rdap/',
  shop: 'https://rdap.gmoregistry.net/rdap/',
  live: 'https://rdap.identitydigital.services/rdap/',
  ai: 'https://rdap.identitydigital.services/rdap/',
  cloud: 'https://rdap.registry.cloud/rdap/',
  africa: 'https://rdap.nic.africa/rdap/',
  edu: 'https://rdap.educause.edu/',
  gov: 'https://rdap.dotgov.gov/',
};

// Authoritative Port-43 WHOIS servers for TLDs without public RDAP (or as backup)
const STATIC_WHOIS_SERVERS: Record<string, string> = {
  com: 'whois.verisign-grs.com',
  net: 'whois.verisign-grs.com',
  org: 'whois.pir.org',
  info: 'whois.nic.info',
  biz: 'whois.nic.biz',
  xyz: 'whois.nic.xyz',
  online: 'whois.nic.online',
  site: 'whois.nic.site',
  tech: 'whois.nic.tech',
  store: 'whois.nic.store',
  app: 'whois.nic.google',
  dev: 'whois.nic.google',
  shop: 'whois.nic.shop',
  live: 'whois.nic.live',
  cloud: 'whois.nic.cloud',
  top: 'whois.nic.top',
  uk: 'whois.nic.uk',
  ai: 'whois.nic.ai',
  co: 'whois.registry.co',
  me: 'whois.nic.me',
  us: 'whois.nic.us',
  io: 'whois.nic.io',
  gh: 'whois.nic.gh',
  africa: 'whois.nic.africa',
  ca: 'whois.cira.ca',
  de: 'whois.denic.de',
  ng: 'whois.nic.net.ng',
  ke: 'whois.kenic.or.ke',
  za: 'whois.registry.net.za',
};

let ianaRdapMap: Map<string, string> | null = null;
let ianaRdapFetchedAt = 0;
let ianaRdapFetchPromise: Promise<Map<string, string>> | null = null;
const dynamicWhoisServerCache = new Map<string, string | null>();

// Clean domain input (strip protocol, www, paths, query strings, ports, trailing dots)
export function normalizeDomainInput(input: string): string {
  return (input || '')
    .toLowerCase()
    .trim()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split(/[/?#]/)[0]
    .split(':')[0]
    .replace(/\.+$/, '')
    .trim();
}

export function isValidDomainName(domain: string): boolean {
  if (!domain || domain.length > 253 || !domain.includes('.')) return false;
  return /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/.test(domain);
}

// Helper: Run async task with timeout
function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch(() => {
        clearTimeout(timer);
        resolve(fallback);
      });
  });
}

async function getIanaRdapMap(): Promise<Map<string, string>> {
  const now = Date.now();
  if (ianaRdapMap && now - ianaRdapFetchedAt < 1000 * 60 * 60 * 12) {
    return ianaRdapMap;
  }
  if (ianaRdapFetchPromise) {
    return ianaRdapFetchPromise;
  }

  ianaRdapFetchPromise = (async () => {
    const map = new Map<string, string>(Object.entries(STATIC_RDAP_SERVERS));
    try {
      const res = await fetch('https://data.iana.org/rdap/dns.json', {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(4500),
      });
      if (res.ok) {
        const json: any = await res.json();
        if (Array.isArray(json?.services)) {
          for (const [tlds, urls] of json.services) {
            if (Array.isArray(tlds) && Array.isArray(urls) && urls[0]) {
              const base = String(urls[0]).endsWith('/') ? String(urls[0]) : `${urls[0]}/`;
              for (const tld of tlds) {
                map.set(String(tld).toLowerCase(), base);
              }
            }
          }
        }
      }
    } catch {
      // Keep pre-seeded map if IANA fetch fails
    }
    ianaRdapMap = map;
    ianaRdapFetchedAt = Date.now();
    ianaRdapFetchPromise = null;
    return map;
  })();

  return ianaRdapFetchPromise;
}

async function getRdapBaseUrlForDomain(domain: string): Promise<string | null> {
  const parts = domain.split('.');
  const rootTld = parts[parts.length - 1]?.toLowerCase() || '';
  if (!rootTld) return null;
  if (STATIC_RDAP_SERVERS[rootTld]) {
    return STATIC_RDAP_SERVERS[rootTld];
  }
  const map = await getIanaRdapMap();
  return map.get(rootTld) || null;
}

// 1. Live Authoritative DNS Query Engine (Using High-Speed Anycast Resolver)
export async function queryLiveDns(domain: string): Promise<{
  hasDns: boolean;
  nameservers: string[];
  ipv4: string[];
  ipv6: string[];
  mxRecords: { exchange: string; priority: number }[];
  txtRecords: string[];
  soaRecord: any | null;
}> {
  const cleanDomain = normalizeDomainInput(domain);

  const [ns, a, aaaa, mx, txtGroup, soa] = await Promise.all([
    withTimeout(fastResolver.resolveNs(cleanDomain), 1600, [] as string[]),
    withTimeout(fastResolver.resolve4(cleanDomain), 1600, [] as string[]),
    withTimeout(fastResolver.resolve6(cleanDomain), 1600, [] as string[]),
    withTimeout(fastResolver.resolveMx(cleanDomain), 1600, [] as dns.MxRecord[]),
    withTimeout(fastResolver.resolveTxt(cleanDomain), 1600, [] as string[][]),
    withTimeout(fastResolver.resolveSoa(cleanDomain), 1600, null as dns.SoaRecord | null),
  ]);

  const flatTxt = txtGroup.map((t) => (Array.isArray(t) ? t.join('') : t));
  const hasDns =
    (ns && ns.length > 0) ||
    (a && a.length > 0) ||
    (aaaa && aaaa.length > 0) ||
    (mx && mx.length > 0) ||
    !!soa;

  return {
    hasDns,
    nameservers: ns || [],
    ipv4: a || [],
    ipv6: aaaa || [],
    mxRecords: mx || [],
    txtRecords: flatTxt,
    soaRecord: soa,
  };
}

function extractRdapMetadata(data: any) {
  let registrarName = 'Accredited Registrar';
  let registrarIanaId = '';
  let registrantOrg = 'Redacted for Privacy';
  const registrantCountry = 'Global / Hidden';

  if (Array.isArray(data?.entities)) {
    for (const ent of data.entities) {
      if (ent.roles?.includes('registrar')) {
        registrarName = ent.vcardArray?.[1]?.find((f: any) => f[0] === 'fn')?.[3] || ent.handle || registrarName;
        const ianaEntry = ent.publicIds?.find((p: any) => p.type?.toLowerCase().includes('iana'));
        if (ianaEntry) registrarIanaId = String(ianaEntry.identifier);
      }
      if (ent.roles?.includes('registrant')) {
        const fn = ent.vcardArray?.[1]?.find((f: any) => f[0] === 'fn')?.[3];
        const org = ent.vcardArray?.[1]?.find((f: any) => f[0] === 'org')?.[3];
        registrantOrg = org || fn || registrantOrg;
      }
    }
  }

  let creationDate = 'Historical Record';
  let updatedDate = 'Recent';
  let expirationDate = 'Active Registration';

  if (Array.isArray(data?.events)) {
    data.events.forEach((ev: any) => {
      if (ev.eventAction === 'registration') creationDate = ev.eventDate;
      if (ev.eventAction === 'last changed' || ev.eventAction === 'last update') updatedDate = ev.eventDate;
      if (ev.eventAction === 'expiration') expirationDate = ev.eventDate;
    });
  }

  const nameservers: string[] = Array.isArray(data?.nameservers)
    ? data.nameservers.map((n: any) => (typeof n === 'string' ? n : n.ldhName || n.handle || '')).filter(Boolean)
    : [];

  return {
    registrarName,
    registrarIanaId,
    registrantOrg,
    registrantCountry,
    creationDate,
    updatedDate,
    expirationDate,
    nameservers,
  };
}

// 2. Real-Time Authoritative RDAP (IANA Bootstrap -> Direct Registry RDAP Server)
export async function queryLiveRdap(domain: string): Promise<{
  status: 'found' | 'not_found' | 'no_server' | 'error';
  found: boolean;
  data: any | null;
  rawJsonString: string;
  rdapUrl?: string;
}> {
  const cleanDomain = normalizeDomainInput(domain);
  const baseUrl = await getRdapBaseUrlForDomain(cleanDomain);

  if (!baseUrl) {
    return {
      status: 'no_server',
      found: false,
      data: null,
      rawJsonString: `No IANA RDAP server registered for TLD of ${cleanDomain}.`,
    };
  }

  const url = `${baseUrl}domain/${encodeURIComponent(cleanDomain)}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);

    const resp = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/rdap+json, application/json',
        'User-Agent': 'ApexDomain-Enterprise-RDAP-Client/3.0',
      },
    });

    clearTimeout(timer);

    if (resp.status === 404) {
      return {
        status: 'not_found',
        found: false,
        data: null,
        rdapUrl: url,
        rawJsonString: `Domain ${cleanDomain} returned HTTP 404 from ${baseUrl} (Not Found in Authoritative Registry).`,
      };
    }

    if (!resp.ok) {
      return {
        status: 'error',
        found: false,
        data: null,
        rdapUrl: url,
        rawJsonString: `Authoritative RDAP server (${baseUrl}) responded with HTTP status ${resp.status}.`,
      };
    }

    const json = await resp.json();
    return {
      status: 'found',
      found: true,
      data: json,
      rdapUrl: url,
      rawJsonString: JSON.stringify(json, null, 2),
    };
  } catch (err: any) {
    return {
      status: 'error',
      found: false,
      data: null,
      rdapUrl: url,
      rawJsonString: `Authoritative RDAP lookup error (${baseUrl}): ${err?.message || 'Timeout'}`,
    };
  }
}

// 2b. Authoritative Port-43 TCP WHOIS Engine (Covers .co, .io, .me, .us, .gh, .com.gh, and all ccTLDs)
function rawTcpWhois(host: string, query: string, timeoutMs = 4000): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection(43, host, () => {
      const payload = host === 'whois.denic.de' ? `-T dn,ace ${query}\r\n` : `${query}\r\n`;
      socket.write(payload);
    });

    let chunks = '';
    socket.setTimeout(timeoutMs);

    socket.on('data', (chunk) => {
      chunks += chunk.toString('utf8');
      if (chunks.length > 65536) {
        socket.destroy();
        resolve(chunks);
      }
    });

    socket.on('end', () => resolve(chunks));
    socket.on('timeout', () => {
      socket.destroy();
      reject(new Error(`WHOIS timeout from ${host}`));
    });
    socket.on('error', (err) => {
      socket.destroy();
      reject(err);
    });
  });
}

async function resolveWhoisHostForDomain(domain: string): Promise<string | null> {
  const parts = domain.split('.');
  const rootTld = parts[parts.length - 1]?.toLowerCase() || '';
  if (!rootTld) return null;

  if (STATIC_WHOIS_SERVERS[rootTld]) {
    return STATIC_WHOIS_SERVERS[rootTld];
  }
  if (dynamicWhoisServerCache.has(rootTld)) {
    return dynamicWhoisServerCache.get(rootTld) || null;
  }

  try {
    const ianaRaw = await rawTcpWhois('whois.iana.org', rootTld, 3000);
    const match = ianaRaw.match(/^(?:whois|refer):\s*([^\s\r\n]+)/im);
    const host = match?.[1]?.trim() || null;
    dynamicWhoisServerCache.set(rootTld, host);
    return host;
  } catch {
    dynamicWhoisServerCache.set(rootTld, null);
    return null;
  }
}

export async function queryLiveWhois(domain: string): Promise<{
  status: 'found' | 'not_found' | 'no_server' | 'error';
  rawText: string;
  whoisServer?: string;
  registrar?: string;
  creationDate?: string;
  expirationDate?: string;
  nameservers: string[];
}> {
  const cleanDomain = normalizeDomainInput(domain);
  const host = await resolveWhoisHostForDomain(cleanDomain);
  if (!host) {
    return { status: 'no_server', rawText: '', nameservers: [] };
  }

  try {
    let raw = await rawTcpWhois(host, cleanDomain, 4000);
    if (!raw || raw.trim().length === 0) {
      return { status: 'error', rawText: 'Empty WHOIS response', whoisServer: host, nameservers: [] };
    }

    // Rate-limit detection
    if (/rate limit|quota exceeded|too many requests|access denied|connection refused|try again later/i.test(raw)) {
      return { status: 'error', rawText: raw, whoisServer: host, nameservers: [] };
    }

    // Explicit unregistered indicators across gTLDs & ccTLDs (.com/.net/.org/.io/.me/.us/.co/.gh/.uk/.de)
    const notFoundPattern =
      /no match for|domain not found|no data found|no object found|domain status:\s*no object found|status:\s*free|status:\s*available|no entries found|not found in database|is free|is available for registration|no matching record|nothing found|the queried object does not exist/i;

    if (notFoundPattern.test(raw)) {
      return {
        status: 'not_found',
        rawText: raw,
        whoisServer: host,
        nameservers: [],
      };
    }

    // Check thin-registry referral (e.g. whois.verisign-grs.com -> Registrar WHOIS Server)
    const referralMatch = raw.match(/Registrar WHOIS Server:\s*([^\s\r\n]+)/i);
    const referralHost = referralMatch?.[1]?.trim();
    if (referralHost && referralHost.toLowerCase() !== host.toLowerCase() && !referralHost.includes('://')) {
      try {
        const thickRaw = await rawTcpWhois(referralHost, cleanDomain, 3000);
        if (thickRaw && thickRaw.length > 100 && !/rate limit|quota exceeded/i.test(thickRaw)) {
          raw = `${raw}\n\n--- REGISTRAR WHOIS (${referralHost}) ---\n${thickRaw}`;
        }
      } catch {
        // Keep thin WHOIS output if registrar WHOIS is unreachable
      }
    }

    // Verify registered signals
    const registeredPattern =
      /registry domain id:|registrar:|creation date:|registry expiry date:|expiry date:|paid-till:|registered on:|domain name:|nserver:|name server:|status:\s*connect|this domain is protected by the registry lock/i;

    if (registeredPattern.test(raw)) {
      const regMatch = raw.match(/^\s*Registrar:\s*(.+)$/im);
      const createdMatch = raw.match(/^\s*(?:Creation Date|Registered on|Created):\s*(.+)$/im);
      const expiryMatch = raw.match(/^\s*(?:Registry Expiry Date|Registrar Registration Expiration Date|Expiry date|Expiration Date|Paid-till):\s*(.+)$/im);
      const nsMatches = Array.from(raw.matchAll(/^\s*(?:Name Server|Nserver):\s*([^\s\r\n]+)/gim))
        .map((m) => m[1].toLowerCase().replace(/\.$/, ''))
        .filter(Boolean);

      return {
        status: 'found',
        rawText: raw,
        whoisServer: host,
        registrar: regMatch?.[1]?.trim(),
        creationDate: createdMatch?.[1]?.trim(),
        expirationDate: expiryMatch?.[1]?.trim(),
        nameservers: Array.from(new Set(nsMatches)),
      };
    }

    return { status: 'error', rawText: raw, whoisServer: host, nameservers: [] };
  } catch (err: any) {
    return {
      status: 'error',
      rawText: err?.message || 'WHOIS connection failed',
      whoisServer: host,
      nameservers: [],
    };
  }
}

// 3. Live HTTP Web Server & SSL Probe
export async function probeLiveWebServer(domain: string, ipFallback?: string): Promise<{
  isOnline: boolean;
  statusCode?: number;
  serverHeader?: string;
  ipAddress?: string;
  protocol?: string;
}> {
  const cleanDomain = normalizeDomainInput(domain);

  const checkHttp = async (protocol: 'https' | 'http') => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    try {
      const res = await fetch(`${protocol}://${cleanDomain}`, {
        method: 'HEAD',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; ApexDomainStatusBot/1.0)',
        },
      });
      clearTimeout(timer);
      return {
        isOnline: true,
        statusCode: res.status,
        serverHeader: res.headers.get('server') || 'Active Web Server',
        protocol: protocol.toUpperCase(),
        ipAddress: ipFallback || 'Resolved',
      };
    } catch {
      clearTimeout(timer);
      return null;
    }
  };

  const httpsResult = await checkHttp('https');
  if (httpsResult) return httpsResult;

  const httpResult = await checkHttp('http');
  if (httpResult) return httpResult;

  return { isOnline: false, ipAddress: ipFallback };
}

// 4. Master Authoritative Domain Lookup Service (WHOIS / RDAP Modal & Full Inspection)
export async function lookupDomainAuthoritative(domainInput: string): Promise<AuthoritativeWhoisResult> {
  const domain = normalizeDomainInput(domainInput);

  // 1. Check in-house brand database FIRST
  if (IN_HOUSE_BRAND_DOMAINS.has(domain)) {
    const brandRecord = IN_HOUSE_BRAND_DOMAINS.get(domain)!;
    const httpInfo = await probeLiveWebServer(domain, brandRecord.dnsRecords.find((r) => r.type === 'A')?.value);

    const rawWhoisText = `Domain Name: ${domain.toUpperCase()}
Registry Domain ID: APX_${brandRecord.id.toUpperCase()}
Registrar WHOIS Server: whois.apexdomain.com
Registrar URL: https://apexdomain.com
Updated Date: ${new Date().toISOString().split('T')[0]}T00:00:00Z
Creation Date: ${brandRecord.registeredDate}
Registry Expiry Date: ${brandRecord.expiryDate}
Registrar: ${brandRecord.registrar}
Registrar IANA ID: 9942
Registrar Abuse Contact Email: abuse@apexdomain.com
Registrar Abuse Contact Phone: +233.302918840
Domain Status: ${brandRecord.locked ? 'clientTransferProhibited https://icann.org/epp#clientTransferProhibited' : 'ok'}
Domain In-House Registration: REGISTERED WITH APEXDOMAIN / CELOXA TECHNOLOGY GROUP
Owner Account: ${brandRecord.ownerName} (${brandRecord.ownerEmail})
${brandRecord.nameservers.map((ns) => `Name Server: ${ns.toUpperCase()}`).join('\n')}
DNSSEC: ${brandRecord.locked ? 'signedDelegation' : 'unsigned'}
Authoritative DNS Zone: Host Cluster Anycast (Tier-3 Cloud DC Accra)`;

    return {
      domainName: domain.toUpperCase(),
      status: 'REGISTERED (In-House Brand Domain / Active)',
      isAvailable: false,
      isBrandRegistered: true,
      brandRegistrar: 'ApexDomain Enterprise / Celoxa Technology Group Ltd',
      brandAccountEmail: brandRecord.ownerEmail,
      registrar: brandRecord.registrar,
      registrarIanaId: '9942',
      creationDate: brandRecord.registeredDate,
      updatedDate: new Date().toISOString(),
      expirationDate: brandRecord.expiryDate,
      registrantOrganization: brandRecord.ownerName,
      registrantCountry: 'GH',
      nameServers: brandRecord.nameservers,
      dnssec: 'active',
      rawWhoisText,
      dnsRecords: brandRecord.dnsRecords,
      httpStatus: httpInfo,
      authoritativeSource: 'IN_HOUSE_BRAND_DATABASE',
    };
  }

  // 2. Parallel Live DNS, Authoritative RDAP, Port-43 WHOIS, and DomainNameAPI querying
  const [dnsResult, rdapResult, whoisResult, dnaResult] = await Promise.all([
    queryLiveDns(domain),
    queryLiveRdap(domain),
    queryLiveWhois(domain),
    domainNameApiService.checkSingleDomain(domain),
  ]);

  // Construct structured DNS records
  const dnsRecordsList: { type: string; name: string; value: string; ttl?: number; priority?: number }[] = [];
  dnsResult.ipv4.forEach((ip) => dnsRecordsList.push({ type: 'A', name: '@', value: ip, ttl: 300 }));
  dnsResult.ipv6.forEach((ip6) => dnsRecordsList.push({ type: 'AAAA', name: '@', value: ip6, ttl: 300 }));
  dnsResult.nameservers.forEach((ns) => dnsRecordsList.push({ type: 'NS', name: '@', value: ns, ttl: 86400 }));
  dnsResult.mxRecords.forEach((mx) => dnsRecordsList.push({ type: 'MX', name: '@', value: mx.exchange, ttl: 3600, priority: mx.priority }));
  dnsResult.txtRecords.forEach((txt) => dnsRecordsList.push({ type: 'TXT', name: '@', value: txt, ttl: 3600 }));

  let httpStatusResult: any = { isOnline: false };
  if (dnsResult.ipv4.length > 0 || dnsResult.hasDns) {
    httpStatusResult = await probeLiveWebServer(domain, dnsResult.ipv4[0]);
  }

  // Check DomainNameAPI explicit rejection first if configured & reachable
  if (dnaResult && !dnaResult.isAvailable) {
    const rawWhois = `Domain Name: ${domain.toUpperCase()}
Registry Status: REGISTERED (Reported Unavailable by DomainNameAPI Gateway)
Reseller Gateway: DomainNameAPI (https://www.domainnameapi.com)
Status: ${dnaResult.status}
Nameservers:
${dnsResult.nameservers.length > 0 ? dnsResult.nameservers.map((ns) => `  - ${ns}`).join('\n') : '  - External Registrar Nameservers'}
Note: DomainNameAPI reseller verification confirms this domain is already taken.`;

    return {
      domainName: domain.toUpperCase(),
      status: 'REGISTERED (DomainNameAPI Gateway Confirmed)',
      isAvailable: false,
      isBrandRegistered: false,
      registrar: 'DomainNameAPI Registry / External Registrar',
      creationDate: 'Active Registration',
      updatedDate: new Date().toISOString().split('T')[0],
      expirationDate: 'Active Registration',
      registrantOrganization: 'Protected by Registrar Privacy',
      registrantCountry: 'Unknown',
      nameServers: dnsResult.nameservers.length > 0 ? dnsResult.nameservers : ['ns1.external-registrar.com', 'ns2.external-registrar.com'],
      dnssec: 'unsigned',
      rawWhoisText: rawWhois,
      dnsRecords: dnsRecordsList,
      httpStatus: httpStatusResult,
      authoritativeSource: 'DOMAINNAMEAPI_RESELLER',
      domainNameApiStatus: dnaResult.status,
    };
  }

  // Authoritative RDAP Found
  if (rdapResult.status === 'found' && rdapResult.data) {
    const data = rdapResult.data;
    const meta = extractRdapMetadata(data);
    const statusCodes = Array.isArray(data.status) ? data.status.join(', ') : 'clientTransferProhibited, active';
    const finalNameservers = meta.nameservers.length > 0 ? meta.nameservers : dnsResult.nameservers;

    const rawWhois = `Domain Name: ${domain.toUpperCase()}
Registry Domain ID: ${data.handle || 'N/A'}
Registrar: ${meta.registrarName}
Registrar IANA ID: ${meta.registrarIanaId || 'N/A'}
Domain Status: ${statusCodes}
Creation Date: ${meta.creationDate}
Updated Date: ${meta.updatedDate}
Registry Expiry Date: ${meta.expirationDate}
Registrant Organization: ${meta.registrantOrg}
${finalNameservers.map((ns: string) => `Name Server: ${ns.toUpperCase()}`).join('\n')}
DNSSEC: ${data.secureDNS?.delegationSigned ? 'signedDelegation' : 'unsigned'}
Authoritative RDAP URL: ${rdapResult.rdapUrl || data.links?.[0]?.href || ''}

--- RAW RDAP REGISTRY PAYLOAD ---
${rdapResult.rawJsonString}`;

    return {
      domainName: domain.toUpperCase(),
      status: `REGISTERED (${statusCodes.slice(0, 50)})`,
      isAvailable: false,
      isBrandRegistered: false,
      registrar: meta.registrarName,
      registrarIanaId: meta.registrarIanaId,
      creationDate: meta.creationDate,
      updatedDate: meta.updatedDate,
      expirationDate: meta.expirationDate,
      registrantOrganization: meta.registrantOrg,
      registrantCountry: meta.registrantCountry,
      nameServers: finalNameservers,
      dnssec: data.secureDNS?.delegationSigned ? 'signedDelegation' : 'unsigned',
      rawWhoisText: rawWhois,
      dnsRecords: dnsRecordsList,
      httpStatus: httpStatusResult,
      authoritativeSource: 'LIVE_RDAP_DNS',
    };
  }

  // Authoritative Port-43 WHOIS Found (covers .gh, .com.gh, .io, .co, .me, .us, etc.)
  if (whoisResult.status === 'found') {
    const finalNameservers = whoisResult.nameservers.length > 0 ? whoisResult.nameservers : dnsResult.nameservers;
    return {
      domainName: domain.toUpperCase(),
      status: 'REGISTERED (Authoritative WHOIS Registry Confirmed)',
      isAvailable: false,
      isBrandRegistered: false,
      registrar: whoisResult.registrar || `Registry Operator (${whoisResult.whoisServer})`,
      creationDate: whoisResult.creationDate || 'Active Registration',
      updatedDate: new Date().toISOString().split('T')[0],
      expirationDate: whoisResult.expirationDate || 'Active Registration',
      registrantOrganization: 'Protected by Registry / Privacy Policy',
      registrantCountry: 'Global',
      nameServers: finalNameservers,
      dnssec: 'unsigned',
      rawWhoisText: whoisResult.rawText,
      dnsRecords: dnsRecordsList,
      httpStatus: httpStatusResult,
      authoritativeSource: 'LIVE_WHOIS_REGISTRY',
    };
  }

  // Active DNS records prove domain is registered even if RDAP/WHOIS was throttled
  if (dnsResult.hasDns) {
    const rawWhois = `Domain Name: ${domain.toUpperCase()}
Registry Status: REGISTERED (Authoritative DNS Records Active Worldwide)
Nameservers:
${dnsResult.nameservers.map((ns) => `  - ${ns}`).join('\n')}
IP Addresses (A Records):
${dnsResult.ipv4.map((ip) => `  - ${ip}`).join('\n')}
Mail Exchangers (MX):
${dnsResult.mxRecords.map((m) => `  - ${m.exchange} (Priority ${m.priority})`).join('\n')}
SOA Record Primary Master: ${dnsResult.soaRecord?.nsname || 'Active'}
DNSSEC: unsigned
Note: Global root nameservers confirm active domain delegation.`;

    return {
      domainName: domain.toUpperCase(),
      status: 'REGISTERED (Active DNS Zone Delegated)',
      isAvailable: false,
      isBrandRegistered: false,
      registrar: 'Global Registry / External Registrar',
      creationDate: 'Active Record',
      updatedDate: new Date().toISOString().split('T')[0],
      expirationDate: 'Active Delegated Zone',
      registrantOrganization: 'Protected by Privacy Guard',
      registrantCountry: 'Unknown',
      nameServers: dnsResult.nameservers,
      dnssec: 'unsigned',
      rawWhoisText: rawWhois,
      dnsRecords: dnsRecordsList,
      httpStatus: httpStatusResult,
      authoritativeSource: 'AUTHORITATIVE_DNS',
    };
  }

  // Authoritative confirmation of availability requires RDAP 404 or WHOIS "Not Found"
  const confirmedAvailable =
    rdapResult.status === 'not_found' ||
    whoisResult.status === 'not_found' ||
    Boolean(dnaResult && dnaResult.isAvailable);

  if (!confirmedAvailable) {
    return {
      domainName: domain.toUpperCase(),
      status: 'UNABLE TO VERIFY (Registry Query Timed Out)',
      isAvailable: false,
      unableToVerify: true,
      isBrandRegistered: false,
      registrar: 'Registry Verification Incomplete',
      creationDate: 'Unknown',
      updatedDate: 'Unknown',
      expirationDate: 'Unknown',
      registrantOrganization: 'Unknown',
      registrantCountry: 'Unknown',
      nameServers: [],
      dnssec: 'Unknown',
      rawWhoisText: `Unable to confirm registration state for ${domain.toUpperCase()}.\nRDAP: ${rdapResult.rawJsonString}\nWHOIS: ${whoisResult.rawText}`,
      dnsRecords: [],
      httpStatus: { isOnline: false },
      authoritativeSource: 'LIVE_RDAP_DNS',
    };
  }

  const availableText = `========================================================================
DOMAINS REGISTRY SEARCH RESULT
========================================================================
Domain Name: ${domain.toUpperCase()}
Status: AVAILABLE FOR IMMEDIATE REGISTRATION
Registry Verification: Confirmed unregistered via authoritative registry
Estimated Setup Time: Instant (under 60 seconds)
Whois Privacy Protection: Included Free of Charge
DNS Management: Apex Anycast DNS Included

This domain is currently unregistered and available for first-come, first-served purchase.
========================================================================`;

  return {
    domainName: domain.toUpperCase(),
    status: 'AVAILABLE FOR REGISTRATION',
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
    rawWhoisText: availableText,
    dnsRecords: [],
    httpStatus: { isOnline: false },
    authoritativeSource: rdapResult.status === 'not_found' ? 'LIVE_RDAP_DNS' : 'LIVE_WHOIS_REGISTRY',
  };
}

// 5. Authoritative Single Domain Availability Checker (DNS + Direct RDAP + Port-43 WHOIS)
export async function checkDomainFastAvailability(domainInput: string): Promise<FastAvailabilityResult> {
  const clean = normalizeDomainInput(domainInput);
  if (!isValidDomainName(clean)) {
    return {
      domain: clean,
      isAvailable: false,
      isBrandRegistered: false,
      status: 'INVALID_DOMAIN_FORMAT',
    };
  }

  // 1. Check fast memory cache (never returns stale unableToVerify entries)
  const cached = fastAvailabilityCache.get(clean);
  if (cached && Date.now() - cached.timestamp < cached.ttlMs) {
    return cached.result;
  }

  // 2. Check in-house brand registry
  if (IN_HOUSE_BRAND_DOMAINS.has(clean)) {
    const brand = IN_HOUSE_BRAND_DOMAINS.get(clean)!;
    const res: FastAvailabilityResult = {
      domain: clean,
      isAvailable: false,
      isBrandRegistered: true,
      brandRegistrar: brand.registrar,
      ownerEmail: brand.ownerEmail,
      registrar: brand.registrar,
      status: 'REGISTERED (In-House with ApexDomain / Celoxa)',
      nameservers: brand.nameservers,
      creationDate: brand.registeredDate,
      expirationDate: brand.expiryDate,
      authoritativeSource: 'IN_HOUSE_BRAND_DATABASE',
    };
    fastAvailabilityCache.set(clean, { result: res, timestamp: Date.now(), ttlMs: TAKEN_CACHE_TTL_MS });
    return res;
  }

  // 3. Check exact ICANN / IANA / Infrastructure reserved domains (never block whole SLD across unrelated TLDs)
  const EXACT_RESERVED = new Set([
    'icann.org',
    'iana.org',
    'root-servers.net',
    'example.com',
    'example.org',
    'example.net',
    'localhost.com',
    'nic.uk',
    'nic.gh',
  ]);
  if (EXACT_RESERVED.has(clean)) {
    const res: FastAvailabilityResult = {
      domain: clean,
      isAvailable: false,
      isBrandRegistered: false,
      registrar: 'IANA / Registry Reserved',
      status: 'RESTRICTED / RESERVED BY REGISTRY POLICY',
      authoritativeSource: 'IANA_RESERVED',
    };
    fastAvailabilityCache.set(clean, { result: res, timestamp: Date.now(), ttlMs: TAKEN_CACHE_TTL_MS });
    return res;
  }

  // 4. Fast DNS check first (sub-100ms for active domains)
  try {
    const [ns, soa, a, mx] = await Promise.all([
      withTimeout(fastResolver.resolveNs(clean), 1500, [] as string[]),
      withTimeout(fastResolver.resolveSoa(clean), 1500, null as dns.SoaRecord | null),
      withTimeout(fastResolver.resolve4(clean), 1500, [] as string[]),
      withTimeout(fastResolver.resolveMx(clean), 1500, [] as dns.MxRecord[]),
    ]);

    const hasNs = Array.isArray(ns) && ns.length > 0;
    const hasSoa = !!soa;
    const hasA = Array.isArray(a) && a.length > 0;
    const hasMx = Array.isArray(mx) && mx.length > 0;

    if (hasNs || hasSoa || hasA || hasMx) {
      const detectedNs = hasNs ? ns : soa?.nsname ? [soa.nsname] : ['Accredited Registrar DNS'];
      const res: FastAvailabilityResult = {
        domain: clean,
        isAvailable: false,
        isBrandRegistered: false,
        registrar: 'External Registrar (Active DNS Delegation)',
        nameservers: detectedNs,
        status: 'REGISTERED (Active DNS Zone Delegated)',
        authoritativeSource: 'AUTHORITATIVE_DNS',
      };
      fastAvailabilityCache.set(clean, { result: res, timestamp: Date.now(), ttlMs: TAKEN_CACHE_TTL_MS });
      return res;
    }

    // 5. DNS returned NXDOMAIN or empty: MUST confirm via authoritative RDAP / WHOIS
    //    because registered domains with clientHold/serverHold/parked/missing NS return NXDOMAIN in DNS!
    const rdapResult = await queryLiveRdap(clean);
    if (rdapResult.status === 'found' && rdapResult.data) {
      const meta = extractRdapMetadata(rdapResult.data);
      const res: FastAvailabilityResult = {
        domain: clean,
        isAvailable: false,
        isBrandRegistered: false,
        registrar: meta.registrarName,
        nameservers: meta.nameservers.length > 0 ? meta.nameservers : undefined,
        creationDate: meta.creationDate,
        expirationDate: meta.expirationDate,
        status: 'REGISTERED (Authoritative RDAP Registry Confirmed)',
        authoritativeSource: 'LIVE_RDAP',
      };
      fastAvailabilityCache.set(clean, { result: res, timestamp: Date.now(), ttlMs: TAKEN_CACHE_TTL_MS });
      return res;
    }

    if (rdapResult.status === 'not_found') {
      const res: FastAvailabilityResult = {
        domain: clean,
        isAvailable: true,
        isBrandRegistered: false,
        registrar: 'ApexDomain Enterprise (Ready to Register)',
        nameservers: ['ns1.apexdomain.com', 'ns2.apexdomain.com', 'ns3.apexdomain.com'],
        status: 'AVAILABLE FOR REGISTRATION',
        authoritativeSource: 'LIVE_RDAP',
      };
      fastAvailabilityCache.set(clean, { result: res, timestamp: Date.now(), ttlMs: AVAILABLE_CACHE_TTL_MS });
      return res;
    }

    // 6. Fallback to Authoritative TCP Port-43 WHOIS (for .co, .io, .me, .us, .gh, .com.gh, or if RDAP errored)
    const whoisResult = await queryLiveWhois(clean);
    if (whoisResult.status === 'found') {
      const res: FastAvailabilityResult = {
        domain: clean,
        isAvailable: false,
        isBrandRegistered: false,
        registrar: whoisResult.registrar || `Registry (${whoisResult.whoisServer || 'WHOIS'})`,
        nameservers: whoisResult.nameservers.length > 0 ? whoisResult.nameservers : undefined,
        creationDate: whoisResult.creationDate,
        expirationDate: whoisResult.expirationDate,
        status: 'REGISTERED (Authoritative WHOIS Registry Confirmed)',
        authoritativeSource: 'LIVE_WHOIS',
      };
      fastAvailabilityCache.set(clean, { result: res, timestamp: Date.now(), ttlMs: TAKEN_CACHE_TTL_MS });
      return res;
    }

    if (whoisResult.status === 'not_found') {
      const res: FastAvailabilityResult = {
        domain: clean,
        isAvailable: true,
        isBrandRegistered: false,
        registrar: 'ApexDomain Enterprise (Ready to Register)',
        nameservers: ['ns1.apexdomain.com', 'ns2.apexdomain.com', 'ns3.apexdomain.com'],
        status: 'AVAILABLE FOR REGISTRATION',
        authoritativeSource: 'LIVE_WHOIS',
      };
      fastAvailabilityCache.set(clean, { result: res, timestamp: Date.now(), ttlMs: AVAILABLE_CACHE_TTL_MS });
      return res;
    }

    // 7. Last-chance Cloudflare DoH check for active DNS
    try {
      const dohRes = await fetch(
        `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(clean)}&type=NS`,
        { headers: { Accept: 'application/dns-json' }, signal: AbortSignal.timeout(1500) }
      );
      if (dohRes.ok) {
        const dohData: any = await dohRes.json().catch(() => null);
        if (dohData && dohData.Status === 0 && Array.isArray(dohData.Answer) && dohData.Answer.length > 0) {
          const dohNs = dohData.Answer.map((item: any) => String(item.data || '').replace(/\.$/, '')).filter(Boolean);
          const res: FastAvailabilityResult = {
            domain: clean,
            isAvailable: false,
            isBrandRegistered: false,
            registrar: 'External Registrar',
            nameservers: dohNs,
            status: 'REGISTERED (Active DNS Zone Delegated)',
            authoritativeSource: 'CLOUDFLARE_DOH',
          };
          fastAvailabilityCache.set(clean, { result: res, timestamp: Date.now(), ttlMs: TAKEN_CACHE_TTL_MS });
          return res;
        }
      }
    } catch {
      // DoH unavailable
    }

    // Never falsely report a domain as Available when RDAP & WHOIS both could not confirm!
    return {
      domain: clean,
      isAvailable: false,
      unableToVerify: true,
      isBrandRegistered: false,
      registrar: 'Registry Verification Timeout',
      status: 'UNABLE_TO_VERIFY',
      authoritativeSource: 'UNVERIFIED',
    };
  } catch {
    return {
      domain: clean,
      isAvailable: false,
      unableToVerify: true,
      isBrandRegistered: false,
      registrar: 'Verification Error',
      status: 'UNABLE_TO_VERIFY',
      authoritativeSource: 'UNVERIFIED',
    };
  }
}

// 6. High-Performance Batch Availability Checker
export async function batchCheckAvailability(domains: string[]): Promise<FastAvailabilityResult[]> {
  const targetList = Array.isArray(domains)
    ? Array.from(new Set(domains.map((d) => normalizeDomainInput(d)).filter(Boolean))).slice(0, 100)
    : [];

  // Pre-query DomainNameAPI batch only if configured and enabled
  let dnaBatchMap: Record<string, any> = {};
  if (domainNameApiService.isConfigured()) {
    try {
      dnaBatchMap = await domainNameApiService.batchCheck(targetList);
    } catch (e) {
      console.warn('DomainNameAPI batch check skipped:', e);
    }
  }

  // Warm IANA RDAP bootstrap map once before fanning out batch
  await getIanaRdapMap().catch(() => null);

  // Chunk processing into parallel groups of 10 to prevent registry/WHOIS rate throttling
  const chunkSize = 10;
  const results: FastAvailabilityResult[] = [];

  for (let i = 0; i < targetList.length; i += chunkSize) {
    const chunk = targetList.slice(i, i + chunkSize);
    const chunkResults = await Promise.all(
      chunk.map(async (clean) => {
        if (dnaBatchMap[clean] && dnaBatchMap[clean].status === 'UNAVAILABLE' && !dnaBatchMap[clean].isAvailable) {
          return {
            domain: clean,
            isAvailable: false,
            isBrandRegistered: false,
            registrar: 'DomainNameAPI Registry / External Registrar',
            status: 'REGISTERED (DomainNameAPI Confirmed)',
            authoritativeSource: 'DOMAINNAMEAPI_RESELLER',
          };
        }

        return await checkDomainFastAvailability(clean);
      })
    );
    results.push(...chunkResults);
  }

  return results;
}

// 7. In-house Registration Mutator
export function registerDomainInHouse(record: BrandDomainRecord) {
  IN_HOUSE_BRAND_DOMAINS.set(normalizeDomainInput(record.domain), record);
}

export function getAllBrandRegisteredDomains(): BrandDomainRecord[] {
  return Array.from(IN_HOUSE_BRAND_DOMAINS.values());
}
