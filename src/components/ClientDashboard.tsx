import React, { useState, useEffect } from 'react';
import {
  Globe,
  Server,
  Receipt,
  LifeBuoy,
  CreditCard,
  Wallet,
  Plus,
  ArrowRight,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Clock,
  User,
  LogOut,
  ChevronDown,
  Search,
  ShoppingCart,
  Phone,
  MessageCircle,
  Sparkles,
  Layers,
  Cpu,
  HardDrive,
  ShieldCheck,
  Building,
  Mail,
  MapPin,
  FileText,
  Download,
  Send,
  X,
  RefreshCw,
  Eye,
  Check,
  Zap,
  ArrowUpRight,
  Wifi,
  Lock,
  ChevronRight,
  AlertCircle,
  Ban,
  Inbox,
  Smartphone,
  Map,
  History,
  TrendingUp,
  Copy,
  Link2
} from 'lucide-react';
import { 
  RegisteredDomain, 
  Currency, 
  Invoice, 
  ServiceType,
  SupportTicket, 
  HostingService,
  WalletTransaction,
  PaymentSubmission
} from '../types';
import { systemDatabase } from '../services/systemDatabase';
import { serviceLifecycleEngine } from '../services/serviceLifecycleEngine';
import { commerceEngine } from '../services/commerceEngine';
import { CURRENCY_RATES } from '../utils/domainSearchEngine';
import { DEFAULT_SYSTEM_NAMESERVERS, getCustomerDomainInventory } from '../utils/hostingDomainValidation';
import { PaystackCheckoutModal, VerifiedPaystackResult } from './PaystackCheckoutModal';
import { CustomerSupportDesk } from './support/CustomerSupportDesk';
import { MyProductsAndServicesView } from './MyProductsAndServicesView';
import { MyInvoicesView } from './MyInvoicesView';
import { cPanelService } from '../services/cPanelService';
import { ClientInboundTransfersView } from './ClientInboundTransfersView';
import { DomainTransferModal } from './DomainTransferModal';
import { SmartDropdown } from './SmartDropdown';
import { SecurityCenter } from './SecurityCenter';
import { CustomerSecurityCenter } from './CustomerSecurityCenter';
import { ClientNotificationVault } from './ClientNotificationVault';
import { ConnectHostingDomainModal } from './ConnectHostingDomainModal';

interface ClientDashboardProps {
  registeredDomains: RegisteredDomain[];
  paymentSubmissions?: PaymentSubmission[];
  onOpenDomainHub: (domainName?: string) => void;
  onNavigateToHostingStore?: (categorySlug?: string) => void;
  onNavigateView?: (view: string) => void;
  onExecuteSearch?: (query: string) => void;
  isAdmin?: boolean;
  onTriggerImpersonation?: (name: string, email: string) => void;
  currency: Currency;
  onOpenSearch?: () => void;
  initialTab?: string;
}

interface ContactItem {
  id: string;
  name: string;
  email: string;
  role: string;
  phone: string;
}

