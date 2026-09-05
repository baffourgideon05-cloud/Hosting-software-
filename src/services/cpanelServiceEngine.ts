import { 
  HostingService, 
  CpanelAccountState, 
  CpanelFileItem, 
  WhmcsCpanelDatabase, 
  WhmcsCpanelEmailAccount, 
  CpanelSubdomain, 
  CpanelDnsRecord, 
  CpanelCronJob, 
  CpanelFtpAccount, 
  CpanelPhpDirectives, 
  WhmcsSoftaculousApp 
} from '../types';
import { systemDatabase } from './systemDatabase';

const STORAGE_CPANEL_KEY = 'CELOXA_CPANEL_ACCOUNTS_STORAGE_V1';

export class CpanelServiceEngine {
  private accountsCache: Record<string, CpanelAccountState> = {};
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage() {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(STORAGE_CPANEL_KEY);
      if (raw) {
        this.accountsCache = JSON.parse(raw);
      }
    } catch (e) {
      console.error('[CpanelServiceEngine] Failed to load cPanel state:', e);
      this.accountsCache = {};
    }
  }

  private saveToStorage() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_CPANEL_KEY, JSON.stringify(this.accountsCache));
    } catch (e) {
      console.error('[CpanelServiceEngine] Failed to save cPanel state:', e);
    }
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /**
   * Get or initialize the persistent cPanel account state for a specific HostingService
   */
  public getOrCreateAccountState(service: HostingService): CpanelAccountState {
    const key = service.id || service.domain;
    const isSuspended = service.status === 'suspended';
    const suspensionReason = service.suspensionReason || (isSuspended ? 'Account suspended due to policy or overdue subscription.' : undefined);

    if (this.accountsCache[key]) {
      const cached = this.accountsCache[key];
      if (cached.isSuspended !== isSuspended || cached.suspensionReason !== suspensionReason) {
        cached.isSuspended = isSuspended;
        cached.suspensionReason = suspensionReason;
        this.saveToStorage();
      }
      return cached;
    }

    // Initialize brand new realistic cPanel account state
    const cleanUser = service.cpanelUser || service.domain.replace(/[^a-z0-9]/gi, '').slice(0, 8).toLowerCase() || 'user';
    const domain = service.domain;

    const initialFiles: CpanelFileItem[] = [
      {
        id: 'f-1',
        name: 'public_html',
        path: '/public_html',
        isDirectory: true,
        sizeBytes: 4096,
        lastModified: new Date(Date.now() - 3600000 * 24 * 2).toISOString(),
        permissions: '0755',
      },
      {
        id: 'f-2',
        name: 'index.php',
        path: '/public_html/index.php',
        isDirectory: false,
        sizeBytes: 1240,
        lastModified: new Date(Date.now() - 3600000 * 5).toISOString(),
        permissions: '0644',
        mimeType: 'application/x-php',
        content: `<?php\n/**\n * Enterprise Application Entry Point\n * Hosted on ApexDomain / Celoxa Cloud Infrastructure\n * Domain: ${domain}\n */\n\necho "<!DOCTYPE html>";\necho "<html lang='en'>";\necho "<head><title>Welcome to ${domain}</title>";\necho "<style>body{font-family:system-ui,sans-serif;background:#0f172a;color:#f8fafc;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;}</style></head>";\necho "<body>";\necho "<div style='text-align:center;padding:2rem;background:#1e293b;border-radius:1rem;border:1px solid #334155;box-shadow:0 25px 50px -12px rgba(0,0,0,0.5);'>";\necho "<h1 style='color:#38bdf8;margin-bottom:0.5rem;'>${domain} is Live!</h1>";\necho "<p style='color:#94a3b8;'>Powered by cPanel v118 • PHP " . phpversion() . " • NVMe Storage</p>";\necho "<div style='margin-top:1.5rem;font-size:0.85rem;color:#4ade80;background:#052e16;padding:0.5rem 1rem;border-radius:9999px;display:inline-block;'>● Web Server Active (HTTP/2 + SSL)</div>";\necho "</div></body></html>";\n`,
      },
      {
        id: 'f-3',
        name: '.htaccess',
        path: '/public_html/.htaccess',
        isDirectory: false,
        sizeBytes: 480,
        lastModified: new Date(Date.now() - 3600000 * 48).toISOString(),
        permissions: '0644',
        mimeType: 'text/plain',
        content: `# BEGIN cPanel / Apache Configuration\nRewriteEngine On\nRewriteBase /\n\n# Force HTTPS\nRewriteCond %{HTTPS} off\nRewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]\n\n# Security Headers\nHeader set X-Content-Type-Options "nosniff"\nHeader set X-Frame-Options "SAMEORIGIN"\nHeader set X-XSS-Protection "1; mode=block"\n\n# END cPanel / Apache Configuration\n`,
      },
      {
        id: 'f-4',
        name: 'wp-config.php',
        path: '/public_html/wp-config.php',
        isDirectory: false,
        sizeBytes: 3180,
        lastModified: new Date(Date.now() - 3600000 * 12).toISOString(),
        permissions: '0600',
        mimeType: 'application/x-php',
        content: `<?php\n// MySQL Settings\ndefine('DB_NAME', '${cleanUser}_wp742');\ndefine('DB_USER', '${cleanUser}_admin');\ndefine('DB_PASSWORD', 'Sec_Pass_#9941xZ');\ndefine('DB_HOST', 'localhost');\ndefine('DB_CHARSET', 'utf8mb4');\ndefine('DB_COLLATE', '');\n\n$table_prefix = 'wp_';\n\ndefine('WP_DEBUG', false);\nif (!defined('ABSPATH')) define('ABSPATH', __DIR__ . '/');\nrequire_once ABSPATH . 'wp-settings.php';\n`,
      },
      {
        id: 'f-5',
        name: 'robots.txt',
        path: '/public_html/robots.txt',
        isDirectory: false,
        sizeBytes: 154,
        lastModified: new Date(Date.now() - 3600000 * 72).toISOString(),
        permissions: '0644',
        mimeType: 'text/plain',
        content: `User-agent: *\nAllow: /\nDisallow: /wp-admin/\nSitemap: https://${domain}/sitemap.xml\n`,
      },
      {
        id: 'f-6',
        name: 'ssl',
        path: '/ssl',
        isDirectory: true,
        sizeBytes: 4096,
        lastModified: new Date(Date.now() - 3600000 * 100).toISOString(),
        permissions: '0700',
      },
      {
        id: 'f-7',
        name: 'certs.crt',
        path: '/ssl/certs.crt',
        isDirectory: false,
        sizeBytes: 2150,
        lastModified: new Date(Date.now() - 3600000 * 100).toISOString(),
        permissions: '0600',
        mimeType: 'text/plain',
        content: `-----BEGIN CERTIFICATE-----\nMIIEkjCCA3qgAwIBAgIQB8vW71Z+vN5Z0l4B2K1sZjANBgkqhkiG9w0BAQsFADBh\nMQswCQYDVQQGEwJVUzEVMBMGA1UEChMMRGlnaUNlcnQgSW5jMRkwFwYDVQQLExB3\nd3cuZGlnaWNlcnQuY29tMSAwHgYDVQQDExdEaWdpQ2VydCBHbG9iYWwgUm9vdCBD\nQTAeFw0yNTAxMDEwMDAwMDBaFw0yODAxMDEwMDAwMDBaMGAxCzAJBgNVBAYTAkdI\n... [Sectigo RSA Domain Validated SSL Certificate for ${domain}] ...\n-----END CERTIFICATE-----\n`,
      },
      {
        id: 'f-8',
        name: 'logs',
        path: '/logs',
        isDirectory: true,
        sizeBytes: 4096,
        lastModified: new Date(Date.now() - 3600000 * 2).toISOString(),
        permissions: '0750',
      },
      {
        id: 'f-9',
        name: 'error_log',
        path: '/public_html/error_log',
        isDirectory: false,
        sizeBytes: 4890,
        lastModified: new Date(Date.now() - 1800000).toISOString(),
        permissions: '0644',
        mimeType: 'text/plain',
        content: `[${new Date(Date.now() - 7200000).toUTCString()}] [core:notice] [pid 14201] Apache/2.4.58 (cPanel) OpenSSL/1.1.1w configured -- resuming normal operations\n[${new Date(Date.now() - 3600000).toUTCString()}] [php:notice] [pid 14588] PHP FastCGI Process Manager initialized (PHP 8.3.4)\n[${new Date(Date.now() - 1800000).toUTCString()}] [ssl:info] [pid 14612] SSL Certificate verified: CN=${domain}\n`,
      },
    ];

    const initialDatabases: WhmcsCpanelDatabase[] = [
      {
        id: 'db-1',
        dbName: `${cleanUser}_wp742`,
        dbUser: `${cleanUser}_admin`,
        sizeMb: 18.4,
        collation: 'utf8mb4_unicode_ci',
        privileges: ['ALL PRIVILEGES'],
        tables: [
          { name: 'wp_options', rows: 284, sizeKb: 1420 },
          { name: 'wp_posts', rows: 54, sizeKb: 4890 },
          { name: 'wp_users', rows: 8, sizeKb: 128 },
          { name: 'wp_usermeta', rows: 142, sizeKb: 360 },
          { name: 'wp_comments', rows: 12, sizeKb: 96 },
          { name: 'wp_postmeta', rows: 890, sizeKb: 9200 },
          { name: 'wp_terms', rows: 32, sizeKb: 140 },
        ],
      },
      {
        id: 'db-2',
        dbName: `${cleanUser}_analytics`,
        dbUser: `${cleanUser}_app`,
        sizeMb: 4.2,
        collation: 'utf8mb4_unicode_ci',
        privileges: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
        tables: [
          { name: 'page_views', rows: 4520, sizeKb: 3100 },
          { name: 'events_log', rows: 1840, sizeKb: 1100 },
        ],
      },
    ];

    const initialEmails: WhmcsCpanelEmailAccount[] = [
      {
        id: 'em-1',
        email: `info@${domain}`,
        usageMb: 142,
        quotaMb: 2048,
        hasWebmail: true,
        forwardTo: '',
        spamScore: 5,
      },
      {
        id: 'em-2',
        email: `admin@${domain}`,
        usageMb: 380,
        quotaMb: 5120,
        hasWebmail: true,
        spamScore: 4,
      },
      {
        id: 'em-3',
        email: `support@${domain}`,
        usageMb: 85,
        quotaMb: 2048,
        hasWebmail: true,
        forwardTo: `support-escalation@${domain}`,
        spamScore: 5,
      },
    ];

    const initialSubdomains: CpanelSubdomain[] = [
      {
        id: 'sub-1',
        subdomain: `api.${domain}`,
        rootDomain: domain,
        documentRoot: `/public_html/api`,
        sslStatus: 'active',
        phpVersion: '8.3',
      },
      {
        id: 'sub-2',
        subdomain: `app.${domain}`,
        rootDomain: domain,
        documentRoot: `/public_html/app`,
        sslStatus: 'active',
        phpVersion: '8.3',
      },
    ];

    const initialDnsRecords: CpanelDnsRecord[] = [
      { id: 'dns-1', type: 'A', name: `${domain}.`, value: service.ipAddress || '198.51.100.42', ttl: 14400 },
      { id: 'dns-2', type: 'CNAME', name: `www.${domain}.`, value: `${domain}.`, ttl: 14400 },
      { id: 'dns-3', type: 'CNAME', name: `mail.${domain}.`, value: `${domain}.`, ttl: 14400 },
      { id: 'dns-4', type: 'CNAME', name: `cpanel.${domain}.`, value: `${domain}.`, ttl: 14400 },
      { id: 'dns-5', type: 'CNAME', name: `webmail.${domain}.`, value: `${domain}.`, ttl: 14400 },
      { id: 'dns-6', type: 'MX', name: `${domain}.`, value: `mail.${domain}.`, ttl: 14400, priority: 0 },
      { id: 'dns-7', type: 'TXT', name: `${domain}.`, value: `v=spf1 +a +mx +ip4:${service.ipAddress || '198.51.100.42'} ~all`, ttl: 14400 },
      { id: 'dns-8', type: 'TXT', name: `_dmarc.${domain}.`, value: `v=DMARC1; p=quarantine; rua=mailto:dmarc@${domain}`, ttl: 14400 },
    ];

    const initialCronJobs: CpanelCronJob[] = [
      {
        id: 'cron-1',
        minute: '*/15',
        hour: '*',
        day: '*',
        month: '*',
        weekday: '*',
        command: `/usr/local/bin/php /home/${cleanUser}/public_html/wp-cron.php >/dev/null 2>&1`,
        emailOutput: false,
        status: 'active',
        lastRun: new Date(Date.now() - 300000).toISOString(),
      },
      {
        id: 'cron-2',
        minute: '0',
        hour: '2',
        day: '*',
        month: '*',
        weekday: '0',
        command: `/usr/bin/find /home/${cleanUser}/public_html/wp-content/cache -type f -mtime +7 -delete`,
        emailOutput: false,
        status: 'active',
        lastRun: new Date(Date.now() - 86400000).toISOString(),
      },
    ];

    const initialFtpAccounts: CpanelFtpAccount[] = [
      {
        id: 'ftp-1',
        username: `${cleanUser}`,
        homeDir: `/home/${cleanUser}`,
        quotaMb: 0,
        lastLogin: new Date(Date.now() - 3600000 * 8).toISOString(),
      },
      {
        id: 'ftp-2',
        username: `deployer@${domain}`,
        homeDir: `/home/${cleanUser}/public_html`,
        quotaMb: 5000,
        lastLogin: new Date(Date.now() - 3600000 * 24).toISOString(),
      },
    ];

    const initialPhpConfig: CpanelPhpDirectives = {
      version: service.phpVersion?.replace(/[^0-9.]/g, '') || '8.3',
      memoryLimit: '512M',
      maxExecutionTime: 300,
      uploadMaxFilesize: '128M',
      postMaxSize: '128M',
      displayErrors: false,
      allowUrlFopen: true,
      opcacheEnabled: true,
      extensions: ['opcache', 'redis', 'imagick', 'pdo_mysql', 'curl', 'gd', 'zip', 'bcmath', 'intl', 'exif'],
    };

    const initialApps: WhmcsSoftaculousApp[] = [
      {
        id: 'app-wp-1',
        name: 'WordPress',
        category: 'CMS',
        version: '6.6.1',
        installedUrl: `https://${domain}`,
        installedPath: `/public_html`,
        dbName: `${cleanUser}_wp742`,
        installedDate: service.startDate || '2025-01-01',
        autoUpdate: true,
        adminUsername: `${cleanUser}_admin`,
        adminEmail: `admin@${domain}`,
      },
    ];

    const newState: CpanelAccountState = {
      serviceId: service.id,
      domain,
      cpanelUser: cleanUser,
      ipAddress: service.ipAddress || '198.51.100.42',
      serverHostname: 'whm01.accra.celoxaghana.online',
      theme: 'jupiter',
      isSuspended,
      suspensionReason,
      files: initialFiles,
      databases: initialDatabases,
      databaseUsers: [
        { username: `${cleanUser}_admin`, assignedDbs: [`${cleanUser}_wp742`] },
        { username: `${cleanUser}_app`, assignedDbs: [`${cleanUser}_analytics`] },
      ],
      emails: initialEmails,
      subdomains: initialSubdomains,
      dnsRecords: initialDnsRecords,
      cronJobs: initialCronJobs,
      ftpAccounts: initialFtpAccounts,
      phpConfig: initialPhpConfig,
      apps: initialApps,
      sslStatus: {
        domain,
        issuer: "Let's Encrypt Authority X3 (RSA 4096-bit)",
        validUntil: new Date(Date.now() + 3600000 * 24 * 85).toISOString().split('T')[0],
        isAutoSslActive: true,
        coveredDomains: [domain, `www.${domain}`, `mail.${domain}`, `cpanel.${domain}`, `api.${domain}`, `app.${domain}`],
      },
      metrics: {
        diskUsageMb: service.diskUsageMb || 3420,
        diskLimitMb: service.diskLimitMb || 50000,
        bandwidthUsageGb: service.bandwidthUsageGb || 62.5,
        bandwidthLimitGb: service.bandwidthLimitGb || 1000,
        ramUsageMb: 480,
        ramLimitMb: 2048,
        cpuPercent: 12,
        iops: 120,
        entryProcesses: 3,
        maxEntryProcesses: 25,
        inodesUsed: 42150,
        inodesLimit: 500000,
      },
      webmailMessages: [
        {
          id: 'msg-1',
          mailbox: `admin@${domain}`,
          from: 'ApexDomain Cloud NOC <noc@celoxaghana.online>',
          to: `admin@${domain}`,
          subject: '⚡ cPanel AutoSSL Certificate Successfully Provisioned',
          date: new Date(Date.now() - 3600000 * 2).toLocaleDateString() + ' 09:30 AM',
          preview: `AutoSSL has successfully renewed SSL certificates for ${domain} and all its subdomains.`,
          body: `Dear Administrator,\n\nAutoSSL has verified domain DNS validation records and installed an updated 4096-bit TLS certificate for ${domain}, covering:\n- ${domain}\n- www.${domain}\n- mail.${domain}\n- cpanel.${domain}\n\nSecurity Status: Active & Secured\nNext Automatic Renewal: in 85 days.\n\nBest Regards,\nApexDomain / Celoxa Cloud Operations`,
          unread: true,
        },
        {
          id: 'msg-2',
          mailbox: `info@${domain}`,
          from: 'Ghana Interbank Payment Systems <settlements@ghipss.net>',
          to: `info@${domain}`,
          subject: 'Paystack Settlement & Mobile Money Gateway Ready',
          date: new Date(Date.now() - 3600000 * 24).toLocaleDateString() + ' 14:15 PM',
          preview: 'Your automated Paystack API and GhIPSS MoMo settlement channel is fully configured.',
          body: `Hello,\n\nYour merchant integration on ${domain} is live and ready to process instant payments in GHS and USD.\n\nThank you for choosing ApexDomain Hosting.`,
          unread: false,
        },
      ],
      recentLogs: [
        {
          id: 'log-1',
          timestamp: new Date(Date.now() - 60000).toLocaleTimeString(),
          type: 'access',
          message: `GET / HTTP/2 200 - 154.160.10.45 [Mozilla/5.0 Chrome/124.0]`,
          ip: '154.160.10.45',
        },
        {
          id: 'log-2',
          timestamp: new Date(Date.now() - 180000).toLocaleTimeString(),
          type: 'autossl',
          message: `AutoSSL: TLS Handshake validated on port 443 for ${domain}`,
        },
        {
          id: 'log-3',
          timestamp: new Date(Date.now() - 360000).toLocaleTimeString(),
          type: 'security',
          message: `ModSecurity: Rule 99401 checked - 0 violations detected`,
        },
      ],
    };

    this.accountsCache[key] = newState;
    this.saveToStorage();
    return newState;
  }

  public saveAccountState(state: CpanelAccountState) {
    const key = state.serviceId || state.domain;
    this.accountsCache[key] = state;
    this.saveToStorage();
    this.notify();
  }

  // -------------------------------------------------------------
  // FILE MANAGER OPERATIONS
  // -------------------------------------------------------------
  public addFile(serviceId: string, file: Partial<CpanelFileItem>): CpanelFileItem {
    const state = this.accountsCache[serviceId];
    if (!state) throw new Error('Account state not found');

    const newFile: CpanelFileItem = {
      id: `f-${Date.now()}`,
      name: file.name || 'new_file.txt',
      path: file.path || `/public_html/${file.name || 'new_file.txt'}`,
      isDirectory: Boolean(file.isDirectory),
      sizeBytes: file.sizeBytes || (file.content ? new Blob([file.content]).size : 0),
      lastModified: new Date().toISOString(),
      permissions: file.permissions || (file.isDirectory ? '0755' : '0644'),
      content: file.content || '',
      mimeType: file.mimeType || (file.isDirectory ? undefined : 'text/plain'),
    };

    state.files.push(newFile);
    state.metrics.inodesUsed += 1;
    state.metrics.diskUsageMb += Number((newFile.sizeBytes / (1024 * 1024)).toFixed(2));
    this.saveAccountState(state);
    return newFile;
  }

  public updateFile(serviceId: string, fileId: string, updates: Partial<CpanelFileItem>) {
    const state = this.accountsCache[serviceId];
    if (!state) return;

    state.files = state.files.map((f) => {
      if (f.id === fileId || f.path === updates.path) {
        const updated = { ...f, ...updates, lastModified: new Date().toISOString() };
        if (updates.content !== undefined) {
          updated.sizeBytes = new Blob([updates.content]).size;
        }
        return updated;
      }
      return f;
    });

    this.saveAccountState(state);
  }

  public deleteFile(serviceId: string, fileId: string) {
    const state = this.accountsCache[serviceId];
    if (!state) return;

    const target = state.files.find((f) => f.id === fileId);
    state.files = state.files.filter((f) => f.id !== fileId);
    if (target) {
      state.metrics.inodesUsed = Math.max(0, state.metrics.inodesUsed - 1);
    }
    this.saveAccountState(state);
  }

  // -------------------------------------------------------------
  // DATABASE OPERATIONS
  // -------------------------------------------------------------
  public createDatabase(serviceId: string, dbNameRaw: string, dbUserRaw?: string): WhmcsCpanelDatabase {
    const state = this.accountsCache[serviceId];
    if (!state) throw new Error('Account not found');

    const prefix = state.cpanelUser ? `${state.cpanelUser}_` : '';
    const cleanDbName = dbNameRaw.startsWith(prefix) ? dbNameRaw : `${prefix}${dbNameRaw}`;
    const cleanDbUser = dbUserRaw 
      ? (dbUserRaw.startsWith(prefix) ? dbUserRaw : `${prefix}${dbUserRaw}`) 
      : `${prefix}usr`;

    const newDb: WhmcsCpanelDatabase = {
      id: `db-${Date.now()}`,
      dbName: cleanDbName,
      dbUser: cleanDbUser,
      sizeMb: 0.1,
      collation: 'utf8mb4_unicode_ci',
      privileges: ['ALL PRIVILEGES'],
      tables: [
        { name: 'app_settings', rows: 12, sizeKb: 16 },
        { name: 'users', rows: 1, sizeKb: 8 },
      ],
    };

    state.databases.push(newDb);
    if (!state.databaseUsers.some(u => u.username === cleanDbUser)) {
      state.databaseUsers.push({ username: cleanDbUser, assignedDbs: [cleanDbName] });
    } else {
      const userObj = state.databaseUsers.find(u => u.username === cleanDbUser);
      if (userObj && !userObj.assignedDbs.includes(cleanDbName)) {
        userObj.assignedDbs.push(cleanDbName);
      }
    }

    state.metrics.diskUsageMb += 0.1;
    this.saveAccountState(state);
    return newDb;
  }

  public deleteDatabase(serviceId: string, dbId: string) {
    const state = this.accountsCache[serviceId];
    if (!state) return;

    state.databases = state.databases.filter((d) => d.id !== dbId);
    this.saveAccountState(state);
  }

  // -------------------------------------------------------------
  // EMAIL OPERATIONS
  // -------------------------------------------------------------
  public createEmail(serviceId: string, prefix: string, quotaMb: number = 2048): WhmcsCpanelEmailAccount {
    const state = this.accountsCache[serviceId];
    if (!state) throw new Error('Account not found');

    const newEmail: WhmcsCpanelEmailAccount = {
      id: `em-${Date.now()}`,
      email: `${prefix}@${state.domain}`,
      usageMb: 0,
      quotaMb,
      hasWebmail: true,
      spamScore: 5,
    };

    state.emails.push(newEmail);
    this.saveAccountState(state);
    return newEmail;
  }

  public deleteEmail(serviceId: string, emailId: string) {
    const state = this.accountsCache[serviceId];
    if (!state) return;
    state.emails = state.emails.filter((e) => e.id !== emailId);
    this.saveAccountState(state);
  }

  public sendWebmail(serviceId: string, from: string, to: string, subject: string, body: string) {
    const state = this.accountsCache[serviceId];
    if (!state) return;

    if (!state.webmailMessages) state.webmailMessages = [];
    state.webmailMessages.unshift({
      id: `msg-${Date.now()}`,
      mailbox: from,
      from,
      to,
      subject,
      date: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      preview: body.slice(0, 80),
      body,
      unread: false,
    });

    this.saveAccountState(state);
  }

  // -------------------------------------------------------------
  // SUBDOMAINS & DNS
  // -------------------------------------------------------------
  public createSubdomain(serviceId: string, prefix: string, docRoot?: string): CpanelSubdomain {
    const state = this.accountsCache[serviceId];
    if (!state) throw new Error('Account not found');

    const cleanPrefix = prefix.replace(/\./g, '').toLowerCase();
    const subdomain = `${cleanPrefix}.${state.domain}`;
    const targetDocRoot = docRoot || `/public_html/${cleanPrefix}`;

    const newSub: CpanelSubdomain = {
      id: `sub-${Date.now()}`,
      subdomain,
      rootDomain: state.domain,
      documentRoot: targetDocRoot,
      sslStatus: 'active',
      phpVersion: state.phpConfig.version || '8.3',
    };

    state.subdomains.push(newSub);
    // Add DNS CNAME
    state.dnsRecords.push({
      id: `dns-sub-${Date.now()}`,
      type: 'CNAME',
      name: `${subdomain}.`,
      value: `${state.domain}.`,
      ttl: 14400,
    });

    this.saveAccountState(state);
    return newSub;
  }

  public deleteSubdomain(serviceId: string, subId: string) {
    const state = this.accountsCache[serviceId];
    if (!state) return;
    state.subdomains = state.subdomains.filter((s) => s.id !== subId);
    this.saveAccountState(state);
  }

  public addDnsRecord(serviceId: string, record: Omit<CpanelDnsRecord, 'id'>): CpanelDnsRecord {
    const state = this.accountsCache[serviceId];
    if (!state) throw new Error('Account not found');

    const newRec: CpanelDnsRecord = {
      ...record,
      id: `dns-${Date.now()}`,
    };
    state.dnsRecords.push(newRec);
    this.saveAccountState(state);
    return newRec;
  }

  public deleteDnsRecord(serviceId: string, recordId: string) {
    const state = this.accountsCache[serviceId];
    if (!state) return;
    state.dnsRecords = state.dnsRecords.filter((r) => r.id !== recordId);
    this.saveAccountState(state);
  }

  // -------------------------------------------------------------
  // SOFTACULOUS APP INSTALLER
  // -------------------------------------------------------------
  public installSoftaculousApp(
    serviceId: string,
    appName: string,
    category: 'CMS' | 'E-Commerce' | 'Framework' | 'Forum' | 'Wiki',
    installPath: string = '',
    adminUser: string = 'admin',
    adminEmail: string = ''
  ): WhmcsSoftaculousApp {
    const state = this.accountsCache[serviceId];
    if (!state) throw new Error('Account not found');

    const cleanPath = installPath.replace(/^\//, '');
    const installedUrl = `https://${state.domain}${cleanPath ? `/${cleanPath}` : ''}`;
    const installedPath = `/public_html${cleanPath ? `/${cleanPath}` : ''}`;
    const dbName = `${state.cpanelUser}_app${Math.floor(Math.random() * 900 + 100)}`;

    const newApp: WhmcsSoftaculousApp = {
      id: `app-${Date.now()}`,
      name: appName,
      category,
      version: appName === 'WordPress' ? '6.6.1' : '4.2.0',
      installedUrl,
      installedPath,
      dbName,
      installedDate: new Date().toISOString().split('T')[0],
      autoUpdate: true,
      adminUsername: adminUser,
      adminEmail: adminEmail || `admin@${state.domain}`,
    };

    state.apps.push(newApp);
    this.createDatabase(serviceId, dbName, `${state.cpanelUser}_admin`);
    this.saveAccountState(state);
    return newApp;
  }

  public deleteSoftaculousApp(serviceId: string, appId: string) {
    const state = this.accountsCache[serviceId];
    if (!state) return;
    state.apps = state.apps.filter((a) => a.id !== appId);
    this.saveAccountState(state);
  }

  // -------------------------------------------------------------
  // AUTOSSL & SECURITY
  // -------------------------------------------------------------
  public async runAutoSsl(serviceId: string): Promise<{ success: boolean; message: string }> {
    const state = this.accountsCache[serviceId];
    if (!state) throw new Error('Account not found');

    // Simulate real DNS token check and certificate generation
    await new Promise((res) => setTimeout(res, 1200));

    state.sslStatus = {
      domain: state.domain,
      issuer: "Let's Encrypt Authority X3 (RSA 4096-bit Anycast)",
      validUntil: new Date(Date.now() + 3600000 * 24 * 90).toISOString().split('T')[0],
      isAutoSslActive: true,
      coveredDomains: [
        state.domain,
        `www.${state.domain}`,
        `mail.${state.domain}`,
        `cpanel.${state.domain}`,
        `webmail.${state.domain}`,
        ...state.subdomains.map((s) => s.subdomain),
      ],
    };

    state.recentLogs?.unshift({
      id: `log-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString(),
      type: 'autossl',
      message: `AutoSSL renewal succeeded for ${state.domain} (coverage: 100%).`,
    });

    this.saveAccountState(state);
    return {
      success: true,
      message: `AutoSSL successfully provisioned Let's Encrypt 4096-bit TLS certificate for ${state.domain} and all aliases.`,
    };
  }

  // -------------------------------------------------------------
  // CRON JOBS
  // -------------------------------------------------------------
  public addCronJob(serviceId: string, cron: Omit<CpanelCronJob, 'id' | 'status'>): CpanelCronJob {
    const state = this.accountsCache[serviceId];
    if (!state) throw new Error('Account not found');

    const newJob: CpanelCronJob = {
      ...cron,
      id: `cron-${Date.now()}`,
      status: 'active',
      lastRun: 'Pending scheduled trigger',
    };
    state.cronJobs.push(newJob);
    this.saveAccountState(state);
    return newJob;
  }

  public deleteCronJob(serviceId: string, cronId: string) {
    const state = this.accountsCache[serviceId];
    if (!state) return;
    state.cronJobs = state.cronJobs.filter((c) => c.id !== cronId);
    this.saveAccountState(state);
  }

  // -------------------------------------------------------------
  // INTERACTIVE TERMINAL SIMULATION
  // -------------------------------------------------------------
  public executeTerminalCommand(serviceId: string, command: string): string {
    const state = this.accountsCache[serviceId];
    const cmd = command.trim();
    const cleanUser = state?.cpanelUser || 'user';
    const domain = state?.domain || 'domain.com';

    if (!cmd) return '';

    if (cmd === 'clear') {
      return '__CLEAR__';
    }

    if (cmd === 'help') {
      return `Available cPanel CLI commands:\n  ls [-la]             List directory contents\n  pwd                  Print working directory\n  cat <file>           Display file contents\n  whoami               Current authenticated user\n  php -v               Show active PHP CLI version\n  php -m               List compiled PHP extensions\n  wp <cmd>             WP-CLI WordPress manager\n  composer -V          Composer dependency manager\n  mysql -V             MySQL database server version\n  df -h                Disk filesystem usage\n  uptime               Server node load average\n  date                 Current server system time\n  clear                Clear terminal screen`;
    }

    if (cmd === 'pwd') {
      return `/home/${cleanUser}/public_html`;
    }

    if (cmd === 'whoami') {
      return `${cleanUser} (uid=1001 gid=1001)`;
    }

    if (cmd === 'date') {
      return new Date().toUTCString();
    }

    if (cmd === 'uptime') {
      return ` 12:44:02 up 142 days,  8:12,  1 user,  load average: 0.14, 0.22, 0.18`;
    }

    if (cmd === 'php -v') {
      return `PHP ${state?.phpConfig.version || '8.3.4'} (cli) (built: Feb 20 2026 14:12:08) (NTS)\nCopyright (c) The PHP Group\nZend Engine v4.3.4, Copyright (c) Zend Technologies\n    with Zend OPcache v8.3.4, Copyright (c), by Zend Technologies`;
    }

    if (cmd === 'php -m') {
      return `[PHP Modules]\nbcmath\nCore\nctype\ncurl\ndate\ndom\nexif\nfileinfo\nfilter\nftp\ngd\nhash\niconv\nimagick\nintl\njson\nlibxml\nmbstring\nmysqli\nopcache\nopenssl\npdo\npdo_mysql\nPhar\nposix\nreadline\nredis\nReflection\nsession\nSimpleXML\nsoap\nsockets\nSPL\nstandard\ntokenizer\nxml\nxmlreader\nxmlwriter\nzip\nzlib`;
    }

    if (cmd === 'mysql -V' || cmd === 'mysql --version') {
      return `mysql  Ver 8.0.36-0ubuntu0.22.04.1 for Linux on x86_64 ((Ubuntu))`;
    }

    if (cmd === 'composer -V' || cmd === 'composer --version') {
      return `Composer version 2.7.1 2026-02-09 15:20:00`;
    }

    if (cmd.startsWith('wp')) {
      if (cmd === 'wp --version' || cmd === 'wp version') {
        return `WP-CLI 2.10.0 (CLI environment active)`;
      }
      if (cmd.includes('core version')) {
        return `WordPress 6.6.1 (Latest Stable Release)`;
      }
      if (cmd.includes('plugin list')) {
        return `+------------------+----------+--------+---------+\n| name             | status   | update | version |\n+------------------+----------+--------+---------+\n| litespeed-cache  | active   | none   | 6.2.0.1 |\n| wordfence        | active   | none   | 7.11.5  |\n| contact-form-7   | active   | none   | 5.9.3   |\n+------------------+----------+--------+---------+`;
      }
      return `Success: WP-CLI executed command on ${domain} database.`;
    }

    if (cmd === 'ls' || cmd === 'ls -l' || cmd === 'ls -la' || cmd === 'dir') {
      if (!state) return 'public_html  ssl  logs  mail';
      const fileLines = state.files
        .filter((f) => f.path.startsWith('/public_html'))
        .map((f) => {
          const type = f.isDirectory ? 'd' : '-';
          const perm = f.permissions === '0755' ? 'rwxr-xr-x' : 'rw-r--r--';
          return `${type}${perm} 1 ${cleanUser} ${cleanUser} ${f.sizeBytes.toString().padStart(6)} ${new Date(f.lastModified).toLocaleDateString()} ${f.name}`;
        })
        .join('\n');
      return fileLines || `total 24\n-rw-r--r-- 1 ${cleanUser} ${cleanUser} 1240 Jan 15 10:20 index.php\n-rw-r--r-- 1 ${cleanUser} ${cleanUser}  480 Jan 15 10:21 .htaccess\n-rw------- 1 ${cleanUser} ${cleanUser} 3180 Jan 15 10:22 wp-config.php`;
    }

    if (cmd.startsWith('cat ')) {
      const fileName = cmd.replace('cat ', '').trim();
      const target = state?.files.find((f) => f.name === fileName || f.path === `/public_html/${fileName}`);
      if (target && target.content) {
        return target.content;
      }
      return `cat: ${fileName}: No such file or directory`;
    }

    if (cmd === 'df -h') {
      const diskUsed = state?.metrics.diskUsageMb || 3420;
      const diskLimit = state?.metrics.diskLimitMb || 50000;
      return `Filesystem      Size  Used Avail Use% Mounted on\n/dev/nvme0n1    ${(diskLimit/1024).toFixed(0)}G  ${(diskUsed/1024).toFixed(1)}G   ${((diskLimit - diskUsed)/1024).toFixed(1)}G   ${Math.round((diskUsed/diskLimit)*100)}% /home/${cleanUser}`;
    }

    return `bash: ${cmd}: command not found (type 'help' for available cPanel CLI tools)`;
  }
}

export const cpanelServiceEngine = new CpanelServiceEngine();
