import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { resellerGatewayService } from './resellerGatewayService.js';

const PORTABLE_DB_FILE = path.resolve(process.cwd(), '.server_portable_db.json');
const SNAPSHOTS_FILE = path.resolve(process.cwd(), '.server_db_snapshots.json');
const MAX_SNAPSHOTS = 10;
const ROOT_ADMIN_EMAIL = 'baffourgideon05@gmail.com';

export type DatabaseAttachmentStatus = 'ATTACHED' | 'DETACHED_WIPED';

export interface PortableTableCounts {
  users: number;
  walletTransactions: number;
  domainOwnership: number;
  purchasedDomainsLedger: number;
  hostingPackages: number;
  hostingPlans: number;
  paymentSubmissions: number;
  supportTickets: number;
  tlds: number;
  auditLogs: number;
  provisionedAccounts: number;
  resellerQueue: number;
}

export interface StoredPortableDatabase {
  schemaVersion: '3.0.0';
  status: DatabaseAttachmentStatus;
  siteOrigin: string;
  lastSyncedAt: string;
  lastSyncedBy: string;
  lastWipedAt?: string;
  lastWipedBy?: string;
  lastRestoredAt?: string;
  lastRestoredBy?: string;
  sha256: string;
  clientState: Record<string, any> | null;
  tableCounts: PortableTableCounts;
  totalRecords: number;
}

export interface PortableSnapshotMeta {
  id: string;
  name: string;
  description: string;
  type: 'manual' | 'pre_restore_safety' | 'pre_wipe_safety' | 'auto_sync';
  timestamp: string;
  createdBy: string;
  totalRecords: number;
  sizeBytes: number;
  sizeKb: string;
  checksum: string;
  status: 'healthy';
}

interface StoredSnapshot extends PortableSnapshotMeta {
  bundle: PortableArchiveBundle;
}

export interface PortableArchiveBundle {
  format: 'CELOXA_PORTABLE_DATABASE';
  schemaVersion: '3.0.0';
  exportedAt: string;
  exportedBy: string;
  sourceOrigin: string;
  secretsStripped: true;
  sha256: string;
  tableCounts: PortableTableCounts;
  totalRecords: number;
  clientState: Record<string, any>;
  serverState: {
    resellerGateway: ReturnType<typeof resellerGatewayService.exportPortableState>;
  };
}

const SECRET_KEY_PATTERN = /(secret|password|passwd|private_?key|api_?key|api_?token|access_?token|webhook_?secret|smtp_?pass|bearer)/i;

function stripSecretsDeep(value: any, parentKey = ''): any {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripSecretsDeep(item));
  }
  if (typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      if (SECRET_KEY_PATTERN.test(k) && typeof v === 'string' && v.trim().length > 0) {
        // Keep Paystack public keys, but strip secret keys/passwords/tokens
        if (/public/i.test(k)) {
          out[k] = v;
        } else {
          out[k] = '';
        }
      } else {
        out[k] = stripSecretsDeep(v, k);
      }
    }
    return out;
  }
  if (typeof value === 'string' && SECRET_KEY_PATTERN.test(parentKey) && !/public/i.test(parentKey)) {
    return '';
  }
  return value;
}

function computeCanonicalSha256(payload: unknown): string {
  const json = JSON.stringify(payload);
  return crypto.createHash('sha256').update(json, 'utf8').digest('hex');
}

function countTables(clientState: Record<string, any> | null): { counts: PortableTableCounts; total: number } {
  const resellerExport = resellerGatewayService.exportPortableState();
  const s = clientState || {};
  const counts: PortableTableCounts = {
    users: Array.isArray(s.users) ? s.users.length : 0,
    walletTransactions: Array.isArray(s.walletTransactions) ? s.walletTransactions.length : 0,
    domainOwnership: Array.isArray(s.domainOwnership) ? s.domainOwnership.length : 0,
    purchasedDomainsLedger: Array.isArray(s.purchasedDomainsLedger) ? s.purchasedDomainsLedger.length : 0,
    hostingPackages: Array.isArray(s.hostingPackages) ? s.hostingPackages.length : 0,
    hostingPlans: Array.isArray(s.hostingPlans) ? s.hostingPlans.length : 0,
    paymentSubmissions: Array.isArray(s.paymentSubmissions) ? s.paymentSubmissions.length : 0,
    supportTickets: Array.isArray(s.supportTickets) ? s.supportTickets.length : 0,
    tlds: Array.isArray(s.tlds) ? s.tlds.length : 0,
    auditLogs: Array.isArray(s.auditLogs) ? s.auditLogs.length : 0,
    provisionedAccounts: Array.isArray(s.provisionedAccounts) ? s.provisionedAccounts.length : 0,
    resellerQueue: Array.isArray(resellerExport.queue) ? resellerExport.queue.length : 0,
  };
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  return { counts, total };
}

