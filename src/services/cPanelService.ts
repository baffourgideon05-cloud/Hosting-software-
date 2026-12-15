import { securityFetch, getStoredSessionId, waitForPendingSessionSync } from './securityApi';

export type WhmSsoService = 'cpaneld' | 'webmaild' | 'whostmgrd';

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

export interface WhmPublicConfig {
  success: boolean;
  isConfigured: boolean;
  server: WhmServerPublicInfo | null;
  hostname: string;
  serverIp: string;
  cpanelPort: number;
  webmailPort: number;
  nameservers: string[];
}

export interface WhmAccountRecord {
  user: string;
  domain: string;
  ip: string;
  plan: string;
  diskused: string;
  disklimit: string;
  suspended: number;
  suspendreason?: string;
  email: string;
  startdate?: string;
  created?: string;
}

export interface WhmPackageRecord {
  name: string;
  QUOTA?: string | number;
  BWLIMIT?: string | number;
  MAXPOP?: string | number;
  MAXSQL?: string | number;
  MAXFTP?: string | number;
  MAXSUB?: string | number;
  MAXADDON?: string | number;
}

export interface CreateUserSessionRequest {
  cpanelUser?: string;
  user?: string;
  domain?: string;
  service?: WhmSsoService;
  app?: string;
  serverId?: string;
}

export interface WhmSessionLaunchResult {
  success: boolean;
  ssoUrl?: string;
  cpSecurityToken?: string;
  session?: string;
  expiresInSeconds?: number;
  service: WhmSsoService;
  username: string;
  serverHostname?: string;
  serverIp?: string;
  error?: string;
  code?: string;
}

export interface WhmDiagnosticsResult {
  success: boolean;
  hostname?: string;
  testedAt?: string;
  dns?: { ok: boolean; addresses: string[]; blockedPrivate?: boolean; error?: string };
  ports?: {
    whm: { port: number; open: boolean; latencyMs: number; error?: string };
    cpanel: { port: number; open: boolean; latencyMs: number; error?: string };
    webmail: { port: number; open: boolean; latencyMs: number; error?: string };
  };
  tls?: { valid: boolean; issuer?: string; subject?: string; validTo?: string; daysRemaining?: number; selfSigned?: boolean; error?: string } | null;
  whmApi?: {
    ok: boolean;
    latencyMs: number;
    version: string;
    listacctsOk: boolean;
    accountsCount?: number;
    listpkgsOk: boolean;
    packagesCount?: number;
    error?: string;
  };
  recommendations?: string[];
  error?: string;
  code?: string;
}

export interface ClientCpanelTelemetryResult {
  success: boolean;
  username?: string;
  domain?: string;
  plan?: string;
  ip?: string;
  suspended?: boolean;
  serverHostname?: string;
  diskUsedMb?: number;
  diskLimitMb?: number;
  inodeUsed?: number;
  inodeLimit?: number;
  databaseCount?: number;
  databases?: string[];
  emailCount?: number;
  emails?: string[];
  sslActive?: boolean;
  fetchedAt?: string;
  error?: string;
  code?: string;
}

async function postJson<T = any>(url: string, body: Record<string, any> = {}): Promise<T> {
  const res = await securityFetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  let parsed: any = {};
  try {
    parsed = await res.json();
  } catch {
    parsed = { success: false, error: `Invalid server response (HTTP ${res.status})` };
  }
  return parsed as T;
}

/**
 * Opens an authenticated external WHM/cPanel SSO URL in a new tab using a programmatic anchor click
 * (avoids window.open popup blocks and iframe sandbox restrictions).
 */
export function openExternalSsoTab(url: string): boolean {
  if (typeof document === 'undefined' || !url) return false;
  try {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      try {
        document.body.removeChild(link);
      } catch {
        // ignore cleanup race
      }
    }, 100);
    return true;
  } catch {
    return false;
  }
}

/**
 * Frontend WHM / cPanel API Gateway Service (`src/services/cPanelService.ts`)
 * Communicates with the backend WHM JSON API v1 & UAPI proxy (`/api/whm/*`, `/api/cpanel/*`)
 * so WHM root/reseller API tokens stay strictly on the server while delivering single-use
 * authenticated `create_user_session` SSO tokens for seamless one-click access to original cPanel & Webmail.
 */
class CPanelService {
  public async getPublicConfig(): Promise<WhmPublicConfig> {
    try {
      const res = await fetch('/api/whm/public-config');
      const data = await res.json();
      return {
        success: Boolean(data?.success),
        isConfigured: Boolean(data?.isConfigured),
        server: data?.server || null,
        hostname: data?.hostname || '',
        serverIp: data?.serverIp || '',
        cpanelPort: Number(data?.cpanelPort) || 2083,
        webmailPort: Number(data?.webmailPort) || 2096,
        nameservers: Array.isArray(data?.nameservers) ? data.nameservers : [],
      };
    } catch {
      return {
        success: false,
        isConfigured: false,
        server: null,
        hostname: '',
        serverIp: '',
        cpanelPort: 2083,
        webmailPort: 2096,
        nameservers: [],
      };
    }
  }

