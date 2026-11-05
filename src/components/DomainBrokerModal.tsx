import React, { useState } from 'react';
import { 
  X, 
  ShieldCheck, 
  Globe, 
  Briefcase, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  DollarSign, 
  Send, 
  Sparkles, 
  Lock, 
  ArrowRight,
  TrendingUp,
  Award
} from 'lucide-react';
import { Currency } from '../types';
import { systemDatabase } from '../services/systemDatabase';
import { formatPrice } from '../utils/domainSearchEngine';

interface DomainBrokerModalProps {
  isOpen: boolean;
  onClose: () => void;
  domainName: string;
  currentRegistrar?: string;
  currency?: Currency;
  estimatedValuationUsd?: number;
  onSuccess?: (inquiryId: string) => void;
}

export const DomainBrokerModal: React.FC<DomainBrokerModalProps> = ({
  isOpen,
  onClose,
  domainName,
  currentRegistrar = 'Accredited External Registrar',
  currency = 'USD',
  estimatedValuationUsd = 1200,
  onSuccess,
}) => {
  const currentUser = systemDatabase.getCurrentUser();

  const [clientName, setClientName] = useState(currentUser?.fullName || '');
  const [clientEmail, setClientEmail] = useState(currentUser?.email || '');
  const [clientPhone, setClientPhone] = useState(currentUser?.phone || '');
  const [budgetAmount, setBudgetAmount] = useState<string>('1000');
  const [budgetCurrency, setBudgetCurrency] = useState<'USD' | 'GHS'>(currency === 'GHS' ? 'GHS' : 'USD');
  const [urgency, setUrgency] = useState<'urgent' | 'standard' | 'flexible'>('standard');
  const [intendedUse, setIntendedUse] = useState('');
  const [notes, setNotes] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedInquiry, setSubmittedInquiry] = useState<any | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!domainName) return;

    if (!clientName.trim() || !clientEmail.trim() || !budgetAmount) {
      setErrorMessage('Please fill in your name, email, and proposed acquisition budget.');
      return;
    }

    const numBudget = parseFloat(budgetAmount);
    if (isNaN(numBudget) || numBudget <= 0) {
      setErrorMessage('Please enter a valid positive budget amount.');
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/domains/broker-inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain: domainName.toLowerCase().trim(),
          clientName: clientName.trim(),
          clientEmail: clientEmail.trim(),
          clientPhone: clientPhone.trim() || undefined,
          budgetAmount: numBudget,
          budgetCurrency,
          estimatedValuationUsd,
          urgency,
          intendedUse: intendedUse.trim() || undefined,
          currentRegistrar,
          notes: notes.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to submit brokerage request.');
      }

      setSubmittedInquiry(data.inquiry);
      if (onSuccess) {
        onSuccess(data.inquiry.id);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error communicating with brokerage engine.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-2xl w-full p-6 sm:p-8 space-y-6 shadow-2xl relative my-8 text-white animate-in fade-in zoom-in-95 duration-200">
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-6 right-6 p-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {submittedInquiry ? (
          /* Confirmation State */
          <div className="text-center py-6 space-y-5 animate-in fade-in">
            <div className="w-16 h-16 rounded-3xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Brokerage Request Submitted
              </span>
              <h2 className="text-2xl font-black text-white">
                Acquisition Agent Assigned
              </h2>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                We have registered your inquiry for <strong className="text-indigo-400">{submittedInquiry.domain}</strong>. A dedicated senior domain broker will conduct confidential owner outreach on your behalf.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 text-left max-w-md mx-auto space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-400">Reference Tracking ID:</span>
                <span className="font-mono font-bold text-white">{submittedInquiry.id}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-400">Target Domain:</span>
                <span className="font-bold text-indigo-400">{submittedInquiry.domain}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-400">Maximum Budget:</span>
                <span className="font-bold text-emerald-400">
                  {submittedInquiry.budgetCurrency} {submittedInquiry.budgetAmount.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-400">Escrow Protection:</span>
                <span className="text-cyan-400 font-bold flex items-center gap-1">
                  <Lock className="w-3 h-3" /> 100% Guaranteed
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-400">Estimated Agent Response:</span>
                <span className="font-bold text-amber-400">Within 24 Hours</span>
              </div>
            </div>

            <button
              onClick={onClose}
              className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-extrabold shadow-lg shadow-indigo-600/30 transition-all"
            >
              Close &amp; Return to Dashboard
            </button>
          </div>
        ) : (
          /* Intake Form */
          <>
            <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 text-indigo-400 flex items-center justify-center shrink-0">
                <Briefcase className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
                    Domain Acquisition &amp; Brokerage Service
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/10 text-amber-400 border border-amber-500/30">
                    Taken by Third Party
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-white">
                  Acquire <span className="text-indigo-400">{domainName}</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  This domain is currently active with <span className="text-slate-300 font-medium">{currentRegistrar}</span>. Our accredited brokerage team negotiates confidentially with the owner to secure it for you.
                </p>
              </div>
            </div>

            {/* Escrow & Guarantee Badges */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-slate-950 border border-slate-800/80 text-xs">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <span className="font-bold text-white block">100% Escrow Protection</span>
                  <span className="text-[10px] text-slate-400">Funds released only upon transfer</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-cyan-400 shrink-0" />
                <div>
                  <span className="font-bold text-white block">Anonymous Outreach</span>
                  <span className="text-[10px] text-slate-400">Owner never knows your identity</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-amber-400 shrink-0" />
                <div>
                  <span className="font-bold text-white block">AI Market Valuation</span>
                  <span className="text-[10px] text-slate-400">Est. ~${estimatedValuationUsd} USD</span>
                </div>
              </div>
            </div>

            {errorMessage && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="e.g., Gideon Baffour"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">
                    Contact Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="e.g., gideon@celoxa.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-slate-300 block mb-1">
                    Your Maximum Acquisition Budget *
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      required
                      min="50"
                      step="50"
                      value={budgetAmount}
                      onChange={(e) => setBudgetAmount(e.target.value)}
                      placeholder="e.g., 1000"
                      className="w-full pl-3.5 pr-20 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-bold focus:outline-none focus:border-indigo-500"
                    />
                    <div className="absolute right-1 top-1 bottom-1 flex items-center">
                      <select
                        value={budgetCurrency}
                        onChange={(e) => setBudgetCurrency(e.target.value as 'USD' | 'GHS')}
                        className="h-full px-2 rounded-lg bg-slate-800 text-slate-200 text-xs font-bold border-0 focus:outline-none"
                      >
                        <option value="USD">USD ($)</option>
                        <option value="GHS">GHS (GH₵)</option>
                      </select>
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Our brokers will negotiate to acquire the domain at the lowest possible price below this ceiling.
                  </span>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">
                    Timeline Urgency
                  </label>
                  <select
                    value={urgency}
                    onChange={(e) => setUrgency(e.target.value as any)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-indigo-500"
                  >
                    <option value="urgent">Urgent (1 - 2 weeks)</option>
                    <option value="standard">Standard (30 days)</option>
                    <option value="flexible">Flexible (60+ days)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">
                  Intended Commercial / Brand Usage (Optional)
                </label>
                <input
                  type="text"
                  value={intendedUse}
                  onChange={(e) => setIntendedUse(e.target.value)}
                  placeholder="e.g., Fintech mobile app / E-commerce expansion"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">
                  Special Instructions or Target Registrant Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Mention any specific transfer deadlines, company background, or alternative spellings..."
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-800 gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-all"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold flex items-center gap-2 shadow-lg shadow-indigo-600/30 transition-all disabled:opacity-50"
                >
                  <Send className={`w-3.5 h-3.5 ${isSubmitting ? 'animate-pulse' : ''}`} />
                  <span>{isSubmitting ? 'Submitting Request...' : 'Initiate Broker Acquisition'}</span>
                </button>
              </div>
            </form>
          </>
        )}

      </div>
    </div>
  );
};
