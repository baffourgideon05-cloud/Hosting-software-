import React, { useState } from 'react';
import {
  Server,
  ShoppingCart,
  Layers,
  Search,
  Plus,
  ArrowLeft,
  ChevronRight,
  ExternalLink,
  Lock,
  Mail,
  Zap,
  Globe,
  HardDrive,
  Cpu,
  ShieldCheck,
  RefreshCw,
  Clock,
  Ban,
  CheckCircle2,
  MoreHorizontal,
  X
} from 'lucide-react';
import { HostingService, Currency } from '../types';

interface MyProductsAndServicesViewProps {
  hostingServices: HostingService[];
  currency: Currency;
  onNavigateHome: () => void;
  onNavigateDashboard: () => void;
  onPlaceNewOrder: () => void;
  onOpenAddons: () => void;
  onManageCpanel?: (service: HostingService, section?: string) => void;
}

export const MyProductsAndServicesView: React.FC<MyProductsAndServicesViewProps> = ({
  hostingServices,
  currency,
  onNavigateHome,
  onNavigateDashboard,
  onPlaceNewOrder,
  onOpenAddons,
  onManageCpanel
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'pending' | 'terminated' | 'suspended'>('all');
  const [selectedService, setSelectedService] = useState<HostingService | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);

  // Currency helper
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

  // Filtered Services
  const filteredServices = hostingServices.filter(s => {
    const matchesSearch = s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          s.domain.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          s.planName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || s.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            Active
          </span>
        );
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
            <Clock className="w-3.5 h-3.5 text-amber-500" />
            Pending
          </span>
        );
      case 'terminated':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
            <Ban className="w-3.5 h-3.5 text-slate-400" />
            Terminated
          </span>
        );
      case 'suspended':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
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

  return (
    <div className="space-y-6">
      
      {/* Top Header & Breadcrumbs matching WHMCS */}
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          My Products & Services
        </h1>
        <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
          <button 
            onClick={onNavigateHome}
            className="hover:text-blue-500 hover:underline transition-colors"
          >
            Portal Home
          </button>
          <span>/</span>
          <button 
            onClick={onNavigateDashboard}
            className="hover:text-blue-500 hover:underline transition-colors"
          >
            Client Area
          </button>
          <span>/</span>
          <span className="text-slate-600 dark:text-slate-300 font-semibold">My Products & Services</span>
        </div>
      </div>

      {/* Main Grid: Left Actions Sidebar & Right Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Left Sidebar Actions Card */}
        <div className="lg:col-span-3 space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Actions
            </h3>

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
          
          {/* Top Controls: Filter dropdown, Search input & Add New */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">View:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Entries ({hostingServices.length})</option>
                <option value="active">Active ({hostingServices.filter(s => s.status === 'active').length})</option>
                <option value="pending">Pending ({hostingServices.filter(s => s.status === 'pending').length})</option>
                <option value="terminated">Terminated ({hostingServices.filter(s => s.status === 'terminated').length})</option>
                <option value="suspended">Suspended ({hostingServices.filter(s => s.status === 'suspended').length})</option>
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
                  filteredServices.map((service) => (
                    <tr 
                      key={service.id}
                      onClick={() => {
                        setSelectedService(service);
                        setIsDetailsOpen(true);
                      }}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer group"
                    >
                      <td className="py-4 px-3">
                        <div className="font-extrabold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                          {service.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                          {service.domain}
                        </div>
                      </td>

                      <td className="py-4 px-3 font-bold text-slate-800 dark:text-slate-200">
                        {formatMoney(service.price, service.billingCycle)}
                      </td>

                      <td className="py-4 px-3 text-slate-600 dark:text-slate-300 font-medium">
                        {formatDueDate(service.expiryDate)}
                      </td>

                      <td className="py-4 px-3">
                        <div className="space-y-1">
                          {getStatusBadge(service.status)}
                          {service.status === 'suspended' && service.suspensionReason && (
                            <div className="text-[10px] text-rose-600 dark:text-rose-400 font-bold line-clamp-1" title={service.suspensionReason}>
                              {service.suspensionReason}
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-4 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          {service.status === 'active' && (
                            <button
                              onClick={() => onManageCpanel ? onManageCpanel(service) : setSelectedService(service)}
                              className="px-2.5 py-1 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300 hover:bg-blue-600 hover:text-white rounded-lg text-[11px] font-bold transition-all border border-blue-200 dark:border-blue-800"
                            >
                              cPanel
                            </button>
                          )}
                          {service.status === 'suspended' && (
                            <button
                              onClick={() => {
                                setSelectedService(service);
                                setIsDetailsOpen(true);
                              }}
                              className="px-2.5 py-1 bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 hover:bg-rose-600 hover:text-white rounded-lg text-[11px] font-bold transition-all border border-rose-200 dark:border-rose-800"
                            >
                              View Suspension
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setSelectedService(service);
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
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Table Footer & Pagination matching WHMCS */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            <div>
              Show <strong>10</strong> entries • Showing 1 to {filteredServices.length} of {filteredServices.length} entries
            </div>

            <div className="flex items-center gap-1.5">
              <button disabled className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 opacity-50 cursor-not-allowed">
                Previous
              </button>
              <button className="px-2.5 py-1 rounded-lg bg-blue-600 text-white font-bold">
                1
              </button>
              <button disabled className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 opacity-50 cursor-not-allowed">
                Next
              </button>
            </div>
          </div>

        </div>

      </div>

      {/* Service Details & Management Modal */}
      {isDetailsOpen && selectedService && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl p-6 sm:p-8 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                    {selectedService.name}
                  </h2>
                  {getStatusBadge(selectedService.status)}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Assigned Domain: <strong className="font-mono text-blue-600 dark:text-blue-400">{selectedService.domain}</strong>
                </p>
              </div>

              <button 
                onClick={() => setIsDetailsOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick SSO Action Buttons */}
            {selectedService.status === 'active' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <button
                  onClick={() => {
                    setIsDetailsOpen(false);
                    if (onManageCpanel) onManageCpanel(selectedService);
                  }}
                  className="p-3 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex flex-col items-center gap-1.5 shadow-md shadow-blue-600/20 transition-all hover:scale-[1.02]"
                >
                  <Server className="w-5 h-5" />
                  <span>Log in to cPanel</span>
                </button>

                <button
                  onClick={() => {
                    setIsDetailsOpen(false);
                    if (onManageCpanel) onManageCpanel(selectedService, 'emails');
                  }}
                  className="p-3 rounded-2xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-xs flex flex-col items-center gap-1.5 transition-all hover:scale-[1.02]"
                >
                  <Mail className="w-5 h-5 text-indigo-500" />
                  <span>Log in to Webmail</span>
                </button>

                <button
                  onClick={() => {
                    setIsDetailsOpen(false);
                    if (onManageCpanel) onManageCpanel(selectedService, 'security');
                  }}
                  className="p-3 rounded-2xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-xs flex flex-col items-center gap-1.5 transition-all hover:scale-[1.02] col-span-2 sm:col-span-1"
                >
                  <Zap className="w-5 h-5 text-amber-500" />
                  <span>cPanel Security</span>
                </button>
              </div>
            )}

            {/* Usage Meters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                    <HardDrive className="w-4 h-4 text-cyan-500" />
                    Disk NVMe Storage
                  </span>
                  <span>{((selectedService.diskUsageMb / selectedService.diskLimitMb) * 100).toFixed(0)}%</span>
                </div>
                <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-cyan-500 rounded-full"
                    style={{ width: `${Math.min(100, (selectedService.diskUsageMb / selectedService.diskLimitMb) * 100)}%` }}
                  />
                </div>
                <div className="text-[11px] text-slate-400 flex justify-between">
                  <span>{(selectedService.diskUsageMb / 1024).toFixed(1)} GB Used</span>
                  <span>{(selectedService.diskLimitMb / 1024).toFixed(0)} GB Total</span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                    <Cpu className="w-4 h-4 text-indigo-500" />
                    Bandwidth Transfer
                  </span>
                  <span>{((selectedService.bandwidthUsageGb / selectedService.bandwidthLimitGb) * 100).toFixed(0)}%</span>
                </div>
                <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-indigo-500 rounded-full"
                    style={{ width: `${Math.min(100, (selectedService.bandwidthUsageGb / selectedService.bandwidthLimitGb) * 100)}%` }}
                  />
                </div>
                <div className="text-[11px] text-slate-400 flex justify-between">
                  <span>{selectedService.bandwidthUsageGb} GB Used</span>
                  <span>{selectedService.bandwidthLimitGb} GB Limit</span>
                </div>
              </div>
            </div>

            {/* Server & Node Specs */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-3 text-xs">
              <h4 className="font-extrabold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
                Hosting Specifications
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 font-mono">
                <div>
                  <span className="text-slate-400 block text-[10px]">Server IP</span>
                  <strong className="text-slate-800 dark:text-slate-200">{selectedService.ipAddress}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">PHP Version</span>
                  <strong className="text-slate-800 dark:text-slate-200">{selectedService.phpVersion}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">cPanel Username</span>
                  <strong className="text-slate-800 dark:text-slate-200">{selectedService.cpanelUser}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Primary Nameserver</span>
                  <strong className="text-slate-800 dark:text-slate-200">ns1.celoxaghana.online</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Secondary Nameserver</span>
                  <strong className="text-slate-800 dark:text-slate-200">ns2.celoxaghana.online</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Next Due Date</span>
                  <strong className="text-slate-800 dark:text-slate-200">{selectedService.expiryDate}</strong>
                </div>
              </div>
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

    </div>
  );
};
