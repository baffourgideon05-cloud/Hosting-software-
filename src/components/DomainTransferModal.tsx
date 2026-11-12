import React, { useState } from 'react';
import { X, Globe, ArrowRight, ShieldCheck, Check, AlertTriangle, RefreshCw, Server, Lock, Unlock } from 'lucide-react';
import { Currency } from '../types';
import { domainTransferService, DomainTransferEligibilityReport } from '../services/domainTransferService';
import { brandConfigService } from '../services/brandConfigService';
import { formatCurrencyAmount } from '../utils/domainSearchEngine';
import { PaystackCheckoutModal } from './PaystackCheckoutModal';
import { systemDatabase } from '../services/systemDatabase';

interface DomainTransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  prefilledDomain?: string;
  currency?: Currency;
  onTransferSuccess?: (transferId: string) => void;
}

export const DomainTransferModal: React.FC<DomainTransferModalProps> = ({
  isOpen,
  onClose,
  prefilledDomain = '',
  currency = 'GHS',
  onTransferSuccess
}) => {
  const [domainInput, setDomainInput] = useState(prefilledDomain);
  const [authCode, setAuthCode] = useState('');
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [report, setReport] = useState<DomainTransferEligibilityReport | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [keepExistingNameservers, setKeepExistingNameservers] = useState(true);
  const [whoisPrivacy, setWhoisPrivacy] = useState(true);
  const [showCheckout, setShowCheckout] = useState(false);

  if (!isOpen) return null;

  const currentUser = systemDatabase.getCurrentUser();
  const brand = brandConfigService.getConfig();

  const handleEvaluate = async () => {
    if (!domainInput.trim()) {
      setErrorMsg('Please enter a domain name.');
      return;
    }
    setErrorMsg(null);
    setIsEvaluating(true);
    try {
      const res = await domainTransferService.verifyDomainTransferEligibility(domainInput.trim());
      setReport(res);
      setDomainInput(res.domain);
    } catch (e: any) {
      setErrorMsg(e?.message || 'Error checking domain transfer eligibility.');
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleSubmit = () => {
    if (!report) return;
    if (!authCode.trim()) {
      setErrorMsg('Please enter your EPP / Authorization code.');
      return;
    }
    setErrorMsg(null);
    setShowCheckout(true);
  };

  const handleCheckoutSuccess = (reference: string) => {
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
    onClose();
    if (onTransferSuccess) {
      onTransferSuccess(record.id);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-xl w-full p-6 sm:p-8 space-y-6 shadow-2xl relative my-8 animate-in fade-in zoom-in duration-200">
        
        <button
          onClick={onClose}
          className="absolute top-6 right-6 p-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-semibold">
            <Globe className="w-3.5 h-3.5" /> Inbound Domain Migration
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-white">Transfer Domain to {brand.appName}</h2>
          <p className="text-xs text-slate-400">
            Enjoy zero downtime, free WHOIS privacy, and +1 Year extension included automatically.
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="space-y-4 text-xs">
          
          {/* Domain Input */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-300">Domain Name to Transfer</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                placeholder="e.g. yourdomain.com, brand.online..."
                className="flex-1 px-4 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs font-mono"
              />
              <button
                onClick={handleEvaluate}
                disabled={isEvaluating}
                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl transition-all disabled:opacity-50 flex items-center gap-1.5 shrink-0"
              >
                {isEvaluating ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : 'Check'}
              </button>
            </div>
          </div>

          {/* Evaluation Result */}
          {report && (
            <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
                <div>
                  <div className="text-white font-bold text-sm">{report.domain}</div>
                  <div className="text-[11px] text-slate-400">
                    Current Registrar: {report.registrarName || 'External'}
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-emerald-400 font-black text-sm">
                    {formatCurrencyAmount(report.transferPriceGhs, 'GHS')}
                  </div>
                  <div className="text-[10px] text-slate-400">+1 Year Extension Included</div>
                </div>
              </div>

              <div className="flex items-center gap-2 text-[11px]">
                {report.isLocked ? (
                  <span className="text-amber-400 flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5" /> Domain Locked (Unlock at current registrar)
                  </span>
                ) : (
                  <span className="text-emerald-400 flex items-center gap-1">
                    <Unlock className="w-3.5 h-3.5" /> Domain Unlocked & Ready
                  </span>
                )}
              </div>

              {/* EPP Input */}
              <div className="space-y-1.5 pt-2">
                <label className="font-bold text-slate-300">
                  EPP / Authorization Code <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  value={authCode}
                  onChange={(e) => setAuthCode(e.target.value)}
                  placeholder="Enter authorization key from current registrar..."
                  className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Toggles */}
              <div className="pt-2 space-y-2">
                <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={keepExistingNameservers}
                    onChange={(e) => setKeepExistingNameservers(e.target.checked)}
                    className="rounded text-blue-600"
                  />
                  <span>Keep existing nameservers (Zero Downtime Guarantee)</span>
                </label>

                <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={whoisPrivacy}
                    onChange={(e) => setWhoisPrivacy(e.target.checked)}
                    className="rounded text-emerald-600"
                  />
                  <span className="text-emerald-300">Free WHOIS Privacy Guard ($0.00 / Free Forever)</span>
                </label>
              </div>

              <button
                onClick={handleSubmit}
                className="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold rounded-xl shadow-lg transition-all mt-3 flex items-center justify-center gap-2 text-xs"
              >
                Proceed to Checkout ({formatCurrencyAmount(report.transferPriceGhs, 'GHS')}) <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

        </div>

      </div>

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
          onSuccess={(ref) => handleCheckoutSuccess(ref)}
        />
      )}
    </div>
  );
};
