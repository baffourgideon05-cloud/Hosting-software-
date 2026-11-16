import React, { useState, useEffect } from 'react';
import { 
  X, 
  Lock, 
  CheckCircle2, 
  Smartphone, 
  CreditCard, 
  Landmark, 
  ArrowRight, 
  Loader2, 
  ShieldCheck, 
  AlertCircle,
  AlertTriangle,
  ExternalLink,
  Zap,
  Check,
  Clock,
  Sparkles,
  Wallet,
  Coins,
  ArrowRightLeft
} from 'lucide-react';
import { PaystackConfig, Currency } from '../types';
import { CURRENCY_RATES, formatCurrencyAmount } from '../utils/domainSearchEngine';
import { systemDatabase } from '../services/systemDatabase';

export interface VerifiedPaystackResult {
  reference: string;
  paidAmount: number;
  currency: string;
  amountGhs: number;
  amountUsd: number;
  channel?: string;
  verified: boolean;
}

export interface PaystackCheckoutModalProps {
  /** Explicit amount in the target currency (e.g. 500 for 500 GHS) */
  amount?: number;
  /** Amount denominated in GHS */
  amountGhs?: number;
  /** Amount denominated in USD (e.g. 18.50 for $18.50) */
  amountInUsd?: number;
  /** Active selected currency */
  currency?: Currency | string;
  customerEmail?: string;
  customerName?: string;
  paystackConfig?: PaystackConfig;
  orderId?: string;
  invoiceNumber?: string;
  itemDescription?: string;
  purpose?: 'order' | 'wallet_deposit';
  description?: string;
  nonRefundableNotice?: boolean;
  isOpen?: boolean;
  autoLaunch?: boolean;
  onSuccess: (reference: string, verifiedPayment?: VerifiedPaystackResult) => void;
  onClose: () => void;
}

const cleanPaystackKey = (raw?: string): string =>
  (raw || '').replace(/[\u200B-\u200F\u202A-\u202E\uFEFF\s]/g, '').trim();

