import React, { useState, useEffect } from 'react';
import { 
  Globe, 
  ArrowRight, 
  ShieldCheck, 
  CheckCircle2, 
  AlertTriangle, 
  Lock, 
  Unlock, 
  Server, 
  Clock, 
  HelpCircle, 
  RefreshCw, 
  FileText, 
  ChevronDown, 
  ChevronUp, 
  Check, 
  ExternalLink,
  CreditCard,
  Zap,
  Sparkles
} from 'lucide-react';
import { Currency } from '../types';
import { domainTransferService, DomainTransferEligibilityReport } from '../services/domainTransferService';
import { brandConfigService } from '../services/brandConfigService';
import { formatCurrencyAmount } from '../utils/domainSearchEngine';
import { PaystackCheckoutModal } from './PaystackCheckoutModal';
import { systemDatabase } from '../services/systemDatabase';

interface DomainTransferSystemPageProps {
  initialDomain?: string;
  currency?: Currency;
  onNavigate?: (view: string, data?: any) => void;
  onTransferCompleted?: (transferId: string) => void;
}

export const DomainTransferSystemPage: React.FC<DomainTransferSystemPageProps> = ({
  initialDomain = '',
  currency = 'GHS',
  onNavigate,
  onTransferCompleted
}) => {
  const [brand, setBrand] = useState(brandConfigService.getConfig());
  const [domainInput, setDomainInput] = useState(initialDomain);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [report, setReport] = useState<DomainTransferEligibilityReport | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form Fields
  const [authCode, setAuthCode] = useState('');
  const [keepExistingNameservers, setKeepExistingNameservers] = useState(true);
  const [whoisPrivacy, setWhoisPrivacy] = useState(true);
  const [autoRenew, setAutoRenew] = useState(true);
  const [clientEmail, setClientEmail] = useState('');
  const [clientName, setClientName] = useState('');

  // UI state
  const [openRegistrarGuide, setOpenRegistrarGuide] = useState<string | null>(null);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [pendingTransferPayload, setPendingTransferPayload] = useState<any | null>(null);
  const [successTransfer, setSuccessTransfer] = useState<any | null>(null);

  useEffect(() => {
    const unsub = brandConfigService.subscribe((cfg) => setBrand(cfg));
    const currentUser = systemDatabase.getCurrentUser();
    if (currentUser) {
      setClientEmail(currentUser.email);
      setClientName(currentUser.fullName);
    }
    if (initialDomain) {
      handleEvaluateDomain(initialDomain);
    }
    return () => unsub();
  }, [initialDomain]);

  const handleEvaluateDomain = async (targetDomain?: string) => {
    const dom = (targetDomain || domainInput).trim();
    if (!dom) {
      setErrorMsg('Please enter a domain name to transfer.');
      return;
    }
    setErrorMsg(null);
    setIsEvaluating(true);
    setSuccessTransfer(null);

    try {
      const res = await domainTransferService.verifyDomainTransferEligibility(dom);
      setReport(res);
      setDomainInput(res.domain);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to verify transfer eligibility. Please try again.');
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleStartTransfer = () => {
    if (!report) return;

    if (!authCode.trim()) {
      setErrorMsg('Please provide the EPP / Transfer Authorization Code from your current registrar.');
      return;
    }

    if (!clientEmail.trim() || !clientEmail.includes('@')) {
      setErrorMsg('A valid administrative contact email is required for the ICANN transfer approval notice.');
      return;
    }

    setErrorMsg(null);

    // Prepare transfer payload
    const transferPrice = currency === 'GHS' ? report.transferPriceGhs : report.transferPriceUsd;
    const payload = {
      domain: report.domain,
      authCode: authCode.trim(),
      ownerEmail: clientEmail.trim(),
      ownerName: clientName.trim() || 'Domain Owner',
      previousRegistrar: report.registrarName || 'External Registrar',
      keepExistingNameservers,
      whoisPrivacy,
      autoRenew,
      transferPrice: report.transferPriceUsd,
      transferPriceGhs: report.transferPriceGhs,
      currency,
      totalAmount: transferPrice
    };

    setPendingTransferPayload(payload);
    setShowCheckoutModal(true);
  };

  const handlePaymentSuccess = (reference: string) => {
    if (!pendingTransferPayload) return;

    // Record the transfer in database
    const record = domainTransferService.initiateDomainTransfer({
      ...pendingTransferPayload,
      orderId: `ORD-${reference.slice(-6)}`,
      invoiceId: `INV-${Date.now().toString().slice(-6)}`
    });

    setShowCheckoutModal(false);
    setSuccessTransfer(record);
    if (onTransferCompleted) {
      onTransferCompleted(record.id);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 font-sans pb-24">
      
      {/* Top Banner / Hero */}
      <div className="relative overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-slate-900 border-b border-slate-800 pt-12 pb-16 px-4 sm:px-6 lg:px-8">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#38bdf8_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />
        
        <div className="max-w-4xl mx-auto text-center relative z-10 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" /> Zero Downtime Migration Guarantee
          </div>
          
          <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight leading-tight">
            Transfer Your Domain to <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-indigo-300 to-cyan-400">{brand.appName}</span>
          </h1>
          
          <p className="text-slate-300 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
            Consolidate your digital assets with accredited enterprise DNS, local Ghanaian Cedis (GH₵) billing, free WHOIS privacy, and an automatic <strong>+1 Year Free Extension</strong> included with every completed transfer.
          </p>

          {/* Search Box Card */}
          <div className="pt-6 max-w-2xl mx-auto">
            <div className="p-2 bg-slate-950/80 border border-slate-700/80 rounded-2xl shadow-2xl backdrop-blur-md flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1 flex items-center">
                <Globe className="w-5 h-5 text-slate-400 ml-3 shrink-0" />
                <input
                  type="text"
                  value={domainInput}
                  onChange={(e) => setDomainInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleEvaluateDomain()}
                  placeholder="Enter domain to transfer (e.g. mycompany.com, brand.online)..."
                  className="w-full bg-transparent px-3 py-3 text-white placeholder-slate-500 text-sm sm:text-base font-medium focus:outline-none"
                />
              </div>

              <button
                onClick={() => handleEvaluateDomain()}
                disabled={isEvaluating}
                className="px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 active:scale-98 text-white font-bold rounded-xl text-sm transition-all shadow-lg flex items-center justify-center gap-2 shrink-0 disabled:opacity-50"
              >
                {isEvaluating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" /> Verifying...
                  </>
                ) : (
                  <>
                    Transfer Now <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>

            {errorMsg && (
              <div className="mt-3 p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">

        {/* Transfer Success State */}
        {successTransfer && (
          <div className="p-6 sm:p-8 bg-slate-950 border border-emerald-500/40 rounded-3xl shadow-2xl space-y-6 text-center animate-in fade-in zoom-in duration-300">
            <div className="w-16 h-16 bg-emerald-500/20 text-emerald-400 rounded-2xl flex items-center justify-center mx-auto border border-emerald-500/30">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl font-black text-white">Transfer Successfully Initiated!</h2>
              <p className="text-slate-300 text-sm max-w-lg mx-auto">
                Inbound transfer for <strong className="text-white">{successTransfer.domain}</strong> has been registered under Order ID <span className="font-mono text-cyan-400">{successTransfer.orderId}</span>.
              </p>
            </div>

            <div className="p-4 bg-slate-900/90 border border-slate-800 rounded-2xl max-w-md mx-auto text-left text-xs space-y-2 font-mono">
              <div className="flex justify-between text-slate-400">
                <span>Domain:</span>
                <span className="text-white font-bold">{successTransfer.domain}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Status:</span>
                <span className="text-amber-400 uppercase font-bold">{successTransfer.status}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Current Stage:</span>
                <span className="text-slate-300">Awaiting Central Registry Release</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Nameservers:</span>
                <span className="text-slate-300">{successTransfer.keepExistingNameservers ? 'Preserved (Zero Downtime)' : 'Anycast DNS'}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                onClick={() => {
                  if (onNavigate) onNavigate('client_portal');
                }}
                className="w-full sm:w-auto px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-lg transition-all"
              >
                Track in Client Dashboard
              </button>
              <button
                onClick={() => {
                  setSuccessTransfer(null);
                  setReport(null);
                  setDomainInput('');
                }}
                className="w-full sm:w-auto px-6 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl transition-all"
              >
                Transfer Another Domain
              </button>
            </div>
          </div>
        )}

        {/* Step 1 & 2: Active Evaluation Report & Transfer Wizard */}
        {report && !successTransfer && (
          <div className="space-y-8">
            
            {/* Eligibility Banner */}
            <div className={`p-6 rounded-3xl border ${report.isEligible ? 'bg-slate-950/90 border-slate-800' : 'bg-rose-950/30 border-rose-900/50'} shadow-2xl`}>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-800/80">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-black text-white">{report.domain}</span>
                    {report.isEligible ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center gap-1">
                        <Check className="w-3 h-3" /> Eligible for Transfer
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-bold">
                        Unregistered
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400">
                    Current Registrar: <strong className="text-slate-200">{report.registrarName || 'External Registrar'}</strong>
                  </p>
                </div>

                {/* Price pill */}
                <div className="text-right">
                  <div className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Transfer + 1 Year Extension</div>
                  <div className="text-2xl font-black text-emerald-400">
                    {formatCurrencyAmount(report.transferPriceGhs, 'GHS')}
                    <span className="text-xs text-slate-400 font-normal ml-1.5">(${report.transferPriceUsd.toFixed(2)})</span>
                  </div>
                </div>
              </div>

              {/* Status Checks Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-6 text-xs">
                
                {/* Check 1: Registration Status */}
                <div className="p-3.5 bg-slate-900/70 border border-slate-800 rounded-xl space-y-1">
                  <div className="flex items-center gap-2 font-bold text-slate-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Registered Active
                  </div>
                  <p className="text-slate-400">
                    Domain is registered and valid for inbound ICANN transfer.
                  </p>
                </div>

                {/* Check 2: Lock Status */}
                <div className={`p-3.5 border rounded-xl space-y-1 ${report.isLocked ? 'bg-amber-500/10 border-amber-500/30' : 'bg-slate-900/70 border-slate-800'}`}>
                  <div className="flex items-center gap-2 font-bold">
                    {report.isLocked ? (
                      <>
                        <Lock className="w-4 h-4 text-amber-400" />
                        <span className="text-amber-300">Registrar Lock Active</span>
                      </>
                    ) : (
                      <>
                        <Unlock className="w-4 h-4 text-emerald-400" />
                        <span className="text-emerald-300">Domain Unlocked</span>
                      </>
                    )}
                  </div>
                  <p className="text-slate-400">
                    {report.isLocked 
                      ? 'Please unlock at current registrar before final registry release.'
                      : 'Domain is unlocked and ready for instant transfer release.'}
                  </p>
                </div>

                {/* Check 3: Free 1 Year Extension */}
                <div className="p-3.5 bg-slate-900/70 border border-slate-800 rounded-xl space-y-1">
                  <div className="flex items-center gap-2 font-bold text-indigo-300">
                    <Zap className="w-4 h-4 text-indigo-400" /> +1 Year Extension
                  </div>
                  <p className="text-slate-400">
                    1 full year is added to the domain's current expiration date.
                  </p>
                </div>

              </div>

              {/* Lock Warning Guide if Locked */}
              {report.isLocked && (
                <div className="mt-4 p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl text-xs text-amber-200 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-amber-300">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                    How to unlock your domain at your current registrar:
                  </div>
                  <ol className="list-decimal pl-5 space-y-1 text-amber-200/90 leading-relaxed">
                    <li>Log into your account at <strong>{report.registrarName || 'your current registrar'}</strong>.</li>
                    <li>Navigate to Domain Management or Domain Settings for <strong>{report.domain}</strong>.</li>
                    <li>Toggle <strong>Domain Lock / Registrar Lock</strong> to OFF (or Unlocked).</li>
                    <li>You can still initiate your transfer below now; the unlock will be verified during registry release.</li>
                  </ol>
                </div>
              )}
            </div>

            {/* Step 2: Configuration & Details */}
            <div className="p-6 sm:p-8 bg-slate-950/90 border border-slate-800 rounded-3xl shadow-2xl space-y-6">
              <h3 className="text-lg font-black text-white flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-400" /> Transfer Configuration & Authorization
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                
                {/* EPP / Auth Code Input */}
                <div className="space-y-2 md:col-span-2">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-200 flex items-center gap-1.5">
                      EPP / Transfer Authorization Code <span className="text-rose-400">*</span>
                    </label>
                    <button
                      onClick={() => setOpenRegistrarGuide(openRegistrarGuide ? null : 'godaddy')}
                      className="text-blue-400 hover:text-blue-300 flex items-center gap-1 font-medium"
                    >
                      Where do I find my EPP code? <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <input
                    type="text"
                    value={authCode}
                    onChange={(e) => setAuthCode(e.target.value)}
                    placeholder="e.g. 8xK#9pL$2026 or EPP-99210-AUTH"
                    className="w-full px-4 py-3 bg-slate-900 border border-slate-700 rounded-xl font-mono text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  />
                  <p className="text-[11px] text-slate-400">
                    The authorization code provided by your current domain registrar to verify ownership.
                  </p>

                  {/* Expandable Registrar Guide */}
                  {openRegistrarGuide && (
                    <div className="mt-3 p-4 bg-slate-900 border border-slate-800 rounded-2xl space-y-3 animate-in fade-in">
                      <div className="font-bold text-white text-xs">Steps to retrieve EPP Code by Registrar:</div>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-300 text-[11px]">
                        <div className="p-2.5 bg-slate-950 rounded-xl border border-slate-800/80">
                          <span className="font-bold text-white block mb-1">GoDaddy:</span>
                          Domain Portfolio → Select Domain → Transfers → Click "Get Auth code".
                        </div>
                        <div className="p-2.5 bg-slate-950 rounded-xl border border-slate-800/80">
                          <span className="font-bold text-white block mb-1">Namecheap:</span>
                          Domain List → Manage → Sharing & Transfer → Click "Get Auth Code".
                        </div>
                        <div className="p-2.5 bg-slate-950 rounded-xl border border-slate-800/80">
                          <span className="font-bold text-white block mb-1">Google / Squarespace:</span>
                          Domains → Select Domain → Transfer out → Copy Authorization code.
                        </div>
                        <div className="p-2.5 bg-slate-950 rounded-xl border border-slate-800/80">
                          <span className="font-bold text-white block mb-1">Cloudflare:</span>
                          Domain Overview → Manage Domain → Unlock → View Auth Code.
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Contact Email */}
                <div className="space-y-1.5">
                  <label className="font-bold text-slate-200">
                    Administrative Notification Email <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="email"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="you@yourdomain.com"
                    className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-[11px] text-slate-400">
                    ICANN transfer confirmation link and status updates will be sent here.
                  </p>
                </div>

                {/* Contact Name */}
                <div className="space-y-1.5">
                  <label className="font-bold text-slate-200">
                    Owner Full Name
                  </label>
                  <input
                    type="text"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Full Name or Business Name"
                    className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-[11px] text-slate-400">
                    Listed as registrant contact on the new domain record.
                  </p>
                </div>

              </div>

              {/* Nameserver & Add-on Toggles */}
              <div className="border-t border-slate-800/80 pt-6 space-y-4">
                <div className="font-bold text-white text-xs uppercase tracking-wider">
                  Migration Options & Zero-Downtime Protection
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  
                  {/* Keep DNS Toggle */}
                  <div 
                    onClick={() => setKeepExistingNameservers(!keepExistingNameservers)}
                    className={`p-4 rounded-2xl border cursor-pointer transition-all flex items-start gap-3 ${keepExistingNameservers ? 'bg-blue-600/10 border-blue-500/40 text-blue-200' : 'bg-slate-900 border-slate-800 text-slate-400'}`}
                  >
                    <input
                      type="checkbox"
                      checked={keepExistingNameservers}
                      onChange={() => {}}
                      className="mt-0.5 rounded text-blue-600 focus:ring-0"
                    />
                    <div className="space-y-1">
                      <div className="font-bold text-white flex items-center gap-1.5">
                        <Server className="w-4 h-4 text-blue-400" /> Keep Existing Nameservers (Recommended)
                      </div>
                      <p className="text-slate-300 text-[11px]">
                        Preserve your current nameservers so your live website and email never experience a second of downtime.
                      </p>
                    </div>
                  </div>

                  {/* Free WHOIS Privacy Toggle */}
                  <div 
                    onClick={() => setWhoisPrivacy(!whoisPrivacy)}
                    className={`p-4 rounded-2xl border cursor-pointer transition-all flex items-start gap-3 ${whoisPrivacy ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200' : 'bg-slate-900 border-slate-800 text-slate-400'}`}
                  >
                    <input
                      type="checkbox"
                      checked={whoisPrivacy}
                      onChange={() => {}}
                      className="mt-0.5 rounded text-emerald-600 focus:ring-0"
                    />
                    <div className="space-y-1">
                      <div className="font-bold text-white flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-400" /> Free WHOIS Privacy Guard
                      </div>
                      <p className="text-slate-300 text-[11px]">
                        Shield your phone, email, and address from public whois queries. Included 100% Free Forever ($0.00).
                      </p>
                    </div>
                  </div>

                </div>
              </div>

              {/* Action Buttons */}
              <div className="border-t border-slate-800/80 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="text-xs text-slate-400">
                  Total Due Today: <span className="text-lg font-black text-emerald-400 ml-1">{formatCurrencyAmount(report.transferPriceGhs, 'GHS')}</span>
                  <span className="text-slate-500 ml-1">(${report.transferPriceUsd.toFixed(2)})</span>
                </div>

                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <button
                    onClick={() => setReport(null)}
                    className="w-full sm:w-auto px-5 py-3 bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-bold rounded-xl transition-all"
                  >
                    Cancel
                  </button>

                  <button
                    onClick={handleStartTransfer}
                    className="w-full sm:w-auto px-8 py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-black rounded-xl shadow-xl transition-all flex items-center justify-center gap-2"
                  >
                    <CreditCard className="w-4 h-4" /> Complete Transfer Order
                  </button>
                </div>
              </div>

            </div>

          </div>
        )}

        {/* Benefits & How It Works Section */}
        <div className="mt-16 space-y-12">
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-3xl font-black text-white">Why Transfer Your Domains to Us?</h2>
            <p className="text-slate-400 text-xs sm:text-sm max-w-xl mx-auto">
              Enjoy enterprise-grade DNS reliability, transparent local Ghanaian currency pricing, and dedicated white-glove migration assistance.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
            <div className="p-6 bg-slate-950/60 border border-slate-800 rounded-3xl space-y-3">
              <div className="w-10 h-10 bg-blue-500/10 text-blue-400 rounded-xl flex items-center justify-center font-bold">
                <Zap className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-white text-sm">Free 1-Year Extension</h4>
              <p className="text-slate-400 leading-relaxed">
                Per ICANN regulations, every completed domain transfer automatically includes 1 full additional year added to your existing expiration date.
              </p>
            </div>

            <div className="p-6 bg-slate-950/60 border border-slate-800 rounded-3xl space-y-3">
              <div className="w-10 h-10 bg-emerald-500/10 text-emerald-400 rounded-xl flex items-center justify-center font-bold">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-white text-sm">Free ID Privacy Protection</h4>
              <p className="text-slate-400 leading-relaxed">
                We never charge for privacy. Keep your personal contact information shielded from spammers and telemarketers at no extra cost.
              </p>
            </div>

            <div className="p-6 bg-slate-950/60 border border-slate-800 rounded-3xl space-y-3">
              <div className="w-10 h-10 bg-indigo-500/10 text-indigo-400 rounded-xl flex items-center justify-center font-bold">
                <Server className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-white text-sm">Local Ghanaian Cedis & MoMo</h4>
              <p className="text-slate-400 leading-relaxed">
                Pay seamlessly in GH₵ via MTN Mobile Money, Telecel Cash, Bank Transfer, or Visa/MasterCard with no foreign exchange markups.
              </p>
            </div>
          </div>

          {/* 4 Steps Transfer Timeline Guide */}
          <div className="p-8 bg-slate-950/80 border border-slate-800 rounded-3xl space-y-6">
            <h3 className="text-base font-black text-white text-center">The Simple 4-Step Transfer Process</h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-6 text-xs text-center relative">
              <div className="space-y-2">
                <div className="w-8 h-8 rounded-full bg-blue-600/20 text-blue-400 border border-blue-500/30 flex items-center justify-center mx-auto font-black">1</div>
                <div className="font-bold text-white">Unlock Domain</div>
                <div className="text-slate-400 text-[11px]">Turn off registrar lock at your current provider.</div>
              </div>

              <div className="space-y-2">
                <div className="w-8 h-8 rounded-full bg-blue-600/20 text-blue-400 border border-blue-500/30 flex items-center justify-center mx-auto font-black">2</div>
                <div className="font-bold text-white">Get EPP Code</div>
                <div className="text-slate-400 text-[11px]">Copy the authorization key from your domain settings.</div>
              </div>

              <div className="space-y-2">
                <div className="w-8 h-8 rounded-full bg-blue-600/20 text-blue-400 border border-blue-500/30 flex items-center justify-center mx-auto font-black">3</div>
                <div className="font-bold text-white">Submit Order</div>
                <div className="text-slate-400 text-[11px]">Enter domain and EPP key above, and complete checkout.</div>
              </div>

              <div className="space-y-2">
                <div className="w-8 h-8 rounded-full bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center mx-auto font-black">4</div>
                <div className="font-bold text-white">Handover Complete</div>
                <div className="text-slate-400 text-[11px]">Central registry transfers domain with +1 year added.</div>
              </div>
            </div>
          </div>

        </div>

      </div>

      {/* Paystack Checkout Modal */}
      {showCheckoutModal && pendingTransferPayload && (
        <PaystackCheckoutModal
          isOpen={showCheckoutModal}
          onClose={() => setShowCheckoutModal(false)}
          amount={pendingTransferPayload.totalAmount}
          currency={currency}
          customerEmail={pendingTransferPayload.ownerEmail}
          customerName={pendingTransferPayload.ownerName}
          orderId={pendingTransferPayload.orderId || `TRF-${Date.now().toString().slice(-6)}`}
          description={`Domain Inbound Transfer: ${pendingTransferPayload.domain} (+1 Year Extension)`}
          onSuccess={(ref) => handlePaymentSuccess(ref)}
        />
      )}

    </div>
  );
};
