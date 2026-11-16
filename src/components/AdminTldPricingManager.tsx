import React, { useState } from 'react';
import {
  Globe,
  DollarSign,
  Percent,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Search,
  Plus,
  Edit3,
  RefreshCw,
  X,
  ArrowRight,
  Sparkles,
  TrendingUp,
  Sliders,
  Layers,
  Info,
  Check,
  ShieldAlert,
  Coins
} from 'lucide-react';
import { TLDDetail, Currency } from '../types';
import { systemDatabase, SystemUser } from '../services/systemDatabase';
import { calculateTldPriceMatrix, CURRENCY_RATES, formatPrice } from '../utils/domainSearchEngine';

interface AdminTldPricingManagerProps {
  currentUser?: SystemUser | null;
  currency?: Currency;
  onBack?: () => void;
}

export const AdminTldPricingManager: React.FC<AdminTldPricingManagerProps> = ({
  currentUser,
  currency = 'GHS',
  onBack,
}) => {
  // Pull current active TLDs from systemDatabase
  const [tlds, setTlds] = useState<TLDDetail[]>(() => systemDatabase.getTlds());
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  
  // Active editing modal state
  const [editingTld, setEditingTld] = useState<TLDDetail | null>(null);
  const [isNewTldModalOpen, setIsNewTldModalOpen] = useState(false);
  
  // Feedback notification & inline confirmations
  const [feedback, setFeedback] = useState<{ type: 'success' | 'info' | 'error'; message: string } | null>(null);
  const [confirmLossTld, setConfirmLossTld] = useState<string | null>(null);
  const [pendingRestoreDefaults, setPendingRestoreDefaults] = useState(false);

  // Live "What-If" Simulation Sandbox state
  const [simPriceGhs, setSimPriceGhs] = useState<number>(100);
  const [simApplyTax, setSimApplyTax] = useState<boolean>(true);
  const [simTaxPercent, setSimTaxPercent] = useState<number>(2.0);
  const [simTaxInclusive, setSimTaxInclusive] = useState<boolean>(false);

  // RBAC Access Verification
  const user = currentUser || systemDatabase.getCurrentUser();
  const userRole = (user?.role || '') as string;
  const userPlatformRole = (user?.platformRole || '') as string;
  const isAuthorized = Boolean(
    user && (
      userRole === 'admin' ||
      userRole === 'super_admin' ||
      userRole === 'staff' ||
      userRole === 'administrator' ||
      userPlatformRole === 'administrator' ||
      userPlatformRole === 'super_admin' ||
      userPlatformRole === 'staff'
    )
  );

  // Helper to re-fetch from database
  const refreshTlds = () => {
    setTlds(systemDatabase.getTlds());
  };

  // Categories list
  const categories = ['All', 'Popular', 'ccTLD', 'Tech & AI', 'Business', 'E-commerce', 'Creative'];

  // Filtered TLD list
  const filteredTlds = tlds.filter((item) => {
    const matchesCat = selectedCategory === 'All' || item.category === selectedCategory;
    const term = searchTerm.toLowerCase().trim();
    const matchesSearch = !term || 
      item.tld.toLowerCase().includes(term) || 
      item.name.toLowerCase().includes(term) ||
      (item.popularIn && item.popularIn.toLowerCase().includes(term));
    return matchesCat && matchesSearch;
  });

  // KPI Calculations
  const totalTlds = tlds.length;
  const popularTldsCount = tlds.filter(t => t.promoTag === 'POPULAR' || Boolean(t.popularIn)).length;
  const taxedTlds = tlds.filter(t => t.applyTax !== false).length;
  
  // Average profit margin calculation
  const margins = tlds.map(t => {
    const retail = typeof t.totalPriceGhs === 'number' && t.totalPriceGhs > 0 ? t.totalPriceGhs : (t.registrationPrice * 15.5);
    const cost = typeof t.costPriceGhs === 'number' && t.costPriceGhs > 0 ? t.costPriceGhs : (retail * 0.7);
    return ((retail - cost) / retail) * 100;
  });
  const avgMargin = margins.length > 0 ? Math.round(margins.reduce((a, b) => a + b, 0) / margins.length) : 28;

  // Single TLD Save Handler
  const handleSaveTldEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTld) return;

    // Check financial safety (warn if selling below cost)
    const cost = Number(editingTld.costPriceGhs) || 0;
    const retail = Number(editingTld.totalPriceGhs) || Number(editingTld.priceGhs) || 0;
    
    if (cost > 0 && retail < cost && confirmLossTld !== editingTld.tld) {
      setConfirmLossTld(editingTld.tld);
      setFeedback({
        type: 'error',
        message: `Warning: Selling price GH₵ ${retail.toFixed(2)} is below wholesale cost GH₵ ${cost.toFixed(2)}. Click Save again to confirm loss override.`
      });
      return;
    }

    setConfirmLossTld(null);
    systemDatabase.saveTld(editingTld);
    refreshTlds();
    setFeedback({
      type: 'success',
      message: `Updated pricing for ${editingTld.tld} (${editingTld.totalPriceGhs ? `GH₵ ${editingTld.totalPriceGhs.toFixed(2)}` : ''}). Converted prices & tax settings applied system-wide.`
    });
    setEditingTld(null);
  };

  // Toggle tax for single TLD
  const handleQuickToggleTax = (tld: TLDDetail) => {
    const newTaxState = tld.applyTax === false ? true : false;
    const updated: TLDDetail = {
      ...tld,
      applyTax: newTaxState,
      taxPercent: tld.taxPercent !== undefined ? tld.taxPercent : 2.0,
    };
    systemDatabase.saveTld(updated);
    refreshTlds();
    setFeedback({
      type: 'info',
      message: `${newTaxState ? 'Enabled 2% tax for' : 'Disabled tax (tax-exempt) for'} ${tld.tld}.`
    });
  };

  // Bulk Apply 2% Tax to All TLDs
  const handleBulkApplyTwoPercentTax = () => {
    systemDatabase.applyBulkTaxToAllTlds(2.0, true);
    refreshTlds();
    setFeedback({
      type: 'success',
      message: `Standard 2.0% Ghana regulatory & e-commerce tax applied across all ${tlds.length} TLD extensions. Converted currencies updated.`
    });
  };

  // Bulk Disable Tax
  const handleBulkDisableTax = () => {
    systemDatabase.applyBulkTaxToAllTlds(0, false);
    refreshTlds();
    setFeedback({
      type: 'info',
      message: 'All domain extensions have been set to tax-exempt.'
    });
  };

  // Restore Default Safe Catalog
  const handleRestoreDefaults = () => {
    if (!pendingRestoreDefaults) {
      setPendingRestoreDefaults(true);
      setFeedback({
        type: 'info',
        message: 'Click "Confirm Restore Defaults" again within 5 seconds to reset all TLD prices to defaults.'
      });
      setTimeout(() => setPendingRestoreDefaults(false), 5000);
      return;
    }

    setPendingRestoreDefaults(false);
    systemDatabase.resetTldsToDefaults();
    refreshTlds();
    setFeedback({
      type: 'success',
      message: 'Restored institutional-grade TLD pricing catalog with Ghanaian Cedis anchors and anti-loss margins.'
    });
  };

  // Add New TLD Form State
  const [newTldData, setNewTldData] = useState<{
    tld: string;
    name: string;
    category: string;
    priceGhs: number;
    renewalPriceGhs: number;
    costPriceGhs: number;
    applyTax: boolean;
    taxPercent: number;
    description: string;
  }>({
    tld: '',
    name: '',
    category: 'Popular',
    priceGhs: 150.00,
    renewalPriceGhs: 180.00,
    costPriceGhs: 100.00,
    applyTax: true,
    taxPercent: 2.0,
    description: 'Enterprise domain extension.',
  });

  const handleCreateNewTld = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTldData.tld.trim()) return;

    const formattedTld = newTldData.tld.startsWith('.') ? newTldData.tld.toLowerCase().trim() : `.${newTldData.tld.toLowerCase().trim()}`;
    
    // Check if exists
    if (tlds.some(t => t.tld.toLowerCase() === formattedTld)) {
      setFeedback({
        type: 'error',
        message: `The extension ${formattedTld} already exists in the catalog! Please edit it directly.`
      });
      return;
    }

    const priceMatrix = calculateTldPriceMatrix(
      newTldData.priceGhs,
      newTldData.applyTax,
      newTldData.taxPercent,
      false,
      15.5
    );

    const createdTld: TLDDetail = {
      tld: formattedTld,
      name: newTldData.name || formattedTld.toUpperCase(),
      category: newTldData.category || 'Popular',
      priceGhs: newTldData.priceGhs,
      renewalPriceGhs: newTldData.renewalPriceGhs,
      transferPriceGhs: newTldData.priceGhs,
      restorePriceGhs: newTldData.priceGhs * 4,
      costPriceGhs: newTldData.costPriceGhs,
      applyTax: newTldData.applyTax,
      taxPercent: newTldData.taxPercent,
      taxAmountGhs: priceMatrix.taxAmountGhs,
      totalPriceGhs: priceMatrix.totalGhs,
      registrationPrice: priceMatrix.totalUsd,
      renewalPrice: Number((newTldData.renewalPriceGhs / 15.5).toFixed(2)),
      transferPrice: priceMatrix.totalUsd,
      restorePrice: Number(((newTldData.priceGhs * 4) / 15.5).toFixed(2)),
      icannFee: 0.18,
      icannFeeGhs: 2.79,
      description: newTldData.description,
      status: 'active',
      supportedYears: [1, 2, 3, 5, 10],
      popularIn: 'Worldwide',
    };

    systemDatabase.saveTld(createdTld);
    refreshTlds();
    setIsNewTldModalOpen(false);
    setFeedback({
      type: 'success',
      message: `Created new TLD extension ${formattedTld} at GH₵ ${createdTld.totalPriceGhs?.toFixed(2)}.`
    });
  };

  // If user is not authorized
  if (!isAuthorized) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-6">
        <div className="w-16 h-16 rounded-3xl bg-rose-500/10 text-rose-500 flex items-center justify-center mx-auto border border-rose-500/20 shadow-lg">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-black text-slate-900 dark:text-white">Admin & Staff Authorization Required</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            The Domain TLD Pricing & Tax Engine is strictly restricted to authenticated administrators and staff members to protect financial margins.
          </p>
        </div>
        {onBack && (
          <button
            onClick={onBack}
            className="px-5 py-2.5 bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-extrabold rounded-xl hover:opacity-90 transition-opacity"
          >
            Return to Dashboard
          </button>
        )}
      </div>
    );
  }

  // Calculate live simulator matrix
  const simMatrix = calculateTldPriceMatrix(
    simPriceGhs,
    simApplyTax,
    simTaxPercent,
    simTaxInclusive,
    15.5
  );

  return (
    <div className="space-y-6">
      
      {/* TOP HEADER BAR */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-black uppercase tracking-wider flex items-center gap-1.5 border border-emerald-500/20">
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin & Staff Restricted
            </span>
            <span className="text-xs text-slate-400 font-bold">•</span>
            <span className="text-xs font-extrabold text-blue-600 dark:text-blue-400 flex items-center gap-1">
              <Coins className="w-3.5 h-3.5" />
              Anchor Currency: Ghanaian Cedis (GH₵)
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <span>Domain TLD Pricing & Tax Control Center</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Configure authoritative pricing in Ghanaian Cedis (GHS), toggle institutional taxes (e.g. 2%), and automatically synchronize real-time multi-currency conversions.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start md:self-auto">
          {onBack && (
            <button
              onClick={onBack}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 transition-all"
            >
              Back
            </button>
          )}
          <button
            onClick={() => setIsNewTldModalOpen(true)}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold rounded-xl shadow-md shadow-emerald-600/20 transition-all flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Add New TLD Extension</span>
          </button>
        </div>
      </div>

      {/* FEEDBACK TOAST */}
      {feedback && (
        <div className={`p-4 rounded-2xl text-xs font-bold flex items-center justify-between border animate-in fade-in ${
          feedback.type === 'success'
            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
            : feedback.type === 'error'
            ? 'bg-rose-500/10 border-rose-500/30 text-rose-400'
            : 'bg-blue-500/10 border-blue-500/30 text-blue-400'
        }`}>
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : feedback.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            ) : (
              <RefreshCw className="w-4 h-4 shrink-0 animate-spin" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-white ml-3">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI METRICS OVERVIEW */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Metric 1 */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Active TLDs</span>
            <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Globe className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 dark:text-white">{totalTlds}</span>
            <span className="text-xs text-slate-400 font-semibold">extensions active</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {popularTldsCount} Global Top-Sellers (.com, .net, .org, .online)
          </p>
        </div>

        {/* Metric 2 */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Tax Management</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Percent className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{taxedTlds} / {totalTlds}</span>
            <span className="text-xs font-bold text-emerald-600 bg-emerald-500/10 px-1.5 py-0.5 rounded">2.0% Tax Active</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Synchronized to all converted currencies
          </p>
        </div>

        {/* Metric 3 */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Financial Safety</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 dark:text-white">+{avgMargin}%</span>
            <span className="text-xs text-emerald-500 font-extrabold">Healthy Margin</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Protected against below-cost registry loss
          </p>
        </div>

        {/* Metric 4 */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Exchange Rate Anchor</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 dark:text-white">15.50</span>
            <span className="text-xs text-slate-400 font-semibold">GHS / 1.00 USD</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Multi-currency conversions derived live
          </p>
        </div>

      </div>

      {/* USER REQUIREMENT HIGHLIGHT: LIVE WHAT-IF SIMULATOR SANDBOX */}
      <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white border border-indigo-500/20 shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-[11px] font-black uppercase tracking-wider border border-indigo-500/30">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              Live Pricing & Tax Impact Simulator
            </div>
            <h2 className="text-lg sm:text-xl font-black mt-1.5 text-white">
              Ghanaian Cedis (GH₵) Pricing & Tax Propagation Engine
            </h2>
            <p className="text-xs text-slate-300 max-w-2xl mt-0.5">
              Enter any Ghanaian Cedis price to see exactly how adding or exempting tax (e.g. 2%) calculates the final customer price and synchronizes conversions into USD ($), GBP (£), EUR (€), and other global currencies.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleBulkApplyTwoPercentTax}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold transition-all shadow-md shadow-emerald-600/20 flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Apply 2% Tax To All TLDs</span>
            </button>
            <button
              onClick={handleBulkDisableTax}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-all border border-slate-700"
            >
              Exempt All Taxes
            </button>
            <button
              onClick={handleRestoreDefaults}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all border ${
                pendingRestoreDefaults
                  ? 'bg-rose-600 hover:bg-rose-500 text-white border-rose-500'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
              }`}
            >
              {pendingRestoreDefaults ? 'Confirm Restore Defaults' : 'Restore Catalog Defaults'}
            </button>
          </div>
        </div>

        {/* Interactive Controls & Live Conversion Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2 border-t border-slate-800">
          
          {/* Controls Column */}
          <div className="lg:col-span-4 space-y-3 bg-slate-950/60 p-4 rounded-2xl border border-slate-800">
            <label className="block text-xs font-extrabold text-indigo-300 uppercase tracking-wider">
              Test Price in Ghanaian Cedis (GH₵)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-black text-amber-400">
                GH₵
              </span>
              <input
                type="number"
                min="1"
                step="1"
                value={simPriceGhs}
                onChange={(e) => setSimPriceGhs(Math.max(0, parseFloat(e.target.value) || 0))}
                className="w-full pl-14 pr-4 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-black text-lg focus:outline-none focus:border-indigo-500"
                placeholder="100"
              />
            </div>

            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={simApplyTax}
                  onChange={(e) => setSimApplyTax(e.target.checked)}
                  className="w-4 h-4 rounded text-indigo-600 bg-slate-900 border-slate-700 focus:ring-indigo-500"
                />
                <span className="text-xs font-extrabold text-white">
                  Add Tax to Price ({simTaxPercent}% Tax Rate)
                </span>
              </label>

              {simApplyTax && (
                <div className="flex items-center gap-3 pl-6">
                  <span className="text-xs text-slate-400">Rate:</span>
                  <input
                    type="number"
                    min="0.1"
                    step="0.1"
                    value={simTaxPercent}
                    onChange={(e) => setSimTaxPercent(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-20 px-2 py-1 bg-slate-900 border border-slate-700 rounded-lg text-xs font-bold text-white text-center focus:outline-none focus:border-indigo-500"
                  />
                  <span className="text-xs font-bold text-slate-400">%</span>
                </div>
              )}
            </div>
          </div>

          {/* Real-time Math Output Column */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            
            {/* Ghanaian Cedis Final Selling Price */}
            <div className="p-3.5 rounded-2xl bg-indigo-900/40 border border-indigo-500/30 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-300">
                  Total Ghanaian Cedis (GHS)
                </span>
                <div className="text-2xl font-black text-white mt-1">
                  GH₵ {simMatrix.totalGhs.toFixed(2)}
                </div>
              </div>
              <div className="text-[11px] text-slate-300 pt-2 border-t border-indigo-500/20 mt-2 space-y-0.5">
                <div className="flex justify-between">
                  <span>Base Price:</span>
                  <span className="font-bold">GH₵ {simMatrix.baseGhs.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tax ({simApplyTax ? `${simTaxPercent}%` : '0%'}):</span>
                  <span className={`font-bold ${simApplyTax ? 'text-amber-300' : 'text-slate-400'}`}>
                    + GH₵ {simMatrix.taxAmountGhs.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            {/* USD Conversion */}
            <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  USD Conversion ($)
                </span>
                <div className="text-xl font-black text-emerald-400 mt-1">
                  ${simMatrix.totalUsd.toFixed(2)} USD
                </div>
              </div>
              <div className="text-[11px] text-slate-400 pt-2 border-t border-slate-800 mt-2">
                Derived: GH₵ {simMatrix.totalGhs.toFixed(2)} ÷ 15.50
              </div>
            </div>

            {/* Global Currencies Synchronized */}
            <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Other Global Currencies
              </span>
              <div className="space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">British Pound (GBP):</span>
                  <span className="font-bold text-white">£{simMatrix.currencyBreakdown.GBP.toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Euro (EUR):</span>
                  <span className="font-bold text-white">€{simMatrix.currencyBreakdown.EUR.toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Canadian Dollar (CAD):</span>
                  <span className="font-bold text-white">CA${simMatrix.currencyBreakdown.CAD.toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Nigerian Naira (NGN):</span>
                  <span className="font-bold text-white">₦{simMatrix.currencyBreakdown.NGN.toLocaleString()}</span>
                </div>
              </div>
            </div>

          </div>

        </div>
      </div>

      {/* FILTER & SEARCH BAR */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        
        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                selectedCategory === cat
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Search Field */}
        <div className="relative min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Filter by TLD extension (e.g. .com, .net, .org)..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 text-xs bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
          />
        </div>

      </div>

      {/* TLD PRICING TABLE */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-extrabold uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-4">Extension & Name</th>
                <th className="py-3.5 px-3">Category</th>
                <th className="py-3.5 px-3">Base Price (GH₵)</th>
                <th className="py-3.5 px-3">Tax Settings</th>
                <th className="py-3.5 px-3">Final Selling (GH₵)</th>
                <th className="py-3.5 px-3">Converted (USD / GBP / EUR)</th>
                <th className="py-3.5 px-3">Cost Price (GH₵)</th>
                <th className="py-3.5 px-3">Profit Margin</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
              {filteredTlds.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    No domain extensions found matching your filter.
                  </td>
                </tr>
              ) : (
                filteredTlds.map((tld) => {
                  const baseGhs = typeof tld.priceGhs === 'number' ? tld.priceGhs : (tld.registrationPrice * 15.5);
                  const taxApplied = tld.applyTax !== false;
                  const taxPct = typeof tld.taxPercent === 'number' ? tld.taxPercent : 2.0;
                  const taxAmount = taxApplied ? (baseGhs * taxPct) / 100 : 0;
                  const totalGhs = typeof tld.totalPriceGhs === 'number' ? tld.totalPriceGhs : (baseGhs + taxAmount);
                  const costGhs = typeof tld.costPriceGhs === 'number' ? tld.costPriceGhs : (baseGhs * 0.75);
                  
                  // Margin & Safety
                  const profit = totalGhs - costGhs;
                  const marginPct = totalGhs > 0 ? Math.round((profit / totalGhs) * 100) : 0;
                  const isFinancialRisk = totalGhs < costGhs;

                  return (
                    <tr key={tld.tld} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                      
                      {/* Extension */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs shrink-0 bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                            {tld.tld.replace('.', '').substring(0, 3).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                              <span>{tld.tld}</span>
                              {tld.promoTag && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-indigo-500/10 text-indigo-500 uppercase">
                                  {tld.promoTag}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400">{tld.name}</div>
                          </div>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="py-3.5 px-3">
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {tld.category}
                        </span>
                      </td>

                      {/* Base Price GHS */}
                      <td className="py-3.5 px-3">
                        <span className="font-extrabold text-slate-900 dark:text-white">
                          GH₵ {baseGhs.toFixed(2)}
                        </span>
                      </td>

                      {/* Tax Settings */}
                      <td className="py-3.5 px-3">
                        {taxApplied ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                            <Check className="w-3 h-3" />
                            +{taxPct}% (GH₵ {taxAmount.toFixed(2)})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-400">
                            Tax Exempt
                          </span>
                        )}
                      </td>

                      {/* Final Selling Price GHS */}
                      <td className="py-3.5 px-3">
                        <span className="font-black text-emerald-600 dark:text-emerald-400 text-sm">
                          GH₵ {totalGhs.toFixed(2)}
                        </span>
                      </td>

                      {/* Multi-Currency Converted */}
                      <td className="py-3.5 px-3 text-[11px] text-slate-500 dark:text-slate-400 font-semibold space-y-0.5">
                        <div className="text-slate-900 dark:text-white font-bold">
                          ${(totalGhs / 15.5).toFixed(2)} USD
                        </div>
                        <div>
                          £{((totalGhs / 15.5) * 0.79).toFixed(2)} • €{((totalGhs / 15.5) * 0.92).toFixed(2)}
                        </div>
                      </td>

                      {/* Cost Price */}
                      <td className="py-3.5 px-3">
                        <span className="text-slate-500 dark:text-slate-400 font-semibold">
                          GH₵ {costGhs.toFixed(2)}
                        </span>
                      </td>

                      {/* Profit Margin */}
                      <td className="py-3.5 px-3">
                        {isFinancialRisk ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500/10 text-rose-500 border border-rose-500/30 flex items-center gap-1 w-fit animate-pulse">
                            <AlertTriangle className="w-3 h-3" />
                            Loss Risk ({marginPct}%)
                          </span>
                        ) : (
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            marginPct >= 25 
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20' 
                              : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                          }`}>
                            +{marginPct}% Margin
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleQuickToggleTax(tld)}
                            title={taxApplied ? "Toggle to Exempt from Tax" : "Toggle to Apply 2% Tax"}
                            className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors"
                          >
                            {taxApplied ? 'Exempt Tax' : '+2% Tax'}
                          </button>
                          <button
                            onClick={() => setEditingTld(tld)}
                            className="px-3 py-1 text-[11px] font-extrabold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition-all shadow-sm flex items-center gap-1"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit</span>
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
      </div>

      {/* MODAL: EDIT TLD PRICING & TAXES */}
      {editingTld && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl space-y-0">
            
            {/* Modal Header */}
            <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                  Authoritative Price Configuration
                </span>
                <h3 className="text-xl font-black text-slate-900 dark:text-white mt-1 flex items-center gap-2">
                  <span>Edit Pricing for {editingTld.tld}</span>
                  <span className="text-xs font-normal text-slate-400">({editingTld.name})</span>
                </h3>
              </div>
              <button
                onClick={() => setEditingTld(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveTldEdit} className="p-5 sm:p-6 space-y-5 max-h-[75vh] overflow-y-auto">
              
              {/* Ghanaian Cedis Registration Price */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Registration Price (GH₵)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-slate-400">
                      GH₵
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={editingTld.priceGhs !== undefined ? editingTld.priceGhs : (editingTld.registrationPrice * 15.5)}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value) || 0;
                        setEditingTld(prev => prev ? { ...prev, priceGhs: val } : null);
                      }}
                      className="w-full pl-12 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-extrabold text-sm focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">Selling base price in Ghanaian Cedis.</p>
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Renewal Price (GH₵)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-slate-400">
                      GH₵
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={editingTld.renewalPriceGhs !== undefined ? editingTld.renewalPriceGhs : (editingTld.renewalPrice * 15.5)}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value) || 0;
                        setEditingTld(prev => prev ? { ...prev, renewalPriceGhs: val } : null);
                      }}
                      className="w-full pl-12 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-extrabold text-sm focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">Yearly renewal cost for customer.</p>
                </div>
              </div>

              {/* Transfer and Registry Cost */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Wholesale Registry Cost (GH₵)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-slate-400">
                      GH₵
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      value={editingTld.costPriceGhs || 0}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value) || 0;
                        setEditingTld(prev => prev ? { ...prev, costPriceGhs: val } : null);
                      }}
                      className="w-full pl-12 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-extrabold text-sm focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">Registry acquisition fee (prevents institutional losses).</p>
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Transfer Price (GH₵)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-slate-400">
                      GH₵
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      value={editingTld.transferPriceGhs !== undefined ? editingTld.transferPriceGhs : (editingTld.transferPrice * 15.5)}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value) || 0;
                        setEditingTld(prev => prev ? { ...prev, transferPriceGhs: val } : null);
                      }}
                      className="w-full pl-12 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-extrabold text-sm focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">Inbound transfer fee.</p>
                </div>
              </div>

              {/* TAX SETTINGS SECTION */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Percent className="w-4 h-4 text-indigo-500" />
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                      Tax & Regulatory Levies
                    </span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingTld.applyTax !== false}
                      onChange={(e) => setEditingTld(prev => prev ? { ...prev, applyTax: e.target.checked } : null)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
                  </label>
                </div>

                {editingTld.applyTax !== false && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Tax Rate Percentage (%)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={editingTld.taxPercent !== undefined ? editingTld.taxPercent : 2.0}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value) || 0;
                          setEditingTld(prev => prev ? { ...prev, taxPercent: val } : null);
                        }}
                        className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                        placeholder="2.0"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Tax Application Mode
                      </label>
                      <select
                        value={editingTld.taxInclusive ? 'inclusive' : 'exclusive'}
                        onChange={(e) => setEditingTld(prev => prev ? { ...prev, taxInclusive: e.target.value === 'inclusive' } : null)}
                        className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                      >
                        <option value="exclusive">Add tax on top of base price (Recommended)</option>
                        <option value="inclusive">Base price already includes tax</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* LIVE CONVERSION PREVIEW IN MODAL */}
              {(() => {
                const base = Number(editingTld.priceGhs) || (editingTld.registrationPrice * 15.5) || 100;
                const applyT = editingTld.applyTax !== false;
                const taxRate = Number(editingTld.taxPercent) || 2.0;
                const matrix = calculateTldPriceMatrix(base, applyT, taxRate, !!editingTld.taxInclusive, 15.5);
                const cost = Number(editingTld.costPriceGhs) || 0;
                const profit = matrix.totalGhs - cost;
                const isUnderCost = cost > 0 && matrix.totalGhs < cost;

                return (
                  <div className="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900/60 space-y-2">
                    <div className="flex items-center justify-between text-xs font-extrabold text-indigo-900 dark:text-indigo-300 uppercase tracking-wider">
                      <span>Synchronized Live Preview</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-black">
                        Total: GH₵ {matrix.totalGhs.toFixed(2)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-indigo-200/60 dark:border-indigo-900/60 text-xs">
                      <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-indigo-100 dark:border-indigo-900/40">
                        <span className="text-[10px] text-slate-400 uppercase font-bold">Ghana Cedis</span>
                        <div className="font-extrabold text-slate-900 dark:text-white">GH₵ {matrix.totalGhs.toFixed(2)}</div>
                      </div>
                      <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-indigo-100 dark:border-indigo-900/40">
                        <span className="text-[10px] text-slate-400 uppercase font-bold">US Dollars</span>
                        <div className="font-extrabold text-emerald-500">${matrix.totalUsd.toFixed(2)}</div>
                      </div>
                      <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-indigo-100 dark:border-indigo-900/40">
                        <span className="text-[10px] text-slate-400 uppercase font-bold">British Pounds</span>
                        <div className="font-extrabold text-slate-900 dark:text-white">£{matrix.currencyBreakdown.GBP.toFixed(2)}</div>
                      </div>
                      <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-indigo-100 dark:border-indigo-900/40">
                        <span className="text-[10px] text-slate-400 uppercase font-bold">Euros</span>
                        <div className="font-extrabold text-slate-900 dark:text-white">€{matrix.currencyBreakdown.EUR.toFixed(2)}</div>
                      </div>
                    </div>

                    {isUnderCost && (
                      <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs font-bold flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>Warning: The selling price of GH₵ {matrix.totalGhs.toFixed(2)} is below registry cost (GH₵ {cost.toFixed(2)}).</span>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Modal Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingTld(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-xl text-xs font-extrabold text-white bg-indigo-600 hover:bg-indigo-500 transition-all shadow-md shadow-indigo-600/20"
                >
                  Save & Apply System-Wide
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* MODAL: ADD NEW TLD EXTENSION */}
      {isNewTldModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl">
            
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white">
                  Add New Top-Level Extension
                </h3>
                <p className="text-xs text-slate-400">Configure new TLD extension with Ghanaian Cedis pricing.</p>
              </div>
              <button
                onClick={() => setIsNewTldModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateNewTld} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Extension (e.g. .africa)
                  </label>
                  <input
                    type="text"
                    required
                    placeholder=".africa"
                    value={newTldData.tld}
                    onChange={(e) => setNewTldData(prev => ({ ...prev, tld: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    value={newTldData.category}
                    onChange={(e) => setNewTldData(prev => ({ ...prev, category: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  >
                    {categories.filter(c => c !== 'All').map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Name / Descriptive Title
                </label>
                <input
                  type="text"
                  required
                  placeholder="African Continental Identity"
                  value={newTldData.name}
                  onChange={(e) => setNewTldData(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Registration Price (GH₵)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={newTldData.priceGhs}
                    onChange={(e) => setNewTldData(prev => ({ ...prev, priceGhs: parseFloat(e.target.value) || 0 }))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Wholesale Cost (GH₵)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={newTldData.costPriceGhs}
                    onChange={(e) => setNewTldData(prev => ({ ...prev, costPriceGhs: parseFloat(e.target.value) || 0 }))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Apply Standard 2.0% Tax
                </span>
                <input
                  type="checkbox"
                  checked={newTldData.applyTax}
                  onChange={(e) => setNewTldData(prev => ({ ...prev, applyTax: e.target.checked }))}
                  className="w-4 h-4 rounded text-indigo-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsNewTldModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-extrabold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl shadow-md transition-all"
                >
                  Create Extension
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

    </div>
  );
};
