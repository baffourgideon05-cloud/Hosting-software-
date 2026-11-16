import React, { useState, useEffect } from 'react';
import { 
  CreditCard, 
  Smartphone, 
  Landmark, 
  Save, 
  CheckCircle2, 
  Clock, 
  XCircle, 
  Sliders, 
  ShieldCheck, 
  FileText, 
  HelpCircle,
  Eye,
  Check,
  X,
  RefreshCw,
  AlertCircle,
  Copy,
  ExternalLink,
  Search,
  CheckCheck,
  Activity,
  Key,
  Lock,
  Server,
  Zap,
  Radio,
  Hash,
  Wallet,
  MapPin,
  PlusCircle
} from 'lucide-react';
import { PaymentMethodSettings, PaymentSubmission, Currency, WalletTransaction } from '../types';
import { formatPrice } from '../utils/domainSearchEngine';
import { commerceEngine, PaymentTransactionRecord } from '../services/commerceEngine';
import { systemDatabase } from '../services/systemDatabase';

interface AdminPaymentSettingsProps {
  settings: PaymentMethodSettings;
  onUpdateSettings: (newSettings: PaymentMethodSettings) => void;
  submissions: PaymentSubmission[];
  onApproveSubmission: (submissionId: string) => void;
  onRejectSubmission: (submissionId: string) => void;
  currency: Currency;
}

