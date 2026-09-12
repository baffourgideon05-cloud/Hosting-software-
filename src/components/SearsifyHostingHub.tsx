import React, { useState, useEffect } from 'react';
import { 
  Server, 
  Cpu, 
  HardDrive, 
  Activity, 
  ShieldCheck, 
  Plus, 
  Terminal, 
  RefreshCw, 
  Zap, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  Settings, 
  ListFilter, 
  Play, 
  Pause, 
  Trash2, 
  Key, 
  Globe, 
  Layers, 
  Check, 
  Database,
  ExternalLink,
  Shield,
  Search,
  Filter,
  ArrowUpRight,
  TrendingUp,
  Mail,
  AlertCircle,
  Eye,
  Edit3,
  Sliders,
  Sparkles,
  UserCheck,
  CheckCircle,
  XCircle,
  RotateCw,
  Lock,
  ChevronRight,
  Info,
  X
} from 'lucide-react';
import { 
  SearsifyServer, 
  SearsifyProvisioningJob, 
  SearsifyAuditLog, 
  SearsifyCapacityAlert, 
  SearsifyHostingPackageMapping, 
  ServerAllocationStrategy 
} from '../types';
import { 
  searsifyHostingEngine, 
  DEFAULT_SEARSIFY_SERVERS 
} from '../services/searsifyHostingEngine';

interface Props {
  onClose?: () => void;
}

