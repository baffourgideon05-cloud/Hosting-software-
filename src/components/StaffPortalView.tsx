import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  ShieldAlert,
  User, 
  Users, 
  Server, 
  Globe, 
  CreditCard, 
  FileText, 
  Activity, 
  Lock, 
  CheckCircle2, 
  AlertTriangle, 
  Search, 
  Clock, 
  RefreshCw, 
  Eye, 
  Key, 
  Building2, 
  Smartphone, 
  LogOut,
  Sliders,
  Filter,
  Check,
  XCircle,
  HelpCircle,
  LifeBuoy,
  Send,
  MessageSquare,
  Paperclip,
  Tag,
  ChevronRight,
  AlertCircle,
  ShoppingBag,
  Mail,
  Database,
  FolderArchive,
  Image as ImageIcon,
  Coins,
  Sparkles,
  Copy,
  Download
} from 'lucide-react';
import { systemDatabase, SystemUser } from '../services/systemDatabase';
import { ModulePermissions, PlatformRole, PaymentMethodSettings, PaymentSubmission, Currency, SupportTicket } from '../types';
import { AdminPaymentSettings } from './AdminPaymentSettings';
import { AdminOrderOnBehalfModal } from './AdminOrderOnBehalfModal';
import { AdminEmailTemplatesManager } from './AdminEmailTemplatesManager';
import { AdminSupportDeskHub } from './support/AdminSupportDeskHub';
import { DatabaseBackupRestoreHub } from './DatabaseBackupRestoreHub';
import { WebsiteBackupManagerHub } from './WebsiteBackupManagerHub';
import { AdminClientNameserversHub } from './AdminClientNameserversHub';
import { AdminDomainInfrastructureHub } from './AdminDomainInfrastructureHub';
import { AdminTldPricingManager } from './AdminTldPricingManager';
import { AdminMenuManagerHub } from './AdminMenuManagerHub';
import { AdminWhmCpanelApiHub } from './AdminWhmCpanelApiHub';
import { AdminSecurityCommandCenter } from './AdminSecurityCommandCenter';
import { AdminHomepageMediaManager } from './AdminHomepageMediaManager';
import { HomepageImageCustomizerModal } from './HomepageImageCustomizerModal';
import { AdminSystemUpdateCenter } from './AdminSystemUpdateCenter';
import { StaffSecurityProfileView } from './StaffSecurityProfileView';
import { SeoSystemDashboard } from './SeoSystemDashboard';
import { homepageMediaService } from '../services/homepageMediaService';
import { DEFAULT_PAYMENT_SETTINGS } from '../data/paymentSettings';
import { MOCK_SUPPORT_TICKETS, CANNED_RESPONSE_TEMPLATES } from '../data/mockCustomerServices';

interface StaffPortalViewProps {
  currentUser: SystemUser;
  onNavigateToView?: (view: string) => void;
  onTriggerImpersonation?: (customerName: string, customerEmail: string) => void;
  paymentSettings?: PaymentMethodSettings;
  onUpdatePaymentSettings?: (newSettings: PaymentMethodSettings) => void;
  paymentSubmissions?: PaymentSubmission[];
  onApproveSubmission?: (submissionId: string) => void;
  onRejectSubmission?: (submissionId: string) => void;
  currency?: Currency;
}

