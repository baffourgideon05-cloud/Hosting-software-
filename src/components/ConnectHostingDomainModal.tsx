import React, { useState, useEffect, useMemo } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Globe,
  Link2,
  Lock,
  Search,
  Server,
  ShieldCheck,
  X,
} from 'lucide-react';
import { HostingService, PaymentSubmission } from '../types';
import { systemDatabase } from '../services/systemDatabase';
import { commerceEngine } from '../services/commerceEngine';
import { serviceLifecycleEngine } from '../services/serviceLifecycleEngine';
import {
  DEFAULT_SYSTEM_NAMESERVERS,
  checkDomainPlatformAvailability,
  getCustomerDomainInventory,
  normalizeHostingDomainInput,
  resolveSystemNameservers,
} from '../utils/hostingDomainValidation';

interface ConnectHostingDomainModalProps {
  isOpen: boolean;
  service: HostingService | null;
  paymentSubmissions?: PaymentSubmission[];
  onClose: () => void;
  onConnected: (updatedService: HostingService, message: string) => void;
  onBuyNewDomain?: () => void;
}

export const ConnectHostingDomainModal: React.FC<ConnectHostingDomainModalProps> = ({
  isOpen,
  service,
  paymentSubmissions = [],
  onClose,
  onConnected,
  onBuyNewDomain,
}) => {
  const activeUser = systemDatabase.getCurrentUser();
  const domainInventory = useMemo(
    () =>
      getCustomerDomainInventory({
        userId: activeUser?.id,
        userEmail: activeUser?.email,
        orders: commerceEngine.getOrders(),
        paymentSubmissions,
      }),
    [activeUser?.id, activeUser?.email, paymentSubmissions, isOpen]
  );

  const [mode, setMode] = useState<'account' | 'external'>(
    domainInventory.verifiedDomains.length > 0 ? 'account' : 'external'
  );
  const [selectedVerifiedDomain, setSelectedVerifiedDomain] = useState<string>(
    domainInventory.verifiedDomains[0]?.domain || ''
  );
  const [externalDomainInput, setExternalDomainInput] = useState('');
  const [nameservers, setNameservers] = useState<string[]>([...DEFAULT_SYSTEM_NAMESERVERS]);
  const [nsConfirmed, setNsConfirmed] = useState(false);
  const [copiedNs, setCopiedNs] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    resolveSystemNameservers()
      .then((res) => {
        if (res.nameservers?.length >= 2) {
          setNameservers(res.nameservers);
        }
      })
      .catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setErrorText(null);
      setNsConfirmed(false);
      setExternalDomainInput('');
      if (domainInventory.verifiedDomains.length > 0) {
        setMode('account');
        setSelectedVerifiedDomain(domainInventory.verifiedDomains[0].domain);
      } else {
        setMode('external');
      }
    }
  }, [isOpen, domainInventory.verifiedDomains.length]);

  if (!isOpen || !service) return null;

  const handleCopyNs = (ns: string) => {
    try {
      navigator.clipboard.writeText(ns);
      setCopiedNs(ns);
      setTimeout(() => setCopiedNs(null), 2000);
    } catch {}
  };

  const handleConnect = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText(null);

    if (mode === 'account') {
      if (!selectedVerifiedDomain) {
        setErrorText('Select one of your verified paid domains or switch to external domain entry.');
        return;
      }
      const res = serviceLifecycleEngine.connectDomainToService(
        service.id,
        selectedVerifiedDomain,
        'existing_account',
        nameservers
      );
      if (!res.success || !res.service) {
        setErrorText(res.message);
        return;
      }
      onConnected(res.service, res.message);
      onClose();
      return;
    }

    const cleanExternal = normalizeHostingDomainInput(externalDomainInput);
    const check = checkDomainPlatformAvailability(cleanExternal, activeUser?.email);
    if (!check.validFormat) {
      setErrorText(check.reason || 'Enter a valid domain name (e.g. mycompany.com).');
      return;
    }
    if (check.isOwnedByAnotherCustomer) {
      setErrorText(
        `${check.normalized} is already registered to another account on this platform and cannot be attached.`
      );
      return;
    }
    if (check.isAttachedToActiveHosting) {
      setErrorText(`${check.normalized} is already connected to another active hosting account.`);
      return;
    }
    if (!nsConfirmed) {
      setErrorText(
        `Please confirm that you will update nameservers to ${nameservers.slice(0, 2).join(' and ')} at your registrar.`
      );
      return;
    }

    const res = serviceLifecycleEngine.connectDomainToService(
      service.id,
      check.normalized,
      check.isOwnedByCurrentUser ? 'existing_account' : 'existing_external',
      nameservers
    );
    if (!res.success || !res.service) {
      setErrorText(res.message);
      return;
    }
    onConnected(res.service, res.message);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 bg-gradient-to-r from-slate-900 to-indigo-950 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-300">
              <Link2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base tracking-tight">Connect Domain to Hosting</h3>
              <p className="text-xs text-slate-300">
                {service.name} ({service.planName})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleConnect} className="p-6 space-y-5 overflow-y-auto">
          {errorText && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-semibold flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
              <span>{errorText}</span>
            </div>
          )}

          {/* Mode Tabs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setMode('account');
                setErrorText(null);
              }}
              className={`p-3.5 rounded-2xl border text-left transition-all ${
                mode === 'account'
                  ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500 text-blue-950 dark:text-white shadow-sm'
                  : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  <span>My Verified Domains ({domainInventory.verifiedDomains.length})</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Only paid &amp; verified domains can be selected here.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('external');
                setErrorText(null);
              }}
              className={`p-3.5 rounded-2xl border text-left transition-all ${
                mode === 'external'
                  ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500 text-blue-950 dark:text-white shadow-sm'
                  : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-blue-500" />
                  <span>Use External Domain</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Enter an existing domain &amp; update its nameservers.
              </p>
            </button>
          </div>

          {mode === 'account' ? (
            <div className="space-y-3">
              {domainInventory.verifiedDomains.length > 0 ? (
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                    Select a Verified Account Domain
                  </label>
                  <select
                    value={selectedVerifiedDomain}
                    onChange={(e) => setSelectedVerifiedDomain(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {domainInventory.verifiedDomains.map((d) => (
                      <option key={d.id} value={d.domain}>
                        {d.domain} — Verified Active (Expires {d.expiryDate})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-center space-y-2">
                  <Globe className="w-7 h-7 mx-auto text-slate-400" />
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    No Verified Domains Ready to Attach
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Register a new domain or connect an external domain you already own.
                  </p>
                </div>
              )}

              {/* Separate Read-Only Payment Pending Domains Section */}
              {domainInventory.pendingPaymentDomains.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-800 dark:text-amber-300">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Payment Pending Domains (Not Selectable Until Paid)</span>
                  </div>
                  <div className="space-y-1.5">
                    {domainInventory.pendingPaymentDomains.map((pd) => (
                      <div
                        key={pd.domain}
                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-amber-200/80 dark:border-amber-900 text-[11px]"
                      >
                        <div className="flex items-center gap-2 font-mono font-bold text-slate-700 dark:text-slate-300">
                          <Lock className="w-3 h-3 text-amber-500 shrink-0" />
                          <span>{pd.domain}</span>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md font-bold text-[10px] ${
                            pd.paymentStatus === 'failed'
                              ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                              : 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {pd.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Existing Domain Name
                </label>
                <input
                  type="text"
                  value={externalDomainInput}
                  onChange={(e) => setExternalDomainInput(e.target.value)}
                  placeholder="e.g. mybusiness.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-200">
                  <Server className="w-4 h-4 text-blue-500" />
                  <span>Point your domain nameservers to:</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {nameservers.slice(0, 2).map((ns, idx) => (
                    <div
                      key={ns}
                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono"
                    >
                      <span className="truncate font-bold text-slate-800 dark:text-slate-200">
                        NS{idx + 1}: {ns}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyNs(ns)}
                        className="p-1 text-slate-400 hover:text-blue-600 transition-colors shrink-0"
                        title={`Copy ${ns}`}
                      >
                        {copiedNs === ns ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  ))}
                </div>
                <label className="flex items-start gap-2.5 pt-1 cursor-pointer text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={nsConfirmed}
                    onChange={(e) => setNsConfirmed(e.target.checked)}
                    className="mt-0.5 rounded text-blue-600 focus:ring-blue-500"
                  />
                  <span>
                    I understand Free AutoSSL and live website routing will activate once my registrar points to these nameservers.
                  </span>
                </label>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            {onBuyNewDomain ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onBuyNewDomain();
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Buy a New Domain Instead</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs shadow-md shadow-blue-600/20 flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Connect Domain Now</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
