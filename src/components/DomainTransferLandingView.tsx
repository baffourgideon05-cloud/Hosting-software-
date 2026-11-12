import React, { useState } from 'react';
import { 
  Globe, 
  ArrowRight, 
  ShieldCheck, 
  CheckCircle2, 
  AlertTriangle, 
  RefreshCw, 
  Lock, 
  Unlock, 
  Server, 
  Zap, 
  Clock, 
  Check, 
  HelpCircle,
  ExternalLink,
  ChevronDown
} from 'lucide-react';
import { Currency } from '../types';
import { domainTransferService, DomainTransferEligibilityReport } from '../services/domainTransferService';
import { brandConfigService } from '../services/brandConfigService';
import { formatCurrencyAmount } from '../utils/domainSearchEngine';
import { PaystackCheckoutModal } from './PaystackCheckoutModal';
import { systemDatabase } from '../services/systemDatabase';

interface DomainTransferLandingViewProps {
  currency?: Currency;
  onNavigateView?: (view: string) => void;
  onTransferCompleted?: (transferId: string) => void;
}

export const DomainTransferLandingView: React.FC<DomainTransferLandingViewProps> = ({
  currency = 'GHS',
  onNavigateView,
  onTransferCompleted
}) => {
  const brand = brandConfigService.getConfig();
  const currentUser = systemDatabase.getCurrentUser();

  const [domainInput, setDomainInput] = useState('');
  const [authCode, setAuthCode] = useState('');
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [report, setReport] = useState<DomainTransferEligibilityReport | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [keepExistingNameservers, setKeepExistingNameservers] = useState(true);
  const [whoisPrivacy, setWhoisPrivacy] = useState(true);
  const [showCheckout, setShowCheckout] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);

  const handleEvaluate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!domainInput.trim()) {
      setErrorMsg('Please enter a domain name to evaluate.');
      return;
    }
    setErrorMsg(null);
    setIsEvaluating(true);

    try {
      const res = await domainTransferService.verifyDomainTransferEligibility(domainInput.trim());
      setReport(res);
      setDomainInput(res.domain);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to verify domain transfer eligibility. Please verify the domain name.');
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleProceedToPayment = () => {
    if (!report) return;
    if (!authCode.trim()) {
      setErrorMsg('Please provide the EPP / Authorization code from your current registrar.');
      return;
    }
    setErrorMsg(null);
    setShowCheckout(true);
  };

  const handlePaymentSuccess = (reference: string) => {
    if (!report) return;

    const record = domainTransferService.initiateDomainTransfer({
      domain: report.domain,
      authCode: authCode.trim(),
      ownerEmail: currentUser?.email || 'client@celoxaghana.online',
      ownerName: currentUser?.fullName || 'Valued Client',
      previousRegistrar: report.registrarName || 'External Registrar',
      keepExistingNameservers,
      whoisPrivacy,
      transferPrice: report.transferPriceUsd,
      transferPriceGhs: report.transferPriceGhs,
      currency,
      orderId: `ORD-${reference.slice(-6)}`
    });

    setShowCheckout(false);
    if (onTransferCompleted) {
      onTransferCompleted(record.id);
    } else if (onNavigateView) {
      onNavigateView('client_portal');
    }
  };

  const faqs = [
    {
      q: 'Will my website or email experience downtime during transfer?',
      a: `No! With ${brand.appName}'s Zero-Downtime Migration guarantee, your existing DNS records and nameservers remain completely active throughout the 5-day ICANN registrar handover.`
    },
    {
      q: 'Do I get a free 1-year renewal extension with my transfer?',
      a: 'Yes! Every inbound domain transfer automatically adds one full year (+1 Year) to your domain’s existing expiration date, extending your ownership seamlessly.'
    },
    {
      q: 'What is an EPP / Transfer Authorization Code?',
      a: 'An EPP code (also known as Auth-Info, Transfer Secret, or Auth Code) is a unique alphanumeric passcode provided by your current registrar to verify that you are the authoritative owner requesting the transfer.'
    },
    {
      q: 'How do I unlock my domain at my current registrar?',
      a: 'Log into your current domain registrar (GoDaddy, Namecheap, Google Domains/Squarespace, etc.), locate the domain settings, and switch the "Registrar Lock / Transfer Lock" status to "OFF" or "Unlocked".'
    },
    {
      q: 'What is the ICANN 60-day transfer restriction?',
      a: 'Under ICANN regulations, domains newly registered or previously transferred within the last 60 calendar days cannot be transferred. Once 60 days have passed, you may freely transfer to our platform.'
    }
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-12 px-4 sm:px-6 lg:px-8 space-y-16">
      
      {/* Hero Section */}
      <div className="max-w-4xl mx-auto text-center space-y-6">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 text-xs font-bold tracking-wide uppercase">
          <Globe className="w-4 h-4" /> Official ICANN Inbound Domain Migration
        </div>

        <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
          Transfer Your Domain to <span className="bg-gradient-to-r from-blue-400 via-indigo-300 to-cyan-300 bg-clip-text text-transparent">{brand.appName}</span>
        </h1>

        <p className="text-slate-400 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
          Consolidate your domains, renew in Ghanaian Cedis (GH₵) with Mobile Money & Cards, get free WHOIS Privacy protection forever, and receive an automatic <strong>+1 Year Extension</strong>.
        </p>

        {/* Transfer Input Card */}
        <div className="p-6 sm:p-8 bg-slate-900/90 border border-slate-800 rounded-3xl shadow-2xl space-y-4 max-w-2xl mx-auto text-left">
          <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block">
            Enter the domain name you want to transfer
          </label>
          
          <form onSubmit={handleEvaluate} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Globe className="w-5 h-5 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                placeholder="e.g. yourbrand.com or company.online"
                className="w-full pl-11 pr-4 py-3.5 bg-slate-950 border border-slate-700 rounded-2xl text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={isEvaluating}
              className="px-6 py-3.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-xs uppercase tracking-wider rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50 shrink-0"
            >
              {isEvaluating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
              <span>Verify Domain</span>
            </button>
          </form>

          {errorMsg && (
            <div className="p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Verification Report Card */}
          {report && (
            <div className="p-5 bg-slate-950 border border-slate-800 rounded-2xl space-y-5 animate-in fade-in zoom-in-95">
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
                <div>
                  <div className="font-bold text-lg text-white font-mono">{report.domain}</div>
                  <div className="text-xs text-slate-400">
                    Current Registrar: <span className="text-slate-200 font-semibold">{report.registrarName || 'External'}</span>
                  </div>
                </div>

                <div className="sm:text-right">
                  <div className="text-xl font-black text-emerald-400">
                    {formatCurrencyAmount(report.transferPriceGhs, 'GHS')}
                  </div>
                  <div className="text-[11px] text-emerald-300/80 font-semibold">
                    Includes +1 Full Year Renewal Extension
                  </div>
                </div>
              </div>

              {/* Status Checks */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 flex items-center justify-between">
                  <span className="text-slate-400">Domain Lock Status</span>
                  {report.isLocked ? (
                    <span className="text-amber-400 font-bold flex items-center gap-1">
                      <Lock className="w-3.5 h-3.5" /> Locked at Registrar
                    </span>
                  ) : (
                    <span className="text-emerald-400 font-bold flex items-center gap-1">
                      <Unlock className="w-3.5 h-3.5" /> Unlocked & Ready
                    </span>
                  )}
                </div>

                <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 flex items-center justify-between">
                  <span className="text-slate-400">ICANN 60-Day Compliance</span>
                  <span className="text-emerald-400 font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Eligible for Handover
                  </span>
                </div>
              </div>

              {/* EPP Input */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-300 text-xs flex items-center justify-between">
                  <span>EPP / Transfer Authorization Secret <span className="text-rose-400">*</span></span>
                  <span className="text-[10px] text-slate-500 font-normal">Obtain from current registrar</span>
                </label>
                <input
                  type="text"
                  value={authCode}
                  onChange={(e) => setAuthCode(e.target.value)}
                  placeholder="Paste your authorization code here..."
                  className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Toggles */}
              <div className="space-y-2 text-xs">
                <label className="flex items-center gap-2.5 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={keepExistingNameservers}
                    onChange={(e) => setKeepExistingNameservers(e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600 bg-slate-900 border-slate-700"
                  />
                  <span>Keep existing DNS nameservers (Zero website / email downtime)</span>
                </label>

                <label className="flex items-center gap-2.5 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={whoisPrivacy}
                    onChange={(e) => setWhoisPrivacy(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-600 bg-slate-900 border-slate-700"
                  />
                  <span className="text-emerald-300 font-semibold">Enable Free WHOIS Privacy Guard Protection ($0.00 / Free Forever)</span>
                </label>
              </div>

              <button
                onClick={handleProceedToPayment}
                className="w-full py-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-sm uppercase tracking-wider rounded-2xl shadow-xl transition-all flex items-center justify-center gap-2"
              >
                <span>Complete Transfer ({formatCurrencyAmount(report.transferPriceGhs, 'GHS')})</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

        </div>
      </div>

      {/* 4-Step Transfer Process Guide */}
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="text-center space-y-2">
          <h2 className="text-2xl sm:text-3xl font-black text-white">How Domain Transfers Work</h2>
          <p className="text-xs sm:text-sm text-slate-400">Simple 4-step process compliant with ICANN authoritative registrar policies.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="p-6 bg-slate-900/60 border border-slate-800 rounded-3xl space-y-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-500/10 text-blue-400 flex items-center justify-center font-black text-sm">
              01
            </div>
            <h3 className="text-base font-bold text-white">Unlock at Registrar</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Log in to your current registrar, unlock the domain, and copy your unique EPP / Auth code.
            </p>
          </div>

          <div className="p-6 bg-slate-900/60 border border-slate-800 rounded-3xl space-y-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center font-black text-sm">
              02
            </div>
            <h3 className="text-base font-bold text-white">Submit Transfer</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Enter your domain & EPP code above. Settle the 1-year renewal extension via MoMo or Card.
            </p>
          </div>

          <div className="p-6 bg-slate-900/60 border border-slate-800 rounded-3xl space-y-3">
            <div className="w-10 h-10 rounded-2xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center font-black text-sm">
              03
            </div>
            <h3 className="text-base font-bold text-white">Approve Release</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Your previous registrar sends a confirmation email. Approve it or wait 5 days for automated release.
            </p>
          </div>

          <div className="p-6 bg-slate-900/60 border border-slate-800 rounded-3xl space-y-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-black text-sm">
              04
            </div>
            <h3 className="text-base font-bold text-white">Zero-Downtime Done</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Domain is securely in your account with +1 Year extension and free WHOIS privacy enabled.
            </p>
          </div>
        </div>
      </div>

      {/* Frequently Asked Questions */}
      <div className="max-w-3xl mx-auto space-y-6">
        <h2 className="text-2xl font-black text-white text-center">Frequently Asked Questions</h2>
        <div className="space-y-3">
          {faqs.map((faq, idx) => {
            const isOpen = openFaqIndex === idx;
            return (
              <div
                key={idx}
                className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden transition-colors"
              >
                <button
                  onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                  className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 font-bold text-xs sm:text-sm text-white"
                >
                  <span>{faq.q}</span>
                  <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isOpen ? 'rotate-180 text-blue-400' : ''}`} />
                </button>
                {isOpen && (
                  <div className="p-4 sm:p-5 pt-0 text-xs text-slate-400 leading-relaxed border-t border-slate-800/60">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Paystack Checkout Modal */}
      {showCheckout && report && (
        <PaystackCheckoutModal
          isOpen={showCheckout}
          onClose={() => setShowCheckout(false)}
          amount={report.transferPriceGhs}
          currency="GHS"
          customerEmail={currentUser?.email || 'client@celoxaghana.online'}
          customerName={currentUser?.fullName || 'Domain Owner'}
          orderId={`TRF-${Date.now().toString().slice(-6)}`}
          description={`Domain Inbound Transfer: ${report.domain} (+1 Year Extension)`}
          onSuccess={(ref) => handlePaymentSuccess(ref)}
        />
      )}

    </div>
  );
};