function buildWipedClientState(previousState: Record<string, any> | null, actorEmail: string): Record<string, any> {
  const prev = previousState || {};
  const existingUsers = Array.isArray(prev.users) ? prev.users : [];
  const rootAdmin = existingUsers.find(
    (u: any) =>
      typeof u?.email === 'string' &&
      (u.email.toLowerCase() === ROOT_ADMIN_EMAIL.toLowerCase() ||
        u.email.toLowerCase() === actorEmail.toLowerCase())
  );

  const preservedAdmin = rootAdmin
    ? {
        ...rootAdmin,
        walletBalance: 0,
        prepaidBalance: 0,
        accountBalance: 0,
      }
    : {
        id: 'usr-root-admin',
        email: ROOT_ADMIN_EMAIL,
        fullName: 'Root Super Administrator',
        role: 'super_admin',
        status: 'active',
        walletBalance: 0,
        createdAt: new Date().toISOString(),
      };

  const now = new Date().toISOString();
  return {
    ...prev,
    version: prev.version || '2.0.0',
    lastUpdated: now,
    users: [preservedAdmin],
    walletTransactions: [],
    domainOwnership: [],
    purchasedDomainsLedger: [],
    hostingPackages: [],
    provisionedAccounts: [],
    paymentSubmissions: [],
    supportTickets: [],
    persistentCart: [],
    staffInvitations: [],
    loginActivity: [],
    clientApiKeys: [],
    clientNameserverRequests: [],
    invoices: [],
    orders: [],
    auditLogs: [
      {
        id: `aud-wipe-${Date.now()}`,
        timestamp: now,
        action: 'DATABASE_DETACHED_WIPED',
        module: 'Portable Database Engine',
        details: 'Database detached and all customer, payment, wallet, domain, hosting, and ticket records cleared. Root admin preserved.',
        actor: actorEmail,
        ipAddress: 'server',
        status: 'success',
      },
    ],
  };
}

class PortableDatabaseService {
  private db: StoredPortableDatabase;
  private snapshots: StoredSnapshot[] = [];

  constructor() {
    this.db = this.loadDb();
    this.snapshots = this.loadSnapshots();
  }

  private loadDb(): StoredPortableDatabase {
    try {
      if (fs.existsSync(PORTABLE_DB_FILE)) {
        const raw = fs.readFileSync(PORTABLE_DB_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && parsed.schemaVersion === '3.0.0') {
          return parsed;
        }
      }
    } catch (err) {
      console.warn('[PortableDB] Failed to load persisted DB file, starting fresh:', err);
    }
    const { counts, total } = countTables(null);
    return {
      schemaVersion: '3.0.0',
      status: 'ATTACHED',
      siteOrigin: process.env.APP_URL || 'local',
      lastSyncedAt: new Date().toISOString(),
      lastSyncedBy: 'system',
      sha256: computeCanonicalSha256({ clientState: null, reseller: resellerGatewayService.exportPortableState() }),
      clientState: null,
      tableCounts: counts,
      totalRecords: total,
    };
  }

