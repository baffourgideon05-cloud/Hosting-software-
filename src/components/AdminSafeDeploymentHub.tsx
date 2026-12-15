import React, { useState, useEffect } from 'react';
import {
  GitCommit,
  RotateCcw,
  ShieldCheck,
  Database,
  ArrowUpRight,
  Clock,
  Layers,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Play,
  HardDrive
} from 'lucide-react';
import { DeploymentClientRecord } from '../types/securityTypes';
import { securityFetch } from '../services/securityApi';

export const AdminSafeDeploymentHub: React.FC = () => {
  const [currentVersion, setCurrentVersion] = useState<any>(null);
  const [deployments, setDeployments] = useState<DeploymentClientRecord[]>([]);
  const [migrations, setMigrations] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [newVersion, setNewVersion] = useState<string>('v4.8.1');
  const [newCommit, setNewCommit] = useState<string>('f7b2c91');
  const [changelogInput, setChangelogInput] = useState<string>('Edge WAF rate-limiting tune, safe migration validation');
  const [toast, setToast] = useState<string | null>(null);
  const [pendingRollbackId, setPendingRollbackId] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await securityFetch('/api/security/deployments');
      const d = await res.json();
      if (res.ok) {
        setCurrentVersion(d.currentVersion);
        setDeployments(d.deployments || []);
        setMigrations(d.migrations || []);
      }
    } catch {
      showToast('Failed to load deployment data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleDeploy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVersion || !newCommit) return;
    try {
      const res = await securityFetch('/api/security/deployments/deploy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          version: newVersion,
          gitCommit: newCommit,
          changelog: changelogInput.split(',').map(s => s.trim())
        })
      });
      const d = await res.json();
      if (res.ok) {
        showToast(`Deployment ${newVersion} completed. Pre-deployment backup captured.`);
        loadData();
      } else {
        showToast(d.error || 'Deployment failed');
      }
    } catch {
      showToast('Error deploying version');
    }
  };

  const handleRollback = async (deploymentId: string) => {
    if (pendingRollbackId !== deploymentId) {
      setPendingRollbackId(deploymentId);
      showToast('Click Rollback again within 5 seconds to confirm safe rollback.');
      setTimeout(() => setPendingRollbackId((p) => (p === deploymentId ? null : p)), 5000);
      return;
    }
    setPendingRollbackId(null);
    try {
      const res = await securityFetch('/api/security/deployments/rollback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deploymentId })
      });
      const d = await res.json();
      if (res.ok) {
        showToast(d.message || 'Rollback executed successfully');
        loadData();
      } else {
        showToast(d.error || 'Rollback failed');
      }
    } catch {
      showToast('Error executing rollback');
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <div className="p-3 bg-indigo-600 text-white font-bold text-xs rounded-xl shadow-lg flex items-center justify-between">
          <span>{toast}</span>
          <button onClick={() => setToast(null)} className="text-white/80 hover:text-white font-mono">×</button>
        </div>
      )}

      {/* Top Banner: Current Deployment State & Architecture Separation */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-sm text-white">Active Version: {currentVersion?.version || 'v4.8.0'}</h3>
                <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded font-mono text-[10px] font-bold">
                  LIVE & HEALTHY
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono">
                Commit: {currentVersion?.gitCommit || 'a8f92bd'} • ID: {currentVersion?.deploymentId}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="px-3 py-1.5 bg-slate-950 rounded-xl border border-slate-800 text-[11px] text-slate-300">
              <span className="text-slate-500">Separation:</span> Application Code ⇄ Customer Data (Decoupled)
            </div>
            <button
              onClick={loadData}
              className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Trigger Versioned Safe Deployment (Item 55, 56, 57) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <h3 className="font-black text-sm text-white flex items-center gap-2">
          <GitCommit className="w-4 h-4 text-emerald-400" />
          <span>Stage New Versioned Deployment (Automated Pre-Flight Backup)</span>
        </h3>
        <p className="text-xs text-slate-400">
          Enforces mandatory safety backup before applying build modifications. In the event of a regression, one-click rollback returns to the previous stable release without destroying customer data.
        </p>

        <form onSubmit={handleDeploy} className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2">
          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">Version String</label>
            <input
              type="text"
              value={newVersion}
              onChange={e => setNewVersion(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">Git Commit Hash</label>
            <input
              type="text"
              value={newCommit}
              onChange={e => setNewCommit(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white font-mono"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-slate-400 mb-1">Changelog Summary</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={changelogInput}
                onChange={e => setChangelogInput(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 whitespace-nowrap"
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>Deploy</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Deployment History & Controlled Rollback (Item 58) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <h3 className="font-black text-sm text-white flex items-center gap-2">
          <RotateCcw className="w-4 h-4 text-cyan-400" />
          <span>Deployment History & Controlled Rollbacks</span>
        </h3>

        <div className="space-y-3">
          {deployments.map(dep => (
            <div key={dep.deploymentId} className="p-4 bg-slate-950 rounded-xl border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-black text-white text-xs">{dep.version}</span>
                  <span className="font-mono text-cyan-400 text-xs">({dep.gitCommit})</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-black ${
                    dep.status === 'ACTIVE' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
                    dep.status === 'ROLLED_BACK' ? 'bg-amber-500/20 text-amber-400' :
                    'bg-slate-800 text-slate-400'
                  }`}>
                    {dep.status}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  {dep.changelog.join(' • ')}
                </p>
                <p className="text-[10px] text-slate-500 font-mono">
                  Deployed: {new Date(dep.deployedAt).toLocaleString()} by {dep.deployedBy} • Backup: {dep.preDeploymentBackupId || 'Auto-Vault'}
                </p>
              </div>

              {dep.status !== 'ACTIVE' && (
                <button
                  onClick={() => handleRollback(dep.deploymentId)}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 self-start sm:self-center"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Rollback to {dep.version}</span>
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Schema Versioned Database Migrations (Item 59) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <h3 className="font-black text-sm text-white flex items-center gap-2">
          <Database className="w-4 h-4 text-indigo-400" />
          <span>Versioned Database Migrations Ledger</span>
        </h3>
        <p className="text-xs text-slate-400">
          Tracks schema versioning with deterministic upgrade and downgrade rollback scripts.
        </p>

        <div className="space-y-2">
          {migrations.map(m => (
            <div key={m.migrationId} className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between text-xs">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-indigo-400">v{m.version}</span>
                  <span className="font-bold text-white">{m.name}</span>
                </div>
                <p className="text-[10px] text-slate-500 font-mono">
                  Applied: {new Date(m.appliedAt).toLocaleDateString()} • Pre-Backup: {m.preMigrationBackupId}
                </p>
              </div>

              <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded text-[10px] font-mono font-bold">
                {m.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
