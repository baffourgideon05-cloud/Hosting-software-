import React, { useState } from 'react';
import { 
  Server, 
  Lock, 
  RefreshCw, 
  ShieldCheck, 
  Check, 
  ExternalLink, 
  Globe, 
  Layers, 
  HelpCircle, 
  CheckCircle2, 
  Receipt, 
  UserCheck, 
  Zap, 
  Activity, 
  ArrowUpRight, 
  X,
  Clock,
  Copy
} from 'lucide-react';
import { 
  RegisteredDomain, 
  Currency, 
  PaystackConfig,
  PaymentSubmission 
} from '../types';
import { formatCurrencyAmount } from '../utils/domainSearchEngine';
import { PaystackCheckoutModal } from './PaystackCheckoutModal';
import { systemDatabase } from '../services/systemDatabase';
import { commerceEngine } from '../services/commerceEngine';
import { DEFAULT_SYSTEM_NAMESERVERS, getCustomerDomainInventory } from '../utils/hostingDomainValidation';

interface DomainManagementHubProps {
  domains: RegisteredDomain[];
  setDomains: React.Dispatch<React.SetStateAction<RegisteredDomain[]>>;
  paymentSubmissions?: PaymentSubmission[];
  currency?: Currency;
  onNavigateToHosting?: (domainName?: string) => void;
  onOpenSupportTicket?: (domainName?: string) => void;
}

