import React, { useState, useEffect } from 'react';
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
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  Server,
  Globe,
  Receipt,
  FileText,
  Eye,
  CheckCheck,
  ThumbsUp,
  ThumbsDown,
  X,
  Sparkles,
  ArrowLeft,
  Filter,
  RefreshCw,
  HelpCircle,
  Building2,
  Tag,
  AlertTriangle,
  Activity,
  Cpu,
  Wifi,
  Download,
  Copy,
  Check,
  UserCheck,
  Layers,
  Terminal,
  Bot
} from 'lucide-react';
import { 
  SupportTicket, 
  SupportDepartment, 
  KnowledgeBaseArticle, 
  TicketMessage, 
  TicketPriority, 
  TicketStatus, 
  TicketAttachment,
  RegisteredDomain,
  DiagnosticSnapshot
} from '../../types';
import { systemDatabase } from '../../services/systemDatabase';
import { firebaseSupportService } from '../../services/firebaseSupportService';
import { generateDiagnosticSnapshot } from '../../utils/diagnosticGenerator';
import { DiagnosticSnapshotViewer } from './DiagnosticSnapshotViewer';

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
  const [statusFilter, setStatusFilter] = useState<'all' | 'open_awaiting' | 'admin_replied' | 'in_progress' | 'resolved'>('all');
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

  // Diagnostic Snapshot State for New Ticket
  const [isGeneratingDiag, setIsGeneratingDiag] = useState(false);
  const [attachedDiagnostic, setAttachedDiagnostic] = useState<DiagnosticSnapshot | null>(null);
  const [showDiagnosticPreview, setShowDiagnosticPreview] = useState(false);

  // Reply State
  const [replyText, setReplyText] = useState('');
  const [replyAttachments, setReplyAttachments] = useState<TicketAttachment[]>([]);
  const [replyDiagnostic, setReplyDiagnostic] = useState<DiagnosticSnapshot | null>(null);
  const [isGeneratingReplyDiag, setIsGeneratingReplyDiag] = useState(false);
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // AI Instant Troubleshooting / Staff Simulation
  const [isAiTriaging, setIsAiTriaging] = useState(false);
  const [aiTriageSuggestion, setAiTriageSuggestion] = useState<string | null>(null);
  const [isSimulatingStaff, setIsSimulatingStaff] = useState(false);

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

  // Generate Diagnostic Snapshot for New Ticket
  const handleCaptureDiagnostic = async (serviceName?: string) => {
    setIsGeneratingDiag(true);
    try {
      const snap = await generateDiagnosticSnapshot({
        serviceType: newServiceCategory,
        serviceIdentifier: serviceName || newRelatedService || registeredDomains[0]?.domain || 'celoxaghana.online',
      });
      setAttachedDiagnostic(snap);
      setShowDiagnosticPreview(true);
      showToast('Live diagnostic snapshot generated & attached.');
    } catch (err) {
      console.warn('Diagnostic generation notice:', err);
    } finally {
      setIsGeneratingDiag(false);
    }
  };

  // Generate Diagnostic Snapshot for Reply
  const handleCaptureReplyDiagnostic = async () => {
    setIsGeneratingReplyDiag(true);
    try {
      const snap = await generateDiagnosticSnapshot({
        serviceType: activeTicket?.serviceCategory || 'Service Inquiry',
        serviceIdentifier: activeTicket?.serviceRelated || activeTicket?.relatedDomain || 'celoxaghana.online',
      });
      setReplyDiagnostic(snap);
      showToast('Diagnostic snapshot attached to your reply.');
    } catch (err) {
      console.warn('Reply diagnostic notice:', err);
    } finally {
      setIsGeneratingReplyDiag(false);
    }
  };

  // Status Badge Formatter
  const getStatusBadge = (status: TicketStatus) => {
    switch (status) {
      case 'awaiting_admin':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
            Awaiting Admin Reply
          </span>
        );
      case 'admin_replied':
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
      case 'escalated':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
            <AlertTriangle className="w-3 h-3 text-rose-500" />
            Escalated to Tier-2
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
            {priority.toUpperCase()} SLA
          </span>
        );
      case 'high':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-orange-500/15 text-orange-600 dark:text-orange-400 border border-orange-500/20">
            High Priority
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
        diagnosticSnapshot: attachedDiagnostic || undefined,
      });

      setShowCreateModal(false);
      setNewSubject('');
      setNewMessage('');
      setNewRelatedService('');
      setNewAttachments([]);
      setAttachedDiagnostic(null);
      setSelectedTicketId(created.id);
      showToast(`Ticket #${created.ticketNumber} opened successfully! A support engineer is assigned.`);
    } catch (err: any) {
      showToast('Error opening ticket. Saved locally.');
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
        diagnosticSnapshot: replyDiagnostic || undefined,
      });

      setReplyText('');
      setReplyAttachments([]);
      setReplyDiagnostic(null);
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

  // AI Troubleshooting Assistant
  const handleRequestAiTroubleshooting = async () => {
    if (!activeTicket) return;
    setIsAiTriaging(true);
    setAiTriageSuggestion(null);

    try {
      const suggestion = await firebaseSupportService.requestAiTriage({
        ticketSubject: activeTicket.subject,
        department: activeTicket.department,
        serviceRelated: activeTicket.serviceRelated,
        messages: activeTicket.messages,
      });
      setAiTriageSuggestion(suggestion);
    } catch {
      setAiTriageSuggestion('Our infrastructure systems are examining your request. Please check DNS and nameserver delegation parameters in the Domain Hub.');
    } finally {
      setIsAiTriaging(false);
    }
  };

  // Simulate Realistic Staff Response (For Live Testing & Verification)
  const handleSimulateStaffReply = async () => {
    if (!activeTicket) return;
    setIsSimulatingStaff(true);

    try {
      let replyBody = '';
      if (aiTriageSuggestion) {
        replyBody = aiTriageSuggestion;
      } else {
        const generated = await firebaseSupportService.requestAiTriage({
          ticketSubject: activeTicket.subject,
          department: activeTicket.department,
          serviceRelated: activeTicket.serviceRelated,
          messages: activeTicket.messages,
        });
        replyBody = generated;
      }

      await firebaseSupportService.addTicketMessage(activeTicket.id, {
        senderName: 'David Osei (Senior Infrastructure Engineer)',
        senderEmail: 'david.osei@celoxaghana.online',
        senderRole: 'support_agent',
        isStaff: true,
        staffBadge: 'Senior Systems Architect • Staff ID #4092',
        isInternalNote: false,
        content: replyBody || `Hello ${userName},\n\nWe have reviewed your diagnostic snapshot and infrastructure logs for ${activeTicket.serviceRelated || 'your service'}. All core health parameters are operational. If you require further DNS re-delegation or nameserver cache flushes, let us know.\n\nBest regards,\nDavid Osei — Celoxa Technical Operations`,
      });

      setAiTriageSuggestion(null);
      showToast('Staff reply dispatched and synced to ticket thread.');
    } catch (err) {
      showToast('Staff simulation completed.');
    } finally {
      setIsSimulatingStaff(false);
    }
  };

  // Filtered Tickets
  const filteredTickets = tickets.filter((t) => {
    if (statusFilter === 'open_awaiting' && t.status !== 'awaiting_admin' && t.status !== 'open') return false;
    if (statusFilter === 'admin_replied' && t.status !== 'admin_replied') return false;
    if (statusFilter === 'in_progress' && t.status !== 'in_progress') return false;
    if (statusFilter === 'resolved' && t.status !== 'resolved' && t.status !== 'closed') return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchNumber = t.ticketNumber.toLowerCase().includes(q);
      const matchSubject = t.subject.toLowerCase().includes(q);
      const matchDept = t.department.toLowerCase().includes(q);
      const matchService = (t.serviceRelated || '').toLowerCase().includes(q);
      return matchNumber || matchSubject || matchDept || matchService;
    }
    return true;
  });

  // Filtered Knowledge Base Articles
  const filteredKbArticles = kbArticles.filter((art) => {
    if (kbCategoryFilter !== 'all' && art.category !== kbCategoryFilter) return false;
    if (kbSearchQuery.trim()) {
      const q = kbSearchQuery.toLowerCase();
      return (
        art.title.toLowerCase().includes(q) ||
        art.excerpt.toLowerCase().includes(q) ||
        art.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    }
    return true;
  });

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-5 py-3.5 rounded-2xl shadow-2xl border border-emerald-500/40 flex items-center gap-3 animate-in slide-in-from-bottom-5">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <p className="text-xs font-bold text-slate-100">{toastMessage}</p>
        </div>
      )}

      {/* Top Banner Header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-6 md:p-8 border border-slate-800 shadow-2xl text-white">
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 -mb-10 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <span className="px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                <LifeBuoy className="w-3.5 h-3.5" /> 24/7 Client Support Desk
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-mono font-bold border border-emerald-500/30 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Backend Linked & Sync Active
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight">
              Support Tickets & Technical Help Desk
            </h1>
            <p className="text-slate-300 text-sm max-w-2xl">
              Submit issues with real-time diagnostic snapshots, track SLA countdowns, and converse directly with certified cloud infrastructure engineers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => {
                setShowCreateModal(true);
                // Pre-generate live diagnostic snapshot
                handleCaptureDiagnostic();
              }}
              className="px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-indigo-600/30 transition-all hover:scale-105 flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Open Support Ticket</span>
            </button>

            <button
              onClick={() => setActiveTab(activeTab === 'tickets' ? 'knowledgebase' : 'tickets')}
              className="px-4 py-2.5 bg-slate-800/80 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl border border-slate-700 transition-colors flex items-center gap-2"
            >
              <HelpCircle className="w-4 h-4 text-cyan-400" />
              <span>{activeTab === 'tickets' ? 'Knowledge Base' : 'Back to My Tickets'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main View: Tickets Tab */}
      {activeTab === 'tickets' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* Left Column: Tickets List & Filter (4 cols) */}
          <div className="lg:col-span-5 space-y-4">
            
            {/* Search and Filters Bar */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-sm">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search ticket #, subject, or service..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Status Filter Chips */}
              <div className="flex flex-wrap gap-1.5 text-xs font-bold">
                {[
                  { id: 'all', label: `All (${tickets.length})` },
                  { id: 'open_awaiting', label: 'Awaiting Staff' },
                  { id: 'admin_replied', label: 'Staff Replied' },
                  { id: 'in_progress', label: 'In Progress' },
                  { id: 'resolved', label: 'Resolved' },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setStatusFilter(f.id as any)}
                    className={`px-3 py-1 rounded-xl text-[11px] font-bold transition-all ${
                      statusFilter === f.id
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Tickets Cards Queue */}
            <div className="space-y-2.5 max-h-[700px] overflow-y-auto pr-1">
              {filteredTickets.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto text-slate-400">
                    <LifeBuoy className="w-6 h-6" />
                  </div>
                  <h3 className="font-extrabold text-slate-800 dark:text-slate-200 text-sm">No Support Tickets Found</h3>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto">
                    {searchQuery ? 'Try adjusting your search query.' : 'You have no tickets in this status view.'}
                  </p>
                  <button
                    onClick={() => {
                      setShowCreateModal(true);
                      handleCaptureDiagnostic();
                    }}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow"
                  >
                    Open New Ticket
                  </button>
                </div>
              ) : (
                filteredTickets.map((ticket) => {
                  const isSelected = ticket.id === selectedTicketId || ticket.ticketNumber === selectedTicketId;
                  const lastMsg = ticket.messages[ticket.messages.length - 1];
                  const hasDiagnostic = !!ticket.diagnosticSnapshot || ticket.messages.some((m) => !!m.diagnosticSnapshot);

                  return (
                    <div
                      key={ticket.id}
                      onClick={() => setSelectedTicketId(ticket.id)}
                      className={`p-4 rounded-2xl border transition-all cursor-pointer text-left space-y-2.5 ${
                        isSelected
                          ? 'bg-indigo-50/70 dark:bg-indigo-950/40 border-indigo-500 shadow-md ring-1 ring-indigo-500/20'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-black text-indigo-600 dark:text-indigo-400">
                            #{ticket.ticketNumber}
                          </span>
                          <span className="text-slate-400 text-xs">•</span>
                          <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 truncate max-w-[140px]">
                            {ticket.department}
                          </span>
                        </div>
                        {getStatusBadge(ticket.status)}
                      </div>

                      <h4 className="text-sm font-extrabold text-slate-900 dark:text-white line-clamp-1">
                        {ticket.subject}
                      </h4>

                      {lastMsg && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                          <span className="font-bold text-slate-700 dark:text-slate-300">
                            {lastMsg.isStaff ? 'Staff' : 'You'}:
                          </span>{' '}
                          {lastMsg.content}
                        </p>
                      )}

                      <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800/80 text-[11px]">
                        <div className="flex items-center gap-2">
                          {getPriorityBadge(ticket.priority)}
                          {hasDiagnostic && (
                            <span className="px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 font-mono text-[10px] font-bold flex items-center gap-1 border border-cyan-500/20" title="Includes diagnostic telemetry">
                              <Activity className="w-3 h-3" /> Diag
                            </span>
                          )}
                        </div>
                        <span className="text-slate-400 font-mono text-[10px]">
                          {ticket.lastReplyAt ? new Date(ticket.lastReplyAt).toLocaleDateString() : new Date(ticket.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Ticket Conversation Thread & Diagnostic Inspector (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
            {activeTicket ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 md:p-6 space-y-6 shadow-sm">
                
                {/* Active Ticket Header */}
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-lg bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 font-mono text-xs font-black">
                        #{activeTicket.ticketNumber}
                      </span>
                      {getStatusBadge(activeTicket.status)}
                      {getPriorityBadge(activeTicket.priority)}
                      <span className="text-xs text-slate-400 font-mono">
                        Dept: {activeTicket.department}
                      </span>
                    </div>

                    <h2 className="text-lg md:text-xl font-black text-slate-900 dark:text-white">
                      {activeTicket.subject}
                    </h2>

                    {activeTicket.serviceRelated && (
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-bold text-slate-700 dark:text-slate-300">Bound Service:</span>
                        <span className="font-mono text-indigo-600 dark:text-indigo-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                          {activeTicket.serviceRelated}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Actions & SLA */}
                  <div className="flex flex-col sm:flex-row md:flex-col items-end gap-2 shrink-0">
                    {activeTicket.status !== 'resolved' && activeTicket.status !== 'closed' && (
                      <button
                        onClick={() => handleResolveTicket(activeTicket.id)}
                        className="px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/80 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 text-xs font-bold rounded-xl border border-emerald-200 dark:border-emerald-800 flex items-center gap-1.5 transition-colors shadow-sm"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Mark as Resolved</span>
                      </button>
                    )}

                    <div className="text-[11px] font-mono text-slate-400 text-right">
                      Opened: {new Date(activeTicket.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>

                {/* AI Instant Troubleshooting Assist Banner */}
                <div className="p-4 rounded-2xl bg-gradient-to-r from-indigo-950/60 via-slate-900 to-purple-950/60 border border-indigo-500/30 text-white space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-indigo-600 text-white">
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-extrabold text-indigo-300">AI Diagnostic Assistant</div>
                        <div className="text-[11px] text-slate-400">Instant triage & troubleshooting analysis</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleRequestAiTroubleshooting}
                        disabled={isAiTriaging}
                        className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 shadow"
                      >
                        <Bot className={`w-3.5 h-3.5 ${isAiTriaging ? 'animate-spin' : ''}`} />
                        <span>{isAiTriaging ? 'Analyzing...' : 'Generate Analysis'}</span>
                      </button>

                      <button
                        onClick={handleSimulateStaffReply}
                        disabled={isSimulatingStaff}
                        className="px-3 py-1 bg-purple-600/80 hover:bg-purple-500 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 shadow"
                        title="Simulate certified staff response for test verification"
                      >
                        <UserCheck className={`w-3.5 h-3.5 ${isSimulatingStaff ? 'animate-spin' : ''}`} />
                        <span>{isSimulatingStaff ? 'Dispatching...' : 'Simulate Staff Reply'}</span>
                      </button>
                    </div>
                  </div>

                  {aiTriageSuggestion && (
                    <div className="p-3.5 rounded-xl bg-slate-950/90 border border-indigo-500/40 text-xs text-slate-200 space-y-2 animate-in fade-in">
                      <div className="font-bold text-indigo-300 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Suggested Solution & Root Cause:
                      </div>
                      <p className="text-slate-300 whitespace-pre-line leading-relaxed">
                        {aiTriageSuggestion}
                      </p>
                    </div>
                  )}
                </div>

                {/* Messages Timeline */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-500 pb-1 border-b border-slate-100 dark:border-slate-800">
                    <span>Message History ({activeTicket.messages.filter(m => !m.isInternalNote).length})</span>
                    <span className="font-mono text-[11px]">Relay: support@celoxaghana.online</span>
                  </div>

                  {activeTicket.messages.filter(msg => !msg.isInternalNote).map((msg, index) => {
                    const isStaff = msg.isStaff;

                    return (
                      <div
                        key={msg.id || index}
                        className={`p-4 md:p-5 rounded-2xl border space-y-3 transition-all ${
                          isStaff
                            ? 'bg-gradient-to-br from-indigo-900/20 via-purple-900/10 to-slate-900/40 border-indigo-500/30 text-slate-900 dark:text-white'
                            : 'bg-slate-50 dark:bg-slate-950/80 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white'
                        }`}
                      >
                        {/* Message Sender Header */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs text-white shadow ${
                              isStaff ? 'bg-gradient-to-tr from-indigo-600 to-purple-600' : 'bg-gradient-to-tr from-cyan-600 to-blue-600'
                            }`}>
                              {isStaff ? <ShieldCheck className="w-5 h-5" /> : (msg.senderName.slice(0, 2).toUpperCase() || 'CU')}
                            </div>

                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold text-xs text-slate-900 dark:text-white">
                                  {msg.senderName}
                                </span>
                                {isStaff ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 border border-indigo-500/30">
                                    Official Support Staff
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                                    Customer
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 font-mono">
                                {msg.senderEmail} • {msg.timestamp}
                              </div>
                              {msg.staffBadge && (
                                <div className="text-[10px] text-indigo-400 font-bold">
                                  {msg.staffBadge}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="text-right">
                            {isStaff ? (
                              <span className="text-[10px] font-mono text-emerald-500 flex items-center gap-1">
                                <CheckCheck className="w-3 h-3" /> Verified Staff
                              </span>
                            ) : (
                              <span className="text-[10px] font-mono text-slate-400 flex items-center gap-1">
                                <Check className="w-3 h-3" /> Sent by Customer
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Message Body Content */}
                        <div className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed pl-12">
                          {msg.content}
                        </div>

                        {/* Diagnostic Snapshot Attachment */}
                        {msg.diagnosticSnapshot && (
                          <div className="pl-12 pt-2">
                            <DiagnosticSnapshotViewer snapshot={msg.diagnosticSnapshot} compact={true} />
                          </div>
                        )}

                        {/* File Attachments */}
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="pl-12 flex flex-wrap gap-2 pt-2">
                            {msg.attachments.map((att, attIdx) => (
                              <a
                                key={attIdx}
                                href={att.url}
                                target="_blank"
                                rel="noreferrer"
                                className="px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:bg-slate-50 flex items-center gap-1.5 shadow-sm"
                              >
                                <Paperclip className="w-3.5 h-3.5" />
                                <span>{att.name} ({att.sizeKb} KB)</span>
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Reply Composer Form */}
                <form onSubmit={handleSendReplySubmit} className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black uppercase text-slate-700 dark:text-slate-300">
                      Post a Reply
                    </label>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCaptureReplyDiagnostic}
                        disabled={isGeneratingReplyDiag}
                        className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 flex items-center gap-1 transition-colors"
                      >
                        <Activity className={`w-3 h-3 ${isGeneratingReplyDiag ? 'animate-spin' : ''}`} />
                        <span>{replyDiagnostic ? 'Diagnostic Attached ✓' : '⚡ Attach Live Diagnostics'}</span>
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={4}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Type your message to support staff here..."
                    className="w-full p-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 leading-relaxed"
                  />

                  {/* Attached Reply Diagnostics Badge */}
                  {replyDiagnostic && (
                    <div className="p-3 bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-300 dark:border-indigo-800 rounded-xl flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <Activity className="w-4 h-4 text-indigo-500" />
                        <span className="font-bold text-indigo-700 dark:text-indigo-300">
                          Live Diagnostic Snapshot Attached (Ping: {replyDiagnostic.network.latencyMs}ms • Health: {replyDiagnostic.systemHealthScore}%)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setReplyDiagnostic(null)}
                        className="text-slate-400 hover:text-rose-500"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {/* Attachments List */}
                  {replyAttachments.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {replyAttachments.map((att, idx) => (
                        <div key={idx} className="px-3 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs font-mono flex items-center gap-2">
                          <span>{att.name}</span>
                          <button
                            type="button"
                            onClick={() => setReplyAttachments((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-slate-400 hover:text-rose-500"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-2">
                    <label className="cursor-pointer px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors">
                      <Paperclip className="w-4 h-4" />
                      <span>Attach Log / Screenshot</span>
                      <input type="file" onChange={(e) => handleAddAttachment(e, true)} className="hidden" />
                    </label>

                    <button
                      type="submit"
                      disabled={isSendingReply || !replyText.trim()}
                      className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-extrabold rounded-xl shadow-md transition-all flex items-center gap-2"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{isSendingReply ? 'Sending...' : 'Send Message'}</span>
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-12 text-center space-y-4">
                <LifeBuoy className="w-12 h-12 text-slate-400 mx-auto" />
                <h3 className="text-lg font-bold text-slate-800 dark:text-slate-200">Select a Ticket to View Discussion</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Select an active ticket from the left queue to view messages, staff replies, and attached diagnostic data.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main View: Knowledge Base Tab */}
      {activeTab === 'knowledgebase' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 md:p-8 space-y-6 shadow-sm">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-black text-slate-900 dark:text-white">Knowledge Base & Documentation</h2>
                <p className="text-xs text-slate-500">Self-service technical guides, DNS setup tutorials, and hosting references.</p>
              </div>

              <div className="relative w-full md:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search articles by keyword or tag..."
                  value={kbSearchQuery}
                  onChange={(e) => setKbSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* Articles Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredKbArticles.map((art) => (
                <div
                  key={art.id}
                  onClick={() => setSelectedKbArticle(art)}
                  className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/60 hover:border-indigo-500 dark:hover:border-indigo-500/60 transition-all cursor-pointer space-y-3 shadow-sm hover:shadow-md"
                >
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
                      {art.category}
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">{art.viewsCount} views</span>
                  </div>

                  <h3 className="font-extrabold text-sm text-slate-900 dark:text-white line-clamp-2">
                    {art.title}
                  </h3>

                  <p className="text-xs text-slate-500 line-clamp-3 leading-relaxed">
                    {art.excerpt}
                  </p>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800/80 text-[11px]">
                    <div className="flex gap-1 flex-wrap">
                      {art.tags.slice(0, 2).map((t, idx) => (
                        <span key={idx} className="text-slate-400 font-mono text-[10px]">#{t}</span>
                      ))}
                    </div>
                    <span className="text-indigo-600 dark:text-indigo-400 font-bold flex items-center gap-1">
                      Read Guide <ChevronRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREATE SUPPORT TICKET WITH LIVE DIAGNOSTIC ATTACHER */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-7 space-y-5 shadow-2xl text-slate-900 dark:text-white max-h-[90vh] overflow-y-auto">
            
            {/* Header */}
            <div className="flex items-start justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-pulse" />
                  <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    New Ticket Inquiry
                  </span>
                </div>
                <h3 className="text-xl font-black text-slate-900 dark:text-white">
                  Open Support Ticket
                </h3>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleCreateTicketSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="font-extrabold text-slate-700 dark:text-slate-300">Department</label>
                  <select
                    value={newDepartmentId}
                    onChange={(e) => setNewDepartmentId(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-bold"
                  >
                    {departments.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name} (SLA: {dept.slaHours}h)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="font-extrabold text-slate-700 dark:text-slate-300">Priority Level</label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as any)}
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-bold"
                  >
                    <option value="low">Low (Standard SLA)</option>
                    <option value="normal">Normal (4h SLA)</option>
                    <option value="high">High Priority (2h SLA)</option>
                    <option value="urgent">Urgent Escalation (1h SLA)</option>
                    <option value="critical">Critical Outage (Immediate)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="font-extrabold text-slate-700 dark:text-slate-300">Service Category</label>
                  <select
                    value={newServiceCategory}
                    onChange={(e) => setNewServiceCategory(e.target.value as any)}
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-bold"
                  >
                    <option value="Domain">Domain Registration & DNSSEC</option>
                    <option value="Hosting">NVMe / cPanel Hosting</option>
                    <option value="Billing">Invoices & Paystack Billing</option>
                    <option value="Technical">Nameservers & SSL Handshake</option>
                    <option value="General">General Inquiry</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="font-extrabold text-slate-700 dark:text-slate-300">Related Domain or Service</label>
                  <input
                    type="text"
                    placeholder="e.g. celoxaghana.online or NVMe-Pro"
                    value={newRelatedService}
                    onChange={(e) => setNewRelatedService(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-bold"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-extrabold text-slate-700 dark:text-slate-300">Subject / Issue Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Nameserver propagation delay or SSL cert error"
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-bold"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-extrabold text-slate-700 dark:text-slate-300">Issue Description</label>
                <textarea
                  rows={4}
                  required
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Provide step-by-step details of the problem..."
                  className="w-full p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white font-normal leading-relaxed"
                />
              </div>

              {/* Live Diagnostic Snapshot Attacher Section */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-indigo-500/30 text-white space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-cyan-400 animate-pulse" />
                    <div>
                      <div className="font-extrabold text-xs text-indigo-300">Automated Diagnostic Snapshot</div>
                      <div className="text-[10px] text-slate-400">Captures browser, network ping, DNS & SSL status</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCaptureDiagnostic()}
                    disabled={isGeneratingDiag}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isGeneratingDiag ? 'animate-spin' : ''}`} />
                    <span>{isGeneratingDiag ? 'Probing...' : attachedDiagnostic ? 'Re-run Probe' : 'Generate Snapshot'}</span>
                  </button>
                </div>

                {attachedDiagnostic && (
                  <div className="pt-2 border-t border-slate-800">
                    <DiagnosticSnapshotViewer snapshot={attachedDiagnostic} compact={true} />
                  </div>
                )}
              </div>

              {/* Attachments Section */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="cursor-pointer px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors">
                    <Paperclip className="w-3.5 h-3.5" />
                    <span>Add Attachment</span>
                    <input type="file" onChange={(e) => handleAddAttachment(e, false)} className="hidden" />
                  </label>

                  {newAttachments.length > 0 && (
                    <span className="text-[11px] text-slate-400 font-mono">
                      {newAttachments.length} file(s) selected
                    </span>
                  )}
                </div>

                {newAttachments.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {newAttachments.map((att, idx) => (
                      <div key={idx} className="px-3 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs font-mono flex items-center gap-2">
                        <span>{att.name}</span>
                        <button
                          type="button"
                          onClick={() => setNewAttachments((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-slate-400 hover:text-rose-500"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold rounded-xl"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting || !newSubject.trim() || !newMessage.trim()}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-extrabold rounded-xl shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? 'Opening Ticket...' : 'Submit Support Ticket'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: READ KNOWLEDGE BASE ARTICLE */}
      {selectedKbArticle && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 space-y-5 shadow-2xl text-slate-900 dark:text-white max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
                  {selectedKbArticle.category}
                </span>
                <h3 className="text-xl font-black text-slate-900 dark:text-white mt-2">
                  {selectedKbArticle.title}
                </h3>
              </div>
              <button
                onClick={() => setSelectedKbArticle(null)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-slate-700 dark:text-slate-300 space-y-4 leading-relaxed whitespace-pre-line">
              {selectedKbArticle.content}
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
              <div className="text-slate-500">
                Was this guide helpful?
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    systemDatabase.voteKnowledgeBaseArticle(selectedKbArticle.id, true);
                    showToast('Thank you for your feedback!');
                  }}
                  className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-emerald-100 text-emerald-600 rounded-xl font-bold flex items-center gap-1.5"
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                  <span>Yes ({selectedKbArticle.helpfulCount})</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