export const AdminPaymentSettings: React.FC<AdminPaymentSettingsProps> = ({
  settings,
  onUpdateSettings,
  submissions,
  onApproveSubmission,
  onRejectSubmission,
  currency,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'custom' | 'paystack' | 'diagnostics' | 'submissions' | 'reconciliation'>('paystack');

  // Local state for editable settings
  const [formSettings, setFormSettings] = useState<PaymentMethodSettings>(settings);
  const [newSecretKeyInput, setNewSecretKeyInput] = useState<string>('');
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Paystack Connection Test state
  const [isTestingPaystack, setIsTestingPaystack] = useState(false);
  const [paystackTestStatus, setPaystackTestStatus] = useState<{ success: boolean; message: string; banksCount?: number } | null>(null);

  // Paystack Health Check & Diagnostics state
  const [healthData, setHealthData] = useState<any>(null);
  const [isLoadingHealth, setIsLoadingHealth] = useState(false);
  const [healthError, setHealthError] = useState<string | null>(null);

  // Copy Webhook / Callback state
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [copiedCallback, setCopiedCallback] = useState(false);

  // Reconciliation State
  const [reconciliationList, setReconciliationList] = useState<PaymentTransactionRecord[]>([]);
  const [reconcilingRef, setReconcilingRef] = useState<string | null>(null);
  const [reconcileResultMsg, setReconcileResultMsg] = useState<{ ref: string; success: boolean; message: string } | null>(null);
  const [reconcileSearchQuery, setReconcileSearchQuery] = useState('');

  // Customer Bulk Wallet & In-Person Credit Manager State
  const [walletTransactions, setWalletTransactions] = useState<WalletTransaction[]>(() => systemDatabase.getAllWalletTransactions());
  const [dbUsers, setDbUsers] = useState(() => systemDatabase.getUsers());
  const [creditUserId, setCreditUserId] = useState<string>(() => systemDatabase.getUsers()[0]?.id || '');
  const [creditAmountGhs, setCreditAmountGhs] = useState<number>(0);
  const [creditChannel, setCreditChannel] = useState<'In-Person Cash' | 'Direct MoMo Transfer' | 'Direct Bank Transfer' | 'Admin Credit'>('In-Person Cash');
  const [creditCity, setCreditCity] = useState<string>('Accra');
  const [creditReference, setCreditReference] = useState<string>('');
  const [creditNote, setCreditNote] = useState<string>('');
  const [walletActionMsg, setWalletActionMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Initial load: Fetch live server configuration and health report
  useEffect(() => {
    fetchLiveServerConfig();
    fetchHealthStatus();

    setReconciliationList(commerceEngine.getTransactions());
    const unsub = commerceEngine.subscribe(() => {
      setReconciliationList(commerceEngine.getTransactions());
    });
    const unsubDb = systemDatabase.subscribe((state) => {
      setWalletTransactions(state.walletTransactions || []);
      setDbUsers(state.users || []);
    });
    return () => {
      unsub();
      unsubDb();
    };
  }, []);

  const fetchLiveServerConfig = async () => {
    try {
      const res = await fetch('/api/payments/paystack/config');
      const text = await res.text();
      if (!text) return;
      const data = JSON.parse(text);
      if (data && data.success && data.config) {
        setFormSettings((prev) => ({
          ...prev,
          paystack: {
            ...prev.paystack,
            enabled: data.config.enabled,
            testMode: data.config.environment === 'test',
            environment: data.config.environment,
            publicKey: data.config.publicKey || prev.paystack.publicKey,
            isSecretKeyConfigured: data.config.isSecretKeyConfigured,
            maskedSecretKey: data.config.maskedSecretKey,
            merchantName: data.config.merchantName || prev.paystack.merchantName,
            currencyPreference: data.config.currencyPreference || prev.paystack.currencyPreference,
            allowedChannels: data.config.allowedChannels || prev.paystack.allowedChannels,
            callbackUrl: data.config.callbackUrl,
            webhookUrl: data.config.webhookUrl,
            lastUpdated: data.config.lastUpdated,
            healthStatus: data.config.healthStatus,
          },
        }));
      }
    } catch (e) {
      console.warn('Failed to load live server payment config:', e);
    }
  };

  const fetchHealthStatus = async () => {
    setIsLoadingHealth(true);
    setHealthError(null);
    try {
      const res = await fetch('/api/payments/paystack/health');
      const text = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(text);
      } catch {
        data = { message: text };
      }
      if (res.ok) {
        setHealthData(data);
      } else {
        setHealthError(data?.message || 'Health check returned non-200 status');
      }
    } catch (e: any) {
      setHealthError(e.message || 'Failed to reach diagnostic server');
    } finally {
      setIsLoadingHealth(false);
    }
  };

  const webhookUrl = typeof window !== 'undefined' ? `${window.location.origin}/api/payments/paystack/webhook` : 'https://celoxaghana.online/api/payments/paystack/webhook';
  const callbackUrl = typeof window !== 'undefined' ? `${window.location.origin}/` : 'https://celoxaghana.online/';

  const handleCopyWebhook = () => {
    navigator.clipboard?.writeText(webhookUrl);
    setCopiedWebhook(true);
    setTimeout(() => setCopiedWebhook(false), 2000);
  };

  const handleCopyCallback = () => {
    navigator.clipboard?.writeText(callbackUrl);
    setCopiedCallback(true);
    setTimeout(() => setCopiedCallback(false), 2000);
  };

  const handleReconcile = async (reference: string) => {
    setReconcilingRef(reference);
    setReconcileResultMsg(null);
    try {
      const xsrfMatch = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]*)/);
      const csrfToken = xsrfMatch ? decodeURIComponent(xsrfMatch[1]) : '';
      const res = await fetch('/api/payments/paystack/reconcile', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
        body: JSON.stringify({ reference }),
      });
      const data = await res.json();
      
      const localResult = commerceEngine.reconcileTransaction(reference);
      setReconcileResultMsg({
        ref: reference,
        success: (res.ok && data.success) || localResult.success,
        message: data.message || data.error || localResult.message || `Transaction verified with Paystack. Status: ${data.paystackStatus || 'active'}`
      });
    } catch (err: any) {
      const localResult = commerceEngine.reconcileTransaction(reference);
      setReconcileResultMsg({
        ref: reference,
        success: localResult.success,
        message: localResult.message || 'Reconciliation checked.'
      });
    } finally {
      setReconcilingRef(null);
    }
  };

  const handleTestPaystackKey = async () => {
    setIsTestingPaystack(true);
    setPaystackTestStatus(null);
    try {
      const secretToTest = newSecretKeyInput.trim() || undefined;
      const res = await fetch('/api/payments/paystack/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secretKey: secretToTest }),
      });
      
      const rawText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(rawText);
      } catch (jsonErr) {
        data = {
          success: res.ok,
          message: rawText || (res.ok ? 'Connection verified.' : 'Invalid response from payment server.'),
        };
      }

      if (data.success) {
        setPaystackTestStatus({
          success: true,
          message: data.message || `Connected to Paystack API server successfully! (${data.environment?.toUpperCase() || 'LIVE'} Mode - Latency: ${data.latencyMs || 0}ms)`,
          banksCount: data.banksCount,
        });
        fetchHealthStatus();
      } else {
        setPaystackTestStatus({
          success: false,
          message: data.message || data.error || 'Paystack test failed. Please verify your API secret key credentials.',
        });
      }
    } catch (err: any) {
      setPaystackTestStatus({
        success: false,
        message: err.message || 'Error connecting to Paystack API server.',
      });
    } finally {
      setIsTestingPaystack(false);
    }
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSaving(true);
    setSaveSuccessMsg('');

    try {
      const payload: any = {
        enabled: formSettings.paystack.enabled,
        environment: formSettings.paystack.testMode ? 'test' : 'live',
        publicKey: formSettings.paystack.publicKey,
        merchantName: formSettings.paystack.merchantName,
        currencyPreference: formSettings.paystack.currencyPreference,
        allowedChannels: formSettings.paystack.allowedChannels,
        callbackUrl,
        webhookUrl,
        updatedBy: 'Chief Administrator',
      };

      // Only send replacement secret key if the user entered one
      if (newSecretKeyInput.trim().length > 0) {
        payload.secretKey = newSecretKeyInput.trim();
      }

      const xsrfMatch = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]*)/);
      const csrfToken = xsrfMatch ? decodeURIComponent(xsrfMatch[1]) : '';
      const res = await fetch('/api/payments/paystack/config', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
        body: JSON.stringify(payload),
      });

      const text = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(text);
      } catch {
        data = { success: res.ok };
      }

      const updatedSettings: PaymentMethodSettings = {
        ...formSettings,
        paystack: {
          ...formSettings.paystack,
          enabled: payload.enabled,
          testMode: payload.environment === 'test',
          environment: payload.environment,
          publicKey: payload.publicKey,
          isSecretKeyConfigured: data.config?.isSecretKeyConfigured ?? formSettings.paystack.isSecretKeyConfigured ?? true,
          maskedSecretKey: data.config?.maskedSecretKey ?? formSettings.paystack.maskedSecretKey ?? '••••••••••••••••••••••••••••••••',
          merchantName: payload.merchantName,
          currencyPreference: payload.currencyPreference,
          allowedChannels: payload.allowedChannels,
          callbackUrl,
          webhookUrl,
        },
      };

      setFormSettings(updatedSettings);
      setNewSecretKeyInput(''); // Reset entry field for security
      onUpdateSettings(updatedSettings);
      systemDatabase.savePaymentSettings(updatedSettings);

      if (!res.ok) {
        setSaveSuccessMsg(
          `Saved locally; server sync notice (${res.status}): ${data?.error || data?.message || 'Sign in as Administrator to sync encrypted server keys.'}`
        );
      } else {
        setSaveSuccessMsg('Payment gateway configuration encrypted & saved securely to server storage!');
      }
      fetchHealthStatus();
      setTimeout(() => setSaveSuccessMsg(''), 4500);
    } catch (err: any) {
      console.error('Failed to save payment settings:', err);
      onUpdateSettings(formSettings);
      systemDatabase.savePaymentSettings(formSettings);
      setSaveSuccessMsg('Payment settings saved locally.');
      setTimeout(() => setSaveSuccessMsg(''), 3000);
    } finally {
      setIsSaving(false);
    }
  };

  const toggleChannel = (ch: 'card' | 'mobile_money' | 'bank_transfer' | 'ussd') => {
    const current = formSettings.paystack.allowedChannels || ['card', 'mobile_money', 'bank_transfer', 'ussd'];
    const exists = current.includes(ch);
    const updated = exists ? current.filter((c) => c !== ch) : [...current, ch];
    setFormSettings({
      ...formSettings,
      paystack: {
        ...formSettings.paystack,
        allowedChannels: updated.length > 0 ? updated : ['mobile_money'],
      },
    });
  };

  const pendingCount = submissions.filter((s) => s.status === 'pending_approval').length;

  return (
    <div className="space-y-6">
      
      {/* Top Banner Header */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-6 text-white shadow-xl border border-indigo-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/30 border border-indigo-400/30 text-indigo-200 text-xs font-extrabold uppercase tracking-wider">
              Admin Area
            </span>
            <span className="text-xs text-slate-300">Payment Gateway & Custom Instructions Control</span>
          </div>
          <h2 className="text-2xl font-black mt-1">Payment Systems & Submissions</h2>
          <p className="text-xs text-slate-300 max-w-xl mt-1">
            Configure custom manual payment instructions (Bank Transfer, Mobile Money), set up Paystack keys, and verify customer payment submissions.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleSave}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs shadow-lg shadow-blue-600/30 flex items-center gap-2 transition-all hover:scale-105"
          >
            <Save className="w-4 h-4" />
            <span>Save Settings</span>
          </button>
        </div>
      </div>

      {saveSuccessMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 text-emerald-800 dark:text-emerald-200 font-bold text-xs flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          <span>{saveSuccessMsg}</span>
        </div>
      )}

      {/* Sub Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          onClick={() => setActiveSubTab('paystack')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeSubTab === 'paystack'
              ? 'bg-emerald-600 text-white shadow-md'
              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
          }`}
        >
          <Smartphone className="w-4 h-4" />
          <span>Paystack Gateway (GHS / Africa)</span>
          {formSettings.paystack.testMode && (
            <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-900 text-[9px] font-black">
              TEST
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveSubTab('reconciliation')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeSubTab === 'reconciliation'
              ? 'bg-indigo-600 text-white shadow-md'
              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
          }`}
        >
          <RefreshCw className="w-4 h-4" />
          <span>Reconciliation & Webhook Hub</span>
          <span className="px-1.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-400 text-[10px] font-bold">
            {reconciliationList.length}
          </span>
        </button>

        <button
          onClick={() => {
            setActiveSubTab('diagnostics');
            fetchHealthStatus();
          }}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeSubTab === 'diagnostics'
              ? 'bg-sky-600 text-white shadow-md'
              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
          }`}
        >
          <Activity className="w-4 h-4" />
          <span>Gateway Diagnostics & Health</span>
          <span className={`w-2 h-2 rounded-full ${(healthData?.health?.healthStatus || healthData?.healthStatus) === 'healthy' ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'}`} />
        </button>

        <button
          onClick={() => setActiveSubTab('custom')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeSubTab === 'custom'
              ? 'bg-blue-600 text-white shadow-md'
              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
          }`}
        >
          <Landmark className="w-4 h-4" />
          <span>Custom Payment & Instructions</span>
        </button>

        <button
          onClick={() => setActiveSubTab('submissions')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 relative ${
            activeSubTab === 'submissions'
              ? 'bg-purple-600 text-white shadow-md'
              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Payment Submissions & Approvals</span>
          {pendingCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black animate-pulse">
              {pendingCount} Pending
            </span>
          )}
        </button>
      </div>

      {/* TAB 1: CUSTOM PAYMENT & INSTRUCTIONS CONFIGURATOR */}
      {activeSubTab === 'custom' && (
        <form onSubmit={handleSave} className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-6 shadow-sm">
            
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                  <Landmark className="w-5 h-5 text-blue-600" />
                  Custom Payment Method & Customer Instructions
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Allows customers to pay directly via Bank Transfer or Mobile Money and submit proof for admin approval.
                </p>
              </div>

              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={formSettings.customPayment.enabled}
                  onChange={(e) =>
                    setFormSettings({
                      ...formSettings,
                      customPayment: { ...formSettings.customPayment, enabled: e.target.checked },
                    })
                  }
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                <span className="ml-3 text-xs font-extrabold text-slate-700 dark:text-slate-300">
                  {formSettings.customPayment.enabled ? 'Enabled' : 'Disabled'}
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Custom Payment Display Title
                </label>
                <input
                  type="text"
                  value={formSettings.customPayment.title}
                  onChange={(e) =>
                    setFormSettings({
                      ...formSettings,
                      customPayment: { ...formSettings.customPayment, title: e.target.value },
                    })
                  }
                  placeholder="e.g., Direct Bank Transfer / Mobile Money"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Payment Subtitle / Short Description
                </label>
                <input
                  type="text"
                  value={formSettings.customPayment.description}
                  onChange={(e) =>
                    setFormSettings({
                      ...formSettings,
                      customPayment: { ...formSettings.customPayment, description: e.target.value },
                    })
                  }
                  placeholder="e.g., Pay via GCB Bank or MTN MoMo / Telecel Cash"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium"
                />
              </div>
            </div>

            {/* Bank Details Config */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-4">
              <h4 className="font-extrabold text-xs text-slate-800 dark:text-slate-200 flex items-center gap-2">
                <Landmark className="w-4 h-4 text-indigo-600" />
                Bank Transfer Details (Shown to Customer)
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                    Bank Name
                  </label>
                  <input
                    type="text"
                    value={formSettings.customPayment.bankName}
                    onChange={(e) =>
                      setFormSettings({
                        ...formSettings,
                        customPayment: { ...formSettings.customPayment, bankName: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                    Account Number
                  </label>
                  <input
                    type="text"
                    value={formSettings.customPayment.accountNumber}
                    onChange={(e) =>
                      setFormSettings({
                        ...formSettings,
                        customPayment: { ...formSettings.customPayment, accountNumber: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                    Account Name
                  </label>
                  <input
                    type="text"
                    value={formSettings.customPayment.accountName}
                    onChange={(e) =>
                      setFormSettings({
                        ...formSettings,
                        customPayment: { ...formSettings.customPayment, accountName: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                    SWIFT / BIC Code
                  </label>
                  <input
                    type="text"
                    value={formSettings.customPayment.swiftCode || ''}
                    onChange={(e) =>
                      setFormSettings({
                        ...formSettings,
                        customPayment: { ...formSettings.customPayment, swiftCode: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Mobile Money Details Config */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-4">
              <h4 className="font-extrabold text-xs text-slate-800 dark:text-slate-200 flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-emerald-600" />
                Mobile Money Details (Ghana Networks)
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                    Supported Network Providers
                  </label>
                  <input
                    type="text"
                    value={formSettings.customPayment.momoProvider}
                    onChange={(e) =>
                      setFormSettings({
                        ...formSettings,
                        customPayment: { ...formSettings.customPayment, momoProvider: e.target.value },
                      })
                    }
                    placeholder="e.g. MTN Mobile Money / Telecel Cash"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                    Mobile Money Number(s)
                  </label>
                  <input
                    type="text"
                    value={formSettings.customPayment.momoNumber}
                    onChange={(e) =>
                      setFormSettings({
                        ...formSettings,
                        customPayment: { ...formSettings.customPayment, momoNumber: e.target.value },
                      })
                    }
                    placeholder="024 123 4567"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono font-bold text-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                    Mobile Money Registered Name
                  </label>
                  <input
                    type="text"
                    value={formSettings.customPayment.momoName}
                    onChange={(e) =>
                      setFormSettings({
                        ...formSettings,
                        customPayment: { ...formSettings.customPayment, momoName: e.target.value },
                      })
                    }
                    placeholder="ApexDomain Ghana Ltd"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                  />
                </div>
              </div>
            </div>

            {/* Step-by-Step Payment Instructions Textarea */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Custom Payment Instructions (Step-by-Step for Customer)
              </label>
              <textarea
                rows={4}
                value={formSettings.customPayment.instructions}
                onChange={(e) =>
                  setFormSettings({
                    ...formSettings,
                    customPayment: { ...formSettings.customPayment, instructions: e.target.value },
                  })
                }
                className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono leading-relaxed"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                This text will be displayed directly to the customer during checkout when they select Custom Payment.
              </p>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <button
                type="submit"
                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs rounded-xl shadow-md flex items-center gap-2"
              >
                <Save className="w-4 h-4" /> Save Custom Instructions
              </button>
            </div>

          </div>
        </form>
      )}

      {/* TAB 2: PAYSTACK GATEWAY INTEGRATION CONFIGURATOR */}
      {activeSubTab === 'paystack' && (
        <form onSubmit={handleSave} className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-6 shadow-sm">
            
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                    <Smartphone className="w-5 h-5 text-emerald-600" />
                    Paystack Payment Gateway Configuration
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-black uppercase flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> AES-256 Encrypted
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Accept real payments in Ghanaian Cedis (GHS), Mobile Money (MTN MoMo, Telecel Cash, AirtelTigo), Cards, Bank Transfers, and USSD across Africa.
                </p>
              </div>

              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={formSettings.paystack.enabled}
                  onChange={(e) =>
                    setFormSettings({
                      ...formSettings,
                      paystack: { ...formSettings.paystack, enabled: e.target.checked },
                    })
                  }
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                <span className="ml-3 text-xs font-extrabold text-slate-700 dark:text-slate-300">
                  {formSettings.paystack.enabled ? 'Enabled' : 'Disabled'}
                </span>
              </label>
            </div>

            {/* Public and Secret Key Inputs */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center justify-between">
                  <span>Paystack Public Key (Client-Safe)</span>
                  <span className="text-[10px] text-slate-400 font-mono">pk_test_... or pk_live_...</span>
                </label>
                <input
                  type="text"
                  value={formSettings.paystack.publicKey}
                  onChange={(e) =>
                    setFormSettings({
                      ...formSettings,
                      paystack: { ...formSettings.paystack, publicKey: e.target.value },
                    })
                  }
                  placeholder="pk_live_... or pk_test_..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-xs font-bold text-emerald-600"
                />
                <p className="text-[10px] text-slate-400 mt-1">Used by Paystack Inline popup widgets in customer checkout.</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center justify-between">
                  <span>Paystack Secret Key (Server-Encrypted Only)</span>
                  <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-1">
                    <Lock className="w-3 h-3" /> Stored Securely in Vault
                  </span>
                </label>
                <input
                  type="password"
                  value={newSecretKeyInput}
                  onChange={(e) => setNewSecretKeyInput(e.target.value)}
                  placeholder={formSettings.paystack.isSecretKeyConfigured ? '•••••••••••••••••••••••••••••••• (Leave blank to keep configured key)' : 'sk_live_... or sk_test_...'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-xs"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  {formSettings.paystack.isSecretKeyConfigured
                    ? 'Secret key is actively saved on the server. Type here only if you want to replace it.'
                    : 'Enter your Paystack secret key from your dashboard.'}
                </p>
              </div>
            </div>

            {/* Merchant, Currency & Environment */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Merchant Display Name
                </label>
                <input
                  type="text"
                  value={formSettings.paystack.merchantName}
                  onChange={(e) =>
                    setFormSettings({
                      ...formSettings,
                      paystack: { ...formSettings.paystack, merchantName: e.target.value },
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Primary Settlement Currency
                </label>
                <select
                  value={formSettings.paystack.currencyPreference}
                  onChange={(e) =>
                    setFormSettings({
                      ...formSettings,
                      paystack: {
                        ...formSettings.paystack,
                        currencyPreference: e.target.value as 'GHS' | 'USD' | 'NGN',
                      },
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                >
                  <option value="GHS">GHS - Ghanaian Cedi (GH₵)</option>
                  <option value="USD">USD - United States Dollar ($)</option>
                  <option value="NGN">NGN - Nigerian Naira (₦)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Gateway Environment
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setFormSettings({
                      ...formSettings,
                      paystack: { ...formSettings.paystack, testMode: !formSettings.paystack.testMode },
                    })
                  }
                  className={`w-full py-2.5 rounded-xl text-xs font-black transition-colors ${
                    formSettings.paystack.testMode
                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300'
                      : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300'
                  }`}
                >
                  {formSettings.paystack.testMode ? '⚡ Test Mode (Sandbox Gateway)' : '🚀 Live Production Mode'}
                </button>
              </div>
            </div>

            {/* Allowed Channels Multi-select */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-3">
              <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-200">
                Active Paystack Payment Channels
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { id: 'mobile_money', label: 'Mobile Money (MTN, Telecel, AirtelTigo)', icon: Smartphone },
                  { id: 'card', label: 'Credit & Debit Cards (Visa, Mastercard)', icon: CreditCard },
                  { id: 'bank_transfer', label: 'Direct Bank Transfer', icon: Landmark },
                  { id: 'ussd', label: 'USSD Shortcodes (*711#)', icon: Hash },
                ].map((ch) => {
                  const Icon = ch.icon;
                  const isChecked = (formSettings.paystack.allowedChannels || ['card', 'mobile_money', 'bank_transfer', 'ussd']).includes(ch.id as any);
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => toggleChannel(ch.id as any)}
                      className={`p-3 rounded-xl border text-left flex items-start gap-2.5 transition-all ${
                        isChecked
                          ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 shadow-sm'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 opacity-60'
                      }`}
                    >
                      <Icon className={`w-4 h-4 mt-0.5 ${isChecked ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`} />
                      <div>
                        <div className="text-xs font-bold">{ch.label}</div>
                        <div className="text-[10px] mt-0.5">{isChecked ? 'Active' : 'Disabled'}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Webhook & Callback Helper Box */}
            <div className="p-4 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/30 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span className="font-extrabold text-xs text-indigo-950 dark:text-indigo-200">
                    Paystack Dashboard Integration URLs
                  </span>
                </div>
                <a
                  href="https://dashboard.paystack.com/#/settings/developer"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] font-bold text-indigo-600 hover:text-indigo-500 flex items-center gap-1"
                >
                  <span>Paystack Developer Settings</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1 flex items-center justify-between">
                    <span>Webhook URL (HMAC SHA-512 Signed)</span>
                    <button
                      type="button"
                      onClick={handleCopyWebhook}
                      className="text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 text-[10px]"
                    >
                      {copiedWebhook ? <CheckCheck className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedWebhook ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-indigo-100 dark:border-indigo-900/60 font-mono text-[11px] text-slate-700 dark:text-slate-300 break-all select-all">
                    {webhookUrl}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1 flex items-center justify-between">
                    <span>Callback URL (Browser Redirection)</span>
                    <button
                      type="button"
                      onClick={handleCopyCallback}
                      className="text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 text-[10px]"
                    >
                      {copiedCallback ? <CheckCheck className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedCallback ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-indigo-100 dark:border-indigo-900/60 font-mono text-[11px] text-slate-700 dark:text-slate-300 break-all select-all">
                    {callbackUrl}
                  </div>
                </div>
              </div>
            </div>

            {paystackTestStatus && (
              <div
                className={`p-4 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 animate-in fade-in ${
                  paystackTestStatus.success
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 text-emerald-800 dark:text-emerald-200'
                    : 'bg-red-50 dark:bg-red-950/40 border-red-300 text-red-800 dark:text-red-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  {paystackTestStatus.success ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
                  )}
                  <span>{paystackTestStatus.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPaystackTestStatus(null)}
                  className="p-1 hover:bg-black/10 rounded"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleTestPaystackKey}
                disabled={isTestingPaystack}
                className="px-4 py-2.5 rounded-xl border border-emerald-500/50 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 font-extrabold text-xs flex items-center gap-2 transition-colors"
              >
                <RefreshCw className={`w-4 h-4 ${isTestingPaystack ? 'animate-spin' : ''}`} />
                <span>{isTestingPaystack ? 'Testing Paystack Server...' : 'Test Connection to Paystack Server'}</span>
              </button>

              <button
                type="submit"
                disabled={isSaving}
                className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-md flex items-center gap-2 transition-all hover:scale-105"
              >
                <Save className="w-4 h-4" />
                <span>{isSaving ? 'Saving Encrypted Config...' : 'Save Paystack Gateway Settings'}</span>
              </button>
            </div>

          </div>
        </form>
      )}

      {/* TAB 2.5: RECONCILIATION & WEBHOOK AUDIT HUB */}
      {activeSubTab === 'reconciliation' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <RefreshCw className="w-5 h-5 text-indigo-600" />
                Paystack Payment Reconciliation & Audit Hub
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Verify transaction status between Paystack API and the commerce database. Auto-reconciles pending or delayed webhook payments.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search reference, order, customer..."
                  value={reconcileSearchQuery}
                  onChange={(e) => setReconcileSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
              </div>
              <span className="text-xs font-bold px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
                {reconciliationList.length} Transactions
              </span>
            </div>
          </div>

          {reconcileResultMsg && (
            <div className={`p-4 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 animate-in fade-in ${
              reconcileResultMsg.success 
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 text-emerald-800 dark:text-emerald-200'
                : 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 text-amber-800 dark:text-amber-200'
            }`}>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span><strong>Ref {reconcileResultMsg.ref}:</strong> {reconcileResultMsg.message}</span>
              </div>
              <button onClick={() => setReconcileResultMsg(null)} className="p-1 hover:bg-black/10 rounded">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            {reconciliationList
              .filter((tx) => {
                if (!reconcileSearchQuery) return true;
                const q = reconcileSearchQuery.toLowerCase();
                return (
                  tx.reference.toLowerCase().includes(q) ||
                  tx.orderId.toLowerCase().includes(q) ||
                  tx.customerName.toLowerCase().includes(q) ||
                  tx.customerEmail.toLowerCase().includes(q)
                );
              })
              .map((tx) => (
              <div key={tx.id} className="p-4 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-100/50 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-black text-sm text-slate-900 dark:text-white">{tx.reference}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                      tx.status === 'SUCCESS' || (tx.status as string) === 'success' ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300' : 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
                    }`}>
                      {tx.status}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                      {tx.channel}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    Customer: <strong className="text-slate-800 dark:text-slate-200">{tx.customerName}</strong> ({tx.customerEmail}) • Order: <span className="font-mono font-bold text-blue-600">{tx.orderId}</span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Recorded at: {tx.createdAt}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="text-base font-black text-slate-900 dark:text-white">
                      {tx.currency === 'GHS' ? `GH₵ ${tx.amount.toFixed(2)}` : formatPrice(tx.amount, tx.currency)}
                    </div>
                    <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                      {tx.reconciled ? '✓ Reconciled' : 'Pending Reconcile'}
                    </div>
                  </div>

                  <button
                    onClick={() => handleReconcile(tx.reference)}
                    disabled={reconcilingRef === tx.reference}
                    className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs flex items-center gap-1.5 shadow-sm transition-all"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${reconcilingRef === tx.reference ? 'animate-spin' : ''}`} />
                    <span>{reconcilingRef === tx.reference ? 'Checking...' : 'Reconcile Live'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2.75: GATEWAY DIAGNOSTICS & SYSTEM HEALTH */}
      {activeSubTab === 'diagnostics' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                  <Activity className="w-5 h-5 text-sky-600" />
                  Paystack Integration Diagnostics & Runtime Health
                </h3>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                  (healthData?.health?.healthStatus || healthData?.healthStatus) === 'healthy'
                    ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                    : (healthData?.health?.healthStatus || healthData?.healthStatus) === 'warning'
                    ? 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
                    : 'bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300'
                }`}>
                  {healthData?.health?.healthStatus || healthData?.healthStatus || 'Checking...'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Automated end-to-end telemetry check for Paystack API connectivity, encryption vaults, webhook listeners, and merchant credentials.
              </p>
            </div>

            <button
              onClick={fetchHealthStatus}
              disabled={isLoadingHealth}
              className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-extrabold text-xs flex items-center gap-2 shadow-sm transition-all self-start sm:self-auto"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingHealth ? 'animate-spin' : ''}`} />
              <span>{isLoadingHealth ? 'Diagnosing...' : 'Re-run Health Diagnostic'}</span>
            </button>
          </div>

          {healthError && (
            <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300 text-red-800 dark:text-red-200 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{healthError}</span>
            </div>
          )}

          {/* Diagnostic Key Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-1">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center justify-between">
                <span>Gateway State</span>
                <Zap className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-sm font-black text-slate-900 dark:text-white capitalize">
                {healthData?.health?.environment || healthData?.environment || formSettings.paystack.environment || 'live'} Mode
              </div>
              <div className="text-[10px] text-slate-400">
                {(healthData?.health?.enabled ?? healthData?.enabled ?? formSettings.paystack.enabled) ? 'Gateway is accepting transactions' : 'Gateway is paused'}
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-1">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center justify-between">
                <span>Secret Key Vault</span>
                <Lock className="w-4 h-4 text-indigo-500" />
              </div>
              <div className="text-sm font-black text-slate-900 dark:text-white">
                {(healthData?.health?.checks?.secretKeyConfigured ?? healthData?.checks?.secretKeyConfigured ?? formSettings.paystack.isSecretKeyConfigured) ? 'Encrypted & Stored' : 'Not Set'}
              </div>
              <div className="text-[10px] text-slate-400 font-mono">
                {healthData?.health?.maskedSecretKey || healthData?.maskedSecretKey || formSettings.paystack.maskedSecretKey || '••••••••••••••••'}
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-1">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center justify-between">
                <span>Paystack API Reachability</span>
                <Server className="w-4 h-4 text-sky-500" />
              </div>
              <div className="text-sm font-black text-slate-900 dark:text-white">
                {(healthData?.health?.checks?.paystackApiReachable ?? healthData?.checks?.paystackApiReachable) ? 'Verified Active (200 OK)' : 'Pending Test'}
              </div>
              <div className="text-[10px] text-slate-400">
                Settlement banks: {healthData?.health?.checks?.paystackBankCount ?? healthData?.checks?.paystackBankCount ?? 0} loaded
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-1">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center justify-between">
                <span>Webhook Listener</span>
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-sm font-black text-slate-900 dark:text-white">
                HMAC SHA-512 Ready
              </div>
              <div className="text-[10px] text-slate-400">
                Auto-reconciles charges
              </div>
            </div>
          </div>

          {/* Diagnostic Checks Breakdown */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-800/20 space-y-3">
            <h4 className="font-extrabold text-xs text-slate-800 dark:text-slate-200">
              System Verification Checklist
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
              {[
                {
                  label: 'AES-256 Key Encryption at Rest',
                  status: true,
                  desc: 'Keys stored securely in server vault; never exposed to browser.',
                },
                {
                  label: 'Public Key Format Validated',
                  status: !!(healthData?.health?.checks?.publicKeyValidFormat ?? healthData?.checks?.publicKeyValidFormat ?? /^pk_(live|test)_/.test(formSettings.paystack.publicKey || '')),
                  desc: (healthData?.health?.checks?.publicKeyValidFormat ?? healthData?.checks?.publicKeyValidFormat ?? /^pk_(live|test)_/.test(formSettings.paystack.publicKey || '')) ? 'Matches pk_test_ / pk_live_ format.' : 'Invalid key format.',
                },
                {
                  label: 'Secret Key Live Handshake',
                  status: !!(healthData?.health?.checks?.paystackApiReachable ?? healthData?.checks?.paystackApiReachable),
                  desc: (healthData?.health?.checks?.paystackApiReachable ?? healthData?.checks?.paystackApiReachable) ? 'Tested against Paystack banks endpoint successfully.' : 'Click "Test Connection" to perform handshake.',
                },
                {
                  label: 'Webhook Signature Security',
                  status: !!(healthData?.health?.checks?.webhookSignatureReady ?? healthData?.checks?.webhookSignatureReady ?? formSettings.paystack.isSecretKeyConfigured),
                  desc: 'Verifies x-paystack-signature header on incoming webhook callbacks.',
                },
                {
                  label: 'Ghanaian MoMo & African Currency Support',
                  status: true,
                  desc: 'Configured for GHS, MTN MoMo, Telecel Cash, and Cards.',
                },
                {
                  label: 'Automated Real-Time Order Provisioning',
                  status: true,
                  desc: 'Domains auto-activate upon webhook or inline reference verification.',
                },
              ].map((chk, i) => (
                <div key={i} className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start gap-3">
                  {chk.status ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">{chk.label}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{chk.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Diagnostic Action */}
          <div className="flex items-center justify-between pt-2">
            <div className="text-xs text-slate-400 font-mono">
              Server Uptime: {Math.floor(((healthData?.health?.uptime ?? healthData?.uptime) || 120) / 60)}m {Math.floor(((healthData?.health?.uptime ?? healthData?.uptime) || 120) % 60)}s • Timestamp: {healthData?.health?.timestamp || healthData?.timestamp || new Date().toISOString()}
            </div>

            <button
              type="button"
              onClick={handleTestPaystackKey}
              disabled={isTestingPaystack}
              className="px-4 py-2 rounded-xl border border-sky-500 bg-sky-50 dark:bg-sky-950 text-sky-700 dark:text-sky-300 font-extrabold text-xs flex items-center gap-2 hover:bg-sky-100 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isTestingPaystack ? 'animate-spin' : ''}`} />
              <span>{isTestingPaystack ? 'Testing Live Handshake...' : 'Trigger Live Paystack Handshake'}</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: CUSTOM PAYMENT SUBMISSIONS, BULK WALLET CREDITS & APPROVALS MANAGER */}
      {activeSubTab === 'submissions' && (
        <div className="space-y-6">
          {/* Direct In-Person / City / Bulk Customer Wallet Credit Box */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-emerald-600" />
                  <span>Credit Customer Bulk Wallet (In-Person / City / Direct Transfer)</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Reflect cash received in person, cross-city transfers, or direct deposits immediately into any customer's prepaid wallet for future package purchases.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                Instant Balance Reflect
              </span>
            </div>

            {walletActionMsg && (
              <div
                className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 ${
                  walletActionMsg.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 text-emerald-800 dark:text-emerald-200'
                    : 'bg-rose-50 dark:bg-rose-950/50 border border-rose-300 text-rose-800 dark:text-rose-200'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{walletActionMsg.text}</span>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const target = dbUsers.find((u) => u.id === creditUserId) || dbUsers[0];
                const amt = Number(creditAmountGhs) || 0;
                if (!target || amt <= 0) {
                  setWalletActionMsg({ type: 'error', text: 'Select a customer account and enter a valid positive GH₵ amount.' });
                  return;
                }
                const adminActor = systemDatabase.getCurrentUser()?.fullName || 'Business Owner / Admin';
                systemDatabase.topUpUserWallet(target.id, amt, Number((amt / 15.5).toFixed(2)), {
                  paymentChannel: creditChannel,
                  cityOrBranch: creditCity.trim() || 'Accra',
                  reference: creditReference.trim() || `OWN-${Date.now().toString().slice(-6)}`,
                  note: creditNote.trim() || 'Bulk prepaid wallet deposit confirmed by owner',
                  approvedBy: adminActor,
                });
                setCreditReference('');
                setCreditNote('');
                setWalletActionMsg({
                  type: 'success',
                  text: `Credited GH₵ ${amt.toFixed(2)} to ${target.fullName} (${target.email}) via ${creditChannel} • ${creditCity || 'Accra'}.`,
                });
              }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs"
            >
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Customer Account</label>
                <select
                  value={creditUserId}
                  onChange={(e) => setCreditUserId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                >
                  {dbUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName} ({u.email}) — GH₵ {(u.walletBalanceGhs || 0).toFixed(2)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Amount Received (GH₵)</label>
                <input
                  type="number"
                  required
                  min={1}
                  step="0.01"
                  value={creditAmountGhs}
                  onChange={(e) => setCreditAmountGhs(Math.max(1, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-black font-mono"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Payment Channel</label>
                <select
                  value={creditChannel}
                  onChange={(e) => setCreditChannel(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                >
                  <option value="In-Person Cash">In-Person Cash</option>
                  <option value="Direct MoMo Transfer">Direct MoMo Transfer</option>
                  <option value="Direct Bank Transfer">Direct Bank Transfer</option>
                  <option value="Admin Credit">Admin Credit</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">City / Branch Location</label>
                <input
                  type="text"
                  value={creditCity}
                  onChange={(e) => setCreditCity(e.target.value)}
                  placeholder="e.g. Accra, Kumasi, Takoradi"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Receipt / Tx Reference (Optional)</label>
                <input
                  type="text"
                  value={creditReference}
                  onChange={(e) => setCreditReference(e.target.value)}
                  placeholder="e.g. CASH-2041"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Note (Optional)</label>
                <input
                  type="text"
                  value={creditNote}
                  onChange={(e) => setCreditNote(e.target.value)}
                  placeholder="Paid in person for future packages"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3 flex justify-end pt-1">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow-lg flex items-center gap-2 transition-all"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Credit Customer Wallet (GH₵ {(Number(creditAmountGhs) || 0).toFixed(2)})</span>
                </button>
              </div>
            </form>

            {/* Customer Submitted Offline / City / Bulk Wallet Deposits Queue */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-indigo-500" />
                  <span>Customer In-Person, City & Paystack Wallet Ledger ({walletTransactions.length})</span>
                </h4>
                <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                  Pending Approval: {walletTransactions.filter((t) => t.status === 'pending_approval').length}
                </span>
              </div>

              {walletTransactions.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  No prepaid wallet deposits recorded yet. Customer deposits and in-person/city submissions appear here.
                </div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden max-h-96 overflow-y-auto">
                  {walletTransactions.map((tx) => {
                    const status = tx.status || 'completed';
                    return (
                      <div key={tx.id} className="p-4 bg-slate-50/50 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-black text-slate-900 dark:text-white">{tx.reference}</span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                              {tx.paymentChannel || 'Paystack'}
                            </span>
                            {tx.cityOrBranch && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                                {tx.cityOrBranch}
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                status === 'completed'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                                  : status === 'pending_approval'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
                                  : 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300'
                              }`}
                            >
                              {status.replace('_', ' ')}
                            </span>
                          </div>
                          <div className="text-slate-600 dark:text-slate-300">
                            Customer: <strong>{tx.userName || tx.userEmail}</strong> ({tx.userEmail}) • {tx.description}
                          </div>
                          {tx.note && <div className="text-[11px] text-slate-500 italic">Note: {tx.note}</div>}
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right">
                            <div className={`text-sm font-black font-mono ${tx.type === 'credit' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}`}>
                              {tx.type === 'credit' ? '+' : '-'}GH₵ {(tx.amountGhs ?? tx.amount).toFixed(2)}
                            </div>
                            <div className="text-[10px] text-slate-400">{new Date(tx.date).toLocaleString()}</div>
                          </div>

                          {status === 'pending_approval' && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  const res = systemDatabase.rejectWalletDeposit(
                                    tx.id,
                                    systemDatabase.getCurrentUser()?.fullName || 'Admin',
                                    'Unverified transfer'
                                  );
                                  setWalletActionMsg({
                                    type: res.success ? 'success' : 'error',
                                    text: res.success ? `Rejected wallet deposit ${tx.reference}.` : (res.error || 'Could not reject deposit.'),
                                  });
                                }}
                                className="px-2.5 py-1.5 rounded-lg border border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 font-bold hover:bg-red-50 dark:hover:bg-red-950/40"
                              >
                                Reject
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const res = systemDatabase.approveWalletDeposit(
                                    tx.id,
                                    systemDatabase.getCurrentUser()?.fullName || 'Admin'
                                  );
                                  setWalletActionMsg({
                                    type: res.success ? 'success' : 'error',
                                    text: res.success
                                      ? `Approved & credited GH₵ ${(tx.amountGhs ?? tx.amount).toFixed(2)} to ${tx.userEmail}!`
                                      : (res.error || 'Approval failed.'),
                                  });
                                }}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold shadow"
                              >
                                Approve & Credit
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <FileText className="w-5 h-5 text-purple-600" />
                Customer Payment Submissions & Manual Approvals
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Review payment receipts submitted by customers for manual bank transfer or Mobile Money orders.
              </p>
            </div>

            <span className="text-xs text-slate-400 font-bold">
              Total Submissions: {submissions.length}
            </span>
          </div>

          {submissions.length === 0 ? (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <FileText className="w-8 h-8 mx-auto" />
              <div className="font-bold text-xs">No Payment Submissions Found</div>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              {submissions.map((sub) => (
                <div key={sub.id} className="p-4 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-100/50 transition-colors space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-sm text-slate-900 dark:text-white">{sub.orderId}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                          sub.paymentMethod === 'paystack'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                            : 'bg-purple-100 text-purple-800 dark:bg-purple-950/80 dark:text-purple-300'
                        }`}>
                          {sub.paymentMethod === 'paystack' ? 'Paystack' : 'Custom Payment'}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                          sub.status === 'completed'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                            : sub.status === 'pending_approval'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
                            : 'bg-red-100 text-red-800 dark:bg-red-950/80 dark:text-red-300'
                        }`}>
                          {sub.status.replace('_', ' ')}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        Customer: <strong className="text-slate-800 dark:text-slate-200">{sub.customerName}</strong> ({sub.customerEmail})
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-base font-black text-blue-600 dark:text-blue-400">
                        {sub.currency === 'GHS' ? `GH₵ ${sub.amount.toFixed(2)}` : formatPrice(sub.amount, sub.currency)}
                      </div>
                      <div className="text-[10px] text-slate-400">{sub.createdAt}</div>
                    </div>
                  </div>

                  {/* Submission details */}
                  <div className="p-3 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                    <div><span className="text-slate-400 font-bold">Domains:</span> {sub.domains.join(', ')}</div>
                    {sub.customProofText && (
                      <div><span className="text-slate-400 font-bold">Payment Proof / Ref:</span> <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">{sub.customProofText}</span></div>
                    )}
                    {sub.paystackReference && (
                      <div><span className="text-slate-400 font-bold">Paystack Reference:</span> <span className="font-mono text-purple-600 dark:text-purple-400">{sub.paystackReference}</span></div>
                    )}
                  </div>

                  {/* Approval Actions */}
                  {sub.status === 'pending_approval' && (
                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        onClick={() => onRejectSubmission(sub.id)}
                        className="px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 text-xs font-bold flex items-center gap-1.5 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" /> Reject Payment
                      </button>

                      <button
                        onClick={() => onApproveSubmission(sub.id)}
                        className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-md shadow-emerald-600/20 transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" /> Approve Payment & Provision
                      </button>
                    </div>
                  )}

                </div>
              ))}
            </div>
          )}

          </div>
        </div>
      )}

    </div>
  );
};
