import {
  cPanelService,
  WhmServerPublicInfo,
  WhmAccountRecord,
  WhmPackageRecord,
  WhmSessionLaunchResult,
  WhmSsoService,
} from './cPanelService';

export interface WhmServer {
  id: string;
  name: string;
  host: string;
  port: number;
  cpanelPort?: number;
  webmailPort?: number;
  serverIp?: string;
  nameservers?: string[];
  username: string;
  apiToken?: string;
  apiTokenMasked?: string;
  hasApiToken?: boolean;
  useSsl: boolean;
  verifySsl?: boolean;
  isDefault: boolean;
  status: 'online' | 'untested' | 'error';
  statusMessage?: string;
  lastPingMs?: number;
  lastChecked?: string;
  cpanelVersion?: string;
  accountsCount?: number;
  defaultPackage?: string;
}

export type WhmAccountItem = WhmAccountRecord;
export type WhmPackageItem = WhmPackageRecord;

const STORAGE_KEY = 'celoxa_whm_servers_v1';

class WhmCpanelApiService {
  private servers: WhmServer[] = [];
  private listeners: Array<() => void> = [];

  constructor() {
    this.init();
  }

  private init() {
    // Purge legacy seeded placeholder if present
    try {
      const stored = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          this.servers = parsed.filter(
            (s: any) =>
              s &&
              s.host !== 'whm.celoxaghana.cloud' &&
              s.apiToken !== 'WHM_SECURE_TOKEN_LIVE_ENGINE_92817'
          );
          if (this.servers.length !== parsed.length) {
            this.persistLocalOnly();
          }
        }
      }
    } catch {
      this.servers = [];
    }

    // Hydrate real configured servers from backend
    if (typeof window !== 'undefined') {
      this.refreshFromServer().catch(() => {});
    }
  }

  private mapPublicToWhmServer(s: WhmServerPublicInfo): WhmServer {
    return {
      id: s.id,
      name: s.name,
      host: s.host,
      port: s.port,
      cpanelPort: s.cpanelPort,
      webmailPort: s.webmailPort,
      serverIp: s.serverIp,
      nameservers: s.nameservers,
      username: s.username,
      apiTokenMasked: s.apiTokenMasked,
      hasApiToken: s.hasApiToken,
      useSsl: s.useSsl,
      verifySsl: s.verifySsl,
      isDefault: s.isDefault,
      status: s.status,
      statusMessage: s.statusMessage,
      lastPingMs: s.lastPingMs,
      lastChecked: s.lastChecked,
      cpanelVersion: s.cpanelVersion,
      accountsCount: s.accountsCount,
      defaultPackage: s.defaultPackage,
    };
  }

  public async refreshFromServer(): Promise<WhmServer[]> {
    const res = await cPanelService.getServers();
    this.servers = res.servers.map((s) => this.mapPublicToWhmServer(s));
    this.persist();
    return this.servers;
  }

  public getServers(): WhmServer[] {
    return this.servers;
  }

  public getDefaultServer(): WhmServer | undefined {
    return this.servers.find((s) => s.isDefault) || this.servers[0];
  }

  public async saveServer(server: Partial<WhmServer> & { host: string; username: string }): Promise<{
    success: boolean;
    server?: WhmServer;
    error?: string;
  }> {
    const res = await cPanelService.saveServer({
      id: server.id,
      name: server.name,
      host: server.host,
      port: server.port,
      cpanelPort: server.cpanelPort,
      webmailPort: server.webmailPort,
      serverIp: server.serverIp,
      nameservers: server.nameservers,
      username: server.username,
      apiToken: server.apiToken,
      useSsl: server.useSsl,
      verifySsl: server.verifySsl,
      isDefault: server.isDefault,
      defaultPackage: server.defaultPackage,
    });

    if (res.success) {
      await this.refreshFromServer();
      const updated = this.servers.find((s) => s.id === res.server?.id) || (res.server ? this.mapPublicToWhmServer(res.server) : undefined);
      return { success: true, server: updated };
    }
    return { success: false, error: res.error || 'Failed to save WHM server.' };
  }

  public async deleteServer(id: string): Promise<{ success: boolean; error?: string }> {
    const res = await cPanelService.deleteServer(id);
    if (res.success) {
      await this.refreshFromServer();
    }
    return res;
  }

  public async testConnection(server?: Partial<WhmServer>): Promise<{
    success: boolean;
    status: 'online' | 'error';
    latencyMs: number;
    version: string;
    accountsCount?: number;
    packagesCount?: number;
    rawResponse?: any;
    error?: string;
  }> {
    const res = await cPanelService.testConnection(
      server
        ? {
            id: server.id,
            serverId: server.id,
            name: server.name,
            host: server.host,
            port: server.port,
            username: server.username,
            apiToken: server.apiToken,
            useSsl: server.useSsl,
            verifySsl: server.verifySsl,
          }
        : undefined
    );
    await this.refreshFromServer();
    return res;
  }

  public async runDiagnostics(server?: Partial<WhmServer>) {
    return cPanelService.runDiagnostics(
      server
        ? {
            id: server.id,
            serverId: server.id,
            host: server.host,
            port: server.port,
            cpanelPort: server.cpanelPort,
            webmailPort: server.webmailPort,
            username: server.username,
            apiToken: server.apiToken,
            useSsl: server.useSsl,
            verifySsl: server.verifySsl,
          }
        : undefined
    );
  }

  public async listAccounts(search?: string, serverId?: string): Promise<WhmAccountItem[]> {
    const res = await cPanelService.listAccounts(search, serverId);
    return res.accounts;
  }

  public async listAccountsDetailed(search?: string, serverId?: string) {
    return cPanelService.listAccounts(search, serverId);
  }

  public async listPackages(serverId?: string): Promise<{ success: boolean; packages: WhmPackageItem[]; error?: string }> {
    return cPanelService.listPackages(serverId);
  }

  public async createUserSession(params: {
    cpanelUser: string;
    service?: WhmSsoService;
    app?: string;
    serverId?: string;
  }): Promise<WhmSessionLaunchResult> {
    return cPanelService.createUserSession(params);
  }

  public async createAccount(params: {
    domain: string;
    username: string;
    password?: string;
    plan?: string;
    contactemail?: string;
    serverId?: string;
  }): Promise<any> {
    return cPanelService.createAccount(params);
  }

  public async suspendAccount(username: string, reason = 'Administrative suspension', serverId?: string): Promise<any> {
    return cPanelService.suspendAccount(username, reason, serverId);
  }

  public async unsuspendAccount(username: string, serverId?: string): Promise<any> {
    return cPanelService.unsuspendAccount(username, serverId);
  }

  public async changePackage(username: string, pkg: string, serverId?: string): Promise<any> {
    return cPanelService.changePackage(username, pkg, serverId);
  }

  public async changePassword(username: string, newPassword: string, serverId?: string): Promise<any> {
    return cPanelService.changePassword(username, newPassword, serverId);
  }

  public async terminateAccount(username: string, keepdns = 0, serverId?: string): Promise<any> {
    return cPanelService.terminateAccount(username, keepdns, serverId);
  }

  public async executeUapi(module: string, func: string, params: any = {}, cpanelUser?: string, serverId?: string): Promise<any> {
    return cPanelService.executeUapi(cpanelUser || '', module, func, params, serverId);
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private persistLocalOnly() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.servers));
    } catch {
      // ignore storage quota errors
    }
  }

  private persist() {
    this.persistLocalOnly();
    this.listeners.forEach((l) => {
      try {
        l();
      } catch {
        // ignore listener error
      }
    });
  }
}

export const whmCpanelApiService = new WhmCpanelApiService();
