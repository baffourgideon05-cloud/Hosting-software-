import React, { useState, useEffect, useCallback } from 'react';
import {
  Power,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  Key,
  CheckCircle2,
  XCircle,
  Send,
  Star,
  Server,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Clock,
  Layers,
  Check,
  Lock,
  Sparkles,
  Play,
} from 'lucide-react';
import { securityFetch } from '../services/securityApi';

interface CredentialFieldDef {
  key: string;
  label: string;
  envVar: string;
  isSecret: boolean;
  placeholder: string;
}

interface ResellerProviderView {
  id: string;
  name: string;
  tagline: string;
  websiteUrl: string;
  docsUrl: string;
  recommendedTier: 'TOP_PICK' | 'RECOMMENDED' | 'LOW_COST' | 'ENTERPRISE' | 'AT_COST_NOTE';
  bestFor: string;
  minDepositNote: string;
  supportsAutoApi: boolean;
  sandboxBaseUrl: string;
  productionBaseUrl: string;
  credentialFields: CredentialFieldDef[];
  enabled: boolean;
  isPrimary: boolean;
  priority: number;
  environment: 'sandbox' | 'production';
  isConfigured: boolean;
  configuredFields: Record<string, { configured: boolean; source: 'env' | 'vault' | 'none'; maskedValue: string }>;
  lastTestedAt?: string;
  lastTestStatus?: string;
  lastTestMessage?: string;
  lastTestLatencyMs?: number;
  accountBalance?: { amount: number; currency: string } | null;
}

interface ResellerOrderView {
  id: string;
  orderId: string;
  paymentReference: string;
  domain: string;
  years: number;
  customerEmail: string;
  customerName: string;
  providerId: string;
  providerName: string;
  environment: 'sandbox' | 'production';
  status: 'QUEUED_SAFE_MODE' | 'PENDING_MANUAL' | 'REGISTERED' | 'FAILED' | 'MANUALLY_COMPLETED';
  registrarOrderId?: string;
  lastError?: string;
  attempts?: number;
  createdAt?: string;
  updatedAt?: string;
}

interface GatewayStatusResponse {
  success?: boolean;
  settings: {
    autoFulfillOnPayment: boolean;
    enableFailover: boolean;
    defaultNameservers: string[];
    defaultCountry: string;
    updatedAt: string;
    updatedBy: string;
  };
  summary: {
    autoFulfillOnPayment: boolean;
    modeLabel: string;
    enabledProvidersCount: number;
    primaryProviderId: string;
    primaryProviderName: string;
    totalOrdersCount: number;
    pendingQueueCount: number;
    registeredCount: number;
  };
  providers: ResellerProviderView[];
  queue: ResellerOrderView[];
}

const TIER_META: Record<string, { label: string; className: string }> = {
  TOP_PICK: {
    label: 'Top Pick',
    className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  },
  RECOMMENDED: {
    label: 'Recommended',
    className: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40',
  },
  LOW_COST: {
    label: 'Low Cost',
    className: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
  },
  ENTERPRISE: {
    label: 'Enterprise',
    className: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  },
  AT_COST_NOTE: {
    label: 'At-Cost Own Domain',
    className: 'bg-slate-700/60 text-slate-200 border-slate-600',
  },
};

