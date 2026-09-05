import React, { useState } from 'react';
import { 
  BarChart3, 
  FileText, 
  Activity, 
  Download, 
  RefreshCw, 
  AlertOctagon, 
  Search, 
  TrendingUp, 
  Users, 
  Globe, 
  Clock
} from 'lucide-react';
import { CpanelAccountState } from '../../types';

interface CpanelMetricsLogsProps {
  state: CpanelAccountState;
  onRefresh: () => void;
}

export const CpanelMetricsLogs: React.FC<CpanelMetricsLogsProps> = ({
  state,
}) => {
  const [activeTab, setActiveTab] = useState<'awstats' | 'errorlogs' | 'resourceusage'>('awstats');
  const [logFilter, setLogFilter] = useState('');

  const activeLogs = state.logs || state.recentLogs || [];
  const bandwidthMb = state.bandwidthUsedMb ?? ((state.metrics?.bandwidthUsageGb || 1.4) * 1024);

  const filteredLogs = activeLogs.filter((l) => 
    l.message.toLowerCase().includes(logFilter.toLowerCase()) || 
    l.type.toLowerCase().includes(logFilter.toLowerCase())
  );

  return (
    <div className="space-y-6 text-xs">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-500">
              <BarChart3 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-extrabold text-base text-slate-900 dark:text-white">
                Metrics, AWStats & Real-Time Error Logs
              </h2>
              <p className="text-xs text-slate-400">
                Detailed visitor analytics, bandwidth utilization graphs, and live web server diagnostics.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('awstats')}
              className={`px-3 py-2 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 ${
                activeTab === 'awstats'
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-600/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>AWStats Analytics</span>
            </button>
            <button
              onClick={() => setActiveTab('errorlogs')}
              className={`px-3 py-2 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 ${
                activeTab === 'errorlogs'
                  ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Live Error Log</span>
            </button>
            <button
              onClick={() => setActiveTab('resourceusage')}
              className={`px-3 py-2 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 ${
                activeTab === 'resourceusage'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Resource Usage (LVE)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tab: AWStats Analytics */}
      {activeTab === 'awstats' && (
        <div className="space-y-6">
          {/* Top Metrics Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-1">
              <span className="text-slate-400 font-bold uppercase text-[10px]">Unique Visitors</span>
              <div className="text-xl font-extrabold text-slate-900 dark:text-white">14,892</div>
              <span className="text-emerald-500 font-bold text-[10px]">+18.4% this month</span>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-1">
              <span className="text-slate-400 font-bold uppercase text-[10px]">Number of Visits</span>
              <div className="text-xl font-extrabold text-slate-900 dark:text-white">28,410</div>
              <span className="text-emerald-500 font-bold text-[10px]">1.9 visits/visitor</span>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-1">
              <span className="text-slate-400 font-bold uppercase text-[10px]">Page Views</span>
              <div className="text-xl font-extrabold text-slate-900 dark:text-white">89,204</div>
              <span className="text-blue-500 font-bold text-[10px]">3.14 pages/visit</span>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-1">
              <span className="text-slate-400 font-bold uppercase text-[10px]">Bandwidth Transfer</span>
              <div className="text-xl font-extrabold text-slate-900 dark:text-white">{(bandwidthMb / 1024).toFixed(2)} GB</div>
              <span className="text-purple-500 font-bold text-[10px]">Avg 34.2 KB/hit</span>
            </div>
          </div>

          {/* Traffic Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Top Countries */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Globe className="w-4 h-4 text-purple-500" />
                Top Countries by Traffic
              </h3>
              <div className="space-y-2">
                {[
                  { country: 'United States', code: 'US', pct: 42, hits: '37,465' },
                  { country: 'United Kingdom', code: 'GB', pct: 18, hits: '16,056' },
                  { country: 'Germany', code: 'DE', pct: 14, hits: '12,488' },
                  { country: 'Canada', code: 'CA', pct: 11, hits: '9,812' },
                  { country: 'Nigeria', code: 'NG', pct: 8, hits: '7,136' },
                ].map((c) => (
                  <div key={c.code} className="space-y-1">
                    <div className="flex justify-between font-medium">
                      <span className="text-slate-800 dark:text-slate-200">{c.country} ({c.code})</span>
                      <span className="text-slate-500 font-mono">{c.hits} hits ({c.pct}%)</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                      <div className="h-full bg-purple-600 rounded-full" style={{ width: `${c.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* HTTP Status Breakdown */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-500" />
                HTTP Response Codes
              </h3>
              <div className="space-y-2">
                {[
                  { code: 'HTTP 200 OK', desc: 'Successful requests', count: '84,102', pct: 94.2, color: 'bg-emerald-500' },
                  { code: 'HTTP 301/302 Redirect', desc: 'HTTPS & URL redirects', count: '3,450', pct: 3.8, color: 'bg-blue-500' },
                  { code: 'HTTP 404 Not Found', desc: 'Missing assets / URLs', count: '1,420', pct: 1.6, color: 'bg-amber-500' },
                  { code: 'HTTP 500 Error', desc: 'Internal server errors', count: '232', pct: 0.4, color: 'bg-rose-500' },
                ].map((item) => (
                  <div key={item.code} className="space-y-1">
                    <div className="flex justify-between font-medium">
                      <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{item.code}</span>
                      <span className="text-slate-500 font-mono">{item.count} ({item.pct}%)</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                      <div className={`h-full ${item.color} rounded-full`} style={{ width: `${item.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Error Logs Stream */}
      {activeTab === 'errorlogs' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={logFilter}
                onChange={(e) => setLogFilter(e.target.value)}
                placeholder="Filter logs by message or type..."
                className="w-full pl-8 pr-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs"
              />
            </div>

            <button
              onClick={() => {
                const text = activeLogs.map(l => `[${l.timestamp}] [${l.type.toUpperCase()}] ${l.message}`).join('\n');
                const blob = new Blob([text], { type: 'text/plain' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `error_log_${state.domain}.txt`;
                a.click();
              }}
              className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold text-xs flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Raw Log</span>
            </button>
          </div>

          <div className="bg-slate-950 rounded-2xl border border-slate-800 p-4 font-mono text-[11px] leading-relaxed max-h-[500px] overflow-y-auto space-y-2 text-slate-300">
            {filteredLogs.length === 0 ? (
              <div className="text-slate-500 text-center py-6">No error log entries match your filter.</div>
            ) : (
              filteredLogs.map((log) => (
                <div key={log.id} className="flex items-start gap-2 hover:bg-slate-900/80 p-1.5 rounded">
                  <span className="text-slate-500 shrink-0">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
                  <span className={`px-1.5 py-0.2 rounded font-black text-[10px] uppercase shrink-0 ${
                    log.type === 'error' ? 'bg-rose-500/20 text-rose-400' :
                    log.type === 'warn' ? 'bg-amber-500/20 text-amber-400' :
                    'bg-cyan-500/20 text-cyan-400'
                  }`}>
                    {log.type}
                  </span>
                  <span className="text-slate-200 break-all">{log.message}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab: Resource Usage LVE */}
      {activeTab === 'resourceusage' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-6">
          <div className="space-y-1">
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
              CloudLinux LVE Resource Limits & Throttling Status
            </h3>
            <p className="text-xs text-slate-400">
              Real-time hardware isolation metrics allocated to cPanel user <code className="text-orange-500 font-mono">{state.cpanelUser}</code>.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
              <span className="text-slate-400 font-bold uppercase text-[10px]">CPU Usage Limit</span>
              <div className="text-xl font-extrabold text-slate-900 dark:text-white">18% <span className="text-xs text-slate-400 font-normal">/ 100% (2 vCPUs)</span></div>
              <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500" style={{ width: '18%' }} />
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
              <span className="text-slate-400 font-bold uppercase text-[10px]">Physical Memory (RAM)</span>
              <div className="text-xl font-extrabold text-slate-900 dark:text-white">384 MB <span className="text-xs text-slate-400 font-normal">/ 2048 MB</span></div>
              <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                <div className="h-full bg-blue-500" style={{ width: '19%' }} />
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
              <span className="text-slate-400 font-bold uppercase text-[10px]">I/O Usage</span>
              <div className="text-xl font-extrabold text-slate-900 dark:text-white">1.2 MB/s <span className="text-xs text-slate-400 font-normal">/ 20 MB/s</span></div>
              <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                <div className="h-full bg-purple-500" style={{ width: '6%' }} />
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
              <span className="text-slate-400 font-bold uppercase text-[10px]">Entry Processes (EP)</span>
              <div className="text-xl font-extrabold text-slate-900 dark:text-white">2 <span className="text-xs text-slate-400 font-normal">/ 30 max</span></div>
              <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500" style={{ width: '7%' }} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
