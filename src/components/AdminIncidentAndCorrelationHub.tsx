import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  AlertOctagon,
  Activity,
  Layers,
  Lock,
  Search,
  UserX,
  RefreshCw,
  Sliders,
  Send,
  Zap,
  CheckCircle2,
  AlertTriangle,
  Play,
  RotateCcw
} from 'lucide-react';
import {
  CorrelatedThreatClientItem,
  IncidentInvestigationClientItem,
  MaintenanceModeClientState
} from '../types/securityTypes';
import { securityFetch } from '../services/securityApi';

export const AdminIncidentAndCorrelationHub: React.FC = () => {
  const [threats, setThreats] = useState<CorrelatedThreatClientItem[]>([]);
  const [investigations, setInvestigations] = useState<IncidentInvestigationClientItem[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceModeClientState | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [evalIp, setEvalIp] = useState<string>('197.234.12.89');
  const [evaluating, setEvaluating] = useState<boolean>(false);
  const [newTarget, setNewTarget] = useState<string>('');
  const [newTargetType, setNewTargetType] = useState<'IP_ADDRESS' | 'USER_ACCOUNT'>('IP_ADDRESS');
  const [toast, setToast] = useState<string | null>(null);
  const [showMaintReasonPrompt, setShowMaintReasonPrompt] = useState<boolean>(false);
  const [maintReasonInput, setMaintReasonInput] = useState<string>('Emergency security maintenance');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [tRes, iRes, mRes] = await Promise.all([
        securityFetch('/api/security/correlation/threats'),
        securityFetch('/api/security/incidents'),
        securityFetch('/api/security/maintenance-mode')
      ]);

      if (tRes.ok) {
        const td = await tRes.json();
        setThreats(td.threats || []);
      }
      if (iRes.ok) {
        const id = await iRes.json();
        setInvestigations(id.investigations || []);
      }
      if (mRes.ok) {
        const md = await mRes.json();
        setMaintenance(md.maintenance || null);
      }
    } catch {
      showToast('Failed to load incident response data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleEvaluateIp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evalIp.trim()) return;
    setEvaluating(true);
    try {
      const res = await securityFetch('/api/security/correlation/evaluate-ip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip: evalIp.trim() })
      });
      const d = await res.json();
      if (res.ok) {
        showToast(`Evaluation completed. Risk Level: ${d.threat?.riskLevel} (${d.threat?.riskScore}/100)`);
        loadData();
      } else {
        showToast(d.error || 'Evaluation failed');
      }
    } catch {
      showToast('Error evaluating IP');
    } finally {
      setEvaluating(false);
    }
  };

  const handleOpenIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTarget.trim()) return;
    try {
      const res = await securityFetch('/api/security/incidents/open', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target: newTarget.trim(), type: newTargetType })
      });
      const d = await res.json();
      if (res.ok) {
        showToast(`Security incident #${d.investigation.id} opened for ${newTarget}`);
        setNewTarget('');
        loadData();
      } else {
        showToast(d.error || 'Failed to open incident');
      }
    } catch {
      showToast('Error opening investigation');
    }
  };

  const handleContainIncident = async (id: string, action: string) => {
    try {
      const res = await securityFetch(`/api/security/incidents/${id}/contain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action })
      });
      const d = await res.json();
      if (res.ok) {
        showToast(d.details || 'Containment executed successfully');
        loadData();
      } else {
        showToast(d.error || 'Containment action failed');
      }
    } catch {
      showToast('Containment error');
    }
  };

  const handleToggleMaintenance = async (confirmedReason?: string) => {
    if (!maintenance) return;
    const targetState = !maintenance.enabled;
    if (targetState && typeof confirmedReason !== 'string') {
      setShowMaintReasonPrompt(true);
      return;
    }
    const reason = targetState ? (confirmedReason?.trim() || 'Emergency security maintenance') : '';
    setShowMaintReasonPrompt(false);

    try {
      const res = await securityFetch('/api/security/maintenance-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled: targetState,
          reason,
          allowedIps: ['127.0.0.1', '::1', '102.176.0.1']
        })
      });
      const d = await res.json();
      if (res.ok) {
        setMaintenance(d.maintenance);
        showToast(targetState ? 'Emergency maintenance mode ACTIVATED' : 'Maintenance mode deactivated');
      } else {
        showToast(d.error || 'Failed to toggle maintenance mode');
      }
    } catch {
      showToast('Maintenance toggle error');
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

      {/* Top Banner: Emergency Maintenance Mode (Item 75) & Incident Lifecycle (Item 50) */}
      <div className={`p-5 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all ${
        maintenance?.enabled 
          ? 'bg-rose-950/40 border-rose-800/80 text-rose-200' 
          : 'bg-slate-900 border-slate-800 text-slate-200'
      }`}>
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <AlertOctagon className={`w-5 h-5 ${maintenance?.enabled ? 'text-rose-400 animate-pulse' : 'text-slate-400'}`} />
            <h3 className="font-black text-sm text-white">Emergency Maintenance Mode & Incident Lifecycle</h3>
            <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
              maintenance?.enabled ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' : 'bg-slate-800 text-slate-400'
            }`}>
              {maintenance?.enabled ? 'SYSTEM LOCKED DOWN' : 'NORMAL TRAFFIC ACTIVE'}
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Lifecycle: <span className="font-mono text-cyan-400 font-bold">PREVENT → DETECT → BLOCK → ALERT → INVESTIGATE → CONTAIN → RECOVER → VERIFY → LEARN</span>
          </p>
          {maintenance?.enabled && (
            <p className="text-xs text-rose-300 font-medium pt-1">
              Active reason: "{maintenance.reason}". Non-whitelisted customer traffic is receiving 503 Service Unavailable.
            </p>
          )}
        </div>

        <button
          onClick={() => handleToggleMaintenance()}
          className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all ${
            maintenance?.enabled
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
              : 'bg-rose-600 hover:bg-rose-500 text-white'
          }`}
        >
          {maintenance?.enabled ? <CheckCircle2 className="w-4 h-4" /> : <AlertOctagon className="w-4 h-4" />}
          <span>{maintenance?.enabled ? 'LIFT MAINTENANCE MODE' : 'ENGAGE MAINTENANCE MODE'}</span>
        </button>
      </div>

      {showMaintReasonPrompt && (
        <div className="p-4 rounded-2xl bg-rose-950/60 border border-rose-500/40 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <input
            type="text"
            value={maintReasonInput}
            onChange={(e) => setMaintReasonInput(e.target.value)}
            placeholder="Enter reason for emergency maintenance mode..."
            className="flex-1 px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleToggleMaintenance(maintReasonInput)}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
            >
              Confirm Engage
            </button>
            <button
              type="button"
              onClick={() => setShowMaintReasonPrompt(false)}
              className="px-3 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Security Correlation Engine (Item 71 & 72) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-black text-sm text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              <span>Multi-Vector Security Correlation & Risk Scoring (0–100)</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Correlates isolated WAF blocks, rate limits, honeypot probes, and geo anomalies into combined threat profiles.
            </p>
          </div>

          <form onSubmit={handleEvaluateIp} className="flex items-center gap-2">
            <input
              type="text"
              value={evalIp}
              onChange={e => setEvalIp(e.target.value)}
              placeholder="e.g. 102.176.0.1"
              className="px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 font-mono w-44"
            />
            <button
              type="submit"
              disabled={evaluating}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl flex items-center gap-1.5"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{evaluating ? 'Analyzing...' : 'Correlate IP'}</span>
            </button>
          </form>
        </div>

        {threats.length === 0 ? (
          <div className="p-8 text-center bg-slate-950/60 rounded-xl border border-slate-800/80 text-slate-400 text-xs">
            No correlated high-risk attack vectors currently active. Use "Correlate IP" above to test any suspicious address.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {threats.map(t => (
              <div key={t.id} className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-white text-xs">{t.ip}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-black ${
                      t.riskLevel === 'CRITICAL' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' :
                      t.riskLevel === 'HIGH' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' :
                      t.riskLevel === 'MEDIUM' ? 'bg-indigo-500/20 text-indigo-400' :
                      'bg-slate-800 text-slate-400'
                    }`}>
                      {t.riskLevel} ({t.riskScore}/100)
                    </span>
                  </div>
                  {t.isAutoContained && (
                    <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3" /> Auto-Contained
                    </span>
                  )}
                </div>

                <div className="text-xs space-y-1">
                  <p className="text-slate-400 text-[11px]">
                    <span className="font-bold text-slate-300">Triggers: </span>
                    {t.triggers.join(', ') || 'General reconnaissance'}
                  </p>
                  <p className="text-slate-400 text-[11px]">
                    <span className="font-bold text-slate-300">Action: </span>
                    <span className="font-mono text-cyan-400">{t.recommendedAction}</span>
                  </p>
                  <p className="text-slate-500 text-[10px]">
                    First seen: {new Date(t.firstSeenAt).toLocaleTimeString()} • Contributing events: {t.contributingEvents.length}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Incident Response & Containment Playbook (Item 76) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-black text-sm text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              <span>Incident Response & Containment Center</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Lock compromised accounts, revoke active sessions across the fleet, block IPs, or isolate integrations.
            </p>
          </div>

          <form onSubmit={handleOpenIncident} className="flex items-center gap-2">
            <select
              value={newTargetType}
              onChange={e => setNewTargetType(e.target.value as any)}
              className="px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-300 font-bold"
            >
              <option value="IP_ADDRESS">IP Address</option>
              <option value="USER_ACCOUNT">User Email/ID</option>
            </select>
            <input
              type="text"
              value={newTarget}
              onChange={e => setNewTarget(e.target.value)}
              placeholder="e.g. 192.168.1.1 or user@mail.com"
              className="px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 font-mono w-48"
            />
            <button
              type="submit"
              className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl"
            >
              Open Incident
            </button>
          </form>
        </div>

        {investigations.length === 0 ? (
          <div className="p-8 text-center bg-slate-950/60 rounded-xl border border-slate-800/80 text-slate-400 text-xs">
            No active incident investigations open. All systems within standard baseline tolerance.
          </div>
        ) : (
          <div className="space-y-3">
            {investigations.map(inv => (
              <div key={inv.id} className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-indigo-400 text-xs">#{inv.id}</span>
                    <span className="text-white font-bold text-xs">{inv.targetIpOrUser}</span>
                    <span className="px-2 py-0.5 bg-slate-800 text-slate-400 rounded text-[10px] font-mono">
                      {inv.type}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-black ${
                      inv.status === 'CONTAINED' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                    }`}>
                      {inv.status}
                    </span>
                  </div>

                  {/* Containment Action Buttons */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      onClick={() => handleContainIncident(inv.id, 'BLOCK_IP')}
                      className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold rounded-lg flex items-center gap-1"
                    >
                      <Lock className="w-3 h-3 text-rose-400" />
                      <span>Block IP</span>
                    </button>
                    <button
                      onClick={() => handleContainIncident(inv.id, 'REVOKE_SESSIONS')}
                      className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold rounded-lg flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3 text-amber-400" />
                      <span>Revoke Sessions</span>
                    </button>
                    <button
                      onClick={() => handleContainIncident(inv.id, 'LOCK_USER')}
                      className="px-2.5 py-1 bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/30 text-[11px] font-bold rounded-lg flex items-center gap-1"
                    >
                      <UserX className="w-3 h-3" />
                      <span>Lock Account</span>
                    </button>
                  </div>
                </div>

                {inv.containmentActionsTaken.length > 0 && (
                  <div className="p-2.5 bg-slate-900 rounded-lg text-slate-300 text-xs space-y-1">
                    <span className="font-bold text-[11px] text-slate-400 uppercase tracking-wider block">Executed Containments:</span>
                    {inv.containmentActionsTaken.map((act, idx) => (
                      <div key={idx} className="flex items-center gap-1.5 text-[11px] text-emerald-400">
                        <CheckCircle2 className="w-3 h-3 flex-shrink-0" />
                        <span>{act}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