  private saveDb(): void {
    try {
      const tmp = `${PORTABLE_DB_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.db, null, 2), { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(tmp, PORTABLE_DB_FILE);
    } catch (err) {
      console.error('[PortableDB] Failed to persist DB file:', err);
    }
  }

  private loadSnapshots(): StoredSnapshot[] {
    try {
      if (fs.existsSync(SNAPSHOTS_FILE)) {
        const raw = fs.readFileSync(SNAPSHOTS_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.slice(0, MAX_SNAPSHOTS);
        }
      }
    } catch (err) {
      console.warn('[PortableDB] Failed to load snapshots file:', err);
    }
    return [];
  }

  private saveSnapshots(): void {
    try {
      const trimmed = this.snapshots.slice(0, MAX_SNAPSHOTS);
      this.snapshots = trimmed;
      const tmp = `${SNAPSHOTS_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(trimmed), { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(tmp, SNAPSHOTS_FILE);
    } catch (err) {
      console.error('[PortableDB] Failed to save snapshots file:', err);
    }
  }

  public getStatus() {
    const { counts, total } = countTables(this.db.clientState);
    this.db.tableCounts = counts;
    this.db.totalRecords = total;

    let storageBytes = 0;
    try {
      if (fs.existsSync(PORTABLE_DB_FILE)) {
        storageBytes = fs.statSync(PORTABLE_DB_FILE).size;
      }
    } catch {
      storageBytes = 0;
    }

    return {
      schemaVersion: this.db.schemaVersion,
      attachmentStatus: this.db.status,
      hasSyncedClientState: this.db.clientState !== null,
      siteOrigin: this.db.siteOrigin,
      lastSyncedAt: this.db.lastSyncedAt,
      lastSyncedBy: this.db.lastSyncedBy,
      lastWipedAt: this.db.lastWipedAt || null,
      lastWipedBy: this.db.lastWipedBy || null,
      lastRestoredAt: this.db.lastRestoredAt || null,
      lastRestoredBy: this.db.lastRestoredBy || null,
      sha256: this.db.sha256,
      tableCounts: counts,
      totalRecords: total,
      snapshotsCount: this.snapshots.length,
      storageBytes,
      storageFormatted: storageBytes >= 1024 * 1024
        ? `${(storageBytes / (1024 * 1024)).toFixed(2)} MB`
        : `${(storageBytes / 1024).toFixed(1)} KB`,
    };
  }

  public syncClientState(clientState: Record<string, any>, actorEmail: string, siteOrigin?: string) {
    if (!clientState || typeof clientState !== 'object' || Array.isArray(clientState)) {
      throw new Error('Invalid clientState payload.');
    }
    const sanitized = stripSecretsDeep(clientState);
    const { counts, total } = countTables(sanitized);
    const serverReseller = resellerGatewayService.exportPortableState();
    const sha256 = computeCanonicalSha256({ clientState: sanitized, serverState: { resellerGateway: serverReseller } });

    this.db = {
      ...this.db,
      status: 'ATTACHED',
      siteOrigin: siteOrigin || this.db.siteOrigin || 'unknown',
      lastSyncedAt: new Date().toISOString(),
      lastSyncedBy: actorEmail,
      sha256,
      clientState: sanitized,
      tableCounts: counts,
      totalRecords: total,
    };
    this.saveDb();
    return this.getStatus();
  }

  public getPortableClientState() {
    return {
      attachmentStatus: this.db.status,
      hasSyncedClientState: this.db.clientState !== null,
      lastSyncedAt: this.db.lastSyncedAt,
      sha256: this.db.sha256,
      tableCounts: this.db.tableCounts,
      totalRecords: this.db.totalRecords,
      clientState: this.db.clientState,
    };
  }

  public buildExportBundle(
    actorEmail: string,
    overrideClientState?: Record<string, any>,
    siteOrigin?: string
  ): PortableArchiveBundle {
    const rawState = overrideClientState && typeof overrideClientState === 'object'
      ? overrideClientState
      : this.db.clientState || {};
    const sanitizedClientState = stripSecretsDeep(rawState);

    // Keep server mirror up to date if fresh state was supplied
    if (overrideClientState && typeof overrideClientState === 'object' && this.db.status === 'ATTACHED') {
      this.syncClientState(sanitizedClientState, actorEmail, siteOrigin);
    }

    const serverReseller = resellerGatewayService.exportPortableState();
    const { counts, total } = countTables(sanitizedClientState);
    const corePayload = {
      clientState: sanitizedClientState,
      serverState: {
        resellerGateway: serverReseller,
      },
    };
    const sha256 = computeCanonicalSha256(corePayload);

    return {
      format: 'CELOXA_PORTABLE_DATABASE',
      schemaVersion: '3.0.0',
      exportedAt: new Date().toISOString(),
      exportedBy: actorEmail,
      sourceOrigin: siteOrigin || this.db.siteOrigin || 'unknown',
      secretsStripped: true,
      sha256,
      tableCounts: counts,
      totalRecords: total,
      clientState: sanitizedClientState,
      serverState: {
        resellerGateway: serverReseller,
      },
    };
  }

  public createSnapshot(
    name: string,
    description: string,
    type: PortableSnapshotMeta['type'],
    actorEmail: string,
    overrideClientState?: Record<string, any>
  ): PortableSnapshotMeta {
    const bundle = this.buildExportBundle(actorEmail, overrideClientState);
    const serialized = JSON.stringify(bundle);
    const sizeBytes = Buffer.byteLength(serialized, 'utf8');
    const snap: StoredSnapshot = {
      id: `snap-srv-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      name: String(name || 'Manual Snapshot').slice(0, 120),
      description: String(description || '').slice(0, 300),
      type,
      timestamp: new Date().toISOString(),
      createdBy: actorEmail,
      totalRecords: bundle.totalRecords,
      sizeBytes,
      sizeKb: sizeBytes >= 1024 * 1024
        ? `${(sizeBytes / (1024 * 1024)).toFixed(2)} MB`
        : `${(sizeBytes / 1024).toFixed(1)} KB`,
      checksum: bundle.sha256.slice(0, 16),
      status: 'healthy',
      bundle,
    };
    this.snapshots.unshift(snap);
    this.saveSnapshots();
    const { bundle: _omit, ...meta } = snap;
    return meta;
  }

  public listSnapshots(): PortableSnapshotMeta[] {
    return this.snapshots.map(({ bundle: _omit, ...meta }) => meta);
  }

  public restoreBundle(
    rawPayload: any,
    actorEmail: string,
    options?: { createSafetySnapshot?: boolean; verifyChecksum?: boolean; siteOrigin?: string }
  ) {
    if (!rawPayload || typeof rawPayload !== 'object') {
      throw new Error('Backup payload must be a valid JSON object.');
    }

    const createSafety = options?.createSafetySnapshot !== false;
    let safetySnapshot: PortableSnapshotMeta | null = null;
    if (createSafety && this.db.clientState) {
      safetySnapshot = this.createSnapshot(
        `Pre-Restore Safety Snapshot (${new Date().toLocaleTimeString()})`,
        'Automatic rollback point created before restoring a portable database archive.',
        'pre_restore_safety',
        actorEmail
      );
    }

    let extractedClientState: Record<string, any> | null = null;
    let extractedResellerState: any = null;
    let detectedFormat = 'v3_portable';

    // Format A: v3 Portable Bundle (.celoxadb.json)
    if (rawPayload.format === 'CELOXA_PORTABLE_DATABASE' && rawPayload.clientState && typeof rawPayload.clientState === 'object') {
      if (options?.verifyChecksum !== false && typeof rawPayload.sha256 === 'string' && rawPayload.sha256.length === 64) {
        const expected = computeCanonicalSha256({
          clientState: rawPayload.clientState,
          serverState: rawPayload.serverState || { resellerGateway: {} },
        });
        if (expected !== rawPayload.sha256) {
          throw new Error('Checksum mismatch: this backup file appears corrupted or modified.');
        }
      }
      extractedClientState = rawPayload.clientState;
      extractedResellerState = rawPayload.serverState?.resellerGateway || null;
      detectedFormat = 'v3_portable';
    }
    // Format B: Legacy DatabaseBackupService JSON payload ({ metadata, data })
    else if (rawPayload.data && typeof rawPayload.data === 'object' && !Array.isArray(rawPayload.data)) {
      extractedClientState = rawPayload.data;
      detectedFormat = 'legacy_v2_json';
    }
    // Format C: Raw SystemDatabaseState object
    else if (Array.isArray(rawPayload.users) || Array.isArray(rawPayload.tlds) || rawPayload.settings) {
      extractedClientState = rawPayload;
      detectedFormat = 'raw_state';
    } else {
      throw new Error('Unrecognized backup format. Please upload a .celoxadb.json or standard Celoxa JSON backup file.');
    }

    const sanitizedClientState = stripSecretsDeep(extractedClientState);

    if (extractedResellerState && typeof extractedResellerState === 'object') {
      resellerGatewayService.restorePortableState(extractedResellerState);
    }

    const { counts, total } = countTables(sanitizedClientState);
    const serverReseller = resellerGatewayService.exportPortableState();
    const sha256 = computeCanonicalSha256({
      clientState: sanitizedClientState,
      serverState: { resellerGateway: serverReseller },
    });

    const now = new Date().toISOString();
    this.db = {
      schemaVersion: '3.0.0',
      status: 'ATTACHED',
      siteOrigin: options?.siteOrigin || this.db.siteOrigin || 'unknown',
      lastSyncedAt: now,
      lastSyncedBy: actorEmail,
      lastRestoredAt: now,
      lastRestoredBy: actorEmail,
      sha256,
      clientState: sanitizedClientState,
      tableCounts: counts,
      totalRecords: total,
    };
    this.saveDb();

    return {
      detectedFormat,
      safetySnapshot,
      status: this.getStatus(),
      clientState: sanitizedClientState,
    };
  }

  public restoreSnapshotById(snapshotId: string, actorEmail: string, siteOrigin?: string) {
    const found = this.snapshots.find((s) => s.id === snapshotId);
    if (!found) {
      throw new Error('Snapshot not found.');
    }
    return this.restoreBundle(found.bundle, actorEmail, {
      createSafetySnapshot: true,
      verifyChecksum: true,
      siteOrigin,
    });
  }

  public wipeAndDetachDatabase(
    confirmationPhrase: string,
    actorEmail: string,
    currentClientState?: Record<string, any>
  ) {
    if (String(confirmationPhrase || '').trim() !== 'WIPE DATABASE') {
      throw new Error('Confirmation phrase mismatch. You must type exactly: WIPE DATABASE');
    }

    // Always save an automatic pre-wipe safety snapshot so the admin can recover in 1 click
    const stateBeforeWipe = currentClientState && typeof currentClientState === 'object'
      ? currentClientState
      : this.db.clientState;

    const safetySnapshot = this.createSnapshot(
      `Pre-Wipe Safety Backup (${new Date().toLocaleString()})`,
      'Automatic safety backup taken right before detaching/wiping the database.',
      'pre_wipe_safety',
      actorEmail,
      stateBeforeWipe || undefined
    );

    const wipedClientState = buildWipedClientState(stateBeforeWipe, actorEmail);
    resellerGatewayService.wipeQueue();

    const { counts, total } = countTables(wipedClientState);
    const now = new Date().toISOString();
    this.db = {
      schemaVersion: '3.0.0',
      status: 'DETACHED_WIPED',
      siteOrigin: this.db.siteOrigin,
      lastSyncedAt: now,
      lastSyncedBy: actorEmail,
      lastWipedAt: now,
      lastWipedBy: actorEmail,
      sha256: computeCanonicalSha256({
        clientState: wipedClientState,
        serverState: { resellerGateway: resellerGatewayService.exportPortableState() },
      }),
      clientState: wipedClientState,
      tableCounts: counts,
      totalRecords: total,
    };
    this.saveDb();

    return {
      safetySnapshot,
      status: this.getStatus(),
      wipedClientState,
    };
  }

  public vacuum(): { freedBytes: number; freedFormatted: string } {
    const before = fs.existsSync(SNAPSHOTS_FILE) ? fs.statSync(SNAPSHOTS_FILE).size : 0;
    this.saveDb();
    this.saveSnapshots();
    const after = fs.existsSync(SNAPSHOTS_FILE) ? fs.statSync(SNAPSHOTS_FILE).size : 0;
    const freedBytes = Math.max(0, before - after);
    return {
      freedBytes,
      freedFormatted: `${(freedBytes / 1024).toFixed(1)} KB`,
    };
  }
}

export const portableDatabaseService = new PortableDatabaseService();
