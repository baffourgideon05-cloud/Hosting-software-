import { HostingControlPanelConfig, ControlPanelApiLog, ControlPanelProviderType } from '../types';
import { systemDatabase } from './systemDatabase';
import { cPanelService, WhmServerPublicInfo, WhmSsoService } from './cPanelService';

const STORAGE_SERVERS_KEY = 'CELOXA_HOSTING_SERVERS_CONFIG_V1';
const STORAGE_SERVER_LOGS_KEY = 'CELOXA_HOSTING_SERVER_LOGS_V1';

export const DEFAULT_HOSTING_SERVERS: HostingControlPanelConfig[] = [];

const EMPTY_SERVER_SENTINEL: HostingControlPanelConfig = {
  id: '',
  name: 'No WHM Server Connected',
  provider: 'cpanel',
  hostname: '',
  ipAddress: '',
  apiEndpoint: '',
  username: '',
  isDefault: false,
  isEnabled: false,
  sslAutoInstall: true,
  defaultNameservers: ['', '', '', ''],
  cpanelTheme: 'jupiter',
  maxAccounts: 0,
  activeAccounts: 0,
  status: 'untested',
  statusMessage: 'Connect your WHM/cPanel reseller server in Admin > cPanel & WHM Engine.',
};

const LEGACY_FAKE_HOSTS = new Set([
  'whm01.accra.celoxaghana.online',
  'us-cpanel01.celoxaghana.online',
  'da01.fra.celoxaghana.online',
  'plesk01.sin.celoxaghana.online',
]);

