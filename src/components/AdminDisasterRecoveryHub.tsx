import React, { useState, useEffect } from 'react';
import {
  AlertOctagon,
  ShieldAlert,
  ShieldCheck,
  RotateCcw,
  Play,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Archive,
  Database,
  CloudOff,
  Server,
  Trash2,
  Lock,
  Unlock,
  Clock,
  Check,
  Activity,
  FileText
} from 'lucide-react';
import { DisasterPlaybook, DisasterCategory, SoftDeletedItem, IncidentLockdownState } from '../types/securityTypes';
import { securityFetch } from '../services/securityApi';

export const AdminDisasterRecoveryHub: React.FC = () => {
  const [playbooks, setPlaybooks] = useState<DisasterPlaybook[]>([]);
  const [tombstones, setTombstones] = useState<SoftDeletedItem[]>([]);
  const [lockdown, setLockdown] = useState<IncidentLockdownState | null>(null);
  const [loading, setLoading] = useState(true);
  const [executingCategory, setExecutingCategory] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'playbooks' | 'tombstones' | 'lockdown'>('playbooks');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [selectedPlaybook, setSelectedPlaybook] = useState<DisasterPlaybook | null>(null);
  const [pendingRunbookKey, setPendingRunbookKey] = useState<string | null>(null);
  const [pendingLiftLockdown, setPendingLiftLockdown] = useState(false);
  const [showLockdownPrompt, setShowLockdownPrompt] = useState(false);
  const [lockdownReason, setLockdownReason] = useState('Active Incident Investigation');

  useEffect(() => {
    fetchDrData();
  }, []);

  const fetchDrData = async () => {
    setLoading(true);
    try {
      const [resPlaybooks, resTombstones] = await Promise.all([
        securityFetch('/api/security/disaster-recovery/playbooks'),
        securityFetch('/api/security/disaster-recovery/tombstones')
      ]);

      if (resPlaybooks.ok) {
        const pbData = await resPlaybooks.json();
        setPlaybooks(pbData.playbooks || []);
        setLockdown(pbData.lockdownState || null);
        if (pbData.playbooks && pbData.playbooks.length > 0 && !selectedPlaybook) {
          setSelectedPlaybook(pbData.playbooks[0]);
        }
      }

      if (resTombstones.ok) {
        const tbData = await resTombstones.json();
        setTombstones(tbData.tombstones || []);
      }
    } catch (err) {
      console.error('Failed to load disaster recovery data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleExecuteRunbook = async (category: DisasterCategory, mode: 'drill' | 'incident') => {
    const key = `${category}:${mode}`;
    if (pendingRunbookKey !== key) {
      setPendingRunbookKey(key);
      setMessage({
        type: 'error',
        text: mode === 'incident'
          ? `Click "Confirm Emergency Recovery" to execute the live ${category} runbook.`
          : `Click "Confirm Drill" to start the ${category} simulation drill.`
      });
      setTimeout(() => setPendingRunbookKey((p) => (p === key ? null : p)), 5000);
      return;
    }
    setPendingRunbookKey(null);

    setExecutingCategory(category);
    setMessage(null);
    try {
      const res = await securityFetch('/api/security/disaster-recovery/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, mode })
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: data.summary });
        setSelectedPlaybook(data.playbook);
        fetchDrData();
      } else {
        setMessage({ type: 'error', text: data.error || 'Execution failed' });
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Error executing runbook' });
    } finally {
      setExecutingCategory(null);
    }
  };

  const handleRestoreTombstone = async (tombstoneId: string) => {
    try {
      const res = await securityFetch(`/api/security/disaster-recovery/tombstones/${tombstoneId}/restore`, {
        method: 'POST'
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: data.message });
        fetchDrData();
      } else {
        setMessage({ type: 'error', text: data.message || 'Tombstone restore failed' });
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Restore error' });
    }
  };

  const handleToggleLockdown = async () => {
    if (lockdown?.isLockdownActive) {
      if (!pendingLiftLockdown) {
        setPendingLiftLockdown(true);
        setMessage({ type: 'error', text: 'Click "Confirm Lift Lockdown" to restore standard system permissions.' });
        setTimeout(() => setPendingLiftLockdown(false), 5000);
        return;
      }
      setPendingLiftLockdown(false);
      try {
        const res = await securityFetch('/api/security/disaster-recovery/lift-lockdown', { method: 'POST' });
        const data = await res.json();
        setLockdown(data.state);
        setMessage({ type: 'success', text: data.message });
      } catch (err: any) {
        setMessage({ type: 'error', text: err.message || 'Failed to lift lockdown' });
      }
    } else {
      setShowLockdownPrompt(true);
    }
  };

  const handleConfirmActivateLockdown = async (e: React.FormEvent) => {
    e.preventDefault();
    const reason = lockdownReason.trim() || 'Active Incident Investigation';
    setShowLockdownPrompt(false);
    try {
      const res = await securityFetch('/api/security/disaster-recovery/lockdown', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason })
      });
      const data = await res.json();
      setLockdown(data.state);
      setMessage({ type: 'success', text: data.message });
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to activate lockdown' });
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-slate-900 rounded-3xl border border-slate-800">
        <RefreshCw className="w-8 h-8 text-indigo-400 animate-spin mb-3" />
        <p className="text-sm font-bold text-slate-300">Loading Disaster Recovery Engine...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-slate-100">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 p-6 rounded-3xl border border-slate-800 shadow-xl">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 bg-rose-500/20 text-rose-300 font-extrabold text-[10px] rounded-full uppercase border border-rose-500/30">
              High Availability & RTO / RPO Engine
            </span>
            {lockdown?.isLockdownActive && (
              <span className="px-2.5 py-0.5 bg-rose-600 text-white font-extrabold text-[10px] rounded-full animate-pulse flex items-center gap-1">
                <AlertOctagon className="w-3 h-3" /> LOCKDOWN ACTIVE
              </span>
            )}
          </div>
          <h1 className="text-lg font-black text-white flex items-center gap-2 mt-1">
            <AlertOctagon className="w-5 h-5 text-rose-400" />
            Enterprise Disaster Recovery & Incident Containment
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Documented and automated recovery runbooks for Database Outage, Deployment Failure, Upstream Service Degradation, Accidental Deletion, and Security Incidents.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchDrData}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl border border-slate-700 flex items-center gap-1.5 transition-all"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>

          <button
            onClick={handleToggleLockdown}
            className={`px-4 py-2 text-xs font-bold rounded-xl shadow-lg flex items-center gap-1.5 transition-all ${
              lockdown?.isLockdownActive
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/30'
                : 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-600/30'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>
              {lockdown?.isLockdownActive
                ? (pendingLiftLockdown ? 'Confirm Lift Lockdown' : 'Lift Emergency Lockdown')
                : 'Trigger Emergency Lockdown'}
            </span>
          </button>
        </div>
      </div>

      {showLockdownPrompt && (
        <form onSubmit={handleConfirmActivateLockdown} className="p-4 bg-rose-950/40 border border-rose-700/60 rounded-2xl flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <input
            type="text"
            value={lockdownReason}
            onChange={(e) => setLockdownReason(e.target.value)}
            placeholder="Reason for Emergency Lockdown (e.g. Active Security Incident)"
            className="flex-1 px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white focus:outline-none"
            autoFocus
          />
          <div className="flex items-center gap-2">
            <button type="submit" className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl">
              Activate Lockdown
            </button>
            <button type="button" onClick={() => setShowLockdownPrompt(false)} className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl">
              Cancel
            </button>
          </div>
        </form>
      )}

      {message && (
        <div
          className={`p-4 rounded-xl text-xs font-bold flex items-center gap-2 ${
            message.type === 'success'
              ? 'bg-emerald-950/50 text-emerald-300 border border-emerald-800'
              : 'bg-rose-950/50 text-rose-300 border border-rose-800'
          }`}
        >
          {message.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
        <button
          onClick={() => setActiveTab('playbooks')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'playbooks'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>5 Recovery Runbooks ({playbooks.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('tombstones')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'tombstones'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <Archive className="w-3.5 h-3.5" />
          <span>Accidental Deletion Tombstones ({tombstones.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('lockdown')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'lockdown'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <Lock className="w-3.5 h-3.5" />
          <span>Incident Lockdown Status</span>
        </button>
      </div>

      {/* TAB 1: RUNBOOKS & DRILLS */}
      {activeTab === 'playbooks' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Playbook List */}
          <div className="space-y-3 lg:col-span-1">
            {playbooks.map(pb => (
              <div
                key={pb.id}
                onClick={() => setSelectedPlaybook(pb)}
                className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                  selectedPlaybook?.id === pb.id
                    ? 'bg-slate-800 border-indigo-500 shadow-md'
                    : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`px-2 py-0.5 font-bold text-[10px] rounded uppercase ${
                    pb.severity === 'P1_CRITICAL'
                      ? 'bg-rose-500/20 text-rose-300'
                      : pb.severity === 'P2_HIGH'
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-blue-500/20 text-blue-300'
                  }`}>
                    {pb.severity.replace(/_/g, ' ')}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    RTO: {pb.targetRtoMinutes}m • RPO: {pb.targetRpoMinutes}m
                  </span>
                </div>
                <h3 className="font-extrabold text-xs text-white mt-2">{pb.title}</h3>
                <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{pb.description}</p>
                <div className="mt-3 pt-2 border-t border-slate-800 flex items-center justify-between text-[10px] text-slate-500">
                  <span>Last Drill: {new Date(pb.lastDrillAt).toLocaleDateString()}</span>
                  <span className="text-emerald-400 font-bold">✓ {pb.lastDrillStatus}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Selected Playbook Step-by-Step Runbook */}
          {selectedPlaybook && (
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-6 lg:col-span-2 shadow-sm">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 bg-indigo-500/20 text-indigo-300 font-extrabold text-[10px] rounded uppercase">
                      Runbook {selectedPlaybook.id}
                    </span>
                    <span className="text-xs text-slate-400">
                      Target RTO: {selectedPlaybook.targetRtoMinutes} mins | Target RPO: {selectedPlaybook.targetRpoMinutes} mins
                    </span>
                  </div>
                  <h2 className="text-sm font-black text-white mt-1">{selectedPlaybook.title}</h2>
                  <p className="text-xs text-slate-400 mt-1">{selectedPlaybook.description}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleExecuteRunbook(selectedPlaybook.id, 'drill')}
                    disabled={executingCategory === selectedPlaybook.id}
                    className={`px-3.5 py-2 text-white rounded-xl text-xs font-bold shadow-md flex items-center gap-1.5 transition-all ${
                      pendingRunbookKey === `${selectedPlaybook.id}:drill`
                        ? 'bg-amber-600 hover:bg-amber-500 shadow-amber-600/20'
                        : 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-600/20'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>
                      {executingCategory === selectedPlaybook.id
                        ? 'Running Drill...'
                        : pendingRunbookKey === `${selectedPlaybook.id}:drill`
                        ? 'Confirm Drill'
                        : 'Run Simulation Drill'}
                    </span>
                  </button>
                  <button
                    onClick={() => handleExecuteRunbook(selectedPlaybook.id, 'incident')}
                    disabled={executingCategory === selectedPlaybook.id}
                    className={`px-3.5 py-2 text-white rounded-xl text-xs font-bold shadow-md flex items-center gap-1.5 transition-all ${
                      pendingRunbookKey === `${selectedPlaybook.id}:incident`
                        ? 'bg-amber-600 hover:bg-amber-500 shadow-amber-600/20'
                        : 'bg-rose-600 hover:bg-rose-500 shadow-rose-600/20'
                    }`}
                  >
                    <AlertOctagon className="w-3.5 h-3.5" />
                    <span>
                      {pendingRunbookKey === `${selectedPlaybook.id}:incident`
                        ? 'Confirm Emergency Recovery'
                        : 'Execute Emergency Recovery'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Step Sequence */}
              <div className="space-y-3">
                <h3 className="font-extrabold text-xs text-white uppercase tracking-wider">
                  Automated Runbook Steps ({selectedPlaybook.steps.length})
                </h3>

                <div className="space-y-3">
                  {selectedPlaybook.steps.map(step => (
                    <div
                      key={step.stepNumber}
                      className="p-4 bg-slate-950 border border-slate-800 rounded-2xl space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-slate-800 text-indigo-400 font-black text-xs flex items-center justify-center">
                            {step.stepNumber}
                          </span>
                          <span className="font-extrabold text-xs text-white">{step.title}</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          step.status === 'COMPLETED'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : step.status === 'IN_PROGRESS'
                            ? 'bg-amber-500/20 text-amber-300 animate-pulse'
                            : 'bg-slate-800 text-slate-400'
                        }`}>
                          {step.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 pl-8">{step.description}</p>
                      {step.outputLog && (
                        <div className="mt-2 pl-8 font-mono text-[11px] text-emerald-400 bg-slate-900/80 p-2 rounded-lg border border-slate-800">
                          &gt; {step.outputLog}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: TOMBSTONES */}
      {activeTab === 'tombstones' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
          <div>
            <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
              <Archive className="w-4 h-4 text-indigo-400" />
              Accidental Deletion Tombstone Recovery
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Soft-deleted entities (domains, hosting records, invoices) are held in the tombstone registry for point-in-time restoration without full database rollback.
            </p>
          </div>

          <div className="space-y-3">
            {tombstones.map(item => (
              <div
                key={item.id}
                className="p-4 bg-slate-950 border border-slate-800 rounded-2xl flex items-center justify-between"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-xs text-white">{item.entityName}</span>
                    <span className="px-2 py-0.5 bg-slate-800 text-slate-300 text-[10px] font-mono rounded uppercase">
                      {item.entityType}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Deleted by {item.deletedBy} on {new Date(item.deletedAt).toLocaleString()}
                  </p>
                </div>

                <button
                  onClick={() => handleRestoreTombstone(item.id)}
                  className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restore Entity</span>
                </button>
              </div>
            ))}

            {tombstones.length === 0 && (
              <div className="p-8 text-center text-slate-500 text-xs bg-slate-950 rounded-2xl border border-slate-800">
                No active soft-deleted tombstones. All active entities are present in production.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: LOCKDOWN STATUS */}
      {activeTab === 'lockdown' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
          <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
            <Lock className="w-4 h-4 text-rose-400" />
            Emergency Containment Lockdown Mode
          </h2>
          <p className="text-xs text-slate-400">
            When an active breach is confirmed, Emergency Lockdown isolates credentials, terminates sessions globally, and activates strict zero-trust perimeter filtering.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl">
              <span className="text-[10px] font-bold text-slate-400 uppercase">Lockdown Mode</span>
              <p className={`font-black text-sm mt-1 ${lockdown?.isLockdownActive ? 'text-rose-400' : 'text-emerald-400'}`}>
                {lockdown?.isLockdownActive ? 'ACTIVE (RESTRICTED)' : 'INACTIVE (NORMAL)'}
              </p>
            </div>

            <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl">
              <span className="text-[10px] font-bold text-slate-400 uppercase">Terminated Sessions</span>
              <p className="font-black text-sm text-white mt-1">
                {lockdown?.sessionsTerminatedCount || 0} Sessions Expired
              </p>
            </div>

            <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl">
              <span className="text-[10px] font-bold text-slate-400 uppercase">WAF Strict Shield</span>
              <p className={`font-black text-sm mt-1 ${lockdown?.strictWafEnforced ? 'text-emerald-400' : 'text-slate-400'}`}>
                {lockdown?.strictWafEnforced ? 'ENFORCED (MAX)' : 'STANDARD'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
