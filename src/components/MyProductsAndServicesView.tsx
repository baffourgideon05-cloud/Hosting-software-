import React, { useState, useEffect } from 'react';
import {
  Server,
  ShoppingCart,
  Layers,
  Search,
  Plus,
  ArrowLeft,
  ExternalLink,
  Mail,
  Zap,
  HardDrive,
  Cpu,
  RefreshCw,
  Clock,
  Ban,
  CheckCircle2,
  MoreHorizontal,
  X,
  Key,
  AlertCircle,
  Database,
  ShieldCheck,
  Copy,
  Check,
  Link2
} from 'lucide-react';
import { HostingService, Currency, PaymentSubmission } from '../types';
import { cPanelService, WhmPublicConfig, ClientCpanelTelemetryResult } from '../services/cPanelService';
import { DEFAULT_SYSTEM_NAMESERVERS } from '../utils/hostingDomainValidation';
import { ConnectHostingDomainModal } from './ConnectHostingDomainModal';

interface MyProductsAndServicesViewProps {
  hostingServices: HostingService[];
  currency: Currency;
  paymentSubmissions?: PaymentSubmission[];
  onNavigateHome: () => void;
  onNavigateDashboard: () => void;
  onPlaceNewOrder: () => void;
  onOpenAddons: () => void;
  onNavigateToDomainSearch?: () => void;
}

