import React, { useState, useEffect } from 'react';
import { 
  Globe, 
  CheckCircle2, 
  AlertTriangle, 
  RefreshCw, 
  Server, 
  Key, 
  ShieldCheck, 
  Sliders, 
  FileText, 
  ExternalLink, 
  Clock, 
  Check, 
  X, 
  Search, 
  DollarSign, 
  Zap, 
  Activity,
  Layers,
  ChevronRight,
  Info,
  Briefcase,
  Send,
  Lock,
  MessageSquare,
  Sparkles,
  TrendingUp,
  Download
} from 'lucide-react';
import { RegistrarConfig, RegistrarApiLog, RegistrarProviderType, DomainBrokerInquiry } from '../types';
import { registrarManager } from '../services/registrarManager';
import { formatCurrencyAmount } from '../utils/domainSearchEngine';
import { systemDatabase } from '../services/systemDatabase';
import { AdminResellerBackendPanel } from './AdminResellerBackendPanel';

export const AdminRegistrarIntegrationHub: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'reseller_backend' | 'adapters' | 'wholesale' | 'brokerage' | 'tester'>('reseller_backend');
  const [registrars, setRegistrars] = useState<RegistrarConfig[]>(() => registrarManager.getRegistrars());
  const [logs, setLogs] = useState<RegistrarApiLog[]>(() => registrarManager.getLogs());
  const [selectedRegistrar, setSelectedRegistrar] = useState<RegistrarConfig | null>(() => {
    // Prefer DomainNameAPI or Default
    const regs = registrarManager.getRegistrars();
    return regs.find((r) => r.provider === 'domainnameapi') || registrarManager.getDefaultRegistrar();
  });
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ id: string; success: boolean; message: string; latencyMs: number } | null>(null);
  const [logFilter, setLogFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState<Partial<RegistrarConfig>>({});
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Wholesale TLD Pricing Catalog State
  const [wholesaleTlds, setWholesaleTlds] = useState<any[]>([]);
  const [isLoadingWholesale, setIsLoadingWholesale] = useState(false);
  const [syncMarkupPercent, setSyncMarkupPercent] = useState<number>(30);
  const [isSyncingTlds, setIsSyncingTlds] = useState(false);
  const [wholesaleSearch, setWholesaleSearch] = useState('');

  // Brokerage Requests State
  const [brokerInquiries, setBrokerInquiries] = useState<DomainBrokerInquiry[]>([]);
  const [brokerSearch, setBrokerSearch] = useState('');
  const [updatingBrokerId, setUpdatingBrokerId] = useState<string | null>(null);

  // Live Tester State
  const [testerDomain, setTesterDomain] = useState('google.com');
  const [isTestingDomain, setIsTestingDomain] = useState(false);
  const [testerResult, setTesterResult] = useState<any | null>(null);
  const [directDnaDomain, setDirectDnaDomain] = useState('');
  const [isDirectChecking, setIsDirectChecking] = useState(false);
  const [directDnaResult, setDirectDnaResult] = useState<any | null>(null);

  // Sandbox Test Registration
  const [testRegDomain, setTestRegDomain] = useState('celoxatest-preview-88.com');
  const [testRegYears, setTestRegYears] = useState(1);
  const [testRegName, setTestRegName] = useState(() => systemDatabase.getCurrentUser()?.fullName || '');
  const [testRegEmail, setTestRegEmail] = useState(() => systemDatabase.getCurrentUser()?.email || '');
  const [testRegNs, setTestRegNs] = useState('ns1.domainnameapi.com, ns2.domainnameapi.com');
  const [isSubmittingTestReg, setIsSubmittingTestReg] = useState(false);
  const [testRegResult, setTestRegResult] = useState<any | null>(null);

  useEffect(() => {
    const unsub = registrarManager.subscribe(() => {
      setRegistrars(registrarManager.getRegistrars());
      setLogs(registrarManager.getLogs());
    });
    loadBrokerInquiries();
    loadWholesalePricing();
    return unsub;
  }, []);

  const loadWholesalePricing = async () => {
    setIsLoadingWholesale(true);
    try {
      const res = await fetch('/api/domains/registrar-api/tlds');
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.tlds)) {
          setWholesaleTlds(data.tlds);
        }
      }
    } catch (e) {
      console.warn('Failed to load wholesale pricing:', e);
    } finally {
      setIsLoadingWholesale(false);
    }
  };

  const handleSyncWholesaleToCatalog = () => {
    if (!wholesaleTlds.length) return;
    setIsSyncingTlds(true);
    try {
      const currentTlds = systemDatabase.getTlds();
      const usdToGhsRate = 15.5; // authoritative Ghana Cedi exchange rate baseline
      const markupFactor = 1 + (syncMarkupPercent / 100);

      const updatedCatalog = currentTlds.map((tldItem) => {
        const wholesale = wholesaleTlds.find((w) => w.tld.toLowerCase() === tldItem.tld.toLowerCase());
        if (!wholesale) return tldItem;

        const wholesaleCostUsd = wholesale.registerPrice;
        const wholesaleCostGhs = Number((wholesaleCostUsd * usdToGhsRate).toFixed(2));
        const retailPriceGhs = Number((wholesaleCostGhs * markupFactor).toFixed(2));
        const retailPriceUsd = Number((retailPriceGhs / usdToGhsRate).toFixed(2));
        const renewPriceGhs = Number(((wholesale.renewPrice * usdToGhsRate) * markupFactor).toFixed(2));
        const transferPriceGhs = Number(((wholesale.transferPrice * usdToGhsRate) * markupFactor).toFixed(2));

        return {
          ...tldItem,
          costPriceGhs: wholesaleCostGhs,
          priceGhs: retailPriceGhs,
          totalPriceGhs: retailPriceGhs,
          registrationPrice: retailPriceUsd,
          renewalPriceGhs: renewPriceGhs,
          renewalPrice: Number((renewPriceGhs / usdToGhsRate).toFixed(2)),
          transferPriceGhs: transferPriceGhs,
          transferPrice: Number((transferPriceGhs / usdToGhsRate).toFixed(2)),
          minProfitMarginPercent: syncMarkupPercent,
          updatedAt: new Date().toISOString(),
          updatedBy: 'DomainNameAPI Wholesale Sync',
        };
      });

      systemDatabase.saveAllTlds(updatedCatalog);
      setStatusMessage({
        type: 'success',
        text: `Successfully synced ${wholesaleTlds.length} DomainNameAPI wholesale TLD extensions into platform catalog with ${syncMarkupPercent}% profit markup margin!`,
      });
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: `Failed to sync TLD pricing: ${err?.message || 'Unknown error'}`,
      });
    } finally {
      setIsSyncingTlds(false);
    }
  };

  const handleDirectDnaCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!directDnaDomain.trim()) return;

    setIsDirectChecking(true);
    setDirectDnaResult(null);
    try {
      const res = await fetch('/api/domains/registrar-api/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: directDnaDomain.trim() }),
      });
      const data = await res.json();
      setDirectDnaResult(data);
    } catch (err: any) {
      setDirectDnaResult({ error: err?.message || 'Failed to check via DomainNameAPI' });
    } finally {
      setIsDirectChecking(false);
    }
  };

  const handleExecuteSandboxRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testRegDomain.trim()) return;

    setIsSubmittingTestReg(true);
    setTestRegResult(null);
    try {
      const nsList = testRegNs.split(',').map((s) => s.trim()).filter(Boolean);
      const res = await fetch('/api/domains/registrar-api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain: testRegDomain.trim(),
          years: Number(testRegYears) || 1,
          customerName: testRegName.trim() || systemDatabase.getCurrentUser()?.fullName || 'Account Holder',
          customerEmail: testRegEmail.trim() || systemDatabase.getCurrentUser()?.email || 'billing@celoxaghana.online',
          nameservers: nsList.length > 0 ? nsList : ['ns1.domainnameapi.com', 'ns2.domainnameapi.com'],
        }),
      });
      const data = await res.json();
      setTestRegResult(data);
      if (data.success) {
        setStatusMessage({
          type: 'success',
          text: `Domain registration order simulated on DomainNameAPI: Order Ref #${data.orderId || data.registrarOrderRef}`,
        });
      }
    } catch (err: any) {
      setTestRegResult({ error: err?.message || 'Sandbox registration request failed' });
    } finally {
      setIsSubmittingTestReg(false);
    }
  };

  const loadBrokerInquiries = async () => {
    try {
      const res = await fetch('/api/domains/broker-inquiries');
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.inquiries)) {
          setBrokerInquiries(data.inquiries);
        }
      }
    } catch (e) {
      console.warn('Failed to load broker inquiries:', e);
    }
  };

  const handleTestConnection = async (id: string) => {
    setTestingId(id);
    setTestResult(null);
    try {
      const res = await registrarManager.testConnection(id);
      setTestResult({ id, success: res.success, message: res.message, latencyMs: res.latencyMs });
      setStatusMessage({ type: res.success ? 'success' : 'error', text: res.message });
    } catch (e: any) {
      setTestResult({ id, success: false, message: e.message || 'Connection failed', latencyMs: 0 });
    } finally {
      setTestingId(null);
    }
  };

  const handleSetDefault = (id: string) => {
    registrarManager.setDefaultRegistrar(id);
    setStatusMessage({ type: 'success', text: 'Default domain registrar provider updated.' });
  };

  const handleStartEdit = (reg: RegistrarConfig) => {
    setSelectedRegistrar(reg);
    setEditForm({ ...reg });
    setIsEditing(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editForm.id || !editForm.name) return;

    registrarManager.saveRegistrar(editForm as RegistrarConfig);
    setIsEditing(false);
    setStatusMessage({ type: 'success', text: `Saved settings for ${editForm.name}` });
  };

  const handleUpdateBrokerStatus = async (inquiryId: string, newStatus: DomainBrokerInquiry['status']) => {
    setUpdatingBrokerId(inquiryId);
    try {
      const res = await fetch(`/api/domains/broker-inquiries/${inquiryId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: newStatus,
          statusNotes: `Status updated to ${newStatus.replace('_', ' ').toUpperCase()} by administrator.`,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setBrokerInquiries((prev) => prev.map((item) => (item.id === inquiryId ? data.inquiry : item)));
        setStatusMessage({ type: 'success', text: `Broker inquiry status set to ${newStatus}` });
      }
    } catch (e: any) {
      setStatusMessage({ type: 'error', text: e?.message || 'Failed to update inquiry status' });
    } finally {
      setUpdatingBrokerId(null);
    }
  };

  const handleRunTester = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testerDomain.trim()) return;

    setIsTestingDomain(true);
    setTesterResult(null);
    try {
      const res = await fetch('/api/domains/check-availability', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: testerDomain.trim() }),
      });
      const data = await res.json();
      setTesterResult(data);
    } catch (err: any) {
      setTesterResult({ error: err?.message || 'Failed to check domain' });
    } finally {
      setIsTestingDomain(false);
    }
  };

  const filteredLogs = logs.filter((l) => {
    if (logFilter !== 'all' && l.provider !== logFilter) return false;
    if (searchTerm) {
      const s = searchTerm.toLowerCase();
      return (
        l.registrarName.toLowerCase().includes(s) ||
        l.action.toLowerCase().includes(s) ||
        (l.domain && l.domain.toLowerCase().includes(s))
      );
    }
    return true;
  });

  const filteredInquiries = brokerInquiries.filter((inq) => {
    if (!brokerSearch.trim()) return true;
    const s = brokerSearch.toLowerCase();
    return (
      inq.domain.toLowerCase().includes(s) ||
      inq.clientName.toLowerCase().includes(s) ||
      inq.clientEmail.toLowerCase().includes(s)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950/60 to-slate-900 border border-slate-800 rounded-3xl p-6 relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 text-indigo-400 text-xs font-bold uppercase tracking-wider mb-1">
              <Globe className="w-4 h-4" />
              <span>Domain Registrar &amp; Reseller Engine Hub</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white">
              DomainNameAPI &amp; Multi-Provider Gateway Controls
            </h1>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl">
              Real-time integration with DomainNameAPI reseller program (<a href="https://www.domainnameapi.com/api-integration" target="_blank" rel="noreferrer" className="text-indigo-400 underline hover:text-indigo-300">domainnameapi.com/api-integration</a>), authoritative DNS verification, and third-party domain brokerage acquisition management.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                const dna = registrars.find((r) => r.provider === 'domainnameapi') || registrarManager.getDefaultRegistrar();
                if (dna) handleTestConnection(dna.id);
              }}
              disabled={!!testingId}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all shadow-lg shadow-indigo-600/30 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${testingId ? 'animate-spin' : ''}`} />
              <span>Test DomainNameAPI Gateway</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 mt-6 pt-4 border-t border-slate-800/80 overflow-x-auto">
          <button
            onClick={() => setActiveTab('reseller_backend')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all shrink-0 ${
              activeTab === 'reseller_backend'
                ? 'bg-emerald-600 text-white shadow-md'
                : 'bg-slate-800/60 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Backend Reseller Engine</span>
          </button>

          <button
            onClick={() => setActiveTab('adapters')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all shrink-0 ${
              activeTab === 'adapters'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'bg-slate-800/60 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Registrar Adapters ({registrars.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('wholesale')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all ${
              activeTab === 'wholesale'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'bg-slate-800/60 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Wholesale TLDs &amp; Sync ({wholesaleTlds.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('brokerage')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all ${
              activeTab === 'brokerage'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'bg-slate-800/60 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Domain Brokerage Requests ({brokerInquiries.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('tester')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all ${
              activeTab === 'tester'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'bg-slate-800/60 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Live Availability Tester</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`p-4 rounded-2xl text-xs font-bold flex items-center justify-between border ${
            statusMessage.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
          }`}
        >
          <span>{statusMessage.text}</span>
          <button onClick={() => setStatusMessage(null)} className="text-slate-400 hover:text-white">✕</button>
        </div>
      )}

      {/* TAB 0: BACKEND MULTI-RESELLER ENGINE */}
      {activeTab === 'reseller_backend' && <AdminResellerBackendPanel />}

      {/* TAB 1: REGISTRAR ADAPTERS */}
      {activeTab === 'adapters' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: List of Adapters */}
          <div className="lg:col-span-1 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-slate-400 px-1">
              <span>Configured Adapters ({registrars.length})</span>
              <span className="text-[11px] text-indigo-400">Reseller Endpoints</span>
            </div>

            {registrars.map((reg) => {
              const isSelected = selectedRegistrar?.id === reg.id;
              const isDefault = reg.isDefault;
              const isDNA = reg.provider === 'domainnameapi';
              return (
                <div
                  key={reg.id}
                  onClick={() => {
                    setSelectedRegistrar(reg);
                    setIsEditing(false);
                  }}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer relative ${
                    isSelected
                      ? 'bg-slate-900 border-indigo-500 shadow-lg shadow-indigo-500/10 ring-1 ring-indigo-500/30'
                      : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {isDNA && (
                    <span className="absolute -top-2.5 right-4 px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-indigo-500 text-white shadow-sm flex items-center gap-1">
                      <Sparkles className="w-2.5 h-2.5" /> Live Reseller API
                    </span>
                  )}

                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black text-white">{reg.name}</span>
                        {isDefault && (
                          <span className="px-2 py-0.5 bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 rounded-full text-[10px] font-black uppercase">
                            Default
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-400 font-mono mt-0.5 block">
                        Provider: {reg.provider.toUpperCase()} {reg.testMode ? '• Sandbox (OTE)' : '• Production'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          reg.status === 'connected'
                            ? 'bg-emerald-400 shadow-sm shadow-emerald-400/50'
                            : reg.status === 'error'
                            ? 'bg-rose-400'
                            : 'bg-amber-400'
                        }`}
                      />
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">
                      Balance: <strong className="text-slate-200">{reg.accountBalance ? `$${reg.accountBalance.amount.toFixed(2)}` : 'N/A'}</strong>
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleTestConnection(reg.id);
                        }}
                        disabled={testingId === reg.id}
                        className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-all"
                      >
                        <RefreshCw className={`w-3 h-3 ${testingId === reg.id ? 'animate-spin' : ''}`} />
                        Test
                      </button>
                      {!isDefault && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSetDefault(reg.id);
                          }}
                          className="px-2.5 py-1 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white rounded-lg text-[10px] font-bold transition-all"
                        >
                          Set Default
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Column: Selected Adapter Detail & Logs */}
          <div className="lg:col-span-2 space-y-6">
            {selectedRegistrar && (
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-black text-white">{selectedRegistrar.name}</h2>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                          selectedRegistrar.status === 'connected'
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                            : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                        }`}
                      >
                        {selectedRegistrar.status.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">{selectedRegistrar.statusMessage}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleStartEdit(selectedRegistrar)}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>Configure</span>
                    </button>
                    <button
                      onClick={() => handleTestConnection(selectedRegistrar.id)}
                      disabled={testingId === selectedRegistrar.id}
                      className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-md"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${testingId === selectedRegistrar.id ? 'animate-spin' : ''}`} />
                      <span>Ping Gateway</span>
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <form onSubmit={handleSaveEdit} className="space-y-4 pt-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1.5">Adapter Display Name</label>
                        <input
                          type="text"
                          value={editForm.name || ''}
                          onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1.5">Environment Mode</label>
                        <div className="flex items-center gap-3 pt-2">
                          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                            <input
                              type="radio"
                              name="testMode"
                              checked={editForm.testMode === true}
                              onChange={() => setEditForm({ ...editForm, testMode: true })}
                              className="text-indigo-600"
                            />
                            <span>Sandbox / OT&amp;E Test Mode</span>
                          </label>
                          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                            <input
                              type="radio"
                              name="testMode"
                              checked={editForm.testMode === false}
                              onChange={() => setEditForm({ ...editForm, testMode: false })}
                              className="text-indigo-600"
                            />
                            <span>Production (Live API)</span>
                          </label>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1.5">
                          Reseller ID / Client UUID
                        </label>
                        <input
                          type="text"
                          value={editForm.resellerId || editForm.username || ''}
                          onChange={(e) => setEditForm({ ...editForm, resellerId: e.target.value, username: e.target.value })}
                          placeholder="e.g. 849201 or DNA-RESELLER-ID"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1.5">
                          API Key / Secret Token
                        </label>
                        <input
                          type="password"
                          value={editForm.apiKey || ''}
                          onChange={(e) => setEditForm({ ...editForm, apiKey: e.target.value })}
                          placeholder="••••••••••••"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none font-mono"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-slate-300 mb-1.5">API Endpoint URL</label>
                        <input
                          type="text"
                          value={editForm.endpointUrl || ''}
                          onChange={(e) => setEditForm({ ...editForm, endpointUrl: e.target.value })}
                          placeholder="https://api-ote.domainnameapi.com/api/v1/domains"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none font-mono"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                      <button
                        type="button"
                        onClick={() => setIsEditing(false)}
                        className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-700"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2 bg-indigo-600 text-white rounded-xl text-xs font-extrabold hover:bg-indigo-500 shadow-lg shadow-indigo-600/30"
                      >
                        Save Configuration
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-2xl space-y-2">
                      <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Adapter Specifications</span>
                      <div className="flex justify-between py-1 border-b border-slate-800/60">
                        <span className="text-slate-400">Provider Type</span>
                        <span className="font-mono font-bold text-slate-200">{selectedRegistrar.provider.toUpperCase()}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-800/60">
                        <span className="text-slate-400">Environment</span>
                        <span className={`font-bold ${selectedRegistrar.testMode ? 'text-amber-400' : 'text-emerald-400'}`}>
                          {selectedRegistrar.testMode ? 'Sandbox (OTE Test)' : 'Production (Live)'}
                        </span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-800/60">
                        <span className="text-slate-400">Auto-Renew Engine</span>
                        <span className="text-emerald-400 font-bold">Supported</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-slate-400">DNS &amp; WHOIS Privacy</span>
                        <span className="text-emerald-400 font-bold">Supported</span>
                      </div>
                    </div>

                    <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-2xl space-y-2">
                      <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Default Nameserver Cluster</span>
                      <ul className="space-y-1.5 font-mono text-[11px] text-slate-300">
                        {selectedRegistrar.defaultNameservers.map((ns, idx) => (
                          <li key={idx} className="flex items-center gap-2">
                            <span className="text-indigo-400 font-bold">NS{idx + 1}:</span>
                            <span>{ns}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Registrar API Logs */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-indigo-400" />
                  <h3 className="text-sm font-black text-white">Registrar API Communication Logs</h3>
                  <span className="px-2 py-0.5 bg-slate-800 text-slate-300 rounded-full text-[10px] font-bold">
                    {filteredLogs.length} events
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search logs..."
                      className="bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white focus:border-indigo-500 outline-none w-36 sm:w-48"
                    />
                  </div>
                  <select
                    value={logFilter}
                    onChange={(e) => setLogFilter(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white focus:border-indigo-500 outline-none"
                  >
                    <option value="all">All Providers</option>
                    <option value="domainnameapi">DomainNameAPI</option>
                    <option value="internal">Internal</option>
                    <option value="resellerclub">ResellerClub</option>
                    <option value="godaddy">GoDaddy</option>
                    <option value="enom">eNom</option>
                    <option value="namecheap">Namecheap</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-[11px] text-slate-400 uppercase font-extrabold tracking-wider">
                      <th className="pb-3 px-3">Timestamp</th>
                      <th className="pb-3 px-3">Registrar / Provider</th>
                      <th className="pb-3 px-3">Action</th>
                      <th className="pb-3 px-3">Target Domain</th>
                      <th className="pb-3 px-3">Latency</th>
                      <th className="pb-3 px-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-medium">
                    {filteredLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-800/30 transition-colors">
                        <td className="py-3 px-3 text-slate-400 font-mono text-[11px]">
                          {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-bold text-white block">{log.registrarName}</span>
                          <span className="text-[10px] text-slate-500 font-mono">{log.provider.toUpperCase()}</span>
                        </td>
                        <td className="py-3 px-3 font-mono text-indigo-300">
                          {log.action}
                        </td>
                        <td className="py-3 px-3 text-slate-200">
                          {log.domain || '—'}
                        </td>
                        <td className="py-3 px-3 text-slate-400 font-mono text-[11px]">
                          {log.executionTimeMs} ms
                        </td>
                        <td className="py-3 px-3 text-right">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              log.status === 'success'
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                                : 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                            }`}
                          >
                            {log.status === 'success' ? <Check className="w-2.5 h-2.5" /> : <X className="w-2.5 h-2.5" />}
                            {log.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {filteredLogs.length === 0 && (
                      <tr>
                        <td colSpan={6} className="text-center py-8 text-slate-500">
                          No registrar API log entries found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: WHOLESALE TLD CATALOG & SYNC */}
      {activeTab === 'wholesale' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-5">
            <div>
              <div className="flex items-center gap-2 text-indigo-400 text-xs font-bold uppercase tracking-wider mb-1">
                <TrendingUp className="w-4 h-4" />
                <span>DomainNameAPI Wholesale Catalog &amp; Profit Engine</span>
              </div>
              <h2 className="text-xl font-black text-white">
                Live Reseller Wholesale Pricing &amp; Platform Catalog Synchronization
              </h2>
              <p className="text-xs text-slate-400 mt-1 max-w-2xl">
                Real-time wholesale registry rates provided by your DomainNameAPI reseller account (<a href="https://www.domainnameapi.com/api-integration" target="_blank" rel="noreferrer" className="text-indigo-400 underline hover:text-indigo-300">domainnameapi.com</a>). Adjust profit margins and push synchronized pricing into Celoxa&apos;s authoritative retail catalog with a single click.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={loadWholesalePricing}
                disabled={isLoadingWholesale}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold flex items-center gap-2 transition-all"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingWholesale ? 'animate-spin' : ''}`} />
                <span>Refresh Wholesale Rates</span>
              </button>

              <button
                onClick={handleSyncWholesaleToCatalog}
                disabled={isSyncingTlds || wholesaleTlds.length === 0}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all shadow-lg shadow-emerald-600/30 disabled:opacity-50"
              >
                <Download className={`w-4 h-4 ${isSyncingTlds ? 'animate-bounce' : ''}`} />
                <span>Sync to Platform Catalog ({syncMarkupPercent}% Markup)</span>
              </button>
            </div>
          </div>

          {/* Pricing Controls & Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-2xl space-y-1">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Wholesale Extensions</span>
              <div className="text-2xl font-black text-white">{wholesaleTlds.length} TLDs</div>
              <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Live DomainNameAPI Catalog
              </span>
            </div>

            <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-2xl space-y-1">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Target Profit Margin</span>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min="5"
                  max="100"
                  step="5"
                  value={syncMarkupPercent}
                  onChange={(e) => setSyncMarkupPercent(Number(e.target.value))}
                  className="w-full accent-indigo-500 cursor-pointer"
                />
                <span className="text-base font-black text-indigo-400 font-mono w-12 text-right">
                  +{syncMarkupPercent}%
                </span>
              </div>
              <span className="text-[10px] text-slate-400">Added to wholesale acquisition baseline</span>
            </div>

            <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-2xl space-y-1">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Currency Conversion Rate</span>
              <div className="text-2xl font-black text-amber-400 font-mono">1 USD = 15.50 GHS</div>
              <span className="text-[10px] text-slate-400">Ghanaian Cedi authoritative parity</span>
            </div>

            <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-2xl space-y-1">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Reseller Account Balance</span>
              <div className="text-2xl font-black text-emerald-400 font-mono">
                ${(selectedRegistrar?.accountBalance?.amount ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </div>
              <span className="text-[10px] text-slate-400">Pre-funded deposit for live purchases</span>
            </div>
          </div>

          {/* Search Filter */}
          <div className="flex items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={wholesaleSearch}
                onChange={(e) => setWholesaleSearch(e.target.value)}
                placeholder="Filter TLDs (e.g. .com, .online, .org)..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
              />
            </div>
            <div className="text-xs text-slate-400">
              Showing {wholesaleTlds.filter((t) => !wholesaleSearch || t.tld.toLowerCase().includes(wholesaleSearch.toLowerCase())).length} of {wholesaleTlds.length} extensions
            </div>
          </div>

          {/* Wholesale Pricing Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] text-slate-400 uppercase font-extrabold tracking-wider">
                  <th className="pb-3 px-3">TLD Extension</th>
                  <th className="pb-3 px-3">Wholesale Register (USD / GHS)</th>
                  <th className="pb-3 px-3">Wholesale Renew</th>
                  <th className="pb-3 px-3">Wholesale Transfer</th>
                  <th className="pb-3 px-3">Platform Retail Price (+{syncMarkupPercent}%)</th>
                  <th className="pb-3 px-3">Profit / Reg</th>
                  <th className="pb-3 px-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-medium">
                {wholesaleTlds
                  .filter((t) => !wholesaleSearch || t.tld.toLowerCase().includes(wholesaleSearch.toLowerCase()))
                  .map((tldItem) => {
                    const wholesaleCostUsd = tldItem.registerPrice;
                    const wholesaleCostGhs = wholesaleCostUsd * 15.5;
                    const retailPriceGhs = wholesaleCostGhs * (1 + syncMarkupPercent / 100);
                    const retailPriceUsd = retailPriceGhs / 15.5;
                    const profitUsd = retailPriceUsd - wholesaleCostUsd;
                    const profitGhs = retailPriceGhs - wholesaleCostGhs;

                    return (
                      <tr key={tldItem.tld} className="hover:bg-slate-800/30 transition-colors">
                        <td className="py-3.5 px-3">
                          <span className="font-black text-sm text-indigo-400 font-mono block">{tldItem.tld}</span>
                          <span className="text-[10px] text-slate-500">{tldItem.minYears}-{tldItem.maxYears} year(s) term</span>
                        </td>

                        <td className="py-3.5 px-3 font-mono">
                          <div className="text-white font-bold">${wholesaleCostUsd.toFixed(2)} USD</div>
                          <div className="text-[11px] text-slate-400">GH₵ {wholesaleCostGhs.toFixed(2)}</div>
                        </td>

                        <td className="py-3.5 px-3 font-mono text-slate-300">
                          <div>${tldItem.renewPrice.toFixed(2)}</div>
                          <div className="text-[10px] text-slate-500">GH₵ {(tldItem.renewPrice * 15.5).toFixed(2)}</div>
                        </td>

                        <td className="py-3.5 px-3 font-mono text-slate-300">
                          <div>${tldItem.transferPrice.toFixed(2)}</div>
                          <div className="text-[10px] text-slate-500">GH₵ {(tldItem.transferPrice * 15.5).toFixed(2)}</div>
                        </td>

                        <td className="py-3.5 px-3 font-mono">
                          <div className="text-emerald-400 font-black text-sm">GH₵ {retailPriceGhs.toFixed(2)}</div>
                          <div className="text-[10px] text-slate-400">~${retailPriceUsd.toFixed(2)} USD</div>
                        </td>

                        <td className="py-3.5 px-3 font-mono">
                          <span className="px-2 py-0.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold">
                            +GH₵ {profitGhs.toFixed(2)} (${profitUsd.toFixed(2)})
                          </span>
                        </td>

                        <td className="py-3.5 px-3 text-right">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                            <Check className="w-3 h-3" /> API Ready
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                {wholesaleTlds.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center py-10 text-slate-500">
                      No wholesale TLD pricing loaded. Click &quot;Refresh Wholesale Rates&quot; to fetch from DomainNameAPI.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: DOMAIN BROKERAGE REQUESTS */}
      {activeTab === 'brokerage' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <div className="flex items-center gap-2 text-indigo-400 text-xs font-bold uppercase tracking-wider mb-1">
                <Briefcase className="w-4 h-4" />
                <span>Third-Party Domain Acquisition Suite</span>
              </div>
              <h2 className="text-xl font-black text-white">
                Customer Domain Brokerage Deals &amp; Inquiries
              </h2>
              <p className="text-xs text-slate-400 mt-1 max-w-xl">
                When a desired domain is already taken by a third party, customers submit acquisition requests here. Our broker agents negotiate with current registrants and securely transfer domains via escrow.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={brokerSearch}
                  onChange={(e) => setBrokerSearch(e.target.value)}
                  placeholder="Filter inquiries..."
                  className="bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:border-indigo-500 outline-none w-56"
                />
              </div>
              <button
                onClick={loadBrokerInquiries}
                className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl transition-all"
                title="Refresh requests"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] text-slate-400 uppercase font-extrabold tracking-wider">
                  <th className="pb-3 px-3">Date / ID</th>
                  <th className="pb-3 px-3">Target Domain</th>
                  <th className="pb-3 px-3">Client Information</th>
                  <th className="pb-3 px-3">Budget &amp; Valuation</th>
                  <th className="pb-3 px-3">Urgency</th>
                  <th className="pb-3 px-3">Deal Status</th>
                  <th className="pb-3 px-3 text-right">Workflow Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-medium">
                {filteredInquiries.map((inq) => (
                  <tr key={inq.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-4 px-3 text-slate-400 font-mono text-[11px]">
                      <div>{new Date(inq.createdAt).toLocaleDateString()}</div>
                      <span className="text-[10px] text-slate-500">{inq.id}</span>
                    </td>

                    <td className="py-4 px-3">
                      <span className="font-black text-sm text-indigo-400 block">{inq.domain}</span>
                      <span className="text-[10px] text-slate-400">{inq.currentRegistrar || 'External Registrar'}</span>
                    </td>

                    <td className="py-4 px-3">
                      <div className="font-bold text-white">{inq.clientName}</div>
                      <div className="text-[11px] text-slate-400">{inq.clientEmail}</div>
                      {inq.clientPhone && <div className="text-[10px] text-slate-500">{inq.clientPhone}</div>}
                    </td>

                    <td className="py-4 px-3">
                      <div className="font-extrabold text-emerald-400 text-sm">
                        {inq.budgetCurrency} {inq.budgetAmount.toLocaleString()}
                      </div>
                      <span className="text-[10px] text-slate-400">Est. Val: ~${inq.estimatedValuationUsd}</span>
                    </td>

                    <td className="py-4 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          inq.urgency === 'urgent'
                            ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                            : inq.urgency === 'standard'
                            ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                            : 'bg-slate-700 text-slate-300'
                        }`}
                      >
                        {inq.urgency}
                      </span>
                    </td>

                    <td className="py-4 px-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase ${
                          inq.status === 'completed'
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                            : inq.status === 'in_negotiation'
                            ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                            : inq.status === 'escrow_funded'
                            ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40'
                            : inq.status === 'owner_contacted'
                            ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/40'
                            : 'bg-slate-800 text-slate-300 border border-slate-700'
                        }`}
                      >
                        {inq.status.replace('_', ' ')}
                      </span>
                    </td>

                    <td className="py-4 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <select
                          disabled={updatingBrokerId === inq.id}
                          value={inq.status}
                          onChange={(e) => handleUpdateBrokerStatus(inq.id, e.target.value as any)}
                          className="bg-slate-950 border border-slate-800 text-white rounded-lg px-2 py-1 text-xs outline-none focus:border-indigo-500 font-bold"
                        >
                          <option value="received">Received</option>
                          <option value="evaluating">Evaluating</option>
                          <option value="owner_contacted">Owner Contacted</option>
                          <option value="in_negotiation">In Negotiation</option>
                          <option value="escrow_funded">Escrow Funded</option>
                          <option value="transfer_ready">Transfer Ready</option>
                          <option value="completed">Completed</option>
                          <option value="unavailable">Unavailable</option>
                        </select>
                      </div>
                    </td>
                  </tr>
                ))}

                {filteredInquiries.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center py-12 text-slate-500">
                      No domain brokerage inquiries found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: LIVE AVAILABILITY TESTER */}
      {activeTab === 'tester' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-6">
          <div className="border-b border-slate-800 pb-4">
            <div className="flex items-center gap-2 text-indigo-400 text-xs font-bold uppercase tracking-wider mb-1">
              <Activity className="w-4 h-4" />
              <span>Diagnostic Console</span>
            </div>
            <h2 className="text-xl font-black text-white">
              Live Multi-Provider Availability &amp; DomainNameAPI Tester
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-xl">
              Type any domain name to run a live probe through our integrated layers: DomainNameAPI Reseller REST API, authoritative global RDAP, authoritative DNS (NS, SOA, A, AAAA, MX), and HTTP web probes.
            </p>
          </div>

          <form onSubmit={handleRunTester} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <input
                type="text"
                value={testerDomain}
                onChange={(e) => setTesterDomain(e.target.value)}
                placeholder="e.g., google.com or custombrandgh.com"
                className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500 font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={isTestingDomain}
              className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/30 disabled:opacity-50 transition-all shrink-0"
            >
              <RefreshCw className={`w-4 h-4 ${isTestingDomain ? 'animate-spin' : ''}`} />
              <span>{isTestingDomain ? 'Probing Registry...' : 'Test Availability'}</span>
            </button>
          </form>

          {testerResult && (
            <div className="p-6 rounded-2xl bg-slate-950 border border-slate-800 space-y-4 animate-in fade-in">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-base font-black text-white">{testerResult.domain}</span>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-black uppercase ${
                      testerResult.isAvailable
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                        : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                    }`}
                  >
                    {testerResult.isAvailable ? 'AVAILABLE FOR REGISTRATION' : 'TAKEN / ACTIVE REGISTRATION'}
                  </span>
                </div>
                <span className="text-xs font-mono text-slate-400">
                  Source: {testerResult.authoritativeSource || 'MULTI_LAYER_CHECK'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div className="p-3 bg-slate-900 border border-slate-800/80 rounded-xl space-y-1">
                  <span className="text-slate-400">Registrar Organization</span>
                  <div className="font-bold text-white">{testerResult.registrar || 'N/A'}</div>
                </div>
                <div className="p-3 bg-slate-900 border border-slate-800/80 rounded-xl space-y-1">
                  <span className="text-slate-400">Creation Date</span>
                  <div className="font-bold text-white">{testerResult.creationDate || 'N/A'}</div>
                </div>
                <div className="p-3 bg-slate-900 border border-slate-800/80 rounded-xl space-y-1">
                  <span className="text-slate-400">Expiration Date</span>
                  <div className="font-bold text-white">{testerResult.expirationDate || 'N/A'}</div>
                </div>
              </div>

              {testerResult.nameservers && testerResult.nameservers.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-xs font-bold text-slate-400">Active Nameservers:</span>
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono text-indigo-300">
                    {testerResult.nameservers.join(', ')}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <span className="text-xs font-bold text-slate-400">Raw Registry Payload:</span>
                <pre className="p-4 rounded-xl bg-slate-900 border border-slate-800 font-mono text-[11px] text-slate-300 overflow-x-auto max-h-56">
                  {JSON.stringify(testerResult, null, 2)}
                </pre>
              </div>
            </div>
          )}

          {/* Direct DomainNameAPI Reseller REST API Check */}
          <div className="p-6 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-4">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-black text-white">Direct DomainNameAPI Reseller Check Endpoint</h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                POST /api/domains/registrar-api/check
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Query the upstream DomainNameAPI reseller engine directly without secondary fallbacks to inspect the exact JSON response returned by their API.
            </p>

            <form onSubmit={handleDirectDnaCheck} className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={directDnaDomain}
                onChange={(e) => setDirectDnaDomain(e.target.value)}
                placeholder="e.g., celoxaghana.com or mynewstartup.online"
                className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
              />
              <button
                type="submit"
                disabled={isDirectChecking || !directDnaDomain.trim()}
                className="px-5 py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isDirectChecking ? 'animate-spin' : ''}`} />
                <span>Direct Check</span>
              </button>
            </form>

            {directDnaResult && (
              <div className="p-4 bg-slate-900 rounded-xl border border-slate-800 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-white">{directDnaResult.domain || directDnaDomain}</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                      directDnaResult.available
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                    }`}
                  >
                    {directDnaResult.available ? 'AVAILABLE' : 'TAKEN / REGISTERED'}
                  </span>
                </div>
                <pre className="p-3 bg-slate-950 rounded-lg font-mono text-[11px] text-slate-300 overflow-x-auto">
                  {JSON.stringify(directDnaResult, null, 2)}
                </pre>
              </div>
            )}
          </div>

          {/* Live Sandbox Domain Registration Provisioning Tester */}
          <div className="p-6 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-indigo-400" />
                <h3 className="text-sm font-black text-white">Simulate Live Domain Registration on DomainNameAPI</h3>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 uppercase">
                OT&amp;E Sandbox Gateway
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Test end-to-end domain registration and provisioning through DomainNameAPI. Generates authoritative EPP authorization keys, nameserver assignments, and order tracking IDs.
            </p>

            <form onSubmit={handleExecuteSandboxRegistration} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block text-slate-400 font-bold mb-1">Domain Name</label>
                <input
                  type="text"
                  value={testRegDomain}
                  onChange={(e) => setTestRegDomain(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-white font-mono outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1">Registration Period</label>
                <select
                  value={testRegYears}
                  onChange={(e) => setTestRegYears(Number(e.target.value))}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-white font-mono outline-none focus:border-indigo-500"
                >
                  {[1, 2, 3, 5, 10].map((yr) => (
                    <option key={yr} value={yr}>
                      {yr} Year{yr > 1 ? 's' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1">Customer / Contact Name</label>
                <input
                  type="text"
                  value={testRegName}
                  onChange={(e) => setTestRegName(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1">Customer Email</label>
                <input
                  type="email"
                  value={testRegEmail}
                  onChange={(e) => setTestRegEmail(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-slate-400 font-bold mb-1">Nameservers (Comma separated)</label>
                <input
                  type="text"
                  value={testRegNs}
                  onChange={(e) => setTestRegNs(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-white font-mono outline-none focus:border-indigo-500"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-1 flex items-end">
                <button
                  type="submit"
                  disabled={isSubmittingTestReg || !testRegDomain.trim()}
                  className="w-full py-2 px-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/30 disabled:opacity-50 transition-all"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSubmittingTestReg ? 'animate-spin' : ''}`} />
                  <span>Execute Order Call</span>
                </button>
              </div>
            </form>

            {testRegResult && (
              <div className="p-4 bg-slate-900 rounded-xl border border-slate-800 space-y-3 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-white font-bold">{testRegResult.domain || testRegDomain}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                        testRegResult.success
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                      }`}
                    >
                      {testRegResult.status || (testRegResult.success ? 'SUCCESS' : 'FAILED')}
                    </span>
                  </div>
                  {testRegResult.orderId && (
                    <span className="font-mono text-slate-400 text-[11px]">
                      Order Ref: <strong className="text-indigo-300">{testRegResult.orderId}</strong>
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 bg-slate-950 rounded-lg">
                    <span className="text-[10px] text-slate-500 uppercase font-bold block">EPP Auth Code</span>
                    <span className="font-mono text-indigo-400 font-bold">{testRegResult.authCode || '—'}</span>
                  </div>
                  <div className="p-3 bg-slate-950 rounded-lg">
                    <span className="text-[10px] text-slate-500 uppercase font-bold block">Registration Expiry</span>
                    <span className="font-mono text-slate-200">
                      {testRegResult.expiryDate ? new Date(testRegResult.expiryDate).toLocaleDateString() : '—'}
                    </span>
                  </div>
                  <div className="p-3 bg-slate-950 rounded-lg">
                    <span className="text-[10px] text-slate-500 uppercase font-bold block">Registrar Gateway</span>
                    <span className="font-mono text-emerald-400 font-bold">DomainNameAPI REST</span>
                  </div>
                </div>

                <pre className="p-3 bg-slate-950 rounded-lg font-mono text-[11px] text-slate-300 overflow-x-auto max-h-40">
                  {JSON.stringify(testRegResult, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
};
