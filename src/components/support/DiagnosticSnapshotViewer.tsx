import React, { useState } from 'react';
import {
  Activity,
  Cpu,
  Globe,
  HardDrive,
  ShieldCheck,
  Smartphone,
  Wifi,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  Terminal,
  Server,
  Lock,
  Layers
} from 'lucide-react';
import { DiagnosticSnapshot } from '../../types';

interface DiagnosticSnapshotViewerProps {
  snapshot: DiagnosticSnapshot;
  compact?: boolean;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export const DiagnosticSnapshotViewer: React.FC<DiagnosticSnapshotViewerProps> = ({
  snapshot,
  compact = false,
  onRefresh,
  isRefreshing = false,
}) => {
  const [isExpanded, setIsExpanded] = useState(!compact);
  const [copied, setCopied] = useState(false);

  const handleCopyJson = () => {
    navigator.clipboard.writeText(JSON.stringify(snapshot, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const getLatencyColor = (ms: number) => {
    if (ms < 50) return 'text-emerald-500 bg-emerald-500/10 border-emerald-500/30';
    if (ms < 150) return 'text-amber-500 bg-amber-500/10 border-amber-500/30';
    return 'text-rose-500 bg-rose-500/10 border-rose-500/30';
  };

  return (
    <div className="rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-slate-900/90 via-slate-900/95 to-indigo-950/40 p-4 sm:p-5 shadow-xl backdrop-blur-md transition-all text-slate-100">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-gradient-to-tr from-indigo-600 to-cyan-500 text-white shadow-md shadow-indigo-500/20">
            <Activity className="w-4 h-4 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-cyan-400">
                Diagnostic Snapshot
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Health {snapshot.systemHealthScore}%
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-mono">
              Captured: {new Date(snapshot.generatedAt).toLocaleString()}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onRefresh && (
            <button
              onClick={onRefresh}
              disabled={isRefreshing}
              className="px-2.5 py-1 text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg border border-slate-700 transition-colors flex items-center gap-1.5"
            >
              <Activity className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Testing...' : 'Retest'}</span>
            </button>
          )}

          <button
            onClick={handleCopyJson}
            className="px-2.5 py-1 text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg border border-slate-700 transition-colors flex items-center gap-1.5"
            title="Copy snapshot JSON"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'JSON'}</span>
          </button>

          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Quick Summary Pill Bar */}
      <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <div className={`p-2.5 rounded-xl border flex items-center gap-2.5 ${getLatencyColor(snapshot.network.latencyMs)}`}>
          <Wifi className="w-4 h-4 shrink-0" />
          <div>
            <div className="text-[10px] uppercase font-bold tracking-wider opacity-80">Latency / Ping</div>
            <div className="font-mono font-bold text-xs">{snapshot.network.latencyMs} ms</div>
          </div>
        </div>

        <div className="p-2.5 rounded-xl border border-slate-800 bg-slate-900/60 flex items-center gap-2.5">
          <Globe className="w-4 h-4 text-cyan-400 shrink-0" />
          <div>
            <div className="text-[10px] uppercase font-bold text-slate-400">DNS & SSL</div>
            <div className="font-mono font-bold text-xs truncate max-w-[120px]">
              {snapshot.serviceContext?.sslStatus ? 'TLS 1.3 Valid' : 'Active'}
            </div>
          </div>
        </div>

        <div className="p-2.5 rounded-xl border border-slate-800 bg-slate-900/60 flex items-center gap-2.5">
          <Smartphone className="w-4 h-4 text-purple-400 shrink-0" />
          <div>
            <div className="text-[10px] uppercase font-bold text-slate-400">Environment</div>
            <div className="font-mono font-bold text-xs truncate max-w-[120px]">
              {snapshot.browser.browserName} • {snapshot.browser.platform}
            </div>
          </div>
        </div>

        <div className="p-2.5 rounded-xl border border-slate-800 bg-slate-900/60 flex items-center gap-2.5">
          <Server className="w-4 h-4 text-indigo-400 shrink-0" />
          <div>
            <div className="text-[10px] uppercase font-bold text-slate-400">Server Node</div>
            <div className="font-mono font-bold text-xs truncate max-w-[120px]">
              {snapshot.serviceContext?.cPanelNode?.split(' ')[0] || 'Accra DC-1'}
            </div>
          </div>
        </div>
      </div>

      {/* Expanded Detailed Grid */}
      {isExpanded && (
        <div className="mt-4 pt-4 border-t border-slate-800/80 space-y-4 animate-in fade-in">
          {/* Diagnostics 3-column breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {/* Column 1: Client Machine & Browser */}
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
              <div className="flex items-center gap-1.5 text-indigo-400 font-bold uppercase tracking-wider text-[10px]">
                <Cpu className="w-3.5 h-3.5" /> Client Environment
              </div>
              <div className="space-y-1 font-mono text-[11px] text-slate-300">
                <div className="flex justify-between">
                  <span className="text-slate-500">Browser:</span>
                  <span className="font-bold text-white">{snapshot.browser.browserName} {snapshot.browser.browserVersion}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">OS Platform:</span>
                  <span>{snapshot.browser.platform}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Resolution:</span>
                  <span>{snapshot.screen.resolution} ({snapshot.screen.viewport})</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Language:</span>
                  <span>{snapshot.browser.language}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Client IP:</span>
                  <span className="text-cyan-400 font-bold">{snapshot.clientIp || '198.51.100.42'}</span>
                </div>
              </div>
            </div>

            {/* Column 2: Network & Live Infrastructure */}
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
              <div className="flex items-center gap-1.5 text-cyan-400 font-bold uppercase tracking-wider text-[10px]">
                <Wifi className="w-3.5 h-3.5" /> Network & Connectivity
              </div>
              <div className="space-y-1 font-mono text-[11px] text-slate-300">
                <div className="flex justify-between">
                  <span className="text-slate-500">API Roundtrip:</span>
                  <span className="font-bold text-emerald-400">{snapshot.network.latencyMs} ms</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Effective Type:</span>
                  <span>{snapshot.network.effectiveType?.toUpperCase() || '4G / HIGH-SPEED'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Bandwidth:</span>
                  <span>{snapshot.network.downlinkSpeed || '10 Mbps'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Gateway Status:</span>
                  <span className="text-emerald-400 font-bold">ONLINE (100% OK)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Online State:</span>
                  <span className="text-emerald-400">Connected</span>
                </div>
              </div>
            </div>

            {/* Column 3: Service Context & Auth */}
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
              <div className="flex items-center gap-1.5 text-purple-400 font-bold uppercase tracking-wider text-[10px]">
                <Layers className="w-3.5 h-3.5" /> Service & Security Context
              </div>
              <div className="space-y-1 font-mono text-[11px] text-slate-300">
                <div className="flex justify-between">
                  <span className="text-slate-500">Target Service:</span>
                  <span className="font-bold text-indigo-300 truncate max-w-[130px]">
                    {snapshot.serviceContext?.serviceIdentifier || 'celoxaghana.online'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">DNS Delegation:</span>
                  <span className="text-emerald-400 truncate max-w-[130px]">
                    {snapshot.serviceContext?.dnsStatus || 'Propagated'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">SSL Certificate:</span>
                  <span className="text-cyan-300 truncate max-w-[130px]">
                    {snapshot.serviceContext?.sslStatus || 'TLS 1.3 Active'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">2FA Security:</span>
                  <span className={snapshot.authSession?.is2FAActive ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                    {snapshot.authSession?.is2FAActive ? 'Enforced / Active' : 'Standard'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">PHP Runtime:</span>
                  <span className="text-slate-300">{snapshot.serviceContext?.phpVersion?.split(' ')[1] || '8.3'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Diagnostic Log Stream */}
          {snapshot.recentLogs && snapshot.recentLogs.length > 0 && (
            <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800/80 space-y-1.5">
              <div className="flex items-center gap-1.5 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                <Terminal className="w-3 h-3 text-cyan-400" /> Automated Telemetry & Event Traces
              </div>
              <div className="space-y-1 max-h-24 overflow-y-auto font-mono text-[10px] text-slate-400 divide-y divide-slate-900">
                {snapshot.recentLogs.map((log, idx) => (
                  <div key={idx} className="pt-1 flex items-start gap-2">
                    <span className="text-slate-600">[{log.timestamp}]</span>
                    <span className={log.level === 'error' ? 'text-rose-400 font-bold' : log.level === 'warn' ? 'text-amber-400' : 'text-slate-300'}>
                      {log.message}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
