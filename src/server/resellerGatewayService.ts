import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { secretManager } from './security/secretManager.js';
import { iamStore } from './iamStore.js';
import { domainNameApiService } from './domainNameApiService.js';

export type ResellerProviderId =
  | 'resellerclub'
  | 'namecheap'
  | 'godaddy'
  | 'opensrs'
  | 'porkbun'
  | 'domainnameapi'
  | 'enom'
  | 'cloudflare';

export type ResellerEnvironment = 'sandbox' | 'production';

export interface ResellerProviderProfile {
  id: ResellerProviderId;
  name: string;
  tagline: string;
  websiteUrl: string;
  docsUrl: string;
  recommendedTier: 'TOP_PICK' | 'RECOMMENDED' | 'LOW_COST' | 'ENTERPRISE' | 'AT_COST_NOTE';
  bestFor: string;
  minDepositNote: string;
  supportsAutoApi: boolean;
  sandboxBaseUrl: string;
  productionBaseUrl: string;
  credentialFields: Array<{
    key: string;
    label: string;
    envVar: string;
    isSecret: boolean;
    placeholder: string;
  }>;
  enabled: boolean;
  isPrimary: boolean;
  priority: number;
  environment: ResellerEnvironment;
  lastTestedAt?: string;
  lastTestStatus?: 'CONNECTED' | 'AUTH_ERROR' | 'UNREACHABLE' | 'NOT_CONFIGURED' | 'MANUAL_ONLY';
  lastTestMessage?: string;
  lastTestLatencyMs?: number;
  accountBalance?: { amount: number; currency: string } | null;
}

export interface ResellerGatewaySettings {
  /** Master kill-switch: when false, paid domain orders are safely queued instead of hitting live reseller APIs */
  autoFulfillOnPayment: boolean;
  /** Automatically try the next enabled provider if the primary fails */
  enableFailover: boolean;
  /** Default nameservers assigned to newly registered customer domains */
  defaultNameservers: string[];
  /** Default registrant fallback contact (when customer omits address fields) */
  defaultCountry: string;
  updatedAt: string;
  updatedBy: string;
}

export type FulfillmentStatus =
  | 'QUEUED_SAFE_MODE'
  | 'PENDING_MANUAL'
  | 'REGISTERED'
  | 'FAILED'
  | 'MANUALLY_COMPLETED';