export const MyProductsAndServicesView: React.FC<MyProductsAndServicesViewProps> = ({
  hostingServices,
  currency,
  paymentSubmissions = [],
  onNavigateHome,
  onNavigateDashboard,
  onPlaceNewOrder,
  onOpenAddons,
  onNavigateToDomainSearch,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'pending' | 'terminated' | 'suspended'>('all');
  const [selectedService, setSelectedService] = useState<HostingService | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [connectDomainService, setConnectDomainService] = useState<HostingService | null>(null);
  const [copiedNs, setCopiedNs] = useState<string | null>(null);

  // Authentic WHM config & live SSO launch state
  const [whmPublicConfig, setWhmPublicConfig] = useState<WhmPublicConfig | null>(null);
  const [launchingKey, setLaunchingKey] = useState<string | null>(null);
  const [ssoNotice, setSsoNotice] = useState<{
    type: 'success' | 'error';
    title: string;
    message: string;
    ssoUrl?: string;
    actionLabel?: string;
  } | null>(null);

  // Real cPanel password change & live UAPI telemetry state
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [newCpanelPassword, setNewCpanelPassword] = useState('');
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [liveTelemetry, setLiveTelemetry] = useState<ClientCpanelTelemetryResult | null>(null);
  const [isLoadingTelemetry, setIsLoadingTelemetry] = useState(false);

  useEffect(() => {
    cPanelService.getPublicConfig().then(setWhmPublicConfig).catch(() => {});
  }, []);

  const isServicePendingDomain = (svc: HostingService) =>
    svc.domainConnectionStatus === 'pending_domain' || !(svc.domain && svc.domain.trim());

  const handleCopyNs = (ns: string) => {
    try {
      navigator.clipboard.writeText(ns);
      setCopiedNs(ns);
      setTimeout(() => setCopiedNs(null), 2000);
    } catch {}
  };

  const handleRefreshTelemetry = async (service: HostingService) => {
    setIsLoadingTelemetry(true);
    try {
      const res = await cPanelService.getClientTelemetry({
        cpanelUser: service.cpanelUser,
        domain: service.domain,
        serverId: service.hostingServerId,
      });
      setLiveTelemetry(res);
    } catch (err: any) {
      setLiveTelemetry({ success: false, error: err?.message || 'Unable to sync live cPanel metrics.' });
    } finally {
      setIsLoadingTelemetry(false);
    }
  };

  const handleLaunchRealSso = async (
    service: HostingService,
    target: 'cpaneld' | 'webmaild',
    app?: string
  ) => {
    const key = `${service.id}-${target}${app ? `-${app}` : ''}`;
    setLaunchingKey(key);
    setSsoNotice(null);

    const panelLabel = target === 'webmaild' ? 'Webmail' : app === 'SSL_TLS_Status' ? 'cPanel SSL/TLS' : 'cPanel';
    try {
      const res = await cPanelService.launchRealPanel({
        cpanelUser: service.cpanelUser,
        domain: service.domain,
        service: target,
        app,
        serverId: service.hostingServerId,
      });

      if (res.success && res.ssoUrl) {
        setSsoNotice({
          type: 'success',
          title: `${panelLabel} SSO Session Active (${service.domain})`,
          message: `Authenticated directly on ${res.serverHostname || 'cPanel server'} as "${res.username}". If the new tab was blocked by your browser, use the direct link below.`,
          ssoUrl: res.ssoUrl,
          actionLabel: `Open ${panelLabel} ↗`,
        });
      } else {
        setSsoNotice({
          type: 'error',
          title: `Failed to Launch ${panelLabel}`,
          message:
            res.error ||
            'Could not create a WHM Single Sign-On session. Ensure WHM is connected and a valid cPanel username is linked.',
        });
      }
    } catch (err: any) {
      setSsoNotice({
        type: 'error',
        title: `${panelLabel} Connection Error`,
        message: err?.message || 'Error contacting WHM SSO gateway.',
      });
    } finally {
      setLaunchingKey(null);
    }
  };

  const handlePasswordChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService) return;
    setPasswordNotice(null);
    if (newCpanelPassword.trim().length < 8) {
      setPasswordNotice({ type: 'error', text: 'Password must be at least 8 characters long.' });
      return;
    }

    setIsSavingPassword(true);
    try {
      const res = await cPanelService.changePassword(
        selectedService.cpanelUser,
        newCpanelPassword.trim(),
        selectedService.hostingServerId
      );
      if (res.success) {
        setPasswordNotice({ type: 'success', text: res.message || 'cPanel password updated on live server.' });
        setNewCpanelPassword('');
      } else {
        setPasswordNotice({ type: 'error', text: res.error || 'WHM rejected the password update.' });
      }
    } catch (err: any) {
      setPasswordNotice({ type: 'error', text: err?.message || 'Failed to update password.' });
    } finally {
      setIsSavingPassword(false);
    }
  };

  const formatMoney = (amountGhs: number, billingCycle: string = 'monthly') => {
    let formatted = '';
    if (currency === 'EUR') {
      formatted = `€${(amountGhs / 16.5).toFixed(2)}`;
    } else if (currency === 'USD') {
      formatted = `$${(amountGhs / 15.5).toFixed(2)}`;
    } else if (currency === 'GBP') {
      formatted = `£${(amountGhs / 19.5).toFixed(2)}`;
    } else {
      formatted = `GH₵${amountGhs.toFixed(2)}`;
    }
    const cycleLabel = billingCycle.charAt(0).toUpperCase() + billingCycle.slice(1);
    return `${formatted} ${cycleLabel}`;
  };

  const filteredServices = hostingServices.filter((s) => {
    const domStr = (s.domain || 'pending domain').toLowerCase();
    const matchesSearch =
      s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      domStr.includes(searchTerm.toLowerCase()) ||
      s.planName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || s.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 whitespace-nowrap">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            Active
          </span>
        );
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 whitespace-nowrap">
            <Clock className="w-3.5 h-3.5 text-amber-500" />
            Pending Payment
          </span>
        );
      case 'terminated':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
            <Ban className="w-3.5 h-3.5 text-slate-400" />
            Terminated
          </span>
        );
      case 'suspended':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 whitespace-nowrap">
            <Ban className="w-3.5 h-3.5 text-rose-500" />
            Suspended
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600">
            {status}
          </span>
        );
    }
  };

  const formatDueDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  const resolveNameserver = (service: HostingService, index: number) => {
    if (service.nameservers && service.nameservers[index]) return service.nameservers[index];
    if (whmPublicConfig?.nameservers && whmPublicConfig.nameservers[index]) return whmPublicConfig.nameservers[index];
    if (whmPublicConfig?.hostname) return `ns${index + 1}.${whmPublicConfig.hostname.replace(/^whm\./i, '')}`;
    return DEFAULT_SYSTEM_NAMESERVERS[index] || `ns${index + 1}.azevoro.com`;
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Breadcrumbs */}
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          My Products & Services
        </h1>
        <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
          <button onClick={onNavigateHome} className="hover:text-blue-500 hover:underline transition-colors">
            Portal Home
          </button>
          <span>/</span>
          <button onClick={onNavigateDashboard} className="hover:text-blue-500 hover:underline transition-colors">
            Client Area
          </button>
          <span>/</span>
          <span className="text-slate-600 dark:text-slate-300 font-semibold">My Products & Services</span>
        </div>
      </div>

      {/* Live SSO Notice Banner */}
      {ssoNotice && (
        <div
          className={`rounded-2xl p-4 border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm ${
            ssoNotice.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
          }`}
        >
          <div className="space-y-0.5">
            <div className="font-extrabold flex items-center gap-1.5">
              {ssoNotice.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              )}
              <span>{ssoNotice.title}</span>
            </div>
            <p className="opacity-90">{ssoNotice.message}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {ssoNotice.ssoUrl && (
              <a
                href={ssoNotice.ssoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-sm flex items-center gap-1.5"
              >
                <span>{ssoNotice.actionLabel || 'Open Control Panel'}</span>
              </a>
            )}
            <button onClick={() => setSsoNotice(null)} className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Grid: Left Actions Sidebar & Right Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar Actions Card */}
        <div className="lg:col-span-3 space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">Actions</h3>

            <div className="space-y-2">
              <button
                onClick={onPlaceNewOrder}
                className="w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 flex items-center gap-2.5 transition-colors"
              >
                <ShoppingCart className="w-4 h-4 text-blue-500" />
                <span>Place a New Order</span>
              </button>

              <button
                onClick={onOpenAddons}
                className="w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 transition-colors"
              >
                <Layers className="w-4 h-4 text-slate-400" />
                <span>View Available Addons</span>
              </button>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800" />

              <button
                onClick={onNavigateDashboard}
                className="w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 transition-colors"
              >
                <ArrowLeft className="w-4 h-4 text-slate-400" />
                <span>Back to Dashboard</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Main Table Container */}
        <div className="lg:col-span-9 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-5">
          {/* Top Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">View:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Entries ({hostingServices.length})</option>
                <option value="active">Active ({hostingServices.filter((s) => s.status === 'active').length})</option>
                <option value="pending">Pending ({hostingServices.filter((s) => s.status === 'pending').length})</option>
                <option value="terminated">Terminated ({hostingServices.filter((s) => s.status === 'terminated').length})</option>
                <option value="suspended">Suspended ({hostingServices.filter((s) => s.status === 'suspended').length})</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Enter search term..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <button
                onClick={onPlaceNewOrder}
                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl shadow-sm flex items-center gap-1.5 transition-all shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add New</span>
              </button>
            </div>
          </div>

          {/* Services Data Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase text-[10px] font-black tracking-wider">
                  <th className="pb-3 px-3">Product/Service</th>
                  <th className="pb-3 px-3">Pricing</th>
                  <th className="pb-3 px-3">Next Due Date</th>
                  <th className="pb-3 px-3">Status</th>
                  <th className="pb-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {filteredServices.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      No matching products or services found.
                    </td>
                  </tr>
                ) : (
                  filteredServices.map((service) => {
                    const pendingDomain = isServicePendingDomain(service);
                    return (
                    <tr
                      key={service.id}
                      onClick={() => {
                        setSelectedService(service);
                        setShowPasswordForm(false);
                        setPasswordNotice(null);
                        setLiveTelemetry(null);
                        setIsDetailsOpen(true);
                      }}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer group"
                    >
                      <td className="py-4 px-3">
                        <div className="font-extrabold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                          {service.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5 flex items-center gap-1.5 flex-wrap">
                          <span>{pendingDomain ? 'Pending Domain (Connect later)' : service.domain}</span>
                          {!pendingDomain && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-sans font-bold ${
                                service.freeSslStatus === 'pending_dns'
                                  ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                                  : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                              }`}
                            >
                              {service.freeSslStatus === 'pending_dns' ? 'AutoSSL: Pending DNS' : 'Free AutoSSL Active'}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-4 px-3 font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                        {formatMoney(service.price, service.billingCycle)}
                      </td>

                      <td className="py-4 px-3 text-slate-600 dark:text-slate-300 font-medium">
                        {formatDueDate(service.expiryDate)}
                      </td>

                      <td className="py-4 px-3">
                        <div className="space-y-1 flex flex-col items-start">
                          {getStatusBadge(service.status)}
                          {pendingDomain && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 whitespace-nowrap">
                              <Clock className="w-3 h-3" />
                              Pending Domain
                            </span>
                          )}
                          {service.status === 'suspended' && service.suspensionReason && (
                            <div className="text-[10px] text-rose-600 dark:text-rose-400 font-bold line-clamp-1" title={service.suspensionReason}>
                              {service.suspensionReason}
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-4 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          {service.status === 'active' && pendingDomain && (
                            <button
                              onClick={() => setConnectDomainService(service)}
                              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg text-[11px] font-extrabold transition-all flex items-center gap-1 shadow-sm whitespace-nowrap shrink-0"
                            >
                              <Link2 className="w-3 h-3" />
                              <span>Connect Domain Now</span>
                            </button>
                          )}
                          {service.status === 'active' && !pendingDomain && (
                            <>
                              <button
                                onClick={() => handleLaunchRealSso(service, 'cpaneld')}
                                disabled={launchingKey === `${service.id}-cpaneld`}
                                className="px-2.5 py-1 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 shadow-sm whitespace-nowrap shrink-0"
                                title="Log in straight to authentic cPanel"
                              >
                                {launchingKey === `${service.id}-cpaneld` ? (
                                  <RefreshCw className="w-3 h-3 animate-spin" />
                                ) : (
                                  <ExternalLink className="w-3 h-3" />
                                )}
                                <span>cPanel</span>
                              </button>
                              <button
                                onClick={() => handleLaunchRealSso(service, 'webmaild')}
                                disabled={launchingKey === `${service.id}-webmaild`}
                                className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-indigo-600 hover:text-white disabled:opacity-60 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 whitespace-nowrap shrink-0"
                                title="Log in straight to Webmail"
                              >
                                {launchingKey === `${service.id}-webmaild` ? (
                                  <RefreshCw className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Mail className="w-3 h-3" />
                                )}
                                <span>Webmail</span>
                              </button>
                            </>
                          )}
                          {service.status === 'suspended' && (
                            <button
                              onClick={() => {
                                setSelectedService(service);
                                setIsDetailsOpen(true);
                              }}
                              className="px-2.5 py-1 bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 hover:bg-rose-600 hover:text-white rounded-lg text-[11px] font-bold transition-all border border-rose-200 dark:border-rose-800 whitespace-nowrap shrink-0"
                            >
                              View Suspension
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setSelectedService(service);
                              setShowPasswordForm(false);
                              setPasswordNotice(null);
                              setLiveTelemetry(null);
                              setIsDetailsOpen(true);
                            }}
                            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                            title="Manage Service"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Table Footer */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            <div>
              Show <strong>10</strong> entries • Showing 1 to {filteredServices.length} of {filteredServices.length} entries
            </div>
            <div className="flex items-center gap-1.5">
              <button disabled className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 opacity-50 cursor-not-allowed">
                Previous
              </button>
              <button className="px-2.5 py-1 rounded-lg bg-blue-600 text-white font-bold">1</button>
              <button disabled className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 opacity-50 cursor-not-allowed">
                Next
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Service Details & Authentic Direct SSO Modal */}
      {isDetailsOpen && selectedService && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl p-6 sm:p-8 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">{selectedService.name}</h2>
                  {getStatusBadge(selectedService.status)}
                  {isServicePendingDomain(selectedService) && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                      <Clock className="w-3.5 h-3.5" />
                      Pending Domain
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Assigned Domain:{' '}
                  <strong className="font-mono text-blue-600 dark:text-blue-400">
                    {isServicePendingDomain(selectedService) ? 'Not connected yet' : selectedService.domain}
                  </strong>
                </p>
              </div>

              <button
                onClick={() => setIsDetailsOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Option C Pending Domain Connect Prompt */}
            {selectedService.status === 'active' && isServicePendingDomain(selectedService) && (
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-extrabold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>Your hosting plan is active — connect a domain to launch your site</span>
                  </div>
                  <p className="text-[11px] text-amber-800/90 dark:text-amber-300/90">
                    Attach a verified domain from your account or point an external domain to {resolveNameserver(selectedService, 0)} and {resolveNameserver(selectedService, 1)}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsDetailsOpen(false);
                    setConnectDomainService(selectedService);
                  }}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs rounded-xl shadow-sm flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Connect Domain Now</span>
                </button>
              </div>
            )}

            {/* Direct Authentic cPanel / Webmail SSO Buttons */}
            {selectedService.status === 'active' && !isServicePendingDomain(selectedService) && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <button
                  onClick={() => handleLaunchRealSso(selectedService, 'cpaneld')}
                  disabled={launchingKey === `${selectedService.id}-cpaneld`}
                  className="p-3 rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-bold text-xs flex flex-col items-center gap-1.5 shadow-md shadow-blue-600/20 transition-all hover:scale-[1.02]"
                >
                  {launchingKey === `${selectedService.id}-cpaneld` ? (
                    <RefreshCw className="w-5 h-5 animate-spin" />
                  ) : (
                    <Server className="w-5 h-5" />
                  )}
                  <span>Log in to cPanel</span>
                </button>

                <button
                  onClick={() => handleLaunchRealSso(selectedService, 'webmaild')}
                  disabled={launchingKey === `${selectedService.id}-webmaild`}
                  className="p-3 rounded-2xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 text-slate-800 dark:text-slate-200 font-bold text-xs flex flex-col items-center gap-1.5 transition-all hover:scale-[1.02]"
                >
                  {launchingKey === `${selectedService.id}-webmaild` ? (
                    <RefreshCw className="w-5 h-5 animate-spin text-indigo-500" />
                  ) : (
                    <Mail className="w-5 h-5 text-indigo-500" />
                  )}
                  <span>Log in to Webmail</span>
                </button>

                <button
                  onClick={() => handleLaunchRealSso(selectedService, 'cpaneld', 'SSL_TLS_Status')}
                  disabled={launchingKey === `${selectedService.id}-cpaneld-SSL_TLS_Status`}
                  className="p-3 rounded-2xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 text-slate-800 dark:text-slate-200 font-bold text-xs flex flex-col items-center gap-1.5 transition-all hover:scale-[1.02]"
                >
                  {launchingKey === `${selectedService.id}-cpaneld-SSL_TLS_Status` ? (
                    <RefreshCw className="w-5 h-5 animate-spin text-amber-500" />
                  ) : (
                    <Zap className="w-5 h-5 text-amber-500" />
                  )}
                  <span>SSL in cPanel</span>
                </button>

                <button
                  onClick={() => {
                    setShowPasswordForm((prev) => !prev);
                    setPasswordNotice(null);
                  }}
                  className="p-3 rounded-2xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-xs flex flex-col items-center gap-1.5 transition-all hover:scale-[1.02]"
                >
                  <Key className="w-5 h-5 text-emerald-500" />
                  <span>Change Password</span>
                </button>
              </div>
            )}

            {/* Inline SSO feedback inside modal */}
            {ssoNotice && (
              <div
                className={`rounded-2xl p-3.5 border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                  ssoNotice.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                    : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                }`}
              >
                <div>
                  <div className="font-extrabold">{ssoNotice.title}</div>
                  <p className="opacity-90 mt-0.5">{ssoNotice.message}</p>
                </div>
                {ssoNotice.ssoUrl && (
                  <a
                    href={ssoNotice.ssoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shrink-0 text-center"
                  >
                    {ssoNotice.actionLabel || 'Open Now ↗'}
                  </a>
                )}
              </div>
            )}

            {/* Inline Real cPanel Password Reset Form */}
            {showPasswordForm && selectedService.status === 'active' && (
              <form
                onSubmit={handlePasswordChangeSubmit}
                className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3 text-xs"
              >
                <div className="font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <Key className="w-4 h-4 text-emerald-500" />
                  <span>Update cPanel & FTP Password for "{selectedService.cpanelUser}"</span>
                </div>
                {passwordNotice && (
                  <div
                    className={`p-2.5 rounded-xl font-semibold ${
                      passwordNotice.type === 'success'
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200'
                        : 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200'
                    }`}
                  >
                    {passwordNotice.text}
                  </div>
                )}
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="password"
                    value={newCpanelPassword}
                    onChange={(e) => setNewCpanelPassword(e.target.value)}
                    placeholder="New cPanel password (min 8 characters)"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
                    required
                  />
                  <button
                    type="submit"
                    disabled={isSavingPassword}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold rounded-xl"
                  >
                    {isSavingPassword ? 'Updating...' : 'Save Password'}
                  </button>
                </div>
              </form>
            )}

            {/* Live cPanel UAPI Sync Header + Usage Meters */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Resource Allocation & Live Server Quota
                </span>
                {selectedService.status === 'active' && (
                  <button
                    type="button"
                    onClick={() => handleRefreshTelemetry(selectedService)}
                    disabled={isLoadingTelemetry}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-blue-600 dark:text-blue-400 text-[11px] font-bold flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingTelemetry ? 'animate-spin' : ''}`} />
                    <span>{isLoadingTelemetry ? 'Syncing cPanel...' : 'Sync Live cPanel Usage'}</span>
                  </button>
                )}
              </div>

              {liveTelemetry && !liveTelemetry.success && liveTelemetry.error && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-300">
                  {liveTelemetry.error}
                </div>
              )}

              {liveTelemetry && liveTelemetry.success && (
                <div className="grid grid-cols-3 gap-2.5 text-xs">
                  <div className="p-3 rounded-2xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/70">
                    <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <Database className="w-3.5 h-3.5 text-blue-500" />
                      MySQL Databases
                    </div>
                    <div className="text-sm font-black text-slate-900 dark:text-white mt-0.5">
                      {liveTelemetry.databaseCount ?? 0} Active
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/70">
                    <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5 text-indigo-500" />
                      Email Accounts
                    </div>
                    <div className="text-sm font-black text-slate-900 dark:text-white mt-0.5">
                      {liveTelemetry.emailCount ?? 0} Mailboxes
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70">
                    <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                      AutoSSL Status
                    </div>
                    <div className="text-sm font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {liveTelemetry.sslActive ? 'SSL Active' : 'Pending SSL'}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(() => {
                const diskLimit =
                  liveTelemetry?.success && liveTelemetry.diskLimitMb !== undefined
                    ? liveTelemetry.diskLimitMb
                    : Number(selectedService.diskLimitMb) || 0;
                const diskUsage =
                  liveTelemetry?.success && liveTelemetry.diskUsedMb !== undefined
                    ? liveTelemetry.diskUsedMb
                    : Number(selectedService.diskUsageMb) || 0;
                const diskPct = diskLimit > 0 ? Math.min(100, Math.round((diskUsage / diskLimit) * 100)) : 0;
                const bwLimit = Number(selectedService.bandwidthLimitGb) || 0;
                const bwUsage = Number(selectedService.bandwidthUsageGb) || 0;
                const bwPct = bwLimit > 0 ? Math.min(100, Math.round((bwUsage / bwLimit) * 100)) : 0;
                return (
                  <>
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                          <HardDrive className="w-4 h-4 text-cyan-500" />
                          Disk NVMe Storage
                        </span>
                        <span>{diskLimit > 0 ? `${diskPct}%` : 'Unlimited'}</span>
                      </div>
                      <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div className="h-full bg-cyan-500 rounded-full transition-all" style={{ width: `${diskLimit > 0 ? diskPct : 8}%` }} />
                      </div>
                      <div className="text-[11px] text-slate-400 flex justify-between">
                        <span>{diskUsage >= 1024 ? `${(diskUsage / 1024).toFixed(2)} GB` : `${diskUsage} MB`} Used</span>
                        <span>{diskLimit > 0 ? `${diskLimit >= 1024 ? `${(diskLimit / 1024).toFixed(0)} GB` : `${diskLimit} MB`} Total` : 'Unlimited Pool'}</span>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                          <Cpu className="w-4 h-4 text-indigo-500" />
                          Bandwidth Transfer
                        </span>
                        <span>{bwLimit > 0 ? `${bwPct}%` : 'Unmetered'}</span>
                      </div>
                      <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div className="h-full bg-indigo-500 rounded-full transition-all" style={{ width: `${bwLimit > 0 ? bwPct : 8}%` }} />
                      </div>
                      <div className="text-[11px] text-slate-400 flex justify-between">
                        <span>{bwUsage} GB Used</span>
                        <span>{bwLimit > 0 ? `${bwLimit} GB Limit` : 'Unmetered Transfer'}</span>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>

            {/* Server & Node Specs */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-3 text-xs">
              <h4 className="font-extrabold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
                Hosting Specifications
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 font-mono">
                <div>
                  <span className="text-slate-400 block text-[10px]">Server IP</span>
                  <strong className="text-slate-800 dark:text-slate-200">
                    {selectedService.ipAddress || whmPublicConfig?.serverIp || 'Not assigned'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">PHP Version</span>
                  <strong className="text-slate-800 dark:text-slate-200">{selectedService.phpVersion || 'Configured on Server'}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">cPanel Username</span>
                  <strong className="text-slate-800 dark:text-slate-200">{selectedService.cpanelUser || 'Not linked'}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Primary Nameserver</span>
                  <div className="flex items-center gap-1.5">
                    <strong className="text-slate-800 dark:text-slate-200">{resolveNameserver(selectedService, 0)}</strong>
                    <button
                      type="button"
                      onClick={() => handleCopyNs(resolveNameserver(selectedService, 0))}
                      className="text-slate-400 hover:text-blue-500"
                      title="Copy Primary Nameserver"
                    >
                      {copiedNs === resolveNameserver(selectedService, 0) ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Secondary Nameserver</span>
                  <div className="flex items-center gap-1.5">
                    <strong className="text-slate-800 dark:text-slate-200">{resolveNameserver(selectedService, 1)}</strong>
                    <button
                      type="button"
                      onClick={() => handleCopyNs(resolveNameserver(selectedService, 1))}
                      className="text-slate-400 hover:text-blue-500"
                      title="Copy Secondary Nameserver"
                    >
                      {copiedNs === resolveNameserver(selectedService, 1) ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Free AutoSSL &amp; Next Due Date</span>
                  <strong className="text-slate-800 dark:text-slate-200">
                    {selectedService.freeSslStatus === 'pending_dns'
                      ? 'Pending DNS'
                      : isServicePendingDomain(selectedService)
                      ? 'Awaiting Domain'
                      : 'Active'} • {selectedService.expiryDate}
                  </strong>
                </div>
              </div>
            </div>

            {/* cPanel & Database Security Recommendations */}
            <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/60 space-y-2 text-[11px] text-emerald-900 dark:text-emerald-200">
              <div className="font-extrabold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Recommended cPanel & Database Hygiene</span>
              </div>
              <ul className="list-disc pl-5 space-y-1 opacity-90">
                <li>Download a full home-directory &amp; MySQL archive in cPanel &gt; Backup before theme or plugin upgrades.</li>
                <li>Restrict MySQL database privileges per-application and enable AutoSSL + Force HTTPS Redirect inside cPanel &gt; Domains.</li>
              </ul>
            </div>

            {/* Close Button */}
            <div className="flex justify-end pt-2">
              <button
                onClick={() => setIsDetailsOpen(false)}
                className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl"
              >
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Connect Domain Modal for Option C "Pending Domain" services */}
      <ConnectHostingDomainModal
        isOpen={Boolean(connectDomainService)}
        service={connectDomainService}
        paymentSubmissions={paymentSubmissions}
        onClose={() => setConnectDomainService(null)}
        onConnected={(updatedSvc, message) => {
          setSelectedService(updatedSvc);
          setSsoNotice({
            type: 'success',
            title: `Domain Connected: ${updatedSvc.domain}`,
            message,
          });
        }}
        onBuyNewDomain={onNavigateToDomainSearch}
      />
    </div>
  );
};
