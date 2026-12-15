import http from 'http';
import https from 'https';
import dns from 'dns/promises';
import net from 'net';
import tls from 'tls';
import fs from 'fs';
import path from 'path';

export interface WhmServerConfig {
  id: string;
  name: string;
  host: string;
  port: number;
  cpanelPort: number;
  webmailPort: number;
  serverIp?: string;
  nameservers: string[];
  username: string;
  apiToken: string;
  useSsl: boolean;
  verifySsl: boolean;
  isDefault: boolean;
  status: 'online' | 'untested' | 'error';
  statusMessage?: string;
  lastPingMs?: number;
  lastChecked?: string;
  cpanelVersion?: string;
  accountsCount?: number;
  defaultPackage?: string;
}

export interface WhmServerPublicInfo {
  id: string;
  name: string;
  host: string;
  port: number;
  cpanelPort: number;
  webmailPort: number;
  serverIp?: string;
  nameservers: string[];
  username: string;
  apiTokenMasked: string;
  hasApiToken: boolean;
  useSsl: boolean;
  verifySsl: boolean;
  isDefault: boolean;
  status: 'online' | 'untested' | 'error';
  statusMessage?: string;
  lastPingMs?: number;
  lastChecked?: string;
  cpanelVersion?: string;
  accountsCount?: number;
  defaultPackage?: string;
}

export type WhmSsoServiceType = 'cpaneld' | 'webmaild' | 'whostmgrd';

export interface CreateUserSessionParams {
  user?: string;
  domain?: string;
  service: WhmSsoServiceType;
  app?: string;
  serverId?: string;
}

export interface CreateUserSessionResult {
  success: boolean;
  ssoUrl?: string;
  cpSecurityToken?: string;
  session?: string;
  expiresInSeconds?: number;
  service: WhmSsoServiceType;
  username: string;
  serverHostname?: string;
  serverIp?: string;
  error?: string;
  code?: string;
}

const WHM_CONFIG_FILE_PATH = path.join(process.cwd(), '.server_whm_config.json');

function sanitizeCpanelUser(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 16);
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase().replace(/^\[|\]$/g, '');
  const version = net.isIP(clean);
  if (version === 4) return isPrivateOrReservedIpv4(clean);
  if (version === 6) {
    if (clean === '::1' || clean === '::') return true;
    if (clean.startsWith('::ffff:')) {
      return isPrivateOrReservedIpv4(clean.replace('::ffff:', ''));
    }
    if (clean.startsWith('fe80:') || clean.startsWith('fc') || clean.startsWith('fd')) return true;
  }
  return false;
}

export function validateRemoteHost(rawHost: string, rawPort?: number): { valid: boolean; cleanHost: string; error?: string } {
  const cleanHost = String(rawHost || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/[:/].*$/, '')
    .toLowerCase();

  if (!cleanHost || cleanHost.length > 253 || /[\s\\<>'"]/.test(cleanHost)) {
    return { valid: false, cleanHost: '', error: 'Invalid WHM hostname or IP format.' };
  }

  const blockedNames = ['localhost', 'metadata.google.internal', 'metadata', 'instance-data'];
  if (
    blockedNames.includes(cleanHost) ||
    cleanHost.endsWith('.local') ||
    cleanHost.endsWith('.internal') ||
    cleanHost.endsWith('.localhost')
  ) {
    return {
      valid: false,
      cleanHost,
      error: `Blocked restricted internal hostname "${cleanHost}". Use a public WHM server hostname or IP.`,
    };
  }

  if (net.isIP(cleanHost) && isPrivateOrReservedIp(cleanHost)) {
    return {
      valid: false,
      cleanHost,
      error: `Private or loopback IP "${cleanHost}" is not allowed for outbound WHM connections.`,
    };
  }

  if (rawPort !== undefined) {
    const p = Number(rawPort);
    if (!Number.isInteger(p) || p < 1 || p > 65535) {
      return { valid: false, cleanHost, error: `Invalid TCP port (${rawPort}). Must be between 1 and 65535.` };
    }
  }

  return { valid: true, cleanHost };
}

function loadInitialServers(): WhmServerConfig[] {
  const servers: WhmServerConfig[] = [];

  try {
    if (fs.existsSync(WHM_CONFIG_FILE_PATH)) {
      const raw = fs.readFileSync(WHM_CONFIG_FILE_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && item.host && item.username && item.apiToken) {
            servers.push({
              id: String(item.id || `whm-${Date.now()}`),
              name: String(item.name || `WHM Server (${item.host})`),
              host: String(item.host).trim(),
              port: Number(item.port) || 2087,
              cpanelPort: Number(item.cpanelPort) || 2083,
              webmailPort: Number(item.webmailPort) || 2096,
              serverIp: item.serverIp ? String(item.serverIp).trim() : undefined,
              nameservers: Array.isArray(item.nameservers) && item.nameservers.length > 0
                ? item.nameservers.map((n: any) => String(n).trim()).filter(Boolean)
                : [],
              username: String(item.username).trim(),
              apiToken: String(item.apiToken).trim(),
              useSsl: item.useSsl !== false,
              verifySsl: Boolean(item.verifySsl),
              isDefault: Boolean(item.isDefault),
              status: item.status === 'online' || item.status === 'error' ? item.status : 'untested',
              statusMessage: item.statusMessage,
              lastPingMs: item.lastPingMs,
              lastChecked: item.lastChecked,
              cpanelVersion: item.cpanelVersion,
              accountsCount: item.accountsCount,
              defaultPackage: item.defaultPackage,
            });
          }
        }
      }
    }
  } catch (err) {
    console.error('[cPanelService] Failed to read .server_whm_config.json:', err);
  }

  // Hydrate from environment variables if set and not already present
  const envHost = process.env.WHM_HOST?.trim();
  const envUser = process.env.WHM_USERNAME?.trim();
  const envToken = process.env.WHM_API_TOKEN?.trim();

  if (envHost && envUser && envToken) {
    const existingEnv = servers.find((s) => s.host.toLowerCase() === envHost.toLowerCase() && s.username === envUser);
    if (!existingEnv) {
      const nsList = [process.env.WHM_NS1, process.env.WHM_NS2].map((n) => n?.trim()).filter(Boolean) as string[];
      servers.unshift({
        id: 'whm-env-primary',
        name: process.env.WHM_SERVER_NAME?.trim() || `WHM Reseller (${envHost})`,
        host: envHost,
        port: Number(process.env.WHM_PORT) || 2087,
        cpanelPort: Number(process.env.WHM_CPANEL_PORT) || 2083,
        webmailPort: Number(process.env.WHM_WEBMAIL_PORT) || 2096,
        serverIp: process.env.WHM_SERVER_IP?.trim() || undefined,
        nameservers: nsList,
        username: envUser,
        apiToken: envToken,
        useSsl: process.env.WHM_USE_SSL !== 'false',
        verifySsl: process.env.WHM_VERIFY_SSL === 'true',
        isDefault: servers.length === 0 || !servers.some((s) => s.isDefault),
        status: 'untested',
      });
    }
  }

  if (servers.length > 0 && !servers.some((s) => s.isDefault)) {
    servers[0].isDefault = true;
  }

  return servers;
}

