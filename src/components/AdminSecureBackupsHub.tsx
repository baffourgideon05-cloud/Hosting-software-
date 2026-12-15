import React, { useState, useEffect } from 'react';
import {
  HardDrive,
  ShieldCheck,
  ShieldAlert,
  Lock,
  Download,
  RotateCcw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Plus,
  Trash2,
  Check,
  FileCode,
  Clock,
  Key
} from 'lucide-react';
import { BackupRecord, BackupValidationCheck } from '../types/securityTypes';
import { securityFetch } from '../services/securityApi';

export const AdminSecureBackupsHub: React.FC = () => {
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<string | null>(null);

  // Create Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [backupName, setBackupName] = useState('');
  const [backupDescription, setBackupDescription] = useState('');

  // Validation report modal
  const [selectedValidation, setSelectedValidation] = useState<BackupValidationCheck | null>(null);

  useEffect(() => {
    fetchBackups();
  }, []);

  const fetchBackups = async () => {
    setLoading(true);
    try {
      const res = await securityFetch('/api/security/backups');
      if (res.ok) {
        const data = await res.json();
        setBackups(data.backups || []);
      }
    } catch (err) {
      console.error('Failed to load backups:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    setMessage(null);
    try {
      const res = await securityFetch('/api/security/backups/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: backupName || `Manual Vault Backup (${new Date().toLocaleTimeString()})`,
          description: backupDescription || 'Administrative on-demand snapshot',
          type: 'manual'
        })
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: 'Secure encrypted backup created and verified!' });
        setShowCreateModal(false);
        setBackupName('');
        setBackupDescription('');
        fetchBackups();
      } else {
        setMessage({ type: 'error', text: data.error || 'Failed to create backup' });
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Error creating backup' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleVerifyBackup = async (backupId: string) => {
    setActionLoading(true);
    setMessage(null);
    try {
      const res = await securityFetch(`/api/security/backups/${backupId}/verify`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setSelectedValidation(data.validation);
        fetchBackups();
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Verification failed' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleRestoreBackup = async (backupId: string) => {
    const key = `restore:${backupId}`;
    if (pendingConfirm !== key) {
      setPendingConfirm(key);
      setMessage({ type: 'error', text: 'Click Restore again within 5 seconds to confirm restoring this backup (a safety snapshot will be taken first).' });
      setTimeout(() => setPendingConfirm((p) => (p === key ? null : p)), 5000);
      return;
    }
    setPendingConfirm(null);
    setActionLoading(true);
    setMessage(null);
    try {
      const res = await securityFetch(`/api/security/backups/${backupId}/restore`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: data.message });
        fetchBackups();
      } else {
        setMessage({ type: 'error', text: data.message || 'Restore failed' });
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Restore failed' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteBackup = async (backupId: string) => {
    const key = `delete:${backupId}`;
    if (pendingConfirm !== key) {
      setPendingConfirm(key);
      setMessage({ type: 'error', text: 'Click Delete again within 5 seconds to permanently delete this backup snapshot.' });
      setTimeout(() => setPendingConfirm((p) => (p === key ? null : p)), 5000);
      return;
    }
    setPendingConfirm(null);
    setActionLoading(true);
    try {
      const res = await securityFetch(`/api/security/backups/${backupId}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        fetchBackups();
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Delete failed' });
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-slate-900 rounded-3xl border border-slate-800">
        <RefreshCw className="w-8 h-8 text-indigo-400 animate-spin mb-3" />
        <p className="text-sm font-bold text-slate-300">Loading Secure Backup Vault...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-slate-100">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 p-6 rounded-3xl border border-slate-800 shadow-xl">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 bg-emerald-500/20 text-emerald-300 font-extrabold text-[10px] rounded-full uppercase border border-emerald-500/30">
              AES-256-GCM Encrypted
            </span>
            <span className="px-2.5 py-0.5 bg-indigo-500/20 text-indigo-300 font-extrabold text-[10px] rounded-full uppercase border border-indigo-500/30">
              SHA-256 Verified
            </span>
          </div>
          <h1 className="text-lg font-black text-white flex items-center gap-2 mt-1">
            <HardDrive className="w-5 h-5 text-indigo-400" />
            Reliable Secure Backups & Data Protection Vault
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Cryptographically sealed application and database backups. Automated validation tests verify 100% integrity before storage.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchBackups}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl border border-slate-700 flex items-center gap-1.5 transition-all"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>

          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/30 flex items-center gap-1.5 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Secure Backup</span>
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`p-4 rounded-xl text-xs font-bold flex items-center gap-2 ${
            message.type === 'success'
              ? 'bg-emerald-950/50 text-emerald-300 border border-emerald-800'
              : 'bg-rose-950/50 text-rose-300 border border-rose-800'
          }`}
        >
          {message.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Backups List */}
      <div className="space-y-4">
        <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
          <Lock className="w-4 h-4 text-indigo-400" />
          Verified Vault Backups ({backups.length})
        </h2>

        <div className="grid grid-cols-1 gap-4">
          {backups.map(bkp => (
            <div
              key={bkp.id}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition-all space-y-3"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-extrabold text-sm text-white">{bkp.name}</h3>
                    <span className="px-2 py-0.5 bg-slate-800 text-slate-300 font-mono text-[10px] rounded">
                      {bkp.type.replace(/_/g, ' ')}
                    </span>
                    {bkp.status === 'VERIFIED' ? (
                      <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 font-bold text-[10px] rounded flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3" /> VERIFIED
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 bg-rose-500/20 text-rose-300 font-bold text-[10px] rounded flex items-center gap-1">
                        <ShieldAlert className="w-3 h-3" /> FAILED
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-1">{bkp.description}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleVerifyBackup(bkp.id)}
                    disabled={actionLoading}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold border border-slate-700 flex items-center gap-1.5 transition-all"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Verify Integrity</span>
                  </button>

                  <a
                    href={`/api/security/backups/${bkp.id}/export`}
                    download
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold border border-slate-700 flex items-center gap-1.5 transition-all"
                  >
                    <Download className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Export</span>
                  </a>

                  <button
                    onClick={() => handleRestoreBackup(bkp.id)}
                    disabled={actionLoading}
                    className="px-3 py-1.5 bg-amber-600/20 hover:bg-amber-600 text-amber-300 hover:text-white rounded-xl text-xs font-bold border border-amber-600/30 flex items-center gap-1.5 transition-all"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore</span>
                  </button>

                  <button
                    onClick={() => handleDeleteBackup(bkp.id)}
                    disabled={actionLoading}
                    className="p-1.5 text-rose-400 hover:text-rose-300 hover:bg-rose-950/40 rounded-lg transition-all"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Metadata Details Strip */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-3 border-t border-slate-800 text-[11px]">
                <div>
                  <span className="text-slate-500">Created:</span>{' '}
                  <span className="text-slate-300">{new Date(bkp.createdAt).toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-slate-500">Records Count:</span>{' '}
                  <span className="text-slate-300 font-bold">{bkp.recordsCount} entities</span>
                </div>
                <div>
                  <span className="text-slate-500">Payload Size:</span>{' '}
                  <span className="text-slate-300 font-mono">{(bkp.sizeBytes / 1024).toFixed(1)} KB</span>
                </div>
                <div>
                  <span className="text-slate-500">SHA-256:</span>{' '}
                  <span className="text-slate-400 font-mono" title={bkp.sha256Checksum}>
                    {bkp.sha256Checksum.slice(0, 14)}...
                  </span>
                </div>
              </div>
            </div>
          ))}

          {backups.length === 0 && (
            <div className="p-8 text-center text-slate-500 text-xs bg-slate-900 rounded-2xl border border-slate-800">
              No backups created yet. Click "Create Secure Backup" above to generate your first snapshot.
            </div>
          )}
        </div>
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-indigo-400" />
              Create AES-256-GCM Secure Backup
            </h3>
            <p className="text-xs text-slate-400">
              Generates an atomic snapshot of users, domains, hosting, orders, invoices, and configurations with cryptographic SHA-256 verification.
            </p>

            <form onSubmit={handleCreateBackup} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-bold mb-1">Backup Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Pre-Deployment Security Snapshot"
                  value={backupName}
                  onChange={(e) => setBackupName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Description</label>
                <textarea
                  rows={2}
                  placeholder="Reason for creating snapshot..."
                  value={backupDescription}
                  onChange={(e) => setBackupDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold shadow-md shadow-indigo-600/30"
                >
                  {actionLoading ? 'Encrypting & Storing...' : 'Generate Backup'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Validation Report Modal */}
      {selectedValidation && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-lg w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Backup Cryptographic Verification Report
              </h3>
              <button
                onClick={() => setSelectedValidation(null)}
                className="text-slate-400 hover:text-white text-xs font-bold"
              >
                ✕ Close
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400 font-bold">Overall Integrity:</span>
                <span className={`font-black uppercase ${selectedValidation.overallValid ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {selectedValidation.overallValid ? 'PASSED 100%' : 'INTEGRITY FAILED'}
                </span>
              </div>

              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-1 font-mono text-[11px]">
                <p className="text-slate-300 font-bold font-sans">Diagnostics Checklist:</p>
                {selectedValidation.diagnostics.map((d, i) => (
                  <p key={i} className="text-slate-400 flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> {d}
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