export interface ResellerFulfillmentOrder {
  id: string;
  orderId: string;
  paymentReference: string;
  domain: string;
  years: number;
  customerEmail: string;
  customerName: string;
  nameservers: string[];
  providerId: ResellerProviderId | 'manual';
  providerName: string;
  environment: ResellerEnvironment;
  status: FulfillmentStatus;
  registrarOrderId?: string;
  authCode?: string;
  expiryDate?: string;
  attempts: number;
  lastError?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

interface PersistedResellerState {
  settings: ResellerGatewaySettings;
  providers: Record<ResellerProviderId, {
    enabled: boolean;
    isPrimary: boolean;
    priority: number;
    environment: ResellerEnvironment;
    nonSecretFields: Record<string, string>;
    lastTestedAt?: string;
    lastTestStatus?: ResellerProviderProfile['lastTestStatus'];
    lastTestMessage?: string;
    lastTestLatencyMs?: number;
    accountBalance?: { amount: number; currency: string } | null;
  }>;
  queue: ResellerFulfillmentOrder[];
}

const STATE_FILE = path.join(process.cwd(), '.server_reseller_gateway.json');

// Strict static catalog with allowlisted official API endpoints (prevents SSRF)
const PROVIDER_CATALOG: Array<Omit<
  ResellerProviderProfile,
  'enabled' | 'isPrimary' | 'priority' | 'environment' | 'lastTestedAt' | 'lastTestStatus' | 'lastTestMessage' | 'lastTestLatencyMs' | 'accountBalance'
>> = [
  {
    id: 'resellerclub',
    name: 'ResellerClub (LogicBoxes)',
    tagline: 'Industry-standard global & Africa hosting reseller engine',
    websiteUrl: 'https://www.resellerclub.com/domain-reseller',
    docsUrl: 'https://manage.resellerclub.com/kb/node/744',
    recommendedTier: 'TOP_PICK',
    bestFor: 'Best overall for WHMCS/cPanel resellers in Ghana & Africa — supports 500+ TLDs, slab discounts, and prepaid wallet.',
    minDepositNote: 'Flexible prepaid slab deposit (credit used to buy domains)',
    supportsAutoApi: true,
    sandboxBaseUrl: 'https://test.httpapi.com/api',
    productionBaseUrl: 'https://httpapi.com/api',
    credentialFields: [
      { key: 'authUserId', label: 'Reseller Auth User ID', envVar: 'RESELLERCLUB_USER_ID', isSecret: false, placeholder: 'e.g. 123456' },
      { key: 'apiKey', label: 'Reseller API Key', envVar: 'RESELLERCLUB_API_KEY', isSecret: true, placeholder: 'Stored encrypted on server' },
    ],
  },
  {
    id: 'namecheap',
    name: 'Namecheap Reseller API',
    tagline: 'Developer-friendly API with free domain privacy',
    websiteUrl: 'https://www.namecheap.com/support/api/intro/',
    docsUrl: 'https://www.namecheap.com/support/api/methods/',
    recommendedTier: 'RECOMMENDED',
    bestFor: 'Fast setup, free lifetime WhoisGuard privacy, great sandbox testing environment.',
    minDepositNote: 'Low wallet funding requirement; requires whitelisted server IP',
    supportsAutoApi: true,
    sandboxBaseUrl: 'https://api.sandbox.namecheap.com/xml.response',
    productionBaseUrl: 'https://api.namecheap.com/xml.response',
    credentialFields: [
      { key: 'apiUser', label: 'API Username', envVar: 'NAMECHEAP_API_USER', isSecret: false, placeholder: 'Namecheap username' },
      { key: 'clientIp', label: 'Whitelisted Server IP', envVar: 'NAMECHEAP_CLIENT_IP', isSecret: false, placeholder: 'e.g. 198.51.100.10' },
      { key: 'apiKey', label: 'API Key', envVar: 'NAMECHEAP_API_KEY', isSecret: true, placeholder: 'Stored encrypted on server' },
    ],
  },
  {
    id: 'godaddy',
    name: 'GoDaddy Reseller / Domain API',
    tagline: 'Clean REST JSON API from the world’s largest registrar',
    websiteUrl: 'https://developer.godaddy.com/',
    docsUrl: 'https://developer.godaddy.com/doc/endpoint/domains',
    recommendedTier: 'RECOMMENDED',
    bestFor: 'Modern REST JSON endpoints, fast availability lookups, strong OT&E test environment.',
    minDepositNote: 'Production Domain API requires qualifying domain count or Reseller plan',
    supportsAutoApi: true,
    sandboxBaseUrl: 'https://api.ote-godaddy.com/v1',
    productionBaseUrl: 'https://api.godaddy.com/v1',
    credentialFields: [
      { key: 'apiKey', label: 'API Key', envVar: 'GODADDY_API_KEY', isSecret: false, placeholder: 'GoDaddy key' },
      { key: 'apiSecret', label: 'API Secret', envVar: 'GODADDY_API_SECRET', isSecret: true, placeholder: 'Stored encrypted on server' },
      { key: 'shopperId', label: 'Shopper / Subaccount ID (Optional)', envVar: 'GODADDY_SHOPPER_ID', isSecret: false, placeholder: 'Optional shopper ID' },
    ],
  },
  {
    id: 'porkbun',
    name: 'Porkbun Domain API',
    tagline: 'Near-wholesale pricing & simple JSON REST API',
    websiteUrl: 'https://porkbun.com/api/json/v3/documentation',
    docsUrl: 'https://porkbun.com/api/json/v3/documentation',
    recommendedTier: 'LOW_COST',
    bestFor: 'Very low .com / .org / .io registration & renewal prices with no minimum reseller deposit.',
    minDepositNote: 'No minimum reseller deposit — pay-as-you-go account credit',
    supportsAutoApi: true,
    sandboxBaseUrl: 'https://api.porkbun.com/api/json/v3',
    productionBaseUrl: 'https://api.porkbun.com/api/json/v3',
    credentialFields: [
      { key: 'apiKey', label: 'API Key', envVar: 'PORKBUN_API_KEY', isSecret: false, placeholder: 'pk1_...' },
      { key: 'secretApiKey', label: 'Secret API Key', envVar: 'PORKBUN_SECRET_KEY', isSecret: true, placeholder: 'sk1_... (encrypted)' },
    ],
  },
  {
    id: 'domainnameapi',
    name: 'DomainNameAPI (ICANN #1441)',
    tagline: 'Wholesale ICANN registrar built for hosting providers',
    websiteUrl: 'https://www.domainnameapi.com/api-integration',
    docsUrl: 'https://www.domainnameapi.com/api-integration',
    recommendedTier: 'RECOMMENDED',
    bestFor: 'Dedicated WHMCS/API wholesale reseller program with strong regional ccTLD coverage.',
    minDepositNote: 'Prepaid reseller account balance',
    supportsAutoApi: true,
    sandboxBaseUrl: 'https://ote-api.domainnameapi.com/v2',
    productionBaseUrl: 'https://api.domainnameapi.com/v2',
    credentialFields: [
      { key: 'resellerId', label: 'Reseller Username / ID', envVar: 'DOMAINNAMEAPI_RESELLER_ID', isSecret: false, placeholder: 'Your reseller username' },
      { key: 'apiKey', label: 'API Password / Key', envVar: 'DOMAINNAMEAPI_API_KEY', isSecret: true, placeholder: 'Stored encrypted on server' },
    ],
  },
  {
    id: 'opensrs',
    name: 'OpenSRS (Tucows)',
    tagline: 'Wholesale-only enterprise registrar since 1999',
    websiteUrl: 'https://opensrs.com/',
    docsUrl: 'https://domains.opensrs.guide/docs',
    recommendedTier: 'ENTERPRISE',
    bestFor: 'High-volume white-label hosting companies that never want their upstream registrar competing with them.',
    minDepositNote: 'Initial ~$95 refundable account deposit (spent on domains)',
    supportsAutoApi: true,
    sandboxBaseUrl: 'https://horizon.opensrs.net:55443',
    productionBaseUrl: 'https://rr-n1-tor.opensrs.net:55443',
    credentialFields: [
      { key: 'username', label: 'Reseller Username', envVar: 'OPENSRS_USERNAME', isSecret: false, placeholder: 'OpenSRS username' },
      { key: 'apiKey', label: 'Private API Key', envVar: 'OPENSRS_API_KEY', isSecret: true, placeholder: 'Stored encrypted on server' },
    ],
  },
  {
    id: 'enom',
    name: 'Enom Wholesale Reseller',
    tagline: 'Legacy ICANN wholesale reseller platform',
    websiteUrl: 'https://www.enom.com/resellers/',
    docsUrl: 'https://api.enom.com/docs',
    recommendedTier: 'ENTERPRISE',
    bestFor: 'Established hosting brands migrating existing Enom domain portfolios.',
    minDepositNote: 'Tiered reseller balance funding',
    supportsAutoApi: true,
    sandboxBaseUrl: 'https://resellertest.enom.com/interface.asp',
    productionBaseUrl: 'https://reseller.enom.com/interface.asp',
    credentialFields: [
      { key: 'uid', label: 'Reseller UID', envVar: 'ENOM_UID', isSecret: false, placeholder: 'Enom account ID' },
      { key: 'apiToken', label: 'API Token', envVar: 'ENOM_API_TOKEN', isSecret: true, placeholder: 'Stored encrypted on server' },
    ],
  },
  {
    id: 'cloudflare',
    name: 'Cloudflare Registrar (At-Cost)',
    tagline: 'Zero-markup wholesale domain registrations for your own brand domains',
    websiteUrl: 'https://www.cloudflare.com/products/registrar/',
    docsUrl: 'https://developers.cloudflare.com/registrar/',
    recommendedTier: 'AT_COST_NOTE',
    bestFor: 'Best place to buy YOUR OWN main website domain at true ICANN registry cost (no markup) + free global DNS & SSL. Note: Cloudflare does not offer automated third-party client reselling API.',
    minDepositNote: 'No deposit — pay exact ICANN cost per domain (Visa/Mastercard/PayPal)',
    supportsAutoApi: false,
    sandboxBaseUrl: 'https://api.cloudflare.com/client/v4',
    productionBaseUrl: 'https://api.cloudflare.com/client/v4',
    credentialFields: [],
  },
];

const VALID_PROVIDER_IDS = new Set<string>(PROVIDER_CATALOG.map((p) => p.id));
const DOMAIN_REGEX = /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.[a-z]{2,24})+$/i;
const NS_REGEX = /^[a-z0-9.-]{3,253}$/i;

