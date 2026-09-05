import React, { useState } from 'react';
import { 
  Globe, 
  RefreshCw, 
  Key, 
  Copy, 
  Cpu, 
  UserCheck, 
  ShieldCheck, 
  CheckCircle2, 
  X, 
  AlertTriangle,
  Server,
  Layers,
  Search,
  ExternalLink,
  ChevronRight,
  Sliders,
  Check,
  Coins
} from 'lucide-react';
import { RegisteredDomain, Currency } from '../types';
import { INITIAL_REGISTERED_DOMAINS } from '../data/mockRegisteredDomains';
import { formatCurrencyAmount } from '../utils/domainSearchEngine';
import { AdminTldPricingManager } from './AdminTldPricingManager';

interface AdminDomainInfrastructureHubProps {
  domains?: RegisteredDomain[];
  setDomains?: React.Dispatch<React.SetStateAction<RegisteredDomain[]>>;
  currency?: Currency;
  onBack?: () => void;
}

export const AdminDomainInfrastructureHub: React.FC<AdminDomainInfrastructureHubProps> = ({
  domains: initialDomains,
  setDomains: setParentDomains,
  currency = 'GHS',
  onBack
}) => {
  const [infrastructureView, setInfrastructureView] = useState<'domains' | 'tld_pricing'>('domains');
  const allDomains = initialDomains && initialDomains.length > 0 ? initialDomains : INITIAL_REGISTERED_DOMAINS;
  const [domainList, setDomainList] = useState<RegisteredDomain[]>(allDomains);
  const [selectedDomainId, setSelectedDomainId] = useState<string>(allDomains[0]?.id || '');
  const [searchTerm, setSearchTerm] = useState('');
  const [showAuthCode, setShowAuthCode] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'info' | 'error'; message: string } | null>(null);
  const [showReassignModal, setShowReassignModal] = useState(false);
  const [reassignEmail, setReassignEmail] = useState('');
  const [reassignName, setReassignName] = useState('');

  const selectedDomain = domainList.find((d) => d.id === selectedDomainId) || domainList[0];

  // Force Sync Registrar API
  const handleForceSyncRegistrar = () => {
    if (!selectedDomain) return;
    setIsSyncing(true);
    setFeedback({
      type: 'info',
      message: `Establishing TLS handshake with ${selectedDomain.registrarProvider || 'ResellerClub'} EPP gateway...`
    });

    setTimeout(() => {
      setIsSyncing(false);
      const now = new Date().toISOString().replace('T', ' ').substring(0, 16) + ' UTC';
      setDomainList((prev) =>
        prev.map((d) => (d.id === selectedDomain.id ? { ...d, lastSyncDate: now } : d))
      );
      if (setParentDomains) {
        setParentDomains((prev) =>
          prev.map((d) => (d.id === selectedDomain.id ? { ...d, lastSyncDate: now } : d))
        );
      }
      setFeedback({
        type: 'success',
        message: `EPP sync completed for ${selectedDomain.domain}. Registry authoritative status: ACTIVE / OK.`
      });
    }, 1200);
  };

  // Retry Provisioning Hook
  const handleRetryProvisioning = () => {
    if (!selectedDomain) return;
    setFeedback({
      type: 'info',
      message: `Triggering automated provisioning webhook for ${selectedDomain.domain} with registrar backend...`
    });
    setTimeout(() => {
      setFeedback({
        type: 'success',
        message: `Provisioning hook successfully acknowledged by ${selectedDomain.registrarProvider || 'ResellerClub'}. DNS delegations verified.`
      });
    }, 900);
  };

  // Reassign Domain to Another Customer
  const handleReassignCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDomain || !reassignEmail) return;

    setDomainList((prev) =>
      prev.map((d) => {
        if (d.id === selectedDomain.id) {
          return {
            ...d,
            customerEmail: reassignEmail,
            customerName: reassignName || 'Reassigned Customer',
            contactInfo: {
              ...(d.contactInfo || { country: 'Ghana (GH)', organization: 'Celoxa Customer' }),
              registrantEmail: reassignEmail,
              registrantName: reassignName || 'Reassigned Customer',
              registrantPhone: d.contactInfo?.registrantPhone || '+233 24 000 0000',
              organization: d.contactInfo?.organization || 'Celoxa Customer',
              country: d.contactInfo?.country || 'Ghana (GH)'
            }
          };
        }
        return d;
      })
    );

    if (setParentDomains) {
      setParentDomains((prev) =>
        prev.map((d) => (d.id === selectedDomain.id ? { ...d, customerEmail: reassignEmail, customerName: reassignName || 'Reassigned Customer' } : d))
      );
    }

    setShowReassignModal(false);
    setFeedback({
      type: 'success',
      message: `Domain ${selectedDomain.domain} successfully reassigned to ${reassignEmail}.`
    });
  };

  // Filter domains
  const filteredDomains = domainList.filter((d) =>
    d.domain.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (d.customerName && d.customerName.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (d.customerEmail && d.customerEmail.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      
      {/* HEADER BAR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-black uppercase tracking-wider flex items-center gap-1.5 border border-amber-500/20">
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin Domain Infrastructure
            </span>
            <span className="text-xs text-slate-400 font-bold">•</span>
            <span className="text-xs text-slate-500 font-semibold">Total Registered Domains ({domainList.length})</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            Registrar APIs & Domain Infrastructure
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Inspect registrar provider APIs, provisioning states, EPP transfer authorization keys, and technical authoritative DNS logs.
          </p>
        </div>

        {onBack && (
          <button
            onClick={onBack}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 transition-all self-start sm:self-auto"
          >
            Back to Staff Portal
          </button>
        )}
      </div>

      {/* FEEDBACK TOAST */}
      {feedback && (
        <div className={`p-4 rounded-2xl text-xs font-bold flex items-center justify-between border animate-in fade-in ${
          feedback.type === 'success' 
            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' 
            : feedback.type === 'error'
            ? 'bg-rose-500/10 border-rose-500/30 text-rose-400'
            : 'bg-blue-500/10 border-blue-500/30 text-blue-400'
        }`}>
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : feedback.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            ) : (
              <RefreshCw className="w-4 h-4 shrink-0 animate-spin" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-white ml-3">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* SUB-VIEW SWITCHER */}
      <div className="flex items-center gap-2 p-1.5 bg-slate-100 dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-fit">
        <button
          onClick={() => setInfrastructureView('domains')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 ${
            infrastructureView === 'domains'
              ? 'bg-amber-600 text-white shadow-md shadow-amber-600/20'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Globe className="w-4 h-4" />
          <span>Registered Domains & EPP</span>
        </button>

        <button
          onClick={() => setInfrastructureView('tld_pricing')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 ${
            infrastructureView === 'tld_pricing'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Coins className="w-4 h-4 text-emerald-400" />
          <span>TLD Extensions, Pricing & Taxes (GH₵)</span>
          <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-emerald-500/20 text-emerald-300">
            GH₵
          </span>
        </button>
      </div>

      {infrastructureView === 'tld_pricing' ? (
        <AdminTldPricingManager 
          currency={currency} 
          onBack={() => setInfrastructureView('domains')} 
        />
      ) : (
        <>
          {/* TWO-COLUMN WORKBENCH */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* LEFT COLUMN: DOMAIN DIRECTORY */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 shadow-xl space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                Registered Domains ({filteredDomains.length})
              </span>
              <span className="text-[10px] font-mono text-emerald-400 font-bold">
                Live Registrar Index
              </span>
            </div>

            {/* Search filter */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search domain or owner..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            {/* Domain list */}
            <div className="space-y-1.5 max-h-[520px] overflow-y-auto pr-1">
              {filteredDomains.map((dom) => {
                const isSelected = selectedDomain?.id === dom.id;
                return (
                  <button
                    key={dom.id}
                    onClick={() => {
                      setSelectedDomainId(dom.id);
                      setShowAuthCode(false);
                    }}
                    className={`w-full text-left p-3 rounded-2xl transition-all border ${
                      isSelected
                        ? 'bg-indigo-600/20 border-indigo-500 shadow-md shadow-indigo-600/20'
                        : 'bg-slate-950/60 border-slate-800/80 hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className={`font-black text-xs truncate ${isSelected ? 'text-indigo-300' : 'text-slate-200'}`}>
                        {dom.domain}
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                        dom.status === 'active' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                      }`}>
                        {dom.status}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium">
                      <span>Owner: {dom.customerName || 'Gideon Baffour'}</span>
                      <span className="font-mono text-slate-300">{dom.registrarProvider || 'ResellerClub'}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* REGISTRAR HEALTH SNAPSHOT */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl text-white space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Server className="w-4 h-4 text-emerald-400" /> Registrar Connectivity
              </span>
              <span className="text-[10px] font-mono text-emerald-400 font-bold">100% OPERATIONAL</span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400 text-[11px]">Primary EPP Gateway:</span>
                <span className="font-mono text-emerald-400 font-bold">ResellerClub (REST/XML)</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400 text-[11px]">DNSSEC Signing:</span>
                <span className="font-mono text-emerald-400 font-bold">Automated (Algorithm 13)</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400 text-[11px]">Registry Lock Engine:</span>
                <span className="font-mono text-emerald-400 font-bold">Enabled</span>
              </div>
            </div>
          </div>

        </div>

        {/* RIGHT COLUMN: TECHNICAL REGISTRAR MATRIX & ACTIONS */}
        <div className="lg:col-span-8 space-y-6">
          {selectedDomain ? (
            <div className="space-y-6 animate-in fade-in">
              
              {/* MAIN REGISTRAR CARD */}
              <div className="bg-slate-950 text-white rounded-3xl border border-slate-800 p-6 shadow-2xl space-y-6">
                
                {/* Header with status and Sync */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
                  <div>
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-black uppercase">
                        Registrar Infrastructure (Admin Only)
                      </span>
                      <span className="text-slate-500">•</span>
                      <span className="text-xs font-mono text-slate-400">
                        Owner: {selectedDomain.customerName || 'Gideon Baffour'} ({selectedDomain.customerEmail || 'baffourgideon05@gmail.com'})
                      </span>
                    </div>

                    <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight flex items-center gap-3">
                      <span>{selectedDomain.domain}</span>
                      <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-950 px-2.5 py-1 rounded-lg border border-emerald-800">
                        STATUS: ACTIVE
                      </span>
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleForceSyncRegistrar}
                      disabled={isSyncing}
                      className="px-4 py-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-black text-xs rounded-xl shadow flex items-center gap-2 transition-all"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                      <span>{isSyncing ? 'Syncing...' : 'Sync Registrar API'}</span>
                    </button>

                    <a
                      href={`https://${selectedDomain.domain}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 flex items-center gap-1.5"
                    >
                      <span>Visit Site</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>

                {/* Infrastructure Matrix */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800">
                    <div className="text-[10px] text-slate-400 font-bold uppercase">Registrar Provider</div>
                    <div className="font-bold text-amber-400 mt-1 capitalize text-sm">
                      {selectedDomain.registrarProvider || 'ResellerClub'}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800">
                    <div className="text-[10px] text-slate-400 font-bold uppercase">Registrar Account</div>
                    <div className="font-bold text-white mt-1 text-sm">
                      {selectedDomain.registrarAccount || 'Reseller Account #01'}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800">
                    <div className="text-[10px] text-slate-400 font-bold uppercase">Provider Domain ID</div>
                    <div className="font-mono font-bold text-slate-300 mt-1 text-sm">
                      {selectedDomain.providerDomainId || 'RC-DOM-772910'}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800">
                    <div className="text-[10px] text-slate-400 font-bold uppercase">Last Synchronization</div>
                    <div className="font-mono font-bold text-emerald-400 mt-1 text-sm">
                      {selectedDomain.lastSyncDate || '2026-08-19 14:20 UTC'}
                    </div>
                  </div>
                </div>

                {/* EPP / Transfer Authorization Key (Admin Only) */}
                <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                      <Key className="w-3.5 h-3.5" /> Transfer Authorization (EPP) Code
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">Strictly Internal Access</span>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs">
                    {showAuthCode ? (
                      <span className="text-amber-300 font-bold tracking-wider">{selectedDomain.authCode || 'EPP-v1k4-9982-xZ9'}</span>
                    ) : (
                      <span className="text-slate-500 font-bold tracking-widest">••••••••••••••••••••••••</span>
                    )}

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAuthCode(!showAuthCode)}
                        className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-300 transition-all"
                      >
                        {showAuthCode ? 'Hide' : 'Reveal'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(selectedDomain.authCode || 'EPP-v1k4-9982-xZ9');
                          setFeedback({ type: 'success', message: 'EPP Code copied to clipboard.' });
                        }}
                        className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-300 flex items-center gap-1 transition-all"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Nameserver Technical Audit */}
                <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2.5">
                  <div className="text-xs font-bold text-slate-300 flex items-center justify-between">
                    <span>Authoritative Delegation Audit</span>
                    <span className="text-[10px] font-mono text-slate-400">
                      Updated By: {selectedDomain.nameserverUpdatedBy || 'System'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-xs">
                    {(selectedDomain.nameservers || ['ns1.apexdomain.com', 'ns2.apexdomain.com', 'ns3.apexdomain.com']).map((ns, idx) => (
                      <div key={idx} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center gap-2">
                        <span className="text-amber-400 font-bold">NS{idx + 1}:</span>
                        <span className="text-slate-200">{ns}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Diagnostic Action Bar */}
                <div className="flex flex-wrap gap-2.5 pt-3 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={handleRetryProvisioning}
                    className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-2 transition-all"
                  >
                    <Cpu className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Retry Provisioning Hook</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setReassignEmail(selectedDomain.customerEmail || '');
                      setReassignName(selectedDomain.customerName || '');
                      setShowReassignModal(true);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-2 transition-all"
                  >
                    <UserCheck className="w-3.5 h-3.5 text-blue-400" />
                    <span>Move to Another Customer</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setFeedback({
                        type: 'success',
                        message: `DNS cache flushed across all Anycast edge nodes for ${selectedDomain.domain}.`
                      });
                    }}
                    className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-2 transition-all"
                  >
                    <Layers className="w-3.5 h-3.5 text-purple-400" />
                    <span>Flush Anycast DNS Cache</span>
                  </button>
                </div>

              </div>

            </div>
          ) : (
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center text-slate-400">
              <Globe className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <p className="font-bold">No domain selected</p>
              <p className="text-xs mt-1">Select a domain from the left list to inspect technical registrar infrastructure.</p>
            </div>
          )}
        </div>

      </div>

      {/* REASSIGN MODAL */}
      {showReassignModal && selectedDomain && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-slate-900 w-full max-w-md rounded-3xl shadow-2xl border border-slate-800 overflow-hidden text-white">
            <div className="p-5 bg-slate-950 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-blue-400" />
                <h3 className="font-black text-sm">Move Domain to Another Customer</h3>
              </div>
              <button onClick={() => setShowReassignModal(false)} className="p-1 rounded-lg text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleReassignCustomer} className="p-6 space-y-4">
              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-xs">
                <span className="text-slate-400">Target Domain: </span>
                <strong className="text-white font-mono">{selectedDomain.domain}</strong>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300">New Customer Full Name</label>
                <input
                  type="text"
                  required
                  value={reassignName}
                  onChange={(e) => setReassignName(e.target.value)}
                  placeholder="e.g. Kwame Mensah"
                  className="w-full mt-1.5 p-3 rounded-xl border border-slate-700 bg-slate-950 text-xs text-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300">New Customer Email Address</label>
                <input
                  type="email"
                  required
                  value={reassignEmail}
                  onChange={(e) => setReassignEmail(e.target.value)}
                  placeholder="e.g. kwame@celoxaghana.online"
                  className="w-full mt-1.5 p-3 rounded-xl border border-slate-700 bg-slate-950 text-xs text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowReassignModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-black rounded-xl shadow-lg shadow-blue-600/30"
                >
                  Transfer Ownership
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
        </>
      )}

    </div>
  );
};
