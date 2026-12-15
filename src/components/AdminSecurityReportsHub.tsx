import React, { useState, useEffect } from 'react';
import {
  FileText,
  Download,
  Shield,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Lock,
  Globe,
  Activity,
  Calendar,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  Printer
} from 'lucide-react';
import { SecurityReport } from '../types/securityTypes';
import { securityFetch } from '../services/securityApi';

export const AdminSecurityReportsHub: React.FC = () => {
  const [report, setReport] = useState<SecurityReport | null>(null);
  const [timeframe, setTimeframe] = useState<'24h' | '7d' | '30d'>('24h');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchReport();
  }, [timeframe]);

  const fetchReport = async () => {
    setLoading(true);
    try {
      const res = await securityFetch(`/api/security/reports/generate?timeframe=${timeframe}`);
      if (res.ok) {
        const data = await res.json();
        setReport(data.report);
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        console.warn('Security report refresh deferred:', err?.message || err);
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading || !report) {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-slate-900 rounded-3xl border border-slate-800">
        <RefreshCw className="w-8 h-8 text-indigo-400 animate-spin mb-3" />
        <p className="text-sm font-bold text-slate-300">Generating Enterprise Security Report...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-slate-100">
      {/* Top Banner & Filter Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 p-6 rounded-3xl border border-slate-800 shadow-xl">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 bg-indigo-500/20 text-indigo-300 font-extrabold text-[10px] rounded-full uppercase border border-indigo-500/30">
              Executive SOC Intelligence
            </span>
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
              report.overallStatus === 'OPTIMAL'
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
            }`}>
              Status: {report.overallStatus} (Score: {report.systemHealthScore}/100)
            </span>
          </div>
          <h1 className="text-lg font-black text-white flex items-center gap-2 mt-1">
            <FileText className="w-5 h-5 text-indigo-400" />
            Enterprise Security & Incident Intelligence Report
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Comprehensive audit report across mitigated threats, blocked requests, CVE posture, authentication lockouts, and fleet health.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Timeframe Switcher */}
          <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
            <button
              onClick={() => setTimeframe('24h')}
              className={`px-3 py-1 rounded-lg font-bold transition-all ${
                timeframe === '24h' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              24 Hours
            </button>
            <button
              onClick={() => setTimeframe('7d')}
              className={`px-3 py-1 rounded-lg font-bold transition-all ${
                timeframe === '7d' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              7 Days
            </button>
            <button
              onClick={() => setTimeframe('30d')}
              className={`px-3 py-1 rounded-lg font-bold transition-all ${
                timeframe === '30d' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              30 Days
            </button>
          </div>

          <a
            href={`/api/security/reports/export-csv?timeframe=${timeframe}`}
            download
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 flex items-center gap-1.5 transition-all"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </a>

          <button
            onClick={handlePrint}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 flex items-center gap-1.5 transition-all"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* KPI Metric Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <span className="text-[10px] text-slate-400 uppercase font-bold">Threats Mitigated</span>
          <p className="font-black text-2xl text-indigo-400 mt-1">
            {report.threats.totalThreatsMitigated}
          </p>
          <span className="text-[11px] text-slate-500">Neutralized at edge</span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <span className="text-[10px] text-slate-400 uppercase font-bold">Blocked Inbound Requests</span>
          <p className="font-black text-2xl text-rose-400 mt-1">
            {report.blockedRequests.totalBlocked}
          </p>
          <span className="text-[11px] text-slate-500">WAF, Bots & Rate Limits</span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <span className="text-[10px] text-slate-400 uppercase font-bold">Vulnerability CVEs</span>
          <p className="font-black text-2xl text-emerald-400 mt-1">
            {report.vulnerabilities.critical} Critical / {report.vulnerabilities.high} High
          </p>
          <span className="text-[11px] text-slate-500">Dependencies scanned</span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <span className="text-[10px] text-slate-400 uppercase font-bold">Fleet Subsystem Uptime</span>
          <p className="font-black text-2xl text-white mt-1">
            {report.systemHealth.overallUptimePercent}%
          </p>
          <span className="text-[11px] text-slate-500">
            {report.systemHealth.subsystemsOnlineCount}/{report.systemHealth.totalSubsystems} subsystems operational
          </span>
        </div>
      </div>

      {/* Threats & Blocked Requests Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Threats Breakdown */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
          <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-indigo-400" />
            Detected Threats & Active Mitigations
          </h2>

          <div className="space-y-3">
            {report.threats.breakdown.map((t, idx) => (
              <div key={idx} className="p-3 bg-slate-950 border border-slate-800 rounded-xl space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-extrabold text-white">{t.threatType}</span>
                  <span className="font-black text-indigo-400 font-mono">{t.count} attempts</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Mitigation: {t.mitigation}</span>
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                    t.severity === 'CRITICAL' ? 'bg-rose-500/20 text-rose-300' : 'bg-amber-500/20 text-amber-300'
                  }`}>
                    {t.severity}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Blocked Requests by Cause */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
          <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
            <Shield className="w-4 h-4 text-indigo-400" />
            Blocked Requests Breakdown
          </h2>

          <div className="space-y-2.5 text-xs">
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between">
              <span className="text-slate-300 font-bold">WAF Rule Interceptions (OWASP):</span>
              <span className="font-mono font-black text-white">{report.blockedRequests.byWaf}</span>
            </div>
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between">
              <span className="text-slate-300 font-bold">Malicious Bot & Scraper Drops:</span>
              <span className="font-mono font-black text-white">{report.blockedRequests.byBots}</span>
            </div>
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between">
              <span className="text-slate-300 font-bold">Rate Limit Floods Throttled:</span>
              <span className="font-mono font-black text-white">{report.blockedRequests.byRateLimits}</span>
            </div>
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between">
              <span className="text-slate-300 font-bold">Geo-Fencing Country Restrictions:</span>
              <span className="font-mono font-black text-white">{report.blockedRequests.byGeoFencing}</span>
            </div>
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between">
              <span className="text-slate-300 font-bold">Active IP Firewall Bans:</span>
              <span className="font-mono font-black text-white">{report.blockedRequests.byIpFirewall}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Authentication & Health Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Authentication Summary */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
          <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
            <Lock className="w-4 h-4 text-indigo-400" />
            Authentication & Credential Health
          </h2>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl">
              <span className="text-[10px] text-slate-400 uppercase font-bold">Successful Logins</span>
              <p className="font-black text-lg text-emerald-400 mt-0.5">{report.authentication.successfulLogins}</p>
            </div>
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl">
              <span className="text-[10px] text-slate-400 uppercase font-bold">Failed Login Attempts</span>
              <p className="font-black text-lg text-rose-400 mt-0.5">{report.authentication.failedLogins}</p>
            </div>
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl">
              <span className="text-[10px] text-slate-400 uppercase font-bold">Active Lockouts</span>
              <p className="font-black text-lg text-amber-400 mt-0.5">{report.authentication.activeLockouts}</p>
            </div>
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl">
              <span className="text-[10px] text-slate-400 uppercase font-bold">MFA Challenges Issued</span>
              <p className="font-black text-lg text-indigo-400 mt-0.5">{report.authentication.mfaChallengesIssued}</p>
            </div>
          </div>
        </div>

        {/* System Health & TLS */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
          <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
            <Activity className="w-4 h-4 text-indigo-400" />
            Infrastructure & Cryptographic Health
          </h2>

          <div className="space-y-3 text-xs">
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between">
              <span className="text-slate-300 font-bold">SSL Certificate Days Remaining:</span>
              <span className="font-mono font-black text-emerald-400">{report.systemHealth.sslDaysRemaining} Days</span>
            </div>
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between">
              <span className="text-slate-300 font-bold">Active Protocol:</span>
              <span className="font-mono font-black text-white">{report.systemHealth.sslProtocol}</span>
            </div>
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between">
              <span className="text-slate-300 font-bold">System Health Score:</span>
              <span className="font-mono font-black text-emerald-400">{report.systemHealthScore} / 100</span>
            </div>
          </div>
        </div>
      </div>

      {/* Important Events Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
        <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
          <Clock className="w-4 h-4 text-indigo-400" />
          Important Security Events & Audit Trail
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-950 text-slate-400 border-b border-slate-800 font-extrabold">
                <th className="py-2.5 px-4">Severity</th>
                <th className="py-2.5 px-4">Action</th>
                <th className="py-2.5 px-4">Actor</th>
                <th className="py-2.5 px-4">Details</th>
                <th className="py-2.5 px-4">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {report.importantEvents.map(evt => (
                <tr key={evt.id} className="hover:bg-slate-800/40">
                  <td className="py-2.5 px-4">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      evt.severity === 'ALERT'
                        ? 'bg-rose-500/20 text-rose-300'
                        : evt.severity === 'WARNING'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-blue-500/20 text-blue-300'
                    }`}>
                      {evt.severity}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 font-bold text-white">{evt.action}</td>
                  <td className="py-2.5 px-4 text-slate-300 font-mono text-[11px]">{evt.actor}</td>
                  <td className="py-2.5 px-4 text-slate-400 text-[11px] max-w-sm truncate">{evt.details}</td>
                  <td className="py-2.5 px-4 text-slate-500 text-[11px]">
                    {new Date(evt.timestamp).toLocaleTimeString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