export const ClientDashboard: React.FC<ClientDashboardProps> = ({
  registeredDomains,
  paymentSubmissions = [],
  onOpenDomainHub,
  onNavigateToHostingStore,
  onNavigateView,
  onExecuteSearch,
  isAdmin = false,
  onTriggerImpersonation,
  currency,
  onOpenSearch,
  initialTab = 'dashboard'
}) => {
  const currentDbUser = systemDatabase.getCurrentUser();
  const currentSettings = systemDatabase.getSettings();

  // User Profile
  const numericClientNum = currentDbUser?.id ? (currentDbUser.id.replace(/\D/g, '').slice(-4) || '1001') : '0000';
  const user = currentDbUser ? {
    id: currentDbUser.id,
    clientNumber: numericClientNum,
    fullName: currentDbUser.fullName || currentDbUser.email.split('@')[0],
    email: currentDbUser.email,
    role: currentDbUser.role || 'client',
    address: currentDbUser.companyName || 'Accra Digital Center',
    city: currentDbUser.country || 'Accra, Ghana',
    country: currentDbUser.country || 'Ghana',
    phone: currentDbUser.phone || '+233 266842517',
    accountStatus: currentDbUser.accountStatus || 'active',
  } : {
    id: 'guest',
    clientNumber: '0000',
    fullName: 'Guest Client',
    email: '',
    role: 'client',
    address: 'Accra Digital Center',
    city: 'Accra, Ghana',
    country: 'Ghana',
    phone: '+233 266842517',
    accountStatus: 'active',
  };

  const siteLogoUrl = currentSettings.general?.logoUrl;
  const siteName = currentSettings.general?.siteName || 'Celoxa Ghana';

  // State Management
  const [activeSubView, setActiveSubView] = useState<'dashboard' | 'services' | 'invoices' | 'transfers' | 'security' | 'notifications'>(
    initialTab === 'services' || initialTab === 'invoices' || initialTab === 'transfers' || initialTab === 'security' ? initialTab : 'dashboard'
  );
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [connectDomainTarget, setConnectDomainTarget] = useState<HostingService | null>(null);
  const [copiedNs, setCopiedNs] = useState<string | null>(null);
  const [launchingSsoKey, setLaunchingSsoKey] = useState<string | null>(null);
  const [ssoLaunchBanner, setSsoLaunchBanner] = useState<{
    type: 'success' | 'error';
    title: string;
    message: string;
    ssoUrl?: string;
    actionLabel?: string;
  } | null>(null);
  const [activeMenuDropdown, setActiveMenuDropdown] = useState<string | null>(null);
  const [showOverdueAlert, setShowOverdueAlert] = useState(true);
  const [domainSearchInput, setDomainSearchInput] = useState('');

  const handleCopyNs = (ns: string) => {
    try {
      navigator.clipboard.writeText(ns);
      setCopiedNs(ns);
      setTimeout(() => setCopiedNs(null), 2000);
    } catch {}
  };

  const mapCommerceInvoices = (): Invoice[] => {
    const em = user.email.toLowerCase().trim();
    if (!em && user.id === 'guest') return [];
    return commerceEngine
      .getInvoices()
      .filter((inv) => (em && inv.customerEmail?.toLowerCase().trim() === em) || inv.customerId === user.id)
      .map((inv) => ({
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        orderId: inv.orderId || inv.id,
        customerName: inv.customerName || user.fullName || 'Account Holder',
        customerEmail: inv.customerEmail || user.email || '',
        issueDate: inv.issueDate?.slice(0, 10) || new Date().toISOString().slice(0, 10),
        dueDate: inv.dueDate?.slice(0, 10) || new Date().toISOString().slice(0, 10),
        status: inv.status === 'PAID' ? 'paid' : inv.status === 'CANCELLED' || inv.status === 'REFUNDED' ? 'cancelled' : 'unpaid',
        items: (inv.items || []).map((it) => {
          const itemType = String(it.type || '').toLowerCase();
          const serviceType: ServiceType =
            itemType.includes('domain') ? 'domain' :
            itemType.includes('ssl') ? 'ssl' :
            itemType.includes('email') ? 'email' :
            itemType.includes('vps') ? 'vps' : 'hosting';
          return {
            description: it.name || it.domain || 'Service',
            serviceType,
            amount: Number(it.totalPrice || it.unitPrice || 0),
          };
        }),
        subtotal: Number(inv.subtotal ?? inv.total ?? 0),
        tax: Number(inv.tax ?? 0),
        total: Number(inv.total || 0),
        currency: inv.currency || 'GHS',
        paymentMethod: inv.paymentMethod,
        paidDate: inv.paidAt,
      }));
  };

  // Data States
  const [invoices, setInvoices] = useState<Invoice[]>(mapCommerceInvoices);
  const [hostingServices, setHostingServices] = useState<HostingService[]>(() => serviceLifecycleEngine.getServicesForUser(user.email));
  const [selectedNewsArticle, setSelectedNewsArticle] = useState<{ id: string; title: string; date: string; content: string } | null>(null);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>(() => {
    const all = systemDatabase.getSupportTickets();
    const em = user.email.toLowerCase().trim();
    return all.filter((t) => (em && t.customerEmail?.toLowerCase().trim() === em) || (t.userId && t.userId === user.id));
  });

  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [walletBalance, setWalletBalance] = useState<number>(() => currentDbUser?.walletBalanceGhs || 0);
  const [walletTransactions, setWalletTransactions] = useState<WalletTransaction[]>(() =>
    systemDatabase.getWalletTransactionsForUser(user.id, user.email)
  );
  const [walletToast, setWalletToast] = useState<{ type: 'success' | 'info' | 'error'; text: string } | null>(null);

  // Modals
  const [isUpdateProfileOpen, setIsUpdateProfileOpen] = useState(false);
  const [isAddContactOpen, setIsAddContactOpen] = useState(false);
  const [isPayInvoiceModalOpen, setIsPayInvoiceModalOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [isAddFundsOpen, setIsAddFundsOpen] = useState(false);
  const [addFundsTab, setAddFundsTab] = useState<'online' | 'in_person' | 'ledger'>('online');
  const [walletDepositAmount, setWalletDepositAmount] = useState<number>(250);
  const [walletOrderId, setWalletOrderId] = useState<string>(() => `WAL-${Date.now().toString().slice(-6)}`);
  const [isWalletPaystackModalOpen, setIsWalletPaystackModalOpen] = useState(false);
  const [offlineChannel, setOfflineChannel] = useState<'In-Person Cash' | 'Direct MoMo Transfer' | 'Direct Bank Transfer'>('In-Person Cash');
  const [offlineCity, setOfflineCity] = useState<string>('Accra');
  const [offlineCustomCity, setOfflineCustomCity] = useState<string>('');
  const [offlineReference, setOfflineReference] = useState<string>('');
  const [offlineNote, setOfflineNote] = useState<string>('');
  const [offlineSubmitMessage, setOfflineSubmitMessage] = useState<string | null>(null);
  const [isDnsCheckOpen, setIsDnsCheckOpen] = useState(false);
  const [dnsDomainQuery, setDnsDomainQuery] = useState('celoxaghana.online');
  const [dnsResults, setDnsResults] = useState<{ record: string; type: string; value: string; status: string }[]>([]);
  const [isDnsLoading, setIsDnsLoading] = useState(false);
  const [isAddonModalOpen, setIsAddonModalOpen] = useState(false);
  const [addonType, setAddonType] = useState<'ram' | 'storage' | 'server' | 'all'>('ram');
  const [isSupportDeskModalOpen, setIsSupportDeskModalOpen] = useState(false);
  const [isLiveChatOpen, setIsLiveChatOpen] = useState(false);
  const [liveChatMessages, setLiveChatMessages] = useState<{ sender: 'agent' | 'user'; text: string; time: string }[]>([
    { sender: 'agent', text: `Hello ${user.fullName.split(' ')[0] || 'there'}! Welcome to ${siteName} Live Support Desk. How can we assist with your domains or hosting today?`, time: 'Just now' }
  ]);
  const [chatInput, setChatInput] = useState('');

  const showToastBanner = (type: 'success' | 'info' | 'error', text: string) => {
    setWalletToast({ type, text });
    setTimeout(() => {
      setWalletToast((prev) => (prev?.text === text ? null : prev));
    }, 6000);
  };

  const handleLaunchRealPanel = async (
    service: HostingService,
    target: 'cpaneld' | 'webmaild',
    app?: string
  ) => {
    const key = `${service.id}-${target}${app ? `-${app}` : ''}`;
    setLaunchingSsoKey(key);
    setSsoLaunchBanner(null);

    try {
      const res = await cPanelService.launchRealPanel({
        cpanelUser: service.cpanelUser,
        domain: service.domain,
        service: target,
        app,
        serverId: service.hostingServerId,
      });

      const panelName = target === 'webmaild' ? 'Webmail' : 'cPanel';
      if (res.success && res.ssoUrl) {
        setSsoLaunchBanner({
          type: 'success',
          title: `Authenticated into ${panelName} (${service.domain})`,
          message: `Single Sign-On session created on ${res.serverHostname || 'cPanel server'} for user "${res.username}". If your browser blocked the new tab, click the launch button below.`,
          ssoUrl: res.ssoUrl,
          actionLabel: `Open ${panelName} ↗`,
        });
      } else {
        setSsoLaunchBanner({
          type: 'error',
          title: `Unable to launch ${panelName} for ${service.domain}`,
          message:
            res.error ||
            'Could not generate an authentic cPanel session. Ensure your WHM server is connected and a cPanel username is linked to this service.',
        });
      }
    } catch (err: any) {
      setSsoLaunchBanner({
        type: 'error',
        title: 'cPanel SSO Connection Error',
        message: err?.message || 'Unexpected error communicating with WHM/cPanel gateway.',
      });
    } finally {
      setLaunchingSsoKey(null);
    }
  };

  // Sync Support Tickets, Invoices, Wallet Balance & Server-Verified Wallet Ledger in real-time
  useEffect(() => {
    const syncState = () => {
      const all = systemDatabase.getSupportTickets();
      const em = user.email.toLowerCase().trim();
      const userTickets = all.filter((t) => (em && t.customerEmail?.toLowerCase().trim() === em) || (t.userId && t.userId === user.id));
      setSupportTickets(userTickets);

      const liveUser = systemDatabase.getCurrentUser();
      if (liveUser) {
        setWalletBalance(liveUser.walletBalanceGhs || 0);
      } else {
        setWalletBalance(0);
      }
      setWalletTransactions(systemDatabase.getWalletTransactionsForUser(user.id, user.email));
    };
    const syncInvoices = () => {
      setInvoices(mapCommerceInvoices());
    };

    syncState();
    syncInvoices();

    // Reconcile any server-verified Paystack wallet deposits if localStorage was cleared or synced across devices
    if (user.email) {
      fetch(`/api/payments/wallet/ledger?email=${encodeURIComponent(user.email)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.success && Array.isArray(data.records) && data.records.length > 0) {
            const added = systemDatabase.reconcileServerVerifiedWalletDeposits(user.id, user.email, data.records);
            if (added > 0) {
              syncState();
            }
          }
        })
        .catch(() => {});
    }

    const unsubDb = systemDatabase.subscribe(syncState);
    const unsubCommerce = commerceEngine.subscribe(syncInvoices);
    return () => {
      unsubDb();
      unsubCommerce();
    };
  }, [user.email, user.id]);

  // Currency helper using centralized exchange rates
  const formatMoney = (amountGhs: number) => {
    const ghsRate = CURRENCY_RATES.GHS?.rate || 15.5;
    const usdAmount = amountGhs / ghsRate;
    if (currency === 'EUR') {
      return `€${(usdAmount * (CURRENCY_RATES.EUR?.rate || 0.92)).toFixed(2)}`;
    }
    if (currency === 'USD') {
      return `$${usdAmount.toFixed(2)}`;
    }
    if (currency === 'GBP') {
      return `£${(usdAmount * (CURRENCY_RATES.GBP?.rate || 0.79)).toFixed(2)}`;
    }
    return `GH₵ ${amountGhs.toFixed(2)}`;
  };

  // Calculations
  const overdueInvoices = invoices.filter(inv => inv.status === 'unpaid');
  const overdueTotalGhs = overdueInvoices.reduce((acc, curr) => acc + curr.total, 0);

  // Lifecycle subscription & dynamic status calculations
  useEffect(() => {
    setHostingServices(serviceLifecycleEngine.getServicesForUser(user.email));
    const unsub = serviceLifecycleEngine.subscribe(() => {
      setHostingServices(serviceLifecycleEngine.getServicesForUser(user.email));
    });
    return () => unsub();
  }, [user.email]);

  const activeServices = hostingServices.filter(s => s.status === 'active');
  const pendingDomainServices = hostingServices.filter(
    s => s.status === 'active' && (s.domainConnectionStatus === 'pending_domain' || !(s.domain && s.domain.trim()))
  );
  const expiringSoonServices = hostingServices.filter(s => s.isExpiringSoon && s.status === 'active');
  const suspendedServices = hostingServices.filter(s => s.status === 'suspended');

  const domainInventory = getCustomerDomainInventory({
    userId: user.id,
    userEmail: user.email,
    orders: commerceEngine.getOrders(),
    paymentSubmissions,
  });

  const pendingHostingOrders = commerceEngine
    .getOrders()
    .filter((ord) => {
      const matches =
        (user.id !== 'guest' && ord.customerId === user.id) ||
        (user.email && ord.customerEmail?.toLowerCase().trim() === user.email.toLowerCase().trim());
      if (!matches) return false;
      const isPaid = ord.status === 'PAID' || ord.status === 'COMPLETED' || ord.paymentStatus === 'SUCCESS';
      return !isPaid && ord.status !== 'CANCELLED' && ord.status !== 'REFUNDED' && ord.items.some((i) => i.type === 'hosting');
    });

  // Announcements / News
  const newsItems = [
    {
      id: 'news-1',
      title: `✨ New on ${siteName}: Meet NameForge`,
      date: 'Sunday, August 2nd, 2026',
      content: 'Introducing NameForge: Our cutting-edge AI domain generator and brand discovery engine.'
    },
    {
      id: 'news-2',
      title: 'Service Notice: cPanel Licensing Issue Fixed',
      date: 'Sunday, July 5th, 2026',
      content: 'cPanel official licensing server sync has been successfully restored across all cluster nodes.'
    },
    {
      id: 'news-3',
      title: 'Service Notice: cPanel Licensing Issue Identified - Our Team Is On It',
      date: 'Sunday, July 5th, 2026',
      content: 'Our engineers identified temporary license verification delays and deployed emergency bypasses.'
    }
  ];

  // Close dropdowns on outside click
  useEffect(() => {
    const handleOutsideClick = () => setActiveMenuDropdown(null);
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, []);

  const toggleDropdown = (e: React.MouseEvent, menuKey: string) => {
    e.stopPropagation();
    setActiveMenuDropdown(activeMenuDropdown === menuKey ? null : menuKey);
  };

  // Real DNS-over-HTTPS propagation lookup
  const handleRunDnsCheck = async () => {
    const cleanDomain = dnsDomainQuery.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
    if (!cleanDomain) return;
    setIsDnsLoading(true);
    const records: { record: string; type: string; value: string; status: string }[] = [];
    try {
      const queries: Array<{ name: string; type: 'A' | 'NS' | 'MX' | 'TXT' }> = [
        { name: cleanDomain, type: 'A' },
        { name: cleanDomain, type: 'NS' },
        { name: cleanDomain, type: 'MX' },
        { name: cleanDomain, type: 'TXT' },
      ];
      await Promise.all(
        queries.map(async (q) => {
          try {
            const res = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(q.name)}&type=${q.type}`);
            if (!res.ok) return;
            const data = await res.json();
            if (Array.isArray(data?.Answer)) {
              for (const ans of data.Answer) {
                records.push({
                  record: q.name,
                  type: q.type,
                  value: String(ans.data || '').replace(/^"|"$/g, ''),
                  status: 'Propagated',
                });
              }
            }
          } catch {
            // Individual query failure handled gracefully below
          }
        })
      );
    } finally {
      if (records.length === 0) {
        records.push({
          record: cleanDomain,
          type: 'INFO',
          value: 'No public DNS records resolved yet (unregistered or awaiting nameserver propagation)',
          status: 'Unresolved',
        });
      }
      setDnsResults(records);
      setIsDnsLoading(false);
    }
  };

  // Pay invoice handler
  const handlePayInvoice = (inv: Invoice) => {
    setSelectedInvoice(inv);
    setIsPayInvoiceModalOpen(true);
  };

  const handleInvoicePaidSuccess = (ref?: string) => {
    if (selectedInvoice) {
      commerceEngine.markInvoiceAsPaid(
        selectedInvoice.invoiceNumber || selectedInvoice.id,
        user.fullName || 'Client Checkout',
        ref ? `Paystack (${ref})` : 'Paystack Gateway'
      );
      setInvoices(prev => prev.map(inv => inv.id === selectedInvoice.id ? { ...inv, status: 'paid', paidDate: new Date().toISOString() } : inv));
      showToastBanner('success', `Invoice #${selectedInvoice.invoiceNumber} marked PAID (Ref: ${ref || 'Verified'}).`);
      setIsPayInvoiceModalOpen(false);
      setSelectedInvoice(null);
    }
  };

  // Live chat send
  const handleSendChatMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const userMsg = { sender: 'user' as const, text: chatInput, time: 'Just now' };
    setLiveChatMessages(prev => [...prev, userMsg]);
    setChatInput('');

    setTimeout(() => {
      setLiveChatMessages(prev => [
        ...prev,
        {
          sender: 'agent' as const,
          text: `Thank you for your message! A ${siteName} hosting specialist is reviewing your account (#${user.clientNumber}) and will assist you immediately.`,
          time: 'Just now'
        }
      ]);
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 font-sans text-slate-800 dark:text-slate-100 flex flex-col">
      
      {/* ========================================================================= */}
      {/* MAIN CLIENT AREA CONTAINER (Redundant duplicate header removed)          */}
      {/* ========================================================================= */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        
        {/* Top Header & WHMCS Action Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-3">
              <span>My Dashboard</span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                Active Client #{user.clientNumber}
              </span>
            </h1>
            <div className="flex items-center gap-2 text-xs font-medium text-slate-400 mt-1.5">
              <button 
                onClick={() => onNavigateView ? onNavigateView('home') : null}
                className="hover:text-blue-500 hover:underline transition-colors"
              >
                Portal Home
              </button>
              <span>/</span>
              <span className="text-slate-600 dark:text-slate-300 font-semibold">Client Area</span>
            </div>
          </div>

          {/* Quick Sub-Navigation Menu Bar */}
          <div className="flex flex-wrap items-center gap-2">
            
            {/* Services Dropdown */}
            <SmartDropdown
              isOpen={activeMenuDropdown === 'services'}
              onClose={() => setActiveMenuDropdown(null)}
              title="Services & Hosting"
              width={264}
              trigger={
                <button
                  onClick={(e) => toggleDropdown(e, 'services')}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border shadow-sm ${
                    activeMenuDropdown === 'services'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-blue-500/20'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                  aria-haspopup="true"
                  aria-expanded={activeMenuDropdown === 'services'}
                >
                  <Server className="w-3.5 h-3.5 text-blue-500" />
                  <span>Services</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${activeMenuDropdown === 'services' ? 'rotate-180' : ''}`} />
                </button>
              }
            >
              <div className="py-1">
                <button
                  onClick={() => {
                    setActiveMenuDropdown(null);
                    setActiveSubView('services');
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 flex items-center gap-2.5 transition-colors"
                >
                  <Server className="w-4 h-4 text-blue-500" />
                  <span>My Services</span>
                </button>
                <button
                  onClick={() => {
                    setActiveMenuDropdown(null);
                    if (onNavigateToHostingStore) onNavigateToHostingStore('shared');
                    else if (onNavigateView) onNavigateView('hosting_packages');
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 flex items-center gap-2.5 transition-colors"
                >
                  <ShoppingCart className="w-4 h-4 text-slate-400" />
                  <span>Order New Services</span>
                </button>
                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                <button
                  onClick={() => {
                    setActiveMenuDropdown(null);
                    if (onNavigateToHostingStore) onNavigateToHostingStore('buy-ram');
                    else if (onNavigateView) onNavigateView('hosting_packages');
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 flex items-center justify-between transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <Cpu className="w-4 h-4 text-amber-500" />
                    <span>Buy RAM</span>
                  </div>
                  <span className="text-[10px] font-bold text-amber-500 bg-amber-50 dark:bg-amber-950/60 px-1.5 py-0.5 rounded">Boost Speed</span>
                </button>
                <button
                  onClick={() => {
                    setActiveMenuDropdown(null);
                    if (onNavigateToHostingStore) onNavigateToHostingStore('hosting-storage');
                    else if (onNavigateView) onNavigateView('hosting_packages');
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 flex items-center gap-2.5 transition-colors"
                >
                  <HardDrive className="w-4 h-4 text-cyan-500" />
                  <span>Buy Storage</span>
                </button>
                <button
                  onClick={() => {
                    setActiveMenuDropdown(null);
                    if (onNavigateToHostingStore) onNavigateToHostingStore('vps');
                    else if (onNavigateView) onNavigateView('hosting_packages');
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 flex items-center justify-between transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <Server className="w-4 h-4 text-indigo-500" />
                    <span>Buy Server</span>
                  </div>
                  <span className="text-[10px] font-bold text-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded">Free License</span>
                </button>
                <button
                  onClick={() => {
                    setActiveMenuDropdown(null);
                    if (onNavigateToHostingStore) onNavigateToHostingStore('addons');
                    else if (onNavigateView) onNavigateView('hosting_packages');
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 flex items-center gap-2.5 transition-colors"
                >
                  <Layers className="w-4 h-4 text-slate-400" />
                  <span>View Available Addons</span>
                </button>
              </div>
            </SmartDropdown>

            {/* Domains Dropdown */}
            <SmartDropdown
              isOpen={activeMenuDropdown === 'domains'}
              onClose={() => setActiveMenuDropdown(null)}
              title="Domain Management"
              width={264}
              trigger={
                <button
                  onClick={(e) => toggleDropdown(e, 'domains')}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border shadow-sm ${
                    activeMenuDropdown === 'domains'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-blue-500/20'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                  aria-haspopup="true"
                  aria-expanded={activeMenuDropdown === 'domains'}
                >
                  <Globe className="w-3.5 h-3.5 text-cyan-500" />
                  <span>Domains</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${activeMenuDropdown === 'domains' ? 'rotate-180' : ''}`} />
                </button>
              }
            >
              <div className="py-1">
                <button
                  onClick={() => {
                    setActiveMenuDropdown(null);
                    onOpenDomainHub();
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 flex items-center gap-2.5 transition-colors"
                >
                  <Globe className="w-4 h-4 text-slate-400" />
                  <span>My Domains</span>
                </button>
                <button
                  onClick={() => {
                    setActiveMenuDropdown(null);
                    onOpenDomainHub();
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 flex items-center gap-2.5 transition-colors"
                >
                  <RefreshCw className="w-4 h-4 text-slate-400" />
                  <span>Domain Renewals</span>
                </button>
                <button
                  onClick={() => {
                    setActiveMenuDropdown(null);
                    if (onNavigateView) onNavigateView('search');
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 flex items-center gap-2.5 transition-colors"
                >
                  <Plus className="w-4 h-4 text-slate-400" />
                  <span>Register a New Domain</span>
                </button>
                <button
                  onClick={() => {
                    setActiveMenuDropdown(null);
                    setIsTransferModalOpen(true);
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 flex items-center gap-2.5 transition-colors"
                >
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                  <span>Transfer a Domain to Us</span>
                </button>
                <button
                  onClick={() => {
                    setActiveMenuDropdown(null);
                    setActiveSubView('transfers');
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 flex items-center gap-2.5 transition-colors"
                >
                  <RefreshCw className="w-4 h-4 text-blue-500" />
                  <span>Inbound Transfer Tracker</span>
                </button>
              </div>
            </SmartDropdown>

            {/* Resources Dropdown */}
            <SmartDropdown
              isOpen={activeMenuDropdown === 'resources'}
              onClose={() => setActiveMenuDropdown(null)}
              title="Tools & Resources"
              width={256}
              trigger={
                <button
                  onClick={(e) => toggleDropdown(e, 'resources')}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border shadow-sm ${
                    activeMenuDropdown === 'resources'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-blue-500/20'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                  aria-haspopup="true"
                  aria-expanded={activeMenuDropdown === 'resources'}
                >
                  <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Resources</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${activeMenuDropdown === 'resources' ? 'rotate-180' : ''}`} />
                </button>
              }
            >
              <div className="py-1">
                <button
                  onClick={() => {
                    setActiveMenuDropdown(null);
                    if (onOpenSearch) onOpenSearch();
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 flex items-center gap-2.5 transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-indigo-500" />
                  <span>NameForge AI</span>
                </button>
                <button
                  onClick={() => {
                    setActiveMenuDropdown(null);
                    setIsDnsCheckOpen(true);
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 flex items-center gap-2.5 transition-colors"
                >
                  <Wifi className="w-4 h-4 text-cyan-500" />
                  <span>DNSCHECK</span>
                </button>
              </div>
            </SmartDropdown>

            {/* Billing Dropdown */}
            <SmartDropdown
              isOpen={activeMenuDropdown === 'billing'}
              onClose={() => setActiveMenuDropdown(null)}
              title="Billing & Invoices"
              width={256}
              trigger={
                <button
                  onClick={(e) => toggleDropdown(e, 'billing')}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border shadow-sm ${
                    activeMenuDropdown === 'billing'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-blue-500/20'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                  aria-haspopup="true"
                  aria-expanded={activeMenuDropdown === 'billing'}
                >
                  <Receipt className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Billing</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${activeMenuDropdown === 'billing' ? 'rotate-180' : ''}`} />
                </button>
              }
            >
              <div className="py-1">
                <button
                  onClick={() => {
                    setActiveMenuDropdown(null);
                    setActiveSubView('invoices');
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 flex items-center gap-2.5 transition-colors"
                >
                  <Receipt className="w-4 h-4 text-slate-400" />
                  <span>My Invoices</span>
                </button>
                <button
                  onClick={() => {
                    setActiveMenuDropdown(null);
                    if (overdueInvoices.length > 0) {
                      handlePayInvoice(overdueInvoices[0]);
                    } else {
                      setAddFundsTab('online');
                      setOfflineSubmitMessage(null);
                      setIsAddFundsOpen(true);
                    }
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 flex items-center gap-2.5 transition-colors"
                >
                  <CreditCard className="w-4 h-4 text-slate-400" />
                  <span>Bulk / Mass Deposit</span>
                </button>
                <button
                  onClick={() => {
                    setActiveMenuDropdown(null);
                    setAddFundsTab('online');
                    setOfflineSubmitMessage(null);
                    setIsAddFundsOpen(true);
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 flex items-center gap-2.5 transition-colors"
                >
                  <Wallet className="w-4 h-4 text-slate-400" />
                  <span>Add Funds to Wallet</span>
                </button>
              </div>
            </SmartDropdown>

            {/* Support Dropdown */}
            <SmartDropdown
              isOpen={activeMenuDropdown === 'support'}
              onClose={() => setActiveMenuDropdown(null)}
              title="Customer Support"
              width={264}
              trigger={
                <button
                  onClick={(e) => toggleDropdown(e, 'support')}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border shadow-sm ${
                    activeMenuDropdown === 'support'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-blue-500/20'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                  aria-haspopup="true"
                  aria-expanded={activeMenuDropdown === 'support'}
                >
                  <LifeBuoy className="w-3.5 h-3.5 text-teal-500" />
                  <span>Support</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${activeMenuDropdown === 'support' ? 'rotate-180' : ''}`} />
                </button>
              }
            >
              <div className="py-1">
                <button
                  onClick={() => {
                    setActiveMenuDropdown(null);
                    setIsSupportDeskModalOpen(true);
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 flex items-center gap-2.5 transition-colors"
                >
                  <LifeBuoy className="w-4 h-4 text-slate-400" />
                  <span>My Support Tickets</span>
                </button>
                <button
                  onClick={() => {
                    setActiveMenuDropdown(null);
                    setIsSupportDeskModalOpen(true);
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 flex items-center gap-2.5 transition-colors"
                >
                  <Plus className="w-4 h-4 text-slate-400" />
                  <span>Open Ticket</span>
                </button>
                <button
                  onClick={() => {
                    setActiveMenuDropdown(null);
                    if (onNavigateView) onNavigateView('academy');
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 flex items-center gap-2.5 transition-colors"
                >
                  <FileText className="w-4 h-4 text-slate-400" />
                  <span>Knowledgebase</span>
                </button>
                <button
                  onClick={() => {
                    setActiveMenuDropdown(null);
                    setIsDnsCheckOpen(true);
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 flex items-center gap-2.5 transition-colors"
                >
                  <Wifi className="w-4 h-4 text-slate-400" />
                  <span>Network Status</span>
                </button>
                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                <a
                  href="tel:+233266842517"
                  className="px-4 py-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <Phone className="w-4 h-4 text-emerald-500" />
                  <span>Call Support (+233 266842517)</span>
                </a>
                <button
                  onClick={() => {
                    setActiveMenuDropdown(null);
                    setIsLiveChatOpen(true);
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 flex items-center gap-2.5 transition-colors"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-500" />
                  <span>WhatsApp Chat (24/7)</span>
                </button>
              </div>
            </SmartDropdown>


            {/* Account Security & 2FA Button */}
            <button
              onClick={() => setActiveSubView('security')}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border shadow-sm ${
                activeSubView === 'security'
                  ? 'bg-rose-600 text-white border-rose-600 shadow-rose-500/20'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-rose-500" />
              <span>Security & MFA</span>
            </button>

            {/* In-Website Messages & Brevo Delivery Notifications Button */}
            <button
              onClick={() => setActiveSubView('notifications')}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border shadow-sm ${
                activeSubView === 'notifications'
                  ? 'bg-blue-600 text-white border-blue-600 shadow-blue-500/20'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Inbox className="w-3.5 h-3.5 text-blue-500" />
              <span>Messages & Receipts</span>
            </button>

            {/* Direct Open Ticket Action Button */}
            <button
              onClick={() => setIsSupportDeskModalOpen(true)}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-md shadow-blue-600/20 flex items-center gap-1.5 transition-all hover:scale-105"
            >
              <LifeBuoy className="w-3.5 h-3.5" />
              <span>Open Ticket</span>
            </button>

          </div>
        </div>

        {/* Sub-View Switching: Notifications, Security View, cPanel View, Services View, Invoices View, or Main Dashboard View */}
        {activeSubView === 'notifications' ? (
          <div className="space-y-4">
            <button
              onClick={() => setActiveSubView('dashboard')}
              className="px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-all flex items-center gap-1.5 shadow-sm"
            >
              <span>← Back to Account Dashboard</span>
            </button>
            <ClientNotificationVault
              customerEmail={user.email}
              customerName={user.fullName}
              onNavigateSubView={(view: any) => setActiveSubView(view)}
            />
          </div>
        ) : activeSubView === 'security' ? (
          <div className="space-y-4">
            <button
              onClick={() => setActiveSubView('dashboard')}
              className="px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-all flex items-center gap-1.5 shadow-sm"
            >
              <span>← Back to Account Dashboard</span>
            </button>
            <CustomerSecurityCenter />
          </div>
        ) : activeSubView === 'services' ? (
          <MyProductsAndServicesView
            hostingServices={hostingServices}
            currency={currency}
            paymentSubmissions={paymentSubmissions}
            onNavigateHome={() => onNavigateView ? onNavigateView('search') : null}
            onNavigateDashboard={() => setActiveSubView('dashboard')}
            onPlaceNewOrder={() => {
              if (onNavigateToHostingStore) onNavigateToHostingStore();
              else if (onNavigateView) onNavigateView('hosting_packages');
            }}
            onOpenAddons={() => {
              setAddonType('all');
              setIsAddonModalOpen(true);
            }}
            onNavigateToDomainSearch={() => onNavigateView && onNavigateView('search')}
          />
        ) : activeSubView === 'invoices' ? (
          <MyInvoicesView
            invoices={invoices}
            setInvoices={setInvoices}
            currency={currency}
            customerEmail={user.email}
            customerName={user.fullName}
            onNavigateHome={() => onNavigateView ? onNavigateView('search') : null}
            onNavigateDashboard={() => setActiveSubView('dashboard')}
            onOpenAddFunds={() => setIsAddFundsOpen(true)}
          />
        ) : activeSubView === 'transfers' ? (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <button
                onClick={() => setActiveSubView('dashboard')}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5"
              >
                ← Back to Dashboard
              </button>
            </div>
            <ClientInboundTransfersView
              userEmail={user.email}
              userId={user.id}
              onInitiateTransferClick={() => setIsTransferModalOpen(true)}
            />
          </div>
        ) : (
          <>
            {/* Non-Blocking Wallet / Action Confirmation Toast */}
            {walletToast && (
              <div
                className={`rounded-2xl p-4 flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold shadow-md border animate-in fade-in ${
                  walletToast.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                    : walletToast.type === 'error'
                    ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                    : 'bg-blue-50 dark:bg-blue-950/40 border-blue-300 dark:border-blue-800 text-blue-900 dark:text-blue-200'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>{walletToast.text}</span>
                </div>
                <button
                  onClick={() => setWalletToast(null)}
                  className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* 3-Day Hosting Expiration Warning Banner */}
            {expiringSoonServices.length > 0 && (
              <div className="rounded-2xl bg-amber-500/10 border-2 border-amber-500/70 p-4 text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs sm:text-sm animate-in fade-in shadow-md">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-amber-500 text-slate-950 font-black shrink-0">
                    <AlertTriangle className="w-5 h-5 animate-pulse" />
                  </div>
                  <div>
                    <div className="font-extrabold text-sm text-amber-800 dark:text-amber-300 flex items-center gap-2">
                      <span>⚠️ Service Expiration Warning: {expiringSoonServices.length} account(s) expiring within 3 days!</span>
                    </div>
                    <p className="text-xs text-amber-800/90 dark:text-amber-200/90 mt-0.5">
                      {expiringSoonServices.map(s => `${s.domain} (expires in ${s.daysRemaining} days on ${s.expiryDate})`).join(', ')}. Renew today to avoid automatic suspension.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setActiveSubView('services')}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs rounded-xl shadow transition-all shrink-0 self-end sm:self-auto"
                >
                  Renew Now
                </button>
              </div>
            )}

            {/* Pending Domain Hosting Notice (Option C) */}
            {pendingDomainServices.length > 0 && (
              <div className="rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 p-4 text-indigo-950 dark:text-indigo-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs sm:text-sm shadow-sm animate-in fade-in">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-indigo-600 text-white shrink-0">
                    <Link2 className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-extrabold text-sm text-indigo-950 dark:text-white">
                      Hosting Ready — Connect a Domain ({pendingDomainServices.length})
                    </div>
                    <p className="text-xs text-indigo-800/90 dark:text-indigo-200/90 mt-0.5">
                      {pendingDomainServices[0].name} is active and awaiting a domain. Attach a verified domain or point nameservers to {DEFAULT_SYSTEM_NAMESERVERS.join(' and ')} to launch your website.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setConnectDomainTarget(pendingDomainServices[0])}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow transition-all shrink-0 whitespace-nowrap"
                >
                  Connect Domain Now
                </button>
              </div>
            )}

            {/* Suspended Services Notice Banner */}
            {suspendedServices.length > 0 && (
              <div className="rounded-2xl bg-rose-500/10 border-2 border-rose-500/70 p-4 text-rose-900 dark:text-rose-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs sm:text-sm animate-in fade-in shadow-md">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-rose-600 text-white font-black shrink-0">
                    <Ban className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-extrabold text-sm text-rose-800 dark:text-rose-300">
                      🚫 Service Suspended: {suspendedServices.length} account(s) are currently suspended
                    </div>
                    <p className="text-xs text-rose-800/90 dark:text-rose-200/90 mt-0.5">
                      {suspendedServices.map(s => `${s.domain} (${s.suspensionReason || 'Non-payment'})`).join(', ')}. Pay your invoice to automatically unsuspend your cPanel account.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setActiveSubView('invoices')}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs rounded-xl shadow transition-all shrink-0 self-end sm:self-auto"
                >
                  Pay Invoice
                </button>
              </div>
            )}

            {/* Overdue Invoice Warning Alert */}
            {showOverdueAlert && overdueInvoices.length > 0 && (
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 p-4 text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs sm:text-sm animate-in fade-in">
                <div className="flex items-center gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <div>
                    <span>You have <strong>{overdueInvoices.length} overdue invoice(s)</strong> with a total balance due of <strong>{formatMoney(overdueTotalGhs)}</strong>. Pay them now to avoid any interruptions in service.</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                  <button
                    onClick={() => handlePayInvoice(overdueInvoices[0])}
                    className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs rounded-lg shadow-sm transition-all"
                  >
                    Pay Now
                  </button>
                  <button
                    onClick={() => setShowOverdueAlert(false)}
                    className="p-1.5 text-amber-700 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/50 rounded-lg"
                    title="Dismiss"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Two-Column Grid: Left Sidebar & Right Content */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* ========================================================================= */}
          {/* LEFT SIDEBAR (Col 1-4)                                                    */}
          {/* ========================================================================= */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* User Profile Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-blue-600 flex items-center justify-center text-white text-2xl shadow-md shadow-blue-500/20">
                  <User className="w-7 h-7" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    #{user.clientNumber} {user.fullName}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">
                    {user.address}<br />
                    {user.city}<br />
                    {user.country}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  onClick={() => setIsUpdateProfileOpen(true)}
                  className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-center"
                >
                  Update
                </button>
                <button
                  onClick={() => {
                    systemDatabase.setCurrentUser(null);
                    if (onNavigateView) onNavigateView('search');
                  }}
                  className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-center"
                >
                  Logout
                </button>
              </div>
            </div>

            {/* Prepaid Account Wallet & Bulk Reserve Card */}
            <div className="bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-950 rounded-2xl border border-emerald-800/50 p-5 shadow-lg text-white space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                    <Wallet className="w-3 h-3" />
                    Prepaid Bulk Wallet
                  </span>
                  <div className="text-2xl font-black text-white mt-2 tracking-tight">
                    {formatMoney(walletBalance)}
                  </div>
                  {currency !== 'GHS' && (
                    <div className="text-[11px] font-mono text-emerald-300/80">
                      GH₵ {walletBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })} stored
                    </div>
                  )}
                </div>
                {walletTransactions.some((t) => t.status === 'pending_approval') && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    {walletTransactions.filter((t) => t.status === 'pending_approval').length} Pending
                  </span>
                )}
              </div>

              <p className="text-[11px] text-slate-300 leading-relaxed">
                Deposit any bulk amount upfront — <strong>no package required</strong>. Spend your wallet balance whenever you order domains, hosting, or renewals.
              </p>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAddFundsTab('online');
                    setOfflineSubmitMessage(null);
                    setIsAddFundsOpen(true);
                  }}
                  className="py-2.5 px-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl transition-all flex items-center justify-center gap-1.5 shadow"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Funds</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddFundsTab('in_person');
                    setOfflineSubmitMessage(null);
                    setIsAddFundsOpen(true);
                  }}
                  className="py-2.5 px-3 bg-white/10 hover:bg-white/20 text-white font-bold text-xs rounded-xl border border-white/15 transition-all flex items-center justify-center gap-1.5"
                >
                  <MapPin className="w-3.5 h-3.5 text-amber-300" />
                  <span>In-Person / City</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setAddFundsTab('ledger');
                  setIsAddFundsOpen(true);
                }}
                className="w-full py-1.5 text-[11px] font-bold text-emerald-300 hover:text-emerald-200 flex items-center justify-center gap-1.5 border-t border-white/10 pt-2.5"
              >
                <History className="w-3.5 h-3.5" />
                <span>View Wallet Ledger ({walletTransactions.length} entries)</span>
              </button>
            </div>

            {/* Contacts Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Contacts
              </h4>
              {contacts.length === 0 ? (
                <div className="text-xs text-slate-500 py-1">
                  No Contacts Found
                </div>
              ) : (
                <div className="space-y-2">
                  {contacts.map(c => (
                    <div key={c.id} className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 text-xs flex items-center justify-between">
                      <div>
                        <div className="font-bold text-slate-800 dark:text-slate-200">{c.name}</div>
                        <div className="text-[11px] text-slate-400">{c.role} • {c.email}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <button
                onClick={() => setIsAddContactOpen(true)}
                className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 pt-1"
              >
                <span>New Contact...</span>
              </button>
            </div>

            {/* Shortcuts Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Shortcuts
              </h4>
              <div className="space-y-2 text-xs font-semibold">
                <button
                  onClick={() => {
                    if (onNavigateToHostingStore) onNavigateToHostingStore();
                    else if (onNavigateView) onNavigateView('hosting_packages');
                  }}
                  className="w-full text-left py-1 text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-2"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span>
                  <span>Order New Services</span>
                </button>
                <button
                  onClick={() => {
                    if (onNavigateView) onNavigateView('search');
                  }}
                  className="w-full text-left py-1 text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-2"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span>
                  <span>Register a New Domain</span>
                </button>
                <button
                  onClick={() => setActiveSubView('security')}
                  className="w-full text-left py-1 text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-2"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                  <span>Account Security & 2FA</span>
                </button>
                <button
                  onClick={() => {
                    systemDatabase.setCurrentUser(null);
                    if (onNavigateView) onNavigateView('search');
                  }}
                  className="w-full text-left py-1 text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-2"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span>
                  <span>Logout</span>
                </button>
              </div>
            </div>

          </div>

          {/* ========================================================================= */}
          {/* RIGHT MAIN CONTENT (Col 5-12)                                             */}
          {/* ========================================================================= */}
          <div className="lg:col-span-8 space-y-6">
            
            {/* 4 Stat Metric Cards (In a single row) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              
              {/* Stat 1: Services */}
              <div 
                onClick={() => setActiveSubView('services')}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm hover:border-blue-500/50 transition-all cursor-pointer text-center group"
              >
                <div className="text-3xl sm:text-4xl font-extrabold text-blue-600 dark:text-blue-400 group-hover:scale-105 transition-transform">
                  {hostingServices.length}
                </div>
                <div className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 mt-1">
                  Services
                </div>
              </div>

              {/* Stat 2: Domains */}
              <div 
                onClick={() => onOpenDomainHub()}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm hover:border-cyan-500/50 transition-all cursor-pointer text-center group"
              >
                <div className="text-3xl sm:text-4xl font-extrabold text-blue-600 dark:text-blue-400 group-hover:scale-105 transition-transform">
                  {registeredDomains.length}
                </div>
                <div className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 mt-1">
                  Domains
                </div>
              </div>

              {/* Stat 3: Unpaid Invoices */}
              <div 
                onClick={() => setActiveSubView('invoices')}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm hover:border-rose-500/50 transition-all cursor-pointer text-center group relative"
              >
                {overdueInvoices.length > 0 && (
                  <span className="absolute top-3 right-3 w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
                )}
                <div className="text-3xl sm:text-4xl font-extrabold text-rose-600 dark:text-rose-400 group-hover:scale-105 transition-transform">
                  {overdueInvoices.length}
                </div>
                <div className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 mt-1">
                  Unpaid Invoices
                </div>
              </div>

              {/* Stat 4: Tickets */}
              <div 
                onClick={() => setIsSupportDeskModalOpen(true)}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm hover:border-blue-500/50 transition-all cursor-pointer text-center group"
              >
                <div className="text-3xl sm:text-4xl font-extrabold text-blue-600 dark:text-blue-400 group-hover:scale-105 transition-transform">
                  {supportTickets.filter(t => t.status !== 'closed').length}
                </div>
                <div className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 mt-1">
                  Tickets
                </div>
              </div>

            </div>

            {/* Your Active Products/Services Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Your Active Products/Services
              </h3>

              {hostingServices.length === 0 ? (
                /* Empty state matching the video exactly */
                <div className="py-10 flex flex-col items-center justify-center text-center space-y-3">
                  <div className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900 text-blue-600 dark:text-blue-400 flex items-center justify-center shadow-inner">
                    <Layers className="w-8 h-8" />
                  </div>
                  <div className="font-bold text-sm text-slate-700 dark:text-slate-200">
                    No Active Services Found
                  </div>
                  <button
                    onClick={() => {
                      if (onNavigateToHostingStore) onNavigateToHostingStore();
                      else if (onNavigateView) onNavigateView('hosting_packages');
                    }}
                    className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Order New Services
                  </button>
                </div>
              ) : (
                /* Active services list */
                <div className="space-y-3">
                  {hostingServices.map(service => {
                    const isPendingDom = service.domainConnectionStatus === 'pending_domain' || !(service.domain && service.domain.trim());
                    const nsList = service.nameservers?.length >= 2 ? service.nameservers : [...DEFAULT_SYSTEM_NAMESERVERS];
                    return (
                    <div 
                      key={service.id}
                      className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                            service.status === 'active'
                              ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                          }`}>
                            {service.status === 'pending' ? 'Pending Payment' : service.status}
                          </span>
                          {isPendingDom && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-amber-500/20 text-amber-800 dark:text-amber-300">
                              Pending Domain
                            </span>
                          )}
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            service.freeSslStatus === 'active'
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                              : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                          }`}>
                            {service.freeSslStatus === 'active'
                              ? 'Free AutoSSL: Active'
                              : service.freeSslStatus === 'pending_dns'
                              ? 'Free AutoSSL: Pending DNS'
                              : 'AutoSSL: Awaiting Domain'}
                          </span>
                          <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
                            {service.name}
                          </h4>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-3 flex-wrap">
                          <span>
                            Domain:{' '}
                            <strong className="font-mono text-slate-800 dark:text-slate-200">
                              {isPendingDom ? 'Pending Domain (Connect later)' : service.domain}
                            </strong>
                          </span>
                          {service.ipAddress && <span>IP: <code>{service.ipAddress}</code></span>}
                        </div>
                        <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="font-semibold">Nameservers:</span>
                          {nsList.slice(0, 2).map((ns) => (
                            <button
                              key={`${service.id}-${ns}`}
                              type="button"
                              onClick={() => handleCopyNs(ns)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-[10px] text-slate-700 dark:text-slate-200 hover:border-blue-500"
                              title={`Copy ${ns}`}
                            >
                              <span>{ns}</span>
                              {copiedNs === ns ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3 text-slate-400" />}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {service.status === 'active' && isPendingDom ? (
                          <button
                            type="button"
                            onClick={() => setConnectDomainTarget(service)}
                            className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs rounded-lg shadow-sm transition-all flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Link2 className="w-3.5 h-3.5" />
                            <span>Connect Domain Now</span>
                          </button>
                        ) : service.status === 'active' ? (
                          <>
                            <button
                              onClick={() => handleLaunchRealPanel(service, 'cpaneld')}
                              disabled={launchingSsoKey === `${service.id}-cpaneld`}
                              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-xs rounded-lg shadow-sm transition-all flex items-center gap-1.5 whitespace-nowrap"
                            >
                              {launchingSsoKey === `${service.id}-cpaneld` ? (
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <ExternalLink className="w-3.5 h-3.5" />
                              )}
                              <span>cPanel Login</span>
                            </button>
                            <button
                              onClick={() => handleLaunchRealPanel(service, 'webmaild')}
                              disabled={launchingSsoKey === `${service.id}-webmaild`}
                              className="px-3 py-1.5 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 font-bold text-xs rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap"
                            >
                              {launchingSsoKey === `${service.id}-webmaild` ? (
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Mail className="w-3.5 h-3.5" />
                              )}
                              <span>Webmail</span>
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setActiveSubView('invoices')}
                            className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-lg whitespace-nowrap"
                          >
                            Complete Payment
                          </button>
                        )}
                      </div>
                    </div>
                  );
                  })}

                  {ssoLaunchBanner && (
                    <div
                      className={`mt-3 rounded-xl p-4 border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        ssoLaunchBanner.type === 'success'
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                          : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="font-extrabold flex items-center gap-1.5">
                          {ssoLaunchBanner.type === 'success' ? (
                            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
                          ) : (
                            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                          )}
                          <span>{ssoLaunchBanner.title}</span>
                        </div>
                        <p className="opacity-90">{ssoLaunchBanner.message}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {ssoLaunchBanner.ssoUrl && (
                          <a
                            href={ssoLaunchBanner.ssoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg shadow-sm flex items-center gap-1.5"
                          >
                            <span>{ssoLaunchBanner.actionLabel || 'Open Panel'}</span>
                          </a>
                        )}
                        <button
                          onClick={() => setSsoLaunchBanner(null)}
                          className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Verified Domains vs Read-Only Payment Pending Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    <Globe className="w-4 h-4 text-cyan-500" />
                    <span>My Domains &amp; Verification Status</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Only verified, paid domains can be connected to hosting or managed in your portfolio.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenDomainHub()}
                  className="px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                >
                  Open Domain Manager
                </button>
              </div>

              {domainInventory.verifiedDomains.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  No verified active domains in your account yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {domainInventory.verifiedDomains.slice(0, 5).map((dom) => (
                    <div
                      key={dom.id}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-extrabold text-sm text-slate-900 dark:text-white">
                            {dom.domain}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                            Active
                          </span>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            dom.nameserverStatus === 'active'
                              ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                              : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                          }`}>
                            {dom.nameserverStatus === 'active' ? 'NS Verified' : 'Pending Nameserver Update'}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                            {dom.freeSslStatus === 'active' ? 'Free AutoSSL Active' : 'AutoSSL Pending DNS'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                          Nameservers: {dom.nameservers.slice(0, 2).join(', ')} • Expires {dom.expiryDate}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenDomainHub(dom.domain)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                      >
                        Manage DNS
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {(domainInventory.pendingPaymentDomains.length > 0 || pendingHostingOrders.length > 0) && (
                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-900 dark:text-amber-200">
                      <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      <span>Payment Pending (Not Active / Not Selectable Until Verified)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSubView('invoices')}
                      className="text-[11px] font-bold text-amber-800 dark:text-amber-300 hover:underline whitespace-nowrap"
                    >
                      View Invoices
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {domainInventory.pendingPaymentDomains.map((pd) => (
                      <div
                        key={pd.domain}
                        className="flex items-center justify-between px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-amber-200/80 dark:border-amber-900 text-xs"
                      >
                        <div className="flex items-center gap-2 font-mono font-bold text-slate-700 dark:text-slate-300">
                          <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          <span>{pd.domain}</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                          pd.paymentStatus === 'failed'
                            ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                            : 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
                        }`}>
                          {pd.status}
                        </span>
                      </div>
                    ))}
                    {pendingHostingOrders.map((ord) => (
                      <div
                        key={ord.id}
                        className="flex items-center justify-between px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-amber-200/80 dark:border-amber-900 text-xs"
                      >
                        <div className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300">
                          <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          <span>Hosting Order #{ord.orderNumber}</span>
                        </div>
                        <span className="px-2 py-0.5 rounded font-bold text-[10px] bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300">
                          Pending Payment
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Two-Column Lower Split (Left: Tickets & News | Right: Register New Domain) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* Left Column: Recent Support Tickets & Recent News */}
              <div className="space-y-6">
                
                {/* Recent Support Tickets */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      Recent Support Tickets
                    </h3>
                    <button
                      onClick={() => setIsSupportDeskModalOpen(true)}
                      className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      View All
                    </button>
                  </div>

                  <div className="space-y-3">
                    {supportTickets.map(ticket => (
                      <div 
                        key={ticket.id}
                        onClick={() => setIsSupportDeskModalOpen(true)}
                        className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors space-y-1"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-extrabold text-slate-800 dark:text-slate-200">
                            #{ticket.ticketNumber} - {ticket.subject}
                          </span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                            {ticket.status}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Last Updated: {ticket.updatedAt}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Recent News & Announcements */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-indigo-500" />
                      <span>Recent News & Announcements</span>
                    </h3>
                    <button
                      onClick={() => onNavigateView ? onNavigateView('blog') : null}
                      className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                    >
                      <span>All News</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="space-y-2.5 divide-y divide-slate-100 dark:divide-slate-800/80">
                    {newsItems.map(item => (
                      <div 
                        key={item.id} 
                        onClick={() => setSelectedNewsArticle(item)}
                        className="pt-2.5 first:pt-0 space-y-1 cursor-pointer group hover:bg-slate-50 dark:hover:bg-slate-800/40 p-2 rounded-xl transition-colors"
                      >
                        <div className="font-extrabold text-xs text-slate-800 dark:text-slate-200 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors flex items-center justify-between">
                          <span>{item.title}</span>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                        <p className="text-[11px] text-slate-500 line-clamp-1">
                          {item.content}
                        </p>
                        <div className="text-[10px] text-slate-400 font-medium">
                          {item.date}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

              </div>

              {/* Right Column: Register a New Domain Hero Card */}
              <div>
                <div className="bg-gradient-to-br from-blue-950 via-slate-900 to-blue-900 rounded-2xl p-6 sm:p-8 text-white shadow-xl space-y-6 relative overflow-hidden">
                  <div className="absolute top-0 right-0 -mt-8 -mr-8 w-40 h-40 bg-blue-500/10 rounded-full blur-2xl pointer-events-none" />
                  
                  <div>
                    <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                      Register a New Domain
                    </h2>
                    <p className="text-xs text-blue-200/80 mt-1">
                      Instantly check global TLD availability with Anycast DNS.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <input
                        type="text"
                        value={domainSearchInput}
                        onChange={(e) => setDomainSearchInput(e.target.value)}
                        placeholder="Find your new domain name"
                        className="w-full px-4 py-3 bg-white text-slate-900 rounded-xl font-semibold text-xs sm:text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-400 shadow-inner"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => {
                          if (domainSearchInput.trim() && onExecuteSearch) {
                            onExecuteSearch(domainSearchInput.trim());
                          } else if (onNavigateView) {
                            onNavigateView('search');
                          }
                        }}
                        className="w-full py-2.5 px-4 rounded-xl border border-blue-400/30 hover:bg-blue-800/40 text-blue-200 font-extrabold text-xs transition-colors text-center"
                      >
                        Transfer
                      </button>
                      <button
                        onClick={() => {
                          if (domainSearchInput.trim() && onExecuteSearch) {
                            onExecuteSearch(domainSearchInput.trim());
                          } else if (onNavigateView) {
                            onNavigateView('search');
                          }
                        }}
                        className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs shadow-lg shadow-blue-600/30 transition-all hover:scale-[1.02] text-center"
                      >
                        Register
                      </button>
                    </div>
                  </div>
                </div>
              </div>

            </div>

          </div>

        </div>
      </>
    )}

      </main>

      {/* ========================================================================= */}
      {/* 3. FLOATING LIVE CHAT BUTTON (Bottom Left matching WHMCS)                  */}
      {/* ========================================================================= */}
      <div className="fixed bottom-6 left-6 z-40">
        <button
          onClick={() => setIsLiveChatOpen(!isLiveChatOpen)}
          className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs rounded-full shadow-2xl flex items-center gap-2 transition-all hover:scale-105 border-2 border-white/20"
        >
          <MessageCircle className="w-4 h-4" />
          <span>Live Chat</span>
        </button>

        {/* Live Chat Window */}
        {isLiveChatOpen && (
          <div className="absolute bottom-14 left-0 w-[calc(100vw-3rem)] max-w-sm sm:w-96 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col z-50 animate-in slide-in-from-bottom-5">
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <div className="font-extrabold text-xs">{siteName} Customer Support</div>
              </div>
              <button 
                onClick={() => setIsLiveChatOpen(false)}
                className="p-1 hover:bg-white/20 rounded-lg text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 h-64 overflow-y-auto space-y-3 text-xs bg-slate-50 dark:bg-slate-950">
              {liveChatMessages.map((msg, idx) => (
                <div 
                  key={idx} 
                  className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div 
                    className={`max-w-[85%] p-3 rounded-xl ${
                      msg.sender === 'user' 
                        ? 'bg-blue-600 text-white rounded-br-none' 
                        : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-bl-none shadow-sm'
                    }`}
                  >
                    {msg.text}
                  </div>
                  <span className="text-[9px] text-slate-400 mt-1 px-1">{msg.time}</span>
                </div>
              ))}
            </div>

            <form onSubmit={handleSendChatMessage} className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Type your message..."
                className="flex-1 px-3 py-2 text-xs bg-slate-100 dark:bg-slate-800 rounded-xl text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <button
                type="submit"
                className="p-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl shadow-sm"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 4. MODALS & SUB-COMPONENTS                                                */}
      {/* ========================================================================= */}

      {/* Update Profile Modal */}
      {isUpdateProfileOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                Update Client Profile
              </h3>
              <button onClick={() => setIsUpdateProfileOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">Full Name</label>
                <input 
                  type="text" 
                  defaultValue={user.fullName} 
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">Email Address</label>
                <input 
                  type="email" 
                  defaultValue={user.email} 
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">Street Address</label>
                <input 
                  type="text" 
                  defaultValue={user.address} 
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">City / Country</label>
                <input 
                  type="text" 
                  defaultValue={`${user.city}, ${user.country}`} 
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setIsUpdateProfileOpen(false)}
                className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  showToastBanner('success', 'Profile information saved successfully.');
                  setIsUpdateProfileOpen(false);
                }}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs rounded-xl shadow-md"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Contact Modal */}
      {isAddContactOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                Add New Contact / Sub-Account
              </h3>
              <button onClick={() => setIsAddContactOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.target as any;
                const newContact = {
                  id: `cnt-${Date.now()}`,
                  name: form.name.value,
                  email: form.email.value,
                  role: form.role.value,
                  phone: form.phone.value
                };
                setContacts(prev => [...prev, newContact]);
                setIsAddContactOpen(false);
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">Contact Name</label>
                <input 
                  required
                  name="name"
                  type="text" 
                  placeholder="e.g. John Doe"
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">Email Address</label>
                <input 
                  required
                  name="email"
                  type="email" 
                  placeholder="john@example.com"
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">Role / Department</label>
                <select 
                  name="role"
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="Billing Contact">Billing Contact</option>
                  <option value="Technical Contact">Technical Contact</option>
                  <option value="Administrative">Administrative</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">Phone Number</label>
                <input 
                  name="phone"
                  type="tel" 
                  placeholder="+233 24 000 0000"
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddContactOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs rounded-xl shadow-md"
                >
                  Create Contact
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DNSCHECK Tool Modal */}
      {isDnsCheckOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-500">
                  <Wifi className="w-5 h-5" />
                </div>
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                  DNSCHECK Anycast Propagation Tool
                </h3>
              </div>
              <button onClick={() => setIsDnsCheckOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={dnsDomainQuery}
                onChange={(e) => setDnsDomainQuery(e.target.value)}
                placeholder="Enter domain (e.g. celoxaghana.online)"
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono font-bold"
              />
              <button
                onClick={handleRunDnsCheck}
                disabled={isDnsLoading}
                className="px-4 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold text-xs rounded-xl shadow-md disabled:opacity-50 flex items-center gap-1.5"
              >
                {isDnsLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : 'Check DNS'}
              </button>
            </div>

            {dnsResults.length > 0 && (
              <div className="space-y-2 max-h-60 overflow-y-auto pt-2 text-xs">
                {dnsResults.map((r, idx) => (
                  <div key={idx} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between font-mono">
                    <div>
                      <span className="font-bold text-cyan-600 dark:text-cyan-400">{r.type}</span>
                      <span className="text-slate-400 mx-2">•</span>
                      <span className="text-slate-700 dark:text-slate-200">{r.value}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-500">
                      {r.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Addons / Upgrades Modal */}
      {isAddonModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Zap className="w-5 h-5 text-amber-500" />
                {addonType === 'ram' ? 'RAM Speed Booster Add-on' : addonType === 'storage' ? 'NVMe Storage Expansion' : 'Cloud Server Cluster'}
              </h3>
              <button onClick={() => setIsAddonModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Instantly allocate additional cloud resources to your active hosting accounts with 0-downtime hot-plugging.
            </p>

            <div className="space-y-2 text-xs">
              <div className="p-3 rounded-xl border border-blue-500 bg-blue-50/50 dark:bg-blue-950/40 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">+2GB Dedicated PHP-FPM RAM</div>
                  <div className="text-[11px] text-slate-400">Hot-plugged to PHP 8.3 container</div>
                </div>
                <div className="font-extrabold text-blue-600">{formatMoney(45)}/mo</div>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 cursor-pointer flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">+50GB Enterprise NVMe Storage</div>
                  <div className="text-[11px] text-slate-400">RAID-10 protected SSD partition</div>
                </div>
                <div className="font-extrabold text-slate-900 dark:text-white">{formatMoney(60)}/mo</div>
              </div>
            </div>

            <button
              onClick={() => {
                showToastBanner('success', 'Addon provisioned successfully! Updated in active cPanel resources.');
                setIsAddonModalOpen(false);
              }}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs rounded-xl shadow-lg"
            >
              Order Addon Now
            </button>
          </div>
        </div>
      )}

      {/* Upgraded Prepaid Bulk Wallet & Add Funds Modal */}
      {isAddFundsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm animate-in fade-in overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
            {/* Header */}
            <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
                  <Wallet className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-black text-base sm:text-lg text-white flex items-center gap-2">
                    <span>Prepaid Bulk Wallet & Add Funds</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                      No Package Required
                    </span>
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Deposit funds now via Paystack or In-Person / City Transfer to pay for any future domains or hosting packages.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsAddFundsOpen(false)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Balance Strip + Mode Switcher */}
            <div className="px-5 sm:px-6 pt-4 pb-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Available Prepaid Wallet Balance
                  </span>
                  <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
                    {formatMoney(walletBalance)}
                    {currency !== 'GHS' && (
                      <span className="text-xs text-slate-400 ml-2">
                        (GH₵ {walletBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })})
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right text-[11px] text-slate-500 dark:text-slate-400">
                  <div>{registeredDomains.length} active domain(s) • {activeServices.length} hosting service(s)</div>
                  <div className="text-emerald-600 dark:text-emerald-400 font-bold">Instant 0-sec wallet checkout</div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setAddFundsTab('online')}
                  className={`py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
                    addFundsTab === 'online'
                      ? 'bg-emerald-600 text-white shadow'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Paystack Deposit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAddFundsTab('in_person')}
                  className={`py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
                    addFundsTab === 'in_person'
                      ? 'bg-indigo-600 text-white shadow'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Map className="w-3.5 h-3.5" />
                  <span>In-Person / City Transfer</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAddFundsTab('ledger')}
                  className={`py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
                    addFundsTab === 'ledger'
                      ? 'bg-slate-800 dark:bg-slate-700 text-white shadow'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  <span>Wallet Ledger ({walletTransactions.length})</span>
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5 text-xs">
              {addFundsTab === 'online' && (
                <>
                  {/* Smart Recommendations Panel */}
                  <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50/60 dark:from-emerald-950/40 dark:to-slate-900 border border-emerald-200 dark:border-emerald-800/60 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-black text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                        <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <span>Smart Recommended Wallet Reserves</span>
                      </div>
                      <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/60 px-2 py-0.5 rounded-full">
                        Tap to Select
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      {registeredDomains.length > 0 || activeServices.length > 0
                        ? `Suggested bulk buffer based on your ${registeredDomains.length} domain(s) and ${activeServices.length} active service(s) — keeps renewals & future orders covered:`
                        : 'Suggested prepaid tiers so you always have credit ready for domains, hosting, and future renewals without buying any package upfront:'}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {[
                        {
                          amount: 200,
                          label: 'Domain Launch Reserve',
                          desc: 'Covers 1 .com/.org registration + DNS protection buffer',
                          badge: 'Starter',
                        },
                        {
                          amount: 650,
                          label: 'Business Pack Float',
                          desc: 'Recommended: covers domain + 1yr Cloud Hosting anytime',
                          badge: 'Recommended',
                        },
                        {
                          amount: 1500,
                          label: 'Multi-Site Bulk Reserve',
                          desc: 'Covers 3+ domains + hosting upgrades & auto-renewals',
                          badge: 'Bulk Saver',
                        },
                        {
                          amount: 5000,
                          label: 'Agency & Enterprise Float',
                          desc: 'High-volume prepaid float for resellers & teams',
                          badge: 'Mass Float',
                        },
                      ].map((rec) => {
                        const selected = walletDepositAmount === rec.amount;
                        return (
                          <button
                            key={rec.amount}
                            type="button"
                            onClick={() => setWalletDepositAmount(rec.amount)}
                            className={`p-3 rounded-xl text-left border transition-all ${
                              selected
                                ? 'bg-emerald-600 text-white border-emerald-500 shadow-md'
                                : 'bg-white dark:bg-slate-900/90 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className={`font-black text-sm font-mono ${selected ? 'text-white' : 'text-emerald-600 dark:text-emerald-400'}`}>
                                GH₵ {rec.amount.toLocaleString()}
                              </span>
                              <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                selected
                                  ? 'bg-white/20 text-white'
                                  : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                              }`}>
                                {rec.badge}
                              </span>
                            </div>
                            <div className={`font-extrabold mt-1 ${selected ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                              {rec.label}
                            </div>
                            <div className={`text-[10px] mt-0.5 leading-snug ${selected ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'}`}>
                              {rec.desc}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Quick Presets + Custom Any-Amount Input */}
                  <div className="space-y-2">
                    <label className="font-bold text-slate-700 dark:text-slate-300 block">
                      Quick Presets & Custom Deposit Amount (GH₵)
                    </label>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {[100, 250, 500, 1000, 2500, 5000].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setWalletDepositAmount(amt)}
                          className={`py-2 rounded-xl border text-xs font-extrabold transition-all ${
                            walletDepositAmount === amt
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow'
                              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          GH₵ {amt.toLocaleString()}
                        </button>
                      ))}
                    </div>
                    <div className="relative">
                      <span className="absolute left-3.5 top-2.5 font-black text-slate-500">GH₵</span>
                      <input
                        type="number"
                        min={10}
                        step="1"
                        value={walletDepositAmount}
                        onChange={(e) => setWalletDepositAmount(Math.max(1, Number(e.target.value) || 0))}
                        className="w-full pl-12 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-black font-mono text-slate-900 dark:text-white"
                        placeholder="Enter any bulk deposit amount..."
                      />
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Supports MTN Mobile Money, Telecel Cash, AT Money, Visa & Mastercard via live Paystack Gateway.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={walletDepositAmount < 10}
                    onClick={() => {
                      setWalletOrderId(`WAL-${Date.now().toString().slice(-6)}`);
                      setIsWalletPaystackModalOpen(true);
                    }}
                    className="w-full py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 text-white font-black text-xs sm:text-sm rounded-2xl shadow-lg flex items-center justify-center gap-2 transition-all hover:scale-[1.01]"
                  >
                    <Zap className="w-4 h-4 fill-current text-amber-300" />
                    <span>Deposit GH₵ {walletDepositAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })} into Prepaid Wallet via Paystack</span>
                  </button>
                </>
              )}

              {addFundsTab === 'in_person' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/60 space-y-1.5">
                    <div className="font-black text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                      <span>Log In-Person Cash / Cross-City / Direct Bank or MoMo Deposit</span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      Paid cash in person, sent funds from another city, or transferred directly to the business owner? Record the exact amount below so our finance desk confirms and reflects it directly in your wallet balance.
                    </p>
                  </div>

                  {offlineSubmitMessage && (
                    <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 font-bold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{offlineSubmitMessage}</span>
                    </div>
                  )}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const amt = Number(walletDepositAmount) || 0;
                      if (amt < 10) return;
                      const finalCity = offlineCity === 'Other' ? (offlineCustomCity.trim() || 'Other City') : offlineCity;
                      const created = systemDatabase.submitOfflineWalletDeposit({
                        userId: user.id,
                        userEmail: user.email,
                        userName: user.fullName,
                        amountGhs: amt,
                        paymentChannel: offlineChannel,
                        cityOrBranch: finalCity,
                        reference: offlineReference.trim() || undefined,
                        note: offlineNote.trim() || undefined,
                      });
                      setOfflineReference('');
                      setOfflineNote('');
                      setOfflineSubmitMessage(
                        `Submitted GH₵ ${amt.toFixed(2)} (${offlineChannel} • ${finalCity}) [Ref: ${created.reference}]. Status: Pending Owner Verification.`
                      );
                      showToastBanner('info', `Recorded in-person / city deposit of GH₵ ${amt.toFixed(2)} (${finalCity}) for verification.`);
                    }}
                    className="space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Amount Sent (GH₵)</label>
                        <input
                          type="number"
                          required
                          min={10}
                          step="0.01"
                          value={walletDepositAmount}
                          onChange={(e) => setWalletDepositAmount(Math.max(1, Number(e.target.value) || 0))}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-black font-mono"
                        />
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Payment Channel</label>
                        <select
                          value={offlineChannel}
                          onChange={(e) => setOfflineChannel(e.target.value as any)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                        >
                          <option value="In-Person Cash">In-Person Cash to Owner / Agent</option>
                          <option value="Direct MoMo Transfer">Direct Mobile Money Transfer</option>
                          <option value="Direct Bank Transfer">Direct Bank Deposit / Transfer</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">City / Office Location</label>
                        <select
                          value={offlineCity}
                          onChange={(e) => setOfflineCity(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                        >
                          {['Accra', 'Kumasi', 'Takoradi', 'Tamale', 'Tema', 'Cape Coast', 'Sunyani', 'Ho', 'Koforidua', 'Other'].map((city) => (
                            <option key={city} value={city}>{city}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                          {offlineCity === 'Other' ? 'Specify City / Country' : 'Receipt / Transaction Reference (Optional)'}
                        </label>
                        {offlineCity === 'Other' ? (
                          <input
                            type="text"
                            required
                            value={offlineCustomCity}
                            onChange={(e) => setOfflineCustomCity(e.target.value)}
                            placeholder="e.g. Techiman, London, Diaspora"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                          />
                        ) : (
                          <input
                            type="text"
                            value={offlineReference}
                            onChange={(e) => setOfflineReference(e.target.value)}
                            placeholder="e.g. Receipt # / MoMo TxID"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                          />
                        )}
                      </div>
                    </div>

                    {offlineCity === 'Other' && (
                      <div>
                        <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Receipt / Transaction Reference (Optional)</label>
                        <input
                          type="text"
                          value={offlineReference}
                          onChange={(e) => setOfflineReference(e.target.value)}
                          placeholder="e.g. Receipt # / MoMo TxID"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                        />
                      </div>
                    )}

                    <div>
                      <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Notes for Business Owner (Optional)</label>
                      <input
                        type="text"
                        value={offlineNote}
                        onChange={(e) => setOfflineNote(e.target.value)}
                        placeholder="e.g. Paid cash at Kumasi office for future domain & hosting purchases"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all"
                    >
                      <Send className="w-4 h-4" />
                      <span>Record Bulk / In-Person Payment for Wallet Credit</span>
                    </button>
                  </form>
                </div>
              )}

              {addFundsTab === 'ledger' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-black text-slate-800 dark:text-white flex items-center gap-1.5">
                      <History className="w-4 h-4 text-emerald-500" />
                      <span>Prepaid Wallet Transaction History</span>
                    </h4>
                    <span className="text-[11px] text-slate-400 font-bold">
                      {walletTransactions.length} transaction(s)
                    </span>
                  </div>

                  {walletTransactions.length === 0 ? (
                    <div className="py-10 text-center text-slate-400 space-y-2 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                      <Wallet className="w-8 h-8 mx-auto opacity-60" />
                      <div className="font-bold">No wallet transactions recorded yet</div>
                      <p className="text-[11px] max-w-xs mx-auto">
                        Make a prepaid bulk deposit via Paystack or log an in-person / city transfer to fund future purchases.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {walletTransactions.map((tx) => {
                        const isCredit = tx.type === 'credit';
                        const status = tx.status || 'completed';
                        return (
                          <div
                            key={tx.id}
                            className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                  isCredit
                                    ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300'
                                }`}>
                                  {isCredit ? 'Deposit Credit' : 'Package Debit'}
                                </span>
                                <span className="font-extrabold text-slate-900 dark:text-white">{tx.description}</span>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                  status === 'completed'
                                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                    : status === 'pending_approval'
                                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                    : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                }`}>
                                  {status.replace('_', ' ')}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                                Ref: {tx.reference} • {tx.paymentChannel || 'Paystack'}
                                {tx.cityOrBranch ? ` • ${tx.cityOrBranch}` : ''} • {new Date(tx.date).toLocaleString()}
                              </div>
                              {tx.note && (
                                <div className="text-[11px] text-slate-600 dark:text-slate-300 italic">
                                  Note: {tx.note}
                                </div>
                              )}
                            </div>

                            <div className="text-right shrink-0">
                              <div className={`text-sm font-black font-mono ${
                                isCredit ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                              }`}>
                                {isCredit ? '+' : '-'}GH₵ {(tx.amountGhs ?? tx.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                              </div>
                              <div className="text-[10px] text-slate-400 font-mono">
                                Bal: GH₵ {(tx.balanceAfter || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Support Desk Modal */}
      {isSupportDeskModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-sm animate-in fade-in overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-5xl p-6 shadow-2xl space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                {siteLogoUrl ? (
                  <div className="h-10 px-2 bg-slate-900/10 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-center overflow-hidden shadow-sm">
                    <img src={siteLogoUrl} alt={siteName} className="h-7 w-auto object-contain max-w-[130px]" />
                  </div>
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
                    <Globe className="w-5 h-5" />
                  </div>
                )}
                <div>
                  <h2 className="text-lg font-black text-slate-900 dark:text-white">
                    {siteName} Support & Help Desk
                  </h2>
                  <p className="text-xs text-slate-400">
                    Client #{user.clientNumber} • {user.email}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setIsSupportDeskModalOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <CustomerSupportDesk
              userEmail={user.email}
              userName={user.fullName}
              registeredDomains={registeredDomains}
              onClose={() => setIsSupportDeskModalOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Paystack Checkout Modal for Invoices */}
      {isPayInvoiceModalOpen && selectedInvoice && (
        <PaystackCheckoutModal
          isOpen={isPayInvoiceModalOpen}
          onClose={() => setIsPayInvoiceModalOpen(false)}
          amount={selectedInvoice.total}
          amountGhs={selectedInvoice.total}
          customerEmail={user.email}
          customerName={user.fullName}
          description={`Invoice #${selectedInvoice.invoiceNumber} Payment`}
          itemDescription={`Invoice #${selectedInvoice.invoiceNumber} Payment`}
          onSuccess={handleInvoicePaidSuccess}
          currency={currency}
          orderId={selectedInvoice.invoiceNumber}
          invoiceNumber={selectedInvoice.invoiceNumber}
          />
      )}

      {/* Paystack Checkout Modal for Wallet Add Funds */}
      {isWalletPaystackModalOpen && (
        <PaystackCheckoutModal
          isOpen={isWalletPaystackModalOpen}
          onClose={() => setIsWalletPaystackModalOpen(false)}
          amount={walletDepositAmount}
          amountGhs={walletDepositAmount}
          customerEmail={user.email}
          customerName={user.fullName}
          purpose="wallet_deposit"
          nonRefundableNotice={true}
          description={`Prepaid Bulk Wallet Deposit of GH₵ ${walletDepositAmount}`}
          itemDescription={`Prepaid Bulk Wallet Deposit of GH₵ ${walletDepositAmount}`}
          onSuccess={(ref, verifiedPayment?: VerifiedPaystackResult) => {
            const depositGhs = verifiedPayment?.amountGhs && verifiedPayment.amountGhs > 0
              ? verifiedPayment.amountGhs
              : Number(walletDepositAmount) || 0;
            const depositUsd = verifiedPayment?.amountUsd && verifiedPayment.amountUsd > 0
              ? verifiedPayment.amountUsd
              : Number((depositGhs / (CURRENCY_RATES.GHS?.rate || 15.5)).toFixed(2));
            if (depositGhs <= 0) {
              showToastBanner('error', 'Unable to verify deposit amount from Paystack.');
              return;
            }
            systemDatabase.topUpUserWallet(user.id, depositGhs, depositUsd, {
              paymentChannel: verifiedPayment?.channel ? `Paystack (${verifiedPayment.channel})` : 'Paystack',
              reference: ref,
              description: `Prepaid Bulk Wallet Deposit via Paystack (${walletOrderId})`,
            });
            setIsWalletPaystackModalOpen(false);
            setIsAddFundsOpen(false);
            showToastBanner('success', `Payment Verified & Confirmed! GH₵ ${depositGhs.toFixed(2)} credited to your prepaid wallet (Ref: ${ref}).`);
          }}
          currency="GHS"
          orderId={walletOrderId}
          paystackConfig={systemDatabase.getPaymentSettings().paystack}
        />
      )}

      {/* News / Announcement Story Reader Modal */}
      {selectedNewsArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-lg p-6 shadow-2xl space-y-4 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase text-indigo-500 tracking-wider">Official Announcement</span>
                  <div className="text-[11px] text-slate-400 font-medium">{selectedNewsArticle.date}</div>
                </div>
              </div>
              <button
                onClick={() => setSelectedNewsArticle(null)}
                className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <h3 className="text-base font-black text-slate-900 dark:text-white leading-snug">
                {selectedNewsArticle.title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {selectedNewsArticle.content}
              </p>
              <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-100 dark:border-slate-700/60 text-xs text-slate-500 dark:text-slate-400">
                For detailed status logs, incident response reports, and maintenance schedules, visit our centralized knowledgebase and network status board.
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => {
                  setSelectedNewsArticle(null);
                  if (onNavigateView) onNavigateView('blog');
                }}
                className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1.5"
              >
                <span>Read more posts on Blog</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => setSelectedNewsArticle(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INBOUND DOMAIN TRANSFER MODAL */}
      <DomainTransferModal
        isOpen={isTransferModalOpen}
        onClose={() => setIsTransferModalOpen(false)}
        currency={currency}
        onTransferSuccess={() => {
          setActiveSubView('transfers');
        }}
      />

      {/* CONNECT DOMAIN TO PENDING HOSTING MODAL */}
      <ConnectHostingDomainModal
        isOpen={Boolean(connectDomainTarget)}
        service={connectDomainTarget}
        paymentSubmissions={paymentSubmissions}
        onClose={() => setConnectDomainTarget(null)}
        onConnected={(updatedSvc, msg) => {
          showToastBanner('success', `${updatedSvc.domain}: ${msg}`);
        }}
        onBuyNewDomain={() => onNavigateView && onNavigateView('search')}
      />

    </div>
  );
};
