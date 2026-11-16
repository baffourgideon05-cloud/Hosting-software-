import http from 'http';
import https from 'https';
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
    const cleanHost = String(input.host || '').trim().replace(/^https?:\/\//i, '').replace(/[:/].*$/, '');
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
   * Low-level authentic WHM JSON API v1 HTTP/HTTPS caller.
   */
  public callWhmApi(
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
}

export const cPanelService = new CPanelService();
