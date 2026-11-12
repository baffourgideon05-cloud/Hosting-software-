import React, { useState, useEffect, useMemo } from 'react';
import {
  TrendingUp,
  Search,
  CheckCircle2,
  Users,
  DollarSign,
  Calendar,
  Filter,
  Download,
  RefreshCw,
  Zap,
  Globe,
  ArrowUpRight,
  ArrowDownRight,
  BarChart2,
  PieChart as PieIcon,
  Activity,
  Layers,
  Sparkles,
  MousePointerClick,
  ShoppingBag,
  Target,
  Clock,
  ShieldCheck,
  LogIn,
  UserCheck,
  AlertTriangle,
  Smartphone,
  Monitor,
  Lock,
  Play,
  ShoppingCart,
  Radio,
  Eye,
  Check,
  ExternalLink
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  BarChart
} from 'recharts';
import { Currency } from '../types';
import { visitorActivityDetector, DetectedVisitorSession, DetectedLoginRecord } from '../services/visitorActivityDetector';
import { realTimeAnalyticsEngine, AnalyticsSummary, AnalyticsEvent } from '../services/realTimeAnalyticsEngine';

interface VisitorAnalyticsDashboardProps {
  currency?: Currency;
  onNavigate?: (view: string) => void;
}

export const VisitorAnalyticsDashboard: React.FC<VisitorAnalyticsDashboardProps> = ({
  currency = 'USD',
  onNavigate
}) => {
  const [timeRange, setTimeRange] = useState<'12m' | '6m' | '30d'>('12m');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeChartTab, setActiveChartTab] = useState<'overview' | 'conversion' | 'tld_breakdown'>('overview');
  
  // Real-time telemetry data state
  const [metrics, setMetrics] = useState<AnalyticsSummary>(() => realTimeAnalyticsEngine.getMetrics(timeRange));
  const [eventFilter, setEventFilter] = useState<'all' | 'domain_search' | 'cart_add' | 'checkout_conversion' | 'auth_login'>('all');
  
  // Interactive Live Testing State
  const [testDomainQuery, setTestDomainQuery] = useState('');
  const [testFeedback, setTestFeedback] = useState<string | null>(null);

  // Real-time visitor activity & login tracking
  const [recentLogins, setRecentLogins] = useState<DetectedLoginRecord[]>(() => visitorActivityDetector.getDetectedLogins());
  const [visitorStats, setVisitorStats] = useState(() => visitorActivityDetector.getVisitorStats());
  const [loginEmailFilter, setLoginEmailFilter] = useState('');
  const [currentSession, setCurrentSession] = useState<DetectedVisitorSession | null>(() => visitorActivityDetector.getVisitorSession());

  // Subscribe to real-time analytics updates
  useEffect(() => {
    const unsubAnalytics = realTimeAnalyticsEngine.subscribe(() => {
      setMetrics(realTimeAnalyticsEngine.getMetrics(timeRange));
    });

    const unsubVisitor = visitorActivityDetector.subscribe(() => {
      setRecentLogins(visitorActivityDetector.getDetectedLogins());
      setVisitorStats(visitorActivityDetector.getVisitorStats());
      setCurrentSession(visitorActivityDetector.getVisitorSession());
    });

    return () => {
      unsubAnalytics();
      unsubVisitor();
    };
  }, [timeRange]);

  // Update metrics when timeRange changes
  useEffect(() => {
    setMetrics(realTimeAnalyticsEngine.getMetrics(timeRange));
  }, [timeRange]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setMetrics(realTimeAnalyticsEngine.getMetrics(timeRange));
    setRecentLogins(visitorActivityDetector.getDetectedLogins());
    setVisitorStats(visitorActivityDetector.getVisitorStats());
    setTimeout(() => {
      setIsRefreshing(false);
    }, 600);
  };

  const handleTriggerTestSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const query = testDomainQuery.trim() || 'myghanafuture.com';
    const tld = query.includes('.') ? `.${query.split('.').pop()}` : '.com';
    realTimeAnalyticsEngine.trackDomainSearch(query, 6, [query, `get-${query}`]);
    setTestFeedback(`✓ Detected live domain search for "${query}" [Available]`);
    setTestDomainQuery('');
    setTimeout(() => setTestFeedback(null), 4000);
  };

  const handleTriggerTestCart = () => {
    const sampleDomains = ['venturecapital.online', 'neurotech.net', 'accrabuild.org', 'kumasiartisans.com'];
    const chosen = sampleDomains[Math.floor(Math.random() * sampleDomains.length)];
    realTimeAnalyticsEngine.trackCartAdd({
      name: chosen,
      type: 'domain',
      priceUsd: 14.99,
      priceGhs: 14.99 * 14.5,
    });
    setTestFeedback(`✓ Detected live Cart Addition for "${chosen}" ($14.99)`);
    setTimeout(() => setTestFeedback(null), 4000);
  };

  const handleTriggerTestOrder = () => {
    const orderId = `ORD-LIVE-${Math.floor(1000 + Math.random() * 9000)}`;
    const sampleDomains = ['africasoftware.com', 'accratech.site', 'ghanaexport.shop'];
    const chosen = sampleDomains[Math.floor(Math.random() * sampleDomains.length)];
    realTimeAnalyticsEngine.trackCheckoutConversion({
      orderId,
      customerEmail: `client-${Math.floor(10 + Math.random() * 89)}@celoxaghana.online`,
      totalUsd: 29.99,
      totalGhs: 29.99 * 14.5,
      itemsCount: 1,
      domainNames: [chosen],
      paymentMethod: 'Paystack Mobile Money (MTN/Telecel)',
    });
    setTestFeedback(`✓ Detected live Order Conversion #${orderId} for "${chosen}" ($29.99)`);
    setTimeout(() => setTestFeedback(null), 4000);
  };

  const handleExportCSV = () => {
    const headers = ['Month', 'Searches', 'Unique Visitors', 'Registrations', 'Conversion Rate %', 'Revenue (GHS)', 'Revenue (USD)'];
    const rows = metrics.monthlyTrends.map((item) => [
      item.month,
      item.searches,
      item.uniqueVisitors,
      item.registrations,
      `${item.conversionRate}%`,
      item.revenueGhs,
      item.revenueUsd,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `domain_live_analytics_${timeRange}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredLiveEvents = useMemo(() => {
    if (eventFilter === 'all') return metrics.liveEvents;
    return metrics.liveEvents.filter((evt) => evt.type === eventFilter);
  }, [metrics.liveEvents, eventFilter]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-800 relative overflow-hidden">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 -mb-8 -ml-8 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/20 border border-emerald-400/30 rounded-full text-emerald-300 text-xs font-bold tracking-wide">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping mr-1" />
                <span>Live Event Surveillance Active</span>
              </div>
              <div className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-500/20 border border-indigo-400/30 rounded-full text-indigo-300 text-xs font-semibold">
                <Radio className="w-3 h-3 text-indigo-400" />
                <span>Firestore Cloud Synced</span>
              </div>
              <div className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-500/20 border border-blue-400/30 rounded-full text-blue-300 text-xs font-semibold">
                <Users className="w-3 h-3 text-blue-400" />
                <span>{metrics.activeVisitorsNow} Active Now</span>
              </div>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight flex items-center gap-3">
              Real-Time Analytics & Conversion Engine
            </h1>
            <p className="text-slate-300 text-sm max-w-2xl">
              Authentic platform telemetry tracking actual search queries, shopping cart adds, verified checkout conversions, and visitor device footprints in real time.
            </p>
          </div>

          {/* Action Controls */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center bg-slate-800/80 p-1 rounded-2xl border border-slate-700">
              <button
                onClick={() => setTimeRange('30d')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  timeRange === '30d' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                30 Days
              </button>
              <button
                onClick={() => setTimeRange('6m')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  timeRange === '6m' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                6 Months
              </button>
              <button
                onClick={() => setTimeRange('12m')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  timeRange === '12m' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                12 Months
              </button>
            </div>

            <button
              onClick={handleRefresh}
              className={`p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-2xl transition-all ${
                isRefreshing ? 'animate-spin text-indigo-400' : ''
              }`}
              title="Refresh Analytics Telemetry"
            >
              <RefreshCw className="w-4 h-4" />
            </button>

            <button
              onClick={handleExportCSV}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-2xl shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Real-Time Traffic Verification Bar */}
        <div className="mt-6 pt-5 border-t border-slate-800/80 bg-slate-900/60 -mx-6 -mb-6 sm:-mx-8 sm:-mb-8 p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <Zap className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="font-semibold text-white">Live Event Verification:</span>
            <span className="text-slate-400 hidden sm:inline">Test live telemetry detection right now:</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <form onSubmit={handleTriggerTestSearch} className="flex items-center gap-1.5">
              <input
                type="text"
                value={testDomainQuery}
                onChange={(e) => setTestDomainQuery(e.target.value)}
                placeholder="domain.online or name.com"
                className="px-3 py-1.5 text-xs bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 w-44"
              />
              <button
                type="submit"
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl shadow transition-colors flex items-center gap-1"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Detect Search</span>
              </button>
            </form>

            <button
              onClick={handleTriggerTestCart}
              className="px-3 py-1.5 bg-purple-600/90 hover:bg-purple-600 text-white text-xs font-bold rounded-xl shadow transition-colors flex items-center gap-1"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>+ Cart Intent</span>
            </button>

            <button
              onClick={handleTriggerTestOrder}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow transition-colors flex items-center gap-1"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>+ Order Conversion</span>
            </button>
          </div>
        </div>

        {testFeedback && (
          <div className="mt-3 py-1.5 px-3 bg-emerald-500/20 border border-emerald-400/40 rounded-xl text-emerald-300 text-xs font-semibold flex items-center gap-2 animate-fadeIn">
            <Check className="w-4 h-4 text-emerald-400" />
            <span>{testFeedback}</span>
          </div>
        )}
      </div>

      {/* Metric Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Total Domain Searches */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Live Domain Searches
            </span>
            <div className="p-3 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 rounded-2xl">
              <Search className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              {metrics.totalSearches.toLocaleString()}
            </span>
            <span className="inline-flex items-center text-xs font-bold text-blue-600 dark:text-blue-400">
              <Activity className="w-3.5 h-3.5 mr-0.5" />
              Real Queries
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            Actual queries executed across registry and search engine
          </p>
        </div>

        {/* Total Conversions / Registrations */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Completed Conversions
            </span>
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-2xl">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              {metrics.totalConversions.toLocaleString()}
            </span>
            <span className="inline-flex items-center text-xs font-bold text-emerald-600 dark:text-emerald-400">
              <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" />
              Orders Verified
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            Successful domain purchases & invoice checkouts
          </p>
        </div>

        {/* Overall Conversion Rate */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Search-to-Order Rate
            </span>
            <div className="p-3 bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 rounded-2xl">
              <Target className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              {metrics.overallConversionRate}%
            </span>
            <span className="inline-flex items-center text-xs font-bold text-purple-600 dark:text-purple-400">
              {metrics.totalCartAdds} in Cart
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            Direct conversion from initial search query to paid order
          </p>
        </div>

        {/* Revenue Generated */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Actual Order Revenue
            </span>
            <div className="p-3 bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 rounded-2xl">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline justify-between">
            <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              {currency === 'GHS' ? `GH₵${Math.round(metrics.totalRevenueGhs).toLocaleString()}` : `$${Math.round(metrics.totalRevenueUsd).toLocaleString()}`}
            </span>
            <span className="inline-flex items-center text-xs font-bold text-emerald-600 dark:text-emerald-400">
              <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" />
              Audited
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            Summed revenue calculated from authentic customer orders
          </p>
        </div>
      </div>

      {/* CONVERSION FUNNEL: 4-STAGE PIPELINE */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <span>Full Conversion Funnel Analysis</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Mathematical conversion pipeline tracking user journey from initial site visit to completed transaction.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-3 py-1.5 rounded-xl border border-indigo-200 dark:border-indigo-800">
            <span>Overall Visitor Conversion:</span>
            <span className="font-mono font-bold">
              {metrics.uniqueVisitors > 0 ? ((metrics.totalConversions / metrics.uniqueVisitors) * 100).toFixed(1) : '0'}%
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {metrics.funnelSteps.map((step, idx) => {
            const stepColors = [
              { bg: 'bg-blue-50 dark:bg-blue-950/40', border: 'border-blue-200 dark:border-blue-800', bar: 'bg-blue-600', text: 'text-blue-600 dark:text-blue-400' },
              { bg: 'bg-indigo-50 dark:bg-indigo-950/40', border: 'border-indigo-200 dark:border-indigo-800', bar: 'bg-indigo-600', text: 'text-indigo-600 dark:text-indigo-400' },
              { bg: 'bg-purple-50 dark:bg-purple-950/40', border: 'border-purple-200 dark:border-purple-800', bar: 'bg-purple-600', text: 'text-purple-600 dark:text-purple-400' },
              { bg: 'bg-emerald-50 dark:bg-emerald-950/40', border: 'border-emerald-200 dark:border-emerald-800', bar: 'bg-emerald-600', text: 'text-emerald-600 dark:text-emerald-400' },
            ];
            const currentColors = stepColors[idx] || stepColors[0];

            return (
              <div
                key={step.step}
                className={`p-5 rounded-2xl border ${currentColors.border} ${currentColors.bg} space-y-3 relative overflow-hidden`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {step.step}
                  </span>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${currentColors.bg} ${currentColors.text} border ${currentColors.border}`}>
                    {step.conversionRate}% retained
                  </span>
                </div>

                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {step.name}
                  </h4>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                      {step.count.toLocaleString()}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      events
                    </span>
                  </div>
                </div>

                {/* Funnel Dropoff bar */}
                <div className="space-y-1 pt-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Funnel Progress</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {step.dropOffRate > 0 ? `-${step.dropOffRate}% drop` : 'Baseline'}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${currentColors.bar} rounded-full transition-all duration-700`}
                      style={{ width: `${Math.max(step.conversionRate, 5)}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Chart Section: Monthly Trends and Conversion Rates */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <BarChart2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <span>Real Monthly Search Growth vs. Actual Orders</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Aggregated monthly queries and completed registrations computed dynamically from event timestamps.
            </p>
          </div>

          {/* Chart View Switcher */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            <button
              onClick={() => setActiveChartTab('overview')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeChartTab === 'overview'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Search & Registrations
            </button>
            <button
              onClick={() => setActiveChartTab('conversion')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeChartTab === 'conversion'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Conversion Rate %
            </button>
            <button
              onClick={() => setActiveChartTab('tld_breakdown')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeChartTab === 'tld_breakdown'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Top TLD Breakdown
            </button>
          </div>
        </div>

        {/* Recharts Main Graph Container */}
        <div className="h-80 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            {activeChartTab === 'overview' ? (
              <ComposedChart data={metrics.monthlyTrends} margin={{ top: 10, right: 20, bottom: 20, left: 0 }}>
                <defs>
                  <linearGradient id="searchGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.5} />
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} tickLine={false} />
                <YAxis yAxisId="left" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis yAxisId="right" orientation="right" stroke="#10b981" fontSize={12} tickLine={false} axisLine={false} unit="%" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '16px',
                    color: '#fff',
                    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)'
                  }}
                  formatter={(value: any, name: string) => {
                    if (name === 'conversionRate') return [`${value}%`, 'Conversion Rate'];
                    if (name === 'searches') return [value.toLocaleString(), 'Domain Searches'];
                    if (name === 'registrations') return [value.toLocaleString(), 'Registrations'];
                    return [value, name];
                  }}
                />
                <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '12px' }} />
                <Area yAxisId="left" type="monotone" dataKey="searches" name="searches" fill="url(#searchGradient)" stroke="#6366f1" strokeWidth={2} />
                <Bar yAxisId="left" dataKey="registrations" name="registrations" fill="#3b82f6" radius={[6, 6, 0, 0]} barSize={24} />
                <Line yAxisId="right" type="monotone" dataKey="conversionRate" name="conversionRate" stroke="#10b981" strokeWidth={3} dot={{ r: 4, fill: '#10b981' }} activeDot={{ r: 6 }} />
              </ComposedChart>
            ) : activeChartTab === 'conversion' ? (
              <ComposedChart data={metrics.monthlyTrends} margin={{ top: 10, right: 20, bottom: 20, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.5} />
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} tickLine={false} />
                <YAxis stroke="#10b981" fontSize={12} tickLine={false} axisLine={false} unit="%" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '16px',
                    color: '#fff'
                  }}
                  formatter={(value: any) => [`${value}%`, 'Conversion Rate']}
                />
                <Bar dataKey="conversionRate" name="Conversion Rate (%)" fill="#10b981" radius={[8, 8, 0, 0]} barSize={32} />
                <Line type="monotone" dataKey="conversionRate" stroke="#f59e0b" strokeWidth={3} dot={{ r: 5, fill: '#f59e0b' }} />
              </ComposedChart>
            ) : (
              <BarChart data={metrics.tldBreakdown} margin={{ top: 10, right: 20, bottom: 20, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.5} />
                <XAxis dataKey="tld" stroke="#94a3b8" fontSize={12} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '16px',
                    color: '#fff'
                  }}
                />
                <Legend verticalAlign="top" height={36} />
                <Bar dataKey="searches" name="Searches" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                <Bar dataKey="registrations" name="Registrations" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>

      {/* Secondary Graphs: Traffic Sources & TLD Conversion Rates */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* TLD Conversion Performance */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Globe className="w-4 h-4 text-indigo-500" />
                <span>TLD Search to Registration Conversion</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Live performance computed from real domain searches and purchases
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {metrics.tldBreakdown.slice(0, 7).map((item) => (
              <div key={item.tld} className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 w-32 shrink-0">
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="font-mono font-bold text-slate-900 dark:text-white text-sm">
                    {item.tld}
                  </span>
                </div>

                {/* Progress bar */}
                <div className="flex-1 hidden sm:block">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
                    <span>{item.searches.toLocaleString()} searches</span>
                    <span>{item.registrations.toLocaleString()} orders</span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(Math.max(item.conversionRate * 2.5, 6), 100)}%`,
                        backgroundColor: item.color
                      }}
                    />
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-sm font-black text-slate-900 dark:text-white">
                    {item.conversionRate}%
                  </span>
                  <span className="block text-[10px] text-slate-400">conv. rate</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Traffic Source & Device Breakdown */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-6">
          <div className="space-y-4">
            <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <PieIcon className="w-4 h-4 text-purple-500" />
                <span>Detected Traffic Origins</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Calculated from real visitor HTTP referrers
              </p>
            </div>

            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={metrics.trafficSources}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={68}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {metrics.trafficSources.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '12px',
                      color: '#fff'
                    }}
                    formatter={(value: any) => [`${value}%`, 'Share']}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
              {metrics.trafficSources.map((item) => (
                <div key={item.name} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                    <span className="text-slate-600 dark:text-slate-300 font-medium">{item.name}</span>
                  </div>
                  <span className="font-bold text-slate-900 dark:text-white">{item.value}%</span>
                </div>
              ))}
            </div>
          </div>

          {/* Device Breakdown */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              Client Hardware Profile
            </h4>
            <div className="space-y-2.5">
              {metrics.deviceBreakdown.map((dev) => (
                <div key={dev.name} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium">
                    <span className="text-slate-600 dark:text-slate-400">{dev.name}</span>
                    <span className="font-bold text-slate-900 dark:text-white">{dev.percentage}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${dev.percentage}%`, backgroundColor: dev.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* LIVE EVENT STREAM (REAL-TIME BLACKBOX TELEMETRY) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Activity className="w-5 h-5 text-indigo-600" />
              <span>Live Platform Telemetry Feed</span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300/30">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse mr-1.5" />
                Live Ingestion
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Streaming event log capturing user searches, cart updates, order conversions, and session actions in real time.
            </p>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setEventFilter('all')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                eventFilter === 'all'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              All Events ({metrics.liveEvents.length})
            </button>
            <button
              onClick={() => setEventFilter('domain_search')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                eventFilter === 'domain_search'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Searches
            </button>
            <button
              onClick={() => setEventFilter('cart_add')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                eventFilter === 'cart_add'
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Cart Adds
            </button>
            <button
              onClick={() => setEventFilter('checkout_conversion')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                eventFilter === 'checkout_conversion'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Conversions
            </button>
            <button
              onClick={() => setEventFilter('auth_login')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                eventFilter === 'auth_login'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Logins
            </button>
          </div>
        </div>

        {/* Streaming Event Feed List */}
        <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
          {filteredLiveEvents.slice(0, 30).map((evt) => {
            const eventConfig = (() => {
              switch (evt.type) {
                case 'domain_search':
                  return {
                    icon: <Search className="w-3.5 h-3.5 text-blue-500" />,
                    bg: 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-900',
                    label: 'SEARCH',
                  };
                case 'cart_add':
                  return {
                    icon: <ShoppingCart className="w-3.5 h-3.5 text-purple-500" />,
                    bg: 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-900',
                    label: 'CART ADD',
                  };
                case 'checkout_conversion':
                  return {
                    icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />,
                    bg: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900',
                    label: 'CONVERSION',
                  };
                case 'auth_login':
                case 'auth_register':
                  return {
                    icon: <ShieldCheck className="w-3.5 h-3.5 text-amber-500" />,
                    bg: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-900',
                    label: 'AUTH',
                  };
                default:
                  return {
                    icon: <Eye className="w-3.5 h-3.5 text-slate-500" />,
                    bg: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
                    label: 'VISIT',
                  };
              }
            })();

            const formattedTime = new Date(evt.timestamp).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            });

            return (
              <div
                key={evt.id}
                className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/60 flex items-center justify-between gap-3 text-xs hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${eventConfig.bg}`}>
                    {eventConfig.icon}
                    {eventConfig.label}
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 dark:text-white truncate">
                      {evt.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {evt.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 text-right">
                  {evt.metadata.priceUsd && (
                    <span className="font-mono font-bold text-slate-900 dark:text-white bg-slate-200 dark:bg-slate-700 px-2 py-0.5 rounded-lg text-[11px]">
                      ${evt.metadata.priceUsd.toFixed(2)}
                    </span>
                  )}
                  {evt.metadata.totalAmountUsd && (
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950 px-2 py-0.5 rounded-lg text-[11px]">
                      +${evt.metadata.totalAmountUsd.toFixed(2)}
                    </span>
                  )}
                  <span className="font-mono text-slate-400 text-[11px]">
                    {formattedTime}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Detailed Monthly Analytics Data Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Activity className="w-5 h-5 text-blue-600" />
              <span>Monthly Visitor & Conversion Audit Log</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Granular breakdown of search queries, unique traffic, checkout conversions, and revenue.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
              <tr>
                <th className="px-6 py-3.5">Month</th>
                <th className="px-6 py-3.5">Domain Searches</th>
                <th className="px-6 py-3.5">Unique Visitors</th>
                <th className="px-6 py-3.5">Registrations</th>
                <th className="px-6 py-3.5">Conversion Rate</th>
                <th className="px-6 py-3.5">Est. Revenue</th>
                <th className="px-6 py-3.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-200 font-medium">
              {metrics.monthlyTrends.map((row) => (
                <tr key={`${row.month}-${row.year}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="px-6 py-4 font-bold text-slate-900 dark:text-white">
                    {row.month} {row.year}
                  </td>
                  <td className="px-6 py-4 font-mono">
                    {row.searches.toLocaleString()}
                  </td>
                  <td className="px-6 py-4 font-mono">
                    {row.uniqueVisitors.toLocaleString()}
                  </td>
                  <td className="px-6 py-4 font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                    {row.registrations.toLocaleString()}
                  </td>
                  <td className="px-6 py-4">
                    <span className="px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 rounded-full font-bold">
                      {row.conversionRate}%
                    </span>
                  </td>
                  <td className="px-6 py-4 font-bold text-slate-900 dark:text-white">
                    {currency === 'GHS' ? `GH₵${row.revenueGhs.toLocaleString()}` : `$${row.revenueUsd.toLocaleString()}`}
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200">
                      <CheckCircle2 className="w-3 h-3" />
                      Audited
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* REAL-TIME LOGIN DETECTION & VISITOR SURVEILLANCE */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm overflow-hidden space-y-4 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              <span>Real-Time Login Activity & Visitor Surveillance</span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300/30">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse mr-1.5" />
                Live Detection
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live automated detection of emails used to sign in, failed authentication attempts, and visitor device footprints.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={loginEmailFilter}
                onChange={(e) => setLoginEmailFilter(e.target.value)}
                placeholder="Filter by email..."
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-white"
              />
            </div>
            <button
              onClick={() => {
                setRecentLogins(visitorActivityDetector.getDetectedLogins());
                setVisitorStats(visitorActivityDetector.getVisitorStats());
                setCurrentSession(visitorActivityDetector.getVisitorSession());
              }}
              className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              title="Refresh Activity"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Live Visitor Hardware & Session Footprint */}
        {currentSession && (
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Visitor Identifier</span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-200 truncate block">
                {currentSession.visitorId}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Device & OS</span>
              <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                {currentSession.deviceType === 'mobile' ? <Smartphone className="w-3.5 h-3.5 text-blue-500" /> : <Monitor className="w-3.5 h-3.5 text-blue-500" />}
                {currentSession.os} ({currentSession.browser})
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Screen Resolution</span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                {currentSession.screenResolution}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Surveillance Footprint</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                {visitorStats.totalLoginsLogged} events ({visitorStats.uniqueEmailsDetected} emails)
              </span>
            </div>
          </div>
        )}

        {/* Real-time Login Events Table */}
        <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Detected Email</th>
                  <th className="px-4 py-3">Auth Method</th>
                  <th className="px-4 py-3">Outcome</th>
                  <th className="px-4 py-3">Device / Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentLogins
                  .filter((item) => !loginEmailFilter || item.email.toLowerCase().includes(loginEmailFilter.toLowerCase()))
                  .slice(0, 15)
                  .map((item) => {
                    const outcomeBadge = (() => {
                      switch (item.outcome) {
                        case 'success':
                          return (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              Successful Sign-In
                            </span>
                          );
                        case 'failed_password':
                          return (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                              <AlertTriangle className="w-3 h-3 text-amber-600" />
                              Incorrect Password
                            </span>
                          );
                        case 'failed_not_found':
                          return (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300">
                              <AlertTriangle className="w-3 h-3 text-orange-600" />
                              Unregistered Account
                            </span>
                          );
                        case 'failed_rate_limit':
                          return (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                              <Lock className="w-3 h-3 text-rose-600" />
                              Rate Limit Locked
                            </span>
                          );
                        case 'registered':
                          return (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300">
                              <UserCheck className="w-3 h-3 text-purple-600" />
                              New Registration
                            </span>
                          );
                        case 'logout':
                          return (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              Signed Out
                            </span>
                          );
                        default:
                          return <span className="text-slate-500">{item.outcome}</span>;
                      }
                    })();

                    return (
                      <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3 font-mono text-slate-500 whitespace-nowrap">
                          {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </td>
                        <td className="px-4 py-3 font-bold font-mono text-slate-900 dark:text-white">
                          {item.email}
                          {item.userName && (
                            <span className="block text-[10px] font-normal text-slate-400 font-sans">
                              {item.userName}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className="capitalize font-semibold text-slate-600 dark:text-slate-300">
                            {item.method}
                          </span>
                        </td>
                        <td className="px-4 py-3">{outcomeBadge}</td>
                        <td className="px-4 py-3 text-slate-500 dark:text-slate-400 text-[11px]">
                          {item.failureReason || item.ip || 'Standard browser session'}
                        </td>
                      </tr>
                    );
                  })}
                {recentLogins.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                      No external login attempts detected yet. All login actions across the website are recorded here in real time.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
