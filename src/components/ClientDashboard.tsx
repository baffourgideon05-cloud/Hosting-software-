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
  Smartphone
} from 'lucide-react';
import { 
  RegisteredDomain, 
  Currency, 
  Invoice, 
  SupportTicket, 
  HostingService 
} from '../types';
import { systemDatabase } from '../services/systemDatabase';
import { serviceLifecycleEngine } from '../services/serviceLifecycleEngine';
import { MOCK_INVOICES, MOCK_HOSTING_SERVICES, MOCK_SUPPORT_TICKETS, DEFAULT_CUSTOMER_WALLET } from '../data/mockCustomerServices';
import { PaystackCheckoutModal } from './PaystackCheckoutModal';
import { CustomerSupportDesk } from './support/CustomerSupportDesk';
import { MyProductsAndServicesView } from './MyProductsAndServicesView';
import { MyInvoicesView } from './MyInvoicesView';
import { CpanelDashboardView } from './cpanel/CpanelDashboardView';
import { ClientInboundTransfersView } from './ClientInboundTransfersView';
import { DomainTransferModal } from './DomainTransferModal';
import { SmartDropdown } from './SmartDropdown';
import { SecurityCenter } from './SecurityCenter';
import { CustomerSecurityCenter } from './CustomerSecurityCenter';
import { ClientNotificationVault } from './ClientNotificationVault';

interface ClientDashboardProps {
  registeredDomains: RegisteredDomain[];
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
  const user = currentDbUser ? {
    id: currentDbUser.id || '512',
    clientNumber: '512',
    fullName: currentDbUser.fullName || 'Gideon Baffour',
    email: currentDbUser.email || 'baffourgideon05@gmail.com',
    role: currentDbUser.role || 'client',
    address: 'Fuchsia pink ave',
    city: 'Achimota, Accra, 233',
    country: 'Ghana',
    phone: '+233 24 123 4567',
    accountStatus: currentDbUser.accountStatus || 'active',
  } : {
    id: '512',
    clientNumber: '512',
    fullName: 'Gideon Baffour',
    email: 'baffourgideon05@gmail.com',
    role: 'client',
    address: 'Fuchsia pink ave',
    city: 'Achimota, Accra, 233',
    country: 'Ghana',
    phone: '+233 24 123 4567',
    accountStatus: 'active',
  };

  const siteLogoUrl = currentSettings.general?.logoUrl;
  const siteName = currentSettings.general?.siteName || 'Celoxa Ghana';

  // State Management
  const [activeSubView, setActiveSubView] = useState<'dashboard' | 'services' | 'invoices' | 'cpanel' | 'transfers' | 'security' | 'notifications'>(
    initialTab === 'services' || initialTab === 'invoices' || initialTab === 'transfers' || initialTab === 'security' ? initialTab : 'dashboard'
  );
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [selectedCpanelService, setSelectedCpanelService] = useState<HostingService | null>(null);
  const [activeMenuDropdown, setActiveMenuDropdown] = useState<string | null>(null);
  const [showOverdueAlert, setShowOverdueAlert] = useState(true);
  const [domainSearchInput, setDomainSearchInput] = useState('');
  
  // Data States
  const [invoices, setInvoices] = useState<Invoice[]>(MOCK_INVOICES);
  const [hostingServices, setHostingServices] = useState<HostingService[]>(() => serviceLifecycleEngine.getServicesForUser(user.email));
  const [selectedNewsArticle, setSelectedNewsArticle] = useState<{ id: string; title: string; date: string; content: string } | null>(null);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>(() => {
    const all = systemDatabase.getSupportTickets();
    const em = user.email.toLowerCase().trim();
    return all.filter((t) => (em && t.customerEmail?.toLowerCase().trim() === em) || (t.userId && t.userId === user.id));
  });

  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [walletBalance, setWalletBalance] = useState<number>(DEFAULT_CUSTOMER_WALLET.balance);

