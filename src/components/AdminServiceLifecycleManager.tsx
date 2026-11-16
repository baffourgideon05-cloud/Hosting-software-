import React, { useState, useEffect } from 'react';
import {
  Server,
  Layers,
  Search,
  CheckCircle2,
  AlertTriangle,
  Ban,
  Clock,
  RefreshCw,
  Calendar,
  User,
  Mail,
  HardDrive,
  Cpu,
  Globe,
  ExternalLink,
  ShieldAlert,
  Play,
  History,
  Edit,
  X,
  Check,
  ChevronRight,
  Sparkles,
  Zap,
  Activity,
  ArrowRight
} from 'lucide-react';
import { HostingService, ServiceStatus } from '../types';
import { serviceLifecycleEngine, LifecycleScanResult } from '../services/serviceLifecycleEngine';
import { systemDatabase } from '../services/systemDatabase';

interface AdminServiceLifecycleManagerProps {
  onOpenCpanel?: (service: HostingService) => void;
}

export const AdminServiceLifecycleManager: React.FC<AdminServiceLifecycleManagerProps> = ({
  onOpenCpanel
}) => {
  const [services, setServices] = useState<Array<HostingService & { daysRemaining: number; isExpiringSoon: boolean; isExpired: boolean }>>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'expiring_soon' | 'suspended' | 'terminated' | 'pending'>('all');
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<LifecycleScanResult | null>(null);
  const [selectedServiceForTimeline, setSelectedServiceForTimeline] = useState<HostingService | null>(null);
  
  // Modal states for action dialogs
  const [suspendModalService, setSuspendModalService] = useState<HostingService | null>(null);
  const [suspendReason, setSuspendReason] = useState('Payment Overdue / Subscription Expired');
  const [isCustomReason, setIsCustomReason] = useState(false);
  
  const [editDateModalService, setEditDateModalService] = useState<HostingService | null>(null);
  const [newExpiryDate, setNewExpiryDate] = useState('');

  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);
  const [pendingTerminateId, setPendingTerminateId] = useState<string | null>(null);

  const loadData = () => {
    setServices(serviceLifecycleEngine.getServices());
  };

  useEffect(() => {
    loadData();
    const unsub = serviceLifecycleEngine.subscribe(() => {
      loadData();
    });
    return () => unsub();
  }, []);

  const showNotification = (msg: string, type: 'success' | 'info' | 'error' = 'success') => {
    setNotification({ message: msg, type });
    setTimeout(() => setNotification(null), 4500);
  };

  // Trigger automated scan
  const handleTriggerAutomationScan = async () => {
    setIsScanning(true);
    try {
      const result = await serviceLifecycleEngine.runAutomatedLifecycleScan();
      setScanResult(result);
      loadData();
      showNotification(
        `Automated scan completed! Scanned ${result.scannedCount} services. Suspended: ${result.newlySuspended.length}, Alerted: ${result.newlyAlerted.length}`,
        'info'
      );
    } catch (e: any) {
      showNotification(`Scan error: ${e.message}`, 'error');
    } finally {
      setIsScanning(false);
    }
  };

  // Status transitions
  const handleUnsuspend = async (service: HostingService) => {
    try {
      const res = await serviceLifecycleEngine.updateServiceStatus(
        service.id,
        'active',
        'Administrative unsuspension - service restored',
        'admin'
      );
      if (res.success) {
        showNotification(`✅ Account for ${service.domain} unsuspended and reactivated!`);
      }
    } catch (e: any) {
      showNotification(`Failed to unsuspend: ${e.message}`, 'error');
    }
  };

  const handleConfirmSuspend = async () => {
    if (!suspendModalService) return;
    try {
      const res = await serviceLifecycleEngine.updateServiceStatus(
        suspendModalService.id,
        'suspended',
        suspendReason,
        'admin'
      );
      if (res.success) {
        showNotification(`🚫 Account for ${suspendModalService.domain} has been suspended!`);
        setSuspendModalService(null);
      }
    } catch (e: any) {
      showNotification(`Failed to suspend: ${e.message}`, 'error');
    }
  };

  const handleTerminate = async (service: HostingService) => {
    if (pendingTerminateId !== service.id) {
      setPendingTerminateId(service.id);
      showNotification(`Click Terminate again within 5 seconds to permanently terminate "${service.domain}".`, 'error');
      setTimeout(() => setPendingTerminateId((p) => (p === service.id ? null : p)), 5000);
      return;
    }
    setPendingTerminateId(null);
    try {
      const res = await serviceLifecycleEngine.updateServiceStatus(
        service.id,
        'terminated',
        'Administrative manual termination',
        'admin'
      );
      if (res.success) {
        showNotification(`Account for ${service.domain} marked as terminated.`);
      }
    } catch (e: any) {
      showNotification(`Error terminating: ${e.message}`, 'error');
    }
  };

  const handleQuickExtend = async (service: HostingService, months: number) => {
    try {
      const res = await serviceLifecycleEngine.renewService(service.id, months);
      if (res.success) {
        showNotification(`Extended subscription for ${service.domain} until ${res.newExpiryDate} (+${months} mo)`);
      }
    } catch (e: any) {
      showNotification(`Extension error: ${e.message}`, 'error');
    }
  };

  const handleSaveCustomDate = async () => {
    if (!editDateModalService || !newExpiryDate) return;
    try {
      const ok = await serviceLifecycleEngine.setServiceExpiryDate(editDateModalService.id, newExpiryDate);
      if (ok) {
        showNotification(`Expiry date for ${editDateModalService.domain} updated to ${newExpiryDate}.`);
        setEditDateModalService(null);
      }
    } catch (e: any) {
      showNotification(`Date update error: ${e.message}`, 'error');
    }
  };

  // Metrics
  const totalCount = services.length;
  const activeCount = services.filter(s => s.status === 'active').length;
  const expiringSoonCount = services.filter(s => s.isExpiringSoon && s.status === 'active').length;
  const suspendedCount = services.filter(s => s.status === 'suspended').length;
  const terminatedCount = services.filter(s => s.status === 'terminated').length;

  // Filtered Services
  const filteredServices = services.filter(s => {
    const term = searchTerm.toLowerCase();
    const matchesSearch = 
      s.domain.toLowerCase().includes(term) ||
      s.name.toLowerCase().includes(term) ||
      s.cpanelUser.toLowerCase().includes(term) ||
      (s.customerEmail && s.customerEmail.toLowerCase().includes(term)) ||
      (s.customerName && s.customerName.toLowerCase().includes(term));

    if (statusFilter === 'all') return matchesSearch;
    if (statusFilter === 'expiring_soon') return matchesSearch && s.isExpiringSoon && s.status === 'active';
    return matchesSearch && s.status === statusFilter;
  });

  return (
    <div className="space-y-6 animate-in fade-in">
      
      {/* Top Banner with Automated Scan Trigger */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-indigo-500/30 rounded-3xl p-6 sm:p-8 text-white shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-black uppercase tracking-wider border border-indigo-400/30">
              <Zap className="w-3.5 h-3.5" />
              Automated Lifecycle & cPanel API Sync Engine
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Hosting Services & Lifecycle Automation
            </h2>
            <p className="text-slate-300 text-xs sm:text-sm max-w-2xl">
              Automatic date evaluation checks subscription validity, flags upcoming 3-day expirations, automatically suspends overdue accounts on WHM/cPanel servers, and provides manual administrative overrides.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleTriggerAutomationScan}
              disabled={isScanning}
              className="px-5 py-3 bg-gradient-to-r from-indigo-500 to-blue-600 hover:from-indigo-400 hover:to-blue-500 text-white font-black text-xs rounded-2xl shadow-xl shadow-indigo-500/25 flex items-center gap-2.5 transition-all hover:scale-105 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isScanning ? 'animate-spin' : ''}`} />
              <span>{isScanning ? 'Scanning Engine Running...' : 'Run Auto-Lifecycle Scan Now'}</span>
            </button>
          </div>
        </div>

        {/* Global Summary Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-6 pt-6 border-t border-slate-800/80">
          <div 
            onClick={() => setStatusFilter('all')}
            className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
              statusFilter === 'all' 
                ? 'bg-indigo-600/30 border-indigo-400' 
                : 'bg-slate-800/50 border-slate-700/50 hover:bg-slate-800'
            }`}
          >
            <div className="text-xs text-slate-400 font-bold">Total Accounts</div>
            <div className="text-2xl font-black text-white mt-1">{totalCount}</div>
          </div>

          <div 
            onClick={() => setStatusFilter('active')}
            className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
              statusFilter === 'active' 
                ? 'bg-emerald-600/30 border-emerald-400' 
                : 'bg-slate-800/50 border-slate-700/50 hover:bg-slate-800'
            }`}
          >
            <div className="text-xs text-emerald-400 font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Active</span>
            </div>
            <div className="text-2xl font-black text-emerald-300 mt-1">{activeCount}</div>
          </div>

          <div 
            onClick={() => setStatusFilter('expiring_soon')}
            className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
              statusFilter === 'expiring_soon' 
                ? 'bg-amber-600/30 border-amber-400' 
                : 'bg-slate-800/50 border-slate-700/50 hover:bg-slate-800'
            }`}
          >
            <div className="text-xs text-amber-400 font-bold flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 animate-pulse" />
              <span>Expiring (&lt; 3 Days)</span>
            </div>
            <div className="text-2xl font-black text-amber-300 mt-1">{expiringSoonCount}</div>
          </div>

          <div 
            onClick={() => setStatusFilter('suspended')}
            className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
              statusFilter === 'suspended' 
                ? 'bg-rose-600/30 border-rose-400' 
                : 'bg-slate-800/50 border-slate-700/50 hover:bg-slate-800'
            }`}
          >
            <div className="text-xs text-rose-400 font-bold flex items-center gap-1.5">
              <Ban className="w-3.5 h-3.5" />
              <span>Suspended</span>
            </div>
            <div className="text-2xl font-black text-rose-300 mt-1">{suspendedCount}</div>
          </div>

          <div 
            onClick={() => setStatusFilter('terminated')}
            className={`p-3.5 rounded-2xl border transition-all cursor-pointer col-span-2 sm:col-span-1 ${
              statusFilter === 'terminated' 
                ? 'bg-slate-600/40 border-slate-400' 
                : 'bg-slate-800/50 border-slate-700/50 hover:bg-slate-800'
            }`}
          >
            <div className="text-xs text-slate-400 font-bold">Terminated</div>
            <div className="text-2xl font-black text-slate-300 mt-1">{terminatedCount}</div>
          </div>
        </div>
      </div>

      {/* Notification */}
      {notification && (
        <div className={`p-4 rounded-2xl border flex items-center justify-between text-xs sm:text-sm font-bold shadow-lg animate-in slide-in-from-top-2 ${
          notification.type === 'error'
            ? 'bg-rose-500/15 border-rose-500/30 text-rose-800 dark:text-rose-200'
            : notification.type === 'info'
            ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-800 dark:text-indigo-200'
            : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
        }`}>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{notification.message}</span>
          </div>
          <button onClick={() => setNotification(null)} className="p-1 hover:bg-black/10 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Table Card */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-5">
        
        {/* Filter and Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors ${
                statusFilter === 'all'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              All ({totalCount})
            </button>
            <button
              onClick={() => setStatusFilter('active')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors ${
                statusFilter === 'active'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100'
              }`}
            >
              Active ({activeCount})
            </button>
            <button
              onClick={() => setStatusFilter('expiring_soon')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors ${
                statusFilter === 'expiring_soon'
                  ? 'bg-amber-600 text-white'
                  : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100'
              }`}
            >
              Expiring &lt;3 Days ({expiringSoonCount})
            </button>
            <button
              onClick={() => setStatusFilter('suspended')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors ${
                statusFilter === 'suspended'
                  ? 'bg-rose-600 text-white'
                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100'
              }`}
            >
              Suspended ({suspendedCount})
            </button>
            <button
              onClick={() => setStatusFilter('terminated')}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors ${
                statusFilter === 'terminated'
                  ? 'bg-slate-700 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200'
              }`}
            >
              Terminated ({terminatedCount})
            </button>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search domain, cPanel user, email..."
              className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Accounts Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase tracking-wider font-extrabold text-[10px]">
                <th className="pb-3 px-3">Service & Domain</th>
                <th className="pb-3 px-3">cPanel User / IP</th>
                <th className="pb-3 px-3">Billing & Expiry</th>
                <th className="pb-3 px-3">Lifecycle Status</th>
                <th className="pb-3 px-3 text-right">Admin Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
              {filteredServices.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    No hosting accounts matching the selected criteria.
                  </td>
                </tr>
              ) : (
                filteredServices.map((service) => {
                  const isExpiring = service.isExpiringSoon && service.status === 'active';
                  const isOverdue = service.isExpired;

                  return (
                    <tr 
                      key={service.id} 
                      className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                        service.status === 'suspended' 
                          ? 'bg-rose-50/40 dark:bg-rose-950/10' 
                          : isExpiring 
                          ? 'bg-amber-50/40 dark:bg-amber-950/10' 
                          : ''
                      }`}
                    >
                      {/* Service & Domain */}
                      <td className="py-4 px-3">
                        <div className="font-black text-slate-900 dark:text-white text-xs sm:text-sm flex items-center gap-2">
                          <span>{service.name}</span>
                          {service.autoRenew && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                              Auto-Renew
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-slate-500 dark:text-slate-400 text-[11px] mt-0.5 flex items-center gap-1.5">
                          <Globe className="w-3 h-3 text-cyan-500" />
                          <strong>{service.domain}</strong>
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          Client: {service.customerName || 'Gideon Baffour'} ({service.customerEmail || 'baffourgideon05@gmail.com'})
                        </div>
                      </td>

                      {/* cPanel User & IP */}
                      <td className="py-4 px-3">
                        <div className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                          user: <span className="text-indigo-600 dark:text-indigo-400">{service.cpanelUser}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                          IP: {service.ipAddress}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          Quota: {(service.diskUsageMb / 1024).toFixed(1)} / {(service.diskLimitMb / 1024).toFixed(0)} GB
                        </div>
                      </td>

                      {/* Billing & Expiry */}
                      <td className="py-4 px-3">
                        <div className="font-bold text-slate-900 dark:text-white">
                          ${service.price.toFixed(2)} / {service.billingCycle}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          <span>Due: <strong>{service.expiryDate}</strong></span>
                        </div>
                        
                        {/* Countdown Badge */}
                        <div className="mt-1">
                          {service.status === 'active' && service.daysRemaining > 3 && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {service.daysRemaining} days remaining
                            </span>
                          )}
                          {isExpiring && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/40 inline-flex items-center gap-1 animate-pulse">
                              <AlertTriangle className="w-3 h-3" />
                              Expiring in {service.daysRemaining} day{service.daysRemaining === 1 ? '' : 's'}
                            </span>
                          )}
                          {service.status === 'suspended' && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500/20 text-rose-600 dark:text-rose-300 border border-rose-500/40 inline-flex items-center gap-1">
                              <Ban className="w-3 h-3" />
                              {service.daysRemaining <= 0 ? `Overdue by ${Math.abs(service.daysRemaining)} days` : 'Suspended'}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-4 px-3">
                        {service.status === 'active' ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                            Active
                          </span>
                        ) : service.status === 'suspended' ? (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                              <Ban className="w-3.5 h-3.5 text-rose-500" />
                              Suspended
                            </span>
                            {service.suspensionReason && (
                              <div className="text-[10px] text-rose-600 dark:text-rose-400 line-clamp-1 max-w-xs" title={service.suspensionReason}>
                                {service.suspensionReason}
                              </div>
                            )}
                          </div>
                        ) : service.status === 'terminated' ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-300 dark:border-slate-700">
                            <Ban className="w-3.5 h-3.5 text-slate-400" />
                            Terminated
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                            <Clock className="w-3.5 h-3.5" />
                            {service.status}
                          </span>
                        )}
                      </td>

                      {/* Admin Action Buttons */}
                      <td className="py-4 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          
                          {/* Unsuspend / Activate */}
                          {service.status === 'suspended' && (
                            <button
                              onClick={() => handleUnsuspend(service)}
                              className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-[11px] transition-all shadow-sm flex items-center gap-1"
                              title="Unsuspend account on WHM/cPanel"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Unsuspend</span>
                            </button>
                          )}

                          {/* Suspend Action */}
                          {service.status === 'active' && (
                            <button
                              onClick={() => {
                                setSuspendModalService(service);
                                setSuspendReason('Payment Overdue / Subscription Expired');
                                setIsCustomReason(false);
                              }}
                              className="px-2.5 py-1.5 bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 hover:bg-rose-600 hover:text-white border border-rose-200 dark:border-rose-800 font-bold rounded-lg text-[11px] transition-all flex items-center gap-1"
                              title="Suspend account"
                            >
                              <Ban className="w-3 h-3" />
                              <span>Suspend</span>
                            </button>
                          )}

                          {/* Quick Extend Subscriptions */}
                          <button
                            onClick={() => handleQuickExtend(service, 12)}
                            className="px-2.5 py-1.5 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-600 hover:text-white border border-indigo-200 dark:border-indigo-800 font-bold rounded-lg text-[11px] transition-all flex items-center gap-1"
                            title="Renew subscription by 1 Year"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>+1 Yr</span>
                          </button>

                          {/* Date Edit Button */}
                          <button
                            onClick={() => {
                              setEditDateModalService(service);
                              setNewExpiryDate(service.expiryDate);
                            }}
                            className="p-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg text-[11px]"
                            title="Edit Expiry Date"
                          >
                            <Calendar className="w-3.5 h-3.5" />
                          </button>

                          {/* Timeline / Audit History */}
                          <button
                            onClick={() => setSelectedServiceForTimeline(service)}
                            className="p-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg text-[11px]"
                            title="View Lifecycle Timeline & Audit Log"
                          >
                            <History className="w-3.5 h-3.5" />
                          </button>

                          {/* Direct cPanel Login */}
                          {onOpenCpanel && service.status !== 'terminated' && (
                            <button
                              onClick={() => onOpenCpanel(service)}
                              className="px-2 py-1 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-lg text-[11px] transition-all flex items-center gap-1 shadow-sm"
                              title="cPanel Single Sign-On"
                            >
                              <span>cPanel</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </button>
                          )}

                          {/* Terminate */}
                          {service.status !== 'terminated' && (
                            <button
                              onClick={() => handleTerminate(service)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
                              title="Permanently Terminate Account"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}

                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

      </div>

      {/* ========================================================================= */}
      {/* 1. SUSPEND ACCOUNT REASON MODAL                                          */}
      {/* ========================================================================= */}
      {suspendModalService && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-5 animate-in zoom-in-95">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 dark:text-white text-base">
                    Suspend Hosting Account
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    {suspendModalService.domain} ({suspendModalService.cpanelUser})
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setSuspendModalService(null)}
                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Select Reason for Suspension
              </label>

              <div className="space-y-2">
                {[
                  'Payment Overdue / Subscription Expired',
                  'High CPU / MySQL Resource Exhaustion',
                  'Malware / Compromised Script Detected',
                  'Terms of Service / DMCA Infringement',
                  'Administrative Hold Pending Verification'
                ].map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => {
                      setSuspendReason(reason);
                      setIsCustomReason(false);
                    }}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-between ${
                      !isCustomReason && suspendReason === reason
                        ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-500 text-rose-700 dark:text-rose-300 shadow-sm'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{reason}</span>
                    {!isCustomReason && suspendReason === reason && <Check className="w-4 h-4 text-rose-500" />}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => setIsCustomReason(true)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-between ${
                    isCustomReason
                      ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-500 text-rose-700 dark:text-rose-300 shadow-sm'
                      : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>Custom Reason...</span>
                  {isCustomReason && <Check className="w-4 h-4 text-rose-500" />}
                </button>
              </div>

              {isCustomReason && (
                <textarea
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value)}
                  placeholder="Enter detailed reason for suspension..."
                  className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
                  rows={3}
                />
              )}

              <p className="text-[11px] text-slate-400">
                Suspending will instantly block web traffic, freeze MySQL & mail sending, and update the WHM server API.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSuspendModalService(null)}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSuspend}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-rose-600/30 flex items-center gap-1.5"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>Confirm Suspension</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. OVERRIDE EXPIRY DATE MODAL                                             */}
      {/* ========================================================================= */}
      {editDateModalService && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-5 animate-in zoom-in-95">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                  <Calendar className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 dark:text-white text-base">
                    Adjust Service Expiry Date
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    {editDateModalService.domain}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setEditDateModalService(null)}
                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Select New Expiration / Next Due Date
                </label>
                <input
                  type="date"
                  value={newExpiryDate}
                  onChange={(e) => setNewExpiryDate(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const d = new Date();
                    d.setDate(d.getDate() + 2); // 2 days -> triggers 3-day notice
                    setNewExpiryDate(d.toISOString().split('T')[0]);
                  }}
                  className="px-3 py-1.5 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-lg text-[11px] font-bold"
                >
                  Test 2-Day Warning
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const d = new Date();
                    d.setDate(d.getDate() - 2); // -2 days -> triggers auto-suspension
                    setNewExpiryDate(d.toISOString().split('T')[0]);
                  }}
                  className="px-3 py-1.5 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-lg text-[11px] font-bold"
                >
                  Test Expired / Overdue
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setEditDateModalService(null)}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveCustomDate}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-indigo-600/30"
              >
                Save & Recalculate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. LIFECYCLE TIMELINE & AUDIT HISTORY MODAL                               */}
      {/* ========================================================================= */}
      {selectedServiceForTimeline && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-5 animate-in zoom-in-95 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                  <History className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 dark:text-white text-base">
                    Service Lifecycle History
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    {selectedServiceForTimeline.domain}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setSelectedServiceForTimeline(null)}
                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="relative pl-6 border-l-2 border-slate-200 dark:border-slate-800 space-y-6">
                {(selectedServiceForTimeline.timeline || []).map((evt, idx) => (
                  <div key={evt.id || idx} className="relative group">
                    <div className={`absolute -left-[31px] top-0.5 w-4 h-4 rounded-full border-2 border-white dark:border-slate-900 ${
                      evt.type === 'suspended'
                        ? 'bg-rose-500'
                        : evt.type === 'provisioned' || evt.type === 'created'
                        ? 'bg-emerald-500'
                        : 'bg-blue-500'
                    }`} />
                    <div className="space-y-0.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-extrabold text-slate-900 dark:text-white">
                          {evt.title}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {evt.timestamp}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {evt.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSelectedServiceForTimeline(null)}
                className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl"
              >
                Close History
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