export const StaffPortalView: React.FC<StaffPortalViewProps> = ({
  currentUser,
  onNavigateToView,
  onTriggerImpersonation,
  paymentSettings = DEFAULT_PAYMENT_SETTINGS,
  onUpdatePaymentSettings = () => {},
  paymentSubmissions = [],
  onApproveSubmission = () => {},
  onRejectSubmission = () => {},
  currency = 'GHS',
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'domain_infrastructure' | 'domain_tlds' | 'customers' | 'services' | 'billing' | 'tickets' | 'nameservers' | 'emails' | 'audit' | 'database' | 'website_backups' | 'menus' | 'whm_cpanel_api' | 'homepage_media' | 'system_updates' | 'profile' | 'security_center' | 'seo_system'>('overview');
  const [isMediaModalOpen, setIsMediaModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showOrderOnBehalfModal, setShowOrderOnBehalfModal] = useState(false);
  const [walletCreditTarget, setWalletCreditTarget] = useState<SystemUser | null>(null);
  const [staffCreditAmount, setStaffCreditAmount] = useState<number>(250);
  const [staffCreditChannel, setStaffCreditChannel] = useState<'In-Person Cash' | 'Direct MoMo Transfer' | 'Direct Bank Transfer' | 'Admin Credit'>('In-Person Cash');
  const [staffCreditCity, setStaffCreditCity] = useState<string>('Accra');
  const [staffCreditNote, setStaffCreditNote] = useState<string>('');

  // Support Tickets State
  const [staffTickets, setStaffTickets] = useState<SupportTicket[]>(MOCK_SUPPORT_TICKETS);
  const [selectedTicketId, setSelectedTicketId] = useState<string>(MOCK_SUPPORT_TICKETS[0]?.id || '');
  const [ticketReplyText, setTicketReplyText] = useState('');
  const [ticketIsInternal, setTicketIsInternal] = useState(false);
  const [ticketQueue, setTicketQueue] = useState<'all' | 'unassigned' | 'assigned_to_me' | 'open' | 'closed'>('all');
  const [ticketDeptFilter, setTicketDeptFilter] = useState('all');

  const selectedTicket = staffTickets.find(t => t.id === selectedTicketId) || staffTickets[0];

  const handleSendStaffReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketReplyText.trim() || !selectedTicket) return;

    const newMsg = {
      id: `msg-${Date.now()}`,
      senderName: currentUser.fullName,
      senderEmail: currentUser.email,
      isStaff: true,
      isInternalNote: ticketIsInternal,
      content: ticketReplyText.trim(),
      timestamp: new Date().toLocaleString(),
    };

    setStaffTickets(prev => prev.map(t => {
      if (t.id === selectedTicket.id) {
        return {
          ...t,
          status: ticketIsInternal ? t.status : 'answered',
          updatedAt: new Date().toLocaleString(),
          messages: [...t.messages, newMsg],
        };
      }
      return t;
    }));

    setTicketReplyText('');
    setStatusMessage({
      type: 'success',
      text: ticketIsInternal ? 'Internal staff note added to ticket' : 'Public reply sent to customer',
    });
  };

  const handleUpdateTicketStatus = (ticketId: string, status: any) => {
    setStaffTickets(prev => prev.map(t => t.id === ticketId ? { ...t, status, updatedAt: new Date().toLocaleString() } : t));
    setStatusMessage({ type: 'success', text: `Ticket status updated to ${status}` });
  };

  const handleAssignToMe = (ticketId: string) => {
    setStaffTickets(prev => prev.map(t => t.id === ticketId ? { ...t, assignedAgent: `${currentUser.fullName} (${currentUser.staffTitle || 'Engineer'})` } : t));
    setStatusMessage({ type: 'success', text: 'Ticket assigned to your queue' });
  };

  const permissions: ModulePermissions = currentUser.permissions || {
    customers: { view: true, create: false, edit: true, suspend: false, delete: false },
    domains: { view: true, register: true, transfer: true, editDns: true, delete: false },
    hosting: { view: true, provision: true, suspend: true, unsuspend: true, terminate: false },
    billing: { viewInvoices: true, createInvoice: false, refundPayment: false, managePaymentSettings: false },
    servers: { view: true, manage: false, restart: false },
    staff: { view: false, create: false, edit: false, suspend: false, manageRoles: false },
    systemSettings: { view: false, edit: false },
    auditLogs: { view: true, export: false },
  };

  const [users, setUsers] = useState<SystemUser[]>(() => systemDatabase.getUsers());
  useEffect(() => {
    const unsub = systemDatabase.subscribe((state) => {
      setUsers(state.users || []);
    });
    return () => unsub();
  }, []);

  const clientUsers = users.filter(u => 
    u.role === 'client' || 
    u.role === 'customer' || 
    u.role === 'reseller' || 
    u.platformRole === 'client' || 
    (!['super_admin', 'admin', 'administrator', 'staff'].includes(u.role) && 
     u.platformRole !== 'super_admin' && u.platformRole !== 'administrator' && u.platformRole !== 'staff')
  );
  const auditLogs = systemDatabase.getAuditLogs();
  const provisionAccounts = systemDatabase.getProvisionedAccounts();
  const activeSessions = systemDatabase.getUserSessions(currentUser.id);
  const loginActivity = systemDatabase.getLoginActivityRecords(currentUser.id);

  const filteredClients = clientUsers.filter(u => 
    u.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (u.companyName && u.companyName.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const handleLogout = () => {
    systemDatabase.logoutUser();
    if (onNavigateToView) onNavigateToView('home');
  };

  const handleCopyAllEmails = () => {
    const emails = clientUsers.map(u => u.email).filter(Boolean).join(', ');
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(emails);
      setStatusMessage({ type: 'success', text: `Successfully copied ${clientUsers.length} customer emails to clipboard!` });
    }
  };

  const handleCopySingleEmail = (email: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(email);
      setStatusMessage({ type: 'success', text: `Copied ${email} to clipboard!` });
    }
  };

  const handleExportCsv = () => {
    const headers = 'ID,Full Name,Email,Auth Provider,Role,Account Status,Created At,Wallet Balance GHS,Wallet Balance USD\n';
    const rows = clientUsers.map(u => 
      `"${u.id}","${(u.fullName || '').replace(/"/g, '""')}","${u.email}","${u.authProvider || 'email'}","${u.role}","${u.accountStatus || 'active'}","${u.createdAt || ''}","${u.walletBalanceGhs || 0}","${u.walletBalanceUsd || 0}"`
    ).join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `celoxa_customers_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setStatusMessage({ type: 'success', text: `Exported ${clientUsers.length} customer records to CSV!` });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans p-4 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Top Header Banner */}
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-slate-800 rounded-3xl p-6 lg:p-8 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-600/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none" />
          
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
            <div className="flex items-center gap-4">
              <img 
                src={currentUser.avatarUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(currentUser.fullName || currentUser.email)}`} 
                alt={currentUser.fullName} 
                className="w-16 h-16 rounded-2xl object-cover ring-4 ring-indigo-500/30 border border-indigo-400/30 shadow-xl"
              />
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-black uppercase tracking-wider rounded-full flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
                    Celoxa Staff Member
                  </span>
                  <span className="px-2.5 py-0.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[11px] font-bold rounded-md">
                    {currentUser.department || 'Technical Operations'}
                  </span>
                </div>
                <h1 className="text-2xl lg:text-3xl font-black text-white tracking-tight mt-1">
                  {currentUser.fullName}
                </h1>
                <p className="text-xs text-slate-400 flex items-center gap-2 mt-0.5">
                  <span>{currentUser.staffTitle || 'Support Lead'}</span>
                  <span>•</span>
                  <span>{currentUser.email}</span>
                  <span>•</span>
                  <span className="text-slate-500">ID: {currentUser.id}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto">
              <button
                onClick={() => setShowOrderOnBehalfModal(true)}
                className="px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-black rounded-xl shadow-lg shadow-indigo-600/25 border border-indigo-400/30 transition-all flex items-center gap-2"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>+ Order On Behalf</span>
              </button>

              {onNavigateToView && (
                <button 
                  onClick={() => onNavigateToView('home')}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 transition-all"
                >
                  Public Website
                </button>
              )}
              <button 
                onClick={handleLogout}
                className="px-4 py-2.5 bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 text-xs font-bold rounded-xl border border-rose-500/30 transition-all flex items-center gap-2"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        </div>

        {/* Permission Overview Notification */}
        <div className="p-4 bg-slate-900/80 border border-slate-800 rounded-2xl flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3 text-slate-300">
            <Lock className="w-4 h-4 text-indigo-400 shrink-0" />
            <span>
              <strong>RBAC Permission Engine:</strong> Active scope enforced. Module actions are restricted based on your assigned staff role matrix.
            </span>
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <span className={`px-2 py-0.5 rounded font-bold ${permissions.customers.view ? 'bg-emerald-500/10 text-emerald-400' : 'bg-slate-800 text-slate-500'}`}>Clients</span>
            <span className={`px-2 py-0.5 rounded font-bold ${permissions.hosting.view ? 'bg-emerald-500/10 text-emerald-400' : 'bg-slate-800 text-slate-500'}`}>Hosting</span>
            <span className={`px-2 py-0.5 rounded font-bold ${permissions.billing.viewInvoices ? 'bg-emerald-500/10 text-emerald-400' : 'bg-slate-800 text-slate-500'}`}>Billing</span>
            <span className={`px-2 py-0.5 rounded font-bold ${permissions.auditLogs.view ? 'bg-emerald-500/10 text-emerald-400' : 'bg-slate-800 text-slate-500'}`}>Audit Logs</span>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-800 pb-2 overflow-x-auto">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shrink-0 ${
              activeTab === 'overview'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Activity className="w-4 h-4" />
            Shift Overview
          </button>

          <button
            onClick={() => onNavigateToView ? onNavigateToView('security_center') : setActiveTab('security_center')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shrink-0 ${
              activeTab === 'security_center'
                ? 'bg-rose-600 text-white shadow-lg shadow-rose-600/30'
                : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <ShieldAlert className="w-4 h-4 text-rose-400" />
            <span>Security Command Center (SOC)</span>
            <span className="px-1.5 py-0.5 bg-rose-500/20 text-rose-300 text-[10px] font-black rounded border border-rose-500/30">
              WAF
            </span>
          </button>

          {permissions.customers.view && (
            <button
              onClick={() => setActiveTab('customers')}
              className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shrink-0 ${
                activeTab === 'customers'
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                  : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Users className="w-4 h-4" />
              Client Directory ({clientUsers.length})
            </button>
          )}

          {permissions.hosting.view && (
            <button
              onClick={() => setActiveTab('services')}
              className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shrink-0 ${
                activeTab === 'services'
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                  : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Server className="w-4 h-4" />
              Provisioning Queue ({provisionAccounts.length})
            </button>
          )}

          <button
            onClick={() => setActiveTab('domain_infrastructure')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shrink-0 ${
              activeTab === 'domain_infrastructure'
                ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/30'
                : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Globe className="w-4 h-4 text-amber-400" />
            Domain Infrastructure (Admin)
          </button>

          <button
            onClick={() => setActiveTab('domain_tlds')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shrink-0 ${
              activeTab === 'domain_tlds'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Coins className="w-4 h-4 text-emerald-400" />
            <span>TLD Pricing & Taxes (Admin)</span>
            <span className="px-1.5 py-0.5 bg-emerald-500/20 text-emerald-300 text-[10px] font-black rounded border border-emerald-500/30">
              GH₵
            </span>
          </button>

          {permissions.billing.viewInvoices && (
            <button
              onClick={() => setActiveTab('billing')}
              className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shrink-0 ${
                activeTab === 'billing'
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                  : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <CreditCard className="w-4 h-4" />
              Billing & Transactions
            </button>
          )}

          <button
            onClick={() => setActiveTab('tickets')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shrink-0 ${
              activeTab === 'tickets'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <LifeBuoy className="w-4 h-4" />
            Support Desk & SLAs ({staffTickets.filter(t => t.status !== 'closed').length})
          </button>

          <button
            onClick={() => setActiveTab('nameservers')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shrink-0 ${
              activeTab === 'nameservers'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Globe className="w-4 h-4" />
            <span>Client Nameservers</span>
            {systemDatabase.getClientNameserverRequests().filter(r => r.status === 'pending_review').length > 0 ? (
              <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 font-black text-[10px] rounded-full border border-amber-500/30 animate-pulse">
                {systemDatabase.getClientNameserverRequests().filter(r => r.status === 'pending_review').length} Pending
              </span>
            ) : (
              <span className="text-slate-500 text-[11px]">
                ({systemDatabase.getClientNameserverRequests().length})
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('emails')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shrink-0 ${
              activeTab === 'emails'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Mail className="w-4 h-4" />
            Email Studio & Outbox
          </button>

          {permissions.auditLogs.view && (
            <button
              onClick={() => setActiveTab('audit')}
              className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shrink-0 ${
                activeTab === 'audit'
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                  : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <FileText className="w-4 h-4" />
              Platform Audit Logs
            </button>
          )}

          <button
            onClick={() => setActiveTab('database')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shrink-0 ${
              activeTab === 'database'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Database className="w-4 h-4" />
            Database Control
          </button>

          <button
            onClick={() => setActiveTab('website_backups')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shrink-0 ${
              activeTab === 'website_backups'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <FolderArchive className="w-4 h-4 text-emerald-400" />
            Website Backups & DR
          </button>

          <button
            onClick={() => setActiveTab('menus')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shrink-0 ${
              activeTab === 'menus'
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30'
                : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Sliders className="w-4 h-4 text-blue-400" />
            <span>WordPress Menu Manager</span>
            <span className="px-1.5 py-0.2 bg-blue-500/20 text-blue-300 text-[10px] font-black rounded">NEW</span>
          </button>

          <button
            onClick={() => setActiveTab('whm_cpanel_api')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shrink-0 ${
              activeTab === 'whm_cpanel_api'
                ? 'bg-orange-600 text-white shadow-lg shadow-orange-600/30'
                : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Server className="w-4 h-4 text-orange-400" />
            <span>cPanel & WHM Engine API</span>
            <span className="px-1.5 py-0.2 bg-orange-500/20 text-orange-300 text-[10px] font-black rounded">LIVE</span>
          </button>

          <button
            onClick={() => setActiveTab('homepage_media')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shrink-0 ${
              activeTab === 'homepage_media'
                ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-600/30'
                : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Sliders className="w-4 h-4 text-cyan-400" />
            <span>Manage Sliders & Media</span>
            <span className="px-1.5 py-0.2 bg-cyan-500/20 text-cyan-300 text-[10px] font-black rounded">ADMIN</span>
          </button>

          <button
            onClick={() => setActiveTab('system_updates')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shrink-0 ${
              activeTab === 'system_updates'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <RefreshCw className="w-4 h-4 text-indigo-400" />
            <span>Software & Automatic Updates</span>
            <span className="px-1.5 py-0.2 bg-indigo-500/20 text-indigo-300 text-[10px] font-black rounded">v1.4.2</span>
          </button>

          <button
            onClick={() => setActiveTab('seo_system')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shrink-0 ${
              activeTab === 'seo_system'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Sparkles className="w-4 h-4 text-cyan-400" />
            <span>SEO &amp; Sitemaps Suite</span>
            <span className="px-1.5 py-0.2 bg-cyan-500/20 text-cyan-300 text-[10px] font-black rounded">Admin Only</span>
          </button>

          <button
            onClick={() => setActiveTab('profile')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shrink-0 ${
              activeTab === 'profile'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <User className="w-4 h-4" />
            Staff Security Profile
          </button>
        </div>

        {/* STATUS ALERT */}
        {statusMessage && (
          <div className={`p-4 rounded-2xl text-xs font-bold flex items-center justify-between border ${
            statusMessage.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
          }`}>
            <span>{statusMessage.text}</span>
            <button onClick={() => setStatusMessage(null)} className="text-slate-400 hover:text-white">✕</button>
          </div>
        )}

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-slate-900 border border-slate-800 p-5 rounded-3xl">
                <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
                  <span>Assigned Department</span>
                  <Building2 className="w-4 h-4 text-indigo-400" />
                </div>
                <p className="text-xl font-black text-white mt-2">{currentUser.department || 'Operations'}</p>
                <p className="text-[11px] text-slate-500 mt-1">Role: {currentUser.staffTitle}</p>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-5 rounded-3xl">
                <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
                  <span>Total Managed Clients</span>
                  <Users className="w-4 h-4 text-emerald-400" />
                </div>
                <p className="text-xl font-black text-white mt-2">{clientUsers.length} Active Accounts</p>
                <p className="text-[11px] text-emerald-400 mt-1">GH₵ and USD Wallets verified</p>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-5 rounded-3xl">
                <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
                  <span>Provisioning Tasks</span>
                  <Server className="w-4 h-4 text-cyan-400" />
                </div>
                <p className="text-xl font-black text-white mt-2">{provisionAccounts.length} Clusters</p>
                <p className="text-[11px] text-slate-400 mt-1">cPanel & Plesk automated nodes</p>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-5 rounded-3xl">
                <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
                  <span>Audit Trail Log Entries</span>
                  <Activity className="w-4 h-4 text-amber-400" />
                </div>
                <p className="text-xl font-black text-white mt-2">{auditLogs.length} Events Logged</p>
                <p className="text-[11px] text-slate-400 mt-1">Real-time system events</p>
              </div>
            </div>

            {/* FRONTEND SLIDER & VISUAL MEDIA CONTROL CENTER (ADMIN AREA EXCLUSIVE) */}
            <div className="bg-gradient-to-r from-slate-900 via-slate-900 to-blue-950/50 border border-cyan-500/30 rounded-3xl p-6 flex flex-col md:flex-row items-center justify-between gap-5 shadow-xl">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 flex items-center justify-center shrink-0 shadow-md">
                  <Sliders className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-black text-white uppercase tracking-wider">
                      Frontend Image Sliders & Media Systems
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                      ADMIN AREA ONLY
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1 max-w-xl">
                    Configure customer-facing hero sliders, auto-rotation timing (5s), pause-on-hover logic, badges, and CTAs. Client accounts are strictly prevented from viewing or editing slider systems.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('homepage_media')}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-black text-xs transition-all shadow-lg shadow-cyan-500/25 shrink-0 flex items-center gap-2 hover:scale-105"
              >
                <Sliders className="w-4 h-4" />
                <span>Open Slider Management Hub</span>
              </button>
            </div>

            {/* Shift Activity & Task Queue */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
                <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  Staff Operations Matrix
                </h2>
                <p className="text-xs text-slate-400">
                  Welcome to the Celoxa Staff Workspace. Based on your assigned department permissions, you can manage client billing, monitor automated provisioning queues, and view system audit records.
                </p>
                <div className="space-y-2 pt-2">
                  <div className="p-3 bg-slate-950 border border-slate-800 rounded-2xl text-xs flex items-center justify-between">
                    <span className="text-slate-300">Customer Account Access</span>
                    <span className={`font-bold ${permissions.customers.view ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {permissions.customers.view ? 'READ / WRITE' : 'RESTRICTED'}
                    </span>
                  </div>
                  <div className="p-3 bg-slate-950 border border-slate-800 rounded-2xl text-xs flex items-center justify-between">
                    <span className="text-slate-300">Hosting Provisioning & Suspend</span>
                    <span className={`font-bold ${permissions.hosting.provision ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {permissions.hosting.provision ? 'FULL PROVISIONING' : 'READ ONLY'}
                    </span>
                  </div>
                  <div className="p-3 bg-slate-950 border border-slate-800 rounded-2xl text-xs flex items-center justify-between">
                    <span className="text-slate-300">Staff & Role Management</span>
                    <span className="font-bold text-rose-400">SUPER ADMIN ONLY</span>
                  </div>
                </div>
              </div>

              {/* Recent Audit Entries */}
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
                <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                  <Clock className="w-4 h-4 text-indigo-400" />
                  Recent System Events
                </h2>
                <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                  {auditLogs.slice(0, 5).map(log => (
                    <div key={log.id} className="p-3 bg-slate-950 border border-slate-800 rounded-2xl text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-indigo-300">{log.action}</span>
                        <span className="text-[10px] text-slate-500">{log.timestamp}</span>
                      </div>
                      <p className="text-slate-400 text-[11px]">{log.details}</p>
                      <div className="text-[10px] text-slate-500 flex items-center justify-between">
                        <span>Actor: {log.actor}</span>
                        <span>IP: {log.ipAddress}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CUSTOMERS */}
        {activeTab === 'customers' && permissions.customers.view && (
          <div className="space-y-6">
            
            {/* Live Customer Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
                <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
                  <span>Total Registered Clients</span>
                  <Users className="w-4 h-4 text-indigo-400" />
                </div>
                <p className="text-2xl font-black text-white mt-1.5">{clientUsers.length}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">All customer accounts</p>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
                <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
                  <span>Google SSO Sign-Ins</span>
                  <div className="w-4 h-4 flex items-center justify-center">
                    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                    </svg>
                  </div>
                </div>
                <p className="text-2xl font-black text-blue-400 mt-1.5">
                  {clientUsers.filter(u => u.authProvider === 'google').length}
                </p>
                <p className="text-[11px] text-blue-300/80 mt-0.5">Authenticated via Google</p>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
                <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
                  <span>Email & Password Sign-Ups</span>
                  <Mail className="w-4 h-4 text-emerald-400" />
                </div>
                <p className="text-2xl font-black text-emerald-400 mt-1.5">
                  {clientUsers.filter(u => u.authProvider !== 'google').length}
                </p>
                <p className="text-[11px] text-emerald-300/80 mt-0.5">Direct registered emails</p>
              </div>

              <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
                <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
                  <span>Active Accounts</span>
                  <CheckCircle2 className="w-4 h-4 text-amber-400" />
                </div>
                <p className="text-2xl font-black text-amber-400 mt-1.5">
                  {clientUsers.filter(u => (u.accountStatus || 'active') === 'active').length}
                </p>
                <p className="text-[11px] text-amber-300/80 mt-0.5">In good standing</p>
              </div>
            </div>

            {/* Action & Filter Toolbar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-slate-900/60 p-4 rounded-2xl border border-slate-800">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                <input
                  type="text"
                  placeholder="Search client by name, email, or company..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleCopyAllEmails}
                  className="px-3.5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow transition-all flex items-center gap-2"
                  title="Copy all customer emails separated by commas"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy All Emails ({clientUsers.length})</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-extrabold text-xs rounded-xl border border-slate-700 transition-all flex items-center gap-2"
                  title="Export full customer ledger to CSV file"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>

            {/* Clients Table */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-950/80 text-slate-400 border-b border-slate-800">
                      <th className="p-4 font-extrabold uppercase">Client Profile</th>
                      <th className="p-4 font-extrabold uppercase">Email Address</th>
                      <th className="p-4 font-extrabold uppercase">Auth Method</th>
                      <th className="p-4 font-extrabold uppercase">Company / Phone</th>
                      <th className="p-4 font-extrabold uppercase">Status</th>
                      <th className="p-4 font-extrabold uppercase">Wallet Balances</th>
                      <th className="p-4 font-extrabold uppercase text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {filteredClients.map(client => (
                      <tr key={client.id} className="hover:bg-slate-800/50 transition-colors">
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <img 
                              src={client.avatarUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(client.fullName || client.email)}`} 
                              alt="" 
                              className="w-9 h-9 rounded-xl object-cover shrink-0"
                            />
                            <div>
                              <p className="font-extrabold text-white">{client.fullName}</p>
                              <p className="text-[10px] text-slate-500">Registered: {client.createdAt ? client.createdAt.slice(0, 10) : 'Recent'}</p>
                            </div>
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-slate-300 font-bold">{client.email}</span>
                            <button
                              type="button"
                              onClick={() => handleCopySingleEmail(client.email)}
                              className="p-1 hover:bg-slate-800 text-slate-400 hover:text-white rounded transition-colors"
                              title="Copy email"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                        <td className="p-4">
                          {client.authProvider === 'google' ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black bg-blue-500/10 text-blue-400 border border-blue-500/30">
                              <svg className="w-3 h-3" viewBox="0 0 24 24">
                                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                              </svg>
                              <span>Google SSO</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                              <Mail className="w-3 h-3" />
                              <span>Email & Pass</span>
                            </span>
                          )}
                        </td>
                        <td className="p-4">
                          <p className="font-bold text-slate-200">{client.companyName || 'Individual'}</p>
                          <p className="text-[11px] text-slate-400">{client.phone || 'N/A'}</p>
                        </td>
                        <td className="p-4">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            client.accountStatus === 'active' ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400' :
                            client.accountStatus === 'suspended' ? 'bg-rose-500/10 border border-rose-500/30 text-rose-400' :
                            'bg-amber-500/10 border border-amber-500/30 text-amber-400'
                          }`}>
                            {client.accountStatus || 'ACTIVE'}
                          </span>
                        </td>
                        <td className="p-4 font-mono font-bold">
                          <p className="text-emerald-400">GH₵ {(client.walletBalanceGhs || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
                          <p className="text-slate-400 text-[11px]">$ {(client.walletBalanceUsd || 0).toFixed(2)} USD</p>
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {onTriggerImpersonation && (
                              <button
                                type="button"
                                onClick={() => onTriggerImpersonation(client.fullName, client.email)}
                                className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white font-bold text-[11px] rounded-lg border border-slate-700 transition-all flex items-center gap-1"
                                title="Sign in as customer"
                              >
                                <Eye className="w-3 h-3 text-indigo-400" />
                                <span>Login As</span>
                              </button>
                            )}
                            <button 
                              onClick={() => {
                                setWalletCreditTarget(client);
                                setStaffCreditAmount(250);
                                setStaffCreditChannel('In-Person Cash');
                                setStaffCreditCity('Accra');
                                setStaffCreditNote('');
                              }}
                              className="px-3 py-1.5 bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-300 font-bold text-[11px] rounded-lg border border-emerald-500/30 transition-all"
                            >
                              Credit Wallet
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: SERVICES / PROVISIONING QUEUE */}
        {activeTab === 'services' && permissions.hosting.view && (
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
              <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                <Server className="w-4 h-4 text-indigo-400" />
                Active Hosting Provisioning Tasks
              </h2>
              <div className="space-y-3">
                {provisionAccounts.map((task, idx) => (
                  <div key={idx} className="p-4 bg-slate-950 border border-slate-800 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
                    <div>
                      <p className="font-extrabold text-white text-sm">{task.domain}</p>
                      <p className="text-slate-400 text-[11px]">Server: {task.serverNodeName} • Package: {task.packageName}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="px-3 py-1 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[11px] font-bold rounded-lg">
                        {task.status || 'ACTIVE_PROVISIONED'}
                      </span>
                      <button 
                        onClick={() => setStatusMessage({ type: 'success', text: `Provisioning ping sent for ${task.domain}` })}
                        className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-[11px] rounded-lg border border-slate-700"
                      >
                        Ping Node
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: BILLING & PAYMENT GATEWAY CONTROL */}
        {activeTab === 'billing' && permissions.billing.viewInvoices && (
          <div className="space-y-6">
            <AdminPaymentSettings
              settings={paymentSettings}
              onUpdateSettings={onUpdatePaymentSettings}
              submissions={paymentSubmissions}
              onApproveSubmission={onApproveSubmission}
              onRejectSubmission={onRejectSubmission}
              currency={currency}
            />
          </div>
        )}

        {/* TAB: SUPPORT DESK & SLA WORKBENCH */}
        {activeTab === 'tickets' && (
          <div className="animate-in fade-in">
            <AdminSupportDeskHub
              currentStaffName={currentUser.fullName || 'Celoxa Support Desk'}
              currentStaffEmail={currentUser.email || 'support@celoxaghana.online'}
            />
          </div>
        )}

        {/* TAB 5: EMAIL TEMPLATES STUDIO & OUTBOX */}
        {activeTab === 'emails' && (
          <div className="space-y-6">
            <AdminEmailTemplatesManager />
          </div>
        )}

        {/* TAB 6: AUDIT LOGS */}
        {activeTab === 'audit' && permissions.auditLogs.view && (
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
            <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
              <FileText className="w-4 h-4 text-amber-400" />
              Platform Audit Logs
            </h2>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {auditLogs.map(log => (
                <div key={log.id} className="p-3 bg-slate-950 border border-slate-800 rounded-2xl text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-indigo-300">{log.action}</span>
                    <span className="text-[10px] text-slate-500">{log.timestamp}</span>
                  </div>
                  <p className="text-slate-300 font-mono text-[11px]">{log.target}: {log.details}</p>
                  <div className="text-[10px] text-slate-500 flex items-center justify-between">
                    <span>Actor: {log.actor}</span>
                    <span>IP: {log.ipAddress}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB: DOMAIN INFRASTRUCTURE (ADMIN REGISTRAR & EPP HUB) */}
        {activeTab === 'domain_infrastructure' && (
          <div>
            <AdminDomainInfrastructureHub />
          </div>
        )}

        {/* TAB: DOMAIN TLD PRICING & TAXES ADMIN */}
        {activeTab === 'domain_tlds' && (
          <div>
            <AdminTldPricingManager 
              currentUser={currentUser} 
              currency={currency} 
              onBack={() => setActiveTab('overview')} 
            />
          </div>
        )}

        {/* TAB: CLIENT NAMESERVERS & DELEGATION RECEPTION */}
        {activeTab === 'nameservers' && (
          <div>
            <AdminClientNameserversHub
              currentUser={currentUser}
              currency={currency}
              onNavigateToDomainManager={(domain) => {
                if (onNavigateToView) onNavigateToView('domains');
              }}
            />
          </div>
        )}

        {/* TAB 7: DATABASE & DISASTER RECOVERY */}
        {activeTab === 'database' && (
          <div>
            <DatabaseBackupRestoreHub />
          </div>
        )}

        {/* TAB: WEBSITE BACKUPS & DISASTER RECOVERY */}
        {activeTab === 'website_backups' && (
          <div>
            <WebsiteBackupManagerHub isStaffView={true} />
          </div>
        )}

        {/* TAB: ENTERPRISE SOFTWARE UPDATE & AUTOMATIC UPDATE SYSTEM */}
        {activeTab === 'system_updates' && (
          <div>
            <AdminSystemUpdateCenter onNavigate={onNavigateToView} />
          </div>
        )}

        {/* TAB 8: SECURITY PROFILE */}
        {activeTab === 'profile' && (
          <div className="animate-in fade-in duration-200">
            <StaffSecurityProfileView userId={currentUser.id} />
          </div>
        )}

        {/* WordPress Menu Manager Tab Panel */}
        {activeTab === 'menus' && (
          <div className="animate-in fade-in duration-200">
            <AdminMenuManagerHub />
          </div>
        )}

        {/* Real WHM & cPanel Engine API Tab Panel */}
        {activeTab === 'whm_cpanel_api' && (
          <div className="animate-in fade-in duration-200">
            <AdminWhmCpanelApiHub />
          </div>
        )}

        {/* Homepage Visuals & Media Management Tab Panel */}
        {activeTab === 'homepage_media' && (
          <div className="animate-in fade-in duration-200">
            <AdminHomepageMediaManager onNavigateToView={onNavigateToView} />
          </div>
        )}

        {/* Central Security Command Center (SOC) Tab Panel */}
        {activeTab === 'security_center' && (
          <div className="animate-in fade-in duration-200">
            <AdminSecurityCommandCenter
              currentUser={currentUser}
              onNavigateView={onNavigateToView}
              onBack={() => setActiveTab('overview')}
            />
          </div>
        )}

        {/* SEO, XML Sitemaps, Keyword Ranking & AI Optimizer Suite (Admin Only) */}
        {activeTab === 'seo_system' && (
          <div className="animate-in fade-in duration-200">
            <SeoSystemDashboard
              onClose={() => setActiveTab('overview')}
              onNavigateView={onNavigateToView}
            />
          </div>
        )}

      </div>

      {/* Homepage Media & Banner Studio Modal */}
      <HomepageImageCustomizerModal
        isOpen={isMediaModalOpen}
        onClose={() => setIsMediaModalOpen(false)}
      />

      {/* Admin Order On Behalf Modal */}
      <AdminOrderOnBehalfModal
        isOpen={showOrderOnBehalfModal}
        onClose={() => setShowOrderOnBehalfModal(false)}
        onSuccess={() => {
          setStatusMessage({ type: 'success', text: 'Order on behalf executed successfully!' });
        }}
      />

      {/* Custom Bulk / In-Person Wallet Credit Modal */}
      {walletCreditTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 space-y-4 text-xs shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-black text-white">Credit Prepaid Customer Wallet</h3>
                <p className="text-slate-400 text-[11px]">{walletCreditTarget.fullName} ({walletCreditTarget.email})</p>
              </div>
              <button
                type="button"
                onClick={() => setWalletCreditTarget(null)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
              >
                <XCircle className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const amt = Number(staffCreditAmount) || 0;
                if (amt <= 0) return;
                systemDatabase.topUpUserWallet(walletCreditTarget.id, amt, Number((amt / 15.5).toFixed(2)), {
                  paymentChannel: staffCreditChannel,
                  cityOrBranch: staffCreditCity.trim() || 'Accra',
                  note: staffCreditNote.trim() || `Credited by ${currentUser.fullName}`,
                  approvedBy: currentUser.fullName,
                });
                setStatusMessage({
                  type: 'success',
                  text: `Credited GH₵ ${amt.toFixed(2)} (${staffCreditChannel} • ${staffCreditCity}) to ${walletCreditTarget.fullName}`,
                });
                setWalletCreditTarget(null);
              }}
              className="space-y-3"
            >
              <div>
                <label className="font-bold text-slate-300 block mb-1">Amount Received (GH₵)</label>
                <input
                  type="number"
                  required
                  min={1}
                  step="0.01"
                  value={staffCreditAmount}
                  onChange={(e) => setStaffCreditAmount(Math.max(1, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-black font-mono"
                />
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">Channel</label>
                <select
                  value={staffCreditChannel}
                  onChange={(e) => setStaffCreditChannel(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                >
                  <option value="In-Person Cash">In-Person Cash</option>
                  <option value="Direct MoMo Transfer">Direct MoMo Transfer</option>
                  <option value="Direct Bank Transfer">Direct Bank Transfer</option>
                  <option value="Admin Credit">Admin Credit</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">City / Branch</label>
                <input
                  type="text"
                  value={staffCreditCity}
                  onChange={(e) => setStaffCreditCity(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-bold"
                />
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">Receipt / Note</label>
                <input
                  type="text"
                  value={staffCreditNote}
                  onChange={(e) => setStaffCreditNote(e.target.value)}
                  placeholder="Optional receipt number or customer note"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setWalletCreditTarget(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black"
                >
                  Credit GH₵ {(Number(staffCreditAmount) || 0).toFixed(2)}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
