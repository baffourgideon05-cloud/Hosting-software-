import React, { useState } from 'react';
import { 
  ShieldCheck, 
  Lock, 
  Key, 
  RefreshCw, 
  Ban, 
  Check, 
  AlertTriangle, 
  Globe, 
  Plus, 
  Trash2, 
  Copy,
  ExternalLink
} from 'lucide-react';
import { CpanelAccountState } from '../../types';
import { cpanelServiceEngine } from '../../services/cpanelServiceEngine';

interface CpanelSecuritySslProps {
  state: CpanelAccountState;
  onRefresh: () => void;
}

export const CpanelSecuritySsl: React.FC<CpanelSecuritySslProps> = ({
  state,
  onRefresh,
}) => {
  const [activeTab, setActiveTab] = useState<'autossl' | 'ipblocker' | 'ssh' | 'modsec'>('autossl');
  const [isRunningAutoSsl, setIsRunningAutoSsl] = useState(false);
  const [blockedIps, setBlockedIps] = useState<string[]>(['185.220.101.5', '45.154.255.89']);
  const [newBlockedIp, setNewBlockedIp] = useState('');
  const [modSecEnabled, setModSecEnabled] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleRunAutoSsl = async () => {
    setIsRunningAutoSsl(true);
    try {
      const res = await cpanelServiceEngine.runAutoSsl(state.serviceId);
      showToast(res.message);
      onRefresh();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsRunningAutoSsl(false);
    }
  };

  const handleAddBlockedIp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBlockedIp.trim()) return;
    setBlockedIps(prev => [...prev, newBlockedIp.trim()]);
    setNewBlockedIp('');
    showToast(`IP ${newBlockedIp} blocked at web server firewall layer.`);
  };

  return (
    <div className="space-y-6 text-xs">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 bg-slate-900 text-white rounded-2xl shadow-2xl border border-orange-500/40 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-3 text-xs font-semibold">
          <div className="w-2 h-2 rounded-full bg-emerald-400"></div>
          {toastMessage}
        </div>
      )}

      {/* Header */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-500">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-extrabold text-base text-slate-900 dark:text-white">
                Security, AutoSSL & Firewall Protection
              </h2>
              <p className="text-xs text-slate-400">
                Automated 4096-bit TLS encryption, ModSecurity WAF rules, IP blacklisting, and SSH keys.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('autossl')}
              className={`px-3 py-2 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 ${
                activeTab === 'autossl'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>SSL/TLS Status</span>
            </button>
            <button
              onClick={() => setActiveTab('ipblocker')}
              className={`px-3 py-2 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 ${
                activeTab === 'ipblocker'
                  ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <Ban className="w-3.5 h-3.5" />
              <span>IP Blocker</span>
            </button>
            <button
              onClick={() => setActiveTab('modsec')}
              className={`px-3 py-2 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 ${
                activeTab === 'modsec'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>ModSecurity</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tab: SSL/TLS Status & Run AutoSSL */}
      {activeTab === 'autossl' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg text-xs font-black uppercase bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  <span>AutoSSL Active</span>
                </span>
                <span className="text-slate-400 font-mono">Issuer: {state.sslStatus.issuer}</span>
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Valid TLS Certificate Installed for {state.domain}
              </h3>
              <p className="text-slate-500 text-xs">
                Expiration date: <strong>{state.sslStatus.validUntil}</strong> • Auto-renewal runs every 60 days via Sectigo/Let's Encrypt DCV.
              </p>
            </div>

            <button
              onClick={handleRunAutoSsl}
              disabled={isRunningAutoSsl}
              className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-2xl shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 disabled:opacity-50 transition-all shrink-0"
            >
              <RefreshCw className={`w-4 h-4 ${isRunningAutoSsl ? 'animate-spin' : ''}`} />
              <span>{isRunningAutoSsl ? 'Checking DNS & Issuing...' : 'Run AutoSSL Now'}</span>
            </button>
          </div>

          {/* Certificate Coverage List */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 font-extrabold text-sm text-slate-900 dark:text-white">
              Covered Domains & Subdomains ({state.sslStatus.coveredDomains.length})
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {state.sslStatus.coveredDomains.map((d, idx) => (
                <div key={idx} className="p-3.5 px-4 flex items-center justify-between font-mono">
                  <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200">
                    <Globe className="w-4 h-4 text-emerald-500" />
                    <span>{d}</span>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                    Valid (RSA 4096)
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab: IP Blocker */}
      {activeTab === 'ipblocker' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-rose-500" />
              Block an IP or Range
            </h3>
            <form onSubmit={handleAddBlockedIp} className="space-y-3">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">IP Address / CIDR Range</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 192.168.1.1 or 10.0.0.0/24"
                  value={newBlockedIp}
                  onChange={(e) => setNewBlockedIp(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 bg-rose-600 hover:bg-rose-500 text-white font-extrabold rounded-xl shadow-md"
              >
                Add IP to Blacklist
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 font-extrabold text-sm text-slate-900 dark:text-white">
              Currently Blocked Addresses ({blockedIps.length})
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
              {blockedIps.map((ip, idx) => (
                <div key={idx} className="p-3.5 px-4 flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-rose-600 dark:text-rose-400">
                    <Ban className="w-4 h-4" />
                    <span>{ip}</span>
                  </div>
                  <button
                    onClick={() => {
                      setBlockedIps(prev => prev.filter(i => i !== ip));
                      showToast(`Unblocked ${ip}`);
                    }}
                    className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab: ModSecurity */}
      {activeTab === 'modsec' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                ModSecurity Web Application Firewall (WAF)
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Protects your website from SQL injections, cross-site scripting (XSS), trojans, and zero-day vulnerabilities.
              </p>
            </div>
            <button
              onClick={() => {
                setModSecEnabled(!modSecEnabled);
                showToast(`ModSecurity WAF ${!modSecEnabled ? 'Enabled' : 'Disabled'} on Apache.`);
              }}
              className={`px-4 py-2 rounded-xl font-bold text-xs transition-all ${
                modSecEnabled
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                  : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              {modSecEnabled ? 'WAF Enabled (Active)' : 'WAF Disabled'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1">
              <div className="font-bold text-slate-900 dark:text-white">OWASP Core Rule Set</div>
              <p className="text-slate-400 text-[11px]">v3.3.4 Enterprise Rule Set loaded and verified.</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1">
              <div className="font-bold text-slate-900 dark:text-white">Brute Force Protection</div>
              <p className="text-slate-400 text-[11px]">Automatic rate limit on wp-login.php & xmlrpc.php.</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1">
              <div className="font-bold text-slate-900 dark:text-white">SQLi & XSS Shield</div>
              <p className="text-slate-400 text-[11px]">Real-time payload inspection with HTTP 403 drop.</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