  // Modals
  const [isUpdateProfileOpen, setIsUpdateProfileOpen] = useState(false);
  const [isAddContactOpen, setIsAddContactOpen] = useState(false);
  const [isPayInvoiceModalOpen, setIsPayInvoiceModalOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [isAddFundsOpen, setIsAddFundsOpen] = useState(false);
  const [walletDepositAmount, setWalletDepositAmount] = useState<number>(100);
  const [isWalletPaystackModalOpen, setIsWalletPaystackModalOpen] = useState(false);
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

  // Sync Support Tickets in real-time
  useEffect(() => {
    const syncTickets = () => {
      const all = systemDatabase.getSupportTickets();
      const em = user.email.toLowerCase().trim();
      const userTickets = all.filter((t) => (em && t.customerEmail?.toLowerCase().trim() === em) || (t.userId && t.userId === user.id));
      setSupportTickets(userTickets);
    };
    syncTickets();
    const unsub = systemDatabase.subscribe(syncTickets);
    return () => unsub();
  }, [user.email, user.id]);

  // Currency helper
  const formatMoney = (amountGhs: number) => {
    if (currency === 'EUR') {
      return `€${(amountGhs / 16.5).toFixed(2)}`;
    }
    if (currency === 'USD') {
      return `$${(amountGhs / 15.5).toFixed(2)}`;
    }
    if (currency === 'GBP') {
      return `£${(amountGhs / 19.5).toFixed(2)}`;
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
  const expiringSoonServices = hostingServices.filter(s => s.isExpiringSoon && s.status === 'active');
  const suspendedServices = hostingServices.filter(s => s.status === 'suspended');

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

  // DNS Check simulator
  const handleRunDnsCheck = () => {
    if (!dnsDomainQuery.trim()) return;
    setIsDnsLoading(true);
    setTimeout(() => {
      setDnsResults([
        { record: dnsDomainQuery, type: 'A', value: '198.51.100.42', status: 'Propagated' },
        { record: `www.${dnsDomainQuery}`, type: 'CNAME', value: dnsDomainQuery, status: 'Propagated' },
        { record: dnsDomainQuery, type: 'NS', value: 'ns1.celoxaghana.online', status: 'Authoritative' },
        { record: dnsDomainQuery, type: 'NS', value: 'ns2.celoxaghana.online', status: 'Authoritative' },
        { record: dnsDomainQuery, type: 'MX', value: '10 mail.celoxaghana.online', status: 'Active' },
        { record: dnsDomainQuery, type: 'TXT', value: 'v=spf1 include:_spf.celoxaghana.online ~all', status: 'Valid' }
      ]);
      setIsDnsLoading(false);
    }, 600);
  };

  // Pay invoice handler
  const handlePayInvoice = (inv: Invoice) => {
    setSelectedInvoice(inv);
    setIsPayInvoiceModalOpen(true);
  };

  const handleInvoicePaidSuccess = () => {
    if (selectedInvoice) {
      setInvoices(prev => prev.map(inv => inv.id === selectedInvoice.id ? { ...inv, status: 'paid', paidDate: new Date().toISOString() } : inv));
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
          text: `Thank you for your message! A ${siteName} hosting specialist is reviewing your account (#512) and will assist you immediately.`,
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
                    }
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 flex items-center gap-2.5 transition-colors"
                >
                  <CreditCard className="w-4 h-4 text-slate-400" />
                  <span>Mass Payment</span>
                </button>
                <button
                  onClick={() => {
                    setActiveMenuDropdown(null);
                    setIsAddFundsOpen(true);
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-600 flex items-center gap-2.5 transition-colors"
                >
                  <Wallet className="w-4 h-4 text-slate-400" />
                  <span>Add Funds</span>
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
        ) : activeSubView === 'cpanel' && selectedCpanelService ? (
          <CpanelDashboardView
            service={selectedCpanelService}
            onBack={() => {
              setSelectedCpanelService(null);
              setActiveSubView('dashboard');
            }}
          />
        ) : activeSubView === 'services' ? (
          <MyProductsAndServicesView
            hostingServices={hostingServices}
            currency={currency}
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
            onManageCpanel={(service) => {
              setSelectedCpanelService(service);
              setActiveSubView('cpanel');
            }}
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
                  {hostingServices.map(service => (
                    <div 
                      key={service.id}
                      className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                            {service.status}
                          </span>
                          <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
                            {service.name}
                          </h4>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-3">
                          <span>Domain: <strong>{service.domain}</strong></span>
                          <span>IP: <code>{service.ipAddress}</code></span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            setSelectedCpanelService(service);
                            setActiveSubView('cpanel');
                          }}
                          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg shadow-sm transition-all"
                        >
                          cPanel Login
                        </button>
                        <button
                          onClick={() => {
                            setSelectedCpanelService(service);
                            setActiveSubView('cpanel');
                          }}
                          className="px-3 py-1.5 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold text-xs rounded-lg transition-colors"
                        >
                          Webmail
                        </button>
                      </div>
                    </div>
                  ))}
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
                  alert('Profile information saved successfully.');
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
                alert('Addon provisioned successfully! Updated in active cPanel resources.');
                setIsAddonModalOpen(false);
              }}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs rounded-xl shadow-lg"
            >
              Order Addon Now
            </button>
          </div>
        </div>
      )}

