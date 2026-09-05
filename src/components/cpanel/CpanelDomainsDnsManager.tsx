import React, { useState } from 'react';
import { 
  Globe, 
  Plus, 
  Trash2, 
  RefreshCw, 
  Check, 
  ShieldCheck, 
  ExternalLink, 
  Server, 
  Sliders, 
  Search, 
  Edit2, 
  X,
  Radio
} from 'lucide-react';
import { CpanelAccountState, CpanelSubdomain, CpanelDnsRecord } from '../../types';
import { cpanelServiceEngine } from '../../services/cpanelServiceEngine';

interface CpanelDomainsDnsManagerProps {
  state: CpanelAccountState;
  onRefresh: () => void;
}

export const CpanelDomainsDnsManager: React.FC<CpanelDomainsDnsManagerProps> = ({
  state,
  onRefresh,
}) => {
  const [activeTab, setActiveTab] = useState<'subdomains' | 'dns_zone' | 'redirects'>('subdomains');
  const [isNewSubModalOpen, setIsNewSubModalOpen] = useState(false);
  const [newSubPrefix, setNewSubPrefix] = useState('');
  const [newSubDocRoot, setNewSubDocRoot] = useState('');
  
  // DNS Zone Editor state
  const [isAddDnsOpen, setIsAddDnsOpen] = useState(false);
  const [dnsType, setDnsType] = useState<'A' | 'CNAME' | 'MX' | 'TXT' | 'AAAA'>('A');
  const [dnsName, setDnsName] = useState('');
  const [dnsValue, setDnsValue] = useState('');
  const [dnsTtl, setDnsTtl] = useState(14400);
  const [dnsPriority, setDnsPriority] = useState(0);
  const [dnsFilter, setDnsFilter] = useState<string>('ALL');

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleCreateSubdomain = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubPrefix.trim()) return;
    try {
      const sub = cpanelServiceEngine.createSubdomain(state.serviceId, newSubPrefix.trim(), newSubDocRoot || undefined);
      setIsNewSubModalOpen(false);
      setNewSubPrefix('');
      setNewSubDocRoot('');
      showToast(`Subdomain ${sub.subdomain} created with document root ${sub.documentRoot}.`);
      onRefresh();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDeleteSubdomain = (sub: CpanelSubdomain) => {
    if (confirm(`Are you sure you want to remove subdomain ${sub.subdomain}?`)) {
      cpanelServiceEngine.deleteSubdomain(state.serviceId, sub.id);
      showToast(`Deleted ${sub.subdomain}`);
      onRefresh();
    }
  };

  const handleAddDnsRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dnsName.trim() || !dnsValue.trim()) return;
    cpanelServiceEngine.addDnsRecord(state.serviceId, {
      type: dnsType,
      name: dnsName.endsWith('.') ? dnsName : `${dnsName}.`,
      value: dnsValue,
      ttl: dnsTtl,
      priority: dnsType === 'MX' ? dnsPriority : undefined,
    });

    setIsAddDnsOpen(false);
    setDnsName('');
    setDnsValue('');
    showToast(`DNS ${dnsType} record added to authoritative nameservers.`);
    onRefresh();
  };

  const handleDeleteDns = (rec: CpanelDnsRecord) => {
    if (confirm(`Delete DNS ${rec.type} record for ${rec.name}?`)) {
      cpanelServiceEngine.deleteDnsRecord(state.serviceId, rec.id);
      showToast(`DNS record removed.`);
      onRefresh();
    }
  };

  const filteredDns = state.dnsRecords.filter((r) => {
    if (dnsFilter === 'ALL') return true;
    return r.type === dnsFilter;
  });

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
              <Globe className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-extrabold text-base text-slate-900 dark:text-white">
                Domains, Subdomains & DNS Zone Editor
              </h2>
              <p className="text-xs text-slate-400">
                Authoritative Anycast DNS mapping, subdomain routing, and 301/302 URL redirects.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('subdomains')}
              className={`px-3 py-2 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 ${
                activeTab === 'subdomains'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Subdomains</span>
            </button>
            <button
              onClick={() => setActiveTab('dns_zone')}
              className={`px-3 py-2 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 ${
                activeTab === 'dns_zone'
                  ? 'bg-orange-600 text-white shadow-md shadow-orange-600/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Zone Editor (DNS)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tab: Subdomains */}
      {activeTab === 'subdomains' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <span className="font-bold text-slate-700 dark:text-slate-300">
              Managed Subdomains ({state.subdomains.length})
            </span>
            <button
              onClick={() => setIsNewSubModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-md flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>+ Create Subdomain</span>
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-extrabold uppercase text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Subdomain</th>
                    <th className="py-3 px-4">Document Root</th>
                    <th className="py-3 px-4">SSL Status</th>
                    <th className="py-3 px-4">PHP Version</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
                  {state.subdomains.map((sub) => (
                    <tr key={sub.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="py-3 px-4">
                        <div className="font-mono font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          <Globe className="w-4 h-4 text-emerald-500" />
                          <span>{sub.subdomain}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                        {sub.documentRoot}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 flex items-center gap-1 w-max">
                          <ShieldCheck className="w-3 h-3" />
                          <span>AutoSSL Secured</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-700 dark:text-slate-300">
                        PHP {sub.phpVersion}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <a
                            href={`https://${sub.subdomain}`}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-blue-500 hover:bg-slate-100"
                            title="Open in new window"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                          <button
                            onClick={() => handleDeleteSubdomain(sub)}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                            title="Delete Subdomain"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab: DNS Zone Editor */}
      {activeTab === 'dns_zone' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {['ALL', 'A', 'CNAME', 'MX', 'TXT', 'AAAA'].map((type) => (
                <button
                  key={type}
                  onClick={() => setDnsFilter(type)}
                  className={`px-3 py-1.5 rounded-xl font-mono font-bold text-xs transition-all ${
                    dnsFilter === type
                      ? 'bg-orange-600 text-white shadow-sm'
                      : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>

            <button
              onClick={() => setIsAddDnsOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-extrabold text-xs shadow-md flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>+ Add Record</span>
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono">
                <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-extrabold uppercase text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">TTL</th>
                    <th className="py-3 px-4">Record / Value</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
                  {filteredDns.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-black ${
                          rec.type === 'A' ? 'bg-blue-500/10 text-blue-500' :
                          rec.type === 'CNAME' ? 'bg-cyan-500/10 text-cyan-500' :
                          rec.type === 'MX' ? 'bg-amber-500/10 text-amber-500' :
                          'bg-indigo-500/10 text-indigo-500'
                        }`}>
                          {rec.type}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                        {rec.name}
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {rec.ttl}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300 truncate max-w-md">
                        {rec.priority !== undefined ? `[Pri: ${rec.priority}] ` : ''}{rec.value}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleDeleteDns(rec)}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                          title="Delete DNS Record"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal: New Subdomain */}
      {isNewSubModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Globe className="w-5 h-5 text-emerald-500" />
                Create Subdomain
              </h3>
              <button onClick={() => setIsNewSubModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateSubdomain} className="space-y-3">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">Subdomain Prefix</label>
                <div className="flex mt-1">
                  <input
                    type="text"
                    required
                    placeholder="blog, app, staging"
                    value={newSubPrefix}
                    onChange={(e) => {
                      setNewSubPrefix(e.target.value);
                      if (!newSubDocRoot || newSubDocRoot === `/public_html/${newSubPrefix}`) {
                        setNewSubDocRoot(`/public_html/${e.target.value.toLowerCase()}`);
                      }
                    }}
                    className="flex-1 px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-l-xl bg-slate-50 dark:bg-slate-800 font-mono"
                    autoFocus
                  />
                  <span className="px-3 py-2 bg-slate-100 dark:bg-slate-800 border border-l-0 border-slate-200 dark:border-slate-700 rounded-r-xl font-mono text-slate-500 font-bold">
                    .{state.domain}
                  </span>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">Document Root</label>
                <input
                  type="text"
                  value={newSubDocRoot}
                  onChange={(e) => setNewSubDocRoot(e.target.value)}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewSubModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-500 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-md"
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add DNS Record */}
      {isAddDnsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 shadow-2xl space-y-4 font-mono text-xs">
            <div className="flex items-center justify-between font-sans">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Sliders className="w-5 h-5 text-orange-500" />
                Add DNS Record
              </h3>
              <button onClick={() => setIsAddDnsOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddDnsRecord} className="space-y-3 font-sans">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">Record Type</label>
                <select
                  value={dnsType}
                  onChange={(e: any) => setDnsType(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono font-bold"
                >
                  <option value="A">A (Address)</option>
                  <option value="AAAA">AAAA (IPv6 Address)</option>
                  <option value="CNAME">CNAME (Alias)</option>
                  <option value="MX">MX (Mail Exchange)</option>
                  <option value="TXT">TXT (Text/SPF/DKIM)</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">Name (Host / Subdomain)</label>
                <input
                  type="text"
                  required
                  placeholder={`sub.${state.domain}.`}
                  value={dnsName}
                  onChange={(e) => setDnsName(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">Value (IP or Target)</label>
                <input
                  type="text"
                  required
                  placeholder={dnsType === 'A' ? '198.51.100.42' : 'target.domain.com'}
                  value={dnsValue}
                  onChange={(e) => setDnsValue(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>

              {dnsType === 'MX' && (
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300">Priority</label>
                  <input
                    type="number"
                    defaultValue={0}
                    onChange={(e) => setDnsPriority(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddDnsOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-500 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-orange-600 hover:bg-orange-500 text-white font-extrabold text-xs rounded-xl shadow-md"
                >
                  Save Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