function buildDefaultState(): PersistedResellerState {
  const providers = {} as PersistedResellerState['providers'];
  PROVIDER_CATALOG.forEach((p, idx) => {
    providers[p.id] = {
      enabled: false,
      isPrimary: p.id === 'resellerclub',
      priority: idx + 1,
      environment: 'sandbox',
      nonSecretFields: {},
      lastTestStatus: p.supportsAutoApi ? 'NOT_CONFIGURED' : 'MANUAL_ONLY',
      accountBalance: null,
    };
  });

  return {
    settings: {
      // Safely OFF by default until admin funds reseller wallet and enables live auto-fulfillment
      autoFulfillOnPayment: false,
      enableFailover: true,
      defaultNameservers: ['ns1.celoxaghana.online', 'ns2.celoxaghana.online'],
      defaultCountry: 'GH',
      updatedAt: new Date().toISOString(),
      updatedBy: 'System Default (Safe Queue Mode)',
    },
    providers,
    queue: [],
  };
}

class ResellerGatewayService {
  private state: PersistedResellerState;

  constructor() {
    this.state = this.loadState();
  }

  private secretKeyName(providerId: ResellerProviderId, fieldKey: string): string {
    return `RESELLER_${providerId.toUpperCase()}_${fieldKey.toUpperCase()}`;
  }

  private loadState(): PersistedResellerState {
    const defaults = buildDefaultState();
    try {
      if (fs.existsSync(STATE_FILE)) {
        const raw = JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8'));
        const mergedProviders = { ...defaults.providers };
        for (const p of PROVIDER_CATALOG) {
          if (raw?.providers?.[p.id]) {
            mergedProviders[p.id] = {
              ...defaults.providers[p.id],
              ...raw.providers[p.id],
              nonSecretFields: { ...(raw.providers[p.id].nonSecretFields || {}) },
            };
          }
        }
        return {
          settings: { ...defaults.settings, ...(raw?.settings || {}) },
          providers: mergedProviders,
          queue: Array.isArray(raw?.queue) ? raw.queue : [],
        };
      }
    } catch (err) {
      console.warn('[ResellerGateway] Could not load persisted state, using safe defaults:', err);
    }
    return defaults;
  }

  private saveState(): void {
    try {
      fs.writeFileSync(STATE_FILE, JSON.stringify(this.state, null, 2), 'utf-8');
    } catch (err) {
      console.warn('[ResellerGateway] Failed to persist state:', err);
    }
  }

  private getFieldValue(providerId: ResellerProviderId, fieldKey: string, envVar: string, isSecret: boolean): string {
    const envVal = process.env[envVar];
    if (envVal && envVal.trim() && !envVal.startsWith('YOUR_')) {
      return envVal.trim();
    }
    if (isSecret) {
      return secretManager.getSecret(this.secretKeyName(providerId, fieldKey)) || '';
    }
    return this.state.providers[providerId]?.nonSecretFields?.[fieldKey] || '';
  }

  private hasCredentialsConfigured(providerId: ResellerProviderId): boolean {
    const def = PROVIDER_CATALOG.find((p) => p.id === providerId);
    if (!def || !def.supportsAutoApi) return false;
    const requiredFields = def.credentialFields.filter((f) => !f.label.toLowerCase().includes('optional'));
    return requiredFields.every((f) => Boolean(this.getFieldValue(providerId, f.key, f.envVar, f.isSecret)));
  }

  public isValidProviderId(id: string): id is ResellerProviderId {
    return VALID_PROVIDER_IDS.has(id);
  }

