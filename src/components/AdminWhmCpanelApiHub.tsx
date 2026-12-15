import React, { useState, useEffect } from 'react';
import {
  Server,
  Key,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Globe,
  ShieldCheck,
  Mail,
  Plus,
  Trash2,
  Save,
  Eye,
  EyeOff,
  Zap,
  Activity,
  UserCheck,
  Send,
  Code,
  ExternalLink,
  Link2,
  PauseCircle,
  PlayCircle,
  Package,
  Database,
  Lock
} from 'lucide-react';
import { whmCpanelApiService, WhmServer, WhmAccountItem, WhmPackageItem } from '../services/whmCpanelApiService';
import { cPanelService, WhmDiagnosticsResult } from '../services/cPanelService';
import { serviceLifecycleEngine } from '../services/serviceLifecycleEngine';
import { systemDatabase } from '../services/systemDatabase';
import { HostingService } from '../types';

export const AdminWhmCpanelApiHub: React.FC = () => {
  const [servers, setServers] = useState<WhmServer[]>([]);
  const [selectedServerId, setSelectedServerId] = useState<string>('');
  const [isTesting, setIsTesting] = useState(false);
  const [isRunningDiag, setIsRunningDiag] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);
  const [diagResult, setDiagResult] = useState<WhmDiagnosticsResult | null>(null);
  const [showToken, setShowToken] = useState(false);

  // Server Connection Form State
  const [serverName, setServerName] = useState('');
  const [host, setHost] = useState('');
  const [port, setPort] = useState(2087);
  const [cpanelPort, setCpanelPort] = useState(2083);
  const [webmailPort, setWebmailPort] = useState(2096);
  const [serverIp, setServerIp] = useState('');
  const [ns1, setNs1] = useState('');
  const [ns2, setNs2] = useState('');
  const [username, setUsername] = useState('root');
  const [apiToken, setApiToken] = useState('');
  const [hasStoredToken, setHasStoredToken] = useState(false);
  const [defaultPackage, setDefaultPackage] = useState('');
  const [useSsl, setUseSsl] = useState(true);
  const [verifySsl, setVerifySsl] = useState(false);

  // Live WHM Accounts & Packages State
  const [accounts, setAccounts] = useState<WhmAccountItem[]>([]);
  const [accountsError, setAccountsError] = useState<string | null>(null);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [accountSearch, setAccountSearch] = useState('');
  const [packages, setPackages] = useState<WhmPackageItem[]>([]);
  const [packagesLoading, setPackagesLoading] = useState(false);

  // SSO Launch State
  const [ssoBusyKey, setSsoBusyKey] = useState<string | null>(null);
  const [ssoBanner, setSsoBanner] = useState<{ type: 'success' | 'error'; text: string; url?: string } | null>(null);

  // Provision Account Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newDomain, setNewDomain] = useState('');
  const [newUser, setNewUser] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newPlan, setNewPlan] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  // Bind Existing WHM Account to Customer Dashboard Modal
  const [bindAccount, setBindAccount] = useState<WhmAccountItem | null>(null);
  const [bindCustomerEmail, setBindCustomerEmail] = useState('');
  const [bindCustomerName, setBindCustomerName] = useState('');
  const [bindPlanName, setBindPlanName] = useState('');
  const [registeredEmails, setRegisteredEmails] = useState<string[]>([]);

  // Raw API Console State
  const [rawApiCommand, setRawApiCommand] = useState('WHM: listaccts');
  const [rawApiCpanelUser, setRawApiCpanelUser] = useState('');
  const [rawApiParams, setRawApiParams] = useState('{}');
  const [rawApiResponse, setRawApiResponse] = useState<any>(null);
  const [isExecutingRaw, setIsExecutingRaw] = useState(false);

  // Non-blocking Toast
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4500);
  };

  const applyServerToForm = (srv: WhmServer | null) => {
    if (!srv) {
      setSelectedServerId('');
      setServerName('');
      setHost('');
      setPort(2087);
      setCpanelPort(2083);
      setWebmailPort(2096);
      setServerIp('');
      setNs1('');
      setNs2('');
      setUsername('root');
      setApiToken('');
      setHasStoredToken(false);
      setDefaultPackage('');
      setUseSsl(true);
      setVerifySsl(false);
      return;
    }
    setSelectedServerId(srv.id);
    setServerName(srv.name || '');
    setHost(srv.host || '');
    setPort(srv.port || 2087);
    setCpanelPort(srv.cpanelPort || 2083);
    setWebmailPort(srv.webmailPort || 2096);
    setServerIp(srv.serverIp || '');
    setNs1(srv.nameservers?.[0] || '');
    setNs2(srv.nameservers?.[1] || '');
    setUsername(srv.username || 'root');
    setApiToken(srv.apiTokenMasked || '');
    setHasStoredToken(Boolean(srv.hasApiToken));
    setDefaultPackage(srv.defaultPackage || '');
    setUseSsl(srv.useSsl !== false);
    setVerifySsl(Boolean(srv.verifySsl));
  };

  const loadServers = async () => {
    const srvs = await whmCpanelApiService.refreshFromServer();
    setServers(srvs);
    if (srvs.length > 0) {
      const active = srvs.find((s) => s.id === selectedServerId) || srvs.find((s) => s.isDefault) || srvs[0];
      applyServerToForm(active);
    } else {
      applyServerToForm(null);
    }
  };

  const loadPackages = async (srvId?: string) => {
    setPackagesLoading(true);
    try {
      const res = await whmCpanelApiService.listPackages(srvId || selectedServerId || undefined);
      if (res.success) {
        setPackages(res.packages);
        if (res.packages.length > 0 && !newPlan) {
          setNewPlan(res.packages[0].name);
        }
      } else {
        setPackages([]);
      }
    } catch {
      setPackages([]);
    } finally {
      setPackagesLoading(false);
    }
  };

  const loadAccounts = async (srvId?: string) => {
    setAccountsLoading(true);
    setAccountsError(null);
    try {
      const res = await whmCpanelApiService.listAccountsDetailed(
        accountSearch.trim() || undefined,
        srvId || selectedServerId || undefined
      );
      if (res.success) {
        setAccounts(res.accounts);
        if (res.accounts.length > 0 && !rawApiCpanelUser) {
          setRawApiCpanelUser(res.accounts[0].user);
        }
      } else {
        setAccounts([]);
        setAccountsError(res.error || 'No WHM accounts loaded yet.');
      }
    } catch (e: any) {
      setAccounts([]);
      setAccountsError(e?.message || 'Unable to query WHM accounts.');
    } finally {
      setAccountsLoading(false);
    }
  };

  useEffect(() => {
    loadServers().then(() => {
      loadAccounts();
      loadPackages();
    });
    const users = systemDatabase.getAllUsers?.() || [];
    setRegisteredEmails(users.map((u: any) => u.email).filter(Boolean));
  }, []);

  const handleSelectServer = (srv: WhmServer) => {
    applyServerToForm(srv);
    setTestResult(null);
    loadAccounts(srv.id);
    loadPackages(srv.id);
  };

  const handleSaveServer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!host.trim() || !username.trim()) {
      showToast('WHM Hostname/IP and Username are required.', 'error');
      return;
    }
    if (!hasStoredToken && !apiToken.trim()) {
      showToast('WHM API Token is required when connecting a server.', 'error');
      return;
    }

    setIsSaving(true);
    try {
      const nameservers = [ns1.trim(), ns2.trim()].filter(Boolean);
      const res = await whmCpanelApiService.saveServer({
        id: selectedServerId || undefined,
        name: serverName.trim() || `WHM Reseller (${host.trim()})`,
        host: host.trim(),
        port: Number(port) || 2087,
        cpanelPort: Number(cpanelPort) || 2083,
        webmailPort: Number(webmailPort) || 2096,
        serverIp: serverIp.trim() || undefined,
        nameservers,
        username: username.trim(),
        apiToken: apiToken.trim(),
        useSsl,
        verifySsl,
        isDefault: true,
        defaultPackage: defaultPackage.trim() || undefined,
      });

      if (res.success && res.server) {
        showToast('WHM/cPanel server credentials saved securely on backend.');
        await loadServers();
        loadAccounts(res.server.id);
        loadPackages(res.server.id);
      } else {
        showToast(res.error || 'Failed to save WHM credentials.', 'error');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteServer = async (id: string) => {
    const res = await whmCpanelApiService.deleteServer(id);
    if (res.success) {
      showToast('WHM server removed.');
      await loadServers();
      setAccounts([]);
      setPackages([]);
      setTestResult(null);
    } else {
      showToast(res.error || 'Unable to delete WHM server.', 'error');
    }
  };

  const handleTestConnection = async () => {
    if (!host.trim() || !username.trim()) {
      showToast('Enter WHM Host and Username first.', 'error');
      return;
    }
    if (!hasStoredToken && !apiToken.trim()) {
      showToast('Enter your WHM API Token first.', 'error');
      return;
    }

    setIsTesting(true);
    setTestResult(null);
    try {
      const res = await whmCpanelApiService.testConnection({
        id: selectedServerId || undefined,
        name: serverName,
        host: host.trim(),
        port: Number(port) || 2087,
        username: username.trim(),
        apiToken: apiToken.trim(),
        useSsl,
        verifySsl,
      });
      setTestResult(res);
      if (res.success) {
        showToast(`Connected to WHM ${res.version} (${res.latencyMs}ms)`);
        loadAccounts(selectedServerId || undefined);
        loadPackages(selectedServerId || undefined);
      } else {
        showToast(res.error || 'WHM connection test failed.', 'error');
      }
    } finally {
      setIsTesting(false);
    }
  };

  const handleRunDeepDiagnostics = async () => {
    if (!host.trim() || !username.trim()) {
      showToast('Enter WHM Host and Username first.', 'error');
      return;
    }
    if (!hasStoredToken && !apiToken.trim()) {
      showToast('Enter your WHM API Token first.', 'error');
      return;
    }
    setIsRunningDiag(true);
    setDiagResult(null);
    try {
      const res = await whmCpanelApiService.runDiagnostics({
        id: selectedServerId || undefined,
        name: serverName,
        host: host.trim(),
        port: Number(port) || 2087,
        cpanelPort: Number(cpanelPort) || 2083,
        webmailPort: Number(webmailPort) || 2096,
        username: username.trim(),
        apiToken: apiToken.trim(),
        useSsl,
        verifySsl,
      });
      setDiagResult(res);
      if (res.success) {
        showToast(`Deep WHM diagnostics passed on ${res.hostname || host}.`);
      } else {
        showToast(res.error || 'Diagnostics found connection or ACL warnings.', 'error');
      }
    } finally {
      setIsRunningDiag(false);
    }
  };

  const handleLaunchSso = async (
    cpanelUser: string,
    service: 'cpaneld' | 'webmaild' | 'whostmgrd',
    label: string
  ) => {
    const busyKey = `${cpanelUser}-${service}`;
    setSsoBusyKey(busyKey);
    setSsoBanner(null);
    try {
      const res = await cPanelService.launchRealPanel({
        cpanelUser,
        service,
        serverId: selectedServerId || undefined,
      });
      if (res.success && res.ssoUrl) {
        setSsoBanner({
          type: 'success',
          text: `Live ${label} SSO session ready for "${cpanelUser}" on ${res.serverHostname || host}.`,
          url: res.ssoUrl,
        });
      } else {
        setSsoBanner({
          type: 'error',
          text: res.error || `Failed to create ${label} session for ${cpanelUser}.`,
        });
      }
    } finally {
      setSsoBusyKey(null);
    }
  };

  const handleToggleSuspend = async (acct: WhmAccountItem) => {
    const isSusp = Number(acct.suspended) === 1;
    const res = isSusp
      ? await whmCpanelApiService.unsuspendAccount(acct.user, selectedServerId || undefined)
      : await whmCpanelApiService.suspendAccount(acct.user, 'Suspended from WHM Admin Hub', selectedServerId || undefined);

    if (res.success) {
      showToast(isSusp ? `Unsuspended ${acct.user}` : `Suspended ${acct.user}`);
      loadAccounts();
    } else {
      showToast(res.error || 'Action failed on WHM server.', 'error');
    }
  };

  const handleBindAccountSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bindAccount || !bindCustomerEmail.trim()) {
      showToast('Customer email is required to bind this cPanel account.', 'error');
      return;
    }

    const emailClean = bindCustomerEmail.trim().toLowerCase();
    const existingServices = serviceLifecycleEngine.getServices();
    const match = existingServices.find(
      (s) =>
        s.domain.toLowerCase() === bindAccount.domain.toLowerCase() &&
        (s.customerEmail || '').toLowerCase() === emailClean
    );

    const activeServer = servers.find((s) => s.id === selectedServerId) || servers[0];
    const resolvedNs = activeServer?.nameservers?.length ? activeServer.nameservers : [ns1, ns2].filter(Boolean);
    const resolvedIp = bindAccount.ip || activeServer?.serverIp || serverIp || '';
    const cpanelUrl = activeServer?.host ? `https://${activeServer.host}:${activeServer.cpanelPort || 2083}` : '';

    if (match) {
      serviceLifecycleEngine.updateServiceDetails(match.id, {
        cpanelUser: bindAccount.user,
        ipAddress: resolvedIp,
        hostingServerId: activeServer?.id,
        serverNodeName: activeServer?.name || host,
        nameservers: resolvedNs,
        cpanelUrl,
        planName: bindPlanName.trim() || bindAccount.plan || match.planName,
        status: Number(bindAccount.suspended) === 1 ? 'suspended' : 'active',
      });
      showToast(`Linked live cPanel user "${bindAccount.user}" to ${match.domain} for ${emailClean}`);
    } else {
      const start = new Date().toISOString().split('T')[0];
      const nextYear = new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0];
      const newService: HostingService = {
        id: `hs-whm-${Date.now()}`,
        name: `${bindPlanName.trim() || bindAccount.plan || 'cPanel Hosting'} - ${bindAccount.domain}`,
        domain: bindAccount.domain,
        planName: bindPlanName.trim() || bindAccount.plan || 'cPanel Web Hosting',
        diskUsageMb: parseInt(String(bindAccount.diskused || '0'), 10) || 0,
        diskLimitMb: parseInt(String(bindAccount.disklimit || '0'), 10) || 0,
        bandwidthUsageGb: 0,
        bandwidthLimitGb: 0,
        ipAddress: resolvedIp,
        phpVersion: 'WHM Managed',
        cpanelUser: bindAccount.user,
        price: 0,
        billingCycle: 'annually',
        startDate: start,
        expiryDate: nextYear,
        autoRenew: true,
        status: Number(bindAccount.suspended) === 1 ? 'suspended' : 'active',
        customerEmail: emailClean,
        customerName: bindCustomerName.trim() || emailClean.split('@')[0],
        cpanelUrl,
        hostingServerId: activeServer?.id,
        serverNodeName: activeServer?.name || host,
        nameservers: resolvedNs,
        timeline: [
          {
            id: `tl-${Date.now()}`,
            title: 'Linked Live WHM cPanel Account',
            description: `Bound live cPanel user "${bindAccount.user}" on ${host || 'WHM server'} for direct client SSO.`,
            timestamp: new Date().toISOString(),
            type: 'created',
          },
        ],
      };
      serviceLifecycleEngine.addService(newService);
      showToast(`Created linked client dashboard service for ${emailClean} (${bindAccount.domain})`);
    }

    setBindAccount(null);
    setBindCustomerEmail('');
    setBindCustomerName('');
    setBindPlanName('');
  };

  const handleCreateAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDomain.trim() || !newUser.trim()) return;

    setIsCreating(true);
    try {
      const res = await whmCpanelApiService.createAccount({
        domain: newDomain.trim().toLowerCase(),
        username: newUser.trim().toLowerCase(),
        password: newPass || undefined,
        plan: newPlan || defaultPackage || 'default',
        contactemail: newEmail.trim() || undefined,
        serverId: selectedServerId || undefined,
      });

      if (res.success) {
        // Also link directly to customer dashboard if contactemail provided
        if (newEmail.trim()) {
          const nextYear = new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0];
          serviceLifecycleEngine.addService({
            id: `hs-whm-${Date.now()}`,
            name: `${res.plan || newPlan || 'cPanel Hosting'} - ${res.domain}`,
            domain: res.domain,
            planName: res.plan || newPlan || 'cPanel Hosting',
            diskUsageMb: 0,
            diskLimitMb: 0,
            bandwidthUsageGb: 0,
            bandwidthLimitGb: 0,
            ipAddress: res.serverIp || serverIp || '',
            phpVersion: 'WHM Managed',
            cpanelUser: res.username,
            price: 0,
            billingCycle: 'annually',
            startDate: new Date().toISOString().split('T')[0],
            expiryDate: nextYear,
            autoRenew: true,
            status: 'active',
            customerEmail: newEmail.trim().toLowerCase(),
            customerName: newEmail.trim().split('@')[0],
            cpanelUrl: res.cpanelUrl,
            hostingServerId: selectedServerId || undefined,
            serverNodeName: serverName || host,
            nameservers: res.nameservers,
            timeline: [
              {
                id: `tl-${Date.now()}`,
                title: 'Provisioned Live cPanel Account',
                description: `Created cPanel user "${res.username}" on ${serverName || host} via WHM API.`,
                timestamp: new Date().toISOString(),
                type: 'created',
              },
            ],
          });
        }

        showToast(`Provisioned live cPanel account "${res.username}" for ${res.domain}`);
        setShowCreateModal(false);
        setNewDomain('');
        setNewUser('');
        setNewPass('');
        setNewEmail('');
        loadAccounts();
      } else {
        showToast(res.error || 'WHM account creation failed.', 'error');
      }
    } catch (e: any) {
      showToast(e?.message || 'Account creation failed', 'error');
    } finally {
      setIsCreating(false);
    }
  };

  const handleExecuteRawApi = async () => {
    setIsExecutingRaw(true);
    try {
      let params = {};
      try {
        params = JSON.parse(rawApiParams || '{}');
      } catch {
        showToast('Invalid JSON in API parameters', 'error');
        setIsExecutingRaw(false);
        return;
      }

      if (rawApiCommand === 'WHM: listaccts') {
        setRawApiResponse(await whmCpanelApiService.listAccountsDetailed(undefined, selectedServerId || undefined));
      } else if (rawApiCommand === 'WHM: listpkgs') {
        setRawApiResponse(await whmCpanelApiService.listPackages(selectedServerId || undefined));
      } else if (rawApiCommand === 'WHM: version') {
        setRawApiResponse(await whmCpanelApiService.testConnection({ id: selectedServerId || undefined }));
      } else {
        const targetUser = rawApiCpanelUser.trim();
        if (!targetUser) {
          showToast('Select or enter a cPanel username for UAPI calls.', 'error');
          setIsExecutingRaw(false);
          return;
        }
        if (rawApiCommand === 'cPanel UAPI: Email::list_pops') {
          setRawApiResponse(await whmCpanelApiService.executeUapi('Email', 'list_pops', params, targetUser, selectedServerId || undefined));
        } else if (rawApiCommand === 'cPanel UAPI: Mysql::list_databases') {
          setRawApiResponse(await whmCpanelApiService.executeUapi('Mysql', 'list_databases', params, targetUser, selectedServerId || undefined));
        } else if (rawApiCommand === 'cPanel UAPI: SSL::installed_hosts') {
          setRawApiResponse(await whmCpanelApiService.executeUapi('SSL', 'installed_hosts', params, targetUser, selectedServerId || undefined));
        }
      }
      showToast('WHM/UAPI command executed.');
    } catch (err: any) {
      setRawApiResponse({ error: err.message || 'Execution error' });
    } finally {
      setIsExecutingRaw(false);
    }
  };

  const isConnected = servers.length > 0;

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2 border animate-in fade-in slide-in-from-bottom-4 ${
            toast.type === 'error'
              ? 'bg-rose-950 text-rose-100 border-rose-700'
              : 'bg-slate-900 text-white border-slate-700'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span className="text-xs font-bold">{toast.msg}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white rounded-3xl p-6 sm:p-8 border border-blue-500/20 shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-blue-400 font-bold text-xs uppercase tracking-wider mb-2">
              <Server className="w-4 h-4" />
              <span>Authentic cPanel & WHM Reseller Integration Engine</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              WHM & cPanel API Integration Hub
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm mt-1 max-w-2xl">
              Connect your real WHM Reseller or Root server via API Token. Enables instant one-click client SSO into authentic cPanel & Webmail without credential prompts, live package sync, and automated provisioning.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isConnected && username && (
              <button
                onClick={() => handleLaunchSso(username, 'whostmgrd', 'WHM Panel')}
                disabled={ssoBusyKey === `${username}-whostmgrd`}
                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-extrabold text-xs flex items-center gap-1.5 shadow-lg transition-all"
              >
                {ssoBusyKey === `${username}-whostmgrd` ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <ExternalLink className="w-4 h-4" />
                )}
                <span>Open WHM Panel</span>
              </button>
            )}
            <button
              onClick={handleRunDeepDiagnostics}
              disabled={isRunningDiag}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white font-extrabold text-xs flex items-center gap-2 border border-slate-600/60 shadow-lg transition-all"
            >
              {isRunningDiag ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4 text-cyan-400" />}
              <span>{isRunningDiag ? 'Running Diagnostics...' : 'Run Deep WHM Diagnostics'}</span>
            </button>
            <button
              onClick={handleTestConnection}
              disabled={isTesting}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-extrabold text-xs flex items-center gap-2 shadow-lg shadow-emerald-600/30 transition-all hover:scale-105"
            >
              {isTesting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
              <span>{isTesting ? 'Testing WHM API...' : 'Test WHM Connection'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Not Connected Guide Banner */}
      {!isConnected && (
        <div className="p-5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
          <div className="space-y-1">
            <div className="font-extrabold text-amber-900 dark:text-amber-200 flex items-center gap-2 text-sm">
              <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
              <span>WHM / cPanel Reseller Server Not Connected Yet</span>
            </div>
            <p className="text-amber-800 dark:text-amber-300/90 leading-relaxed">
              Enter your WHM hostname or IP, WHM username, and WHM API Token below, then click <strong>Save WHM Server Credentials</strong>. Once saved, clicking <strong>Log in to cPanel</strong> or <strong>Webmail</strong> in any client dashboard will authenticate straight into your real server.
            </p>
          </div>
        </div>
      )}

      {/* SSO Banner */}
      {ssoBanner && (
        <div
          className={`p-4 rounded-2xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            ssoBanner.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
          }`}
        >
          <span className="font-bold">{ssoBanner.text}</span>
          {ssoBanner.url && (
            <a
              href={ssoBanner.url}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shrink-0"
            >
              Open Authentic Panel ↗
            </a>
          )}
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Server Connection Form & Test Diagnostics (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Key className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                  WHM Reseller / Server Connection
                </h3>
              </div>
              <span
                className={`px-2.5 py-0.5 text-[10px] font-black uppercase rounded-lg ${
                  isConnected
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                    : 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                }`}
              >
                {isConnected ? 'Configured' : 'Not Connected'}
              </span>
            </div>

            {/* Configured Servers Switcher */}
            {servers.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {servers.map((srv) => (
                  <div key={srv.id} className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleSelectServer(srv)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all ${
                        selectedServerId === srv.id
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {srv.host}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteServer(srv.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg"
                      title="Remove server"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => applyServerToForm(null)}
                  className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Server</span>
                </button>
              </div>
            )}

            <form onSubmit={handleSaveServer} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Server Label:</label>
                <input
                  type="text"
                  value={serverName}
                  onChange={(e) => setServerName(e.target.value)}
                  placeholder="e.g. Primary cPanel Reseller Server"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    WHM Hostname or Server IP *
                  </label>
                  <input
                    type="text"
                    value={host}
                    onChange={(e) => setHost(e.target.value)}
                    placeholder="server.yourhost.com"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">WHM Port</label>
                  <input
                    type="number"
                    value={port}
                    onChange={(e) => setPort(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Shared IP</label>
                  <input
                    type="text"
                    value={serverIp}
                    onChange={(e) => setServerIp(e.target.value)}
                    placeholder="203.0.113.10"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">cPanel Port</label>
                  <input
                    type="number"
                    value={cpanelPort}
                    onChange={(e) => setCpanelPort(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Webmail Port</label>
                  <input
                    type="number"
                    value={webmailPort}
                    onChange={(e) => setWebmailPort(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Nameserver 1</label>
                  <input
                    type="text"
                    value={ns1}
                    onChange={(e) => setNs1(e.target.value)}
                    placeholder="ns1.yourdomain.com"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Nameserver 2</label>
                  <input
                    type="text"
                    value={ns2}
                    onChange={(e) => setNs2(e.target.value)}
                    placeholder="ns2.yourdomain.com"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    WHM Username *
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="root or reseller user"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono font-bold focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Default Package</label>
                  <input
                    type="text"
                    value={defaultPackage}
                    onChange={(e) => setDefaultPackage(e.target.value)}
                    placeholder="default"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">WHM API Token *</label>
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
                  placeholder="Paste token from WHM > Development > Manage API Tokens"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none"
                  required={!hasStoredToken}
                />
                {hasStoredToken && (
                  <p className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-1">
                    API token is stored securely on the server. Leave masked value untouched or paste a new token to rotate it.
                  </p>
                )}
              </div>

              <div className="p-3 bg-blue-50 dark:bg-blue-950/40 rounded-xl border border-blue-100 dark:border-blue-900/60 text-[11px] text-blue-800 dark:text-blue-300 leading-relaxed">
                <strong>Required WHM Token ACLs:</strong> Enable <code>create-user-session</code> (All / SSO), <code>list-accts</code>, <code>list-pkgs</code>, <code>create-acct</code>, <code>suspend-acct</code>, and <code>passwd</code> in WHM &gt; Manage API Tokens.
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useSsl}
                    onChange={(e) => setUseSsl(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4"
                  />
                  <span className="font-bold text-slate-700 dark:text-slate-300">
                    Use HTTPS SSL Connection (Port 2087)
                  </span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={verifySsl}
                    onChange={(e) => setVerifySsl(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4 w-4"
                  />
                  <span className="font-semibold text-slate-600 dark:text-slate-400">
                    Strict TLS Certificate Verification (disable if using raw IP)
                  </span>
                </label>
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-black text-xs rounded-xl shadow-md shadow-blue-600/30 flex items-center justify-center gap-1.5 transition-all"
              >
                {isSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{isSaving ? 'Saving Credentials...' : 'Save WHM Server Credentials'}</span>
              </button>
            </form>
          </div>

          {/* Authentic Connection Test Diagnostic Card */}
          {testResult && (
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4 animate-in fade-in">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className={`w-4 h-4 ${testResult.success ? 'text-emerald-500' : 'text-rose-500'}`} />
                  <span className="font-black text-xs uppercase tracking-wider text-slate-900 dark:text-white">
                    WHM API Diagnostic Result
                  </span>
                </div>
                <span
                  className={`px-2.5 py-0.5 font-extrabold text-[10px] uppercase rounded-full ${
                    testResult.success ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                  }`}
                >
                  {testResult.success ? 'Connected' : 'Failed'}
                </span>
              </div>

              {testResult.success ? (
                <>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-100 dark:border-slate-800">
                      <div className="text-slate-400 text-[10px] font-bold">Latency</div>
                      <div className="text-sm font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                        {testResult.latencyMs} ms
                      </div>
                    </div>
                    <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-100 dark:border-slate-800">
                      <div className="text-slate-400 text-[10px] font-bold">cPanel & WHM Version</div>
                      <div className="text-xs font-black text-slate-800 dark:text-slate-200 mt-0.5 truncate">
                        {testResult.version}
                      </div>
                    </div>
                  </div>
                  <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-900 dark:text-emerald-300">
                    Verified live WHM API on <strong>{testResult.hostname || host}</strong>
                    {testResult.accountsCount !== undefined ? ` • ${testResult.accountsCount} cPanel accounts` : ''}
                    {testResult.packagesCount !== undefined ? ` • ${testResult.packagesCount} packages` : ''}.
                  </div>
                </>
              ) : (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/40 rounded-xl border border-rose-200 dark:border-rose-800 text-[11px] text-rose-900 dark:text-rose-200">
                  <strong>Connection Error:</strong> {testResult.error || 'Could not reach WHM API.'}
                </div>
              )}
            </div>
          )}

          {/* Deep DNS / TCP / TLS / ACL Diagnostics Card */}
          {diagResult && (
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4 animate-in fade-in">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className={`w-4 h-4 ${diagResult.success ? 'text-emerald-500' : 'text-amber-500'}`} />
                  <span className="font-black text-xs uppercase tracking-wider text-slate-900 dark:text-white">
                    Deep Pre-Flight WHM Diagnostics
                  </span>
                </div>
                <span
                  className={`px-2.5 py-0.5 font-extrabold text-[10px] uppercase rounded-full ${
                    diagResult.success ? 'bg-emerald-500/20 text-emerald-500' : 'bg-amber-500/20 text-amber-500'
                  }`}
                >
                  {diagResult.success ? 'Healthy' : 'Needs Review'}
                </span>
              </div>

              {diagResult.error && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/40 rounded-xl border border-rose-200 dark:border-rose-800 text-[11px] text-rose-800 dark:text-rose-200 font-semibold">
                  {diagResult.error}
                </div>
              )}

              {diagResult.dns && (
                <div className="grid grid-cols-2 gap-2.5 text-[11px]">
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                    <div className="text-slate-400 font-bold text-[10px]">DNS Lookup</div>
                    <div className={`font-black mt-0.5 ${diagResult.dns.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                      {diagResult.dns.ok ? diagResult.dns.addresses.join(', ') : diagResult.dns.error || 'Failed'}
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                    <div className="text-slate-400 font-bold text-[10px]">TLS Certificate</div>
                    <div className={`font-black mt-0.5 truncate ${diagResult.tls?.valid ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-500'}`}>
                      {diagResult.tls
                        ? diagResult.tls.valid
                          ? `${diagResult.tls.issuer || 'Valid'} (${diagResult.tls.daysRemaining ?? '?'}d)`
                          : diagResult.tls.error || (diagResult.tls.selfSigned ? 'Self-signed' : 'Warning')
                        : 'SSL Disabled'}
                    </div>
                  </div>
                </div>
              )}

              {diagResult.ports && (
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  {[
                    { label: `WHM (${diagResult.ports.whm.port})`, p: diagResult.ports.whm },
                    { label: `cPanel (${diagResult.ports.cpanel.port})`, p: diagResult.ports.cpanel },
                    { label: `Webmail (${diagResult.ports.webmail.port})`, p: diagResult.ports.webmail },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800"
                    >
                      <div className="font-bold text-slate-500 text-[10px]">{item.label}</div>
                      <div className={`font-black ${item.p.open ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                        {item.p.open ? `Open (${item.p.latencyMs}ms)` : item.p.error || 'Closed'}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {diagResult.whmApi && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-[11px] flex flex-wrap gap-3">
                  <span>API: <strong>{diagResult.whmApi.ok ? `${diagResult.whmApi.version} (${diagResult.whmApi.latencyMs}ms)` : 'Error'}</strong></span>
                  <span>listaccts ACL: <strong className={diagResult.whmApi.listacctsOk ? 'text-emerald-500' : 'text-rose-500'}>{diagResult.whmApi.listacctsOk ? 'OK' : 'Denied'}</strong></span>
                  <span>listpkgs ACL: <strong className={diagResult.whmApi.listpkgsOk ? 'text-emerald-500' : 'text-rose-500'}>{diagResult.whmApi.listpkgsOk ? 'OK' : 'Denied'}</strong></span>
                </div>
              )}

              {diagResult.recommendations && diagResult.recommendations.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Tailored Recommendations
                  </div>
                  <ul className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                    {diagResult.recommendations.map((rec, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-cyan-500 shrink-0 mt-0.5" />
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* WHM & Database Hardening Best Practices */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-3">
            <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-cyan-500" />
              <span>WHM & Database Security Hardening Guide</span>
            </h3>
            <ul className="space-y-2 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              <li className="flex items-start gap-2">
                <Lock className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong>Least-Privilege API Tokens:</strong> Create a dedicated reseller/automation token restricted to <code>create-user-session</code>, <code>list-accts</code>, <code>list-pkgs</code>, <code>create-acct</code>, <code>suspend-acct</code>, and <code>passwd</code>, and rotate it every 90 days.</span>
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-500 shrink-0 mt-0.5" />
                <span><strong>AutoSSL & Strict TLS:</strong> Connect via a valid AutoSSL hostname (e.g. <code>whm.yourdomain.com:2087</code>) rather than a raw IP so Strict TLS Verification stays enabled.</span>
              </li>
              <li className="flex items-start gap-2">
                <Database className="w-3.5 h-3.5 text-indigo-500 shrink-0 mt-0.5" />
                <span><strong>Database & Backup Isolation:</strong> Keep MariaDB/MySQL bound to <code>127.0.0.1</code> unless whitelisted per static IP, enforce encrypted offsite S3/Wasabi backups, and pair WHM access with 2FA.</span>
              </li>
            </ul>
          </div>

          {/* Live WHM Packages List */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Package className="w-4 h-4 text-indigo-500" />
                <span>WHM Reseller Packages ({packages.length})</span>
              </h3>
              <button
                onClick={() => loadPackages()}
                disabled={packagesLoading}
                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${packagesLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
            {packages.length === 0 ? (
              <p className="text-xs text-slate-400">
                No WHM packages fetched yet. Save valid WHM credentials and click refresh to sync your reseller packages.
              </p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {packages.map((pkg) => (
                  <div
                    key={pkg.name}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs"
                  >
                    <span className="font-bold text-slate-800 dark:text-slate-200 font-mono">{pkg.name}</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Disk: {pkg.QUOTA || 'Unlimited'} • BW: {pkg.BWLIMIT || 'Unlimited'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Live WHM Accounts & API Console (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Active WHM Accounts Table */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <Server className="w-4 h-4 text-blue-500" />
                  <span>Live cPanel Accounts on WHM ({accounts.length})</span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Synchronized live from WHM <code>listaccts</code> JSON API
                </p>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={accountSearch}
                  onChange={(e) => setAccountSearch(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && loadAccounts()}
                  placeholder="Filter domain or user..."
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
                <button
                  onClick={() => loadAccounts()}
                  disabled={accountsLoading}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 text-xs font-bold"
                  title="Refresh WHM Accounts"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${accountsLoading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-sm flex items-center gap-1.5 transition-all"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Account</span>
                </button>
              </div>
            </div>

            {accountsError && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
                {accountsError}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 text-[10px] uppercase font-bold">
                    <th className="pb-2 font-black">Domain & User</th>
                    <th className="pb-2 font-black">IP / Package</th>
                    <th className="pb-2 font-black">Disk</th>
                    <th className="pb-2 font-black">Status</th>
                    <th className="pb-2 font-black text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {accounts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400 text-xs">
                        {accountsLoading ? 'Querying WHM server...' : 'No live cPanel accounts loaded yet.'}
                      </td>
                    </tr>
                  ) : (
                    accounts.map((acct) => (
                      <tr key={acct.user} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3">
                          <div className="font-extrabold text-slate-900 dark:text-white">{acct.domain}</div>
                          <div className="text-[10px] text-slate-400 font-mono">user: {acct.user}</div>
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
                          <span
                            className={`px-2 py-0.5 text-[9px] font-black uppercase rounded-full ${
                              Number(acct.suspended) === 0
                                ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300'
                                : 'bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {Number(acct.suspended) === 0 ? 'Active' : 'Suspended'}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleLaunchSso(acct.user, 'cpaneld', 'cPanel')}
                              disabled={ssoBusyKey === `${acct.user}-cpaneld`}
                              className="px-2 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-[10px] font-bold flex items-center gap-1"
                              title="Direct SSO Login to cPanel"
                            >
                              {ssoBusyKey === `${acct.user}-cpaneld` ? (
                                <RefreshCw className="w-3 h-3 animate-spin" />
                              ) : (
                                <ExternalLink className="w-3 h-3" />
                              )}
                              <span>cPanel</span>
                            </button>
                            <button
                              onClick={() => handleLaunchSso(acct.user, 'webmaild', 'Webmail')}
                              disabled={ssoBusyKey === `${acct.user}-webmaild`}
                              className="px-2 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-indigo-600 hover:text-white text-slate-700 dark:text-slate-200 rounded-lg text-[10px] font-bold"
                              title="Direct SSO Login to Webmail"
                            >
                              <Mail className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => {
                                setBindAccount(acct);
                                setBindCustomerEmail(acct.email || '');
                                setBindPlanName(acct.plan || '');
                              }}
                              className="px-2 py-1 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white rounded-lg text-[10px] font-bold flex items-center gap-1"
                              title="Bind cPanel account to Client Dashboard"
                            >
                              <Link2 className="w-3 h-3" />
                              <span>Bind</span>
                            </button>
                            <button
                              onClick={() => handleToggleSuspend(acct)}
                              className="p-1 text-slate-400 hover:text-amber-500 rounded-lg"
                              title={Number(acct.suspended) === 1 ? 'Unsuspend Account' : 'Suspend Account'}
                            >
                              {Number(acct.suspended) === 1 ? (
                                <PlayCircle className="w-3.5 h-3.5 text-emerald-500" />
                              ) : (
                                <PauseCircle className="w-3.5 h-3.5 text-amber-500" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Interactive WHM & cPanel UAPI Console */}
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-slate-400 font-bold mb-1">Command:</label>
                <select
                  value={rawApiCommand}
                  onChange={(e) => setRawApiCommand(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white font-mono focus:outline-none"
                >
                  <option value="WHM: listaccts">WHM: listaccts</option>
                  <option value="WHM: listpkgs">WHM: listpkgs</option>
                  <option value="WHM: version">WHM: version</option>
                  <option value="cPanel UAPI: Email::list_pops">UAPI: Email::list_pops</option>
                  <option value="cPanel UAPI: Mysql::list_databases">UAPI: Mysql::list_databases</option>
                  <option value="cPanel UAPI: SSL::installed_hosts">UAPI: SSL::installed_hosts</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1">cPanel User (UAPI):</label>
                <input
                  type="text"
                  value={rawApiCpanelUser}
                  onChange={(e) => setRawApiCpanelUser(e.target.value)}
                  placeholder="cpanel username"
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white font-mono focus:outline-none"
                />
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
                <div className="text-[10px] font-bold text-slate-400">Live WHM Response:</div>
                <pre className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-[11px] font-mono text-emerald-400 max-h-56 overflow-y-auto">
                  {JSON.stringify(rawApiResponse, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bind Existing WHM Account to Customer Modal */}
      {bindAccount && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-emerald-600" />
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                  Bind Live cPanel Account to Client
                </h3>
              </div>
              <button onClick={() => setBindAccount(null)} className="text-slate-400 hover:text-slate-700 text-xs font-bold">
                ✕
              </button>
            </div>

            <form onSubmit={handleBindAccountSubmit} className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 font-mono space-y-1">
                <div>Domain: <strong>{bindAccount.domain}</strong></div>
                <div>cPanel Username: <strong>{bindAccount.user}</strong></div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Client Account Email *</label>
                <input
                  type="email"
                  list="client-email-suggestions"
                  value={bindCustomerEmail}
                  onChange={(e) => setBindCustomerEmail(e.target.value)}
                  placeholder="client@example.com"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                  required
                />
                {registeredEmails.length > 0 && (
                  <datalist id="client-email-suggestions">
                    {registeredEmails.map((em) => (
                      <option key={em} value={em} />
                    ))}
                  </datalist>
                )}
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Hosting Plan Display Name</label>
                <input
                  type="text"
                  value={bindPlanName}
                  onChange={(e) => setBindPlanName(e.target.value)}
                  placeholder={bindAccount.plan || 'Web Hosting'}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setBindAccount(null)} className="px-4 py-2 text-slate-500 font-bold">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl">
                  Bind to Client Dashboard
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Primary Domain:</label>
                <input
                  type="text"
                  value={newDomain}
                  onChange={(e) => {
                    setNewDomain(e.target.value);
                    if (!newUser) {
                      setNewUser(e.target.value.split('.')[0]?.replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 8) || '');
                    }
                  }}
                  placeholder="e.g. clientdomain.com"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">cPanel Username:</label>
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
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Password:</label>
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
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">WHM Package:</label>
                {packages.length > 0 ? (
                  <select
                    value={newPlan}
                    onChange={(e) => setNewPlan(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-bold focus:outline-none"
                  >
                    {packages.map((p) => (
                      <option key={p.name} value={p.name}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={newPlan}
                    onChange={(e) => setNewPlan(e.target.value)}
                    placeholder="e.g. default or reseller_starter"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none"
                  />
                )}
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Client Email (auto-links to client dashboard):
                </label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="client@example.com"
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