class CPanelService {
  private servers: WhmServerConfig[] = loadInitialServers();

  private persistServers() {
    try {
      fs.writeFileSync(WHM_CONFIG_FILE_PATH, JSON.stringify(this.servers, null, 2), 'utf-8');
    } catch (err) {
      console.warn('[cPanelService] Could not persist .server_whm_config.json:', err);
    }
  }

  private toPublicInfo(s: WhmServerConfig): WhmServerPublicInfo {
    const { apiToken, ...rest } = s;
    return {
      ...rest,
      hasApiToken: Boolean(apiToken && apiToken.trim().length > 0),
      apiTokenMasked: apiToken ? `${apiToken.slice(0, 4)}••••••••${apiToken.slice(-4)}` : '',
    };
  }

  public isConfigured(): boolean {
    return this.servers.some((s) => Boolean(s.host && s.username && s.apiToken));
  }

  public getServers(): WhmServerPublicInfo[] {
    return this.servers.map((s) => this.toPublicInfo(s));
  }

  public getDefaultServerRaw(serverId?: string): WhmServerConfig | undefined {
    if (serverId) {
      const match = this.servers.find((s) => s.id === serverId);
      if (match) return match;
    }
    return this.servers.find((s) => s.isDefault) || this.servers[0];
  }

  public getPublicConfig() {
    const def = this.getDefaultServerRaw();
    return {
      isConfigured: Boolean(def && def.host && def.username && def.apiToken),
      server: def ? this.toPublicInfo(def) : null,
      hostname: def?.host || '',
      serverIp: def?.serverIp || '',
      cpanelPort: def?.cpanelPort || 2083,
      webmailPort: def?.webmailPort || 2096,
      nameservers: def?.nameservers || [],
    };
  }

  public saveServer(input: {
    id?: string;
    name?: string;
    host: string;
    port?: number;
    cpanelPort?: number;
    webmailPort?: number;
    serverIp?: string;
    nameservers?: string[];
    username: string;
    apiToken?: string;
    useSsl?: boolean;
    verifySsl?: boolean;
    isDefault?: boolean;
    defaultPackage?: string;
  }): { success: boolean; server?: WhmServerPublicInfo; error?: string } {
    const hostCheck = validateRemoteHost(input.host, input.port);
    if (!hostCheck.valid) {
      return {
        success: false,
        server: undefined,
        error: hostCheck.error || 'Invalid WHM hostname or IP.',
      };
    }

    const cleanHost = hostCheck.cleanHost;
    const cleanUsername = String(input.username || '').trim();
    const rawToken = String(input.apiToken || '').trim();

    const serverId = input.id || `whm-${Date.now()}`;
    const existingIdx = this.servers.findIndex((s) => s.id === serverId);
    const existing = existingIdx >= 0 ? this.servers[existingIdx] : undefined;

    // Preserve stored token if admin edits non-secret fields with masked placeholder or empty token
    const isMaskedPlaceholder = rawToken.includes('••••');
    const resolvedToken = (!rawToken || isMaskedPlaceholder) && existing ? existing.apiToken : rawToken;

    if (!cleanHost || !cleanUsername || !resolvedToken) {
      return {
        success: false,
        error: 'WHM Hostname/IP, WHM Username, and WHM API Token are all required.',
      };
    }

    const nsClean = Array.isArray(input.nameservers)
      ? input.nameservers.map((n) => String(n).trim()).filter(Boolean)
      : existing?.nameservers || [];

    const makeDefault = input.isDefault !== undefined ? Boolean(input.isDefault) : this.servers.length === 0 || Boolean(existing?.isDefault);
    if (makeDefault) {
      this.servers.forEach((s) => {
        s.isDefault = false;
      });
    }

    const updated: WhmServerConfig = {
      id: serverId,
      name: String(input.name || existing?.name || `WHM Reseller (${cleanHost})`).trim(),
      host: cleanHost,
      port: Number(input.port) || existing?.port || 2087,
      cpanelPort: Number(input.cpanelPort) || existing?.cpanelPort || 2083,
      webmailPort: Number(input.webmailPort) || existing?.webmailPort || 2096,
      serverIp: input.serverIp !== undefined ? String(input.serverIp).trim() || undefined : existing?.serverIp,
      nameservers: nsClean,
      username: cleanUsername,
      apiToken: resolvedToken,
      useSsl: input.useSsl !== undefined ? Boolean(input.useSsl) : existing?.useSsl ?? true,
      verifySsl: input.verifySsl !== undefined ? Boolean(input.verifySsl) : existing?.verifySsl ?? false,
      isDefault: makeDefault,
      status: existing?.status || 'untested',
      statusMessage: existing?.statusMessage,
      lastPingMs: existing?.lastPingMs,
      lastChecked: existing?.lastChecked,
      cpanelVersion: existing?.cpanelVersion,
      accountsCount: existing?.accountsCount,
      defaultPackage: input.defaultPackage !== undefined ? String(input.defaultPackage).trim() || undefined : existing?.defaultPackage,
    };

    if (existingIdx >= 0) {
      this.servers[existingIdx] = updated;
    } else {
      this.servers.push(updated);
    }

    this.persistServers();
    return { success: true, server: this.toPublicInfo(updated) };
  }