const readCookie = (name: string): string => {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(new RegExp(`(?:^|; )${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : '';
};

const ensureCsrfToken = async (): Promise<string> => {
  const existing = readCookie('XSRF-TOKEN');
  if (existing) return existing;
  try {
    const res = await fetch('/api/security/csrf-token', { credentials: 'include' });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data?.csrfToken) return String(data.csrfToken);
    }
  } catch {
    // Fallback to cookie if already set
  }
  return readCookie('XSRF-TOKEN');
};

export const PaystackCheckoutModal: React.FC<PaystackCheckoutModalProps> = ({
  amount,
  amountGhs,
  amountInUsd,
  currency = 'GHS',
  customerEmail = 'customer@celoxaghana.online',
  customerName = 'Valued Customer',
  paystackConfig,
  orderId,
  invoiceNumber,
  purpose = 'order',
  description,
  itemDescription,
  nonRefundableNotice = false,
  onSuccess,
  onClose,
}) => {
  const [effectiveOrderId] = useState<string>(
    () => orderId || invoiceNumber || `ORD-${Date.now().toString().slice(-6)}`
  );
  const effectiveDescription = description || itemDescription || `Order ${effectiveOrderId}`;
  const effectiveAmount = typeof amount === 'number' ? amount : (typeof amountGhs === 'number' ? amountGhs : undefined);
  const effectiveConfig = paystackConfig || systemDatabase.getPaymentSettings().paystack;

  const [serverPublicKey, setServerPublicKey] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [stepState, setStepState] = useState<'ready' | 'verifying' | 'success' | 'redirect_waiting'>('ready');
  const [errorMessage, setErrorMessage] = useState('');
  const [activeReference, setActiveReference] = useState<string>(`PSTK-${effectiveOrderId}-${Date.now()}`);
  const [authorizationUrl, setAuthorizationUrl] = useState<string>('');
  const [manualRefInput, setManualRefInput] = useState<string>('');
  const [showManualVerify, setShowManualVerify] = useState(false);
  const [showCurrencyBreakdown, setShowCurrencyBreakdown] = useState(false);
  const [selectedPayCurrency, setSelectedPayCurrency] = useState<'GHS' | 'USD' | 'NGN'>('GHS');

  const sanitizedEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((customerEmail || '').trim())
    ? customerEmail.trim()
    : 'customer@celoxaghana.online';

  const isWalletDeposit = purpose === 'wallet_deposit' || Boolean(effectiveOrderId && effectiveOrderId.startsWith('WAL')) || nonRefundableNotice;

  // -------------------------------------------------------------
  // ACCURATE CANONICAL MULTI-CURRENCY COMPUTATION ENGINE
  // -------------------------------------------------------------
  const activeCurrCode = (currency || 'GHS').toUpperCase();
  const rateInfo = CURRENCY_RATES[activeCurrCode] || CURRENCY_RATES.USD;
  const ghsRate = CURRENCY_RATES.GHS?.rate || 15.50;

  // 1. Calculate Base USD Value
  let computedUsd = 0;
  if (typeof effectiveAmount === 'number' && !isNaN(effectiveAmount) && effectiveAmount > 0) {
    if (activeCurrCode === 'USD') {
      computedUsd = effectiveAmount;
    } else if (activeCurrCode === 'GHS') {
      computedUsd = effectiveAmount / ghsRate;
    } else {
      const activeRate = rateInfo.rate || 1.0;
      computedUsd = effectiveAmount / activeRate;
    }
  } else if (typeof amountInUsd === 'number' && !isNaN(amountInUsd) && amountInUsd > 0) {
    computedUsd = amountInUsd;
  } else {
    computedUsd = 0;
  }

  // 2. Compute Exact Values in each currency
  const exactGhsAmount = (typeof effectiveAmount === 'number' && !isNaN(effectiveAmount) && activeCurrCode === 'GHS')
    ? effectiveAmount
    : Number((computedUsd * ghsRate).toFixed(2));

  const exactUsdAmount = (typeof effectiveAmount === 'number' && !isNaN(effectiveAmount) && activeCurrCode === 'USD')
    ? effectiveAmount
    : Number(computedUsd.toFixed(2));

  const exactEurAmount = Number((computedUsd * (CURRENCY_RATES.EUR?.rate || 0.92)).toFixed(2));
  const exactGbpAmount = Number((computedUsd * (CURRENCY_RATES.GBP?.rate || 0.79)).toFixed(2));
  const exactNgnAmount = Number((computedUsd * (CURRENCY_RATES.NGN?.rate || 1450.0)).toFixed(2));
  const exactCadAmount = Number((computedUsd * (CURRENCY_RATES.CAD?.rate || 1.36)).toFixed(2));

  // Primary user-facing selected amount
  let primaryDisplayAmount = '';
  if (activeCurrCode === 'GHS') {
    primaryDisplayAmount = `GH₵ ${exactGhsAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  } else if (activeCurrCode === 'USD') {
    primaryDisplayAmount = `$${exactUsdAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`;
  } else if (activeCurrCode === 'EUR') {
    primaryDisplayAmount = `€${exactEurAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  } else if (activeCurrCode === 'GBP') {
    primaryDisplayAmount = `£${exactGbpAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  } else if (activeCurrCode === 'NGN') {
    primaryDisplayAmount = `₦${exactNgnAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  } else {
    const customAmt = Number((computedUsd * rateInfo.rate).toFixed(2));
    primaryDisplayAmount = `${rateInfo.symbol} ${customAmt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  // Determine Paystack settlement charge
  const chargeAmount = selectedPayCurrency === 'GHS' 
    ? exactGhsAmount 
    : (selectedPayCurrency === 'USD' ? exactUsdAmount : exactNgnAmount);

  const chargeFormatted = selectedPayCurrency === 'GHS'
    ? `GH₵ ${exactGhsAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : (selectedPayCurrency === 'USD' 
        ? `$${exactUsdAmount.toFixed(2)} USD` 
        : `₦${exactNgnAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);

  // Active public key (sanitized against invisible Unicode marks/whitespace)
  const activePublicKey =
    cleanPaystackKey(serverPublicKey) ||
    cleanPaystackKey(effectiveConfig?.publicKey) ||
    'pk_live_93621f2292fc2f1396ddc18fea182881a6f55e1b';
  const isLiveMode = Boolean(activePublicKey && activePublicKey.startsWith('pk_live_')) || effectiveConfig?.environment === 'live';

  // Fetch authoritative sanitized Paystack public key & load Paystack Inline JS SDK dynamically
  useEffect(() => {
    let active = true;
    fetch('/api/payments/paystack/config', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.config?.publicKey) {
          const cleaned = cleanPaystackKey(data.config.publicKey);
          if (cleaned) setServerPublicKey(cleaned);
        }
      })
      .catch(() => {});

    const existingScript = document.querySelector('script[src="https://js.paystack.co/v1/inline.js"]');
    let addedScript: HTMLScriptElement | null = null;
    if (!existingScript) {
      addedScript = document.createElement('script');
      addedScript.src = 'https://js.paystack.co/v1/inline.js';
      addedScript.async = true;
      document.body.appendChild(addedScript);
    }
    return () => {
      active = false;
      if (addedScript && document.body.contains(addedScript)) {
        document.body.removeChild(addedScript);
      }
    };
  }, []);

  // Real Paystack API: Server Verification check
  const verifyTransactionOnServer = async (refToVerify: string) => {
    const cleanRef = (refToVerify || '').trim();
    if (!cleanRef) return;
    setIsProcessing(true);
    setStepState('verifying');
    setErrorMessage('');

    try {
      const csrfToken = await ensureCsrfToken();
      // 1. Authoritative Server Verification & Fulfillment
      const response = await fetch('/api/payments/verify-and-fulfill', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
        body: JSON.stringify({
          reference: cleanRef,
          orderId: effectiveOrderId,
          expectedAmount: chargeAmount,
          currency: selectedPayCurrency,
          customerEmail: sanitizedEmail,
          items: [
            {
              type: isWalletDeposit ? 'wallet' : 'domain',
              domainName: effectiveDescription?.includes('.') ? effectiveDescription.trim() : undefined,
              invoiceId: invoiceNumber,
            }
          ]
        })
      });

      const data = await response.json().catch(() => ({}));

      const buildVerifiedResult = (rawPaidAmount: number, rawCurrency: string, channel?: string): VerifiedPaystackResult => {
        const paidCurrency = (rawCurrency || selectedPayCurrency || 'GHS').toUpperCase();
        const paidUnits = Number(rawPaidAmount) > 0 ? Number(rawPaidAmount) : chargeAmount;
        let resolvedUsd = exactUsdAmount;
        let resolvedGhs = exactGhsAmount;
        if (paidCurrency === 'GHS') {
          resolvedGhs = Number(paidUnits.toFixed(2));
          resolvedUsd = Number((resolvedGhs / ghsRate).toFixed(2));
        } else if (paidCurrency === 'USD') {
          resolvedUsd = Number(paidUnits.toFixed(2));
          resolvedGhs = Number((resolvedUsd * ghsRate).toFixed(2));
        } else {
          const currRate = CURRENCY_RATES[paidCurrency]?.rate || ghsRate;
          resolvedUsd = Number((paidUnits / currRate).toFixed(2));
          resolvedGhs = Number((resolvedUsd * ghsRate).toFixed(2));
        }
        return {
          reference: cleanRef,
          paidAmount: Number(paidUnits.toFixed(2)),
          currency: paidCurrency,
          amountGhs: resolvedGhs,
          amountUsd: resolvedUsd,
          channel: channel || 'paystack',
          verified: true,
        };
      };

      if (response.ok && data.verified) {
        const verifiedResult = buildVerifiedResult(
          data.record?.paidAmount,
          data.record?.currency,
          data.record?.channel
        );
        setStepState('success');
        setIsProcessing(false);
        setTimeout(() => {
          onSuccess(cleanRef, verifiedResult);
        }, 1000);
      } else {
        // Fallback check against verification query if fulfillment had non-fatal status
        const verifyCheckRes = await fetch(`/api/payments/paystack/verify/${encodeURIComponent(cleanRef)}`, {
          credentials: 'include',
        });
        const verifyCheck = await verifyCheckRes.json().catch(() => ({}));

        if (verifyCheck.verified || verifyCheck.status === 'success') {
          const verifiedResult = buildVerifiedResult(
            verifyCheck.amount,
            verifyCheck.currency,
            verifyCheck.channel
          );
          setStepState('success');
          setIsProcessing(false);
          setTimeout(() => {
            onSuccess(cleanRef, verifiedResult);
          }, 1000);
        } else {
          setIsProcessing(false);
          setStepState('ready');
          setErrorMessage(
            data.message ||
              data.error ||
              verifyCheck.message ||
              verifyCheck.error ||
              'Payment could not be verified by Paystack yet. Please complete checkout or check your reference.'
          );
        }
      }
    } catch (err: any) {
      console.error('Paystack verification error:', err);
      setIsProcessing(false);
      setStepState('ready');
      setErrorMessage(err?.message || 'Network error occurred while verifying transaction with server.');
    }
  };

  // Server Hosted Paystack Initialization Fallback / Direct Link
  const initializeServerCheckout = async (generatedRef: string) => {
    try {
      const csrfToken = await ensureCsrfToken();
      const response = await fetch('/api/payments/paystack/initialize', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
        body: JSON.stringify({
          email: sanitizedEmail,
          amount: chargeAmount,
          currency: selectedPayCurrency,
          reference: generatedRef,
          metadata: {
            orderId: effectiveOrderId,
            customerName,
            purpose: isWalletDeposit ? 'wallet_deposit' : 'order',
            items: isWalletDeposit ? 'Prepaid Wallet Deposit (Non-Refundable)' : (effectiveDescription || 'Domain & Cloud Hosting Services'),
            amountGhs: exactGhsAmount,
            amountUsd: exactUsdAmount,
            exchangeRate: `1 USD = ${ghsRate} GHS`,
            nonRefundable: true,
          },
          callbackUrl: `${window.location.origin}/`,
        }),
      });

      const data = await response.json().catch(() => ({}));
      setIsProcessing(false);

      if (response.ok && data.authorization_url) {
        setAuthorizationUrl(data.authorization_url);
        setActiveReference(data.reference || generatedRef);
        setStepState('redirect_waiting');
        try {
          const link = document.createElement('a');
          link.href = data.authorization_url;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        } catch {
          // Hosted link button is rendered in redirect_waiting state
        }
      } else {
        setStepState('ready');
        setErrorMessage(
          data?.error ||
            data?.message ||
            `Paystack gateway rejected initialization (HTTP ${response.status}). Please verify your deposit amount and try again.`
        );
      }
    } catch (e: any) {
      setIsProcessing(false);
      setStepState('ready');
      setErrorMessage(e?.message || 'Unable to reach Paystack initialization server. Please check your connection and retry.');
    }
  };

  // Paystack Launch Handler (Direct Official Paystack Popup / Gateway)
  const handleLaunchPaystack = async (forceHostedRedirect = false) => {
    setErrorMessage('');

    if (!Number.isFinite(chargeAmount) || chargeAmount < 1) {
      setErrorMessage('Deposit amount must be at least 1.00 in the selected currency.');
      return;
    }

    if (!activePublicKey || !/^pk_(live|test)_[a-zA-Z0-9]+$/.test(activePublicKey)) {
      setErrorMessage('Paystack public key format is invalid or missing. Launching hosted Paystack session...');
      forceHostedRedirect = true;
    }

    setIsProcessing(true);

    const generatedRef = `PSTK-${effectiveOrderId}-${Date.now()}`;
    setActiveReference(generatedRef);

    const paystackPop = (window as any).PaystackPop;
    const amountInSubunits = Math.round(chargeAmount * 100);

    if (!forceHostedRedirect && paystackPop && typeof paystackPop.setup === 'function') {
      try {
        const handler = paystackPop.setup({
          key: activePublicKey,
          email: sanitizedEmail,
          amount: amountInSubunits, // Lowest currency subunit (pesewas/cents/kobo)
          currency: selectedPayCurrency,
          ref: generatedRef,
          metadata: {
            custom_fields: [
              { display_name: 'Order Reference', variable_name: 'order_id', value: effectiveOrderId },
              { display_name: 'Customer Name', variable_name: 'customer_name', value: customerName },
              { display_name: 'Payment Type', variable_name: 'payment_type', value: isWalletDeposit ? 'Wallet Deposit (Non-Refundable)' : 'Service Checkout' },
              { display_name: 'Amount in GHS', variable_name: 'amount_ghs', value: `GH₵ ${exactGhsAmount.toFixed(2)}` },
              { display_name: 'Amount in USD', variable_name: 'amount_usd', value: `$${exactUsdAmount.toFixed(2)}` },
              { display_name: 'Exchange Rate', variable_name: 'exchange_rate', value: `1 USD = ${ghsRate.toFixed(2)} GHS` },
              { display_name: 'Non-Refundable', variable_name: 'non_refundable', value: 'true' },
              { display_name: 'Platform', variable_name: 'platform', value: 'Celoxa Ghana / ApexDomain' },
            ],
          },
          onClose: () => {
            setIsProcessing(false);
            setErrorMessage('Paystack window was closed before payment completed. You can retry or switch to Paystack Hosted Checkout.');
          },
          callback: (response: any) => {
            const verifiedRef = response.reference || response.trxref || generatedRef;
            verifyTransactionOnServer(verifiedRef);
          },
        });

        setIsProcessing(false);
        handler.openIframe();
        return;
      } catch (err: any) {
        console.warn('Paystack popup setup issue, falling back to server redirect initialization:', err);
      }
    }

    await initializeServerCheckout(generatedRef);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* PREMIUM PAYSTACK BRANDED HEADER */}
        <div className="relative bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 text-white p-5 sm:p-6 border-b border-emerald-900/40">
          
          <div className="absolute top-0 right-0 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="flex items-start justify-between relative z-10">
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1.5">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {isLiveMode ? 'Paystack Gateway (Live)' : 'Paystack Sandbox'}
                </span>
                
                <span className="px-2 py-0.5 rounded-full bg-white/10 text-slate-300 text-[10px] font-mono font-bold">
                  {isWalletDeposit ? `Deposit #${effectiveOrderId}` : `Order #${effectiveOrderId}`}
                </span>

                {isWalletDeposit && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold flex items-center gap-1">
                    <Wallet className="w-3 h-3" /> Wallet Credit
                  </span>
                )}
              </div>

              {/* Exact Primary Display Amount */}
              <div className="flex items-baseline gap-2.5 mt-1 flex-wrap">
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                  {primaryDisplayAmount}
                </h2>
                {activeCurrCode !== 'USD' && (
                  <span className="text-xs font-bold text-emerald-300/90 font-mono">
                    ≈ ${exactUsdAmount.toFixed(2)} USD
                  </span>
                )}
              </div>

              {/* Exchange rate disclosure banner */}
              <div className="flex items-center gap-2 mt-2 text-[11px] text-slate-300">
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 font-mono text-[10px] text-emerald-300 font-bold flex items-center gap-1">
                  <Coins className="w-3 h-3" /> 1 USD = {ghsRate.toFixed(2)} GHS
                </span>
                <button
                  type="button"
                  onClick={() => setShowCurrencyBreakdown(!showCurrencyBreakdown)}
                  className="text-emerald-400 hover:text-emerald-300 underline font-medium text-[11px] flex items-center gap-1"
                >
                  <ArrowRightLeft className="w-3 h-3" />
                  {showCurrencyBreakdown ? 'Hide currency rates' : 'View all currencies'}
                </button>
              </div>

              <div className="text-xs text-slate-400 mt-2 flex items-center gap-1.5 font-medium">
                <span>Billing account:</span>
                <span className="text-emerald-300 font-bold font-mono">{sanitizedEmail}</span>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition-all"
              title="Close payment modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* MODAL MAIN CONTENT */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4">

          {/* MULTI-CURRENCY CONVERSION BREAKDOWN DRAWER */}
          {showCurrencyBreakdown && (
            <div className="p-4 rounded-2xl bg-slate-900 text-white border border-slate-700 space-y-3 animate-in slide-in-from-top-2">
              <div className="flex items-center justify-between text-xs border-b border-slate-800 pb-2">
                <span className="font-bold text-slate-300 flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5 text-emerald-400" /> Multi-Currency Valuation Matrix
                </span>
                <span className="text-[10px] font-mono text-emerald-400">Live Exchange Rates</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Ghanaian Cedi (GHS)</div>
                  <div className="font-mono font-black text-emerald-400 mt-0.5">GH₵ {exactGhsAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">US Dollar (USD)</div>
                  <div className="font-mono font-black text-white mt-0.5">${exactUsdAmount.toFixed(2)}</div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Euro (EUR)</div>
                  <div className="font-mono font-black text-white mt-0.5">€{exactEurAmount.toFixed(2)}</div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">British Pound (GBP)</div>
                  <div className="font-mono font-black text-white mt-0.5">£{exactGbpAmount.toFixed(2)}</div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Nigerian Naira (NGN)</div>
                  <div className="font-mono font-black text-white mt-0.5">₦{exactNgnAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Canadian Dollar (CAD)</div>
                  <div className="font-mono font-black text-white mt-0.5">CA${exactCadAmount.toFixed(2)}</div>
                </div>
              </div>

              {/* Settlement Currency Selector */}
              <div className="pt-2 border-t border-slate-800">
                <label className="text-[11px] font-bold text-slate-300 block mb-1.5">
                  Paystack Settlement Currency:
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedPayCurrency('GHS')}
                    className={`py-1.5 px-3 rounded-xl text-xs font-bold transition-all ${
                      selectedPayCurrency === 'GHS'
                        ? 'bg-emerald-600 text-white font-black shadow'
                        : 'bg-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    GHS (MoMo & Local Cards)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPayCurrency('USD')}
                    className={`py-1.5 px-3 rounded-xl text-xs font-bold transition-all ${
                      selectedPayCurrency === 'USD'
                        ? 'bg-emerald-600 text-white font-black shadow'
                        : 'bg-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    USD (Intl Cards)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPayCurrency('NGN')}
                    className={`py-1.5 px-3 rounded-xl text-xs font-bold transition-all ${
                      selectedPayCurrency === 'NGN'
                        ? 'bg-emerald-600 text-white font-black shadow'
                        : 'bg-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    NGN (Naira)
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* NON-REFUNDABLE NOTICE FOR WALLET DEPOSITS */}
          {isWalletDeposit && (
            <div className="p-3.5 rounded-2xl bg-amber-500/10 dark:bg-amber-950/40 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs space-y-1.5 animate-in fade-in">
              <div className="flex items-center gap-1.5 font-black uppercase tracking-wider text-[11px] text-amber-800 dark:text-amber-300">
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                <span>Non-Refundable Policy Notice</span>
              </div>
              <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
                All wallet deposit payments are <strong>strictly final and non-refundable</strong>. Once confirmed, funds will be instantly credited to your prepaid wallet balance and can be used at any time for domain registrations, renewals, hosting subscriptions, and cloud services.
              </p>
            </div>
          )}

          {errorMessage && (
            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs font-semibold flex items-center gap-2.5 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* STATE 1: READY TO LAUNCH PAYSTACK */}
          {stepState === 'ready' && (
            <div className="space-y-4 animate-in fade-in">
              
              {/* Official Paystack Features Card */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-emerald-500" /> Supported Channels on Paystack:
                  </span>
                  <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                    Zero Extra Fees
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                  <button
                    type="button"
                    onClick={() => handleLaunchPaystack(false)}
                    disabled={isProcessing}
                    className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-amber-400 hover:bg-amber-50/50 dark:hover:bg-amber-950/20 flex flex-col items-center gap-1.5 transition-all shadow-sm group"
                  >
                    <Smartphone className="w-4 h-4 text-amber-500 group-hover:scale-110 transition-transform" />
                    <span className="font-bold text-[11px] text-slate-800 dark:text-slate-200">MTN MoMo</span>
                    <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-extrabold">1-Tap Pay</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLaunchPaystack(false)}
                    disabled={isProcessing}
                    className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-rose-400 hover:bg-rose-50/50 dark:hover:bg-rose-950/20 flex flex-col items-center gap-1.5 transition-all shadow-sm group"
                  >
                    <Smartphone className="w-4 h-4 text-red-500 group-hover:scale-110 transition-transform" />
                    <span className="font-bold text-[11px] text-slate-800 dark:text-slate-200">Telecel Cash</span>
                    <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-extrabold">1-Tap Pay</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLaunchPaystack(false)}
                    disabled={isProcessing}
                    className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 hover:bg-blue-50/50 dark:hover:bg-blue-950/20 flex flex-col items-center gap-1.5 transition-all shadow-sm group"
                  >
                    <CreditCard className="w-4 h-4 text-blue-500 group-hover:scale-110 transition-transform" />
                    <span className="font-bold text-[11px] text-slate-800 dark:text-slate-200">Cards (Visa/MC)</span>
                    <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-extrabold">Instant</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLaunchPaystack(false)}
                    disabled={isProcessing}
                    className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-purple-400 hover:bg-purple-50/50 dark:hover:bg-purple-950/20 flex flex-col items-center gap-1.5 transition-all shadow-sm group"
                  >
                    <Landmark className="w-4 h-4 text-purple-500 group-hover:scale-110 transition-transform" />
                    <span className="font-bold text-[11px] text-slate-800 dark:text-slate-200">Bank / USSD</span>
                    <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-extrabold">Instant</span>
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300 text-xs flex items-center justify-between">
                  <span className="font-bold">Paystack gateway will charge:</span>
                  <span className="font-mono font-black text-sm text-emerald-600 dark:text-emerald-400">{chargeFormatted}</span>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  {isWalletDeposit 
                    ? 'Clicking below securely connects to Paystack to complete your instant wallet deposit. Your balance updates automatically upon authorization.'
                    : 'Clicking the button below securely launches the official Paystack checkout interface to complete your payment with instant automated service provisioning.'}
                </p>
              </div>

              {/* PRIMARY ACTION BUTTON */}
              <button
                type="button"
                onClick={() => handleLaunchPaystack(false)}
                disabled={isProcessing}
                className="w-full py-4 px-6 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-sm rounded-2xl shadow-xl shadow-emerald-600/25 flex items-center justify-center gap-2.5 transition-all hover:scale-[1.01] active:scale-[0.99]"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Connecting to Paystack...</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-5 h-5 text-amber-300" />
                    <span>{isWalletDeposit ? `Deposit ${chargeFormatted} with Paystack` : `Pay ${chargeFormatted} with Paystack`}</span>
                    <ArrowRight className="w-5 h-5 ml-1" />
                  </>
                )}
              </button>

              {/* DIRECT HOSTED REDIRECT FALLBACK + MANUAL VERIFY TOGGLE */}
              <div className="pt-1 flex flex-col items-center gap-2 text-center">
                <button
                  type="button"
                  onClick={() => handleLaunchPaystack(true)}
                  disabled={isProcessing}
                  className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Popup blocked? Pay on Paystack Hosted Page instead</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowManualVerify(!showManualVerify)}
                  className="text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 font-medium underline underline-offset-4"
                >
                  {showManualVerify ? 'Hide manual verification' : 'Already completed payment in another window? Enter reference'}
                </button>

                {showManualVerify && (
                  <div className="mt-3 p-4 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2 text-left animate-in fade-in">
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">
                      Paystack Reference ID
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="e.g. PSTK-1234567890"
                        value={manualRefInput}
                        onChange={(e) => setManualRefInput(e.target.value)}
                        className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => verifyTransactionOnServer(manualRefInput)}
                        disabled={!manualRefInput.trim() || isProcessing}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl"
                      >
                        Verify
                      </button>
                    </div>
                  </div>
                )}
              </div>

            </div>
          )}

          {/* STATE 2: VERIFYING PAYMENT */}
          {stepState === 'verifying' && (
            <div className="py-12 flex flex-col items-center justify-center text-center space-y-3 animate-in fade-in">
              <div className="relative">
                <div className="w-16 h-16 rounded-full bg-emerald-500/20 flex items-center justify-center animate-pulse">
                  <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
                </div>
              </div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">Verifying Paystack Payment...</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
                Querying Paystack's transaction ledger for <span className="font-mono font-bold text-emerald-500">{activeReference}</span>
              </p>
            </div>
          )}

          {/* STATE 3: REDIRECT WAITING */}
          {stepState === 'redirect_waiting' && (
            <div className="py-6 flex flex-col items-center justify-center text-center space-y-4 animate-in fade-in">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                <Clock className="w-7 h-7 animate-pulse" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-black text-slate-900 dark:text-white">Payment Window Opened</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                  Complete authorization on the opened Paystack tab. When done, click the button below to verify and credit your account.
                </p>
              </div>

              {authorizationUrl && (
                <a
                  href={authorizationUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 font-bold text-xs flex items-center gap-1.5 hover:underline"
                >
                  <span>Re-open Paystack Checkout Page</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}

              <button
                type="button"
                onClick={() => verifyTransactionOnServer(activeReference)}
                className="w-full py-3.5 px-6 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-xl shadow-lg flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4" />
                <span>I have completed payment - Verify Now</span>
              </button>
            </div>
          )}

          {/* STATE 4: SUCCESS */}
          {stepState === 'success' && (
            <div className="py-8 flex flex-col items-center justify-center text-center space-y-3 animate-in zoom-in-95">
              <div className="w-16 h-16 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-xl shadow-emerald-500/30">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <h3 className="text-xl font-black text-slate-900 dark:text-white">
                {isWalletDeposit ? 'Deposit Confirmed & Credited!' : 'Payment Verified Successfully!'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                Paystack Reference: <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">{activeReference}</span>
              </p>
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-300 font-semibold">
                {isWalletDeposit ? 'Prepaid funds have been credited to your active wallet balance.' : 'Automated provisioning has been initiated.'}
              </div>
            </div>
          )}

        </div>

        {/* SECURE FOOTER BADGE */}
        <div className="p-3.5 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-emerald-500" />
            <span>256-bit SSL Encrypted • PCI-DSS Level 1 Compliant</span>
          </div>
          <span className="font-mono font-semibold text-slate-600 dark:text-slate-400">Paystack Ghana</span>
        </div>

      </div>
    </div>
  );
};