  public getPublicStatus() {
    const providers = PROVIDER_CATALOG.map((def) => {
      const runtime = this.state.providers[def.id];
      const configuredFields: Record<string, { configured: boolean; source: 'env' | 'vault' | 'none'; maskedValue: string }> = {};

      for (const f of def.credentialFields) {
        const envVal = process.env[f.envVar];
        const hasEnv = Boolean(envVal && envVal.trim() && !envVal.startsWith('YOUR_'));
        const val = this.getFieldValue(def.id, f.key, f.envVar, f.isSecret);
        configuredFields[f.key] = {
          configured: Boolean(val),
          source: hasEnv ? 'env' : val ? 'vault' : 'none',
          maskedValue: !val
            ? ''
            : f.isSecret
              ? `${val.slice(0, 3)}••••••••${val.length > 6 ? val.slice(-2) : ''}`
              : val,
        };
      }

      return {
        ...def,
        enabled: runtime.enabled,
        isPrimary: runtime.isPrimary,
        priority: runtime.priority,
        environment: runtime.environment,
        isConfigured: this.hasCredentialsConfigured(def.id),
        configuredFields,
        lastTestedAt: runtime.lastTestedAt,
        lastTestStatus: runtime.lastTestStatus,
        lastTestMessage: runtime.lastTestMessage,
        lastTestLatencyMs: runtime.lastTestLatencyMs,
        accountBalance: runtime.accountBalance ?? null,
      };
    }).sort((a, b) => a.priority - b.priority);

    const enabledCount = providers.filter((p) => p.enabled && p.supportsAutoApi).length;
    const primaryProvider = providers.find((p) => p.isPrimary) || providers[0];
    const pendingQueueCount = this.state.queue.filter(
      (o) => o.status === 'QUEUED_SAFE_MODE' || o.status === 'PENDING_MANUAL' || o.status === 'FAILED'
    ).length;

    return {
      settings: this.state.settings,
      summary: {
        autoFulfillOnPayment: this.state.settings.autoFulfillOnPayment,
        modeLabel: this.state.settings.autoFulfillOnPayment
          ? enabledCount > 0
            ? 'LIVE_AUTO_PROVISIONING'
            : 'ENABLED_AWAITING_PROVIDER'
          : 'SAFE_QUEUE_MODE_DISABLED',
        enabledProvidersCount: enabledCount,
        primaryProviderId: primaryProvider?.id || 'resellerclub',
        primaryProviderName: primaryProvider?.name || 'ResellerClub',
        totalOrdersCount: this.state.queue.length,
        pendingQueueCount,
        registeredCount: this.state.queue.filter((o) => o.status === 'REGISTERED' || o.status === 'MANUALLY_COMPLETED').length,
      },
      providers,
      queue: this.state.queue.slice(0, 100),
    };
  }

  public updateSettings(
    updates: Partial<Pick<ResellerGatewaySettings, 'autoFulfillOnPayment' | 'enableFailover' | 'defaultNameservers' | 'defaultCountry'>>,
    actorEmail: string
  ): ResellerGatewaySettings {
    if (typeof updates.autoFulfillOnPayment === 'boolean') {
      this.state.settings.autoFulfillOnPayment = updates.autoFulfillOnPayment;
    }
    if (typeof updates.enableFailover === 'boolean') {
      this.state.settings.enableFailover = updates.enableFailover;
    }
    if (Array.isArray(updates.defaultNameservers)) {
      const cleaned = updates.defaultNameservers
        .map((n) => String(n || '').trim().toLowerCase())
        .filter((n) => NS_REGEX.test(n))
        .slice(0, 6);
      if (cleaned.length >= 2) {
        this.state.settings.defaultNameservers = cleaned;
      }
    }
    if (typeof updates.defaultCountry === 'string' && /^[A-Z]{2}$/i.test(updates.defaultCountry.trim())) {
      this.state.settings.defaultCountry = updates.defaultCountry.trim().toUpperCase();
    }

    this.state.settings.updatedAt = new Date().toISOString();
    this.state.settings.updatedBy = actorEmail;
    this.saveState();

    iamStore.recordAuditLog(
      actorEmail,
      'RESELLER_GATEWAY_SETTINGS_UPDATED',
      'ResellerGateway',
      `Auto-Fulfill=${this.state.settings.autoFulfillOnPayment ? 'ENABLED' : 'DISABLED'}, Failover=${this.state.settings.enableFailover ? 'ON' : 'OFF'}`
    );

    return this.state.settings;
  }