class HostingControlPanelManager {
  private servers: HostingControlPanelConfig[] = [];
  private logs: ControlPanelApiLog[] = [];
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.loadFromStorage();
    if (typeof window !== 'undefined') {
      this.syncServersFromBackend().catch(() => {});
    }
  }

  private mapBackendServer(srv: WhmServerPublicInfo): HostingControlPanelConfig {
    const ns = srv.nameservers || [];
    return {
      id: srv.id,
      name: srv.name,
      provider: 'cpanel',
      hostname: srv.host,
      ipAddress: srv.serverIp || '',
      apiEndpoint: `${srv.useSsl ? 'https' : 'http'}://${srv.host}:${srv.port}/json-api/`,
      username: srv.username,
      apiToken: srv.apiTokenMasked,
      isDefault: srv.isDefault,
      isEnabled: true,
      sslAutoInstall: true,
      defaultNameservers: [ns[0] || '', ns[1] || '', ns[2] || '', ns[3] || ''],
      cpanelTheme: 'jupiter',
      maxAccounts: 500,
      activeAccounts: srv.accountsCount || 0,
      status: srv.status === 'online' ? 'connected' : srv.status === 'error' ? 'error' : 'untested',
      statusMessage: srv.statusMessage || (srv.status === 'online' ? `WHM ${srv.cpanelVersion || ''}`.trim() : 'Saved'),
      lastHealthCheck: srv.lastChecked,
    };
  }

  public async syncServersFromBackend(): Promise<HostingControlPanelConfig[]> {
    const res = await cPanelService.getServers();
    if (res.servers.length > 0) {
      this.servers = res.servers.map((s) => this.mapBackendServer(s));
      this.saveServers();
      this.notify();
    } else if (this.servers.every((s) => LEGACY_FAKE_HOSTS.has(s.hostname))) {
      this.servers = [];
      this.saveServers();
      this.notify();
    }
    return this.servers;
  }

  private loadFromStorage() {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(STORAGE_SERVERS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.servers = Array.isArray(parsed)
          ? parsed.filter((s: HostingControlPanelConfig) => s && !LEGACY_FAKE_HOSTS.has(s.hostname))
          : [];
        if (Array.isArray(parsed) && this.servers.length !== parsed.length) {
          this.saveServers();
        }
      } else {
        this.servers = [];
      }

      const rawLogs = localStorage.getItem(STORAGE_SERVER_LOGS_KEY);
      if (rawLogs) {
        const parsedLogs = JSON.parse(rawLogs);
        this.logs = Array.isArray(parsedLogs)
          ? parsedLogs.filter((l: ControlPanelApiLog) => l && l.domain !== 'enterpriseghana.com' && l.id !== 'cplog-1' && l.id !== 'cplog-2')
          : [];
      } else {
        this.logs = [];
      }
    } catch (e) {
      console.error('[HostingControlPanelManager] Storage error:', e);
      this.servers = [];
      this.logs = [];
    }
  }

  private saveServers() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_SERVERS_KEY, JSON.stringify(this.servers));
    } catch (e) {
      console.error('[HostingControlPanelManager] Failed to save servers:', e);
    }
  }

  private saveLogs() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_SERVER_LOGS_KEY, JSON.stringify(this.logs.slice(0, 200)));
    } catch (e) {
      console.error('[HostingControlPanelManager] Failed to save logs:', e);
    }
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  public getServers(): HostingControlPanelConfig[] {
    return [...this.servers];
  }

  public getServerById(id: string): HostingControlPanelConfig | undefined {
    return this.servers.find((s) => s.id === id);
  }

  public getDefaultServer(): HostingControlPanelConfig {
    return this.servers.find((s) => s.isDefault) || this.servers[0] || EMPTY_SERVER_SENTINEL;
  }

  public async saveServer(config: HostingControlPanelConfig) {
    // Persist real WHM credentials securely on backend
    if (config.provider === 'cpanel' && config.hostname && config.username) {
      await cPanelService.saveServer({
        id: config.id || undefined,
        name: config.name,
        host: config.hostname,
        port: 2087,
        serverIp: config.ipAddress,
        nameservers: config.defaultNameservers,
        username: config.username,
        apiToken: config.apiToken,
        useSsl: true,
        isDefault: config.isDefault,
      });
      await this.syncServersFromBackend();
    } else {
      const exists = this.servers.some((s) => s.id === config.id);
      if (config.isDefault) {
        this.servers = this.servers.map((s) => ({ ...s, isDefault: s.id === config.id }));
      }
      this.servers = exists
        ? this.servers.map((s) => (s.id === config.id ? config : s))
        : [...this.servers, config];
      this.saveServers();
      this.notify();
    }

    systemDatabase.logAuditEvent(
      'UPDATE_SERVER_NODE',
      config.name,
      `Control Panel ${config.provider.toUpperCase()} config updated (${config.hostname})`
    );
  }

  public setDefaultServer(id: string) {
    this.servers = this.servers.map((s) => ({
      ...s,
      isDefault: s.id === id,
    }));
    this.saveServers();
    this.notify();
  }

  public async testConnection(id: string): Promise<{ success: boolean; message: string; latencyMs: number; accounts?: number }> {
    const server = this.getServerById(id);
    if (!server) return { success: false, message: 'Server not configured yet.', latencyMs: 0 };

    const res = await cPanelService.testConnection({
      id: server.id,
      serverId: server.id,
      host: server.hostname,
      username: server.username,
      apiToken: server.apiToken,
    });

    await this.syncServersFromBackend();

    const message = res.success
      ? `Connected to ${server.name} • WHM ${res.version} (${res.latencyMs}ms)`
      : res.error || 'Unable to connect to WHM server.';

    this.addLog({
      panelId: server.id,
      panelName: server.name,
      provider: server.provider,
      action: 'test_connection',
      status: res.success ? 'success' : 'failed',
      requestPayload: JSON.stringify({ host: server.hostname, user: server.username }),
      responsePayload: JSON.stringify(res),
      executionTimeMs: res.latencyMs || 0,
    });

    this.notify();
    return { success: res.success, message, latencyMs: res.latencyMs || 0, accounts: res.accountsCount };
  }

  public async provisionAccount(params: {
    domain: string;
    packageName: string;
    customerName: string;
    customerEmail: string;
    diskMb?: number;
    bandwidthGb?: number;
    serverId?: string;
  }): Promise<{
    success: boolean;
    username: string;
    tempPassword?: string;
    cpanelUrl: string;
    serverIp: string;
    serverHostname: string;
    serverName: string;
    nameservers: string[];
    rawResponse?: any;
    errorMessage?: string;
  }> {
    const startTime = performance.now();
    const cleanDomain = params.domain.split('.')[0].replace(/[^a-z0-9]/gi, '').toLowerCase();
    const username = cleanDomain.slice(0, 8) || `usr${Date.now().toString().slice(-4)}`;
    const server = params.serverId ? this.getServerById(params.serverId) : this.getDefaultServer();

    const res = await cPanelService.createAccount({
      domain: params.domain,
      username,
      plan: params.packageName,
      contactemail: params.customerEmail,
      serverId: server?.id || params.serverId,
    });

    const latencyMs = Math.round(performance.now() - startTime);

    this.addLog({
      panelId: server?.id || 'whm-default',
      panelName: server?.name || 'WHM/cPanel Server',
      provider: 'cpanel',
      action: 'create_account',
      domain: params.domain,
      username: res.username || username,
      status: res.success ? 'success' : 'failed',
      requestPayload: JSON.stringify({ domain: params.domain, username, plan: params.packageName }),
      responsePayload: JSON.stringify(res),
      executionTimeMs: latencyMs,
    });

    if (!res.success) {
      return {
        success: false,
        username,
        cpanelUrl: '',
        serverIp: '',
        serverHostname: server?.hostname || '',
        serverName: server?.name || 'WHM Server',
        nameservers: [],
        rawResponse: res,
        errorMessage: res.error || 'WHM account provisioning failed.',
      };
    }

    await this.syncServersFromBackend();

    return {
      success: true,
      username: res.username || username,
      tempPassword: res.password,
      cpanelUrl: res.cpanelUrl || '',
      serverIp: res.serverIp || server?.ipAddress || '',
      serverHostname: server?.hostname || '',
      serverName: server?.name || 'WHM/cPanel Server',
      nameservers: res.nameservers || server?.defaultNameservers || [],
      rawResponse: res,
    };
  }

  public async suspendAccount(
    username: string,
    reason: string = 'Administrative Suspension',
    serverId?: string
  ): Promise<{ success: boolean; message: string }> {
    const startTime = performance.now();
    const res = await cPanelService.suspendAccount(username, reason, serverId);
    const latencyMs = Math.round(performance.now() - startTime);
    const server = serverId ? this.getServerById(serverId) : this.getDefaultServer();
    const message = res.success
      ? res.statusmsg || `Account ${username} suspended.`
      : res.error || `Failed to suspend ${username}.`;

    this.addLog({
      panelId: server?.id || 'whm-default',
      panelName: server?.name || 'WHM/cPanel Server',
      provider: 'cpanel',
      action: 'suspend_account',
      username,
      status: res.success ? 'success' : 'failed',
      requestPayload: JSON.stringify({ username, reason }),
      responsePayload: JSON.stringify(res),
      executionTimeMs: latencyMs,
    });

    return { success: Boolean(res.success), message };
  }

  public async unsuspendAccount(username: string, serverId?: string): Promise<{ success: boolean; message: string }> {
    const startTime = performance.now();
    const res = await cPanelService.unsuspendAccount(username, serverId);
    const latencyMs = Math.round(performance.now() - startTime);
    const server = serverId ? this.getServerById(serverId) : this.getDefaultServer();
    const message = res.success
      ? res.statusmsg || `Account ${username} unsuspended.`
      : res.error || `Failed to unsuspend ${username}.`;

    this.addLog({
      panelId: server?.id || 'whm-default',
      panelName: server?.name || 'WHM/cPanel Server',
      provider: 'cpanel',
      action: 'unsuspend_account',
      username,
      status: res.success ? 'success' : 'failed',
      requestPayload: JSON.stringify({ username }),
      responsePayload: JSON.stringify(res),
      executionTimeMs: latencyMs,
    });

    return { success: Boolean(res.success), message };
  }

  public async terminateAccount(username: string, serverId?: string): Promise<{ success: boolean; message: string }> {
    const startTime = performance.now();
    const res = await cPanelService.terminateAccount(username, 0, serverId);
    const latencyMs = Math.round(performance.now() - startTime);
    const server = serverId ? this.getServerById(serverId) : this.getDefaultServer();
    const message = res.success
      ? res.data?.statusmsg || `Account ${username} terminated.`
      : res.error || `Failed to terminate ${username}.`;

    this.addLog({
      panelId: server?.id || 'whm-default',
      panelName: server?.name || 'WHM/cPanel Server',
      provider: 'cpanel',
      action: 'terminate_account',
      username,
      status: res.success ? 'success' : 'failed',
      requestPayload: JSON.stringify({ username }),
      responsePayload: JSON.stringify(res),
      executionTimeMs: latencyMs,
    });

    return { success: Boolean(res.success), message };
  }

  public async generateSsoSession(params: {
    target: 'cpanel' | 'whm' | 'webmail' | 'phpmyadmin' | 'filemanager';
    username: string;
    domain: string;
    serverId?: string;
  }): Promise<{
    success: boolean;
    ssoUrl: string;
    token: string;
    expiresInSeconds: number;
    provider: ControlPanelProviderType;
    serverHostname: string;
    serverIp: string;
    error?: string;
  }> {
    const startTime = performance.now();
    let service: WhmSsoService = 'cpaneld';
    let app: string | undefined;

    if (params.target === 'whm') service = 'whostmgrd';
    else if (params.target === 'webmail') service = 'webmaild';
    else if (params.target === 'phpmyadmin') {
      service = 'cpaneld';
      app = 'Database_phpMyAdmin';
    } else if (params.target === 'filemanager') {
      service = 'cpaneld';
      app = 'FileManager_Home';
    }

    const res = await cPanelService.create_user_session({
      cpanelUser: params.username,
      domain: params.domain,
      service,
      app,
      serverId: params.serverId,
    });
    const latencyMs = Math.round(performance.now() - startTime);
    const server = params.serverId ? this.getServerById(params.serverId) : this.getDefaultServer();

    this.addLog({
      panelId: server?.id || 'whm-default',
      panelName: server?.name || 'WHM/cPanel Server',
      provider: 'cpanel',
      action: 'sso_login',
      username: params.username,
      domain: params.domain,
      status: res.success ? 'success' : 'failed',
      requestPayload: JSON.stringify({ target: params.target, user: params.username, app }),
      responsePayload: JSON.stringify({ success: res.success, error: res.error }),
      executionTimeMs: latencyMs,
    });

    return {
      success: res.success,
      ssoUrl: res.ssoUrl || '',
      token: res.cpSecurityToken || '',
      expiresInSeconds: res.expiresInSeconds || 900,
      provider: 'cpanel',
      serverHostname: res.serverHostname || server?.hostname || '',
      serverIp: res.serverIp || server?.ipAddress || '',
      error: res.error,
    };
  }

  public async changeAccountPassword(params: {
    username: string;
    newPassword: string;
    domain?: string;
    serverId?: string;
  }): Promise<{ success: boolean; message: string; rawResponse?: any }> {
    const startTime = performance.now();
    const res = await cPanelService.changePassword(params.username, params.newPassword, params.serverId);
    const latencyMs = Math.round(performance.now() - startTime);
    const server = params.serverId ? this.getServerById(params.serverId) : this.getDefaultServer();
    const message = res.success
      ? res.message || `Password updated on WHM for ${params.username}.`
      : res.error || `Failed to update password for ${params.username}.`;

    this.addLog({
      panelId: server?.id || 'whm-default',
      panelName: server?.name || 'WHM/cPanel Server',
      provider: 'cpanel',
      action: 'change_password',
      username: params.username,
      domain: params.domain,
      status: res.success ? 'success' : 'failed',
      requestPayload: JSON.stringify({ user: params.username }),
      responsePayload: JSON.stringify({ success: res.success, message }),
      executionTimeMs: latencyMs,
    });

    if (res.success) {
      systemDatabase.logAuditEvent(
        'CHANGE_HOSTING_PASSWORD',
        params.domain || params.username,
        `Changed control panel password for '${params.username}'`
      );
    }

    return { success: Boolean(res.success), message, rawResponse: res };
  }

  public async changeAccountPackage(params: {
    username: string;
    newPackageName: string;
    domain?: string;
    serverId?: string;
  }): Promise<{ success: boolean; message: string; newQuotaMb: number; newBwGb: number }> {
    const startTime = performance.now();
    const res = await cPanelService.changePackage(params.username, params.newPackageName, params.serverId);
    const latencyMs = Math.round(performance.now() - startTime);
    const server = params.serverId ? this.getServerById(params.serverId) : this.getDefaultServer();

    const isEnterprise = params.newPackageName.toLowerCase().includes('enterprise') || params.newPackageName.toLowerCase().includes('business');
    const newQuotaMb = isEnterprise ? 50000 : 20000;
    const newBwGb = isEnterprise ? 2000 : 500;
    const message = res.success
      ? res.data?.statusmsg || `Package switched to '${params.newPackageName}' for ${params.username}.`
      : res.error || `Failed to switch package for ${params.username}.`;

    this.addLog({
      panelId: server?.id || 'whm-default',
      panelName: server?.name || 'WHM/cPanel Server',
      provider: 'cpanel',
      action: 'change_package',
      username: params.username,
      domain: params.domain,
      status: res.success ? 'success' : 'failed',
      requestPayload: JSON.stringify({ user: params.username, pkg: params.newPackageName }),
      responsePayload: JSON.stringify(res),
      executionTimeMs: latencyMs,
    });

    if (res.success) {
      systemDatabase.logAuditEvent(
        'UPGRADE_HOSTING_PLAN',
        params.domain || params.username,
        `Package changed to '${params.newPackageName}'`
      );
    }

    return { success: Boolean(res.success), message, newQuotaMb, newBwGb };
  }

  public getLogs(): ControlPanelApiLog[] {
    return [...this.logs];
  }

  public addLog(log: Omit<ControlPanelApiLog, 'id' | 'timestamp'>) {
    const entry: ControlPanelApiLog = {
      ...log,
      id: `cplog-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
    };
    this.logs = [entry, ...this.logs.slice(0, 199)];
    this.saveLogs();
    this.notify();
  }

  public clearLogs() {
    this.logs = [];
    this.saveLogs();
    this.notify();
  }
}

export const hostingControlPanelManager = new HostingControlPanelManager();