const ORDER_STATUS_BADGE: Record<string, string> = {
  QUEUED_SAFE_MODE: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  PENDING_MANUAL: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  REGISTERED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  MANUALLY_COMPLETED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  FAILED: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

export const AdminResellerBackendPanel: React.FC = () => {
  const [status, setStatus] = useState<GatewayStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [busyProviderId, setBusyProviderId] = useState<string | null>(null);
  const [testingProviderId, setTestingProviderId] = useState<string | null>(null);
  const [expandedProviderId, setExpandedProviderId] = useState<string | null>('resellerclub');
  const [credDrafts, setCredDrafts] = useState<Record<string, Record<string, string>>>({});
  const [nsDraft, setNsDraft] = useState('');
  const [notice, setNotice] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // Queue controls
  const [testDomainInput, setTestDomainInput] = useState('clientdemo-gh.com');
  const [enqueueing, setEnqueueing] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [manualModalOrder, setManualModalOrder] = useState<ResellerOrderView | null>(null);
  const [manualProviderName, setManualProviderName] = useState('ResellerClub');
  const [manualRegOrderId, setManualRegOrderId] = useState('');
  const [manualNotes, setManualNotes] = useState('');

  const fetchStatus = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      const res = await securityFetch('/api/resellers/status', { signal });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not load reseller gateway status.');
      }
      setStatus(data);
      setNsDraft((data.settings?.defaultNameservers || []).join(', '));
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        setNotice({ type: 'error', text: err?.message || 'Failed to load backend reseller gateway.' });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchStatus(controller.signal);
    return () => controller.abort();
  }, [fetchStatus]);

  const updateGatewaySettings = async (patch: Record<string, any>, successMsg: string) => {
    setSavingSettings(true);
    setNotice(null);
    try {
      const res = await securityFetch('/api/resellers/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to update settings.');
      setStatus(data);
      setNsDraft((data.settings?.defaultNameservers || []).join(', '));
      setNotice({ type: 'success', text: successMsg });
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Could not save gateway settings.' });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveNameservers = () => {
    const parsed = nsDraft
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (parsed.length < 2) {
      setNotice({ type: 'error', text: 'Please enter at least 2 nameservers separated by commas.' });
      return;
    }
    updateGatewaySettings({ defaultNameservers: parsed }, 'Default nameservers updated.');
  };

  const handleUpdateProvider = async (
    providerId: string,
    patch: Record<string, any>,
    successMsg: string
  ) => {
    setBusyProviderId(providerId);
    setNotice(null);
    try {
      const res = await securityFetch(`/api/resellers/providers/${encodeURIComponent(providerId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Provider update failed.');
      setStatus(data);
      if (patch.credentials) {
        setCredDrafts((prev) => ({ ...prev, [providerId]: {} }));
      }
      setNotice({ type: 'success', text: successMsg });
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Failed to update provider.' });
    } finally {
      setBusyProviderId(null);
    }
  };

  const handleTestProvider = async (providerId: string) => {
    setTestingProviderId(providerId);
    setNotice(null);
    try {
      const res = await securityFetch(`/api/resellers/providers/${encodeURIComponent(providerId)}/test`, {
        method: 'POST',
      });
      const data = await res.json();
      if (data.gateway) {
        setStatus({ success: true, ...data.gateway });
      }
      setNotice({
        type: data.success ? 'success' : 'error',
        text: data.message || (data.success ? 'Connection verified.' : 'Connection check failed.'),
      });
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Failed to test provider connection.' });
    } finally {
      setTestingProviderId(null);
    }
  };

  const handleEnqueueTestOrder = async () => {
    const cleaned = testDomainInput.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('.')) {
      setNotice({ type: 'error', text: 'Enter a valid domain name (for example: mybrand.com).' });
      return;
    }
    setEnqueueing(true);
    setNotice(null);
    try {
      const res = await securityFetch('/api/resellers/queue/enqueue-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: cleaned, years: 1 }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to queue test order.');
      if (data.gateway) setStatus({ success: true, ...data.gateway });
      setNotice({
        type: 'info',
        text: `Test order for ${cleaned} recorded with status: ${data.order?.status || 'QUEUED'}.`,
      });
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Could not queue test order.' });
    } finally {
      setEnqueueing(false);
    }
  };

  const handleDispatchOrder = async (orderId: string) => {
    setBusyOrderId(orderId);
    setNotice(null);
    try {
      const res = await securityFetch(`/api/resellers/queue/${encodeURIComponent(orderId)}/dispatch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (data.gateway) setStatus({ success: true, ...data.gateway });
      setNotice({
        type: data.success ? 'success' : 'error',
        text: data.success
          ? `Domain ${data.order?.domain} registered via ${data.order?.providerName}.`
          : data.order?.lastError || data.error || 'Dispatch did not complete; order kept in queue.',
      });
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Dispatch failed.' });
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleConfirmManualComplete = async () => {
    if (!manualModalOrder) return;
    setBusyOrderId(manualModalOrder.id);
    setNotice(null);
    try {
      const res = await securityFetch(
        `/api/resellers/queue/${encodeURIComponent(manualModalOrder.id)}/mark-manual`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            providerName: manualProviderName.trim() || 'External Reseller',
            registrarOrderId: manualRegOrderId.trim() || `MAN-${Date.now()}`,
            notes: manualNotes.trim(),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not mark order complete.');
      if (data.gateway) setStatus({ success: true, ...data.gateway });
      setManualModalOrder(null);
      setManualRegOrderId('');
      setManualNotes('');
      setNotice({ type: 'success', text: `Marked ${manualModalOrder.domain} as manually registered.` });
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Failed to update order.' });
    } finally {
      setBusyOrderId(null);
    }
  };

  if (loading && !status) {
    return (
      <div className="p-10 rounded-3xl bg-slate-900/60 border border-slate-800 flex items-center justify-center gap-3 text-slate-300 text-sm">
        <RefreshCw className="w-5 h-5 animate-spin text-indigo-400" />
        <span>Loading third-party domain reseller backend engine...</span>
      </div>
    );
  }

  const autoEnabled = Boolean(status?.settings.autoFulfillOnPayment);
  const failoverEnabled = Boolean(status?.settings.enableFailover);

  return (
    <div className="space-y-6">
      {/* Master Kill-Switch Banner */}
      <div
        className={`p-6 rounded-3xl border transition-all ${
          autoEnabled
            ? 'bg-emerald-950/30 border-emerald-500/40'
            : 'bg-amber-950/25 border-amber-500/40'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-black uppercase tracking-wider border ${
                  autoEnabled
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                {autoEnabled ? 'Auto-Fulfillment ENABLED' : 'DISABLED — Safe Queue Mode'}
              </span>
              <span className="text-xs text-slate-400 font-semibold">
                {status?.summary.enabledProvidersCount || 0} active API reseller(s) •{' '}
                {status?.summary.pendingQueueCount || 0} queued order(s)
              </span>
            </div>
            <h3 className="text-lg font-black text-white">
              Third-Party Domain Reseller Backend System
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              {autoEnabled
                ? 'When a customer completes a verified Paystack or wallet payment, the backend immediately registers the domain with your enabled primary reseller (with optional failover).'
                : 'Auto-buying from resellers is paused. Paid customer domain orders are safely saved in the Fulfillment Queue below so no payment is lost while your bank card / reseller wallet is offline. Turn this ON whenever your reseller balance is funded.'}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => fetchStatus()}
              disabled={loading}
              className="px-3.5 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-2"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              disabled={savingSettings}
              onClick={() =>
                updateGatewaySettings(
                  { autoFulfillOnPayment: !autoEnabled },
                  !autoEnabled
                    ? 'Backend reseller auto-fulfillment ENABLED.'
                    : 'Backend reseller auto-fulfillment DISABLED (Safe Queue Mode active).'
                )
              }
              className={`px-5 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 transition-all shadow-lg ${
                autoEnabled
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
              }`}
            >
              <Power className="w-4 h-4" />
              {savingSettings
                ? 'Saving...'
                : autoEnabled
                  ? 'Disable (Switch to Safe Queue)'
                  : 'Enable Auto-Fulfillment'}
            </button>
          </div>
        </div>

        {/* Failover & Default Nameservers */}
        <div className="mt-5 pt-4 border-t border-slate-800/70 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="flex items-center justify-between gap-4 p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
            <div>
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-indigo-400" />
                Automatic Multi-Reseller Failover
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                If your primary reseller fails or runs low on funds, automatically try the next enabled reseller.
              </div>
            </div>
            <button
              disabled={savingSettings}
              onClick={() =>
                updateGatewaySettings(
                  { enableFailover: !failoverEnabled },
                  `Automatic reseller failover ${!failoverEnabled ? 'enabled' : 'disabled'}.`
                )
              }
              className={`px-3.5 py-1.5 rounded-lg text-[11px] font-black border shrink-0 ${
                failoverEnabled
                  ? 'bg-indigo-600 text-white border-indigo-400'
                  : 'bg-slate-800 text-slate-300 border-slate-700'
              }`}
            >
              {failoverEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="flex items-center gap-2 p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
            <Server className="w-4 h-4 text-cyan-400 shrink-0" />
            <input
              type="text"
              value={nsDraft}
              onChange={(e) => setNsDraft(e.target.value)}
              placeholder="ns1.yourdomain.com, ns2.yourdomain.com"
              className="flex-1 bg-transparent text-xs text-white placeholder-slate-500 focus:outline-none font-mono"
            />
            <button
              onClick={handleSaveNameservers}
              disabled={savingSettings}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-200 text-[11px] font-bold shrink-0"
            >
              Save NS
            </button>
          </div>
        </div>
      </div>

      {/* Status Notice */}
      {notice && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-bold flex items-center justify-between border ${
            notice.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : notice.type === 'info'
                ? 'bg-sky-500/10 border-sky-500/30 text-sky-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          <span>{notice.text}</span>
          <button onClick={() => setNotice(null)} className="text-slate-400 hover:text-white px-1">
            ✕
          </button>
        </div>
      )}

      {/* Quick Recommendation Summary */}
      <div className="p-4 rounded-2xl bg-indigo-950/30 border border-indigo-500/30 flex items-start gap-3">
        <Sparkles className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-300 leading-relaxed">
          <strong className="text-white">Recommended Setup for Ghana &amp; International Reselling:</strong>{' '}
          Use <strong className="text-emerald-300">ResellerClub</strong> as your primary reseller (strong prepaid wallet + broad TLD support) and{' '}
          <strong className="text-cyan-300">Porkbun</strong> or <strong className="text-indigo-300">Namecheap</strong> as your low-cost backup failover.
          For buying <em>your own company website domain</em> at exact wholesale cost with free DNS &amp; SSL, use{' '}
          <strong className="text-white">Cloudflare Registrar</strong> once your bank card is active.
        </div>
      </div>

      {/* Reseller Provider Catalog */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h4 className="text-sm font-black text-white flex items-center gap-2">
            <Key className="w-4 h-4 text-indigo-400" />
            Supported Third-Party Resellers ({status?.providers.length || 0})
          </h4>
          <span className="text-[11px] text-slate-400 flex items-center gap-1">
            <Lock className="w-3 h-3 text-emerald-400" />
            Keys stored encrypted server-side &amp; never exported in backups
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3">
          {(status?.providers || []).map((provider) => {
            const tier = TIER_META[provider.recommendedTier] || TIER_META.RECOMMENDED;
            const isExpanded = expandedProviderId === provider.id;
            const draft = credDrafts[provider.id] || {};
            const isBusy = busyProviderId === provider.id;
            const isTesting = testingProviderId === provider.id;

            return (
              <div
                key={provider.id}
                className={`rounded-2xl border transition-all ${
                  provider.enabled
                    ? 'bg-slate-900/90 border-indigo-500/40'
                    : 'bg-slate-900/50 border-slate-800'
                }`}
              >
                <div className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-black text-white">{provider.name}</span>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${tier.className}`}>
                        {tier.label}
                      </span>
                      {provider.isPrimary && provider.supportsAutoApi && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/40 inline-flex items-center gap-1">
                          <Star className="w-2.5 h-2.5 fill-amber-300" /> Primary
                        </span>
                      )}
                      {provider.supportsAutoApi ? (
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                            provider.isConfigured
                              ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                              : 'bg-slate-800 text-slate-400 border-slate-700'
                          }`}
                        >
                          {provider.isConfigured ? 'Credentials Ready' : 'Not Configured'}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                          Manual Only
                        </span>
                      )}
                      {provider.accountBalance && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-mono">
                          Bal: {provider.accountBalance.currency} {provider.accountBalance.amount.toFixed(2)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-300">{provider.tagline}</p>
                    <p className="text-[11px] text-slate-400">
                      <strong className="text-slate-300">Best for:</strong> {provider.bestFor} •{' '}
                      <strong className="text-slate-300">Deposit:</strong> {provider.minDepositNote}
                    </p>
                    {provider.lastTestMessage && (
                      <div className="text-[11px] flex items-center gap-1.5 pt-0.5">
                        {provider.lastTestStatus === 'CONNECTED' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        )}
                        <span className="text-slate-300">{provider.lastTestMessage}</span>
                        {provider.lastTestLatencyMs ? (
                          <span className="text-slate-500 font-mono">({provider.lastTestLatencyMs}ms)</span>
                        ) : null}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    {provider.supportsAutoApi && (
                      <>
                        <select
                          aria-label={`${provider.name} environment`}
                          value={provider.environment}
                          disabled={isBusy}
                          onChange={(e) =>
                            handleUpdateProvider(
                              provider.id,
                              { environment: e.target.value },
                              `${provider.name} switched to ${e.target.value.toUpperCase()} mode.`
                            )
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-[11px] font-bold text-slate-200"
                        >
                          <option value="sandbox">Sandbox / Test</option>
                          <option value="production">Live Production</option>
                        </select>

                        {!provider.isPrimary && (
                          <button
                            disabled={isBusy}
                            onClick={() =>
                              handleUpdateProvider(
                                provider.id,
                                { isPrimary: true },
                                `${provider.name} set as primary domain reseller.`
                              )
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-slate-200"
                          >
                            Set Primary
                          </button>
                        )}

                        <button
                          disabled={isBusy}
                          onClick={() =>
                            handleUpdateProvider(
                              provider.id,
                              { enabled: !provider.enabled },
                              `${provider.name} ${!provider.enabled ? 'enabled' : 'disabled'}.`
                            )
                          }
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-black border ${
                            provider.enabled
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/30'
                              : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                          }`}
                        >
                          {provider.enabled ? 'Enabled' : 'Disabled'}
                        </button>

                        <button
                          disabled={isTesting}
                          onClick={() => handleTestProvider(provider.id)}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/35 border border-indigo-500/40 text-indigo-200 text-[11px] font-bold flex items-center gap-1.5"
                        >
                          <RefreshCw className={`w-3 h-3 ${isTesting ? 'animate-spin' : ''}`} />
                          Test
                        </button>
                      </>
                    )}

                    <button
                      onClick={() => setExpandedProviderId(isExpanded ? null : provider.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-slate-300 text-[11px] font-bold flex items-center gap-1"
                    >
                      {provider.supportsAutoApi ? 'Keys' : 'Info'}
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-4 pb-4 pt-3 border-t border-slate-800/80 bg-slate-950/40 rounded-b-2xl space-y-3">
                    {provider.supportsAutoApi ? (
                      <>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                          {provider.credentialFields.map((field) => {
                            const cf = provider.configuredFields[field.key];
                            return (
                              <div key={field.key} className="space-y-1">
                                <div className="flex items-center justify-between text-[11px]">
                                  <label className="font-bold text-slate-200">{field.label}</label>
                                  <span
                                    className={`font-mono text-[10px] ${
                                      cf?.source === 'env'
                                        ? 'text-cyan-300'
                                        : cf?.source === 'vault'
                                          ? 'text-emerald-300'
                                          : 'text-slate-500'
                                    }`}
                                  >
                                    {cf?.source === 'env'
                                      ? 'ENV'
                                      : cf?.source === 'vault'
                                        ? 'Vault'
                                        : 'Empty'}
                                  </span>
                                </div>
                                <input
                                  type={field.isSecret ? 'password' : 'text'}
                                  value={draft[field.key] ?? ''}
                                  onChange={(e) =>
                                    setCredDrafts((prev) => ({
                                      ...prev,
                                      [provider.id]: {
                                        ...(prev[provider.id] || {}),
                                        [field.key]: e.target.value,
                                      },
                                    }))
                                  }
                                  placeholder={cf?.maskedValue || field.placeholder}
                                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 font-mono focus:outline-none focus:border-indigo-500"
                                />
                                <div className="text-[10px] text-slate-500 font-mono">
                                  Env var: {field.envVar}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        <div className="flex items-center justify-between flex-wrap gap-2 pt-1">
                          <div className="flex items-center gap-3 text-[11px]">
                            <a
                              href={provider.websiteUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1 font-semibold"
                            >
                              Reseller Portal <ExternalLink className="w-3 h-3" />
                            </a>
                            <a
                              href={provider.docsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-slate-400 hover:text-slate-200 inline-flex items-center gap-1 font-semibold"
                            >
                              API Docs <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                          <button
                            disabled={isBusy}
                            onClick={() => {
                              const cleaned: Record<string, string> = {};
                              Object.entries(draft).forEach(([k, v]) => {
                                if (typeof v === 'string' && v.trim()) cleaned[k] = v.trim();
                              });
                              if (Object.keys(cleaned).length === 0) {
                                setNotice({ type: 'error', text: 'Enter at least one credential field before saving.' });
                                return;
                              }
                              handleUpdateProvider(
                                provider.id,
                                { credentials: cleaned },
                                `Encrypted credentials saved for ${provider.name}.`
                              );
                            }}
                            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Save to Encrypted Vault
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="text-xs text-slate-300 flex items-center justify-between flex-wrap gap-3">
                        <span>
                          Cloudflare Registrar does not allow automated public resale of customer domains. Use it to buy your own brand domain at exact ICANN wholesale cost, then connect DNS to Netlify for free.
                        </span>
                        <a
                          href={provider.websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-indigo-300 font-bold inline-flex items-center gap-1"
                        >
                          Open Cloudflare <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Fulfillment Queue */}
      <div className="p-5 rounded-3xl bg-slate-900/70 border border-slate-800 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-black text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-400" />
              Domain Fulfillment Queue ({status?.queue.length || 0})
            </h4>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Every verified customer domain order appears here. Dispatch queued orders with one click once your reseller wallet is funded, or mark them manually registered.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={testDomainInput}
              onChange={(e) => setTestDomainInput(e.target.value)}
              placeholder="testdomain.com"
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white font-mono w-44 focus:outline-none focus:border-indigo-500"
            />
            <button
              onClick={handleEnqueueTestOrder}
              disabled={enqueueing}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 shrink-0"
            >
              <Play className="w-3.5 h-3.5 text-emerald-400" />
              {enqueueing ? 'Queueing...' : 'Simulate Order'}
            </button>
          </div>
        </div>

        {!status?.queue.length ? (
          <div className="p-8 rounded-2xl bg-slate-950/50 border border-slate-800/80 text-center text-xs text-slate-400">
            No domain orders in the queue yet. Click <strong className="text-slate-200">Simulate Order</strong> to verify how paid orders behave in Safe Queue Mode.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950 text-slate-400 text-[10px] uppercase tracking-wider">
                <tr>
                  <th className="p-3">Domain</th>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Provider</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {status.queue.map((order) => {
                  const isDone = order.status === 'REGISTERED' || order.status === 'MANUALLY_COMPLETED';
                  const isBusy = busyOrderId === order.id;
                  return (
                    <tr key={order.id} className="hover:bg-slate-900/60">
                      <td className="p-3">
                        <div className="font-mono font-bold text-white">{order.domain}</div>
                        <div className="text-[10px] text-slate-500">
                          {order.years} yr • Ref: {order.paymentReference}
                        </div>
                      </td>
                      <td className="p-3 text-slate-300">
                        <div>{order.customerName}</div>
                        <div className="text-[10px] text-slate-500">{order.customerEmail}</div>
                      </td>
                      <td className="p-3 text-slate-300">
                        <div>{order.providerName}</div>
                        {order.registrarOrderId && (
                          <div className="text-[10px] text-emerald-400 font-mono">#{order.registrarOrderId}</div>
                        )}
                      </td>
                      <td className="p-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                            ORDER_STATUS_BADGE[order.status] || 'bg-slate-800 text-slate-300 border-slate-700'
                          }`}
                        >
                          {order.status.replace(/_/g, ' ')}
                        </span>
                        {order.lastError && !isDone && (
                          <div className="text-[10px] text-rose-400 mt-1 max-w-xs truncate" title={order.lastError}>
                            {order.lastError}
                          </div>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        {isDone ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                            <Check className="w-3.5 h-3.5" /> Fulfilled
                          </span>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              disabled={isBusy}
                              onClick={() => handleDispatchOrder(order.id)}
                              className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold inline-flex items-center gap-1"
                            >
                              <Send className="w-3 h-3" />
                              {isBusy ? 'Sending...' : 'Dispatch'}
                            </button>
                            <button
                              disabled={isBusy}
                              onClick={() => {
                                setManualModalOrder(order);
                                setManualProviderName(order.providerName || 'ResellerClub');
                              }}
                              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-bold"
                            >
                              Mark Manual
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inline Manual Completion Modal */}
      {manualModalOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-700 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black text-white">Mark Domain Manually Registered</h4>
              <button
                onClick={() => setManualModalOrder(null)}
                className="text-slate-400 hover:text-white"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-300">
              Confirm that <strong className="font-mono text-white">{manualModalOrder.domain}</strong> has been purchased externally at a reseller.
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Reseller Used</label>
                <input
                  type="text"
                  value={manualProviderName}
                  onChange={(e) => setManualProviderName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Registrar Order ID (optional)</label>
                <input
                  type="text"
                  value={manualRegOrderId}
                  onChange={(e) => setManualRegOrderId(e.target.value)}
                  placeholder="e.g. RC-9928412"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Notes (optional)</label>
                <input
                  type="text"
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  placeholder="Nameservers pointed to hosting cluster"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setManualModalOrder(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmManualComplete}
                disabled={busyOrderId === manualModalOrder.id}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
              >
                Confirm Registered
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