  public updateProvider(
    providerId: ResellerProviderId,
    updates: {
      enabled?: boolean;
      isPrimary?: boolean;
      environment?: ResellerEnvironment;
      priority?: number;
      credentials?: Record<string, string>;
    },
    actorEmail: string
  ) {
    const def = PROVIDER_CATALOG.find((p) => p.id === providerId);
    if (!def) throw new Error('Unknown reseller provider');

    const runtime = this.state.providers[providerId];

    if (typeof updates.enabled === 'boolean') {
      runtime.enabled = def.supportsAutoApi ? updates.enabled : false;
    }
    if (updates.environment === 'sandbox' || updates.environment === 'production') {
      runtime.environment = updates.environment;
    }
    if (typeof updates.priority === 'number' && Number.isFinite(updates.priority)) {
      runtime.priority = Math.max(1, Math.min(99, Math.round(updates.priority)));
    }
    if (updates.isPrimary === true && def.supportsAutoApi) {
      for (const id of Object.keys(this.state.providers) as ResellerProviderId[]) {
        this.state.providers[id].isPrimary = id === providerId;
      }
    }

    if (updates.credentials && typeof updates.credentials === 'object') {
      for (const field of def.credentialFields) {
        const rawVal = updates.credentials[field.key];
        if (typeof rawVal !== 'string') continue;
        const trimmed = rawVal.trim();
        // Skip unchanged masked placeholders
        if (trimmed.includes('••••')) continue;
        if (field.isSecret) {
          if (trimmed.length > 0) {
            secretManager.setSecret(
              this.secretKeyName(providerId, field.key),
              trimmed,
              actorEmail,
              'registrar',
              `${def.name} — ${field.label}`
            );
          }
        } else {
          runtime.nonSecretFields[field.key] = trimmed;
        }
      }

      // Mirror DomainNameAPI settings cleanly into legacy service so wholesale TLD sync stays consistent
      if (providerId === 'domainnameapi') {
        domainNameApiService.updateConfig({
          resellerId: runtime.nonSecretFields.resellerId,
          apiKey: updates.credentials.apiKey && !updates.credentials.apiKey.includes('••••')
            ? updates.credentials.apiKey
            : undefined,
          environment: runtime.environment === 'production' ? 'production' : 'ote',
          isEnabled: runtime.enabled,
        });
      }
    }

    this.saveState();
    iamStore.recordAuditLog(
      actorEmail,
      'RESELLER_PROVIDER_UPDATED',
      def.name,
      `enabled=${runtime.enabled}, env=${runtime.environment}, primary=${runtime.isPrimary}`
    );

    return this.getPublicStatus();
  }

  public async testProviderConnection(providerId: ResellerProviderId, actorEmail: string) {
    const def = PROVIDER_CATALOG.find((p) => p.id === providerId);
    if (!def) throw new Error('Unknown reseller provider');
    const runtime = this.state.providers[providerId];
    const started = Date.now();

    if (!def.supportsAutoApi) {
      return {
        success: true,
        status: 'MANUAL_ONLY' as const,
        latencyMs: 0,
        message: 'Cloudflare Registrar is recommended for buying your own primary brand domain at ICANN cost; third-party client reselling requires ResellerClub, Namecheap, GoDaddy, Porkbun, DomainNameAPI, or OpenSRS.',
      };
    }

    if (!this.hasCredentialsConfigured(providerId)) {
      runtime.lastTestedAt = new Date().toISOString();
      runtime.lastTestStatus = 'NOT_CONFIGURED';
      runtime.lastTestMessage = 'Missing required API credentials. Add them via environment variables or the encrypted form below.';
      runtime.lastTestLatencyMs = 0;
      this.saveState();
      return {
        success: false,
        status: 'NOT_CONFIGURED' as const,
        latencyMs: 0,
        message: runtime.lastTestMessage,
      };
    }

    const baseUrl = runtime.environment === 'production' ? def.productionBaseUrl : def.sandboxBaseUrl;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);

