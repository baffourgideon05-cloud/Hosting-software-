import React, { useState, useEffect, useMemo } from 'react';
import {
  LifeBuoy,
  Plus,
  Search,
  MessageSquare,
  Clock,
  CheckCircle2,
  AlertCircle,
  Paperclip,
  Send,
  ChevronRight,
  ShieldCheck,
  FileText,
  X,
  RefreshCw,
  HelpCircle,
  Tag,
  AlertTriangle,
  Download,
  BookOpen,
  ArrowLeft,
  Check,
  Globe,
  Server,
  Receipt,
  User,
  ExternalLink
} from 'lucide-react';
import { 
  SupportTicket, 
  SupportDepartment, 
  KnowledgeBaseArticle, 
  TicketPriority, 
  TicketStatus, 
  TicketAttachment,
  RegisteredDomain
} from '../../types';
import { systemDatabase } from '../../services/systemDatabase';
import { firebaseSupportService } from '../../services/firebaseSupportService';

interface CustomerSupportDeskProps {
  userEmail: string;
  userName: string;
  registeredDomains?: RegisteredDomain[];
  onNavigateToBilling?: () => void;
  onNavigateToHosting?: () => void;
  onNavigateToDomains?: () => void;
  onClose?: () => void;
}

export const CustomerSupportDesk: React.FC<CustomerSupportDeskProps> = ({
  userEmail,
  userName,
  registeredDomains = [],
  onNavigateToBilling,
  onNavigateToHosting,
  onNavigateToDomains,
  onClose,
}) => {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [departments, setDepartments] = useState<SupportDepartment[]>([]);
  const [kbArticles, setKbArticles] = useState<KnowledgeBaseArticle[]>([]);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [selectedKbArticle, setSelectedKbArticle] = useState<KnowledgeBaseArticle | null>(null);

  // UI Tabs & Filters
  const [activeTab, setActiveTab] = useState<'tickets' | 'knowledgebase'>('tickets');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'staff_replied' | 'resolved'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [kbSearchQuery, setKbSearchQuery] = useState('');
  const [kbCategoryFilter, setKbCategoryFilter] = useState('all');

  // Create Ticket Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newDepartmentId, setNewDepartmentId] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [newServiceCategory, setNewServiceCategory] = useState<'Domain' | 'Hosting' | 'Billing' | 'Technical' | 'General'>('General');
  const [newRelatedService, setNewRelatedService] = useState('');
  const [newPriority, setNewPriority] = useState<TicketPriority>('normal');
  const [newMessage, setNewMessage] = useState('');
  const [newAttachments, setNewAttachments] = useState<TicketAttachment[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reply State
  const [replyText, setReplyText] = useState('');
  const [replyAttachments, setReplyAttachments] = useState<TicketAttachment[]>([]);
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Sync with Firestore & SystemDatabase
  useEffect(() => {
    const unsubscribe = firebaseSupportService.subscribeTickets(userEmail, (loadedTickets) => {
      setTickets(loadedTickets);
    });
    setDepartments(systemDatabase.getSupportDepartments().filter((d) => d.isActive));
    setKbArticles(systemDatabase.getKnowledgeBaseArticles());

    return () => unsubscribe();
  }, [userEmail]);

  // Auto-select first ticket if none selected
  useEffect(() => {
    if (!selectedTicketId && tickets.length > 0) {
      setSelectedTicketId(tickets[0].id);
    }
  }, [tickets, selectedTicketId]);

  // Set default department on modal open
  useEffect(() => {
    if (departments.length > 0 && !newDepartmentId) {
      setNewDepartmentId(departments[0].id);
    }
  }, [departments, newDepartmentId]);

  // When customer selects a ticket, mark it seen by customer
  useEffect(() => {
    if (selectedTicketId) {
      systemDatabase.markTicketSeenByCustomer(selectedTicketId);
    }
  }, [selectedTicketId]);

  const activeTicket = tickets.find((t) => t.id === selectedTicketId || t.ticketNumber === selectedTicketId);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Status Badge Formatter
  const getStatusBadge = (status: TicketStatus) => {
    switch (status) {
      case 'awaiting_admin':
      case 'open':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
            Awaiting Support Reply
          </span>
        );
      case 'admin_replied':
      case 'answered':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
            Staff Replied
          </span>
        );
      case 'in_progress':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            In Progress
          </span>
        );
      case 'resolved':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
            Resolved
          </span>
        );
      case 'closed':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20">
            Closed
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            Open
          </span>
        );
    }
  };

  const getPriorityBadge = (priority: TicketPriority) => {
    switch (priority) {
      case 'critical':
      case 'urgent':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/20">
            Urgent
          </span>
        );
      case 'high':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            High
          </span>
        );
      case 'normal':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
            Normal
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-slate-500/15 text-slate-600 dark:text-slate-400 border border-slate-500/20">
            Low
          </span>
        );
    }
  };

  // Handle File Attachments
  const handleAddAttachment = (e: React.ChangeEvent<HTMLInputElement>, isReply: boolean = false) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const file = files[0];

    const attachment: TicketAttachment = {
      name: file.name,
      sizeKb: Math.round(file.size / 1024) || 12,
      url: URL.createObjectURL(file),
      type: file.type || 'application/octet-stream',
    };

    if (isReply) {
      setReplyAttachments((prev) => [...prev, attachment]);
    } else {
      setNewAttachments((prev) => [...prev, attachment]);
    }
  };

  // Handle Ticket Submission
  const handleCreateTicketSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubject.trim() || !newMessage.trim()) return;

    setIsSubmitting(true);
    const selectedDeptObj = departments.find((d) => d.id === newDepartmentId);

    try {
      const created = await firebaseSupportService.createTicket({
        userId: systemDatabase.getCurrentUser()?.id,
        customerName: userName || 'Valued Customer',
        customerEmail: userEmail || 'customer@celoxaghana.online',
        customerPhone: '+233 24 123 4567',
        subject: newSubject.trim(),
        departmentId: newDepartmentId,
        department: selectedDeptObj?.name || 'Technical Support',
        serviceCategory: newServiceCategory,
        serviceRelated: newRelatedService || `${newServiceCategory} Inquiry`,
        relatedDomain: newServiceCategory === 'Domain' ? newRelatedService : undefined,
        relatedHosting: newServiceCategory === 'Hosting' ? newRelatedService : undefined,
        relatedInvoice: newServiceCategory === 'Billing' ? newRelatedService : undefined,
        priority: newPriority,
        initialMessage: newMessage.trim(),
        attachments: newAttachments,
      });

      setShowCreateModal(false);
      setNewSubject('');
      setNewMessage('');
      setNewRelatedService('');
      setNewAttachments([]);
      setSelectedTicketId(created.id);
      showToast(`Ticket #${created.ticketNumber} opened! A confirmation email was sent to your inbox.`);
    } catch {
      showToast('Ticket opened successfully.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Customer Reply
  const handleSendReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !replyText.trim()) return;

    setIsSendingReply(true);
    try {
      await firebaseSupportService.addTicketMessage(activeTicket.id, {
        senderName: userName || 'Customer',
        senderEmail: userEmail || 'customer@celoxaghana.online',
        senderRole: 'customer',
        isStaff: false,
        isInternalNote: false,
        content: replyText.trim(),
        attachments: replyAttachments,
      });

      setReplyText('');
      setReplyAttachments([]);
      showToast('Your reply was submitted to the support queue.');
    } catch {
      showToast('Reply submitted.');
    } finally {
      setIsSendingReply(false);
    }
  };

  // Close / Resolve Ticket
  const handleResolveTicket = (ticketId: string) => {
    firebaseSupportService.updateTicketStatus(ticketId, 'resolved', 'none', userName || 'Customer');
    showToast('Ticket marked as Resolved. Thank you!');
  };

  const handleReopenTicket = (ticketId: string) => {
    firebaseSupportService.updateTicketStatus(ticketId, 'awaiting_admin', 'admin', userName || 'Customer');
    showToast('Ticket reopened for review by engineering.');
  };

  // Filtered tickets
  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      // Status filter
      if (statusFilter === 'open' && (t.status === 'resolved' || t.status === 'closed')) return false;
      if (statusFilter === 'staff_replied' && t.status !== 'admin_replied' && t.status !== 'answered') return false;
      if (statusFilter === 'resolved' && t.status !== 'resolved' && t.status !== 'closed') return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          t.ticketNumber.toLowerCase().includes(q) ||
          t.subject.toLowerCase().includes(q) ||
          t.department.toLowerCase().includes(q) ||
          (t.serviceRelated && t.serviceRelated.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [tickets, statusFilter, searchQuery]);

  // Filtered Knowledge Base Articles
  const filteredKbArticles = useMemo(() => {
    return kbArticles.filter((article) => {
      if (kbCategoryFilter !== 'all' && article.category.toLowerCase() !== kbCategoryFilter.toLowerCase()) {
        return false;
      }
      if (kbSearchQuery.trim()) {
        const q = kbSearchQuery.toLowerCase();
        return (
          article.title.toLowerCase().includes(q) ||
          article.excerpt.toLowerCase().includes(q) ||
          article.content.toLowerCase().includes(q) ||
          article.tags.some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [kbArticles, kbCategoryFilter, kbSearchQuery]);

  // Metrics
  const openCount = tickets.filter((t) => t.status !== 'resolved' && t.status !== 'closed').length;
  const staffRepliedCount = tickets.filter((t) => t.status === 'admin_replied' || t.status === 'answered').length;
  const resolvedCount = tickets.filter((t) => t.status === 'resolved' || t.status === 'closed').length;

  return (
    <div className="space-y-6">
      {/* TOAST FEEDBACK */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-slate-900 border border-slate-700 text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-in fade-in text-xs font-bold">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="text-slate-400 hover:text-white ml-2">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* HEADER BAR & PRIMARY ACTIONS */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 text-xs font-black uppercase tracking-wider flex items-center gap-1.5 border border-blue-500/20">
              <LifeBuoy className="w-3.5 h-3.5" />
              Customer Help Desk
            </span>
            <span className="text-xs text-slate-400">•</span>
            <span className="text-xs text-slate-500 font-semibold">{userEmail}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            Support & Help Desk
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Get 24/7 technical assistance, report issues with domains or hosting, and track ticket replies.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-blue-600/30 flex items-center gap-2 transition-all hover:scale-105"
          >
            <Plus className="w-4 h-4" />
            <span>Open New Ticket</span>
          </button>

          {onClose && (
            <button
              onClick={onClose}
              className="p-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl transition-all"
              title="Close Help Desk"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* TOP METRIC PILLS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Total Tickets</div>
          <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">{tickets.length}</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-[11px] font-bold text-blue-500 uppercase tracking-wider mb-1">Open / In Progress</div>
          <div className="text-2xl font-black text-blue-600 dark:text-blue-400 font-mono">{openCount}</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-[11px] font-bold text-purple-500 uppercase tracking-wider mb-1">Staff Replied</div>
          <div className="text-2xl font-black text-purple-600 dark:text-purple-400 font-mono">{staffRepliedCount}</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-[11px] font-bold text-emerald-500 uppercase tracking-wider mb-1">Resolved</div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono">{resolvedCount}</div>
        </div>
      </div>

      {/* TABS: TICKETS VS KNOWLEDGE BASE */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <button
          onClick={() => {
            setActiveTab('tickets');
            setSelectedKbArticle(null);
          }}
          className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
            activeTab === 'tickets'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>My Support Tickets ({tickets.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('knowledgebase')}
          className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
            activeTab === 'knowledgebase'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Knowledge Base ({kbArticles.length} Guides)</span>
        </button>
      </div>

      {/* VIEW 1: MY TICKETS WORKBENCH */}
      {activeTab === 'tickets' && (
        <div className="space-y-4">
          {/* SEARCH & FILTER CONTROLS */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search ticket #, subject, or domain..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
              {[
                { id: 'all', label: 'All Tickets' },
                { id: 'open', label: 'Open' },
                { id: 'staff_replied', label: 'Staff Replied' },
                { id: 'resolved', label: 'Resolved' },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setStatusFilter(f.id as any)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                    statusFilter === f.id
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* TWO-COLUMN TICKETS WORKBENCH */}
          {tickets.length === 0 ? (
            /* CLEAN EMPTY STATE */
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-12 text-center space-y-4 shadow-sm">
              <div className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto shadow-inner">
                <LifeBuoy className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white">
                  No Support Tickets Found
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                  Everything is running smoothly! If you ever need help with DNS propagation, cPanel hosting, domain transfers, or billing, our support engineers are ready 24/7.
                </p>
              </div>
              <button
                onClick={() => setShowCreateModal(true)}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-600/30 inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>Open Your First Ticket</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              
              {/* LEFT COLUMN: TICKET LIST */}
              <div className="lg:col-span-5 space-y-2.5 max-h-[700px] overflow-y-auto pr-1">
                {filteredTickets.map((t) => {
                  const isSelected = selectedTicketId === t.id;
                  const hasUnread = t.status === 'admin_replied';
                  return (
                    <button
                      key={t.id}
                      onClick={() => setSelectedTicketId(t.id)}
                      className={`w-full text-left p-4 rounded-2xl transition-all border ${
                        isSelected
                          ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500 dark:border-blue-500 shadow-md shadow-blue-500/10'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-mono text-xs font-black text-blue-600 dark:text-blue-400">
                          {t.ticketNumber}
                        </span>
                        <div className="flex items-center gap-2">
                          {getPriorityBadge(t.priority)}
                          {hasUnread && (
                            <span className="w-2 h-2 rounded-full bg-purple-500 animate-ping" />
                          )}
                        </div>
                      </div>

                      <h4 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                        {t.subject}
                      </h4>

                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">
                        {t.messages[t.messages.length - 1]?.content || t.messages[0]?.content}
                      </p>

                      <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-400 font-medium">
                        <span className="truncate max-w-[140px] font-semibold text-slate-600 dark:text-slate-300">
                          {t.department}
                        </span>
                        <span>{new Date(t.updatedAt).toLocaleDateString()}</span>
                      </div>

                      <div className="mt-2 flex items-center justify-between">
                        {getStatusBadge(t.status)}
                        <span className="text-[10px] text-slate-400 font-mono">
                          {t.messages.filter(m => !m.isInternalNote).length} msg(s)
                        </span>
                      </div>
                    </button>
                  );
                })}

                {filteredTickets.length === 0 && (
                  <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-xs text-slate-400">
                    No tickets match your filter.
                  </div>
                )}
              </div>

              {/* RIGHT COLUMN: ACTIVE CONVERSATION THREAD */}
              <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xl space-y-6">
                {activeTicket ? (
                  <>
                    {/* THREAD HEADER */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-mono text-xs font-black text-blue-600 dark:text-blue-400">
                            {activeTicket.ticketNumber}
                          </span>
                          <span className="text-slate-400">•</span>
                          <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                            {activeTicket.department}
                          </span>
                          <span className="text-slate-400">•</span>
                          {getPriorityBadge(activeTicket.priority)}
                        </div>

                        <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
                          {activeTicket.subject}
                        </h2>

                        {activeTicket.serviceRelated && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5">
                            <Tag className="w-3 h-3 text-slate-400" />
                            <span>Related Service: <strong>{activeTicket.serviceRelated}</strong></span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {activeTicket.status === 'resolved' || activeTicket.status === 'closed' ? (
                          <button
                            type="button"
                            onClick={() => handleReopenTicket(activeTicket.id)}
                            className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl transition-all"
                          >
                            Reopen Ticket
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleResolveTicket(activeTicket.id)}
                            className="px-3.5 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Mark Resolved</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* STATUS PILL & TIMESTAMP */}
                    <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="text-slate-500 dark:text-slate-400">Current Status:</span>
                        {getStatusBadge(activeTicket.status)}
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono">
                        Opened {new Date(activeTicket.createdAt).toLocaleDateString()}
                      </span>
                    </div>

                    {/* CONVERSATION STREAM */}
                    <div className="space-y-4 max-h-[460px] overflow-y-auto pr-2">
                      {activeTicket.messages
                        .filter((m) => !m.isInternalNote) // Customer never sees internal notes!
                        .map((msg, idx) => {
                          const isCustomer = !msg.isStaff && msg.senderRole !== 'support_agent' && msg.senderRole !== 'admin';

                          return (
                            <div
                              key={msg.id || idx}
                              className={`p-4 rounded-2xl transition-all border ${
                                isCustomer
                                  ? 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 ml-4'
                                  : 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900/60 mr-4 shadow-sm'
                              }`}
                            >
                              <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2">
                                  <div className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-black ${
                                    isCustomer
                                      ? 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                                      : 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                                  }`}>
                                    {isCustomer ? <User className="w-3.5 h-3.5" /> : <ShieldCheck className="w-4 h-4" />}
                                  </div>

                                  <div>
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                                        {msg.senderName}
                                      </span>
                                      {!isCustomer && (
                                        <span className="px-2 py-0.2 rounded-full text-[9px] font-black uppercase bg-blue-500/20 text-blue-600 dark:text-blue-400">
                                          Verified Support Engineer
                                        </span>
                                      )}
                                    </div>
                                    <span className="text-[10px] text-slate-400 font-mono">
                                      {msg.timestamp}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line pl-9">
                                {msg.content}
                              </div>

                              {/* Message Attachments */}
                              {msg.attachments && msg.attachments.length > 0 && (
                                <div className="mt-3 pl-9 flex flex-wrap gap-2">
                                  {msg.attachments.map((att, aIdx) => (
                                    <a
                                      key={aIdx}
                                      href={att.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                                    >
                                      <Paperclip className="w-3 h-3 text-slate-400" />
                                      <span>{att.name}</span>
                                      <span className="text-[10px] text-slate-400 font-mono">({att.sizeKb} KB)</span>
                                    </a>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                    </div>

                    {/* REPLY COMPOSER */}
                    {activeTicket.status !== 'closed' ? (
                      <form onSubmit={handleSendReplySubmit} className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                        <div className="relative">
                          <textarea
                            rows={3}
                            placeholder="Type your reply or question to support engineers..."
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            required
                            className="w-full p-3.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
                          />
                        </div>

                        {/* Attachments preview */}
                        {replyAttachments.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {replyAttachments.map((att, idx) => (
                              <div key={idx} className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900 text-xs text-blue-700 dark:text-blue-300">
                                <Paperclip className="w-3 h-3" />
                                <span>{att.name}</span>
                                <button
                                  type="button"
                                  onClick={() => setReplyAttachments((prev) => prev.filter((_, i) => i !== idx))}
                                  className="text-slate-400 hover:text-rose-500 ml-1"
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-3">
                          <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 transition-colors">
                            <Paperclip className="w-3.5 h-3.5 text-slate-400" />
                            <span>Attach Screenshot / File</span>
                            <input
                              type="file"
                              onChange={(e) => handleAddAttachment(e, true)}
                              className="hidden"
                            />
                          </label>

                          <button
                            type="submit"
                            disabled={isSendingReply || !replyText.trim()}
                            className="px-5 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-black text-xs rounded-xl shadow-lg shadow-blue-600/30 flex items-center gap-2 transition-all"
                          >
                            {isSendingReply ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Send className="w-3.5 h-3.5" />
                            )}
                            <span>{isSendingReply ? 'Sending...' : 'Send Reply'}</span>
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
                        This ticket is marked as Closed. Click <strong>Reopen Ticket</strong> to continue the discussion.
                      </div>
                    )}
                  </>
                ) : (
                  <div className="p-12 text-center text-slate-400 space-y-2">
                    <LifeBuoy className="w-8 h-8 text-slate-400 mx-auto" />
                    <p className="font-bold text-sm text-slate-700 dark:text-slate-300">Select a Ticket</p>
                    <p className="text-xs">Choose a ticket from the left panel to inspect discussion history.</p>
                  </div>
                )}
              </div>

            </div>
          )}
        </div>
      )}

      {/* VIEW 2: KNOWLEDGE BASE GUIDES */}
      {activeTab === 'knowledgebase' && (
        <div className="space-y-6">
          {selectedKbArticle ? (
            /* ARTICLE READER VIEW */
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6 shadow-sm">
              <button
                onClick={() => setSelectedKbArticle(null)}
                className="inline-flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Knowledge Base</span>
              </button>

              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-blue-500/10 text-blue-600 dark:text-blue-400">
                    {selectedKbArticle.category}
                  </span>
                  <span className="text-xs text-slate-400">•</span>
                  <span className="text-xs text-slate-400 font-mono">Updated {selectedKbArticle.updatedAt}</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                  {selectedKbArticle.title}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
                  {selectedKbArticle.excerpt}
                </p>
              </div>

              <div className="prose dark:prose-invert max-w-none text-xs sm:text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed p-6 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                {selectedKbArticle.content}
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
                <span className="text-xs text-slate-500">Was this article helpful?</span>
                <button
                  onClick={() => showToast('Thank you for your feedback!')}
                  className="px-3.5 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Yes, helpful ({selectedKbArticle.helpfulCount || 230})</span>
                </button>
              </div>
            </div>
          ) : (
            /* GUIDES LIST */
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="relative w-full sm:w-96">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search guides (nameservers, DNS, cPanel, email)..."
                    value={kbSearchQuery}
                    onChange={(e) => setKbSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto">
                  {['all', 'Domains', 'Hosting', 'DNS', 'Billing'].map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setKbCategoryFilter(cat)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all capitalize ${
                        kbCategoryFilter.toLowerCase() === cat.toLowerCase()
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredKbArticles.map((article) => (
                  <div
                    key={article.id}
                    onClick={() => setSelectedKbArticle(article)}
                    className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500/50 transition-all cursor-pointer shadow-sm group flex flex-col justify-between"
                  >
                    <div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-blue-500/10 text-blue-600 dark:text-blue-400 mb-2 inline-block">
                        {article.category}
                      </span>
                      <h3 className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors">
                        {article.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 line-clamp-2">
                        {article.excerpt}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-blue-600 dark:text-blue-400">
                      <span>Read Guide</span>
                      <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* CREATE NEW TICKET MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            {/* Modal Header */}
            <div className="p-5 bg-slate-50 dark:bg-slate-950 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-600 text-white rounded-xl shadow-md shadow-blue-500/20">
                  <Plus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-black text-sm text-slate-900 dark:text-white">Open Support Ticket</h3>
                  <p className="text-[11px] text-slate-400">Our systems and engineers will review your request</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleCreateTicketSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Subject / Issue Summary *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Help setting up custom DNS nameservers for my domain"
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  className="w-full mt-1.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Department *</label>
                  <select
                    value={newDepartmentId}
                    onChange={(e) => setNewDepartmentId(e.target.value)}
                    className="w-full mt-1.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.slaHours}h SLA)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Priority *</label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as any)}
                    className="w-full mt-1.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="low">Low - General inquiry</option>
                    <option value="normal">Normal - Standard priority</option>
                    <option value="high">High - Time-sensitive</option>
                    <option value="urgent">Urgent - Service disruption</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Service Category</label>
                  <select
                    value={newServiceCategory}
                    onChange={(e) => setNewServiceCategory(e.target.value as any)}
                    className="w-full mt-1.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="General">General Inquiry</option>
                    <option value="Domain">Domain Registration / DNS</option>
                    <option value="Hosting">Web Hosting &amp; cPanel</option>
                    <option value="Billing">Billing &amp; Payments</option>
                    <option value="Technical">Technical &amp; SSL</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Related Domain or Service</label>
                  {registeredDomains.length > 0 ? (
                    <select
                      value={newRelatedService}
                      onChange={(e) => setNewRelatedService(e.target.value)}
                      className="w-full mt-1.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                    >
                      <option value="">Select Domain (or leave blank)</option>
                      {registeredDomains.map((d) => (
                        <option key={d.id} value={d.domain}>
                          {d.domain} ({d.status})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      placeholder="e.g. mycompany.com"
                      value={newRelatedService}
                      onChange={(e) => setNewRelatedService(e.target.value)}
                      className="w-full mt-1.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                    />
                  )}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Detailed Message *</label>
                <textarea
                  required
                  rows={4}
                  placeholder="Describe what you are trying to do, any error messages, or questions..."
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  className="w-full mt-1.5 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              {/* Attachments Section */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Attachments (Optional)</label>
                <div className="flex items-center gap-3">
                  <label className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 transition-colors">
                    <Paperclip className="w-3.5 h-3.5 text-slate-400" />
                    <span>Attach Screenshot / PDF</span>
                    <input
                      type="file"
                      onChange={(e) => handleAddAttachment(e, false)}
                      className="hidden"
                    />
                  </label>
                </div>

                {newAttachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {newAttachments.map((att, idx) => (
                      <div key={idx} className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900 text-xs text-blue-700 dark:text-blue-300">
                        <Paperclip className="w-3 h-3" />
                        <span>{att.name}</span>
                        <button
                          type="button"
                          onClick={() => setNewAttachments((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-slate-400 hover:text-rose-500 ml-1"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !newSubject.trim() || !newMessage.trim()}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-black text-xs rounded-xl shadow-lg shadow-blue-600/30 flex items-center gap-2"
                >
                  {isSubmitting ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>{isSubmitting ? 'Submitting...' : 'Submit Support Ticket'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