  public async getServers(): Promise<{ isConfigured: boolean; servers: WhmServerPublicInfo[] }> {
    try {
      await waitForPendingSessionSync();
      if (!getStoredSessionId()) {
        return { isConfigured: false, servers: [] };
      }
      const res = await securityFetch('/api/whm/servers');
      if (!res.ok) {
        return { isConfigured: false, servers: [] };
      }
      const data = await res.json();
      return {
        isConfigured: Boolean(data?.isConfigured),
        servers: Array.isArray(data?.servers) ? data.servers : [],
      };
    } catch {
      return { isConfigured: false, servers: [] };
    }
  }

  public async saveServer(input: {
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
  }): Promise<{ success: boolean; server?: WhmServerPublicInfo; message?: string; error?: string }> {
    try {
      return await postJson('/api/whm/save-server', input);
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to save WHM server settings.' };
    }
  }

  public async deleteServer(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await securityFetch(`/api/whm/servers/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to delete WHM server.' };
    }
  }

  public async testConnection(override?: {
    id?: string;
    serverId?: string;
    name?: string;
    host?: string;
    port?: number;
    username?: string;
    apiToken?: string;
    useSsl?: boolean;
    verifySsl?: boolean;
  }): Promise<{
    success: boolean;
    status: 'online' | 'error';
    latencyMs: number;
    version: string;
    hostname?: string;
    accountsCount?: number;
    packagesCount?: number;
    error?: string;
    code?: string;
    rawResponse?: any;
  }> {
    try {
      return await postJson('/api/whm/test-connection', override || {});
    } catch (err: any) {
      return {
        success: false,
        status: 'error',
        latencyMs: 0,
        version: '',
        error: err?.message || 'Network error contacting WHM backend.',
      };
    }
  }

  public async runDiagnostics(override?: {
    id?: string;
    serverId?: string;
    host?: string;
    port?: number;
    cpanelPort?: number;
    webmailPort?: number;
    username?: string;
    apiToken?: string;
    useSsl?: boolean;
    verifySsl?: boolean;
  }): Promise<WhmDiagnosticsResult> {
    try {
      return await postJson<WhmDiagnosticsResult>('/api/whm/diagnostics', override || {});
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Failed to execute deep WHM diagnostics.',
      };
    }
  }

  public async getClientTelemetry(params: {
    cpanelUser?: string;
    user?: string;
    domain?: string;
    serverId?: string;
  }): Promise<ClientCpanelTelemetryResult> {
    try {
      return await postJson<ClientCpanelTelemetryResult>('/api/whm/client-telemetry', params);
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Failed to fetch live cPanel account metrics.',
      };
    }
  }

  public async listAccounts(search?: string, serverId?: string): Promise<{
    success: boolean;
    accounts: WhmAccountRecord[];
    error?: string;
    code?: string;
  }> {
    try {
      const data = await postJson('/api/whm/listaccts', { search, serverId });
      return {
        success: Boolean(data?.success),
        accounts: Array.isArray(data?.accounts) ? data.accounts : Array.isArray(data?.data?.acct) ? data.data.acct : [],
        error: data?.error,
        code: data?.code,
      };
    } catch (err: any) {
      return {
        success: false,
        accounts: [],
        error: err?.message || 'Unable to query WHM accounts.',
      };
    }
  }

  public async listPackages(serverId?: string): Promise<{
    success: boolean;
    packages: WhmPackageRecord[];
    error?: string;
    code?: string;
  }> {
    try {
      const data = await postJson('/api/whm/listpkgs', { serverId });
      return {
        success: Boolean(data?.success),
        packages: Array.isArray(data?.packages) ? data.packages : Array.isArray(data?.data?.pkg) ? data.data.pkg : [],
        error: data?.error,
        code: data?.code,
      };
    } catch (err: any) {
      return {
        success: false,
        packages: [],
        error: err?.message || 'Unable to load WHM hosting packages.',
      };
    }
  }

  public async getAccountSummary(cpanelUser: string, serverId?: string) {
    try {
      return await postJson('/api/whm/accountsummary', { cpanelUser, serverId });
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to get account summary.' };
    }
  }

  /**
   * Executes WHM API v1 `create_user_session` to securely mint a one-time authenticated SSO token
   * and launch URL for original cPanel (`cpaneld`), Webmail (`webmaild`), or WHM (`whostmgrd`).
   * Supports automatic cPanel username lookup via `domain` if `cpanelUser` is omitted.
   */
  public async create_user_session(params: CreateUserSessionRequest): Promise<WhmSessionLaunchResult> {
    const resolvedUser = (params.cpanelUser || params.user || '').trim();
    const resolvedService: WhmSsoService = params.service || 'cpaneld';

    if (!resolvedUser && !params.domain) {
      return {
        success: false,
        service: resolvedService,
        username: '',
        code: 'INVALID_CPANEL_USER',
        error: 'A linked cPanel username or hosting domain is required to generate an SSO login token.',
      };
    }

    try {
      return await postJson<WhmSessionLaunchResult>('/api/whm/create-user-session', {
        cpanelUser: resolvedUser,
        user: resolvedUser,
        domain: params.domain?.trim().toLowerCase(),
        service: resolvedService,
        app: params.app,
        serverId: params.serverId,
      });
    } catch (err: any) {
      return {
        success: false,
        service: resolvedService,
        username: resolvedUser,
        error: err?.message || 'Failed to generate authentic cPanel/WHM session token.',
      };
    }
  }

  /**
   * Alias for `create_user_session` (camelCase convenience wrapper).
   */
  public async createUserSession(params: CreateUserSessionRequest): Promise<WhmSessionLaunchResult> {
    return this.create_user_session(params);
  }

  /**
   * Calls WHM `create_user_session` to obtain an authenticated SSO token URL and opens the
   * original cPanel / Webmail interface immediately in a new tab with zero password prompt.
   */
  public async launchRealPanel(params: CreateUserSessionRequest): Promise<WhmSessionLaunchResult> {
    const res = await this.create_user_session(params);
    if (res.success && res.ssoUrl) {
      openExternalSsoTab(res.ssoUrl);
    }
    return res;
  }

  /**
   * One-click helper to log directly into original cPanel (`cpaneld`) without credentials.
   */
  public async openOneClickCpanel(cpanelUser: string, domain?: string, app?: string, serverId?: string): Promise<WhmSessionLaunchResult> {
    return this.launchRealPanel({
      cpanelUser,
      domain,
      service: 'cpaneld',
      app,
      serverId,
    });
  }

  /**
   * One-click helper to log directly into original Webmail (`webmaild`) without credentials.
   */
  public async openOneClickWebmail(cpanelUser: string, domain?: string, serverId?: string): Promise<WhmSessionLaunchResult> {
    return this.launchRealPanel({
      cpanelUser,
      domain,
      service: 'webmaild',
      serverId,
    });
  }

  /**
   * One-click helper for authorized administrators/resellers to log directly into WHM (`whostmgrd`).
   */
  public async openOneClickWhm(whmUser: string, serverId?: string): Promise<WhmSessionLaunchResult> {
    return this.launchRealPanel({
      cpanelUser: whmUser,
      service: 'whostmgrd',
      serverId,
    });
  }

  public async createAccount(params: {
    domain: string;
    username: string;
    password?: string;
    plan?: string;
    contactemail?: string;
    serverId?: string;
  }) {
    try {
      return await postJson('/api/whm/createacct', params);
    } catch (err: any) {
      return { success: false, error: err?.message || 'WHM account provisioning failed.' };
    }
  }

  public async suspendAccount(user: string, reason = 'Administrative suspension', serverId?: string) {
    try {
      return await postJson('/api/whm/suspendacct', { user, reason, serverId });
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to suspend account.' };
    }
  }

  public async unsuspendAccount(user: string, serverId?: string) {
    try {
      return await postJson('/api/whm/unsuspendacct', { user, serverId });
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to unsuspend account.' };
    }
  }

  public async changePackage(user: string, pkg: string, serverId?: string) {
    try {
      return await postJson('/api/whm/changepackage', { user, pkg, serverId });
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to change hosting package.' };
    }
  }

  public async changePassword(cpanelUser: string, newPassword: string, serverId?: string) {
    try {
      return await postJson('/api/whm/passwd', { cpanelUser, user: cpanelUser, password: newPassword, newPassword, serverId });
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to update cPanel password.' };
    }
  }

  public async terminateAccount(user: string, keepdns = 0, serverId?: string) {
    try {
      return await postJson('/api/whm/terminateacct', { user, keepdns, serverId });
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to terminate account.' };
    }
  }

  public async executeUapi(cpanelUser: string, module: string, func: string, params: Record<string, any> = {}, serverId?: string) {
    try {
      return await postJson('/api/cpanel/uapi', { cpanelUser, user: cpanelUser, module, func, params, serverId });
    } catch (err: any) {
      return { success: false, status: 0, error: err?.message || 'UAPI execution error.' };
    }
  }
}

export const cPanelService = new CPanelService();
export default cPanelService;