export const DomainManagementHub: React.FC<DomainManagementHubProps> = ({ 
  domains, 
  setDomains,
  paymentSubmissions = [],
  currency = 'GHS',
  onNavigateToHosting,
  onOpenSupportTicket
}) => {
  const [selectedDomainId, setSelectedDomainId] = useState<string>(domains[0]?.id || '');
  const [copiedNs, setCopiedNs] = useState<string | null>(null);
  
  // Modals
  const [showRenewModal, setShowRenewModal] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [isSavingNs, setIsSavingNs] = useState(false);
  const [nsSaveSuccess, setNsSaveSuccess] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  // Selected Domain Object
  const selectedDomain = domains.find((d) => d.id === selectedDomainId) || domains[0];

  // Nameserver Edit State
  const [nsMode, setNsMode] = useState<'system_default' | 'custom'>(
    selectedDomain?.nameserverMode || 'system_default'
  );
  const [ns1, setNs1] = useState(selectedDomain?.customNameservers?.[0] || selectedDomain?.nameservers?.[0] || DEFAULT_SYSTEM_NAMESERVERS[0]);
  const [ns2, setNs2] = useState(selectedDomain?.customNameservers?.[1] || selectedDomain?.nameservers?.[1] || DEFAULT_SYSTEM_NAMESERVERS[1]);
  const [ns3, setNs3] = useState(selectedDomain?.customNameservers?.[2] || '');
  const [ns4, setNs4] = useState(selectedDomain?.customNameservers?.[3] || '');

  const activeUser = systemDatabase.getCurrentUser();
  const domainInventory = getCustomerDomainInventory({
    userId: activeUser?.id,
    userEmail: activeUser?.email,
    orders: commerceEngine.getOrders(),
    paymentSubmissions,
  });

  const handleCopyNs = (ns: string) => {
    try {
      navigator.clipboard.writeText(ns);
      setCopiedNs(ns);
      setTimeout(() => setCopiedNs(null), 2000);
    } catch {}
  };

  // Contact Info State
  const [contactName, setContactName] = useState(selectedDomain?.contactInfo?.registrantName || selectedDomain?.customerName || activeUser?.fullName || '');
  const [contactEmail, setContactEmail] = useState(selectedDomain?.contactInfo?.registrantEmail || selectedDomain?.customerEmail || activeUser?.email || '');
  const [contactPhone, setContactPhone] = useState(selectedDomain?.contactInfo?.registrantPhone || activeUser?.phone || '');
  const [contactOrg, setContactOrg] = useState(selectedDomain?.contactInfo?.organization || activeUser?.companyName || 'Celoxa Ghana');
  const [contactCountry, setContactCountry] = useState(selectedDomain?.contactInfo?.country || activeUser?.country || 'Ghana (GH)');

  // Sync state with selected domain switch
  const handleSelectDomain = (dom: RegisteredDomain) => {
    setSelectedDomainId(dom.id);
    setNsMode(dom.nameserverMode || 'system_default');
    setNs1(dom.customNameservers?.[0] || dom.nameservers?.[0] || DEFAULT_SYSTEM_NAMESERVERS[0]);
    setNs2(dom.customNameservers?.[1] || dom.nameservers?.[1] || DEFAULT_SYSTEM_NAMESERVERS[1]);
    setNs3(dom.customNameservers?.[2] || '');
    setNs4(dom.customNameservers?.[3] || '');
    setContactName(dom.contactInfo?.registrantName || dom.customerName || activeUser?.fullName || '');
    setContactEmail(dom.contactInfo?.registrantEmail || dom.customerEmail || activeUser?.email || '');
    setContactPhone(dom.contactInfo?.registrantPhone || activeUser?.phone || '');
    setContactOrg(dom.contactInfo?.organization || activeUser?.companyName || 'Celoxa Ghana');
    setContactCountry(dom.contactInfo?.country || activeUser?.country || 'Ghana (GH)');
    setSaveFeedback(null);
  };

  // Pricing format helper
  const regPrice = selectedDomain?.registrationPrice || 120;
  const renPrice = selectedDomain?.renewalPrice || 120;
  const curr = selectedDomain?.currency || currency || 'GHS';

  // Toggle Auto-Renew
  const handleToggleAutoRenew = (id: string) => {
    setDomains((prev) =>
      prev.map((d) => {
        if (d.id === id) {
          const nextVal = !d.autoRenew;
          const newActivity = [
            ...(d.activityTimeline || []),
            {
              id: `act-${Date.now()}`,
              title: `Auto-Renewal ${nextVal ? 'Enabled' : 'Disabled'}`,
              description: `Automatic renewal was turned ${nextVal ? 'ON' : 'OFF'} by customer.`,
              date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
              type: 'renewal' as const
            }
          ];
          return { ...d, autoRenew: nextVal, activityTimeline: newActivity };
        }
        return d;
      })
    );
    setSaveFeedback('Auto-renewal preference updated successfully.');
    setTimeout(() => setSaveFeedback(null), 3000);
  };

  // Save Nameserver Configuration
  const handleSaveNameservers = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDomain) return;

    let targetNameservers: string[] = [];
    if (nsMode === 'system_default') {
      targetNameservers = [...DEFAULT_SYSTEM_NAMESERVERS];
    } else {
      targetNameservers = [ns1.trim(), ns2.trim(), ns3.trim(), ns4.trim()].filter(Boolean);
      if (targetNameservers.length < 2) {
        setSaveFeedback('Please provide at least 2 valid nameservers (NS1 and NS2).');
        return;
      }
    }

    setIsSavingNs(true);
    const todayStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

    setTimeout(() => {
      setDomains((prev) =>
        prev.map((d) => {
          if (d.id === selectedDomain.id) {
            const newActivity = [
              ...(d.activityTimeline || []),
              {
                id: `act-${Date.now()}`,
                title: nsMode === 'system_default' ? 'Default Nameservers Configured' : 'Custom Nameservers Saved',
                description: `Nameservers updated to: ${targetNameservers.join(', ')}`,
                date: todayStr,
                type: 'nameserver' as const
              }
            ];
            return {
              ...d,
              nameserverMode: nsMode,
              nameservers: targetNameservers,
              customNameservers: [ns1, ns2, ns3, ns4],
              nameserverUpdatedDate: todayStr,
              nameserverUpdatedBy: 'Customer',
              activityTimeline: newActivity
            };
          }
          return d;
        })
      );

      // Transmit Client Nameservers to Admin Reception Store & Persistent Ownership Record
      const curUser = systemDatabase.getCurrentUser();
      systemDatabase.submitClientNameserverRequest({
        domain: selectedDomain.domain,
        domainId: selectedDomain.id,
        customerId: curUser?.id,
        customerName: curUser?.fullName || selectedDomain.customerName,
        customerEmail: curUser?.email || selectedDomain.customerEmail,
        companyName: curUser?.companyName,
        nameserverMode: nsMode,
        submittedNameservers: targetNameservers,
        previousNameservers: selectedDomain.nameservers,
        source: 'domain_manager',
        status: 'pending_review',
        adminNotes: nsMode === 'custom'
          ? `Client configured custom authoritative nameservers: ${targetNameservers.join(', ')}`
          : 'Client selected default Anycast cluster nameservers',
      });

      // Update Domain Ownership record in database
      const existingRecord = systemDatabase.findDomainOwnership(selectedDomain.domain);
      if (existingRecord) {
        systemDatabase.saveDomainOwnership({
          ...existingRecord,
          nameservers: targetNameservers,
        });
      }

      setIsSavingNs(false);
      setNsSaveSuccess(true);
      setSaveFeedback(`Nameserver changes saved for ${selectedDomain.domain}. Active: ${targetNameservers.join(', ')}`);
      setTimeout(() => {
        setNsSaveSuccess(false);
        setSaveFeedback(null);
      }, 5000);
    }, 400);
  };

  // Save Contact Information
  const handleSaveContactInfo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDomain) return;

    setDomains((prev) =>
      prev.map((d) => {
        if (d.id === selectedDomain.id) {
          return {
            ...d,
            contactInfo: {
              registrantName: contactName,
              registrantEmail: contactEmail,
              registrantPhone: contactPhone,
              organization: contactOrg,
              country: contactCountry
            }
          };
        }
        return d;
      })
    );

    setShowContactModal(false);
    setSaveFeedback('Domain contact details saved successfully.');
    setTimeout(() => setSaveFeedback(null), 3000);
  };

  // Paystack Config for Renewal (sourced dynamically from system payment settings)
  const paystackConfig: PaystackConfig = systemDatabase.getPaymentSettings().paystack;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      
      {/* TOP HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5" />
              Domain Management
            </span>
            <span className="text-xs text-slate-400 font-bold">•</span>
            <span className="text-xs text-slate-500 font-semibold">Registered Domains ({domains.length})</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            My Registered Domains
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Manage your domain registration, renewal status, nameservers, DNS routing, and contact records.
          </p>
        </div>
      </div>

      {/* FEEDBACK TOAST */}
      {saveFeedback && (
        <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800/80 rounded-2xl text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{saveFeedback}</span>
          </div>
          <button onClick={() => setSaveFeedback(null)} className="text-emerald-600 hover:text-emerald-800">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* MAIN TWO-COLUMN CONTAINER */}
      {domains.length > 0 && selectedDomain ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* LEFT SIDEBAR: DOMAIN SELECTOR */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between px-2 pb-1">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                  Select Domain ({domains.length})
                </span>
                <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                  Active Services
                </span>
              </div>

              <div className="space-y-1.5">
                {domains.map((dom) => {
                  const isSelected = selectedDomain.id === dom.id;
                  return (
                    <button
                      key={dom.id}
                      onClick={() => handleSelectDomain(dom)}
                      className={`w-full text-left p-3.5 rounded-2xl transition-all border ${
                        isSelected
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 dark:border-emerald-600 shadow-md shadow-emerald-600/10'
                          : 'bg-slate-50/50 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className={`font-black text-sm truncate ${isSelected ? 'text-emerald-950 dark:text-white' : 'text-slate-800 dark:text-slate-200'}`}>
                          {dom.domain}
                        </span>
                        <span className={`w-2 h-2 rounded-full ${dom.status === 'active' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                        <span>Expires: {dom.expiryDate}</span>
                        <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                          {formatCurrencyAmount(dom.renewalPrice || 120, dom.currency || currency)}/yr
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* QUICK STATS WIDGET */}
            <div className="bg-gradient-to-br from-slate-900 to-slate-950 text-white rounded-3xl p-5 border border-slate-800 shadow-lg space-y-3">
              <div className="flex items-center justify-between text-xs border-b border-slate-800 pb-2">
                <span className="font-bold text-slate-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" /> Ownership Protection
                </span>
                <span className="text-[10px] font-mono text-emerald-400 font-bold">100% SECURE</span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">WHOIS Privacy</div>
                  <div className="font-black text-emerald-400 mt-0.5 flex items-center gap-1">
                    <Check className="w-3 h-3" /> Enabled
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Registry Lock</div>
                  <div className="font-black text-emerald-400 mt-0.5 flex items-center gap-1">
                    <Lock className="w-3 h-3" /> Active
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-slate-400 leading-relaxed">
                Your domain registration is guarded with ICANN WHOIS data redaction and automated transfer protection.
              </p>
            </div>

            {/* SEPARATE READ-ONLY PAYMENT PENDING DOMAINS PANEL */}
            {domainInventory.pendingPaymentDomains.length > 0 && (
              <div className="bg-amber-50 dark:bg-amber-950/30 rounded-3xl border border-amber-200 dark:border-amber-800/70 p-4 shadow-sm space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase tracking-wider text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Payment Pending ({domainInventory.pendingPaymentDomains.length})</span>
                  </span>
                </div>
                <p className="text-[11px] text-amber-800/90 dark:text-amber-200/80">
                  These domain orders are not selectable or active until payment verification completes.
                </p>
                <div className="space-y-1.5">
                  {domainInventory.pendingPaymentDomains.map((pd) => (
                    <div
                      key={pd.domain}
                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/70 text-[11px]"
                    >
                      <div className="flex items-center gap-1.5 font-mono font-bold text-slate-700 dark:text-slate-300 truncate">
                        <Lock className="w-3 h-3 text-amber-500 shrink-0" />
                        <span className="truncate">{pd.domain}</span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md font-bold text-[10px] shrink-0 ${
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

          {/* RIGHT COLUMN: DETAILED DOMAIN MANAGEMENT CONTENT */}
          <div className="lg:col-span-8 space-y-6">

            {/* SECTION 1: DOMAIN OVERVIEW CARD */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-5">
              
              {/* Title & Status */}
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-xs font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      {selectedDomain.status === 'active' ? 'Active' : 'Expiring Soon'}
                    </span>
                    <span className="text-xs text-slate-400">•</span>
                    <span className="text-xs font-mono text-slate-500 font-bold">
                      Service ID: {selectedDomain.serviceId || `#DOM-${selectedDomain.id.slice(-5)}`}
                    </span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                    {selectedDomain.domain}
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={`https://${selectedDomain.domain}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-all"
                  >
                    <Globe className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Visit Website</span>
                    <ExternalLink className="w-3 h-3 opacity-60" />
                  </a>
                </div>
              </div>

              {/* Clean Specification Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Registration Date</div>
                  <div className="font-bold text-slate-800 dark:text-slate-200 mt-1">{selectedDomain.registeredDate}</div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Expiry Date</div>
                  <div className="font-bold text-slate-800 dark:text-slate-200 mt-1">{selectedDomain.expiryDate}</div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Domain &amp; AutoSSL Status</div>
                  <div className="font-bold text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-1.5 flex-wrap">
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Active
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                      {selectedDomain.freeSslStatus === 'pending_dns' ? 'AutoSSL: Pending DNS' : 'Free AutoSSL'}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Auto-Renewal</div>
                  <div className="font-bold text-slate-800 dark:text-slate-200 mt-1 flex items-center justify-between">
                    <span>{selectedDomain.autoRenew ? 'ON' : 'OFF'}</span>
                    <button
                      onClick={() => handleToggleAutoRenew(selectedDomain.id)}
                      className="text-[10px] text-emerald-600 dark:text-emerald-400 hover:underline font-bold"
                    >
                      Toggle
                    </button>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Registrar</div>
                  <div className="font-bold text-slate-800 dark:text-slate-200 mt-1">
                    Managed by System
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Billing Cycle</div>
                  <div className="font-bold text-slate-800 dark:text-slate-200 mt-1">{selectedDomain.billingCycle || '1 Year'}</div>
                </div>

                <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50">
                  <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold uppercase">Domain Price</div>
                  <div className="font-mono font-black text-emerald-800 dark:text-emerald-300 mt-1">
                    {formatCurrencyAmount(regPrice, curr)}/year
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50">
                  <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold uppercase">Renewal Price</div>
                  <div className="font-mono font-black text-emerald-800 dark:text-emerald-300 mt-1">
                    {formatCurrencyAmount(renPrice, curr)}/year
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Next Renewal Date</div>
                  <div className="font-bold text-slate-800 dark:text-slate-200 mt-1">{selectedDomain.expiryDate}</div>
                </div>
              </div>

              {/* MAIN ACTION BUTTONS */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  onClick={() => setShowRenewModal(true)}
                  className="px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs rounded-xl shadow-lg shadow-emerald-600/20 flex items-center gap-1.5 transition-all hover:scale-[1.02]"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Renew Domain ({formatCurrencyAmount(renPrice, curr)})</span>
                </button>

                <button
                  onClick={() => handleToggleAutoRenew(selectedDomain.id)}
                  className={`px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border ${
                    selectedDomain.autoRenew
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5 text-amber-500" />
                  <span>Auto-Renew: {selectedDomain.autoRenew ? 'ON' : 'OFF'}</span>
                </button>

                <button
                  onClick={() => setShowContactModal(true)}
                  className="px-3.5 py-2.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5"
                >
                  <UserCheck className="w-3.5 h-3.5 text-blue-500" />
                  <span>Contact Details</span>
                </button>

                <button
                  onClick={() => setShowInvoiceModal(true)}
                  className="px-3.5 py-2.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5"
                >
                  <Receipt className="w-3.5 h-3.5 text-purple-500" />
                  <span>View Invoice</span>
                </button>

                {onOpenSupportTicket && (
                  <button
                    onClick={() => onOpenSupportTicket(selectedDomain.domain)}
                    className="px-3.5 py-2.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5"
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-amber-500" />
                    <span>Support Request</span>
                  </button>
                )}
              </div>

            </div>

            {/* SECTION 2: NAMESERVER SETTINGS */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <Server className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Nameserver Configuration</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Choose whether to use our global Anycast DNS nameservers or custom third-party nameservers.
                  </p>
                </div>

                <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300">
                  Mode: {nsMode === 'system_default' ? 'System Default' : 'Custom'}
                </span>
              </div>

              <form onSubmit={handleSaveNameservers} className="space-y-4">
                
                {/* Radio Options */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label 
                    className={`p-4 rounded-2xl border cursor-pointer transition-all flex items-start gap-3 ${
                      nsMode === 'system_default'
                        ? 'bg-emerald-50/60 dark:bg-emerald-950/40 border-emerald-500 dark:border-emerald-600 text-emerald-950 dark:text-white'
                        : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="nsMode"
                      value="system_default"
                      checked={nsMode === 'system_default'}
                      onChange={() => setNsMode('system_default')}
                      className="mt-1 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div>
                      <div className="font-black text-xs">Use System Default Nameservers</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                        Point to <strong>{DEFAULT_SYSTEM_NAMESERVERS[0]}</strong> and <strong>{DEFAULT_SYSTEM_NAMESERVERS[1]}</strong>.
                      </div>
                      <div className="flex items-center gap-2 mt-2 flex-wrap">
                        {DEFAULT_SYSTEM_NAMESERVERS.map((ns) => (
                          <button
                            key={ns}
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              handleCopyNs(ns);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-mono text-slate-700 dark:text-slate-200 hover:border-emerald-500"
                          >
                            <span>{ns}</span>
                            {copiedNs === ns ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3 text-slate-400" />}
                          </button>
                        ))}
                      </div>
                    </div>
                  </label>

                  <label 
                    className={`p-4 rounded-2xl border cursor-pointer transition-all flex items-start gap-3 ${
                      nsMode === 'custom'
                        ? 'bg-emerald-50/60 dark:bg-emerald-950/40 border-emerald-500 dark:border-emerald-600 text-emerald-950 dark:text-white'
                        : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="nsMode"
                      value="custom"
                      checked={nsMode === 'custom'}
                      onChange={() => setNsMode('custom')}
                      className="mt-1 text-emerald-600 focus:ring-emerald-500"
                    />
                    <div>
                      <div className="font-black text-xs">Use Custom Nameservers</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                        Point your domain to external hosts such as Cloudflare, AWS Route53, or cPanel.
                      </div>
                    </div>
                  </label>
                </div>

                {/* Custom Nameservers Inputs */}
                {nsMode === 'custom' && (
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-3 animate-in fade-in">
                    <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Enter Custom Nameserver Hostnames:
                    </div>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Nameserver 1 (Required)</label>
                        <input
                          type="text"
                          required
                          value={ns1}
                          onChange={(e) => setNs1(e.target.value)}
                          placeholder="ns1.examplehost.com"
                          className="w-full mt-1 p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Nameserver 2 (Required)</label>
                        <input
                          type="text"
                          required
                          value={ns2}
                          onChange={(e) => setNs2(e.target.value)}
                          placeholder="ns2.examplehost.com"
                          className="w-full mt-1 p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Nameserver 3 (Optional)</label>
                        <input
                          type="text"
                          value={ns3}
                          onChange={(e) => setNs3(e.target.value)}
                          placeholder="ns3.examplehost.com"
                          className="w-full mt-1 p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Nameserver 4 (Optional)</label>
                        <input
                          type="text"
                          value={ns4}
                          onChange={(e) => setNs4(e.target.value)}
                          placeholder="ns4.examplehost.com"
                          className="w-full mt-1 p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-2">
                  <div>
                    <p className="text-[11px] text-slate-400">
                      DNS changes may take up to 24–48 hours to fully propagate worldwide.
                    </p>
                    {nsSaveSuccess && (
                      <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-bold mt-1 animate-in fade-in">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Nameservers saved and active on Anycast registry!</span>
                      </div>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={isSavingNs}
                    className={`px-5 py-2.5 font-bold text-xs rounded-xl shadow-md flex items-center gap-2 transition-all shrink-0 ${
                      nsSaveSuccess 
                        ? 'bg-emerald-700 text-white shadow-emerald-700/30' 
                        : isSavingNs 
                        ? 'bg-slate-700 text-slate-300 cursor-not-allowed'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20 hover:scale-[1.02]'
                    }`}
                  >
                    {isSavingNs ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Saving Changes...</span>
                      </>
                    ) : nsSaveSuccess ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Changes Saved!</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Save Nameserver Changes</span>
                      </>
                    )}
                  </button>
                </div>

              </form>
            </div>

            {/* SECTION 3: DNS ZONE MANAGEMENT NOTICE */}
            <div className="bg-slate-50 dark:bg-slate-800/40 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-black text-slate-800 dark:text-slate-200">
                    <Layers className="w-4 h-4 text-indigo-500" />
                    <span>DNS Zone & Record Management</span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xl leading-relaxed">
                    DNS records (A, AAAA, CNAME, MX, TXT, SRV, CAA) are managed directly through your active hosting and cloud DNS service.
                  </p>
                </div>

                {onNavigateToHosting && (
                  <button
                    type="button"
                    onClick={() => onNavigateToHosting(selectedDomain.domain)}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow shrink-0 flex items-center gap-1.5"
                  >
                    <span>Manage DNS via Hosting</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* SECTION 4: ORDER & BILLING TRANSPARENCY */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                  <span>Order & Billing Details</span>
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 text-[10px] font-black uppercase">
                  Payment: {selectedDomain.paymentStatus || 'Paid'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Order ID</div>
                  <div className="font-mono font-bold text-slate-800 dark:text-slate-200 mt-0.5">#{selectedDomain.orderId || 'ORD-10482'}</div>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Invoice ID</div>
                  <div className="font-mono font-bold text-slate-800 dark:text-slate-200 mt-0.5">#{selectedDomain.invoiceId || 'INV-10482'}</div>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Amount Paid</div>
                  <div className="font-mono font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                    {formatCurrencyAmount(regPrice, curr)}
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Registration Term</div>
                  <div className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">{selectedDomain.billingCycle || '1 Year'}</div>
                </div>
              </div>
            </div>

            {/* SECTION 5: DOMAIN ACTIVITY TIMELINE */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-500" />
                  <span>Domain Activity Timeline</span>
                </h3>
                <span className="text-[11px] text-slate-400 font-medium">Logged Milestones</span>
              </div>

              <div className="space-y-3">
                {(selectedDomain.activityTimeline && selectedDomain.activityTimeline.length > 0) ? (
                  selectedDomain.activityTimeline.map((item) => (
                    <div key={item.id} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/30 border border-slate-200/60 dark:border-slate-800 flex items-start gap-3">
                      <div className="w-7 h-7 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-3.5 h-3.5" />
                      </div>
                      <div className="flex-1 space-y-0.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">{item.title}</span>
                          <span className="text-[10px] font-mono text-slate-400">{item.date}</span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.description}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-4 text-xs text-slate-400">
                    No activity records logged yet.
                  </div>
                )}
              </div>
            </div>

          </div>

        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-12 text-center text-slate-500">
            <Globe className="w-12 h-12 mx-auto text-slate-400 mb-3" />
            <h3 className="font-black text-slate-900 dark:text-white">No Verified Domains Found</h3>
            <p className="text-xs mt-1">Only verified, fully paid domains appear here for DNS &amp; hosting attachment.</p>
          </div>

          {domainInventory.pendingPaymentDomains.length > 0 && (
            <div className="bg-amber-50 dark:bg-amber-950/30 rounded-3xl border border-amber-200 dark:border-amber-800/70 p-6 shadow-sm space-y-3">
              <div className="flex items-center gap-2 text-sm font-black text-amber-800 dark:text-amber-300">
                <Clock className="w-4 h-4" />
                <span>Payment Pending Domains ({domainInventory.pendingPaymentDomains.length})</span>
              </div>
              <p className="text-xs text-amber-800/90 dark:text-amber-200/80">
                The domains below are awaiting payment verification and cannot be selected or connected to hosting until completed.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {domainInventory.pendingPaymentDomains.map((pd) => (
                  <div
                    key={pd.domain}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900 text-xs"
                  >
                    <div className="flex items-center gap-2 font-mono font-bold text-slate-700 dark:text-slate-300 truncate">
                      <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <span className="truncate">{pd.domain}</span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md font-bold text-[10px] shrink-0 ${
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
      )}

      {/* MODAL 1: PAYSTACK RENEWAL CHECKOUT */}
      {showRenewModal && selectedDomain && (
        <PaystackCheckoutModal
          amount={renPrice}
          currency={curr}
          customerEmail={selectedDomain.customerEmail || 'customer@celoxaghana.online'}
          customerName={selectedDomain.customerName || 'Valued Customer'}
          paystackConfig={paystackConfig}
          orderId={`REN-${selectedDomain.id.slice(-4)}-${Date.now().toString().slice(-4)}`}
          purpose="order"
          description={`Domain 1-Year Renewal: ${selectedDomain.domain}`}
          onSuccess={(ref) => {
            setShowRenewModal(false);
            setDomains((prev) =>
              prev.map((d) => {
                if (d.id === selectedDomain.id) {
                  const currentYear = parseInt(d.expiryDate.split('-')[0]) || 2027;
                  const newExpiry = d.expiryDate.replace(String(currentYear), String(currentYear + 1));
                  const newActivity = [
                    ...(d.activityTimeline || []),
                    {
                      id: `act-${Date.now()}`,
                      title: 'Domain Renewed (1 Year)',
                      description: `Renewed successfully via Paystack (Ref: ${ref}). Next expiry: ${newExpiry}.`,
                      date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
                      type: 'renewal' as const
                    }
                  ];
                  return { ...d, expiryDate: newExpiry, status: 'active', activityTimeline: newActivity };
                }
                return d;
              })
            );
            setSaveFeedback(`Domain ${selectedDomain.domain} renewed successfully for 1 year!`);
          }}
          onClose={() => setShowRenewModal(false)}
        />
      )}

      {/* MODAL 2: DOMAIN CONTACT DETAILS */}
      {showContactModal && selectedDomain && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-slate-900 to-slate-950 text-white flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-emerald-400" />
                <h3 className="font-black text-base">Registrant Contact Information</h3>
              </div>
              <button onClick={() => setShowContactModal(false)} className="p-1 rounded-lg text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveContactInfo} className="p-6 space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Registrant Full Name</label>
                <input
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Phone Number</label>
                  <input
                    type="text"
                    required
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Country</label>
                  <input
                    type="text"
                    required
                    value={contactCountry}
                    onChange={(e) => setContactCountry(e.target.value)}
                    className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Organization / Business</label>
                <input
                  type="text"
                  value={contactOrg}
                  onChange={(e) => setContactOrg(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white"
                />
              </div>

              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-300 font-medium flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>WHOIS Privacy is Active. Contact details are masked from public registries.</span>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowContactModal(false)}
                  className="flex-1 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 font-bold text-xs rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow"
                >
                  Save Contact Information
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: INVOICE DETAILS */}
      {showInvoiceModal && selectedDomain && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-purple-900 to-slate-950 text-white flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-purple-400" />
                <h3 className="font-black text-base">Invoice #{selectedDomain.invoiceId || 'INV-10482'}</h3>
              </div>
              <button onClick={() => setShowInvoiceModal(false)} className="p-1 rounded-lg text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-2">
                <div className="flex justify-between font-medium">
                  <span className="text-slate-500">Service:</span>
                  <span className="font-bold text-slate-900 dark:text-white">{selectedDomain.domain} Registration</span>
                </div>
                <div className="flex justify-between font-medium">
                  <span className="text-slate-500">Order ID:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">#{selectedDomain.orderId || 'ORD-10482'}</span>
                </div>
                <div className="flex justify-between font-medium">
                  <span className="text-slate-500">Date:</span>
                  <span className="text-slate-900 dark:text-white">{selectedDomain.registeredDate}</span>
                </div>
                <div className="flex justify-between font-medium">
                  <span className="text-slate-500">Status:</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold">
                    PAID IN FULL
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex justify-between items-baseline">
                <span className="font-bold text-emerald-900 dark:text-emerald-300">Total Charged:</span>
                <span className="font-mono font-black text-base text-emerald-800 dark:text-emerald-200">
                  {formatCurrencyAmount(regPrice, curr)}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowInvoiceModal(false)}
                className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl"
              >
                Close Invoice
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
