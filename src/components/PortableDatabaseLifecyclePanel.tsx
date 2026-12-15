import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Database,
  Download,
  Upload,
  RefreshCw,
  Trash2,
  RotateCcw,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  CloudUpload,
  CloudDownload,
  Sparkles,
  Lock,
  HardDrive,
} from 'lucide-react';
import { securityFetch } from '../services/securityApi';
import { systemDatabase } from '../services/systemDatabase';

interface PortableTableCounts {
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

interface PortableStatus {
  schemaVersion: string;
  attachmentStatus: 'ATTACHED' | 'DETACHED_WIPED';
  hasSyncedClientState: boolean;
  siteOrigin: string;
  lastSyncedAt: string;
  lastSyncedBy: string;
  lastWipedAt: string | null;
  lastWipedBy: string | null;
  lastRestoredAt: string | null;
  lastRestoredBy: string | null;
  sha256: string;
  tableCounts: PortableTableCounts;
  totalRecords: number;
  snapshotsCount: number;
  storageFormatted: string;
}

interface ServerSnapshot {
  id: string;
  name: string;
  description: string;
  type: string;
  timestamp: string;
  createdBy: string;
  totalRecords: number;
  sizeKb: string;
  checksum: string;
}

interface PortableDatabaseLifecyclePanelProps {
  onStateChanged?: () => void;
}

export const PortableDatabaseLifecyclePanel: React.FC<PortableDatabaseLifecyclePanelProps> = ({
  onStateChanged,
}) => {
  const [status, setStatus] = useState<PortableStatus | null>(null);
  const [snapshots, setSnapshots] = useState<ServerSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [wipePhrase, setWipePhrase] = useState('');
  const [showWipeConfirm, setShowWipeConfirm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const applyClientStateToApp = (newClientState: Record<string, any>, actionLabel: string, details: string) => {
    (systemDatabase as any).commit(newClientState, actionLabel, 'portable_database', details);
    onStateChanged?.();
  };

  const loadStatusAndSnapshots = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      const [statusRes, snapRes] = await Promise.all([
        securityFetch('/api/database/status', { signal }),
        securityFetch('/api/database/snapshots', { signal }),
      ]);
      const statusData = await statusRes.json();
      if (statusRes.ok && statusData.portable) {
        setStatus(statusData.portable);
      }
      if (snapRes.ok) {
        const snapData = await snapRes.json();
        if (Array.isArray(snapData.snapshots)) {
          setSnapshots(snapData.snapshots);
        }
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        setNotice({ type: 'error', text: err?.message || 'Failed to read portable database status.' });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadStatusAndSnapshots(controller.signal);
    return () => controller.abort();
  }, [loadStatusAndSnapshots]);

  const handleSyncToServer = async () => {
    setBusyAction('sync');
    setNotice(null);
    try {
      const currentState = systemDatabase.getState();
      const res = await securityFetch('/api/database/sync-state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientState: currentState,
          siteOrigin: window.location.origin,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Sync failed.');
      setStatus(data.portable);
      setNotice({ type: 'success', text: data.message });
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Failed to sync state to server.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handlePullFromServer = async () => {
    setBusyAction('pull');
    setNotice(null);
    try {
      const res = await securityFetch('/api/database/portable-state');
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not pull server database.');
      if (!data.clientState) {
        setNotice({
          type: 'info',
          text: 'No synced database found on the server yet. Click "Sync Browser → Server" first or upload a .celoxadb.json backup.',
        });
        return;
      }
      applyClientStateToApp(
        data.clientState,
        'PORTABLE_DB_PULLED',
        `Loaded ${data.totalRecords} records from server portable database (${data.sha256?.slice(0, 12)}).`
      );
      setNotice({
        type: 'success',
        text: `Loaded ${data.totalRecords} records from the server into this browser.`,
      });
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Failed to pull server database.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadPortableBundle = async () => {
    setBusyAction('export');
    setNotice(null);
    try {
      const currentState = systemDatabase.getState();
      const res = await securityFetch('/api/database/export-bundle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientState: currentState,
          siteOrigin: window.location.origin,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.bundle) {
        throw new Error(data.error || 'Failed to generate portable archive.');
      }
      const blob = new Blob([JSON.stringify(data.bundle, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      a.href = url;
      a.download = `celoxa-portable-db-${stamp}.celoxadb.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      await loadStatusAndSnapshots();
      setNotice({
        type: 'success',
        text: `Downloaded signed archive (${data.bundle.totalRecords} records, SHA-256 ${data.bundle.sha256.slice(0, 12)}…). All secret API keys were stripped automatically.`,
      });
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Export failed.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRestoreFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusyAction('restore');
    setNotice(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await securityFetch('/api/database/restore-bundle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bundle: parsed,
          createSafetySnapshot: true,
          verifyChecksum: true,
          siteOrigin: window.location.origin,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Restore failed.');

      if (data.clientState) {
        applyClientStateToApp(
          data.clientState,
          'PORTABLE_DB_RESTORED',
          `Restored portable archive "${file.name}" (${data.portable?.totalRecords || 0} records).`
        );
      }
      setStatus(data.portable);
      await loadStatusAndSnapshots();
      setNotice({
        type: 'success',
        text: `Restored "${file.name}" (${data.portable?.totalRecords || 0} records). Both server & browser are now synced.`,
      });
    } catch (err: any) {
      setNotice({
        type: 'error',
        text: err?.message || 'Could not restore file. Confirm it is a valid .celoxadb.json or JSON backup.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleWipeDatabase = async () => {
    if (wipePhrase.trim() !== 'WIPE DATABASE') {
      setNotice({ type: 'error', text: 'Type exactly WIPE DATABASE to confirm.' });
      return;
    }
    setBusyAction('wipe');
    setNotice(null);
    try {
      const currentState = systemDatabase.getState();
      const res = await securityFetch('/api/database/wipe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirmationPhrase: wipePhrase.trim(),
          currentClientState: currentState,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Wipe failed.');

      if (data.wipedClientState) {
        applyClientStateToApp(
          data.wipedClientState,
          'PORTABLE_DB_WIPED',
          'Database detached and all customer, payment, wallet, domain, hosting, ticket & reseller queue records cleared.'
        );
      }
      setStatus(data.portable);
      setWipePhrase('');
      setShowWipeConfirm(false);
      await loadStatusAndSnapshots();
      setNotice({
        type: 'info',
        text: 'Database detached & cleared. Root admin access was kept intact, and a 1-click Pre-Wipe Safety Snapshot was saved below.',
      });
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Failed to wipe database.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRestoreSnapshot = async (snapshotId: string, name: string) => {
    setBusyAction(`snap-${snapshotId}`);
    setNotice(null);
    try {
      const res = await securityFetch(`/api/database/snapshots/${encodeURIComponent(snapshotId)}/restore`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Snapshot restore failed.');
      if (data.clientState) {
        applyClientStateToApp(
          data.clientState,
          'PORTABLE_SNAPSHOT_RESTORED',
          `Restored safety snapshot "${name}" (${data.portable?.totalRecords || 0} records).`
        );
      }
      setStatus(data.portable);
      await loadStatusAndSnapshots();
      setNotice({
        type: 'success',
        text: `Restored "${name}" — all ${data.portable?.totalRecords || 0} records are back.`,
      });
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Snapshot restore failed.' });
    } finally {
      setBusyAction(null);
    }
  };

  const isWiped = status?.attachmentStatus === 'DETACHED_WIPED';
  const liveClient = systemDatabase.getState();

  const metrics = [
    { label: 'Customers / Users', server: status?.tableCounts.users ?? 0, local: liveClient.users?.length ?? 0 },
    { label: 'Payments', server: status?.tableCounts.paymentSubmissions ?? 0, local: liveClient.paymentSubmissions?.length ?? 0 },
    { label: 'Domains', server: status?.tableCounts.domainOwnership ?? 0, local: liveClient.domainOwnership?.length ?? 0 },
    { label: 'Hosting Accounts', server: status?.tableCounts.provisionedAccounts ?? 0, local: liveClient.provisionedAccounts?.length ?? 0 },
    { label: 'Support Tickets', server: status?.tableCounts.supportTickets ?? 0, local: liveClient.supportTickets?.length ?? 0 },
    { label: 'Reseller Queue', server: status?.tableCounts.resellerQueue ?? 0, local: status?.tableCounts.resellerQueue ?? 0 },
  ];

  return (
    <div className="space-y-6">
      {/* Attachment Status Hero */}
      <div
        className={`p-6 rounded-3xl border ${
          isWiped
            ? 'bg-rose-950/25 border-rose-500/40'
            : 'bg-emerald-950/20 border-emerald-500/35'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-black uppercase tracking-wider border ${
                  isWiped
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                    : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                }`}
              >
                <Database className="w-3.5 h-3.5" />
                {isWiped ? 'DETACHED / WIPED' : 'ATTACHED (ACTIVE)'}
              </span>
              {status?.sha256 && (
                <span className="text-[11px] font-mono text-slate-400">
                  SHA-256: {status.sha256.slice(0, 16)}… • {status.storageFormatted}
                </span>
              )}
            </div>
            <h3 className="text-lg font-black text-white">
              Portable Cross-Site Database Engine
            </h3>
            <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
              Export one verified <strong className="font-mono text-white">.celoxadb.json</strong> archive containing all customers, wallet balances, payments, domains, hosting packages, tickets, settings, and reseller queue. Move it to any new domain or server (Netlify, Cloudflare, VPS) and upload it to bring back 100% of your records.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              onClick={() => loadStatusAndSnapshots()}
              disabled={loading}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              onClick={handleSyncToServer}
              disabled={busyAction !== null}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              {busyAction === 'sync' ? 'Syncing...' : 'Sync Browser → Server'}
            </button>
            <button
              onClick={handlePullFromServer}
              disabled={busyAction !== null}
              className="px-3.5 py-2 rounded-xl bg-cyan-600/25 hover:bg-cyan-600/40 border border-cyan-500/40 text-cyan-200 text-xs font-bold flex items-center gap-1.5"
            >
              <CloudDownload className="w-3.5 h-3.5" />
              {busyAction === 'pull' ? 'Pulling...' : 'Pull Server → Browser'}
            </button>
          </div>
        </div>

        {/* Live Record Counts */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mt-5 pt-4 border-t border-slate-800/80">
          {metrics.map((m) => (
            <div key={m.label} className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{m.label}</div>
              <div className="text-lg font-black text-white mt-0.5">{m.local}</div>
              <div className="text-[10px] text-slate-500 font-mono">Server: {m.server}</div>
            </div>
          ))}
        </div>
      </div>

      {notice && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-bold flex items-center justify-between border ${
            notice.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : notice.type === 'info'
                ? 'bg-sky-500/10 border-sky-500/30 text-sky-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          <span>{notice.text}</span>
          <button onClick={() => setNotice(null)} className="text-slate-400 hover:text-white px-1">
            ✕
          </button>
        </div>
      )}

      {/* Export & Restore Action Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-5 rounded-3xl bg-slate-900/70 border border-slate-800 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Download className="w-5 h-5" />
            </div>
            <h4 className="text-sm font-black text-white">Download Portable Archive (.celoxadb.json)</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Combines your live website records + server reseller queue into a single SHA-256 checksum-signed file. Safe to store offline or move to another host — plaintext secret API keys and passwords are automatically stripped.
            </p>
          </div>
          <button
            onClick={handleDownloadPortableBundle}
            disabled={busyAction !== null}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4" />
            {busyAction === 'export' ? 'Building Signed Archive...' : 'Download Full Portable Backup'}
          </button>
        </div>

        <div className="p-5 rounded-3xl bg-slate-900/70 border border-slate-800 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Upload className="w-5 h-5" />
            </div>
            <h4 className="text-sm font-black text-white">Upload &amp; Restore on Any Site</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Upload a <strong className="font-mono text-slate-200">.celoxadb.json</strong> or legacy JSON backup. The server verifies the SHA-256 integrity hash, takes an automatic rollback snapshot, and immediately restores both server &amp; browser data.
            </p>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.celoxadb.json,application/json"
              onChange={handleRestoreFileSelected}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={busyAction !== null}
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black flex items-center justify-center gap-2"
            >
              <Upload className="w-4 h-4" />
              {busyAction === 'restore' ? 'Verifying & Restoring...' : 'Select Portable Backup to Restore'}
            </button>
          </div>
        </div>
      </div>

      {/* Database Portability Recommendation */}
      <div className="p-4 rounded-2xl bg-indigo-950/25 border border-indigo-500/30 flex items-start gap-3">
        <Sparkles className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-300 leading-relaxed">
          <strong className="text-white">Best-Practice Backup Rule (3-2-1):</strong> Keep your live database attached here, download a <span className="font-mono text-white">.celoxadb.json</span> copy weekly to your computer or encrypted Google Drive, and note that <strong className="text-emerald-300">Firebase Firestore</strong> is already provisioned for live cloud persistence across domains. When moving to a brand-new host, set your Paystack &amp; Reseller environment variables in Netlify, then upload your latest <span className="font-mono text-white">.celoxadb.json</span>.
        </div>
      </div>

      {/* Automatic Server Safety Snapshots */}
      <div className="p-5 rounded-3xl bg-slate-900/70 border border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-black text-white flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-cyan-400" />
            Server Safety Snapshots ({snapshots.length})
          </h4>
          <span className="text-[11px] text-slate-400 flex items-center gap-1">
            <Lock className="w-3 h-3 text-emerald-400" /> Auto-created before every wipe or restore
          </span>
        </div>

        {snapshots.length === 0 ? (
          <div className="p-5 rounded-2xl bg-slate-950/50 border border-slate-800 text-xs text-slate-400 text-center">
            No server safety snapshots yet. One is created automatically before you wipe or restore.
          </div>
        ) : (
          <div className="space-y-2">
            {snapshots.map((snap) => (
              <div
                key={snap.id}
                className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-2 flex-wrap">
                    <span>{snap.name}</span>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                      {snap.type.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {snap.totalRecords} records • {snap.sizeKb} • {new Date(snap.timestamp).toLocaleString()} • #{snap.checksum}
                  </div>
                </div>
                <button
                  disabled={busyAction !== null}
                  onClick={() => handleRestoreSnapshot(snap.id, snap.name)}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {busyAction === `snap-${snap.id}` ? 'Restoring...' : '1-Click Restore'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Danger Zone: Remove / Detach (Wipe) Database */}
      <div className="p-5 rounded-3xl bg-rose-950/20 border border-rose-500/35 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h4 className="text-sm font-black text-rose-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              Danger Zone: Remove / Detach Database (Wipe All Site Data)
            </h4>
            <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
              Clears all customer accounts, wallet balances, payment records, domains, hosting packages, support tickets, and the reseller queue from both the server and this browser. Your root admin login (<span className="font-mono text-white">baffourgideon05@gmail.com</span>) is preserved so you can log back in and re-upload your backup later. An automatic Pre-Wipe Safety Snapshot is saved first.
            </p>
          </div>
          {!showWipeConfirm && (
            <button
              onClick={() => setShowWipeConfirm(true)}
              className="px-4 py-2.5 rounded-xl bg-rose-600/25 hover:bg-rose-600/40 border border-rose-500/50 text-rose-200 text-xs font-black inline-flex items-center gap-2 shrink-0"
            >
              <Trash2 className="w-4 h-4" />
              Detach &amp; Wipe Database
            </button>
          )}
        </div>

        {showWipeConfirm && (
          <div className="p-4 rounded-2xl bg-slate-950/80 border border-rose-500/40 space-y-3">
            <div className="flex items-center gap-2 text-xs text-amber-300 font-bold">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              Recommended: Download a <span className="font-mono">.celoxadb.json</span> backup before wiping.
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                value={wipePhrase}
                onChange={(e) => setWipePhrase(e.target.value)}
                placeholder="Type WIPE DATABASE to confirm"
                className="flex-1 px-3 py-2.5 rounded-xl bg-slate-900 border border-rose-500/40 text-xs text-white font-mono placeholder-slate-500 focus:outline-none focus:border-rose-400"
              />
              <button
                onClick={handleDownloadPortableBundle}
                disabled={busyAction !== null}
                className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Backup First
              </button>
              <button
                onClick={handleWipeDatabase}
                disabled={busyAction !== null || wipePhrase.trim() !== 'WIPE DATABASE'}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white text-xs font-black inline-flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {busyAction === 'wipe' ? 'Wiping...' : 'Confirm Wipe'}
              </button>
              <button
                onClick={() => {
                  setShowWipeConfirm(false);
                  setWipePhrase('');
                }}
                className="px-3 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