      {/* Add Funds / Wallet Modal with Real Paystack Integration */}
      {isAddFundsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Wallet className="w-5 h-5 text-emerald-500" />
                Add Funds to Account Wallet
              </h3>
              <button onClick={() => setIsAddFundsOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs">
              <div className="text-emerald-700 dark:text-emerald-300 font-semibold">Current Wallet Balance</div>
              <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                {formatMoney(walletBalance)}
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">Deposit Amount (GH₵)</label>
                <div className="flex items-center gap-2 mt-1">
                  {[50, 100, 200, 500].map(amt => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setWalletDepositAmount(amt)}
                      className={`flex-1 py-1.5 rounded-lg border text-xs font-bold transition-all ${
                        walletDepositAmount === amt 
                          ? 'bg-emerald-600 text-white border-emerald-600' 
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      GH₵ {amt}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min={10}
                  value={walletDepositAmount}
                  onChange={(e) => setWalletDepositAmount(Math.max(1, Number(e.target.value) || 0))}
                  className="w-full mt-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-bold"
                  placeholder="Or enter custom amount..."
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">Live Payment Gateway</label>
                <div className="mt-1 p-3 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-950/30 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-emerald-600" />
                    <span className="font-bold text-xs text-slate-900 dark:text-white">Paystack Gateway Active</span>
                  </div>
                  <span className="text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900 px-2 py-0.5 rounded-full">
                    Instant Credit
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Supports MTN Mobile Money, Telecel Cash, AT Money, Visa & Mastercard.</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsWalletPaystackModalOpen(true);
              }}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all hover:scale-[1.01]"
            >
              <Zap className="w-4 h-4 fill-current text-amber-300" />
              <span>Deposit GH₵ {walletDepositAmount} via Paystack</span>
            </button>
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
          description={`Wallet Deposit of GH₵ ${walletDepositAmount}`}
          itemDescription={`Wallet Deposit of GH₵ ${walletDepositAmount}`}
          onSuccess={(ref) => {
            const depositGhs = Number(walletDepositAmount) || 100;
            const depositUsd = Number((depositGhs / 15.5).toFixed(2));
            systemDatabase.topUpUserWallet(user.id, depositGhs, depositUsd);
            setWalletBalance(prev => prev + depositGhs);
            setIsWalletPaystackModalOpen(false);
            setIsAddFundsOpen(false);
            alert(`Payment Confirmed! GH₵ ${depositGhs.toFixed(2)} deposited into your wallet via Paystack (Ref: ${ref}).`);
          }}
          currency="GHS"
          orderId={`WAL-${Date.now().toString().slice(-6)}`}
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

    </div>
  );
};