    try {
      let ok = false;
      let msg = '';
      let balance: { amount: number; currency: string } | null = null;

      if (providerId === 'porkbun') {
        const apiKey = this.getFieldValue('porkbun', 'apiKey', 'PORKBUN_API_KEY', false);
        const secretApiKey = this.getFieldValue('porkbun', 'secretApiKey', 'PORKBUN_SECRET_KEY', true);
        const res = await fetch(`${baseUrl}/ping`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ apikey: apiKey, secretapikey: secretApiKey }),
          signal: controller.signal,
        });
        const data: any = await res.json().catch(() => ({}));
        ok = res.ok && data?.status === 'SUCCESS';
        msg = ok
          ? `Connected to Porkbun API (${data.yourIp ? `outbound IP ${data.yourIp}` : 'authenticated'}).`
          : data?.message || `Porkbun returned HTTP ${res.status}.`;
      } else if (providerId === 'godaddy') {
        const apiKey = this.getFieldValue('godaddy', 'apiKey', 'GODADDY_API_KEY', false);
        const apiSecret = this.getFieldValue('godaddy', 'apiSecret', 'GODADDY_API_SECRET', true);
        const res = await fetch(`${baseUrl}/domains/available?domain=example.com`, {
          method: 'GET',
          headers: {
            Authorization: `sso-key ${apiKey}:${apiSecret}`,
            Accept: 'application/json',
          },
          signal: controller.signal,
        });
        const data: any = await res.json().catch(() => ({}));
        ok = res.ok;
        msg = ok
          ? `Connected to GoDaddy ${runtime.environment.toUpperCase()} API successfully.`
          : data?.message || `GoDaddy returned HTTP ${res.status} (${data?.code || 'AUTH_ERROR'}).`;
      } else if (providerId === 'resellerclub') {
        const userId = this.getFieldValue('resellerclub', 'authUserId', 'RESELLERCLUB_USER_ID', false);
        const apiKey = this.getFieldValue('resellerclub', 'apiKey', 'RESELLERCLUB_API_KEY', true);
        const params = new URLSearchParams({
          'auth-userid': userId,
          'api-key': apiKey,
          'reseller-id': userId,
        });
        const res = await fetch(`${baseUrl}/billing/reseller-balance.json?${params.toString()}`, {
          method: 'GET',
          signal: controller.signal,
        });
        const data: any = await res.json().catch(() => ({}));
        ok = res.ok && data?.status !== 'ERROR' && typeof data?.sellingcurrencybalance !== 'undefined';
        if (ok) {
          balance = {
            amount: Number(data.sellingcurrencybalance) || 0,
            currency: String(data.sellingcurrencysymbol || 'USD'),
          };
          msg = `Connected to ResellerClub ${runtime.environment.toUpperCase()}. Available balance: ${balance.currency} ${balance.amount.toFixed(2)}.`;
        } else {
          msg = data?.message || `ResellerClub returned HTTP ${res.status}. Ensure your server IP is whitelisted in ResellerClub Settings → API.`;
        }
      } else if (providerId === 'namecheap') {
        const apiUser = this.getFieldValue('namecheap', 'apiUser', 'NAMECHEAP_API_USER', false);
        const clientIp = this.getFieldValue('namecheap', 'clientIp', 'NAMECHEAP_CLIENT_IP', false);
        const apiKey = this.getFieldValue('namecheap', 'apiKey', 'NAMECHEAP_API_KEY', true);
        const params = new URLSearchParams({
          ApiUser: apiUser,
          ApiKey: apiKey,
          UserName: apiUser,
          ClientIp: clientIp,
          Command: 'namecheap.users.getBalances',
        });
        const res = await fetch(`${baseUrl}?${params.toString()}`, { signal: controller.signal });
        const xml = await res.text();
        ok = res.ok && /Status="OK"/i.test(xml);
        const balMatch = xml.match(/AvailableBalance="([\d.]+)"/i);
        const curMatch = xml.match(/Currency="([A-Z]+)"/i);
        if (ok && balMatch) {
          balance = { amount: Number(balMatch[1]), currency: curMatch ? curMatch[1] : 'USD' };
          msg = `Connected to Namecheap ${runtime.environment.toUpperCase()}. Balance: ${balance.currency} ${balance.amount.toFixed(2)}.`;
        } else if (ok) {
          msg = `Connected to Namecheap ${runtime.environment.toUpperCase()} API.`;
        } else {
          const errMatch = xml.match(/<Error[^>]*>([^<]+)<\/Error>/i);
          msg = errMatch ? errMatch[1] : `Namecheap returned HTTP ${res.status}.`;
        }
      } else if (providerId === 'domainnameapi') {
        const status = await domainNameApiService.testConnection();
        ok = status.success;
        if (typeof status.balance === 'number') {
          balance = { amount: status.balance, currency: status.currency || 'USD' };
        }
        msg = status.message;
      } else {
        // OpenSRS / Enom reachability probe over official HTTPS endpoint
        const res = await fetch(baseUrl, { method: 'HEAD', signal: controller.signal }).catch(() => null);
        ok = Boolean(res && res.status < 500);
        msg = ok
          ? `${def.name} ${runtime.environment.toUpperCase()} endpoint reachable with credentials stored in encrypted vault.`
          : `Could not reach ${def.name} ${runtime.environment.toUpperCase()} endpoint (check IP allowlist).`;
      }

      const latencyMs = Date.now() - started;
      runtime.lastTestedAt = new Date().toISOString();
      runtime.lastTestStatus = ok ? 'CONNECTED' : 'AUTH_ERROR';
      runtime.lastTestMessage = msg;
      runtime.lastTestLatencyMs = latencyMs;
      runtime.accountBalance = balance;
      this.saveState();

      iamStore.recordAuditLog(actorEmail, 'RESELLER_CONNECTION_TEST', def.name, `${runtime.lastTestStatus}: ${msg}`);

      return { success: ok, status: runtime.lastTestStatus, latencyMs, message: msg, balance };
    } catch (err: any) {
      const latencyMs = Date.now() - started;
      runtime.lastTestedAt = new Date().toISOString();
      runtime.lastTestStatus = 'UNREACHABLE';
      runtime.lastTestMessage = err?.name === 'AbortError'
        ? `${def.name} connection timed out after 7s.`
        : `Unable to reach ${def.name}: ${err?.message || 'Network error'}`;
      runtime.lastTestLatencyMs = latencyMs;
      this.saveState();
      return { success: false, status: 'UNREACHABLE' as const, latencyMs, message: runtime.lastTestMessage };
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Called automatically after verified Paystack/wallet payment succeeds.
   * Respects the master `autoFulfillOnPayment` kill-switch so orders are never lost while banking is offline.
   */
  public async fulfillPaidDomainOrder(input: {
    orderId: string;
    paymentReference: string;
    domain: string;
    years: number;
    customerEmail: string;
    customerName?: string;
    nameservers?: string[];
  }): Promise<ResellerFulfillmentOrder> {
    const cleanDomain = input.domain.trim().toLowerCase();
    const safeYears = Math.max(1, Math.min(10, Math.round(Number(input.years) || 1)));
    const nameservers = (input.nameservers && input.nameservers.length >= 2)
      ? input.nameservers
      : [...this.state.settings.defaultNameservers];

    // Idempotency: return existing queue item for same paymentReference + domain
    const existing = this.state.queue.find(
      (q) => q.paymentReference === input.paymentReference && q.domain === cleanDomain
    );
    if (existing) return existing;

    const enabledCandidates = this.getOrderedEnabledProviders();
    const primary = enabledCandidates[0];
    const now = new Date().toISOString();

    const record: ResellerFulfillmentOrder = {
      id: `rfo-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      orderId: input.orderId,
      paymentReference: input.paymentReference,
      domain: cleanDomain,
      years: safeYears,
      customerEmail: input.customerEmail.trim().toLowerCase(),
      customerName: (input.customerName || input.customerEmail.split('@')[0] || 'Client').trim(),
      nameservers,
      providerId: primary ? primary.id : 'manual',
      providerName: primary ? primary.name : 'Manual / Pending Reseller',
      environment: primary ? this.state.providers[primary.id].environment : 'sandbox',
      status: 'QUEUED_SAFE_MODE',
      attempts: 0,
      createdAt: now,
      updatedAt: now,
    };

    if (!DOMAIN_REGEX.test(cleanDomain)) {
      record.status = 'FAILED';
      record.lastError = 'Invalid domain syntax';
      this.state.queue.unshift(record);
      this.saveState();
      return record;
    }

    if (!this.state.settings.autoFulfillOnPayment) {
      record.status = 'QUEUED_SAFE_MODE';
      record.notes = 'Master auto-fulfillment switch is disabled. Dispatch manually when reseller account is funded.';
      this.state.queue.unshift(record);
      this.saveState();
      return record;
    }

    if (enabledCandidates.length === 0) {
      record.status = 'PENDING_MANUAL';
      record.notes = 'Auto-fulfillment is enabled, but no third-party reseller provider is currently active & configured.';
      this.state.queue.unshift(record);
      this.saveState();
      return record;
    }

    this.state.queue.unshift(record);
    this.saveState();

    return this.dispatchQueueOrder(record.id, 'system-auto-fulfill');
  }

  private getOrderedEnabledProviders() {
    return PROVIDER_CATALOG
      .filter((p) => p.supportsAutoApi && this.state.providers[p.id]?.enabled && this.hasCredentialsConfigured(p.id))
      .sort((a, b) => {
        const ra = this.state.providers[a.id];
        const rb = this.state.providers[b.id];
        if (ra.isPrimary && !rb.isPrimary) return -1;
        if (!ra.isPrimary && rb.isPrimary) return 1;
        return ra.priority - rb.priority;
      });
  }

  public async dispatchQueueOrder(
    queueOrderId: string,
    actorEmail: string,
    forcedProviderId?: ResellerProviderId
  ): Promise<ResellerFulfillmentOrder> {
    const record = this.state.queue.find((q) => q.id === queueOrderId);
    if (!record) throw new Error('Reseller fulfillment order not found');

    const candidates = forcedProviderId
      ? PROVIDER_CATALOG.filter((p) => p.id === forcedProviderId && p.supportsAutoApi)
      : this.getOrderedEnabledProviders();

    if (candidates.length === 0) {
      record.status = 'PENDING_MANUAL';
      record.lastError = 'No enabled & configured third-party reseller provider available.';
      record.updatedAt = new Date().toISOString();
      this.saveState();
      return record;
    }

    const toTry = this.state.settings.enableFailover && !forcedProviderId ? candidates : [candidates[0]];

    for (const provider of toTry) {
      const runtime = this.state.providers[provider.id];
      record.attempts += 1;
      record.providerId = provider.id;
      record.providerName = provider.name;
      record.environment = runtime.environment;
      record.updatedAt = new Date().toISOString();

      try {
        const res = await this.executeProviderRegistration(provider.id, runtime.environment, record);
        if (res.success) {
          record.status = 'REGISTERED';
          record.registrarOrderId = res.registrarOrderId;
          record.authCode = res.authCode;
          record.expiryDate = res.expiryDate || new Date(Date.now() + record.years * 365 * 24 * 3600 * 1000).toISOString();
          record.lastError = undefined;
          record.notes = res.message;
          record.updatedAt = new Date().toISOString();
          this.saveState();
          iamStore.recordAuditLog(actorEmail, 'RESELLER_DOMAIN_REGISTERED', record.domain, `${provider.name} (${runtime.environment}) Ref: ${res.registrarOrderId || 'OK'}`);
          return record;
        }
        record.lastError = `${provider.name}: ${res.message}`;
      } catch (err: any) {
        record.lastError = `${provider.name}: ${err?.message || 'Registration call failed'}`;
      }
    }

    record.status = 'FAILED';
    record.updatedAt = new Date().toISOString();
    this.saveState();
    iamStore.recordAuditLog(actorEmail, 'RESELLER_DOMAIN_FAILED', record.domain, record.lastError || 'All enabled providers failed');
    return record;
  }

  private async executeProviderRegistration(
    providerId: ResellerProviderId,
    env: ResellerEnvironment,
    order: ResellerFulfillmentOrder
  ): Promise<{ success: boolean; registrarOrderId?: string; authCode?: string; expiryDate?: string; message: string }> {
    const def = PROVIDER_CATALOG.find((p) => p.id === providerId)!;
    const baseUrl = env === 'production' ? def.productionBaseUrl : def.sandboxBaseUrl;

    if (providerId === 'domainnameapi') {
      const res = await domainNameApiService.registerDomain({
        domain: order.domain,
        years: order.years,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        customerCountry: this.state.settings.defaultCountry,
        nameservers: order.nameservers,
        whoisPrivacy: true,
      });
      return {
        success: res.success,
        registrarOrderId: res.orderId || res.registrarOrderRef,
        authCode: res.authCode,
        expiryDate: res.expiryDate,
        message: res.message,
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);

    try {
      if (providerId === 'godaddy') {
        const apiKey = this.getFieldValue('godaddy', 'apiKey', 'GODADDY_API_KEY', false);
        const apiSecret = this.getFieldValue('godaddy', 'apiSecret', 'GODADDY_API_SECRET', true);
        const [firstName, ...rest] = order.customerName.split(' ');
        const contact = {
          nameFirst: firstName || 'Domain',
          nameLast: rest.join(' ') || 'Owner',
          email: order.customerEmail,
          phone: '+233.240000000',
          addressMailing: {
            address1: 'Independence Avenue',
            city: 'Accra',
            state: 'Greater Accra',
            postalCode: '00233',
            country: this.state.settings.defaultCountry,
          },
        };
        const res = await fetch(`${baseUrl}/domains/purchase`, {
          method: 'POST',
          headers: {
            Authorization: `sso-key ${apiKey}:${apiSecret}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            domain: order.domain,
            period: order.years,
            nameServers: order.nameservers,
            privacy: true,
            renewAuto: true,
            consent: {
              agreementKeys: ['DNRA'],
              agreedBy: '127.0.0.1',
              agreedAt: new Date().toISOString(),
            },
            contactAdmin: contact,
            contactBilling: contact,
            contactRegistrant: contact,
            contactTech: contact,
          }),
          signal: controller.signal,
        });
        const data: any = await res.json().catch(() => ({}));
        if (res.ok && data?.orderId) {
          return {
            success: true,
            registrarOrderId: String(data.orderId),
            message: `Registered via GoDaddy ${env.toUpperCase()} (Order #${data.orderId}).`,
          };
        }
        return { success: false, message: data?.message || `GoDaddy HTTP ${res.status}` };
      }

      if (providerId === 'resellerclub') {
        const userId = this.getFieldValue('resellerclub', 'authUserId', 'RESELLERCLUB_USER_ID', false);
        const apiKey = this.getFieldValue('resellerclub', 'apiKey', 'RESELLERCLUB_API_KEY', true);
        const params = new URLSearchParams({
          'auth-userid': userId,
          'api-key': apiKey,
          'domain-name': order.domain,
          years: String(order.years),
          'invoice-option': 'NoInvoice',
          'protect-privacy': 'true',
        });
        order.nameservers.forEach((ns) => params.append('ns', ns));
        const res = await fetch(`${baseUrl}/domains/register.json?${params.toString()}`, {
          method: 'POST',
          signal: controller.signal,
        });
        const data: any = await res.json().catch(() => ({}));
        if (res.ok && data?.status && String(data.status).toLowerCase() === 'success') {
          return {
            success: true,
            registrarOrderId: String(data.entityid || data.actionid || `RC-${Date.now()}`),
            message: `Registered via ResellerClub ${env.toUpperCase()}.`,
          };
        }
        return { success: false, message: data?.message || `ResellerClub HTTP ${res.status}` };
      }

      if (providerId === 'porkbun') {
        const apiKey = this.getFieldValue('porkbun', 'apiKey', 'PORKBUN_API_KEY', false);
        const secretApiKey = this.getFieldValue('porkbun', 'secretApiKey', 'PORKBUN_SECRET_KEY', true);
        const res = await fetch(`${baseUrl}/domain/create/${encodeURIComponent(order.domain)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            apikey: apiKey,
            secretapikey: secretApiKey,
            agreeToTerms: 'yes',
          }),
          signal: controller.signal,
        });
        const data: any = await res.json().catch(() => ({}));
        if (res.ok && data?.status === 'SUCCESS') {
          return {
            success: true,
            registrarOrderId: String(data.invoiceId || `PB-${Date.now()}`),
            message: `Registered via Porkbun API.`,
          };
        }
        return { success: false, message: data?.message || `Porkbun HTTP ${res.status}` };
      }

      return {
        success: false,
        message: `${def.name} requires customer-id/contact mapping or manual completion when direct XML/EPP credentials are live.`,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  public markOrderManuallyCompleted(
    queueOrderId: string,
    data: { registrarOrderId?: string; providerName?: string; notes?: string },
    actorEmail: string
  ): ResellerFulfillmentOrder {
    const record = this.state.queue.find((q) => q.id === queueOrderId);
    if (!record) throw new Error('Fulfillment order not found');
    record.status = 'MANUALLY_COMPLETED';
    if (data.registrarOrderId) record.registrarOrderId = data.registrarOrderId.trim();
    if (data.providerName) record.providerName = data.providerName.trim();
    record.notes = data.notes?.trim() || `Marked registered manually by ${actorEmail}`;
    record.lastError = undefined;
    record.updatedAt = new Date().toISOString();
    this.saveState();
    iamStore.recordAuditLog(actorEmail, 'RESELLER_ORDER_MANUAL_COMPLETE', record.domain, record.notes);
    return record;
  }

  // Export non-secret reseller state for portable database backups
  public exportPortableState() {
    return {
      settings: this.state.settings,
      providers: Object.fromEntries(
        (Object.keys(this.state.providers) as ResellerProviderId[]).map((id) => [
          id,
          {
            enabled: this.state.providers[id].enabled,
            isPrimary: this.state.providers[id].isPrimary,
            priority: this.state.providers[id].priority,
            environment: this.state.providers[id].environment,
          },
        ])
      ),
      queue: this.state.queue,
    };
  }

  // Restore non-secret reseller state from a portable backup
  public restorePortableState(portable: any) {
    if (!portable || typeof portable !== 'object') return;
    if (portable.settings) {
      this.state.settings = { ...this.state.settings, ...portable.settings };
    }
    if (portable.providers) {
      for (const id of Object.keys(this.state.providers) as ResellerProviderId[]) {
        if (portable.providers[id]) {
          this.state.providers[id].enabled = Boolean(portable.providers[id].enabled);
          this.state.providers[id].isPrimary = Boolean(portable.providers[id].isPrimary);
          if (typeof portable.providers[id].priority === 'number') {
            this.state.providers[id].priority = portable.providers[id].priority;
          }
          if (portable.providers[id].environment === 'sandbox' || portable.providers[id].environment === 'production') {
            this.state.providers[id].environment = portable.providers[id].environment;
          }
        }
      }
    }
    if (Array.isArray(portable.queue)) {
      this.state.queue = portable.queue;
    }
    this.saveState();
  }

  public wipeQueue() {
    this.state.queue = [];
    this.saveState();
  }
}

export const resellerGatewayService = new ResellerGatewayService();
