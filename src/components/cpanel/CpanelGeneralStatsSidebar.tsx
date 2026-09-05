import React from 'react';
import { 
  Server, 
  HardDrive, 
  Activity, 
  Database, 
  Mail, 
  Globe, 
  Cpu, 
  Gauge, 
  Zap, 
  ShieldCheck, 
  Folder,
  Layers
} from 'lucide-react';
import { CpanelAccountState } from '../../types';

interface CpanelGeneralStatsSidebarProps {
  state: CpanelAccountState;
  onSelectFeature?: (featureId: string) => void;
}

export const CpanelGeneralStatsSidebar: React.FC<CpanelGeneralStatsSidebarProps> = ({
  state,
  onSelectFeature,
}) => {
  // Calculations
  const diskPct = Math.min(100, Math.round((state.metrics.diskUsageMb / state.metrics.diskLimitMb) * 100));
  const bwPct = Math.min(100, Math.round((state.metrics.bandwidthUsageGb / state.metrics.bandwidthLimitGb) * 100));
  const ramPct = Math.min(100, Math.round((state.metrics.ramUsageMb / state.metrics.ramLimitMb) * 100));
  const inodePct = Math.min(100, Math.round((state.metrics.inodesUsed / state.metrics.inodesLimit) * 100));

  const getProgressColor = (pct: number) => {
    if (pct >= 90) return 'bg-rose-500';
    if (pct >= 75) return 'bg-amber-500';
    return 'bg-blue-500';
  };

  const getBadgeColor = (pct: number) => {
    if (pct >= 90) return 'text-rose-400 bg-rose-500/10 border-rose-500/20';
    if (pct >= 75) return 'text-amber-400 bg-amber-500/10 border-amber-500/20';
    return 'text-blue-400 bg-blue-500/10 border-blue-500/20';
  };

  return (
    <aside className="space-y-6 text-xs">
      {/* General Information Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Server className="w-4 h-4 text-orange-500" />
            General Information
          </h3>
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            Active
          </span>
        </div>

        <div className="space-y-2.5">
          <div className="flex justify-between items-center py-1 border-b border-slate-50 dark:border-slate-800/60">
            <span className="text-slate-500 dark:text-slate-400 font-medium">Current User</span>
            <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{state.cpanelUser}</span>
          </div>

          <div className="flex justify-between items-center py-1 border-b border-slate-50 dark:border-slate-800/60">
            <span className="text-slate-500 dark:text-slate-400 font-medium">Primary Domain</span>
            <a 
              href={`https://${state.domain}`} 
              target="_blank" 
              rel="noreferrer" 
              className="font-bold text-blue-600 dark:text-blue-400 hover:underline truncate max-w-[140px]"
            >
              {state.domain}
            </a>
          </div>

          <div className="flex justify-between items-center py-1 border-b border-slate-50 dark:border-slate-800/60">
            <span className="text-slate-500 dark:text-slate-400 font-medium">Shared IP Address</span>
            <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{state.ipAddress}</span>
          </div>

          <div className="flex justify-between items-center py-1 border-b border-slate-50 dark:border-slate-800/60">
            <span className="text-slate-500 dark:text-slate-400 font-medium">Home Directory</span>
            <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300">/home/{state.cpanelUser}</span>
          </div>

          <div className="flex justify-between items-center py-1 border-b border-slate-50 dark:border-slate-800/60">
            <span className="text-slate-500 dark:text-slate-400 font-medium">Last Login IP</span>
            <span className="font-mono text-slate-600 dark:text-slate-400">154.160.10.45</span>
          </div>

          <div className="flex justify-between items-center py-1 border-b border-slate-50 dark:border-slate-800/60">
            <span className="text-slate-500 dark:text-slate-400 font-medium">cPanel Version</span>
            <span className="font-bold text-slate-700 dark:text-slate-300">118.0.8 (Jupiter)</span>
          </div>

          <div className="flex justify-between items-center py-1 border-b border-slate-50 dark:border-slate-800/60">
            <span className="text-slate-500 dark:text-slate-400 font-medium">Apache Version</span>
            <span className="text-slate-700 dark:text-slate-300">2.4.58 (cPanel)</span>
          </div>

          <div className="flex justify-between items-center py-1 border-b border-slate-50 dark:border-slate-800/60">
            <span className="text-slate-500 dark:text-slate-400 font-medium">PHP Version</span>
            <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono">PHP {state.phpConfig.version} (FPM)</span>
          </div>

          <div className="flex justify-between items-center py-1 border-b border-slate-50 dark:border-slate-800/60">
            <span className="text-slate-500 dark:text-slate-400 font-medium">MySQL Version</span>
            <span className="text-slate-700 dark:text-slate-300">8.0.36-Community</span>
          </div>

          <div className="flex justify-between items-center py-1">
            <span className="text-slate-500 dark:text-slate-400 font-medium">Architecture</span>
            <span className="font-mono text-slate-600 dark:text-slate-400">x86_64 Linux</span>
          </div>
        </div>
      </div>

      {/* Statistics & Resource Usage Gauges */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Gauge className="w-4 h-4 text-blue-500" />
            Statistics & Live Quotas
          </h3>
          <span className="text-[10px] text-slate-400">Live</span>
        </div>

        <div className="space-y-4">
          {/* Disk Usage */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs font-semibold">
              <span className="text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5 text-slate-400" />
                Disk Usage
              </span>
              <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${getBadgeColor(diskPct)}`}>
                {diskPct}%
              </span>
            </div>
            <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
              <div className={`h-full ${getProgressColor(diskPct)} transition-all duration-500`} style={{ width: `${diskPct}%` }} />
            </div>
            <div className="flex justify-between text-[11px] text-slate-400 font-mono">
              <span>{(state.metrics.diskUsageMb / 1024).toFixed(2)} GB</span>
              <span>{(state.metrics.diskLimitMb / 1024).toFixed(0)} GB</span>
            </div>
          </div>

          {/* Monthly Bandwidth */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs font-semibold">
              <span className="text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-slate-400" />
                Monthly Bandwidth Transfer
              </span>
              <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${getBadgeColor(bwPct)}`}>
                {bwPct}%
              </span>
            </div>
            <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
              <div className={`h-full ${getProgressColor(bwPct)} transition-all duration-500`} style={{ width: `${bwPct}%` }} />
            </div>
            <div className="flex justify-between text-[11px] text-slate-400 font-mono">
              <span>{state.metrics.bandwidthUsageGb.toFixed(1)} GB</span>
              <span>{state.metrics.bandwidthLimitGb} GB</span>
            </div>
          </div>

          {/* MySQL Databases */}
          <div 
            onClick={() => onSelectFeature && onSelectFeature('databases')}
            className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-cyan-500" />
              <div>
                <div className="font-bold text-slate-800 dark:text-slate-200">MySQL Databases</div>
                <div className="text-[10px] text-slate-400">{state.databases.reduce((acc, curr) => acc + curr.sizeMb, 0).toFixed(1)} MB used</div>
              </div>
            </div>
            <div className="font-mono font-extrabold text-slate-900 dark:text-white">
              {state.databases.length} <span className="text-slate-400 font-normal text-[10px]">/ ∞</span>
            </div>
          </div>

          {/* Email Accounts */}
          <div 
            onClick={() => onSelectFeature && onSelectFeature('email')}
            className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-indigo-500" />
              <div>
                <div className="font-bold text-slate-800 dark:text-slate-200">Email Accounts</div>
                <div className="text-[10px] text-slate-400">{state.emails.reduce((acc, curr) => acc + curr.usageMb, 0)} MB mailbox storage</div>
              </div>
            </div>
            <div className="font-mono font-extrabold text-slate-900 dark:text-white">
              {state.emails.length} <span className="text-slate-400 font-normal text-[10px]">/ 100</span>
            </div>
          </div>

          {/* Subdomains */}
          <div 
            onClick={() => onSelectFeature && onSelectFeature('domains')}
            className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-emerald-500" />
              <div>
                <div className="font-bold text-slate-800 dark:text-slate-200">Subdomains</div>
                <div className="text-[10px] text-slate-400">DNS CNAME mapped</div>
              </div>
            </div>
            <div className="font-mono font-extrabold text-slate-900 dark:text-white">
              {state.subdomains.length} <span className="text-slate-400 font-normal text-[10px]">/ 25</span>
            </div>
          </div>

          {/* Physical RAM & Inodes */}
          <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
              <div className="text-slate-400 font-medium">Memory (RAM)</div>
              <div className="font-mono font-extrabold text-slate-800 dark:text-slate-200 mt-0.5">
                {state.metrics.ramUsageMb} MB <span className="text-[9px] text-slate-400">({ramPct}%)</span>
              </div>
            </div>
            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
              <div className="text-slate-400 font-medium">File Inodes</div>
              <div className="font-mono font-extrabold text-slate-800 dark:text-slate-200 mt-0.5">
                {state.metrics.inodesUsed.toLocaleString()} <span className="text-[9px] text-slate-400">({inodePct}%)</span>
              </div>
            </div>
            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
              <div className="text-slate-400 font-medium">CPU Usage</div>
              <div className="font-mono font-extrabold text-slate-800 dark:text-slate-200 mt-0.5">
                {state.metrics.cpuPercent}%
              </div>
            </div>
            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
              <div className="text-slate-400 font-medium">Entry Processes</div>
              <div className="font-mono font-extrabold text-slate-800 dark:text-slate-200 mt-0.5">
                {state.metrics.entryProcesses} / {state.metrics.maxEntryProcesses}
              </div>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
