import React, { useState, useEffect } from 'react';
import { 
  Globe, 
  Clock, 
  CheckCircle2, 
  AlertTriangle, 
  RefreshCw, 
  Key, 
  X, 
  ArrowRight, 
  ShieldCheck, 
  Server, 
  ExternalLink,
  HelpCircle
} from 'lucide-react';
import { DomainTransferRecord, DomainTransferStatus } from '../types';
import { domainTransferService } from '../services/domainTransferService';
import { formatCurrencyAmount } from '../utils/domainSearchEngine';

interface ClientInboundTransfersViewProps {
  onInitiateTransferClick?: () => void;
  userEmail?: string;
  userId?: string;
}

const STAGES: { key: DomainTransferStatus; label: string; description: string }[] = [
  { key: 'initiated', label: 'Order Submitted', description: 'Transfer request submitted and payment verified.' },
  { key: 'epp_submitted', label: 'EPP Verified', description: 'Authorization code verified with central registry.' },
  { key: 'awaiting_approval', label: 'Registrar Release', description: 'Awaiting 5-day release approval from previous registrar.' },
  { key: 'registry_processing', label: 'Registry Processing', description: 'Central registry finalizing DNS zone delegation.' },
  { key: 'completed', label: 'Completed', description: 'Domain successfully transferred with +1 Year extension.' },
];

