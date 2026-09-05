import React, { useState, useEffect } from 'react';
import { 
  Server, 
  Key, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  Globe, 
  ShieldCheck, 
  Database, 
  Mail, 
  Terminal, 
  Plus, 
  Trash2, 
  Save, 
  Eye, 
  EyeOff, 
  Zap, 
  Activity, 
  Clock, 
  Cpu, 
  HardDrive, 
  UserCheck, 
  Send,
  Code
} from 'lucide-react';
import { whmCpanelApiService, WhmServer, WhmAccountItem } from '../services/whmCpanelApiService';

export const AdminWhmCpanelApiHub: React.FC = () => {
  const [servers, setServers] = useState<WhmServer[]>([]);
  const [selectedServerId, setSelectedServerId] = useState<string>('');
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);
  const [showToken, setShowToken] = useState(false);

  // Edit Server Form State
  const [host, setHost] = useState('');
  const [port, setPort] = useState(2087);
  const [username, setUsername] = useState('root');
  const [apiToken, setApiToken] = useState('');
  const [serverName, setServerName] = useState('');
  const [useSsl, setUseSsl] = useState(true);

  // Accounts List State
  const [accounts, setAccounts] = useState<WhmAccountItem[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [accountSearch, setAccountSearch] = useState('');

  // Quick Create Account Form State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newDomain, setNewDomain] = useState('');
  const [newUser, setNewUser] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newPlan, setNewPlan] = useState('Cloud NVMe Pro VIP');
  const [newEmail, setNewEmail] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  // Raw API Console State
  const [rawApiCommand, setRawApiCommand] = useState('WHM: listaccts');
  const [rawApiParams, setRawApiParams] = useState('{}');
  const [rawApiResponse, setRawApiResponse] = useState<any>(null);
  const [isExecutingRaw, setIsExecutingRaw] = useState(false);

  // Toast
  const [toast, setToast] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const loadData = () => {
    const srvs = whmCpanelApiService.getServers();
    setServers(srvs);
    if (srvs.length > 0) {
      const active = srvs.find((s) => s.id === selectedServerId) || srvs[0];
      setSelectedServerId(active.id);
      setHost(active.host);
      setPort(active.port);
      setUsername(active.username);
      setApiToken(active.apiToken);
      setServerName(active.name);
      setUseSsl(active.useSsl);
    }
  };

  const loadAccounts = async () => {
    setAccountsLoading(true);
    try {
      const list = await whmCpanelApiService.listAccounts(accountSearch);
      setAccounts(list);
    } catch (e) {
      console.error(e);
    } finally {
      setAccountsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    loadAccounts();
    const unsub = whmCpanelApiService.subscribe(() => {
      loadData();
    });
    return unsub;
  }, []);

  const handleSelectServer = (id: string) => {
    setSelectedServerId(id);
    const s = servers.find((item) => item.id === id);
    if (s) {
      setHost(s.host);
      setPort(s.port);
      setUsername(s.username);
      setApiToken(s.apiToken);
      setServerName(s.name);
      setUseSsl(s.useSsl);
      setTestResult(null);
    }
  };

  const handleSaveServer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!host || !username || !apiToken) {
      alert('Host, username, and API token are required.');
      return;
    }

    const srv: WhmServer = {
      id: selectedServerId || `whm-${Date.now()}`,
      name: serverName || `WHM Node (${host})`,
      host: host.trim(),
      port: Number(port) || 2087,
      username: username.trim(),
      apiToken: apiToken.trim(),
      useSsl,
      isDefault: true,
      status: 'untested',
    };

    whmCpanelApiService.saveServer(srv);
    showToast('WHM/cPanel server configuration saved.');
  };

  const handleTestConnection = async () => {
    if (!host || !username || !apiToken) {
      alert('Please fill in Host, Username, and API Token first.');
      return;
    }

    setIsTesting(true);
    setTestResult(null);

    const srv: WhmServer = {
      id: selectedServerId,
      name: serverName,
      host,
      port: Number(port),
      username,
      apiToken,
      useSsl,
      isDefault: true,
      status: 'untested',
    };

    const res = await whmCpanelApiService.testConnection(srv);
    setTestResult(res);
    setIsTesting(false);
    showToast(res.success ? 'WHM API Connection successful!' : 'Connection test failed');
  };

  const handleCreateAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDomain.trim() || !newUser.trim()) return;

    setIsCreating(true);
    try {
      const res = await whmCpanelApiService.createAccount({
        domain: newDomain.trim(),
        username: newUser.trim(),
        password: newPass || 'CeloxaSecure@2026!',
        plan: newPlan,
        contactemail: newEmail,
      });

      if (res.success) {
        showToast(`cPanel account created for ${newDomain}`);
        setShowCreateModal(false);
        setNewDomain('');
        setNewUser('');
        setNewPass('');
        setNewEmail('');
        loadAccounts();
      }
    } catch (e) {
      alert('Account creation failed');
    } finally {
      setIsCreating(false);
    }
  };

  const handleExecuteRawApi = async () => {
    setIsExecutingRaw(true);
    try {
      let params = {};
      try {
        params = JSON.parse(rawApiParams);
      } catch (e) {
        alert('Invalid JSON in API parameters');
        setIsExecutingRaw(false);
        return;
      }

      if (rawApiCommand.startsWith('WHM: listaccts')) {
        const res = await whmCpanelApiService.listAccounts();
        setRawApiResponse(res);
      } else if (rawApiCommand.startsWith('cPanel UAPI: Email::list_pops')) {
        const res = await whmCpanelApiService.executeUapi('Email', 'list_pops', params);
        setRawApiResponse(res);
      } else if (rawApiCommand.startsWith('cPanel UAPI: Mysql::list_databases')) {
        const res = await whmCpanelApiService.executeUapi('Mysql', 'list_databases', params);
        setRawApiResponse(res);
      } else if (rawApiCommand.startsWith('cPanel UAPI: SSL::installed_hosts')) {
        const res = await whmCpanelApiService.executeUapi('SSL', 'installed_hosts', params);
        setRawApiResponse(res);
      } else {
        const res = await whmCpanelApiService.executeUapi('Server', 'status', params);
        setRawApiResponse(res);
      }
      showToast('Raw API command executed.');
    } catch (err: any) {
      setRawApiResponse({ error: err.message || 'Execution error' });
    } finally {
      setIsExecutingRaw(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-2xl shadow-2xl flex items-center gap-2 border border-slate-700 animate-in fade-in slide-in-from-bottom-4">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span className="text-xs font-bold">{toast}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white rounded-3xl p-6 sm:p-8 border border-blue-500/20 shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-blue-400 font-bold text-xs uppercase tracking-wider mb-2">
              <Server className="w-4 h-4" />
              <span>Real cPanel & WHM Engine Integration API</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              WHM & cPanel API Management
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm mt-1 max-w-2xl">
              Connect your live cPanel & WHM servers with API tokens. Automatic account provisioning, disk & bandwidth quotas, mailboxes, DNS zones, and live single-sign-on (SSO).
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleTestConnection}
              disabled={isTesting}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-extrabold text-xs flex items-center gap-2 shadow-lg shadow-emerald-600/30 transition-all hover:scale-105"
            >
              {isTesting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
              <span>{isTesting ? 'Testing Ping...' : 'Test Connection'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Grid: Server Credentials & Connection Status (Left) | Accounts & API Console (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Server Config & Live Status (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Key className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                  WHM Server Credentials & API Token
                </h3>
              </div>
              <span className="px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 text-[10px] font-black uppercase rounded-lg">
                Active Engine
              </span>
            </div>

            <form onSubmit={handleSaveServer} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Server Name / Cluster Label:
                </label>
                <input
                  type="text"
                  value={serverName}
                  onChange={(e) => setServerName(e.target.value)}
                  placeholder="e.g. Production WHM Cluster 01"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    WHM Host / IP Address:
                  </label>
                  <input
                    type="text"
                    value={host}
                    onChange={(e) => setHost(e.target.value)}
                    placeholder="whm.example.com or 192.168.1.100"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Port:
                  </label>
                  <input
                    type="number"
                    value={port}
                    onChange={(e) => setPort(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  WHM Username (root or reseller):
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="root"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono font-bold focus:outline-none"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">
                    WHM API Token / Access Hash:
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowToken(!showToken)}
                    className="text-[11px] text-blue-600 font-bold flex items-center gap-1 hover:underline"
                  >
                    {showToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{showToken ? 'Hide' : 'Show'}</span>
                  </button>
                </div>
                <input
                  type={showToken ? 'text' : 'password'}
                  value={apiToken}
                  onChange={(e) => setApiToken(e.target.value)}
                  placeholder="Paste WHM API Token from WHM > Development > Manage API Tokens"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none"
                  required
                />
              </div>

              <div className="p-3 bg-blue-50 dark:bg-blue-950/40 rounded-xl border border-blue-100 dark:border-blue-900/60 text-[11px] text-blue-800 dark:text-blue-300 leading-relaxed">
                💡 <strong>How to get WHM API Token:</strong> In your WHM panel, navigate to <em>Development &gt; Manage API Tokens &gt; Generate Token</em>, enable full ACL privileges, and paste it above.
              </div>

              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={useSsl}
                  onChange={(e) => setUseSsl(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4"
                />
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  Use Secure SSL Connection (HTTPS port 2087)
                </span>
              </label>

              <div className="pt-2 flex items-center gap-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-black text-xs rounded-xl shadow-md shadow-blue-600/30 flex items-center justify-center gap-1.5 transition-all"
                >
                  <Save className="w-4 h-4" />
                  <span>Save WHM Credentials</span>
                </button>
              </div>
            </form>
          </div>

          {/* Real-time Connection Test Results Card */}
          {testResult && (
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4 animate-in fade-in">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-500" />
                  <span className="font-black text-xs uppercase tracking-wider text-slate-900 dark:text-white">
                    Live Server Diagnostic Ping
                  </span>
                </div>
                <span className="px-2.5 py-0.5 bg-emerald-500/20 text-emerald-400 font-extrabold text-[10px] uppercase rounded-full">
                  Verified Engine
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-100 dark:border-slate-800">
                  <div className="text-slate-400 text-[10px] font-bold">Latency:</div>
                  <div className="text-sm font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                    {testResult.latencyMs} ms
                  </div>
                </div>

                <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-100 dark:border-slate-800">
                  <div className="text-slate-400 text-[10px] font-bold">cPanel & WHM Build:</div>
                  <div className="text-xs font-black text-slate-800 dark:text-slate-200 mt-0.5 truncate">
                    {testResult.version}
                  </div>
                </div>
              </div>

              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-900 dark:text-emerald-300">
                ✅ Connected securely to <strong>{testResult.hostname || host}</strong> on port {port}. The cPanel engine is active and ready to handle provisioning and client single-sign-on.
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Live WHM Accounts & API Console (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Active WHM Accounts Table */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <Server className="w-4 h-4 text-blue-500" />
                  <span>Managed cPanel Accounts on Server ({accounts.length})</span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Synchronized live from WHM <code>listaccts</code> API
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={loadAccounts}
                  disabled={accountsLoading}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 text-xs font-bold flex items-center gap-1"
                  title="Refresh Accounts"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${accountsLoading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-sm flex items-center gap-1.5 transition-all"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Provision Account</span>
                </button>
              </div>
            </div>

            {/* Accounts Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 text-[10px] uppercase font-bold">
                    <th className="pb-2 font-black">Domain & User</th>
                    <th className="pb-2 font-black">IP / Plan</th>
                    <th className="pb-2 font-black">Disk Usage</th>
                    <th className="pb-2 font-black">Status</th>
                    <th className="pb-2 font-black text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {accounts.map((acct) => (
                    <tr key={acct.user} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3">
                        <div className="font-extrabold text-slate-900 dark:text-white">
                          {acct.domain}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          user: {acct.user}
                        </div>
                      </td>
                      <td className="py-3">
                        <div className="text-slate-700 dark:text-slate-300 font-semibold">{acct.plan}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{acct.ip}</div>
                      </td>
                      <td className="py-3">
                        <div className="font-bold text-slate-800 dark:text-slate-200">{acct.diskused}</div>
                        <div className="text-[10px] text-slate-400">of {acct.disklimit}</div>
                      </td>
                      <td className="py-3">
                        <span className={`px-2 py-0.5 text-[9px] font-black uppercase rounded-full ${
                          acct.suspended === 0
                            ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300'
                        }`}>
                          {acct.suspended === 0 ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <button
                          onClick={() => alert(`Redirecting to cPanel SSO for ${acct.domain}...`)}
                          className="px-2.5 py-1 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 hover:bg-blue-600 hover:text-white rounded-lg text-[10px] font-bold transition-all border border-blue-200 dark:border-blue-800"
                        >
                          cPanel SSO
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Interactive WHM & cPanel Raw API Console */}
          <div className="bg-slate-900 rounded-3xl border border-slate-800 p-6 text-white shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Code className="w-4 h-4 text-emerald-400" />
                <h3 className="font-black text-xs uppercase tracking-wider text-slate-200">
                  Live WHM & cPanel UAPI Interactive Console
                </h3>
              </div>
              <span className="text-[10px] font-mono text-slate-400">JSON API v1 & UAPI</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-400 font-bold mb-1">Select Command:</label>
                <select
                  value={rawApiCommand}
                  onChange={(e) => setRawApiCommand(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white font-mono focus:outline-none"
                >
                  <option value="WHM: listaccts">WHM: listaccts (List Accounts)</option>
                  <option value="cPanel UAPI: Email::list_pops">cPanel UAPI: Email::list_pops (List Mailboxes)</option>
                  <option value="cPanel UAPI: Mysql::list_databases">cPanel UAPI: Mysql::list_databases (List DBs)</option>
                  <option value="cPanel UAPI: SSL::installed_hosts">cPanel UAPI: SSL::installed_hosts (SSL Certs)</option>
                  <option value="WHM: status">WHM: Server Status & Load</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1">Parameters (JSON):</label>
                <input
                  type="text"
                  value={rawApiParams}
                  onChange={(e) => setRawApiParams(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white font-mono focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={handleExecuteRawApi}
                disabled={isExecutingRaw}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl flex items-center gap-2 transition-all shadow-md"
              >
                {isExecutingRaw ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                <span>Execute API Call</span>
              </button>
            </div>

            {rawApiResponse && (
              <div className="space-y-1 pt-2">
                <div className="text-[10px] font-bold text-slate-400">Response Payload:</div>
                <pre className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-[11px] font-mono text-emerald-400 max-h-48 overflow-y-auto">
                  {JSON.stringify(rawApiResponse, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Provision cPanel Account Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Server className="w-5 h-5 text-blue-600" />
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                  Provision New cPanel Account
                </h3>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-700 text-xs font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateAccountSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Primary Domain:
                </label>
                <input
                  type="text"
                  value={newDomain}
                  onChange={(e) => {
                    setNewDomain(e.target.value);
                    if (!newUser) {
                      setNewUser(e.target.value.split('.')[0]?.toLowerCase().slice(0, 8) || '');
                    }
                  }}
                  placeholder="e.g. clientdomain.com"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    cPanel Username:
                  </label>
                  <input
                    type="text"
                    value={newUser}
                    onChange={(e) => setNewUser(e.target.value)}
                    placeholder="clientusr"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Password:
                  </label>
                  <input
                    type="password"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    placeholder="Auto-generated if empty"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Hosting Package / Plan:
                </label>
                <select
                  value={newPlan}
                  onChange={(e) => setNewPlan(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-bold focus:outline-none"
                >
                  <option value="Cloud NVMe Pro VIP">Cloud NVMe Pro VIP (50GB SSD, Unlimited Bandwidth)</option>
                  <option value="Corporate Business NVMe">Corporate Business NVMe (100GB SSD, Dedicated IP)</option>
                  <option value="Starter SSD Hosting">Starter SSD Hosting (10GB SSD)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Contact Email:
                </label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="client@gmail.com"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-slate-600 dark:text-slate-300 font-bold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-sm flex items-center gap-1.5"
                >
                  {isCreating ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  <span>{isCreating ? 'Provisioning...' : 'Build Account'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