  public deleteServer(id: string): boolean {
    const before = this.servers.length;
    this.servers = this.servers.filter((s) => s.id !== id);
    if (this.servers.length > 0 && !this.servers.some((s) => s.isDefault)) {
      this.servers[0].isDefault = true;
    }
    if (this.servers.length !== before) {
      this.persistServers();
      return true;
    }
    return false;
  }

  /**
   * Resolves a server config from stored servers OR explicit override fields passed during admin connection testing.
   */
  private resolveServerForCall(override?: Partial<WhmServerConfig> & { serverId?: string }): WhmServerConfig | null {
    const stored = this.getDefaultServerRaw(override?.serverId || override?.id);
    if (override?.host && override?.username) {
      const rawTok = String(override.apiToken || '').trim();
      const token = (!rawTok || rawTok.includes('••••')) && stored ? stored.apiToken : rawTok;
      if (!token) return null;
      return {
        id: override.id || stored?.id || 'ad-hoc',
        name: override.name || stored?.name || `WHM (${override.host})`,
        host: String(override.host).trim().replace(/^https?:\/\//i, '').replace(/[:/].*$/, ''),
        port: Number(override.port) || stored?.port || 2087,
        cpanelPort: Number(override.cpanelPort) || stored?.cpanelPort || 2083,
        webmailPort: Number(override.webmailPort) || stored?.webmailPort || 2096,
        serverIp: override.serverIp || stored?.serverIp,
        nameservers: override.nameservers || stored?.nameservers || [],
        username: String(override.username).trim(),
        apiToken: token,
        useSsl: override.useSsl !== undefined ? Boolean(override.useSsl) : stored?.useSsl ?? true,
        verifySsl: override.verifySsl !== undefined ? Boolean(override.verifySsl) : stored?.verifySsl ?? false,
        isDefault: true,
        status: 'untested',
      };
    }
    return stored || null;
  }

  /**
   * Low-level authentic WHM JSON API v1 HTTP/HTTPS caller with SSRF check and transient retry.
   */
  public async callWhmApi(
    server: WhmServerConfig,
    command: string,
    params: Record<string, string | number | boolean | undefined> = {}
  ): Promise<{ ok: boolean; statusCode: number; latencyMs: number; json: any; error?: string }> {
    const hostCheck = validateRemoteHost(server.host, server.port || (server.useSsl ? 2087 : 2086));
    if (!hostCheck.valid) {
      return {
        ok: false,
        statusCode: 0,
        latencyMs: 0,
        json: null,
        error: hostCheck.error || 'Blocked invalid WHM hostname.',
      };
    }

    const first = await this.callWhmApiOnce(server, command, params);
    if (first.ok || first.statusCode !== 0) {
      return first;
    }

    // One fast retry for transient network glitches (timeouts / ECONNRESET / EAI_AGAIN)
    await new Promise((r) => setTimeout(r, 350));
    return this.callWhmApiOnce(server, command, params);
  }

  private callWhmApiOnce(
    server: WhmServerConfig,
    command: string,
    params: Record<string, string | number | boolean | undefined> = {}
  ): Promise<{ ok: boolean; statusCode: number; latencyMs: number; json: any; error?: string }> {
    return new Promise((resolve) => {
      const startTime = Date.now();
      const query = new URLSearchParams();
      query.set('api.version', '1');
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && String(v) !== '') {
          query.set(k, String(v));
        }
      }

      const apiPath = `/json-api/${encodeURIComponent(command)}?${query.toString()}`;
      const lib = server.useSsl ? https : http;

      const options: https.RequestOptions = {
        hostname: server.host,
        port: server.port || (server.useSsl ? 2087 : 2086),
        path: apiPath,
        method: 'GET',
        timeout: 15000,
        headers: {
          Authorization: `whm ${server.username}:${server.apiToken}`,
          Accept: 'application/json',
          'User-Agent': 'ApexDomain-WHM-Integration/3.0',
        },
        ...(server.useSsl ? { rejectUnauthorized: Boolean(server.verifySsl) } : {}),
      };

      const req = lib.request(options, (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
        res.on('end', () => {
          const latencyMs = Date.now() - startTime;
          const rawBody = Buffer.concat(chunks).toString('utf-8');
          const statusCode = res.statusCode || 0;

          let parsed: any = null;
          try {
            parsed = JSON.parse(rawBody);
          } catch {
            parsed = null;
          }

          if (statusCode === 401 || statusCode === 403) {
            return resolve({
              ok: false,
              statusCode,
              latencyMs,
              json: parsed,
              error: `WHM authentication rejected (HTTP ${statusCode}). Verify your WHM username "${server.username}" and API token ACL privileges.`,
            });
          }

          if (statusCode < 200 || statusCode >= 300 || !parsed) {
            return resolve({
              ok: false,
              statusCode,
              latencyMs,
              json: parsed,
              error: parsed?.metadata?.reason || parsed?.cpanelresult?.error || `WHM returned HTTP ${statusCode} with non-JSON or error payload.`,
            });
          }

          // Check WHM API v1 metadata.result
          const metaResult = parsed?.metadata?.result;
          if (metaResult === 0 || metaResult === '0') {
            return resolve({
              ok: false,
              statusCode,
              latencyMs,
              json: parsed,
              error: parsed?.metadata?.reason || `WHM command "${command}" failed.`,
            });
          }

          // Legacy fallback style result
          if (Array.isArray(parsed?.result) && parsed.result[0]?.status === 0) {
            return resolve({
              ok: false,
              statusCode,
              latencyMs,
              json: parsed,
              error: parsed.result[0]?.statusmsg || `WHM command "${command}" returned failure.`,
            });
          }

          return resolve({
            ok: true,
            statusCode,
            latencyMs,
            json: parsed,
          });
        });
      });

      req.on('timeout', () => {
        req.destroy(new Error(`Connection to WHM host ${server.host}:${server.port} timed out after 15s.`));
      });

      req.on('error', (err: any) => {
        const latencyMs = Date.now() - startTime;
        let friendly = err?.message || 'Unable to connect to WHM server.';
        if (err?.code === 'ENOTFOUND') {
          friendly = `DNS lookup failed for "${server.host}". Verify your WHM server hostname or IP address.`;
        } else if (err?.code === 'ECONNREFUSED') {
          friendly = `Connection refused on ${server.host}:${server.port}. Ensure WHM port ${server.port} is open and reachable.`;
        } else if (err?.code === 'CERT_HAS_EXPIRED' || err?.code === 'DEPTH_ZERO_SELF_SIGNED_CERT' || err?.code === 'ERR_TLS_CERT_ALTNAME_INVALID') {
          friendly = `SSL certificate validation failed for ${server.host}:${server.port} (${err.code}). You may disable Strict TLS Verification if using a server IP or shared hostname.`;
        }
        resolve({
          ok: false,
          statusCode: 0,
          latencyMs,
          json: null,
          error: friendly,
        });
      });

      req.end();
    });
  }

  public async testConnection(override?: Partial<WhmServerConfig> & { serverId?: string }) {
    const server = this.resolveServerForCall(override);
    if (!server) {
      return {
        success: false,
        code: 'WHM_NOT_CONFIGURED',
        status: 'error' as const,
        latencyMs: 0,
        version: '',
        error: 'No WHM/cPanel server credentials configured. Enter your WHM Host, Username, and API Token first.',
      };
    }

    const versionRes = await this.callWhmApi(server, 'version');
    if (!versionRes.ok) {
      // Update persisted server status if this matches a stored server
      const stored = this.servers.find((s) => s.id === server.id);
      if (stored) {
        stored.status = 'error';
        stored.statusMessage = versionRes.error;
        stored.lastPingMs = versionRes.latencyMs;
        stored.lastChecked = new Date().toISOString();
        this.persistServers();
      }
      return {
        success: false,
        status: 'error' as const,
        latencyMs: versionRes.latencyMs,
        version: '',
        hostname: server.host,
        error: versionRes.error || 'WHM connection failed.',
      };
    }

    const versionStr = versionRes.json?.data?.version || versionRes.json?.version || 'Connected (WHM API v1)';

    // Optionally check accounts count & packages count cleanly
    let accountsCount: number | undefined;
    let packagesCount: number | undefined;
    const [acctsRes, pkgsRes] = await Promise.all([
      this.callWhmApi(server, 'listaccts'),
      this.callWhmApi(server, 'listpkgs'),
    ]);

    if (acctsRes.ok && Array.isArray(acctsRes.json?.data?.acct)) {
      accountsCount = acctsRes.json.data.acct.length;
    }
    if (pkgsRes.ok && Array.isArray(pkgsRes.json?.data?.pkg)) {
      packagesCount = pkgsRes.json.data.pkg.length;
    }

    const stored = this.servers.find((s) => s.id === server.id);
    if (stored) {
      stored.status = 'online';
      stored.statusMessage = `Connected • cPanel/WHM ${versionStr}`;
      stored.lastPingMs = versionRes.latencyMs;
      stored.lastChecked = new Date().toISOString();
      stored.cpanelVersion = String(versionStr);
      if (accountsCount !== undefined) stored.accountsCount = accountsCount;
      this.persistServers();
    }

    return {
      success: true,
      status: 'online' as const,
      latencyMs: versionRes.latencyMs,
      version: String(versionStr),
      hostname: server.host,
      accountsCount,
      packagesCount,
      serverTime: new Date().toISOString(),
      rawResponse: versionRes.json,
    };
  }

  public async listAccounts(search?: string, serverId?: string) {
    const server = this.resolveServerForCall({ serverId });
    if (!server) {
      return {
        success: false,
        code: 'WHM_NOT_CONFIGURED',
        error: 'WHM server is not configured yet. Connect your WHM reseller server in Admin > cPanel & WHM Engine API.',
        accounts: [],
      };
    }

    const params: Record<string, string> = {};
    if (search && search.trim()) {
      params.search = search.trim();
      params.searchtype = search.includes('.') ? 'domain' : 'user';
    }

    const res = await this.callWhmApi(server, 'listaccts', params);
    if (!res.ok) {
      return {
        success: false,
        error: res.error || 'Failed to fetch accounts from WHM.',
        accounts: [],
      };
    }

    const acct = Array.isArray(res.json?.data?.acct) ? res.json.data.acct : [];
    const stored = this.servers.find((s) => s.id === server.id);
    if (stored && !search) {
      stored.accountsCount = acct.length;
      stored.status = 'online';
      stored.lastChecked = new Date().toISOString();
      this.persistServers();
    }

    return {
      success: true,
      status: 1,
      metadata: res.json?.metadata,
      data: { acct },
      accounts: acct,
    };
  }

  public async listPackages(serverId?: string) {
    const server = this.resolveServerForCall({ serverId });
    if (!server) {
      return {
        success: false,
        code: 'WHM_NOT_CONFIGURED',
        error: 'WHM server is not configured yet.',
        packages: [],
      };
    }

    const res = await this.callWhmApi(server, 'listpkgs');
    if (!res.ok) {
      return {
        success: false,
        error: res.error || 'Failed to list WHM hosting packages.',
        packages: [],
      };
    }

    const pkg = Array.isArray(res.json?.data?.pkg) ? res.json.data.pkg : [];
    return {
      success: true,
      packages: pkg,
      data: { pkg },
    };
  }

  public async getAccountSummary(cpanelUser: string, serverId?: string) {
    const cleanUser = sanitizeCpanelUser(cpanelUser);
    if (!cleanUser) {
      return { success: false, error: 'Valid cPanel username is required.' };
    }
    const server = this.resolveServerForCall({ serverId });
    if (!server) {
      return { success: false, code: 'WHM_NOT_CONFIGURED', error: 'WHM server is not configured yet.' };
    }

    const res = await this.callWhmApi(server, 'accountsummary', { user: cleanUser });
    if (!res.ok) {
      return { success: false, error: res.error || `Unable to retrieve summary for ${cleanUser}.` };
    }

    const acct = Array.isArray(res.json?.data?.acct) ? res.json.data.acct[0] : res.json?.data?.acct;
    return {
      success: true,
      account: acct || null,
      serverHostname: server.host,
      serverIp: server.serverIp || acct?.ip || '',
      nameservers: server.nameservers,
    };
  }

  /**
   * Authentic WHM `create_user_session` Single Sign-On token & launch URL generator.
   * Returns a single-use authenticated URL directly on the real cPanel / Webmail / WHM server
   * so clients enter cPanel or Webmail with zero credential prompt.
   */
  public async createUserSession(params: CreateUserSessionParams): Promise<CreateUserSessionResult> {
    let cleanUser = sanitizeCpanelUser(params.user || '');
    const service: WhmSsoServiceType = params.service || 'cpaneld';
    const cleanDomain = String(params.domain || '').trim().toLowerCase();

    const server = this.resolveServerForCall({ serverId: params.serverId });
    if (!server) {
      return {
        success: false,
        service,
        username: cleanUser,
        code: 'WHM_NOT_CONFIGURED',
        error: 'WHM/cPanel server is not connected yet. An administrator must save the WHM server host, username, and API token first.',
      };
    }

    // If cpanelUser is missing on the local service record, resolve it live from WHM by domain
    if (!cleanUser && cleanDomain) {
      const lookupRes = await this.callWhmApi(server, 'listaccts', {
        search: cleanDomain,
        searchtype: 'domain',
      });
      if (lookupRes.ok && Array.isArray(lookupRes.json?.data?.acct) && lookupRes.json.data.acct.length > 0) {
        const exactAcct =
          lookupRes.json.data.acct.find((a: any) => String(a?.domain || '').toLowerCase() === cleanDomain) ||
          lookupRes.json.data.acct[0];
        cleanUser = sanitizeCpanelUser(exactAcct?.user || '');
      }
    }

    if (!cleanUser) {
      return {
        success: false,
        service,
        username: '',
        code: 'INVALID_CPANEL_USER',
        error: 'This hosting service does not have a valid linked cPanel username yet. Please ask Admin to link or provision the cPanel username.',
      };
    }

    const whmParams: Record<string, string> = {
      user: cleanUser,
      service,
    };
    if (params.app && params.app.trim()) {
      whmParams.app = params.app.trim();
    }

    const res = await this.callWhmApi(server, 'create_user_session', whmParams);
    if (!res.ok) {
      return {
        success: false,
        service,
        username: cleanUser,
        serverHostname: server.host,
        serverIp: server.serverIp,
        code: 'WHM_SSO_FAILED',
        error: res.error || `WHM rejected SSO session creation for "${cleanUser}" (${service}).`,
      };
    }

    const ssoData = res.json?.data || {};
    const ssoUrl = ssoData.url;
    if (!ssoUrl || typeof ssoUrl !== 'string') {
      return {
        success: false,
        service,
        username: cleanUser,
        serverHostname: server.host,
        code: 'WHM_SSO_URL_MISSING',
        error: 'WHM responded successfully but did not return a login session URL.',
      };
    }

    return {
      success: true,
      ssoUrl,
      cpSecurityToken: ssoData.cp_security_token || '',
      session: ssoData.session || '',
      expiresInSeconds: 900,
      service,
      username: cleanUser,
      serverHostname: server.host,
      serverIp: server.serverIp,
    };
  }

  public async createAccount(params: {
    domain: string;
    username: string;
    password?: string;
    plan?: string;
    contactemail?: string;
    serverId?: string;
  }) {
    const cleanDomain = String(params.domain || '').trim().toLowerCase();
    const cleanUser = sanitizeCpanelUser(params.username);
    if (!cleanDomain || !cleanUser) {
      return { success: false, error: 'Valid domain and cPanel username are required.' };
    }

    const server = this.resolveServerForCall({ serverId: params.serverId });
    if (!server) {
      return {
        success: false,
        code: 'WHM_NOT_CONFIGURED',
        error: 'WHM server is not configured. Connect your WHM reseller server first.',
      };
    }

    const password = params.password || `Vika#${Math.random().toString(36).slice(2, 8)}!${Math.floor(100 + Math.random() * 900)}`;
    const plan = params.plan || server.defaultPackage || 'default';

    const res = await this.callWhmApi(server, 'createacct', {
      username: cleanUser,
      domain: cleanDomain,
      password,
      plan,
      contactemail: params.contactemail || `admin@${cleanDomain}`,
      useregns: 1,
    });

    if (!res.ok) {
      return {
        success: false,
        error: res.error || 'WHM createacct failed.',
        rawResponse: res.json,
      };
    }

    return {
      success: true,
      username: cleanUser,
      domain: cleanDomain,
      password,
      plan,
      cpanelUrl: `https://${server.host}:${server.cpanelPort || 2083}`,
      webmailUrl: `https://${server.host}:${server.webmailPort || 2096}`,
      serverIp: res.json?.data?.ip || server.serverIp || '',
      nameservers: server.nameservers,
      data: res.json?.data,
      metadata: res.json?.metadata,
    };
  }

  public async suspendAccount(user: string, reason = 'Administrative suspension', serverId?: string) {
    const cleanUser = sanitizeCpanelUser(user);
    if (!cleanUser) return { success: false, error: 'Username is required.' };
    const server = this.resolveServerForCall({ serverId });
    if (!server) return { success: false, code: 'WHM_NOT_CONFIGURED', error: 'WHM server is not configured.' };

    const res = await this.callWhmApi(server, 'suspendacct', { user: cleanUser, reason });
    if (!res.ok) return { success: false, error: res.error || 'WHM suspendacct failed.' };
    return { success: true, status: 1, statusmsg: res.json?.metadata?.reason || `Account ${cleanUser} suspended.` };
  }

  public async unsuspendAccount(user: string, serverId?: string) {
    const cleanUser = sanitizeCpanelUser(user);
    if (!cleanUser) return { success: false, error: 'Username is required.' };
    const server = this.resolveServerForCall({ serverId });
    if (!server) return { success: false, code: 'WHM_NOT_CONFIGURED', error: 'WHM server is not configured.' };

    const res = await this.callWhmApi(server, 'unsuspendacct', { user: cleanUser });
    if (!res.ok) return { success: false, error: res.error || 'WHM unsuspendacct failed.' };
    return { success: true, status: 1, statusmsg: res.json?.metadata?.reason || `Account ${cleanUser} unsuspended.` };
  }

  public async changePackage(user: string, pkg: string, serverId?: string) {
    const cleanUser = sanitizeCpanelUser(user);
    if (!cleanUser || !pkg) return { success: false, error: 'Username and WHM package name are required.' };
    const server = this.resolveServerForCall({ serverId });
    if (!server) return { success: false, code: 'WHM_NOT_CONFIGURED', error: 'WHM server is not configured.' };

    const res = await this.callWhmApi(server, 'changepackage', { user: cleanUser, pkg });
    if (!res.ok) return { success: false, error: res.error || 'WHM changepackage failed.' };
    return { success: true, status: 1, data: { user: cleanUser, pkg, statusmsg: res.json?.metadata?.reason || `Switched ${cleanUser} to ${pkg}.` } };
  }

  public async changePassword(user: string, password: string, serverId?: string) {
    const cleanUser = sanitizeCpanelUser(user);
    if (!cleanUser || !password) return { success: false, error: 'Username and new password are required.' };
    const server = this.resolveServerForCall({ serverId });
    if (!server) return { success: false, code: 'WHM_NOT_CONFIGURED', error: 'WHM server is not configured.' };

    const res = await this.callWhmApi(server, 'passwd', { user: cleanUser, password, enabledigest: 0 });
    if (!res.ok) return { success: false, error: res.error || 'WHM passwd failed.' };
    return { success: true, status: 1, message: `cPanel password updated on ${server.host} for user ${cleanUser}.` };
  }

  public async terminateAccount(user: string, keepdns = 0, serverId?: string) {
    const cleanUser = sanitizeCpanelUser(user);
    if (!cleanUser) return { success: false, error: 'Username is required.' };
    const server = this.resolveServerForCall({ serverId });
    if (!server) return { success: false, code: 'WHM_NOT_CONFIGURED', error: 'WHM server is not configured.' };

    const res = await this.callWhmApi(server, 'removeacct', { user: cleanUser, keepdns: keepdns ? 1 : 0 });
    if (!res.ok) return { success: false, error: res.error || 'WHM removeacct failed.' };
    return { success: true, status: 1, data: { user: cleanUser, statusmsg: res.json?.metadata?.reason || `Account ${cleanUser} terminated.` } };
  }

  public async executeUapi(cpanelUser: string, module: string, func: string, params: Record<string, any> = {}, serverId?: string) {
    const cleanUser = sanitizeCpanelUser(cpanelUser);
    if (!cleanUser || !module || !func) {
      return { success: false, status: 0, error: 'cpanelUser, module, and function are required for UAPI.' };
    }
    const server = this.resolveServerForCall({ serverId });
    if (!server) {
      return { success: false, status: 0, code: 'WHM_NOT_CONFIGURED', error: 'WHM server is not configured.' };
    }

    const uapiArgs: Record<string, any> = {
      'cpanel.user': cleanUser,
      'cpanel.module': module,
      'cpanel.function': func,
    };
    for (const [k, v] of Object.entries(params || {})) {
      if (v !== undefined && v !== null) {
        uapiArgs[k] = String(v);
      }
    }

    const res = await this.callWhmApi(server, 'uapi_cpanel', uapiArgs);
    if (!res.ok) {
      return { success: false, status: 0, error: res.error || 'UAPI execution failed.', rawResponse: res.json };
    }
    return {
      success: true,
      status: 1,
      data: res.json?.result?.data ?? res.json?.data ?? res.json,
      metadata: res.json?.metadata,
      rawResponse: res.json,
    };
  }

  /**
   * Verifies whether an existing cPanel account/domain belongs to the requesting client email
   * (used for RBAC ownership enforcement on non-admin requests).
   */
  public async verifyAccountOwnership(params: {
    cpanelUser?: string;
    domain?: string;
    serverId?: string;
    expectedEmail: string;
  }): Promise<{ configured: boolean; found: boolean; authorized: boolean; ownerEmail?: string; resolvedUser?: string }> {
    const server = this.resolveServerForCall({ serverId: params.serverId });
    if (!server) {
      return { configured: false, found: false, authorized: true };
    }

    const expected = String(params.expectedEmail || '').trim().toLowerCase();
    const cleanUser = sanitizeCpanelUser(params.cpanelUser || '');
    const cleanDomain = String(params.domain || '').trim().toLowerCase();

    let acct: any = null;
    if (cleanUser) {
      const sum = await this.callWhmApi(server, 'accountsummary', { user: cleanUser });
      if (sum.ok) {
        acct = Array.isArray(sum.json?.data?.acct) ? sum.json.data.acct[0] : sum.json?.data?.acct;
      }
    } else if (cleanDomain) {
      const list = await this.callWhmApi(server, 'listaccts', { search: cleanDomain, searchtype: 'domain' });
      if (list.ok && Array.isArray(list.json?.data?.acct) && list.json.data.acct.length > 0) {
        acct = list.json.data.acct.find((a: any) => String(a?.domain || '').toLowerCase() === cleanDomain) || list.json.data.acct[0];
      }
    }

    if (!acct) {
      return { configured: true, found: false, authorized: false };
    }

    const acctEmail = String(acct.email || '').trim().toLowerCase();
    const acctDomain = String(acct.domain || '').trim().toLowerCase();
    // Authorize if contact email matches user email, OR if account uses generic fallback admin@<domain> for the requested domain
    const authorized =
      acctEmail === expected ||
      (Boolean(cleanDomain) && acctDomain === cleanDomain && (!acctEmail || acctEmail === `admin@${acctDomain}`));

    return {
      configured: true,
      found: true,
      authorized,
      ownerEmail: acctEmail || undefined,
      resolvedUser: sanitizeCpanelUser(acct.user || cleanUser),
    };
  }

  private checkTcpPort(host: string, port: number, timeoutMs = 3500): Promise<{ open: boolean; latencyMs: number; error?: string }> {
    return new Promise((resolve) => {
      const start = Date.now();
      const socket = net.createConnection({ host, port, timeout: timeoutMs });
      socket.once('connect', () => {
        const latencyMs = Date.now() - start;
        socket.destroy();
        resolve({ open: true, latencyMs });
      });
      socket.once('timeout', () => {
        socket.destroy();
        resolve({ open: false, latencyMs: Date.now() - start, error: `TCP timeout after ${timeoutMs}ms` });
      });
      socket.once('error', (err: any) => {
        socket.destroy();
        resolve({ open: false, latencyMs: Date.now() - start, error: err?.code || err?.message || 'TCP unreachable' });
      });
    });
  }

  private checkTlsCertificate(
    host: string,
    port: number,
    verifySsl: boolean
  ): Promise<{ valid: boolean; issuer?: string; subject?: string; validTo?: string; daysRemaining?: number; selfSigned?: boolean; error?: string }> {
    return new Promise((resolve) => {
      const socket = tls.connect(
        {
          host,
          port,
          servername: net.isIP(host) ? undefined : host,
          rejectUnauthorized: verifySsl,
          timeout: 4500,
        },
        () => {
          try {
            const cert = socket.getPeerCertificate();
            const authorized = socket.authorized;
            socket.end();
            if (!cert || Object.keys(cert).length === 0) {
              resolve({ valid: false, error: 'No peer TLS certificate presented.' });
              return;
            }
            const validTo = cert.valid_to;
            const daysRemaining = validTo ? Math.floor((new Date(validTo).getTime() - Date.now()) / 86400000) : undefined;
            const rawIssuer = cert.issuer ? (cert.issuer.O || cert.issuer.CN) : undefined;
            const issuer = Array.isArray(rawIssuer) ? String(rawIssuer[0] || 'Unknown Issuer') : String(rawIssuer || 'Unknown Issuer');
            const rawSubject = cert.subject ? cert.subject.CN : undefined;
            const subject = Array.isArray(rawSubject) ? String(rawSubject[0] || host) : String(rawSubject || host);
            const selfSigned = JSON.stringify(cert.issuer) === JSON.stringify(cert.subject);
            resolve({
              valid: Boolean(authorized || !selfSigned) && (daysRemaining === undefined || daysRemaining > 0),
              issuer,
              subject,
              validTo,
              daysRemaining,
              selfSigned,
            });
          } catch (err: any) {
            socket.destroy();
            resolve({ valid: false, error: err?.message || 'TLS inspection failed' });
          }
        }
      );
      socket.once('timeout', () => {
        socket.destroy();
        resolve({ valid: false, error: 'TLS handshake timed out' });
      });
      socket.once('error', (err: any) => {
        socket.destroy();
        resolve({ valid: false, error: err?.code || err?.message || 'TLS connection error' });
      });
    });
  }

  /**
   * Deep WHM / DNS / TCP / TLS pre-flight diagnostics with actionable hardening recommendations.
   */
  public async runDiagnostics(override?: Partial<WhmServerConfig> & { serverId?: string }) {
    const server = this.resolveServerForCall(override);
    if (!server) {
      return {
        success: false,
        code: 'WHM_NOT_CONFIGURED',
        error: 'No WHM server configured yet. Save WHM credentials first.',
      };
    }

    const hostCheck = validateRemoteHost(server.host, server.port);
    if (!hostCheck.valid) {
      return {
        success: false,
        code: 'INVALID_HOST',
        error: hostCheck.error,
      };
    }

    const recommendations: string[] = [];

    // 1. DNS Resolution Check
    let dnsResult: { ok: boolean; addresses: string[]; blockedPrivate?: boolean; error?: string } = {
      ok: false,
      addresses: [],
    };
    try {
      if (net.isIP(server.host)) {
        dnsResult = { ok: true, addresses: [server.host], blockedPrivate: isPrivateOrReservedIp(server.host) };
      } else {
        const lookup = await dns.lookup(server.host, { all: true });
        const addrs = lookup.map((l) => l.address);
        const hasPrivate = addrs.some((ip) => isPrivateOrReservedIp(ip));
        dnsResult = { ok: addrs.length > 0 && !hasPrivate, addresses: addrs, blockedPrivate: hasPrivate };
        if (hasPrivate) {
          return {
            success: false,
            code: 'SSRF_BLOCKED_DNS',
            error: `Hostname "${server.host}" resolved to private/reserved IP (${addrs.join(', ')}).`,
            dns: dnsResult,
          };
        }
      }
    } catch (err: any) {
      dnsResult = { ok: false, addresses: [], error: err?.code || err?.message || 'DNS resolution failed' };
      recommendations.push('Verify A-record DNS propagation for your WHM server hostname.');
    }

    // 2. TCP Ports (WHM, cPanel, Webmail) & TLS Certificate inspection in parallel
    const whmPort = server.port || (server.useSsl ? 2087 : 2086);
    const cpanelPort = server.cpanelPort || 2083;
    const webmailPort = server.webmailPort || 2096;

    const [whmTcp, cpanelTcp, webmailTcp, tlsInfo, versionRes, acctsRes, pkgsRes] = await Promise.all([
      this.checkTcpPort(server.host, whmPort),
      this.checkTcpPort(server.host, cpanelPort),
      this.checkTcpPort(server.host, webmailPort),
      server.useSsl ? this.checkTlsCertificate(server.host, whmPort, Boolean(server.verifySsl)) : Promise.resolve(null),
      this.callWhmApi(server, 'version'),
      this.callWhmApi(server, 'listaccts'),
      this.callWhmApi(server, 'listpkgs'),
    ]);

    if (!whmTcp.open) {
      recommendations.push(`Open inbound TCP port ${whmPort} on your server firewall (CSF/iptables) for WHM JSON API access.`);
    }
    if (!cpanelTcp.open || !webmailTcp.open) {
      recommendations.push(`Ensure client SSO ports ${cpanelPort} (cPanel) and ${webmailPort} (Webmail) are open for browser handshakes.`);
    }
    if (!server.useSsl) {
      recommendations.push('Switch WHM connection to HTTPS SSL (Port 2087) immediately so API tokens are never transmitted in plaintext.');
    }
    if (server.useSsl && !server.verifySsl) {
      recommendations.push('Enable Strict TLS Certificate Verification once connected via your AutoSSL-backed hostname instead of raw IP.');
    }
    if (tlsInfo?.selfSigned) {
      recommendations.push('WHM presented a self-signed certificate; run AutoSSL (/usr/local/cpanel/bin/checkallsslcerts) on WHM hostname.');
    } else if (tlsInfo?.daysRemaining !== undefined && tlsInfo.daysRemaining < 21) {
      recommendations.push(`WHM TLS certificate expires in ${tlsInfo.daysRemaining} days — renew AutoSSL/Sectigo certificate soon.`);
    }
    if (!acctsRes.ok) {
      recommendations.push('Grant "list-accts" ACL to your WHM API Token in WHM > Development > Manage API Tokens.');
    }
    if (!pkgsRes.ok) {
      recommendations.push('Grant "list-pkgs" ACL so reseller hosting plans synchronize cleanly with billing.');
    }
    if (!server.nameservers || server.nameservers.length < 2) {
      recommendations.push('Configure at least two branded nameservers (ns1/ns2) in WHM server settings for automated DNS provisioning.');
    }

    // Database & Cluster Hardening baseline recommendations
    recommendations.push('Keep MySQL/MariaDB bound to 127.0.0.1 and isolate remote DB access per-IP in WHM > Additional MySQL Access Hosts.');
    recommendations.push('Schedule compressed offsite incremental backups (S3/Wasabi/SFTP) + rotate WHM API tokens every 90 days.');

    return {
      success: Boolean(dnsResult.ok && whmTcp.open && versionRes.ok),
      hostname: server.host,
      testedAt: new Date().toISOString(),
      dns: dnsResult,
      ports: {
        whm: { port: whmPort, ...whmTcp },
        cpanel: { port: cpanelPort, ...cpanelTcp },
        webmail: { port: webmailPort, ...webmailTcp },
      },
      tls: tlsInfo,
      whmApi: {
        ok: versionRes.ok,
        latencyMs: versionRes.latencyMs,
        version: versionRes.json?.data?.version || versionRes.json?.version || '',
        listacctsOk: acctsRes.ok,
        accountsCount: Array.isArray(acctsRes.json?.data?.acct) ? acctsRes.json.data.acct.length : undefined,
        listpkgsOk: pkgsRes.ok,
        packagesCount: Array.isArray(pkgsRes.json?.data?.pkg) ? pkgsRes.json.data.pkg.length : undefined,
        error: versionRes.error || undefined,
      },
      recommendations,
    };
  }

  /**
   * Fetches live disk quota, bandwidth, MySQL databases, Email inboxes, and SSL status for a client's cPanel account.
   */
  public async getClientTelemetry(params: { user?: string; domain?: string; serverId?: string }) {
    let cleanUser = sanitizeCpanelUser(params.user || '');
    const cleanDomain = String(params.domain || '').trim().toLowerCase();
    const server = this.resolveServerForCall({ serverId: params.serverId });

    if (!server) {
      return {
        success: false,
        code: 'WHM_NOT_CONFIGURED',
        error: 'WHM server is not connected yet.',
      };
    }

    if (!cleanUser && cleanDomain) {
      const lookup = await this.callWhmApi(server, 'listaccts', { search: cleanDomain, searchtype: 'domain' });
      if (lookup.ok && Array.isArray(lookup.json?.data?.acct) && lookup.json.data.acct.length > 0) {
        const match =
          lookup.json.data.acct.find((a: any) => String(a?.domain || '').toLowerCase() === cleanDomain) ||
          lookup.json.data.acct[0];
        cleanUser = sanitizeCpanelUser(match?.user || '');
      }
    }

    if (!cleanUser) {
      return {
        success: false,
        code: 'INVALID_CPANEL_USER',
        error: 'No valid cPanel username linked to this service yet.',
      };
    }

    const [summaryRes, quotaRes, mysqlRes, emailRes, sslRes] = await Promise.allSettled([
      this.callWhmApi(server, 'accountsummary', { user: cleanUser }),
      this.executeUapi(cleanUser, 'Quota', 'get_quota_info', {}, server.id),
      this.executeUapi(cleanUser, 'Mysql', 'list_databases', {}, server.id),
      this.executeUapi(cleanUser, 'Email', 'list_pops', {}, server.id),
      this.executeUapi(cleanUser, 'SSL', 'installed_hosts', {}, server.id),
    ]);

    const summaryOk = summaryRes.status === 'fulfilled' && summaryRes.value.ok;
    const acctRaw = summaryOk
      ? Array.isArray(summaryRes.value.json?.data?.acct)
        ? summaryRes.value.json.data.acct[0]
        : summaryRes.value.json?.data?.acct
      : null;

    if (!acctRaw && !(quotaRes.status === 'fulfilled' && quotaRes.value.success)) {
      return {
        success: false,
        error:
          (summaryRes.status === 'fulfilled' && summaryRes.value.error) ||
          `Unable to query live telemetry for cPanel user "${cleanUser}".`,
      };
    }

    const quotaData = quotaRes.status === 'fulfilled' && quotaRes.value.success ? quotaRes.value.data : null;
    const mysqlList =
      mysqlRes.status === 'fulfilled' && mysqlRes.value.success && Array.isArray(mysqlRes.value.data)
        ? mysqlRes.value.data
        : [];
    const emailList =
      emailRes.status === 'fulfilled' && emailRes.value.success && Array.isArray(emailRes.value.data)
        ? emailRes.value.data
        : [];
    const sslHosts =
      sslRes.status === 'fulfilled' && sslRes.value.success && Array.isArray(sslRes.value.data)
        ? sslRes.value.data
        : [];

    const parseMb = (val: any): number => {
      if (val === undefined || val === null) return 0;
      const str = String(val).trim().toLowerCase();
      if (str === 'unlimited' || str === '') return 0;
      const num = parseFloat(str.replace(/[^0-9.]/g, ''));
      return Number.isNaN(num) ? 0 : Math.round(num);
    };

    const diskUsedMb =
      quotaData?.megabytes_used !== undefined ? Math.round(Number(quotaData.megabytes_used) || 0) : parseMb(acctRaw?.diskused);
    const diskLimitMb =
      quotaData?.megabyte_limit !== undefined ? Math.round(Number(quotaData.megabyte_limit) || 0) : parseMb(acctRaw?.disklimit);

    return {
      success: true,
      username: cleanUser,
      domain: acctRaw?.domain || cleanDomain,
      plan: acctRaw?.plan || '',
      ip: acctRaw?.ip || server.serverIp || '',
      suspended: Number(acctRaw?.suspended || 0) === 1,
      serverHostname: server.host,
      diskUsedMb,
      diskLimitMb,
      inodeUsed: quotaData?.inodes_used !== undefined ? Number(quotaData.inodes_used) : undefined,
      inodeLimit: quotaData?.inode_limit !== undefined ? Number(quotaData.inode_limit) : undefined,
      databaseCount: mysqlList.length,
      databases: mysqlList.map((d: any) => String(d?.database || d?.db || '')).filter(Boolean),
      emailCount: emailList.length,
      emails: emailList.map((e: any) => String(e?.email || '')).filter(Boolean),
      sslActive: sslHosts.length > 0,
      fetchedAt: new Date().toISOString(),
    };
  }
}

export const cPanelService = new CPanelService();
