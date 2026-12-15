import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Clock,
  Play,
  Shield,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Sliders,
  Check,
  RotateCcw,
  Activity
} from 'lucide-react';
import { ScanScheduleConfig, ScanRunResult } from '../types/securityTypes';
import { securityFetch } from '../services/securityApi';

export const AdminSecurityScanSchedulerHub: React.FC = () => {
  const [config, setConfig] = useState<ScanScheduleConfig | null>(null);
  const [history, setHistory] = useState<ScanRunResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningScan, setRunningScan] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    fetchSchedulerData();
  }, []);

  const fetchSchedulerData = async () => {
    setLoading(true);
    try {
      const res = await securityFetch('/api/security/scheduler/config');
      if (res.ok) {
        const data = await res.json();
        setConfig(data.config);
        setHistory(data.history || []);
      }
    } catch (err) {
      console.error('Failed to load scan scheduler:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setSavingConfig(true);
    setMessage(null);
    try {
      const res = await securityFetch('/api/security/scheduler/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config)
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: 'Scan schedule configuration updated successfully!' });
        setConfig(data.config);
      } else {
        setMessage({ type: 'error', text: data.error || 'Failed to update schedule' });
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Error updating config' });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleExecuteScanNow = async () => {
    setRunningScan(true);
    setMessage(null);
    try {
      const res = await securityFetch('/api/security/scheduler/execute', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: `Scan completed in ${data.result.durationMs}ms. ${data.result.totalChecksPassed} checks passed.` });
        fetchSchedulerData();
      } else {
        setMessage({ type: 'error', text: data.error || 'Scan failed' });
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Scan error' });
    } finally {
      setRunningScan(false);
    }
  };

  if (loading || !config) {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-slate-900 rounded-3xl border border-slate-800">
        <RefreshCw className="w-8 h-8 text-indigo-400 animate-spin mb-3" />
        <p className="text-sm font-bold text-slate-300">Loading Security Scan Scheduler...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-slate-100">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 p-6 rounded-3xl border border-slate-800 shadow-xl">
        <div>
          <div className="flex items-center gap-2">
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
              config.enabled ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}>
              {config.enabled ? 'SCHEDULE ACTIVE' : 'SCHEDULE PAUSED'}
            </span>
            <span className="px-2.5 py-0.5 bg-indigo-500/20 text-indigo-300 font-extrabold text-[10px] rounded-full uppercase border border-indigo-500/30">
              Frequency: {config.frequency.toUpperCase()}
            </span>
          </div>
          <h1 className="text-lg font-black text-white flex items-center gap-2 mt-1">
            <Calendar className="w-5 h-5 text-indigo-400" />
            Automated Security Scan Scheduler
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Schedule recurring automated scans (Daily, Weekly, or Manual On-Demand) across WAF rules, SSL certificates, CVE catalogs, IAM compliance, and database shields.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchSchedulerData}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl border border-slate-700 flex items-center gap-1.5 transition-all"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>

          <button
            onClick={handleExecuteScanNow}
            disabled={runningScan}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/30 flex items-center gap-1.5 transition-all"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{runningScan ? 'Running Scan Engine...' : 'Run Security Scan Now'}</span>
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
          {message.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Configuration & Next Run */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Next Run Info */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
          <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-400" />
            Schedule Timers
          </h2>

          <div className="space-y-3 text-xs">
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl">
              <span className="text-[10px] text-slate-400 uppercase font-bold">Last Run Timestamp</span>
              <p className="font-bold text-white mt-0.5">
                {config.lastRunAt ? new Date(config.lastRunAt).toLocaleString() : 'Never'}
              </p>
            </div>

            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl">
              <span className="text-[10px] text-slate-400 uppercase font-bold">Next Automated Execution</span>
              <p className="font-bold text-indigo-400 mt-0.5">
                {config.nextRunAt ? new Date(config.nextRunAt).toLocaleString() : 'Manual Trigger Only'}
              </p>
            </div>

            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl">
              <span className="text-[10px] text-slate-400 uppercase font-bold">Execution Target Time (UTC)</span>
              <p className="font-bold text-white mt-0.5 font-mono">{config.scheduledTimeUtc} UTC</p>
            </div>
          </div>
        </div>

        {/* Schedule Form */}
        <form onSubmit={handleSaveConfig} className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 md:col-span-2">
          <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
            <Sliders className="w-4 h-4 text-indigo-400" />
            Configure Frequency & Target Modules
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block text-slate-400 font-bold mb-1">Scan Frequency</label>
              <select
                value={config.frequency}
                onChange={(e: any) => setConfig({ ...config, frequency: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white"
              >
                <option value="daily">Daily (Every 24 Hours)</option>
                <option value="weekly">Weekly (Every 7 Days)</option>
                <option value="manual">Manual On-Demand Only</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1">Execution Time (UTC)</label>
              <input
                type="time"
                value={config.scheduledTimeUtc}
                onChange={(e) => setConfig({ ...config, scheduledTimeUtc: e.target.value })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono"
              />
            </div>

            <div className="flex items-center pt-5">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.enabled}
                  onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
                  className="w-4 h-4 rounded text-indigo-600"
                />
                <span className="text-white font-bold text-xs">Enable Automated Scheduler</span>
              </label>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800">
            <span className="text-xs font-bold text-slate-300 block mb-2">Target Inspection Suites:</span>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 text-xs">
              {Object.entries(config.targetSuites).map(([suiteKey, isChecked]) => (
                <label key={suiteKey} className="flex items-center gap-2 cursor-pointer p-2 bg-slate-950 rounded-xl border border-slate-800">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={(e) => setConfig({
                      ...config,
                      targetSuites: { ...config.targetSuites, [suiteKey]: e.target.checked }
                    })}
                    className="w-3.5 h-3.5 rounded text-indigo-600"
                  />
                  <span className="text-slate-300 font-medium capitalize">
                    {suiteKey.replace(/([A-Z])/g, ' $1')}
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={savingConfig}
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-md shadow-indigo-600/30 transition-all"
            >
              {savingConfig ? 'Saving Schedule...' : 'Save Schedule Settings'}
            </button>
          </div>
        </form>
      </div>

      {/* Scan History */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
        <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
          <Activity className="w-4 h-4 text-indigo-400" />
          Recent Scan Runs & Execution Logs ({history.length})
        </h2>

        <div className="space-y-3">
          {history.map(run => (
            <div
              key={run.id}
              className="p-4 bg-slate-950 border border-slate-800 rounded-2xl space-y-3"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-white">
                    Scan {run.id} ({run.frequency.toUpperCase()})
                  </span>
                  <span className="px-2 py-0.5 bg-slate-800 text-slate-300 rounded font-mono text-[10px]">
                    Initiator: {run.initiatedBy}
                  </span>
                  <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 rounded font-bold text-[10px]">
                    ✓ {run.totalChecksPassed} Suites Passed
                  </span>
                  {run.totalFindings > 0 && (
                    <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 rounded font-bold text-[10px]">
                      {run.totalFindings} Findings
                    </span>
                  )}
                </div>

                <span className="text-slate-500 text-[11px]">
                  {new Date(run.timestamp).toLocaleString()} ({run.durationMs}ms duration)
                </span>
              </div>

              {/* Suite mini breakdown */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 pt-2 border-t border-slate-800/80 text-[11px]">
                {run.suiteResults.map((s, idx) => (
                  <div key={idx} className="p-2 bg-slate-900/60 rounded-lg flex items-center justify-between">
                    <span className="text-slate-400 font-bold">{s.suiteName}</span>
                    <span className={`font-black ${
                      s.status === 'PASS' ? 'text-emerald-400' : s.status === 'WARNING' ? 'text-amber-400' : 'text-rose-400'
                    }`}>
                      {s.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}

          {history.length === 0 && (
            <div className="p-8 text-center text-slate-500 text-xs">
              No previous security scan runs found. Click "Run Security Scan Now" to trigger one.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