export const ClientInboundTransfersView: React.FC<ClientInboundTransfersViewProps> = ({
  onInitiateTransferClick,
  userEmail,
  userId
}) => {
  const [transfers, setTransfers] = useState<DomainTransferRecord[]>([]);
  const [selectedTransfer, setSelectedTransfer] = useState<DomainTransferRecord | null>(null);
  const [isEditingAuthCode, setIsEditingAuthCode] = useState(false);
  const [newAuthCode, setNewAuthCode] = useState('');
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const loadTransfers = () => {
    const list = domainTransferService.getTransfersForUser(userId, userEmail);
    setTransfers(list);
    if (list.length > 0 && !selectedTransfer) {
      setSelectedTransfer(list[0]);
    }
  };

  useEffect(() => {
    loadTransfers();
  }, [userId, userEmail]);

  const handleUpdateAuthCode = (transferId: string) => {
    if (!newAuthCode.trim()) return;
    const ok = domainTransferService.updateTransferEppCode(transferId, newAuthCode.trim());
    if (ok) {
      setActionFeedback('EPP Authorization Code successfully updated and re-submitted to registry.');
      setIsEditingAuthCode(false);
      setNewAuthCode('');
      loadTransfers();
      setTimeout(() => setActionFeedback(null), 4000);
    }
  };

  const [pendingCancelId, setPendingCancelId] = useState<string | null>(null);

  const handleCancelTransfer = (transferId: string) => {
    if (pendingCancelId !== transferId) {
      setPendingCancelId(transferId);
      setActionFeedback('Click "Confirm Cancel Transfer" again to permanently cancel this inbound transfer.');
      setTimeout(() => setPendingCancelId((prev) => (prev === transferId ? null : prev)), 5000);
      return;
    }
    setPendingCancelId(null);
    domainTransferService.cancelTransfer(transferId, 'Cancelled by user from client dashboard.');
    setActionFeedback('Transfer has been cancelled.');
    loadTransfers();
    setTimeout(() => setActionFeedback(null), 4000);
  };

  const getStageIndex = (status: DomainTransferStatus): number => {
    switch (status) {
      case 'initiated': return 0;
      case 'epp_submitted': return 1;
      case 'awaiting_approval': return 2;
      case 'registry_processing': return 3;
      case 'completed': return 4;
      case 'failed':
      case 'cancelled': return -1;
      default: return 0;
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Globe className="w-5 h-5 text-blue-400" /> Inbound Domain Transfers
          </h2>
          <p className="text-xs text-slate-400">
            Track incoming domain transfers from external registrars, manage EPP authorization codes, and view real-time ICANN release stages.
          </p>
        </div>

        {onInitiateTransferClick && (
          <button
            onClick={onInitiateTransferClick}
            className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg transition-all flex items-center gap-2 shrink-0 self-start sm:self-auto"
          >
            Transfer Another Domain <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {actionFeedback && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionFeedback}</span>
        </div>
      )}

      {transfers.length === 0 ? (
        <div className="p-12 text-center bg-slate-950/60 border border-slate-800/80 rounded-3xl space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-500/10 text-blue-400 flex items-center justify-center mx-auto">
            <Globe className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-white">No Inbound Domain Transfers Active</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Transfer your domains to us to consolidate billing in Ghanaian Cedis (GH₵), enable free WHOIS privacy, and receive a free 1-year renewal extension.
            </p>
          </div>
          {onInitiateTransferClick && (
            <button
              onClick={onInitiateTransferClick}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl transition-all shadow-md inline-flex items-center gap-2"
            >
              Start Domain Transfer <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Transfers List */}
          <div className="space-y-3">
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Active Transfers ({transfers.length})</div>
            {transfers.map((item) => {
              const isSelected = selectedTransfer?.id === item.id;
              const isDone = item.status === 'completed';
              const isFailed = item.status === 'failed' || item.status === 'cancelled';

              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedTransfer(item)}
                  className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-blue-600/10 border-blue-500/50 shadow-md'
                      : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="font-bold text-sm text-white flex items-center gap-1.5">
                        <Globe className="w-4 h-4 text-blue-400" />
                        {item.domain}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        From: {item.previousRegistrar || 'External Registrar'}
                      </div>
                    </div>

                    <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full uppercase ${
                      isDone 
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                        : isFailed
                        ? 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                        : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                    }`}>
                      {item.status.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Initiated: {item.initiatedAt.split('T')[0]}
                    </span>
                    <span className="text-slate-300 font-semibold">
                      {formatCurrencyAmount(item.transferPriceGhs, 'GHS')}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Selected Transfer Details & ICANN Stage Tracker */}
          {selectedTransfer && (
            <div className="lg:col-span-2 p-6 bg-slate-950/80 border border-slate-800 rounded-3xl space-y-6">
              
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
                <div>
                  <div className="text-2xl font-black text-white">{selectedTransfer.domain}</div>
                  <div className="text-xs text-slate-400">
                    Order ID: <span className="font-mono text-cyan-400">{selectedTransfer.orderId}</span> • 
                    Previous Registrar: <span className="text-slate-200">{selectedTransfer.previousRegistrar || 'Unknown'}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {selectedTransfer.status !== 'completed' && selectedTransfer.status !== 'cancelled' && (
                    <button
                      onClick={() => handleCancelTransfer(selectedTransfer.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
                        pendingCancelId === selectedTransfer.id
                          ? 'bg-rose-600 text-white border-rose-500'
                          : 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border-rose-500/30'
                      }`}
                    >
                      {pendingCancelId === selectedTransfer.id ? 'Confirm Cancel Transfer' : 'Cancel Transfer'}
                    </button>
                  )}
                </div>
              </div>

              {/* ICANN 5-Stage Visual Progress Bar */}
              <div className="space-y-3">
                <div className="text-xs font-bold text-slate-300 uppercase tracking-wider">ICANN Transfer Lifecycle</div>
                
                <div className="relative pt-2">
                  <div className="grid grid-cols-5 gap-2">
                    {STAGES.map((stg, idx) => {
                      const currentIdx = getStageIndex(selectedTransfer.status);
                      const isCompleted = currentIdx > idx || selectedTransfer.status === 'completed';
                      const isCurrent = currentIdx === idx && selectedTransfer.status !== 'completed';

                      return (
                        <div key={stg.key} className="space-y-1.5 text-center">
                          <div className={`h-2 rounded-full transition-all ${
                            isCompleted 
                              ? 'bg-emerald-500' 
                              : isCurrent 
                              ? 'bg-blue-500 animate-pulse' 
                              : 'bg-slate-800'
                          }`} />
                          <div className={`text-[10px] font-bold ${
                            isCompleted ? 'text-emerald-400' : isCurrent ? 'text-blue-400' : 'text-slate-500'
                          }`}>
                            {stg.label}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="p-3 bg-slate-900/90 border border-slate-800 rounded-xl text-xs text-slate-300">
                  <strong className="text-white">Current Status:</strong> {selectedTransfer.statusMessage}
                </div>
              </div>

              {/* Transfer Details Card */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                
                <div className="p-3.5 bg-slate-900/70 border border-slate-800 rounded-xl space-y-1">
                  <div className="text-slate-400">DNS & Nameserver Handling</div>
                  <div className="font-bold text-white flex items-center gap-1">
                    <Server className="w-3.5 h-3.5 text-blue-400" />
                    {selectedTransfer.keepExistingNameservers ? 'Preserved (Zero-Downtime Guarantee)' : 'Switched to Anycast DNS'}
                  </div>
                </div>

                <div className="p-3.5 bg-slate-900/70 border border-slate-800 rounded-xl space-y-1">
                  <div className="text-slate-400">WHOIS Privacy Guard</div>
                  <div className="font-bold text-emerald-400 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    {selectedTransfer.whoisPrivacy ? 'Active (Free Forever)' : 'Disabled'}
                  </div>
                </div>

                <div className="p-3.5 bg-slate-900/70 border border-slate-800 rounded-xl space-y-1">
                  <div className="text-slate-400">Renewal Extension Added</div>
                  <div className="font-bold text-indigo-300">
                    +1 Full Year Automatic Extension
                  </div>
                </div>

                <div className="p-3.5 bg-slate-900/70 border border-slate-800 rounded-xl space-y-1">
                  <div className="text-slate-400">Estimated Completion</div>
                  <div className="font-bold text-white">
                    {selectedTransfer.estimatedCompletionDate?.split('T')[0] || 'Within 5 calendar days'}
                  </div>
                </div>

              </div>

              {/* EPP / Auth Code Management Box */}
              <div className="p-4 bg-slate-900 border border-slate-800 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Key className="w-4 h-4 text-amber-400" /> EPP / Transfer Authorization Key
                  </div>
                  
                  {selectedTransfer.status !== 'completed' && !isEditingAuthCode && (
                    <button
                      onClick={() => setIsEditingAuthCode(true)}
                      className="text-xs text-blue-400 hover:text-blue-300 font-semibold"
                    >
                      Update Auth Code
                    </button>
                  )}
                </div>

                {isEditingAuthCode ? (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newAuthCode}
                      onChange={(e) => setNewAuthCode(e.target.value)}
                      placeholder="Enter new EPP code..."
                      className="flex-1 px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      onClick={() => handleUpdateAuthCode(selectedTransfer.id)}
                      className="px-3 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl"
                    >
                      Save & Re-submit
                    </button>
                    <button
                      onClick={() => setIsEditingAuthCode(false)}
                      className="px-3 py-2 bg-slate-800 text-slate-400 hover:text-white rounded-xl text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="font-mono text-xs text-slate-300 bg-slate-950 px-3 py-2 rounded-xl border border-slate-800 flex items-center justify-between">
                    <span>{selectedTransfer.authCode.slice(0, 3)}•••••••••••••</span>
                    <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/30">
                      Encrypted & Queued
                    </span>
                  </div>
                )}
              </div>

              {/* Transfer Audit & Stage History */}
              {selectedTransfer.history && selectedTransfer.history.length > 0 && (
                <div className="space-y-2 text-xs">
                  <div className="font-bold text-slate-300">Transfer Timeline & Events</div>
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {selectedTransfer.history.map((h, i) => (
                      <div key={i} className="p-2.5 bg-slate-900/60 rounded-xl border border-slate-800/80 flex items-start justify-between gap-2">
                        <div className="space-y-0.5">
                          <div className="text-white font-semibold">{h.note}</div>
                          <div className="text-[10px] text-slate-500">By {h.actor}</div>
                        </div>
                        <div className="text-[10px] text-slate-400 shrink-0">
                          {h.timestamp.split('T')[0]} {h.timestamp.split('T')[1]?.slice(0, 5)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            </div>
          )}

        </div>
      )}

    </div>
  );
};
