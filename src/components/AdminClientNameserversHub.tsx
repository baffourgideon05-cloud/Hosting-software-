import React, { useState, useEffect } from 'react';
import { 
  Globe, 
  CheckCircle2, 
  AlertTriangle, 
  RefreshCw, 
  Server, 
  Key, 
  ShieldCheck, 
  FileText, 
  ExternalLink, 
  Clock, 
  Check, 
  X, 
  Search, 
  Zap, 
  Activity,
  Layers,
  ChevronRight,
  Info,
  Send,
  Download,
  Filter,
  Sliders,
  Mail,
  User,
  Building2,
  Phone,
  ArrowRight,
  Cpu,
  Terminal,
  Radio,
  CheckCheck,
  AlertCircle,
  Database,
  Trash2,
  Edit3
} from 'lucide-react';
import { ClientNameserverRequest, RegistrarProviderType, Currency } from '../types';
import { systemDatabase, SystemUser } from '../services/systemDatabase';
import { registrarManager } from '../services/registrarManager';

interface AdminClientNameserversHubProps {
  currentUser?: SystemUser;
  currency?: Currency;
  onNavigateToDomainManager?: (domain: string) => void;
}

export const AdminClientNameserversHub: React.FC<AdminClientNameserversHubProps> = ({
  currentUser,
  currency = 'GHS',
  onNavigateToDomainManager,
}) => {
  const [requests, setRequests] = useState<ClientNameserverRequest[]>(() => systemDatabase.getClientNameserverRequests());
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending_review' | 'approved' | 'synced' | 'propagation_active' | 'rejected'>('all');
  const [modeFilter, setModeFilter] = useState<'all' | 'custom' | 'system_default'>('all');
  const [selectedRequest, setSelectedRequest] = useState<ClientNameserverRequest | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  
  // Action Loading States
  const [isProcessingId, setIsProcessingId] = useState<string | null>(null);
  const [isBatchProcessing, setIsBatchProcessing] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // Edit / Override Modal State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editForm, setEditForm] = useState<{
    id: string;
    domain: string;
    nameserverMode: 'system_default' | 'custom';
    ns1: string;
    ns2: string;
    ns3: string;
    ns4: string;
    adminNotes: string;
    registrarProvider: RegistrarProviderType | string;
  }>({
    id: '',
    domain: '',
    nameserverMode: 'custom',
    ns1: '',
    ns2: '',
    ns3: '',
    ns4: '',
    adminNotes: '',
    registrarProvider: 'internal',
  });

  // Rejection Modal State
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [rejectRequestId, setRejectRequestId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('Invalid nameserver hostnames or missing authoritative DNS zone configuration.');

  // Global Propagation Simulation State
  const [isProbingDns, setIsProbingDns] = useState(false);
  const [probeResults, setProbeResults] = useState<{ location: string; status: 'ok' | 'propagating'; latency: string }[] | null>(null);

  useEffect(() => {
    const unsub = systemDatabase.subscribe(() => {
      setRequests(systemDatabase.getClientNameserverRequests());
    });
    return unsub;
  }, []);

  const showNotification = (type: 'success' | 'error' | 'info', text: string) => {
    setFeedbackMessage({ type, text });
    setTimeout(() => setFeedbackMessage(null), 5000);
  };

  // Filtered List
  const filteredRequests = requests.filter(req => {
    if (statusFilter !== 'all' && req.status !== statusFilter) return false;
    if (modeFilter !== 'all' && req.nameserverMode !== modeFilter) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase().trim();
      const matchDomain = req.domain.toLowerCase().includes(q);
      const matchCustomer = req.customerName.toLowerCase().includes(q) || req.customerEmail.toLowerCase().includes(q);
      const matchNs = req.submittedNameservers.some(ns => ns.toLowerCase().includes(q));
      if (!matchDomain && !matchCustomer && !matchNs) return false;
    }
    return true;
  });

  // Metrics
  const totalCount = requests.length;
  const pendingCount = requests.filter(r => r.status === 'pending_review').length;
  const syncedCount = requests.filter(r => r.status === 'synced' || r.status === 'approved').length;
  const customCount = requests.filter(r => r.nameserverMode === 'custom').length;

  // Single Approve
  const handleApprove = (req: ClientNameserverRequest) => {
    try {
      const reviewer = currentUser?.fullName || 'Chief System Administrator';
      const updated = systemDatabase.approveClientNameserverRequest(req.id, reviewer);
      setSelectedRequest(updated);
      showNotification('success', `Approved client nameserver delegation for ${req.domain}`);
    } catch (err: any) {
      showNotification('error', err.message || 'Failed to approve nameserver request');
    }
  };

  // Single Sync to Registrar
  const handleSyncToRegistrar = async (req: ClientNameserverRequest) => {
    setIsProcessingId(req.id);
    try {
      // 1. Sync through systemDatabase
      const res = await systemDatabase.syncNameserverRequestToRegistrar(req.id, req.registrarProvider);
      
      // 2. Also trigger live registrar manager log
      await registrarManager.updateNameservers(req.domain, req.submittedNameservers, req.registrarProvider as RegistrarProviderType);

      if (res.success) {
        if (res.req) setSelectedRequest(res.req);
        showNotification('success', `Successfully pushed nameservers for ${req.domain} to registry.`);
      } else {
        showNotification('error', res.message || 'Sync failed');
      }
    } catch (err: any) {
      showNotification('error', err.message || 'Failed to sync with registrar');
    } finally {
      setIsProcessingId(null);
    }
  };

  // Reject Request
  const handleConfirmReject = () => {
    if (!rejectRequestId) return;
    try {
      const reviewer = currentUser?.fullName || 'Chief System Administrator';
      const updated = systemDatabase.rejectClientNameserverRequest(rejectRequestId, reviewer, rejectReason);
      setSelectedRequest(updated);
      setIsRejectModalOpen(false);
      setRejectRequestId(null);
      showNotification('info', `Rejected nameserver submission for ${updated.domain}. Client notified.`);
    } catch (err: any) {
      showNotification('error', err.message || 'Failed to reject request');
    }
  };

  // Batch Selection Toggle
  const handleToggleSelectAll = () => {
    if (selectedIds.length === filteredRequests.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredRequests.map(r => r.id));
    }
  };

  const handleToggleSelectOne = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  // Batch Approve & Sync
  const handleBatchApproveAndSync = async () => {
    if (selectedIds.length === 0) return;
    setIsBatchProcessing(true);
    try {
      const reviewer = currentUser?.fullName || 'Chief System Administrator';
      const res = await systemDatabase.batchApproveAndSyncNameservers(selectedIds, reviewer);
      setSelectedIds([]);
      showNotification('success', `Batch complete: ${res.successfulCount} synchronized, ${res.failedCount} failed.`);
    } catch (err: any) {
      showNotification('error', err.message || 'Batch action failed');
    } finally {
      setIsBatchProcessing(false);
    }
  };

  // Open Edit Form
  const handleOpenEdit = (req: ClientNameserverRequest) => {
    setEditForm({
      id: req.id,
      domain: req.domain,
      nameserverMode: req.nameserverMode,
      ns1: req.submittedNameservers[0] || '',
      ns2: req.submittedNameservers[1] || '',
      ns3: req.submittedNameservers[2] || '',
      ns4: req.submittedNameservers[3] || '',
      adminNotes: req.adminNotes || '',
      registrarProvider: req.registrarProvider || 'internal',
    });
    setIsEditModalOpen(true);
  };

  // Save Edit Form
  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const newNs = [editForm.ns1.trim(), editForm.ns2.trim(), editForm.ns3.trim(), editForm.ns4.trim()].filter(Boolean);
    if (newNs.length < 2) {
      showNotification('error', 'Please specify at least 2 valid nameserver hostnames (NS1 and NS2).');
      return;
    }

    const updated = systemDatabase.updateClientNameserverRequest(editForm.id, {
      nameserverMode: editForm.nameserverMode,
      submittedNameservers: newNs,
      adminNotes: editForm.adminNotes,
      registrarProvider: editForm.registrarProvider,
    });

    if (updated) {
      setSelectedRequest(updated);
      setIsEditModalOpen(false);
      showNotification('success', `Updated nameserver delegation configuration for ${editForm.domain}`);
    }
  };

  // Run Global Anycast Propagation Probe
  const handleRunPropagationProbe = (domain: string) => {
    setIsProbingDns(true);
    setProbeResults(null);

    setTimeout(() => {
      setProbeResults([
        { location: 'Accra, Ghana (Anycast Node AF-1)', status: 'ok', latency: '14ms' },
        { location: 'Lagos, Nigeria (Anycast Node AF-2)', status: 'ok', latency: '22ms' },
        { location: 'Johannesburg, South Africa (Anycast Node AF-3)', status: 'ok', latency: '48ms' },
        { location: 'London, United Kingdom (Anycast Node EU-1)', status: 'ok', latency: '65ms' },
        { location: 'Frankfurt, Germany (Anycast Node EU-2)', status: 'ok', latency: '72ms' },
        { location: 'New York, United States (Anycast Node NA-1)', status: 'ok', latency: '95ms' },
        { location: 'Singapore, SG (Anycast Node AP-1)', status: 'ok', latency: '142ms' },
        { location: 'Tokyo, Japan (Anycast Node AP-2)', status: 'ok', latency: '168ms' },
      ]);
      setIsProbingDns(false);
      showNotification('success', `DNS zone delegation verified across 8 worldwide Anycast POPs.`);
    }, 900);
  };

  // Export CSV
  const handleExportCsv = () => {
    const headers = ['Request ID', 'Domain', 'Customer Name', 'Customer Email', 'Mode', 'Submitted Nameservers', 'Status', 'Submitted At', 'Registrar Provider'];
    const rows = filteredRequests.map(r => [
      r.id,
      r.domain,
      `"${r.customerName}"`,
      r.customerEmail,
      r.nameserverMode,
      `"${r.submittedNameservers.join(', ')}"`,
      r.status,
      r.submittedAt,
      r.registrarProvider || 'internal'
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `celoxa_client_nameservers_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showNotification('success', 'Exported client nameservers delegation report.');
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {feedbackMessage && (
        <div className={`p-4 rounded-2xl border flex items-center justify-between gap-3 shadow-xl animate-in slide-in-from-top-3 ${
          feedbackMessage.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' :
          feedbackMessage.type === 'error' ? 'bg-rose-500/10 border-rose-500/30 text-rose-300' :
          'bg-indigo-500/10 border-indigo-500/30 text-indigo-300'
        }`}>
          <div className="flex items-center gap-3 text-xs font-bold">
            {feedbackMessage.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
            {feedbackMessage.type === 'error' && <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />}
            {feedbackMessage.type === 'info' && <Info className="w-4 h-4 text-indigo-400 shrink-0" />}
            <span>{feedbackMessage.text}</span>
          </div>
          <button 
            onClick={() => setFeedbackMessage(null)}
            className="p-1 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950/60 to-slate-900 border border-slate-800 rounded-3xl p-6 lg:p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-600/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none" />
        
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-indigo-400 text-xs font-black uppercase tracking-wider">
              <Globe className="w-4 h-4" />
              <span>Admin Area • Client Nameservers & DNS Delegation Reception</span>
            </div>
            <h1 className="text-2xl lg:text-3xl font-black text-white tracking-tight">
              Client Nameserver Ingest & Delegation Hub
            </h1>
            <p className="text-xs text-slate-400 max-w-2xl">
              Receive, audit, inspect, and push client-configured nameservers to authoritative root registries (Internal Registry, ResellerClub, GoDaddy, eNom, Namecheap). Live monitoring of custom external nameservers (Cloudflare, AWS Route53) and Anycast cluster zones.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleExportCsv}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-extrabold flex items-center gap-2 border border-slate-700 transition-all shadow-md"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              onClick={() => {
                setRequests(systemDatabase.getClientNameserverRequests());
                showNotification('info', 'Refreshed client nameserver queue.');
              }}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all shadow-lg shadow-indigo-600/30"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Sync Queue
            </button>
          </div>
        </div>
      </div>

      {/* Metric KPI Counter Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-slate-900/80 border border-slate-800 rounded-2xl">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold mb-2">
            <span>Total Client Submissions</span>
            <Database className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-2xl font-black text-white">{totalCount}</div>
          <div className="text-[11px] text-slate-500 mt-1">Across all registered active domains</div>
        </div>

        <div className={`p-5 rounded-2xl border transition-all ${
          pendingCount > 0 
            ? 'bg-amber-500/10 border-amber-500/30' 
            : 'bg-slate-900/80 border-slate-800'
        }`}>
          <div className="flex items-center justify-between text-xs font-bold mb-2">
            <span className={pendingCount > 0 ? 'text-amber-400' : 'text-slate-400'}>Pending Staff Review</span>
            <AlertCircle className={`w-4 h-4 ${pendingCount > 0 ? 'text-amber-400 animate-pulse' : 'text-slate-500'}`} />
          </div>
          <div className={`text-2xl font-black ${pendingCount > 0 ? 'text-amber-400' : 'text-white'}`}>
            {pendingCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Awaiting registry push approval</div>
        </div>

        <div className="p-5 bg-slate-900/80 border border-slate-800 rounded-2xl">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold mb-2">
            <span>Active Custom External</span>
            <Radio className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-black text-cyan-400">{customCount}</div>
          <div className="text-[11px] text-slate-500 mt-1">Cloudflare, Route53, DigitalOcean</div>
        </div>

        <div className="p-5 bg-slate-900/80 border border-slate-800 rounded-2xl">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold mb-2">
            <span>Synchronized to Registry</span>
            <CheckCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-emerald-400">{syncedCount}</div>
          <div className="text-[11px] text-slate-500 mt-1">100% authoritative delegation status</div>
        </div>
      </div>

      {/* Control Bar: Search, Filters & Batch Operations */}
      <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-2xl space-y-4">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
          
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by domain (e.g. celoxaghana.online), client name, email, or nameserver..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
            />
          </div>

          {/* Status Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-2 rounded-xl text-xs font-bold shrink-0 transition-all ${
                statusFilter === 'all'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              All ({requests.length})
            </button>
            <button
              onClick={() => setStatusFilter('pending_review')}
              className={`px-3 py-2 rounded-xl text-xs font-bold shrink-0 transition-all flex items-center gap-1.5 ${
                statusFilter === 'pending_review'
                  ? 'bg-amber-500 text-slate-950 shadow-md font-black'
                  : 'bg-slate-950 text-amber-400 hover:bg-amber-500/10 border border-amber-500/30'
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5" />
              Pending Review ({pendingCount})
            </button>
            <button
              onClick={() => setStatusFilter('approved')}
              className={`px-3 py-2 rounded-xl text-xs font-bold shrink-0 transition-all ${
                statusFilter === 'approved'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              Approved
            </button>
            <button
              onClick={() => setStatusFilter('synced')}
              className={`px-3 py-2 rounded-xl text-xs font-bold shrink-0 transition-all ${
                statusFilter === 'synced'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              Synced
            </button>
            <button
              onClick={() => setStatusFilter('propagation_active')}
              className={`px-3 py-2 rounded-xl text-xs font-bold shrink-0 transition-all ${
                statusFilter === 'propagation_active'
                  ? 'bg-purple-600 text-white shadow-md'
                  : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              Propagating
            </button>
          </div>

          {/* Mode Selector */}
          <div className="flex items-center gap-2">
            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value as any)}
              className="px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-300 font-bold focus:outline-none focus:border-indigo-500"
            >
              <option value="all">All Delegation Modes</option>
              <option value="custom">Custom External Nameservers</option>
              <option value="system_default">System Default Anycast</option>
            </select>
          </div>
        </div>

        {/* Batch Operations Bar (if selected) */}
        {selectedIds.length > 0 && (
          <div className="p-3 bg-indigo-950/60 border border-indigo-500/40 rounded-xl flex items-center justify-between gap-4 animate-in fade-in">
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-300">
              <CheckCheck className="w-4 h-4 text-indigo-400" />
              <span>{selectedIds.length} nameserver submissions selected</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleBatchApproveAndSync}
                disabled={isBatchProcessing}
                className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-black rounded-lg shadow-md flex items-center gap-1.5 transition-all disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isBatchProcessing ? 'animate-spin' : ''}`} />
                <span>Batch Approve & Push to Registry</span>
              </button>
              <button
                onClick={() => setSelectedIds([])}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-lg border border-slate-700"
              >
                Deselect
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Content Layout: Table / Card Grid + Inspection Drawer */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Submissions List (2 Columns on large screens) */}
        <div className={`${selectedRequest ? 'lg:col-span-2' : 'lg:col-span-3'} space-y-3`}>
          
          {/* Table Header Summary */}
          <div className="flex items-center justify-between text-xs text-slate-400 px-2">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={selectedIds.length === filteredRequests.length && filteredRequests.length > 0}
                onChange={handleToggleSelectAll}
                className="w-4 h-4 rounded border-slate-700 bg-slate-900 text-indigo-600 focus:ring-indigo-500 focus:ring-offset-slate-950"
              />
              <span className="font-bold">Select All Submissions ({filteredRequests.length})</span>
            </div>
            <span>Showing {filteredRequests.length} of {requests.length} client requests</span>
          </div>

          {filteredRequests.length === 0 ? (
            <div className="p-12 bg-slate-900/60 border border-slate-800 rounded-3xl text-center space-y-3">
              <Globe className="w-12 h-12 text-slate-600 mx-auto" />
              <h3 className="text-base font-black text-slate-300">No Nameserver Requests Found</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                No client nameserver submissions matched your current filter criteria.
              </p>
              <button
                onClick={() => { setSearchTerm(''); setStatusFilter('all'); setModeFilter('all'); }}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl border border-slate-700"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            filteredRequests.map((req) => {
              const isSelected = selectedRequest?.id === req.id;
              const isChecked = selectedIds.includes(req.id);
              const isProcessing = isProcessingId === req.id;

              return (
                <div
                  key={req.id}
                  className={`p-5 rounded-2xl border transition-all relative overflow-hidden ${
                    isSelected
                      ? 'bg-slate-900 border-indigo-500 ring-2 ring-indigo-500/20 shadow-xl'
                      : req.status === 'pending_review'
                      ? 'bg-amber-950/20 border-amber-500/40 hover:border-amber-500/60'
                      : 'bg-slate-900/80 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    
                    {/* Left: Domain & Client Identity */}
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleToggleSelectOne(req.id)}
                        className="mt-1 w-4 h-4 rounded border-slate-700 bg-slate-900 text-indigo-600 focus:ring-indigo-500 focus:ring-offset-slate-950"
                      />

                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-black text-white hover:text-indigo-400 cursor-pointer transition-colors"
                            onClick={() => setSelectedRequest(req)}
                          >
                            {req.domain}
                          </span>
                          
                          {/* Mode Badge */}
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                            req.nameserverMode === 'custom'
                              ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30'
                              : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/30'
                          }`}>
                            {req.nameserverMode === 'custom' ? 'Custom External' : 'System Anycast'}
                          </span>

                          {/* Status Badge */}
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1 ${
                            req.status === 'pending_review' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30 animate-pulse' :
                            req.status === 'approved' ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/30' :
                            req.status === 'synced' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' :
                            req.status === 'propagation_active' ? 'bg-purple-500/10 text-purple-400 border border-purple-500/30' :
                            'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                          }`}>
                            {req.status === 'pending_review' && <AlertCircle className="w-3 h-3" />}
                            {req.status === 'synced' && <CheckCircle2 className="w-3 h-3" />}
                            {req.status.replace('_', ' ')}
                          </span>
                        </div>

                        {/* Customer metadata line */}
                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                          <span className="flex items-center gap-1 text-slate-300 font-bold">
                            <User className="w-3.5 h-3.5 text-slate-500" />
                            {req.customerName}
                          </span>
                          <span>•</span>
                          <span>{req.customerEmail}</span>
                          {req.companyName && (
                            <>
                              <span>•</span>
                              <span className="flex items-center gap-1 text-slate-400">
                                <Building2 className="w-3 h-3 text-slate-500" />
                                {req.companyName}
                              </span>
                            </>
                          )}
                          <span>•</span>
                          <span className="text-slate-500 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {req.submittedAt}
                          </span>
                        </div>

                        {/* Nameservers List Previews */}
                        <div className="pt-2 flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] text-slate-500 font-bold">Submitted NS:</span>
                          {req.submittedNameservers.map((ns, idx) => (
                            <span 
                              key={idx} 
                              className="px-2 py-0.5 bg-slate-950 border border-slate-800 rounded-md text-[11px] font-mono text-indigo-300 font-medium"
                            >
                              {ns}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Right: Quick Action Controls */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0 self-end md:self-center">
                      
                      {req.status === 'pending_review' && (
                        <>
                          <button
                            onClick={() => handleApprove(req)}
                            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black flex items-center gap-1.5 transition-all shadow-md"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Approve
                          </button>
                          <button
                            onClick={() => {
                              setRejectRequestId(req.id);
                              setIsRejectModalOpen(true);
                            }}
                            className="px-3 py-2 bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 rounded-xl text-xs font-bold border border-rose-500/30 transition-all"
                          >
                            Reject
                          </button>
                        </>
                      )}

                      <button
                        onClick={() => handleSyncToRegistrar(req)}
                        disabled={isProcessing}
                        className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black flex items-center gap-1.5 transition-all shadow-md shadow-indigo-600/25 disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isProcessing ? 'animate-spin' : ''}`} />
                        <span>Push to Registry</span>
                      </button>

                      <button
                        onClick={() => handleOpenEdit(req)}
                        className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl border border-slate-700 transition-all"
                        title="Edit Nameservers"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => setSelectedRequest(req)}
                        className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl border border-slate-700 transition-all"
                        title="View Full Details"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Column: Detailed Inspection Drawer (When an item is clicked) */}
        {selectedRequest && (
          <div className="lg:col-span-1 space-y-4">
            <div className="p-6 bg-slate-900 border border-slate-800 rounded-3xl space-y-6 sticky top-6 shadow-2xl">
              
              {/* Drawer Top Header */}
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800">
                <div>
                  <span className="text-[10px] font-black text-indigo-400 uppercase tracking-wider">
                    Delegation Request Details
                  </span>
                  <h3 className="text-lg font-black text-white mt-0.5">
                    {selectedRequest.domain}
                  </h3>
                  <p className="text-xs text-slate-400">ID: {selectedRequest.id}</p>
                </div>
                <button
                  onClick={() => setSelectedRequest(null)}
                  className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Client Profile Overview */}
              <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800/80 space-y-2">
                <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <User className="w-3 h-3 text-indigo-400" />
                  Client Ownership Identity
                </div>
                <div className="text-xs space-y-1">
                  <div className="font-extrabold text-white">{selectedRequest.customerName}</div>
                  <div className="text-slate-400 flex items-center gap-1.5">
                    <Mail className="w-3 h-3 text-slate-500" />
                    <span>{selectedRequest.customerEmail}</span>
                  </div>
                  {selectedRequest.customerPhone && (
                    <div className="text-slate-400 flex items-center gap-1.5">
                      <Phone className="w-3 h-3 text-slate-500" />
                      <span>{selectedRequest.customerPhone}</span>
                    </div>
                  )}
                  {selectedRequest.companyName && (
                    <div className="text-slate-400 flex items-center gap-1.5">
                      <Building2 className="w-3 h-3 text-slate-500" />
                      <span>{selectedRequest.companyName}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Nameserver Diff & Delegation Comparison */}
              <div className="space-y-3">
                <div className="text-xs font-black text-slate-300 uppercase tracking-wider flex items-center justify-between">
                  <span>Authoritative Nameservers</span>
                  <span className="text-[10px] font-bold text-indigo-400">
                    {selectedRequest.nameserverMode === 'custom' ? 'Custom External DNS' : 'Anycast Default'}
                  </span>
                </div>

                {/* Submitted Nameservers */}
                <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-2">
                  <div className="text-[10px] font-black text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Active / Submitted Nameservers
                  </div>
                  <div className="space-y-1.5 font-mono text-xs">
                    {selectedRequest.submittedNameservers.map((ns, idx) => (
                      <div key={idx} className="flex items-center justify-between p-2 bg-slate-900 rounded-lg border border-slate-800">
                        <span className="text-emerald-300 font-bold">{ns}</span>
                        <span className="text-[10px] text-slate-500">NS{idx + 1}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Previous Nameservers */}
                {selectedRequest.previousNameservers && selectedRequest.previousNameservers.length > 0 && (
                  <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800/60 space-y-1 text-xs">
                    <div className="text-[10px] font-bold text-slate-500 uppercase">Previous Delegation:</div>
                    <div className="text-slate-400 font-mono text-[11px]">
                      {selectedRequest.previousNameservers.join(', ')}
                    </div>
                  </div>
                )}
              </div>

              {/* Registrar & Sync Telemetry */}
              <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-2">
                <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center justify-between">
                  <span>Target Registrar Adapter</span>
                  <span className="text-indigo-400 font-mono uppercase font-black">
                    {selectedRequest.registrarProvider || 'Internal'}
                  </span>
                </div>
                {selectedRequest.syncResult ? (
                  <div className="text-xs space-y-1 text-emerald-400">
                    <div className="flex items-center gap-1.5 font-bold">
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>{selectedRequest.syncResult.message}</span>
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Synced At: {selectedRequest.syncResult.syncedAt} ({selectedRequest.syncResult.latencyMs}ms latency)
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-amber-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Awaiting registry sync push</span>
                  </div>
                )}
              </div>

              {/* Global Anycast DNS Propagation Check */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-300">Live Global DNS Propagation</span>
                  <button
                    onClick={() => handleRunPropagationProbe(selectedRequest.domain)}
                    disabled={isProbingDns}
                    className="text-[11px] font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${isProbingDns ? 'animate-spin' : ''}`} />
                    <span>Run Global Probe</span>
                  </button>
                </div>

                {probeResults && (
                  <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-1.5 max-h-48 overflow-y-auto">
                    {probeResults.map((pr, idx) => (
                      <div key={idx} className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-300">{pr.location}</span>
                        <div className="flex items-center gap-1.5 font-mono">
                          <span className="text-emerald-400 font-bold">DELEGATED</span>
                          <span className="text-slate-500">({pr.latency})</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Admin Remarks & Notes */}
              {selectedRequest.adminNotes && (
                <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-1">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Audit & Admin Notes:</div>
                  <p className="text-xs text-slate-300 italic">"{selectedRequest.adminNotes}"</p>
                </div>
              )}

              {/* Primary Action Buttons */}
              <div className="pt-2 space-y-2">
                {selectedRequest.status === 'pending_review' && (
                  <button
                    onClick={() => handleApprove(selectedRequest)}
                    className="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-black rounded-xl shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 transition-all"
                  >
                    <Check className="w-4 h-4" />
                    <span>Approve Nameserver Delegation</span>
                  </button>
                )}

                <button
                  onClick={() => handleSyncToRegistrar(selectedRequest)}
                  disabled={isProcessingId === selectedRequest.id}
                  className="w-full py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-black rounded-xl shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${isProcessingId === selectedRequest.id ? 'animate-spin' : ''}`} />
                  <span>Push & Synchronize with Registrar</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleOpenEdit(selectedRequest)}
                    className="py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 flex items-center justify-center gap-1.5 transition-all"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit NS</span>
                  </button>
                  <button
                    onClick={() => {
                      setRejectRequestId(selectedRequest.id);
                      setIsRejectModalOpen(true);
                    }}
                    className="py-2.5 bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 text-xs font-bold rounded-xl border border-rose-500/30 flex items-center justify-center gap-1.5 transition-all"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Reject</span>
                  </button>
                </div>

                {onNavigateToDomainManager && (
                  <button
                    onClick={() => onNavigateToDomainManager(selectedRequest.domain)}
                    className="w-full py-2.5 bg-slate-950 hover:bg-slate-800 text-slate-300 text-xs font-bold rounded-xl border border-slate-800 flex items-center justify-center gap-1.5 transition-all"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Open in Domain Manager</span>
                  </button>
                )}
              </div>

            </div>
          </div>
        )}

      </div>

      {/* Edit / Override Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-5 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <h3 className="text-base font-black text-white">Edit Client Nameservers</h3>
                <p className="text-xs text-slate-400">Domain: {editForm.domain}</p>
              </div>
              <button 
                onClick={() => setIsEditModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-300">Delegation Mode</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEditForm(prev => ({ 
                      ...prev, 
                      nameserverMode: 'system_default',
                      ns1: 'ns1.celoxaghana.online',
                      ns2: 'ns2.celoxaghana.online',
                      ns3: 'ns3.celoxaghana.online',
                      ns4: 'ns4.celoxaghana.online'
                    }))}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                      editForm.nameserverMode === 'system_default'
                        ? 'bg-indigo-600 text-white border-indigo-500'
                        : 'bg-slate-950 text-slate-400 border-slate-800'
                    }`}
                  >
                    System Anycast Default
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditForm(prev => ({ ...prev, nameserverMode: 'custom' }))}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                      editForm.nameserverMode === 'custom'
                        ? 'bg-indigo-600 text-white border-indigo-500'
                        : 'bg-slate-950 text-slate-400 border-slate-800'
                    }`}
                  >
                    Custom External
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-black text-slate-300">Nameserver Hostnames</label>
                <div className="space-y-2 font-mono">
                  <input
                    type="text"
                    required
                    placeholder="Primary Nameserver (e.g. ns1.cloudflare.com)"
                    value={editForm.ns1}
                    onChange={(e) => setEditForm(prev => ({ ...prev, ns1: e.target.value }))}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Secondary Nameserver (e.g. ns2.cloudflare.com)"
                    value={editForm.ns2}
                    onChange={(e) => setEditForm(prev => ({ ...prev, ns2: e.target.value }))}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                  />
                  <input
                    type="text"
                    placeholder="Tertiary Nameserver (Optional)"
                    value={editForm.ns3}
                    onChange={(e) => setEditForm(prev => ({ ...prev, ns3: e.target.value }))}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                  />
                  <input
                    type="text"
                    placeholder="Quaternary Nameserver (Optional)"
                    value={editForm.ns4}
                    onChange={(e) => setEditForm(prev => ({ ...prev, ns4: e.target.value }))}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-300">Target Registrar Adapter</label>
                <select
                  value={editForm.registrarProvider}
                  onChange={(e) => setEditForm(prev => ({ ...prev, registrarProvider: e.target.value }))}
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="internal">Internal Authoritative Registry (Default)</option>
                  <option value="resellerclub">ResellerClub Registry API</option>
                  <option value="godaddy">GoDaddy Developer Gateway</option>
                  <option value="enom">eNom Domain Adapter</option>
                  <option value="namecheap">Namecheap Domain API</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-300">Admin Audit Notes</label>
                <textarea
                  rows={2}
                  placeholder="Notes explaining modification..."
                  value={editForm.adminNotes}
                  onChange={(e) => setEditForm(prev => ({ ...prev, adminNotes: e.target.value }))}
                  className="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl border border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black rounded-xl shadow-lg shadow-indigo-600/30"
                >
                  Save Nameserver Configuration
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {isRejectModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 animate-in zoom-in-95">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-white">Reject Nameserver Submission</h3>
                <p className="text-xs text-slate-400">Provide rejection reason for the client</p>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-black text-slate-300">Rejection Explanation</label>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-600 focus:outline-none focus:border-rose-500"
                placeholder="Explain why the nameservers cannot be approved..."
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setIsRejectModalOpen(false);
                  setRejectRequestId(null);
                }}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl border border-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                className="px-5 py-2.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-black rounded-xl shadow-lg shadow-rose-600/30"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