export const SearsifyHostingHub: React.FC<Props> = ({ onClose }) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'servers' | 'allocation' | 'queue' | 'packages' | 'reconciliation' | 'audit'>('overview');
  
  // State from engine
  const [servers, setServers] = useState<SearsifyServer[]>(() => searsifyHostingEngine.getServers());
  const [allocationConfig, setAllocationConfig] = useState(() => searsifyHostingEngine.getAllocationConfig());
  const [packageMappings, setPackageMappings] = useState<SearsifyHostingPackageMapping[]>(() => searsifyHostingEngine.getPackageMappings());
  const [jobs, setJobs] = useState<SearsifyProvisioningJob[]>(() => searsifyHostingEngine.getJobs());
  const [auditLogs, setAuditLogs] = useState<SearsifyAuditLog[]>(() => searsifyHostingEngine.getAuditLogs());
  const [capacityAlerts, setCapacityAlerts] = useState<SearsifyCapacityAlert[]>(() => searsifyHostingEngine.getCapacityAlerts());

  // Search & Filters
  const [serverSearch, setServerSearch] = useState('');
  const [queueFilter, setQueueFilter] = useState<string>('all');
  const [auditFilter, setAuditFilter] = useState<string>('all');
  const [auditSearch, setAuditSearch] = useState('');

  // Modals & Drawers
  const [showAddServerModal, setShowAddServerModal] = useState(false);
  const [editingServer, setEditingServer] = useState<SearsifyServer | null>(null);
  const [selectedJob, setSelectedJob] = useState<SearsifyProvisioningJob | null>(null);
  const [showSimulationModal, setShowSimulationModal] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  // Form states for Add / Edit Server
  const [srvName, setSrvName] = useState('');
  const [srvHost, setSrvHost] = useState('');
  const [srvIp, setSrvIp] = useState('');
  const [srvPort, setSrvPort] = useState(2087);
  const [srvUsername, setSrvUsername] = useState('root');
  const [srvToken, setSrvToken] = useState('');
  const [srvLocation, setSrvLocation] = useState('Ghana (Accra MainOne DC)');
  const [srvProvider, setSrvProvider] = useState('MainOne Equinix');
  const [srvMaxStorage, setSrvMaxStorage] = useState(500);
  const [srvMaxAccounts, setSrvMaxAccounts] = useState(250);
  const [srvNotes, setSrvNotes] = useState('');

  // Simulation Form
  const [simDomain, setSimDomain] = useState('newclientghana.com');
  const [simCustomerName, setSimCustomerName] = useState('Emmanuel Asante');
  const [simCustomerEmail, setSimCustomerEmail] = useState('emmanuel@newclientghana.com');
  const [simPackageId, setSimPackageId] = useState('pkg-starter');
  const [simCountry, setSimCountry] = useState('GH');

  // Subscribe to engine changes
  useEffect(() => {
    const unsub = searsifyHostingEngine.subscribe(() => {
      setServers(searsifyHostingEngine.getServers());
      setAllocationConfig(searsifyHostingEngine.getAllocationConfig());
      setPackageMappings(searsifyHostingEngine.getPackageMappings());
      setJobs(searsifyHostingEngine.getJobs());
      setAuditLogs(searsifyHostingEngine.getAuditLogs());
      setCapacityAlerts(searsifyHostingEngine.getCapacityAlerts());
    });
    return unsub;
  }, []);

  // Sync All
  const handleSyncAll = async () => {
    setIsSyncing(true);
    setSyncFeedback(null);
    try {
      const res = await searsifyHostingEngine.syncAllServers();
      setSyncFeedback(`Successfully synchronized ${res.syncedCount} WHM servers. Cluster metrics up to date.`);
    } catch (e) {
      setSyncFeedback('Sync finished with warnings. Review server status.');
    } finally {
      setIsSyncing(false);
      setTimeout(() => setSyncFeedback(null), 5000);
    }
  };

  // Test Server Connection
  const [pingTestingId, setPingTestingId] = useState<string | null>(null);
  const handleTestConnection = async (serverId: string) => {
    setPingTestingId(serverId);
    await searsifyHostingEngine.testServerConnection(serverId);
    setPingTestingId(null);
  };

  // Save Server
  const handleSaveServer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!srvName || !srvHost || !srvIp) return;

    searsifyHostingEngine.saveServer({
      id: editingServer ? editingServer.id : undefined,
      name: srvName,
      hostname: srvHost,
      ip: srvIp,
      port: Number(srvPort),
      username: srvUsername,
      apiToken: srvToken || (editingServer ? editingServer.apiToken : 'WHM_LIVE_API_TOKEN'),
      location: srvLocation,
      provider: srvProvider,
      maxStorageGb: Number(srvMaxStorage),
      usedStorageGb: editingServer ? editingServer.usedStorageGb : 0,
      maxAccounts: Number(srvMaxAccounts),
      activeAccounts: editingServer ? editingServer.activeAccounts : 0,
      notes: srvNotes,
    });

    setShowAddServerModal(false);
    setEditingServer(null);
    resetServerForm();
  };

  const openEditServer = (s: SearsifyServer) => {
    setEditingServer(s);
    setSrvName(s.name);
    setSrvHost(s.hostname);
    setSrvIp(s.ip);
    setSrvPort(s.port);
    setSrvUsername(s.username);
    setSrvToken(s.apiToken);
    setSrvLocation(s.location);
    setSrvProvider(s.provider);
    setSrvMaxStorage(s.maxStorageGb);
    setSrvMaxAccounts(s.maxAccounts);
    setSrvNotes(s.notes || '');
    setShowAddServerModal(true);
  };

  const resetServerForm = () => {
    setSrvName('');
    setSrvHost('');
    setSrvIp('');
    setSrvPort(2087);
    setSrvUsername('root');
    setSrvToken('');
    setSrvLocation('Ghana (Accra MainOne DC)');
    setSrvProvider('MainOne Equinix');
    setSrvMaxStorage(500);
    setSrvMaxAccounts(250);
    setSrvNotes('');
  };

  // Run Simulation
  const handleRunSimulation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!simDomain || !simCustomerEmail) return;

    const ordNum = Math.floor(100000 + Math.random() * 900000);
    const pkg = packageMappings.find((p) => p.id === simPackageId) || packageMappings[0];

    // Enqueue job into Searsify engine
    const job = searsifyHostingEngine.enqueueProvisioningJob({
      orderId: `ORD-${ordNum}`,
      invoiceId: `INV-${ordNum}`,
      customerId: `user-sim-${Date.now()}`,
      customerName: simCustomerName,
      customerEmail: simCustomerEmail,
      domain: simDomain,
      packageName: pkg.searsifyProductName,
      packageId: pkg.id,
      customerCountry: simCountry,
    });

    setShowSimulationModal(false);
    setActiveTab('queue');
    setSelectedJob(job);
  };

  // Calculations for KPI Cards
  const totalStorageGb = servers.reduce((sum, s) => sum + s.maxStorageGb, 0);
  const usedStorageGb = servers.reduce((sum, s) => sum + s.usedStorageGb, 0);
  const availableStorageGb = Math.max(0, totalStorageGb - usedStorageGb);
  const clusterUtilizationPct = totalStorageGb > 0 ? Math.round((usedStorageGb / totalStorageGb) * 100) : 0;
  const totalActiveAccounts = servers.reduce((sum, s) => sum + s.activeAccounts, 0);
  const onlineServersCount = servers.filter((s) => s.status === 'online').length;
  const pendingJobsCount = jobs.filter((j) => j.status === 'pending' || j.status === 'processing').length;
  const reviewJobsCount = jobs.filter((j) => j.status === 'awaiting_manual_review' || j.status === 'failed').length;

  // Filtered Queue
  const filteredJobs = jobs.filter((j) => {
    if (queueFilter === 'all') return true;
    return j.status === queueFilter;
  });

  // Filtered Audits
  const filteredAudits = auditLogs.filter((log) => {
    const matchesFilter = auditFilter === 'all' || log.severity === auditFilter;
    const matchesSearch = !auditSearch || 
      log.action.toLowerCase().includes(auditSearch.toLowerCase()) || 
      log.details.toLowerCase().includes(auditSearch.toLowerCase()) || 
      (log.domain && log.domain.toLowerCase().includes(auditSearch.toLowerCase()));
    return matchesFilter && matchesSearch;
  });

  return (
    <div className="bg-slate-900 text-slate-100 min-h-screen flex flex-col font-sans">
      {/* Top Navigation & Brand Header */}
      <div className="border-b border-slate-800 bg-slate-950/80 backdrop-blur px-6 py-4 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 shadow-inner">
            <Server className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                Searsify Engine
              </span>
              <span className="text-xs text-slate-400">WHM API 1 Architecture</span>
            </div>
            <h1 className="text-lg font-bold text-white tracking-tight">
              Searsify Hosting Automation & Multi-Server Cluster
            </h1>
          </div>
        </div>

        {/* Global Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowSimulationModal(true)}
            className="flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-medium rounded-lg shadow-sm transition"
          >
            <Sparkles className="w-4 h-4" />
            Simulate Purchase Flow
          </button>
          <button
            onClick={handleSyncAll}
            disabled={isSyncing}
            className="flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg border border-slate-700 transition disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-blue-400' : ''}`} />
            {isSyncing ? 'Synchronizing...' : 'Sync All Servers'}
          </button>
          {onClose && (
            <button
              onClick={onClose}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition"
              title="Close Searsify Hub"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Sync Notification Banner */}
      {syncFeedback && (
        <div className="bg-blue-900/40 border-b border-blue-700/50 px-6 py-2.5 text-xs text-blue-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-blue-400" />
            <span>{syncFeedback}</span>
          </div>
          <button onClick={() => setSyncFeedback(null)} className="text-blue-400 hover:text-blue-200">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Capacity Alerts Bar (If any critical alerts exist) */}
      {capacityAlerts.filter((a) => !a.acknowledged && (a.level === 'critical' || a.level === 'emergency')).length > 0 && (
        <div className="bg-red-950/70 border-b border-red-800/80 px-6 py-2.5 text-xs text-red-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400 animate-pulse" />
            <span className="font-semibold">Searsify Cluster Capacity Alert:</span>
            <span>
              {capacityAlerts.find((a) => !a.acknowledged && (a.level === 'critical' || a.level === 'emergency'))?.message}
            </span>
          </div>
          <button
            onClick={() => {
              const alert = capacityAlerts.find((a) => !a.acknowledged && (a.level === 'critical' || a.level === 'emergency'));
              if (alert) searsifyHostingEngine.acknowledgeAlert(alert.id);
            }}
            className="text-xs text-red-400 hover:text-red-200 underline font-medium"
          >
            Acknowledge & Dismiss
          </button>
        </div>
      )}

      {/* Primary Tab Navigation */}
      <div className="bg-slate-950 border-b border-slate-800 px-6 flex items-center gap-1 overflow-x-auto text-xs font-medium">
        <button
          onClick={() => setActiveTab('overview')}
          className={`py-3 px-3.5 border-b-2 transition flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'overview'
              ? 'border-blue-500 text-blue-400 font-semibold'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Activity className="w-4 h-4" />
          Cluster Overview & Health
        </button>
        <button
          onClick={() => setActiveTab('servers')}
          className={`py-3 px-3.5 border-b-2 transition flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'servers'
              ? 'border-blue-500 text-blue-400 font-semibold'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Server className="w-4 h-4" />
          Server Manager ({servers.length})
        </button>
        <button
          onClick={() => setActiveTab('allocation')}
          className={`py-3 px-3.5 border-b-2 transition flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'allocation'
              ? 'border-blue-500 text-blue-400 font-semibold'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sliders className="w-4 h-4" />
          Smart Allocation & Policies
        </button>
        <button
          onClick={() => setActiveTab('queue')}
          className={`py-3 px-3.5 border-b-2 transition flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'queue'
              ? 'border-blue-500 text-blue-400 font-semibold'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Clock className="w-4 h-4" />
          Provisioning Queue ({jobs.length})
          {reviewJobsCount > 0 && (
            <span className="bg-red-500 text-white text-[10px] px-1.5 py-0.2 rounded-full font-bold">
              {reviewJobsCount}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('packages')}
          className={`py-3 px-3.5 border-b-2 transition flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'packages'
              ? 'border-blue-500 text-blue-400 font-semibold'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Layers className="w-4 h-4" />
          Package Mapping ({packageMappings.length})
        </button>
        <button
          onClick={() => setActiveTab('reconciliation')}
          className={`py-3 px-3.5 border-b-2 transition flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'reconciliation'
              ? 'border-blue-500 text-blue-400 font-semibold'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <RotateCw className="w-4 h-4" />
          Reconciliation & Drift
        </button>
        <button
          onClick={() => setActiveTab('audit')}
          className={`py-3 px-3.5 border-b-2 transition flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'audit'
              ? 'border-blue-500 text-blue-400 font-semibold'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Shield className="w-4 h-4" />
          Audit Trail ({auditLogs.length})
        </button>
      </div>

      {/* Main Content Body */}
      <div className="flex-1 p-6 max-w-7xl w-full mx-auto space-y-6">
        {/* ======================================================== */}
        {/* TAB 1: OVERVIEW & SERVER HEALTH MATRIX */}
        {/* ======================================================== */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Top KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4">
                <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
                  <span>Cluster Storage</span>
                  <HardDrive className="w-4 h-4 text-blue-400" />
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-white">{usedStorageGb} GB</span>
                  <span className="text-xs text-slate-400">/ {totalStorageGb} GB</span>
                </div>
                <div className="mt-3 w-full bg-slate-700/60 rounded-full h-2 overflow-hidden">
                  <div 
                    className={`h-full rounded-full ${
                      clusterUtilizationPct >= 90 ? 'bg-red-500' : clusterUtilizationPct >= 70 ? 'bg-amber-500' : 'bg-blue-500'
                    }`}
                    style={{ width: `${Math.min(100, clusterUtilizationPct)}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-slate-400 mt-1">
                  <span>{clusterUtilizationPct}% Utilized</span>
                  <span>{availableStorageGb} GB Free</span>
                </div>
              </div>

              <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4">
                <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
                  <span>Active Hosting Accounts</span>
                  <UserCheck className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="text-2xl font-bold text-white">{totalActiveAccounts}</div>
                <div className="flex items-center gap-2 text-xs text-emerald-400 mt-2">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>Distributed across {servers.length} WHM servers</span>
                </div>
              </div>

              <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4">
                <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
                  <span>WHM Server Cluster</span>
                  <Server className="w-4 h-4 text-purple-400" />
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-white">{onlineServersCount}</span>
                  <span className="text-xs text-slate-400">/ {servers.length} Online</span>
                </div>
                <div className="text-xs text-slate-400 mt-2">
                  Allocation: <span className="text-blue-300 capitalize">{allocationConfig.strategy.replace('_', ' ')}</span>
                </div>
              </div>

              <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4">
                <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
                  <span>Provisioning Engine</span>
                  <Clock className="w-4 h-4 text-amber-400" />
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-white">{jobs.length} Jobs</span>
                  {pendingJobsCount > 0 && (
                    <span className="text-xs text-amber-400">({pendingJobsCount} processing)</span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-xs mt-2">
                  {reviewJobsCount > 0 ? (
                    <span className="text-red-400 flex items-center gap-1 font-medium">
                      <AlertCircle className="w-3.5 h-3.5" /> {reviewJobsCount} requires review
                    </span>
                  ) : (
                    <span className="text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> All queues healthy
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Multi-Server Visual Health Grid */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-white">Live WHM Server Health Matrix</h3>
                  <p className="text-xs text-slate-400">Continuous monitoring of cPanel/WHM server load, storage capacity, and API responsiveness.</p>
                </div>
                <button
                  onClick={() => setShowAddServerModal(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium rounded-lg transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Server Node
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {servers.map((server) => {
                  const forecast = searsifyHostingEngine.getCapacityForecast(server);
                  const isHighUsage = server.storageUtilizationPct >= allocationConfig.highUsageThresholdPct;
                  const isCritical = server.storageUtilizationPct >= allocationConfig.criticalThresholdPct;

                  return (
                    <div 
                      key={server.id}
                      className={`bg-slate-800/40 border rounded-xl p-5 flex flex-col justify-between transition ${
                        isCritical 
                          ? 'border-red-600/60 bg-red-950/10' 
                          : isHighUsage 
                          ? 'border-amber-600/50 bg-amber-950/10' 
                          : 'border-slate-700/60 hover:border-slate-600'
                      }`}
                    >
                      <div>
                        {/* Header */}
                        <div className="flex items-start justify-between gap-2 mb-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-sm font-bold text-white">{server.name}</h4>
                              {server.isMaintenance && (
                                <span className="px-1.5 py-0.5 bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[10px] rounded font-semibold">
                                  Maintenance
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-400 font-mono mt-0.5">{server.hostname}</div>
                          </div>
                          
                          {/* Status Badge */}
                          <div className="flex items-center gap-1">
                            {server.status === 'online' && (
                              <span className="flex items-center gap-1 px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs rounded-full font-medium">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                Online
                              </span>
                            )}
                            {server.status === 'critical' && (
                              <span className="flex items-center gap-1 px-2 py-0.5 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-full font-medium">
                                <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-ping" />
                                Critical
                              </span>
                            )}
                            {server.status === 'warning' && (
                              <span className="flex items-center gap-1 px-2 py-0.5 bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs rounded-full font-medium">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                                Warning
                              </span>
                            )}
                            {server.status === 'offline' && (
                              <span className="flex items-center gap-1 px-2 py-0.5 bg-slate-700 text-slate-300 text-xs rounded-full font-medium">
                                Offline
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Location & Specs */}
                        <div className="grid grid-cols-2 gap-2 text-xs text-slate-300 mb-4 bg-slate-900/50 p-2.5 rounded-lg border border-slate-800">
                          <div>
                            <span className="text-slate-500 text-[10px] uppercase block">Location</span>
                            <span className="font-medium truncate block">{server.location}</span>
                          </div>
                          <div>
                            <span className="text-slate-500 text-[10px] uppercase block">Provider</span>
                            <span className="font-medium truncate block">{server.provider}</span>
                          </div>
                          <div>
                            <span className="text-slate-500 text-[10px] uppercase block">cPanel Accounts</span>
                            <span className="font-semibold text-white">{server.activeAccounts} / {server.maxAccounts}</span>
                          </div>
                          <div>
                            <span className="text-slate-500 text-[10px] uppercase block">Latency</span>
                            <span className="font-medium text-emerald-400">{server.lastPingMs} ms</span>
                          </div>
                        </div>

                        {/* Storage Gauge */}
                        <div className="space-y-1.5 mb-4">
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-400">Storage Usage</span>
                            <span className="font-semibold text-slate-200">
                              {server.usedStorageGb} GB / {server.maxStorageGb} GB ({server.storageUtilizationPct}%)
                            </span>
                          </div>
                          <div className="w-full bg-slate-700/60 rounded-full h-2.5 overflow-hidden">
                            <div 
                              className={`h-full rounded-full transition-all ${
                                server.storageUtilizationPct >= 95 
                                  ? 'bg-red-500' 
                                  : server.storageUtilizationPct >= 90 
                                  ? 'bg-orange-500' 
                                  : server.storageUtilizationPct >= 70 
                                  ? 'bg-amber-500' 
                                  : 'bg-blue-500'
                              }`}
                              style={{ width: `${Math.min(100, server.storageUtilizationPct)}%` }}
                            />
                          </div>
                          <div className="flex justify-between text-[11px] text-slate-400">
                            <span>Available: {server.availableStorageGb} GB</span>
                            {server.storageUtilizationPct >= 90 && (
                              <span className="text-red-400 font-semibold">Bypassed for new orders</span>
                            )}
                          </div>
                        </div>

                        {/* Forecasting */}
                        <div className="border-t border-slate-800/80 pt-2.5 mb-3 text-xs flex items-center justify-between text-slate-400">
                          <span>Capacity Forecast:</span>
                          <span className={`font-semibold ${
                            forecast.urgency === 'critical' ? 'text-red-400' : forecast.urgency === 'urgent' ? 'text-amber-400' : 'text-slate-300'
                          }`}>
                            ~{forecast.daysRemaining} days remaining
                          </span>
                        </div>
                      </div>

                      {/* Footer Actions */}
                      <div className="flex items-center justify-between pt-3 border-t border-slate-800">
                        <button
                          onClick={() => handleTestConnection(server.id)}
                          disabled={pingTestingId === server.id}
                          className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 disabled:opacity-50"
                        >
                          <RefreshCw className={`w-3 h-3 ${pingTestingId === server.id ? 'animate-spin' : ''}`} />
                          Test Ping
                        </button>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => searsifyHostingEngine.toggleServerMaintenance(server.id)}
                            className={`text-xs px-2 py-1 rounded font-medium border ${
                              server.isMaintenance
                                ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                                : 'bg-slate-700/50 text-slate-300 border-slate-600 hover:bg-slate-700'
                            }`}
                          >
                            {server.isMaintenance ? 'Exit Maint.' : 'Maintenance'}
                          </button>
                          <button
                            onClick={() => openEditServer(server)}
                            className="p-1.5 text-slate-400 hover:text-white rounded hover:bg-slate-700"
                            title="Edit Server Settings"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recent Provisioning Highlights */}
            <div className="bg-slate-800/30 border border-slate-700/60 rounded-xl p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-semibold text-white">Recent Provisioning Activity</h3>
                  <p className="text-xs text-slate-400">Orders verified and automatically routed to optimal WHM server.</p>
                </div>
                <button
                  onClick={() => setActiveTab('queue')}
                  className="text-xs text-blue-400 hover:text-blue-300 font-medium flex items-center gap-1"
                >
                  View All Jobs <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900/60 text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-2.5 px-3">Job ID</th>
                      <th className="py-2.5 px-3">Domain</th>
                      <th className="py-2.5 px-3">Customer</th>
                      <th className="py-2.5 px-3">Package</th>
                      <th className="py-2.5 px-3">Selected WHM Node</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Completed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {jobs.slice(0, 4).map((j) => (
                      <tr key={j.id} className="hover:bg-slate-800/40">
                        <td className="py-3 px-3 font-mono text-blue-400">{j.id}</td>
                        <td className="py-3 px-3 font-semibold text-white">{j.domain}</td>
                        <td className="py-3 px-3 text-slate-300">{j.customerName}</td>
                        <td className="py-3 px-3 text-slate-300">{j.packageName}</td>
                        <td className="py-3 px-3">
                          <span className="text-slate-300">{j.selectedServerName}</span>
                          <span className="text-slate-500 text-[10px] block">{j.whmPackageName}</span>
                        </td>
                        <td className="py-3 px-3">
                          {j.status === 'provisioned' && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
                              Provisioned
                            </span>
                          )}
                          {j.status === 'processing' && (
                            <span className="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 font-medium animate-pulse">
                              Processing
                            </span>
                          )}
                          {j.status === 'awaiting_manual_review' && (
                            <span className="px-2 py-0.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/20 font-medium">
                              Manual Review
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-slate-400">
                          {j.completedAt ? new Date(j.completedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Pending'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 2: SERVER MANAGER (FULL TABLE & EDIT) */}
        {/* ======================================================== */}
        {activeTab === 'servers' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-white">Multi-Server Infrastructure Engine</h3>
                <p className="text-xs text-slate-400">
                  Manage multiple cPanel/WHM server clusters with secure API tokens, capacity constraints, and maintenance toggles.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
                  <input
                    type="text"
                    placeholder="Search server by name or IP..."
                    value={serverSearch}
                    onChange={(e) => setServerSearch(e.target.value)}
                    className="bg-slate-800 border border-slate-700 text-xs text-slate-200 pl-8 pr-3 py-1.5 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>
                <button
                  onClick={() => {
                    resetServerForm();
                    setEditingServer(null);
                    setShowAddServerModal(true);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium rounded-lg transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Server
                </button>
              </div>
            </div>

            <div className="bg-slate-800/40 border border-slate-700/60 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Server Node</th>
                    <th className="py-3 px-4">Location / Provider</th>
                    <th className="py-3 px-4">Endpoint & Token</th>
                    <th className="py-3 px-4">Storage Breakdown</th>
                    <th className="py-3 px-4">Accounts</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Allocation</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {servers
                    .filter((s) => !serverSearch || s.name.toLowerCase().includes(serverSearch.toLowerCase()) || s.ip.includes(serverSearch))
                    .map((server) => (
                      <tr key={server.id} className="hover:bg-slate-800/50">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-white">{server.name}</div>
                          <div className="text-[11px] text-slate-400 font-mono">{server.hostname} ({server.ip})</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-slate-200">{server.location}</div>
                          <div className="text-[11px] text-slate-400">{server.provider}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-slate-300 font-mono text-[11px]">Port {server.port} (SSL)</div>
                          <div className="text-[11px] text-slate-500 font-mono">Token: {server.apiTokenMasked || '••••••••'}</div>
                        </td>
                        <td className="py-3 px-4 w-48">
                          <div className="flex justify-between text-[11px] mb-1">
                            <span className="text-slate-300 font-medium">{server.usedStorageGb} GB / {server.maxStorageGb} GB</span>
                            <span className={`font-semibold ${
                              server.storageUtilizationPct >= 90 ? 'text-red-400' : 'text-slate-400'
                            }`}>{server.storageUtilizationPct}%</span>
                          </div>
                          <div className="w-full bg-slate-700/60 rounded-full h-2 overflow-hidden">
                            <div 
                              className={`h-full rounded-full ${
                                server.storageUtilizationPct >= 90 ? 'bg-red-500' : server.storageUtilizationPct >= 70 ? 'bg-amber-500' : 'bg-blue-500'
                              }`}
                              style={{ width: `${Math.min(100, server.storageUtilizationPct)}%` }}
                            />
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">{server.availableStorageGb} GB free</div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-semibold text-white">{server.activeAccounts}</span>
                          <span className="text-slate-400 text-[11px]"> / {server.maxAccounts}</span>
                        </td>
                        <td className="py-3 px-4">
                          {server.status === 'online' && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
                              Online ({server.lastPingMs}ms)
                            </span>
                          )}
                          {server.status === 'critical' && (
                            <span className="px-2 py-0.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/20 font-medium">
                              Critical ({server.storageUtilizationPct}%)
                            </span>
                          )}
                          {server.status === 'warning' && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 font-medium">
                              Warning
                            </span>
                          )}
                          {server.isMaintenance && (
                            <span className="block mt-1 text-[10px] text-amber-400 font-semibold">In Maintenance</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <button
                            onClick={() => searsifyHostingEngine.toggleServerEnabled(server.id)}
                            className={`px-2 py-0.5 rounded text-[11px] font-medium border ${
                              server.isEnabled
                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                                : 'bg-slate-700 text-slate-400 border-slate-600'
                            }`}
                          >
                            {server.isEnabled ? 'Accepting Orders' : 'Bypassed'}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleTestConnection(server.id)}
                              disabled={pingTestingId === server.id}
                              className="p-1.5 text-blue-400 hover:text-white rounded hover:bg-slate-700"
                              title="Test WHM API Connection"
                            >
                              <RefreshCw className={`w-3.5 h-3.5 ${pingTestingId === server.id ? 'animate-spin' : ''}`} />
                            </button>
                            <button
                              onClick={() => openEditServer(server)}
                              className="p-1.5 text-slate-400 hover:text-white rounded hover:bg-slate-700"
                              title="Configure Server"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => searsifyHostingEngine.deleteServer(server.id)}
                              className="p-1.5 text-red-400 hover:text-red-300 rounded hover:bg-slate-700"
                              title="Remove Server"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 3: SMART ALLOCATION & POLICY ENGINE */}
        {/* ======================================================== */}
        {activeTab === 'allocation' && (
          <div className="space-y-6">
            <div className="bg-slate-800/40 border border-slate-700/60 rounded-xl p-6 space-y-6">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-blue-400" />
                  Smart Server Allocation Engine
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Configure the intelligent heuristic that Searsify uses to assign newly purchased hosting packages to healthy WHM server clusters.
                </p>
              </div>

              {/* Strategy Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    id: 'lowest_utilization',
                    title: 'Lowest Utilization (Recommended)',
                    desc: 'Automatically assigns the order to the server with the lowest percentage of storage used.',
                    badge: 'Dynamic Balance',
                  },
                  {
                    id: 'most_available_storage',
                    title: 'Most Available Storage',
                    desc: 'Routes to the server with the highest absolute free gigabytes (GB) of disk storage.',
                    badge: 'High Capacity',
                  },
                  {
                    id: 'least_accounts',
                    title: 'Least Accounts',
                    desc: 'Distributes accounts evenly across clusters by picking the server with fewest cPanel accounts.',
                    badge: 'Even Density',
                  },
                  {
                    id: 'geographic',
                    title: 'Geographic Preference',
                    desc: 'Pins customers in Ghana to Ghana Core, USA to US East, and Europe to Frankfurt.',
                    badge: 'Low Latency',
                  },
                  {
                    id: 'round_robin',
                    title: 'Round Robin',
                    desc: 'Cycles sequentially (Server 1 -> Server 2 -> Server 3) among healthy nodes.',
                    badge: 'Sequential',
                  },
                  {
                    id: 'manual',
                    title: 'Default Static Assignment',
                    desc: 'Forces all new orders to one pre-selected server unless explicitly specified.',
                    badge: 'Single Server',
                  },
                ].map((strat) => (
                  <div
                    key={strat.id}
                    onClick={() => searsifyHostingEngine.updateAllocationConfig({ strategy: strat.id as ServerAllocationStrategy })}
                    className={`p-4 rounded-xl border cursor-pointer transition flex flex-col justify-between ${
                      allocationConfig.strategy === strat.id
                        ? 'border-blue-500 bg-blue-950/20 ring-1 ring-blue-500'
                        : 'border-slate-700/60 bg-slate-900/40 hover:border-slate-600'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-bold text-white">{strat.title}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-300 font-medium border border-blue-500/20">
                          {strat.badge}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400">{strat.desc}</p>
                    </div>
                    <div className="mt-3 flex items-center text-xs font-semibold">
                      {allocationConfig.strategy === strat.id ? (
                        <span className="text-blue-400 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Active Strategy
                        </span>
                      ) : (
                        <span className="text-slate-500 hover:text-slate-300">Click to Activate</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Crucial Architecture Rule: Storage Monitoring in Provisioning Decisions */}
              <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      Storage Monitoring As Part Of Provisioning Decision
                    </h4>
                    <p className="text-xs text-slate-400 mt-1 max-w-2xl">
                      If a WHM server exceeds critical storage capacity (e.g. WHM-03 at 96%), Searsify automatically avoids 
                      and bypasses that server for new customer provisioning, preventing disk full crashes.
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allocationConfig.avoidOverThreshold}
                      onChange={(e) => searsifyHostingEngine.updateAllocationConfig({ avoidOverThreshold: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                  </label>
                </div>

                {/* Threshold Configuration Sliders */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-slate-800">
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">
                      🟡 Warning Threshold: <span className="text-amber-400 font-bold">{allocationConfig.warningThresholdPct}%</span>
                    </label>
                    <input
                      type="range"
                      min="50"
                      max="80"
                      value={allocationConfig.warningThresholdPct}
                      onChange={(e) => searsifyHostingEngine.updateAllocationConfig({ warningThresholdPct: Number(e.target.value) })}
                      className="w-full accent-amber-500"
                    />
                  </div>

                  <div>
                    <label className="text-xs text-slate-400 block mb-1">
                      🟠 High Usage Threshold: <span className="text-orange-400 font-bold">{allocationConfig.highUsageThresholdPct}%</span>
                    </label>
                    <input
                      type="range"
                      min="60"
                      max="88"
                      value={allocationConfig.highUsageThresholdPct}
                      onChange={(e) => searsifyHostingEngine.updateAllocationConfig({ highUsageThresholdPct: Number(e.target.value) })}
                      className="w-full accent-orange-500"
                    />
                  </div>

                  <div>
                    <label className="text-xs text-slate-400 block mb-1">
                      🔴 Critical Bypass Threshold: <span className="text-red-400 font-bold">{allocationConfig.criticalThresholdPct}%</span>
                    </label>
                    <input
                      type="range"
                      min="75"
                      max="95"
                      value={allocationConfig.criticalThresholdPct}
                      onChange={(e) => searsifyHostingEngine.updateAllocationConfig({ criticalThresholdPct: Number(e.target.value) })}
                      className="w-full accent-red-500"
                    />
                  </div>

                  <div>
                    <label className="text-xs text-slate-400 block mb-1">
                      🚨 Emergency Threshold: <span className="text-rose-400 font-bold">{allocationConfig.emergencyThresholdPct}%</span>
                    </label>
                    <input
                      type="range"
                      min="85"
                      max="99"
                      value={allocationConfig.emergencyThresholdPct}
                      onChange={(e) => searsifyHostingEngine.updateAllocationConfig({ emergencyThresholdPct: Number(e.target.value) })}
                      className="w-full accent-rose-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 4: PROVISIONING QUEUE & AUTOMATION ENGINE */}
        {/* ======================================================== */}
        {activeTab === 'queue' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-white">Searsify Provisioning Queue & Job Worker</h3>
                <p className="text-xs text-slate-400">
                  Asynchronous, idempotent job queue. Protects orders from transient API glitches with automated retry backoff (1m, 5m).
                </p>
              </div>

              {/* Status Filter Buttons */}
              <div className="flex items-center gap-1.5 bg-slate-800/80 p-1 rounded-lg border border-slate-700 text-xs">
                {['all', 'pending', 'processing', 'provisioned', 'retry_scheduled', 'awaiting_manual_review'].map((status) => (
                  <button
                    key={status}
                    onClick={() => setQueueFilter(status)}
                    className={`px-2.5 py-1 rounded capitalize transition ${
                      queueFilter === status
                        ? 'bg-blue-600 text-white font-medium'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {status.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            {/* Queue Table */}
            <div className="bg-slate-800/40 border border-slate-700/60 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Job / Order</th>
                    <th className="py-3 px-4">Domain & Customer</th>
                    <th className="py-3 px-4">Hosting Plan</th>
                    <th className="py-3 px-4">Assigned WHM Node</th>
                    <th className="py-3 px-4">Current Step / Status</th>
                    <th className="py-3 px-4">Retries</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filteredJobs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No provisioning jobs matching filter "{queueFilter}".
                      </td>
                    </tr>
                  ) : (
                    filteredJobs.map((job) => (
                      <tr key={job.id} className="hover:bg-slate-800/50">
                        <td className="py-3 px-4">
                          <div className="font-mono text-blue-400 font-semibold">{job.id}</div>
                          <div className="text-[11px] text-slate-500 font-mono">Order #{job.orderId}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-white">{job.domain}</div>
                          <div className="text-[11px] text-slate-400">{job.customerName} ({job.customerEmail})</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-slate-200 font-medium">{job.packageName}</div>
                          <div className="text-[10px] text-slate-500 font-mono">Package: {job.whmPackageName}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-slate-200">{job.selectedServerName}</div>
                          <div className="text-[11px] text-slate-400 font-mono">User: {job.cpanelUsername}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5 mb-0.5">
                            {job.status === 'provisioned' && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
                                Provisioned
                              </span>
                            )}
                            {job.status === 'processing' && (
                              <span className="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 font-medium animate-pulse">
                                Processing...
                              </span>
                            )}
                            {job.status === 'retry_scheduled' && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 font-medium">
                                Retry Scheduled
                              </span>
                            )}
                            {job.status === 'awaiting_manual_review' && (
                              <span className="px-2 py-0.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/20 font-medium">
                                Manual Review
                              </span>
                            )}
                            {job.status === 'pending' && (
                              <span className="px-2 py-0.5 rounded-full bg-slate-700 text-slate-300 font-medium">
                                Pending
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate max-w-xs">{job.currentStep}</div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-slate-300 font-medium">{job.retryCount} / {job.maxRetries}</span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setSelectedJob(job)}
                              className="px-2.5 py-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-medium"
                            >
                              Inspect Steps
                            </button>
                            {(job.status === 'awaiting_manual_review' || job.status === 'failed' || job.status === 'retry_scheduled') && (
                              <button
                                onClick={() => searsifyHostingEngine.retryJob(job.id)}
                                className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium flex items-center gap-1"
                              >
                                <Play className="w-3 h-3" /> Retry
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 5: PACKAGE MAPPINGS */}
        {/* ======================================================== */}
        {activeTab === 'packages' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white">Searsify Hosting Products & WHM Package Mappings</h3>
                <p className="text-xs text-slate-400">
                  Define Searsify commercial hosting products and map them to their corresponding WHM packages across server nodes.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {packageMappings.map((pkg) => (
                <div key={pkg.id} className="bg-slate-800/40 border border-slate-700/60 rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-white">{pkg.searsifyProductName}</h4>
                    <span className="text-xs font-semibold text-emerald-400">GH₵ {pkg.monthlyPriceGhs}/mo</span>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-300">
                    <div className="flex justify-between py-1 border-b border-slate-800">
                      <span className="text-slate-400">Storage</span>
                      <span className="font-semibold text-white">{pkg.storageGb} GB NVMe</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800">
                      <span className="text-slate-400">Bandwidth</span>
                      <span className="font-semibold text-white">{pkg.bandwidthGb} GB</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800">
                      <span className="text-slate-400">Websites</span>
                      <span className="font-semibold text-white">{pkg.websitesCount}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800">
                      <span className="text-slate-400">Mailboxes</span>
                      <span className="font-semibold text-white">{pkg.emailAccountsCount}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800">
                      <span className="text-slate-400">Databases</span>
                      <span className="font-semibold text-white">{pkg.databasesCount}</span>
                    </div>
                  </div>

                  <div className="bg-slate-900/60 p-2.5 rounded-lg border border-slate-800 text-xs">
                    <span className="text-slate-500 text-[10px] uppercase block font-mono">WHM Package ID</span>
                    <span className="font-mono font-semibold text-blue-400">{pkg.defaultWhmPackage}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 6: RECONCILIATION & DRIFT DETECTION */}
        {/* ======================================================== */}
        {activeTab === 'reconciliation' && (
          <div className="space-y-4">
            <div className="bg-slate-800/40 border border-slate-700/60 rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <RotateCw className="w-4 h-4 text-blue-400" />
                    Automated WHM Reconciliation & Drift Engine
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 max-w-2xl">
                    Searsify does not assume its database is always correct. It periodically queries all registered WHM servers 
                    to reconcile account states, disk usage, and suspension states without overwriting local data on transient errors.
                  </p>
                </div>
                <button
                  onClick={handleSyncAll}
                  disabled={isSyncing}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg flex items-center gap-2 transition disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  Run Full Cluster Reconciliation
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3">
                <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-800">
                  <span className="text-xs text-slate-400 block mb-1">Reconciliation Frequency</span>
                  <span className="text-lg font-bold text-white">Every 10 Minutes</span>
                  <span className="text-xs text-slate-500 block mt-1">Background Cron Worker Active</span>
                </div>
                <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-800">
                  <span className="text-xs text-slate-400 block mb-1">Accounts Monitored</span>
                  <span className="text-lg font-bold text-emerald-400">{totalActiveAccounts} cPanel Accounts</span>
                  <span className="text-xs text-slate-500 block mt-1">All accounts verified active</span>
                </div>
                <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-800">
                  <span className="text-xs text-slate-400 block mb-1">Drift Status</span>
                  <span className="text-lg font-bold text-blue-400">0 Discrepancies</span>
                  <span className="text-xs text-slate-500 block mt-1">Single source of truth reconciled</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 7: AUDIT TRAIL */}
        {/* ======================================================== */}
        {activeTab === 'audit' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-white">Enterprise Automation Audit Trail</h3>
                <p className="text-xs text-slate-400">
                  Immutable record of all payments, smart allocations, WHM API calls, credentials delivery, and admin actions.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
                  <input
                    type="text"
                    placeholder="Search audit trail..."
                    value={auditSearch}
                    onChange={(e) => setAuditSearch(e.target.value)}
                    className="bg-slate-800 border border-slate-700 text-xs text-slate-200 pl-8 pr-3 py-1.5 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>
                <select
                  value={auditFilter}
                  onChange={(e) => setAuditFilter(e.target.value)}
                  className="bg-slate-800 border border-slate-700 text-xs text-slate-200 px-3 py-1.5 rounded-lg focus:outline-none"
                >
                  <option value="all">All Severities</option>
                  <option value="info">Info</option>
                  <option value="success">Success</option>
                  <option value="warning">Warning</option>
                  <option value="error">Error</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
            </div>

            <div className="bg-slate-800/40 border border-slate-700/60 rounded-xl overflow-hidden">
              <div className="divide-y divide-slate-800/80 max-h-[600px] overflow-y-auto">
                {filteredAudits.map((log) => (
                  <div key={log.id} className="p-4 hover:bg-slate-800/40 transition flex items-start gap-3">
                    <div className="mt-0.5">
                      {log.severity === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                      {log.severity === 'info' && <Info className="w-4 h-4 text-blue-400" />}
                      {log.severity === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-400" />}
                      {(log.severity === 'error' || log.severity === 'critical') && (
                        <AlertCircle className="w-4 h-4 text-red-400" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-mono text-xs font-bold text-white">{log.action}</span>
                        <span className="text-[10px] text-slate-500 font-mono">by {log.actor}</span>
                        {log.domain && (
                          <span className="text-[10px] bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded font-mono">
                            {log.domain}
                          </span>
                        )}
                        <span className="text-[10px] text-slate-500 ml-auto">
                          {new Date(log.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300">{log.details}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ======================================================== */}
      {/* MODAL: ADD / EDIT WHM SERVER */}
      {/* ======================================================== */}
      {showAddServerModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white">
                {editingServer ? 'Configure WHM Server' : 'Add New WHM Server Node'}
              </h3>
              <button onClick={() => setShowAddServerModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveServer} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1">Server Friendly Name</label>
                  <input
                    type="text"
                    required
                    value={srvName}
                    onChange={(e) => setSrvName(e.target.value)}
                    placeholder="e.g. WHM-04 Ghana West Cloud"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Hostname (FQDN)</label>
                  <input
                    type="text"
                    required
                    value={srvHost}
                    onChange={(e) => setSrvHost(e.target.value)}
                    placeholder="e.g. whm04.accra.searsify.cloud"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1">Server IP Address</label>
                  <input
                    type="text"
                    required
                    value={srvIp}
                    onChange={(e) => setSrvIp(e.target.value)}
                    placeholder="e.g. 102.176.88.20"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">WHM Port</label>
                  <input
                    type="number"
                    value={srvPort}
                    onChange={(e) => setSrvPort(Number(e.target.value))}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">WHM Admin User</label>
                  <input
                    type="text"
                    value={srvUsername}
                    onChange={(e) => setSrvUsername(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-400 block mb-1">
                  WHM API Token (Never store plain root password)
                </label>
                <input
                  type="password"
                  value={srvToken}
                  onChange={(e) => setSrvToken(e.target.value)}
                  placeholder={editingServer ? '••••••••••••••••••••' : 'Paste WHM API 1 Token'}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1">Datacenter Location</label>
                  <input
                    type="text"
                    value={srvLocation}
                    onChange={(e) => setSrvLocation(e.target.value)}
                    placeholder="e.g. Ghana (Accra MainOne DC)"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Infrastructure Provider</label>
                  <input
                    type="text"
                    value={srvProvider}
                    onChange={(e) => setSrvProvider(e.target.value)}
                    placeholder="e.g. Equinix / MainOne"
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1">Max Disk Storage (GB)</label>
                  <input
                    type="number"
                    value={srvMaxStorage}
                    onChange={(e) => setSrvMaxStorage(Number(e.target.value))}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Max cPanel Accounts</label>
                  <input
                    type="number"
                    value={srvMaxAccounts}
                    onChange={(e) => setSrvMaxAccounts(Number(e.target.value))}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddServerModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg shadow-sm"
                >
                  Save Server Node
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: SIMULATE PURCHASING FLOW */}
      {/* ======================================================== */}
      {showSimulationModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-400" />
                  Simulate Verified Customer Purchase
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Simulate an instant customer order with verified payment to watch the Searsify smart server allocation and WHM API provisioning engine in real-time.
                </p>
              </div>
              <button onClick={() => setShowSimulationModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRunSimulation} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-400 block mb-1">Target Domain Name</label>
                <input
                  type="text"
                  required
                  value={simDomain}
                  onChange={(e) => setSimDomain(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1">Customer Full Name</label>
                  <input
                    type="text"
                    required
                    value={simCustomerName}
                    onChange={(e) => setSimCustomerName(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Customer Email</label>
                  <input
                    type="email"
                    required
                    value={simCustomerEmail}
                    onChange={(e) => setSimCustomerEmail(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1">Select Hosting Product</label>
                  <select
                    value={simPackageId}
                    onChange={(e) => setSimPackageId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  >
                    {packageMappings.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.searsifyProductName} ({p.storageGb}GB)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Customer Country/Region</label>
                  <select
                    value={simCountry}
                    onChange={(e) => setSimCountry(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  >
                    <option value="GH">Ghana (GH)</option>
                    <option value="NG">Nigeria (NG)</option>
                    <option value="US">United States (US)</option>
                    <option value="GB">United Kingdom (GB)</option>
                    <option value="DE">Germany (EU)</option>
                  </select>
                </div>
              </div>

              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 text-[11px] text-slate-400 space-y-1">
                <span className="font-semibold text-slate-300 block">Automation Sequence:</span>
                <div>1. Payment verified & marked paid.</div>
                <div>2. Evaluates servers (bypassing any servers &gt;= 90% capacity).</div>
                <div>3. Invokes WHM API 1 createacct asynchronously.</div>
                <div>4. Binds DNS nameservers and generates secure credential email.</div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowSimulationModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg shadow-sm flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Launch Automation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* DRAWER: INSPECT PROVISIONING JOB STEPS */}
      {/* ======================================================== */}
      {selectedJob && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-end">
          <div className="bg-slate-900 border-l border-slate-700 max-w-md w-full h-full p-6 shadow-2xl flex flex-col justify-between overflow-y-auto">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <span className="text-[10px] text-blue-400 font-mono uppercase tracking-wider block">
                    Provisioning Step Inspector
                  </span>
                  <h3 className="text-base font-bold text-white">{selectedJob.domain}</h3>
                </div>
                <button onClick={() => setSelectedJob(null)} className="text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-400">Job ID:</span>
                  <span className="font-mono text-blue-300 font-semibold">{selectedJob.id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Target WHM Server:</span>
                  <span className="text-slate-200 font-medium">{selectedJob.selectedServerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">cPanel Username:</span>
                  <span className="font-mono text-emerald-400 font-semibold">{selectedJob.cpanelUsername}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">cPanel URL:</span>
                  <a 
                    href={selectedJob.cpanelUrl} 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="text-blue-400 hover:underline flex items-center gap-1 font-mono text-[11px]"
                  >
                    {selectedJob.cpanelUrl} <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              {/* Step-by-Step Timeline */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                  Automation Pipeline Execution
                </h4>
                <div className="space-y-3">
                  {selectedJob.steps.map((step, idx) => (
                    <div key={idx} className="flex items-start gap-3 text-xs bg-slate-800/40 p-3 rounded-lg border border-slate-700/50">
                      <div className="mt-0.5">
                        {step.status === 'completed' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                        {step.status === 'in_progress' && <RotateCw className="w-4 h-4 text-blue-400 animate-spin" />}
                        {step.status === 'pending' && <Clock className="w-4 h-4 text-slate-500" />}
                        {step.status === 'failed' && <AlertCircle className="w-4 h-4 text-red-400" />}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-white">{step.name}</span>
                          {step.timestamp && (
                            <span className="text-[10px] text-slate-500">
                              {new Date(step.timestamp).toLocaleTimeString()}
                            </span>
                          )}
                        </div>
                        {step.details && <p className="text-[11px] text-slate-400 mt-0.5">{step.details}</p>}
                        {step.error && <p className="text-[11px] text-red-400 mt-0.5">{step.error}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
              <button
                onClick={() => setSelectedJob(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs rounded-lg"
              >
                Close Inspector
              </button>
              {(selectedJob.status === 'awaiting_manual_review' || selectedJob.status === 'failed' || selectedJob.status === 'retry_scheduled') && (
                <button
                  onClick={() => {
                    searsifyHostingEngine.retryJob(selectedJob.id);
                    setSelectedJob(null);
                  }}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5" /> Re-trigger Provisioning
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
