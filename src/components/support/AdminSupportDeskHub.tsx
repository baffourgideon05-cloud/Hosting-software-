import React, { useState, useEffect } from 'react';
import {
  LifeBuoy,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Send,
  Lock,
  MessageSquare,
  Sparkles,
  Paperclip,
  UserCheck,
  Building2,
  Tag,
  BookOpen,
  FileText,
  Plus,
  Trash2,
  Edit,
  Save,
  X,
  ExternalLink,
  ChevronDown,
  RefreshCw,
  CheckCheck,
  ShieldCheck,
  Server,
  Receipt,
  Globe,
  Settings,
  Flame,
  User,
  Check
} from 'lucide-react';
import {
  SupportTicket,
  SupportDepartment,
  KnowledgeBaseArticle,
  CannedResponseTemplate,
  SlaRule,
  TicketMessage,
  TicketPriority,
  TicketStatus,
  TicketWaitingFor,
  TicketAttachment
} from '../../types';
import { systemDatabase } from '../../services/systemDatabase';
import { DiagnosticSnapshotViewer } from './DiagnosticSnapshotViewer';

interface AdminSupportDeskHubProps {
  currentStaffName?: string;
  currentStaffEmail?: string;
}

export const AdminSupportDeskHub: React.FC<AdminSupportDeskHubProps> = ({
  currentStaffName = 'Sarah Konadu (Technical Lead)',
  currentStaffEmail = 'sarah.support@celoxaghana.online',
}) => {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [departments, setDepartments] = useState<SupportDepartment[]>([]);
  const [kbArticles, setKbArticles] = useState<KnowledgeBaseArticle[]>([]);
  const [cannedResponses, setCannedResponses] = useState<CannedResponseTemplate[]>([]);
  const [slaRules, setSlaRules] = useState<SlaRule[]>([]);
  
  // Navigation
  const [activeAdminSubTab, setActiveAdminSubTab] = useState<'workbench' | 'departments' | 'kb_manager' | 'canned_responses' | 'sla_settings'>('workbench');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);

  // Queue & Search Filters
  const [queueFilter, setQueueFilter] = useState<'all' | 'awaiting_admin' | 'in_progress' | 'unassigned' | 'resolved'>('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Reply / Note Form State
  const [replyMessage, setReplyMessage] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [markAwaitingCustomer, setMarkAwaitingCustomer] = useState(true);
  const [sendEmailNotification, setSendEmailNotification] = useState(true);
  const [replyAttachments, setReplyAttachments] = useState<TicketAttachment[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // AI Assistant State
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [aiDraftMessage, setAiDraftMessage] = useState<string | null>(null);

  // Department Modal
  const [showDeptModal, setShowDeptModal] = useState(false);
  const [editingDept, setEditingDept] = useState<SupportDepartment | null>(null);
  const [deptName, setDeptName] = useState('');
  const [deptDesc, setDeptDesc] = useState('');
  const [deptEmail, setDeptEmail] = useState('');
  const [deptStaffList, setDeptStaffList] = useState('Sarah Konadu, David Osei, Gideon Baffour');
  const [deptSla, setDeptSla] = useState(4);
  const [deptAutoAssign, setDeptAutoAssign] = useState(true);
  const [deptAutoReply, setDeptAutoReply] = useState('');

  // KB Article Modal
  const [showKbModal, setShowKbModal] = useState(false);
  const [editingKbArticle, setEditingKbArticle] = useState<KnowledgeBaseArticle | null>(null);
  const [kbTitle, setKbTitle] = useState('');
  const [kbCategory, setKbCategory] = useState('Domains');
  const [kbExcerpt, setKbExcerpt] = useState('');
  const [kbContent, setKbContent] = useState('');
  const [kbTags, setKbTags] = useState('dns, nameservers');

  // Canned Response Modal
  const [showCannedModal, setShowCannedModal] = useState(false);
  const [editingCanned, setEditingCanned] = useState<CannedResponseTemplate | null>(null);
  const [cannedTitle, setCannedTitle] = useState('');
  const [cannedCategory, setCannedCategory] = useState('Technical');
  const [cannedContent, setCannedContent] = useState('');

  // Load from DB
  const loadDatabase = () => {
    setTickets(systemDatabase.getSupportTickets());
    setDepartments(systemDatabase.getSupportDepartments());
    setKbArticles(systemDatabase.getKnowledgeBaseArticles());
    setCannedResponses(systemDatabase.getCannedResponses());
    setSlaRules(systemDatabase.getSlaRules());
  };

  useEffect(() => {
    loadDatabase();
    const unsub = systemDatabase.subscribe(() => {
      loadDatabase();
    });
    return unsub;
  }, []);

  // Auto-select first ticket if none selected
  useEffect(() => {
    if (!selectedTicketId && tickets.length > 0) {
      setSelectedTicketId(tickets[0].id);
    }
  }, [tickets, selectedTicketId]);

  // When admin selects a ticket, mark it seen by support
  useEffect(() => {
    if (selectedTicketId) {
      systemDatabase.markTicketSeenBySupport(selectedTicketId, currentStaffName, currentStaffEmail);
    }
  }, [selectedTicketId, currentStaffName, currentStaffEmail]);

  const activeTicket = tickets.find((t) => t.id === selectedTicketId);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Status Badge
  const getStatusBadge = (status: TicketStatus) => {
    switch (status) {
      case 'awaiting_admin':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-500/15 text-blue-400 border border-blue-500/30">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
            Awaiting Admin Reply
          </span>
        );
      case 'admin_replied':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-purple-500/15 text-purple-400 border border-purple-500/30">
            Admin Replied
          </span>
        );
      case 'in_progress':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-500/15 text-amber-400 border border-amber-500/30">
            In Progress
          </span>
        );
      case 'resolved':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
            Resolved
          </span>
        );
      case 'closed':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-slate-700 text-slate-300">
            Closed
          </span>
        );
      case 'escalated':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-500/20 text-rose-300 border border-rose-500/40">
            <AlertTriangle className="w-3 h-3 text-rose-400" />
            Escalated
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-500/15 text-amber-400">
            Open
          </span>
        );
    }
  };

  const getPriorityBadge = (priority: TicketPriority) => {
    switch (priority) {
      case 'urgent':
        return <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-rose-500/20 text-rose-300 border border-rose-500/40">Urgent</span>;
      case 'high':
        return <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-orange-500/20 text-orange-300 border border-orange-500/40">High</span>;
      case 'normal':
        return <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">Normal</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-slate-800 text-slate-400">Low</span>;
    }
  };

  // Submit Admin Reply or Internal Note
  const handleSendStaffMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !replyMessage.trim()) return;

    systemDatabase.addTicketMessage(
      activeTicket.id,
      {
        senderName: currentStaffName,
        senderEmail: currentStaffEmail,
        senderRole: 'support_agent',
        isStaff: true,
        isInternalNote,
        content: replyMessage.trim(),
        attachments: replyAttachments,
      },
      {
        markAwaitingCustomer,
        sendEmailNotification,
      }
    );

    setReplyMessage('');
    setReplyAttachments([]);
    setIsInternalNote(false);
    showToast(isInternalNote ? 'Internal staff note saved.' : 'Public reply sent to customer.');
  };

  // Canned Response Injection
  const handleInsertCannedResponse = (content: string) => {
    setReplyMessage((prev) => (prev ? `${prev}\n\n${content}` : content));
  };

  // AI Smart Assistant Generator
  const handleGenerateAiSuggestions = () => {
    if (!activeTicket) return;
    setIsAiGenerating(true);

    setTimeout(() => {
      let draft = '';
      if (activeTicket.subject.toLowerCase().includes('dns') || activeTicket.subject.toLowerCase().includes('nameserver')) {
        draft = `Hello ${activeTicket.customerName},\n\nThank you for reaching out to Celoxa Technical Support. We inspected your DNS zone records and confirmed that the Anycast nameservers (ns1.celoxaghana.online & ns2.celoxaghana.online) are active. Global DNS propagation usually stabilizes within 1-4 hours. Please clear your local DNS resolver cache using \`ipconfig /flushdns\` to test the newest records.`;
      } else if (activeTicket.subject.toLowerCase().includes('cpanel') || activeTicket.subject.toLowerCase().includes('hosting')) {
        draft = `Hello ${activeTicket.customerName},\n\nWe have verified your hosting service on NVMe Cluster Node US-EAST-GH1. Your cPanel access is active and operating normally. You can launch cPanel Single Sign-On directly from your Client Dashboard without requiring password re-entry.`;
      } else if (activeTicket.subject.toLowerCase().includes('payment') || activeTicket.subject.toLowerCase().includes('invoice')) {
        draft = `Hello ${activeTicket.customerName},\n\nWe reviewed your payment submission. Your invoice has been verified as PAID in our Paystack gateway ledger and all associated services have been renewed. You can view your tax invoice under Billing > Invoices.`;
      } else {
        draft = `Hello ${activeTicket.customerName},\n\nThank you for reaching out to the Celoxa Systems team. We have received your inquiry regarding "${activeTicket.subject}". Our engineering team is reviewing your account configuration and will follow up with complete diagnostic steps shortly.`;
      }

      setAiDraftMessage(draft);
      setIsAiGenerating(false);
    }, 800);
  };

  // Handle Dept Save
  const handleSaveDepartment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptName.trim()) return;

    const newDept: SupportDepartment = {
      id: editingDept?.id || `dept-${Date.now()}`,
      name: deptName.trim(),
      description: deptDesc.trim(),
      email: deptEmail.trim() || 'support@celoxaghana.online',
      assignedStaff: deptStaffList.split(',').map((s) => s.trim()).filter(Boolean),
      autoAssignment: deptAutoAssign,
      defaultPriority: 'normal',
      slaHours: deptSla || 4,
      autoReplyTemplate: deptAutoReply.trim(),
      isActive: true,
      ticketsCount: editingDept?.ticketsCount || 0,
    };

    systemDatabase.saveSupportDepartment(newDept);
    setShowDeptModal(false);
    setEditingDept(null);
    showToast(`Support Department "${newDept.name}" saved.`);
  };

  // Filtered Tickets
  const filteredTickets = tickets.filter((t) => {
    if (queueFilter === 'awaiting_admin' && t.status !== 'awaiting_admin' && t.status !== 'open') return false;
    if (queueFilter === 'in_progress' && t.status !== 'in_progress') return false;
    if (queueFilter === 'unassigned' && t.assignedAgent) return false;
    if (queueFilter === 'resolved' && t.status !== 'resolved' && t.status !== 'closed') return false;

    if (deptFilter !== 'all' && t.department !== deptFilter) return false;
    if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return (
        t.ticketNumber.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.customerName.toLowerCase().includes(q) ||
        t.customerEmail.toLowerCase().includes(q) ||
        (t.serviceRelated || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-5 py-3.5 rounded-2xl shadow-2xl border border-indigo-500/50 flex items-center gap-3 animate-in slide-in-from-bottom-5">
          <CheckCircle2 className="w-5 h-5 text-indigo-400 shrink-0" />
          <p className="text-xs font-bold text-slate-100">{toastMessage}</p>
        </div>
      )}

      {/* ADMIN SUPPORT HUB NAVIGATION BAR */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-6 rounded-3xl text-white">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-500/20 text-indigo-400">
              <LifeBuoy className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white flex items-center gap-2">
                Engineering & Billing Support Operations Desk
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Central ticketing dispatch, SLA tracking, AI diagnostics, customer 360 context, and internal notes.
              </p>
            </div>
          </div>
        </div>

        {/* Sub-Tab Navigation Switcher */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-950 rounded-2xl border border-slate-800 text-xs font-bold overflow-x-auto">
          <button
            onClick={() => setActiveAdminSubTab('workbench')}
            className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeAdminSubTab === 'workbench' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Tickets Workbench ({tickets.length})</span>
          </button>
          <button
            onClick={() => setActiveAdminSubTab('departments')}
            className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeAdminSubTab === 'departments' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Departments ({departments.length})</span>
          </button>
          <button
            onClick={() => setActiveAdminSubTab('kb_manager')}
            className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeAdminSubTab === 'kb_manager' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Knowledge Base ({kbArticles.length})</span>
          </button>
          <button
            onClick={() => setActiveAdminSubTab('canned_responses')}
            className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeAdminSubTab === 'canned_responses' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Canned Macros</span>
          </button>
          <button
            onClick={() => setActiveAdminSubTab('sla_settings')}
            className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeAdminSubTab === 'sla_settings' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>SLA Rules</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: WORKBENCH (QUEUE + TICKET DETAIL + CHAT + LINKED 360)             */}
      {/* ========================================================================= */}
      {activeAdminSubTab === 'workbench' && (
        <div className="space-y-4">
          {/* STAT COUNTERS BAR */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="p-4 bg-slate-900 border border-slate-800 rounded-2xl">
              <div className="text-[10px] font-black uppercase text-slate-400">Total Tickets</div>
              <div className="text-xl font-black text-white mt-1">{tickets.length}</div>
            </div>
            <div className="p-4 bg-slate-900 border border-blue-500/30 rounded-2xl">
              <div className="text-[10px] font-black uppercase text-blue-400 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
                Awaiting Admin
              </div>
              <div className="text-xl font-black text-blue-300 mt-1">
                {tickets.filter((t) => t.status === 'awaiting_admin' || t.status === 'open').length}
              </div>
            </div>
            <div className="p-4 bg-slate-900 border border-amber-500/30 rounded-2xl">
              <div className="text-[10px] font-black uppercase text-amber-400">In Progress</div>
              <div className="text-xl font-black text-amber-300 mt-1">
                {tickets.filter((t) => t.status === 'in_progress').length}
              </div>
            </div>
            <div className="p-4 bg-slate-900 border border-purple-500/30 rounded-2xl">
              <div className="text-[10px] font-black uppercase text-purple-400">Admin Replied</div>
              <div className="text-xl font-black text-purple-300 mt-1">
                {tickets.filter((t) => t.status === 'admin_replied').length}
              </div>
            </div>
            <div className="p-4 bg-slate-900 border border-emerald-500/30 rounded-2xl">
              <div className="text-[10px] font-black uppercase text-emerald-400">Resolved Today</div>
              <div className="text-xl font-black text-emerald-300 mt-1">
                {tickets.filter((t) => t.status === 'resolved' || t.status === 'closed').length}
              </div>
            </div>
          </div>

          {/* FILTER CONTROLS */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 border border-slate-800 p-4 rounded-2xl text-xs">
            {/* Queue Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto">
              <button
                onClick={() => setQueueFilter('all')}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                  queueFilter === 'all' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                All ({tickets.length})
              </button>
              <button
                onClick={() => setQueueFilter('awaiting_admin')}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                  queueFilter === 'awaiting_admin' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                Awaiting Admin
              </button>
              <button
                onClick={() => setQueueFilter('in_progress')}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                  queueFilter === 'in_progress' ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                In Progress
              </button>
              <button
                onClick={() => setQueueFilter('unassigned')}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                  queueFilter === 'unassigned' ? 'bg-purple-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                Unassigned ({tickets.filter((t) => !t.assignedAgent).length})
              </button>
            </div>

            {/* Department & Search */}
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="p-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white"
              >
                <option value="all">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
                <input
                  type="text"
                  placeholder="Filter ticket #, user, subject..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>
          </div>

          {/* TWO COLUMN WORKBENCH */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* LEFT: TICKETS QUEUE (4 cols) */}
            <div className="lg:col-span-4 space-y-2.5 max-h-[850px] overflow-y-auto pr-1">
              {filteredTickets.length === 0 ? (
                <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-2xl text-slate-400 text-xs">
                  No tickets found in this view.
                </div>
              ) : (
                filteredTickets.map((t) => {
                  const isSelected = activeTicket?.id === t.id;
                  return (
                    <div
                      key={t.id}
                      onClick={() => setSelectedTicketId(t.id)}
                      className={`p-4 rounded-2xl border cursor-pointer transition-all space-y-2.5 relative ${
                        isSelected
                          ? 'bg-slate-900 border-indigo-500 ring-1 ring-indigo-500 shadow-xl'
                          : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 hover:bg-slate-900'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-black text-indigo-400">{t.ticketNumber}</span>
                          {getPriorityBadge(t.priority)}
                        </div>
                        {getStatusBadge(t.status)}
                      </div>

                      <div>
                        <h4 className="font-bold text-white text-xs line-clamp-2">{t.subject}</h4>
                        <div className="text-[11px] text-slate-400 mt-1 flex items-center justify-between">
                          <span>{t.customerName}</span>
                          <span className="text-[10px] text-slate-500">{t.customerEmail}</span>
                        </div>
                      </div>

                      {t.serviceRelated && (
                        <div className="text-[10px] text-indigo-300/80 font-mono bg-indigo-950/40 px-2 py-0.5 rounded border border-indigo-900/30 truncate">
                          {t.serviceRelated}
                        </div>
                      )}

                      <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-500">
                        <span className="text-slate-400 font-bold">{t.department}</span>
                        <div className="flex items-center gap-2">
                          {t.internalNotesCount && t.internalNotesCount > 0 ? (
                            <span className="text-amber-400 font-bold flex items-center gap-0.5">
                              <Lock className="w-2.5 h-2.5" /> {t.internalNotesCount}
                            </span>
                          ) : null}
                          <span>{t.updatedAt || t.createdAt}</span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* RIGHT: TICKET DETAIL & WORKBENCH CHAT (8 cols) */}
            <div className="lg:col-span-8">
              {activeTicket ? (
                <div className="bg-slate-900 border border-slate-800 rounded-3xl shadow-xl flex flex-col h-[850px] overflow-hidden text-white">
                  {/* HEADER & QUICK ASSIGN CONTROLS */}
                  <div className="p-5 border-b border-slate-800 bg-slate-950/60 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-base font-black text-indigo-400">{activeTicket.ticketNumber}</span>
                          {getStatusBadge(activeTicket.status)}
                          {getPriorityBadge(activeTicket.priority)}
                          <span className="px-2.5 py-0.5 rounded-lg text-xs font-extrabold bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                            {activeTicket.department}
                          </span>
                        </div>
                        <h3 className="text-lg font-black text-white mt-1">{activeTicket.subject}</h3>
                        <p className="text-xs text-slate-400">
                          Customer: <strong className="text-slate-200">{activeTicket.customerName}</strong> ({activeTicket.customerEmail})
                        </p>
                      </div>

                      {/* QUICK STATUS & PRIORITY DROPDOWNS */}
                      <div className="flex items-center gap-2">
                        <select
                          value={activeTicket.status}
                          onChange={(e: any) => systemDatabase.updateTicketStatus(activeTicket.id, e.target.value, undefined, currentStaffName)}
                          className="p-2 bg-slate-900 border border-slate-700 rounded-xl text-xs font-bold text-slate-200 focus:outline-none"
                        >
                          <option value="awaiting_admin">Awaiting Admin</option>
                          <option value="in_progress">In Progress</option>
                          <option value="admin_replied">Admin Replied</option>
                          <option value="resolved">Resolved</option>
                          <option value="closed">Closed</option>
                          <option value="escalated">Escalated</option>
                        </select>

                        <select
                          value={activeTicket.priority}
                          onChange={(e: any) => systemDatabase.updateTicketPriority(activeTicket.id, e.target.value, currentStaffName)}
                          className="p-2 bg-slate-900 border border-slate-700 rounded-xl text-xs font-bold text-slate-200 focus:outline-none"
                        >
                          <option value="low">Low Priority</option>
                          <option value="normal">Normal Priority</option>
                          <option value="high">High Priority</option>
                          <option value="urgent">Urgent Priority</option>
                        </select>
                      </div>
                    </div>

                    {/* 360 SERVICE & PAYMENT CONTEXT INSPECTOR */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-slate-950 rounded-2xl border border-slate-800/80 text-xs">
                      {/* Linked Service */}
                      <div className="space-y-0.5">
                        <div className="text-[10px] font-black uppercase text-slate-500 flex items-center gap-1">
                          <Server className="w-3 h-3 text-indigo-400" /> Linked Service
                        </div>
                        <div className="font-bold text-slate-200 truncate">{activeTicket.serviceRelated || 'General Inquiry'}</div>
                        {activeTicket.serviceInfo?.ipAddress && (
                          <div className="text-[10px] text-slate-400 font-mono">IP: {activeTicket.serviceInfo.ipAddress}</div>
                        )}
                      </div>

                      {/* Payment Context */}
                      <div className="space-y-0.5">
                        <div className="text-[10px] font-black uppercase text-slate-500 flex items-center gap-1">
                          <Receipt className="w-3 h-3 text-emerald-400" /> Payment & Invoice
                        </div>
                        <div className="font-bold text-slate-200">
                          {activeTicket.paymentInfo ? (
                            <span className="text-emerald-400 flex items-center gap-1">
                              <Check className="w-3 h-3" /> {activeTicket.paymentInfo.invoiceNumber} (PAID - {activeTicket.paymentInfo.currency} {activeTicket.paymentInfo.amount})
                            </span>
                          ) : (
                            <span className="text-slate-400">No linked unpaid invoice</span>
                          )}
                        </div>
                      </div>

                      {/* SLA Target & Assignee */}
                      <div className="space-y-0.5">
                        <div className="text-[10px] font-black uppercase text-slate-500 flex items-center gap-1">
                          <UserCheck className="w-3 h-3 text-amber-400" /> Assigned Staff
                        </div>
                        <div className="font-bold text-slate-200 truncate">
                          {activeTicket.assignedAgent || 'Unassigned Queue'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* CHAT THREAD (CUSTOMER MESSAGES + INTERNAL STAFF NOTES) */}
                  <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-950/30">
                    {activeTicket.messages.map((msg, idx) => {
                      return (
                        <div
                          key={msg.id || idx}
                          className={`p-4 rounded-2xl border text-xs leading-relaxed space-y-2 ${
                            msg.isInternalNote
                              ? 'bg-amber-950/40 border-amber-500/40 text-amber-100 shadow-md ring-1 ring-amber-500/30'
                              : msg.isStaff
                              ? 'bg-slate-900 border-indigo-500/40 text-slate-100 ml-6'
                              : 'bg-slate-800/80 border-slate-700 text-slate-200 mr-6'
                          }`}
                        >
                          <div className="flex items-center justify-between font-bold border-b border-white/10 pb-1.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              {msg.isInternalNote ? (
                                <span className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 text-[9px] font-black uppercase flex items-center gap-1">
                                  <Lock className="w-2.5 h-2.5" /> Internal Staff Note
                                </span>
                              ) : msg.isStaff ? (
                                <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 text-[9px] font-black uppercase flex items-center gap-1">
                                  <ShieldCheck className="w-2.5 h-2.5" /> Staff Reply
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/40 text-[9px] font-black uppercase flex items-center gap-1">
                                  <User className="w-2.5 h-2.5" /> Customer Inquiry
                                </span>
                              )}
                              <span className="text-white font-extrabold">{msg.senderName}</span>
                              <span className="text-[10px] text-slate-400 font-normal">({msg.senderEmail})</span>
                            </div>
                            <span className="text-[10px] text-slate-400 font-mono">{msg.timestamp}</span>
                          </div>

                          <p className="whitespace-pre-wrap">{msg.content}</p>

                          {msg.diagnosticSnapshot && (
                            <div className="pt-2">
                              <DiagnosticSnapshotViewer snapshot={msg.diagnosticSnapshot} compact={true} />
                            </div>
                          )}

                          {msg.attachments && msg.attachments.length > 0 && (
                            <div className="flex items-center gap-2 flex-wrap pt-2">
                              {msg.attachments.map((att, i) => (
                                <div key={i} className="px-2.5 py-1 rounded bg-slate-950 text-[11px] font-mono flex items-center gap-1 border border-slate-800">
                                  <Paperclip className="w-3 h-3 text-slate-400" />
                                  <span>{att.name} ({att.sizeKb} KB)</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* REPLY & INTERNAL NOTE ACTION BAR */}
                  <form onSubmit={handleSendStaffMessage} className="p-4 border-t border-slate-800 bg-slate-950 space-y-3">
                    {/* Controls Row: Note Toggle, Canned Macros, AI Assistant */}
                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-3">
                        <label className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl cursor-pointer font-bold transition-all ${
                          isInternalNote ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:text-white'
                        }`}>
                          <input
                            type="checkbox"
                            checked={isInternalNote}
                            onChange={(e) => setIsInternalNote(e.target.checked)}
                            className="hidden"
                          />
                          <Lock className="w-3.5 h-3.5" />
                          <span>{isInternalNote ? 'Writing Internal Note' : 'Make Internal Note'}</span>
                        </label>

                        {/* Canned Responses dropdown */}
                        <select
                          onChange={(e) => {
                            if (e.target.value) handleInsertCannedResponse(e.target.value);
                          }}
                          defaultValue=""
                          className="p-1.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-300 font-bold"
                        >
                          <option value="" disabled>Insert Canned Macro...</option>
                          {cannedResponses.map((c) => (
                            <option key={c.id} value={c.content}>
                              [{c.category}] {c.title}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* AI Support Assistant Trigger */}
                      <button
                        type="button"
                        onClick={handleGenerateAiSuggestions}
                        disabled={isAiGenerating}
                        className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-extrabold text-xs flex items-center gap-1.5 shadow"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                        <span>{isAiGenerating ? 'Analyzing with AI...' : 'Generate AI Solution'}</span>
                      </button>
                    </div>

                    {/* AI Suggested Response Box */}
                    {aiDraftMessage && (
                      <div className="p-3 bg-purple-950/40 border border-purple-500/40 rounded-2xl text-xs space-y-2 animate-in fade-in">
                        <div className="flex items-center justify-between text-[11px] font-black text-purple-300 uppercase">
                          <span className="flex items-center gap-1">
                            <Sparkles className="w-3.5 h-3.5 text-amber-300" /> AI Suggested Solution
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setReplyMessage(aiDraftMessage);
                              setAiDraftMessage(null);
                            }}
                            className="px-2.5 py-1 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-[10px] font-bold"
                          >
                            Insert AI Draft into Box
                          </button>
                        </div>
                        <p className="text-slate-300 text-[11px] whitespace-pre-wrap">{aiDraftMessage}</p>
                      </div>
                    )}

                    {/* Textarea */}
                    <textarea
                      rows={3}
                      value={replyMessage}
                      onChange={(e) => setReplyMessage(e.target.value)}
                      placeholder={isInternalNote ? 'Write private internal note (hidden from customer)...' : 'Type public customer response...'}
                      className={`w-full p-3.5 rounded-2xl text-xs text-white focus:outline-none resize-none ${
                        isInternalNote
                          ? 'bg-amber-950/30 border border-amber-500/50 focus:border-amber-400'
                          : 'bg-slate-900 border border-slate-800 focus:border-indigo-500'
                      }`}
                    />

                    {/* Options & Submit */}
                    <div className="flex items-center justify-between text-xs">
                      {!isInternalNote && (
                        <div className="flex items-center gap-4 text-[11px] text-slate-400">
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={markAwaitingCustomer}
                              onChange={(e) => setMarkAwaitingCustomer(e.target.checked)}
                              className="accent-indigo-600 rounded"
                            />
                            <span>Mark as Admin Replied</span>
                          </label>
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={sendEmailNotification}
                              onChange={(e) => setSendEmailNotification(e.target.checked)}
                              className="accent-indigo-600 rounded"
                            />
                            <span>Dispatch Email Notification</span>
                          </label>
                        </div>
                      )}

                      <div className="flex items-center gap-2 ml-auto">
                        <button
                          type="submit"
                          disabled={!replyMessage.trim()}
                          className={`px-6 py-2.5 rounded-xl font-black text-xs shadow flex items-center gap-2 transition-all ${
                            isInternalNote
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                              : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                          }`}
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{isInternalNote ? 'Save Internal Note' : 'Post Customer Reply'}</span>
                        </button>
                      </div>
                    </div>
                  </form>
                </div>
              ) : (
                <div className="p-16 text-center bg-slate-900 border border-slate-800 rounded-3xl text-slate-400 text-xs flex flex-col items-center justify-center h-[600px]">
                  <LifeBuoy className="w-12 h-12 text-slate-600 mb-3" />
                  <h3 className="text-base font-extrabold text-white">Select a Support Ticket</h3>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm">
                    Choose any conversation from the queue to inspect 360 customer context and draft responses.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: DEPARTMENTS MANAGEMENT                                            */}
      {/* ========================================================================= */}
      {activeAdminSubTab === 'departments' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-white">Configured Support Departments</h3>
              <p className="text-xs text-slate-400">
                Define routing queues, default staff assignees, and SLA target response deadlines.
              </p>
            </div>
            <button
              onClick={() => {
                setEditingDept(null);
                setDeptName('');
                setDeptDesc('');
                setDeptEmail('');
                setDeptStaffList('Sarah Konadu, David Osei');
                setDeptSla(4);
                setDeptAutoAssign(true);
                setDeptAutoReply('');
                setShowDeptModal(true);
              }}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Add Department</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {departments.map((d) => (
              <div key={d.id} className="p-6 bg-slate-900 border border-slate-800 rounded-3xl space-y-4 text-white">
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="font-extrabold text-base">{d.name}</h4>
                    <p className="text-xs text-indigo-400 font-mono mt-0.5">{d.email}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    SLA: {d.slaHours}h
                  </span>
                </div>

                <p className="text-xs text-slate-400 leading-relaxed">{d.description}</p>

                <div className="pt-3 border-t border-slate-800 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-slate-400">
                    <span>Assigned Staff:</span>
                    <span className="font-bold text-slate-200">{d.assignedStaff.length} Agents</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-400">
                    <span>Auto-Assignment:</span>
                    <span className={d.autoAssignment ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                      {d.autoAssignment ? 'Enabled (Round-Robin)' : 'Manual Dispatch'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                  <button
                    onClick={() => {
                      setEditingDept(d);
                      setDeptName(d.name);
                      setDeptDesc(d.description);
                      setDeptEmail(d.email);
                      setDeptStaffList(d.assignedStaff.join(', '));
                      setDeptSla(d.slaHours);
                      setDeptAutoAssign(d.autoAssignment);
                      setDeptAutoReply(d.autoReplyTemplate || '');
                      setShowDeptModal(true);
                    }}
                    className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1"
                  >
                    <Edit className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    onClick={() => {
                      if (confirm(`Delete department ${d.name}?`)) {
                        systemDatabase.deleteSupportDepartment(d.id);
                        showToast(`Department deleted.`);
                      }
                    }}
                    className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs font-bold"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: KNOWLEDGE BASE MANAGER                                            */}
      {/* ========================================================================= */}
      {activeAdminSubTab === 'kb_manager' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-white">Knowledge Base Articles</h3>
              <p className="text-xs text-slate-400">Create and curate client self-service tutorials and DNS guides.</p>
            </div>
            <button
              onClick={() => {
                setEditingKbArticle(null);
                setKbTitle('');
                setKbCategory('Domains');
                setKbExcerpt('');
                setKbContent('');
                setKbTags('nameservers, dns');
                setShowKbModal(true);
              }}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Create Article</span>
            </button>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden">
            <table className="w-full text-left text-xs text-white">
              <thead className="bg-slate-950 text-slate-400 uppercase font-black text-[10px] border-b border-slate-800">
                <tr>
                  <th className="p-4">Title</th>
                  <th className="p-4">Category</th>
                  <th className="p-4">Views</th>
                  <th className="p-4">Helpful Votes</th>
                  <th className="p-4">Last Updated</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {kbArticles.map((art) => (
                  <tr key={art.id} className="hover:bg-slate-800/50">
                    <td className="p-4 font-bold">{art.title}</td>
                    <td className="p-4">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-indigo-300 font-mono text-[10px]">
                        {art.category}
                      </span>
                    </td>
                    <td className="p-4 font-mono">{art.viewsCount}</td>
                    <td className="p-4 font-mono text-emerald-400">{art.helpfulCount} 👍</td>
                    <td className="p-4 text-slate-400">{art.updatedAt}</td>
                    <td className="p-4 text-right space-x-2">
                      <button
                        onClick={() => {
                          setEditingKbArticle(art);
                          setKbTitle(art.title);
                          setKbCategory(art.category);
                          setKbExcerpt(art.excerpt);
                          setKbContent(art.content);
                          setKbTags(art.tags.join(', '));
                          setShowKbModal(true);
                        }}
                        className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 font-bold"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => {
                          if (confirm(`Remove article "${art.title}"?`)) {
                            systemDatabase.deleteKnowledgeBaseArticle(art.id);
                            showToast('Article removed.');
                          }
                        }}
                        className="px-2.5 py-1 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 rounded-lg font-bold"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: CANNED RESPONSES / MACROS                                         */}
      {/* ========================================================================= */}
      {activeAdminSubTab === 'canned_responses' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-white">Pre-written Canned Responses & Macros</h3>
              <p className="text-xs text-slate-400">Save standard diagnostic replies for instant insertion during chat.</p>
            </div>
            <button
              onClick={() => {
                setEditingCanned(null);
                setCannedTitle('');
                setCannedCategory('Technical');
                setCannedContent('');
                setShowCannedModal(true);
              }}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Add Canned Macro</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {cannedResponses.map((item) => (
              <div key={item.id} className="p-5 bg-slate-900 border border-slate-800 rounded-2xl space-y-3 text-white">
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 text-[10px] font-mono font-bold uppercase">
                    {item.category}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setEditingCanned(item);
                        setCannedTitle(item.title);
                        setCannedCategory(item.category);
                        setCannedContent(item.content);
                        setShowCannedModal(true);
                      }}
                      className="text-slate-400 hover:text-white"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        systemDatabase.deleteCannedResponse(item.id);
                        showToast('Canned response deleted.');
                      }}
                      className="text-rose-400 hover:text-rose-300"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <h4 className="font-extrabold text-sm">{item.title}</h4>
                <p className="text-xs text-slate-400 whitespace-pre-wrap line-clamp-4 bg-slate-950 p-3 rounded-xl border border-slate-800/80 font-mono">
                  {item.content}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 5: SLA TARGETS & POLICIES                                            */}
      {/* ========================================================================= */}
      {activeAdminSubTab === 'sla_settings' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-white">SLA Rules & Escalation Thresholds</h3>
              <p className="text-xs text-slate-400">Guaranteed maximum response hours per department and priority.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {slaRules.map((rule) => (
              <div key={rule.id} className="p-5 bg-slate-900 border border-slate-800 rounded-2xl space-y-3 text-white">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs">{rule.department}</span>
                  {getPriorityBadge(rule.priority)}
                </div>

                <div className="text-2xl font-black text-indigo-400 font-mono">
                  {rule.targetResponseHours} <span className="text-xs font-normal text-slate-400">Hours</span>
                </div>

                <div className="text-[11px] text-slate-400 pt-2 border-t border-slate-800">
                  Escalates after: <strong className="text-rose-400">{rule.escalateAfterHours}h</strong>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: DEPARTMENT CONFIGURATION                                          */}
      {/* ========================================================================= */}
      {showDeptModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-5 text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-extrabold text-base">
                {editingDept ? 'Edit Support Department' : 'Create Support Department'}
              </h3>
              <button onClick={() => setShowDeptModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDepartment} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Department Name *</label>
                <input
                  type="text"
                  required
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  placeholder="e.g. Technical Support, Enterprise Desk"
                  className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Department Email</label>
                <input
                  type="email"
                  value={deptEmail}
                  onChange={(e) => setDeptEmail(e.target.value)}
                  placeholder="support@celoxaghana.online"
                  className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={deptDesc}
                  onChange={(e) => setDeptDesc(e.target.value)}
                  placeholder="What inquiries should route to this department?"
                  className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">SLA Target (Hours)</label>
                  <input
                    type="number"
                    min="1"
                    max="72"
                    value={deptSla}
                    onChange={(e) => setDeptSla(parseInt(e.target.value) || 4)}
                    className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white font-mono font-bold"
                  />
                </div>

                <div className="flex flex-col justify-end">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-300 p-3 bg-slate-950 border border-slate-800 rounded-xl cursor-pointer">
                    <input
                      type="checkbox"
                      checked={deptAutoAssign}
                      onChange={(e) => setDeptAutoAssign(e.target.checked)}
                      className="accent-indigo-600"
                    />
                    <span>Auto-Assignment</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Assigned Staff Members (comma-separated)</label>
                <input
                  type="text"
                  value={deptStaffList}
                  onChange={(e) => setDeptStaffList(e.target.value)}
                  placeholder="Sarah Konadu, David Osei, Gideon Baffour"
                  className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowDeptModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow"
                >
                  Save Department
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: KNOWLEDGE BASE ARTICLE FORM                                       */}
      {/* ========================================================================= */}
      {showKbModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-7 space-y-5 text-white shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-extrabold text-base">
                {editingKbArticle ? 'Edit Knowledge Base Article' : 'Create Knowledge Base Article'}
              </h3>
              <button onClick={() => setShowKbModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!kbTitle.trim() || !kbContent.trim()) return;

                const article: KnowledgeBaseArticle = {
                  id: editingKbArticle?.id || `kb-${Date.now()}`,
                  title: kbTitle.trim(),
                  slug: kbTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
                  category: kbCategory,
                  excerpt: kbExcerpt.trim() || kbTitle,
                  content: kbContent.trim(),
                  viewsCount: editingKbArticle?.viewsCount || 0,
                  helpfulCount: editingKbArticle?.helpfulCount || 0,
                  tags: kbTags.split(',').map((t) => t.trim()).filter(Boolean),
                  updatedAt: new Date().toISOString().slice(0, 10),
                };

                systemDatabase.saveKnowledgeBaseArticle(article);
                setShowKbModal(false);
                setEditingKbArticle(null);
                showToast(`Article "${article.title}" saved.`);
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Article Title *</label>
                <input
                  type="text"
                  required
                  value={kbTitle}
                  onChange={(e) => setKbTitle(e.target.value)}
                  placeholder="e.g. How to Configure Cloudflare DNS with Celoxa"
                  className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Category</label>
                  <select
                    value={kbCategory}
                    onChange={(e) => setKbCategory(e.target.value)}
                    className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white"
                  >
                    <option value="Domains">Domains</option>
                    <option value="Hosting">Hosting</option>
                    <option value="Billing">Billing</option>
                    <option value="cPanel & DNS">cPanel & DNS</option>
                    <option value="General">General</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Tags (comma-separated)</label>
                  <input
                    type="text"
                    value={kbTags}
                    onChange={(e) => setKbTags(e.target.value)}
                    placeholder="dns, ssl, nameservers"
                    className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Excerpt / Brief Summary</label>
                <input
                  type="text"
                  value={kbExcerpt}
                  onChange={(e) => setKbExcerpt(e.target.value)}
                  placeholder="One sentence description shown on cards"
                  className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Article Content (Markdown Supported) *</label>
                <textarea
                  rows={8}
                  required
                  value={kbContent}
                  onChange={(e) => setKbContent(e.target.value)}
                  placeholder="Write tutorial steps, guides, code snippets..."
                  className="w-full p-3.5 bg-slate-950 border border-slate-800 rounded-2xl text-xs text-white font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowKbModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow"
                >
                  Save Article
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: CANNED RESPONSE MACRO FORM                                        */}
      {/* ========================================================================= */}
      {showCannedModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-extrabold text-base">
                {editingCanned ? 'Edit Canned Macro' : 'New Canned Macro'}
              </h3>
              <button onClick={() => setShowCannedModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!cannedTitle.trim() || !cannedContent.trim()) return;

                const template: CannedResponseTemplate = {
                  id: editingCanned?.id || `crt-${Date.now()}`,
                  title: cannedTitle.trim(),
                  category: cannedCategory,
                  content: cannedContent.trim(),
                };

                systemDatabase.saveCannedResponse(template);
                setShowCannedModal(false);
                setEditingCanned(null);
                showToast(`Canned macro "${template.title}" saved.`);
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block font-bold text-slate-300 mb-1">Macro Title *</label>
                <input
                  type="text"
                  required
                  value={cannedTitle}
                  onChange={(e) => setCannedTitle(e.target.value)}
                  placeholder="e.g. DNS Propagation Notice"
                  className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">Category</label>
                <select
                  value={cannedCategory}
                  onChange={(e) => setCannedCategory(e.target.value)}
                  className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white"
                >
                  <option value="Technical">Technical</option>
                  <option value="Domains">Domains</option>
                  <option value="Hosting">Hosting</option>
                  <option value="Billing">Billing</option>
                  <option value="General">General</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">Macro Content *</label>
                <textarea
                  rows={5}
                  required
                  value={cannedContent}
                  onChange={(e) => setCannedContent(e.target.value)}
                  placeholder="Insert pre-written response text..."
                  className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCannedModal(false)}
                  className="px-4 py-2 font-bold text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-black rounded-xl shadow"
                >
                  Save Macro
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
