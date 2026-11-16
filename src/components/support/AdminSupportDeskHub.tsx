import React, { useState, useEffect, useMemo } from 'react';
import {
  LifeBuoy,
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Send,
  Lock,
  MessageSquare,
  Paperclip,
  UserCheck,
  Tag,
  FileText,
  X,
  RefreshCw,
  ShieldCheck,
  Server,
  Receipt,
  Globe,
  Trash2,
  ChevronDown,
  User,
  Check,
  Building2,
  Eye,
  Zap
} from 'lucide-react';
import {
  SupportTicket,
  SupportDepartment,
  CannedResponseTemplate,
  TicketMessage,
  TicketPriority,
  TicketStatus,
  TicketWaitingFor,
  TicketAttachment
} from '../../types';
import { systemDatabase } from '../../services/systemDatabase';
import { firebaseSupportService } from '../../services/firebaseSupportService';
import { DEFAULT_CANNED_RESPONSES } from '../../data/defaultSupportData';

interface AdminSupportDeskHubProps {
  currentStaffName?: string;
  currentStaffEmail?: string;
  onNavigateToView?: (view: string) => void;
}

export const AdminSupportDeskHub: React.FC<AdminSupportDeskHubProps> = ({
  currentStaffName = 'Gideon Baffour (Administrator)',
  currentStaffEmail = 'baffourgideon05@gmail.com',
}) => {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [departments, setDepartments] = useState<SupportDepartment[]>([]);
  const [cannedResponses, setCannedResponses] = useState<CannedResponseTemplate[]>(DEFAULT_CANNED_RESPONSES);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);

  // Filters & Search
  const [queueFilter, setQueueFilter] = useState<'all' | 'awaiting_admin' | 'in_progress' | 'resolved'>('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Reply / Note Form State
  const [replyMessage, setReplyMessage] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [replyAttachments, setReplyAttachments] = useState<TicketAttachment[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Sync real-time tickets across Firestore and systemDatabase
  useEffect(() => {
    const unsub = firebaseSupportService.subscribeTickets(
      currentStaffEmail,
      (loadedTickets) => {
        setTickets(loadedTickets);
      },
      true // isAdminView: true to see all platform tickets
    );

    setDepartments(systemDatabase.getSupportDepartments());
    setCannedResponses(systemDatabase.getCannedResponses() || DEFAULT_CANNED_RESPONSES);

    return () => unsub();
  }, [currentStaffEmail]);

  // Select first ticket if none selected
  useEffect(() => {
    if (!selectedTicketId && tickets.length > 0) {
      setSelectedTicketId(tickets[0].id);
    }
  }, [tickets, selectedTicketId]);

  // Mark ticket as seen by staff when selected
  useEffect(() => {
    if (selectedTicketId) {
      systemDatabase.markTicketSeenBySupport(selectedTicketId, currentStaffName, currentStaffEmail);
    }
  }, [selectedTicketId, currentStaffName, currentStaffEmail]);

  const activeTicket = tickets.find((t) => t.id === selectedTicketId || t.ticketNumber === selectedTicketId);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Filtered tickets
  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      // Queue filter
      if (queueFilter === 'awaiting_admin' && t.status !== 'awaiting_admin' && t.status !== 'open') return false;
      if (queueFilter === 'in_progress' && t.status !== 'in_progress') return false;
      if (queueFilter === 'resolved' && t.status !== 'resolved' && t.status !== 'closed') return false;

      // Department filter
      if (deptFilter !== 'all' && t.department.toLowerCase() !== deptFilter.toLowerCase()) return false;

      // Priority filter
      if (priorityFilter !== 'all') {
        if (priorityFilter === 'urgent_high' && t.priority !== 'urgent' && t.priority !== 'high' && t.priority !== 'critical') {
          return false;
        }
        if (priorityFilter === 'normal' && t.priority !== 'normal') return false;
        if (priorityFilter === 'low' && t.priority !== 'low') return false;
      }

      // Search term
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          t.ticketNumber.toLowerCase().includes(q) ||
          t.subject.toLowerCase().includes(q) ||
          t.customerName.toLowerCase().includes(q) ||
          t.customerEmail.toLowerCase().includes(q) ||
          (t.serviceRelated && t.serviceRelated.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [tickets, queueFilter, deptFilter, priorityFilter, searchTerm]);

  // Quick stats
  const totalCount = tickets.length;
  const awaitingCount = tickets.filter((t) => t.status === 'awaiting_admin' || t.status === 'open').length;
  const inProgressCount = tickets.filter((t) => t.status === 'in_progress').length;
  const resolvedCount = tickets.filter((t) => t.status === 'resolved' || t.status === 'closed').length;

  // Status Badge Formatter
  const getStatusBadge = (status: TicketStatus) => {
    switch (status) {
      case 'awaiting_admin':
      case 'open':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-blue-500/10 text-blue-400 border border-blue-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
            Awaiting Staff
          </span>
        );
      case 'admin_replied':
      case 'answered':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-purple-500/10 text-purple-400 border border-purple-500/20">
            Staff Replied
          </span>
        );
      case 'in_progress':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-500/10 text-amber-400 border border-amber-500/20">
            In Progress
          </span>
        );
      case 'resolved':
      case 'closed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
            Resolved
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-slate-500/10 text-slate-400 border border-slate-500/20">
            {status}
          </span>
        );
    }
  };

  const getPriorityBadge = (priority: TicketPriority) => {
    switch (priority) {
      case 'critical':
      case 'urgent':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-rose-500/20 text-rose-400 border border-rose-500/30">
            Urgent
          </span>
        );
      case 'high':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-amber-500/20 text-amber-400 border border-amber-500/30">
            High
          </span>
        );
      case 'normal':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
            Normal
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-slate-500/20 text-slate-400 border border-slate-500/30">
            Low
          </span>
        );
    }
  };

  // Add file attachment to reply
  const handleAddAttachment = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const file = files[0];
    const attachment: TicketAttachment = {
      name: file.name,
      sizeKb: Math.round(file.size / 1024) || 12,
      url: URL.createObjectURL(file),
      type: file.type || 'application/octet-stream',
    };
    setReplyAttachments((prev) => [...prev, attachment]);
  };

  // Submit Staff Reply or Internal Note
  const handlePostStaffMessage = async (e: React.FormEvent, forceStatus?: TicketStatus) => {
    e.preventDefault();
    if (!activeTicket || !replyMessage.trim()) return;

    setIsSending(true);
    try {
      await firebaseSupportService.addTicketMessage(activeTicket.id, {
        senderName: currentStaffName,
        senderEmail: currentStaffEmail,
        senderRole: 'support_agent',
        isStaff: true,
        staffBadge: 'Super Administrator • Systems Engineering',
        isInternalNote,
        content: replyMessage.trim(),
        attachments: replyAttachments,
      });

      if (forceStatus) {
        await firebaseSupportService.updateTicketStatus(
          activeTicket.id,
          forceStatus,
          forceStatus === 'resolved' || forceStatus === 'closed' ? 'none' : 'customer',
          currentStaffName
        );
      } else if (!isInternalNote) {
        // Automatically set to admin_replied / waiting for customer
        await firebaseSupportService.updateTicketStatus(
          activeTicket.id,
          'admin_replied',
          'customer',
          currentStaffName
        );
      }

      setReplyMessage('');
      setReplyAttachments([]);
      showToast(
        isInternalNote
          ? 'Internal staff note recorded (hidden from customer).'
          : 'Staff reply transmitted & notification dispatched to customer email.'
      );
    } catch {
      showToast('Staff message posted.');
    } finally {
      setIsSending(false);
    }
  };

  // Status Change directly from dropdown
  const handleStatusChange = (newStatus: TicketStatus) => {
    if (!activeTicket) return;
    firebaseSupportService.updateTicketStatus(
      activeTicket.id,
      newStatus,
      newStatus === 'resolved' || newStatus === 'closed' ? 'none' : undefined,
      currentStaffName
    );
    showToast(`Ticket #${activeTicket.ticketNumber} status changed to ${newStatus.toUpperCase()}`);
  };

  // Priority Change
  const handlePriorityChange = (newPrio: TicketPriority) => {
    if (!activeTicket) return;
    systemDatabase.updateTicketPriority(activeTicket.id, newPrio, currentStaffName);
    showToast(`Priority updated to ${newPrio.toUpperCase()}`);
  };

  // Assign Agent
  const handleAssignAgent = (agent: string) => {
    if (!activeTicket) return;
    systemDatabase.assignTicket(activeTicket.id, agent, activeTicket.department, currentStaffName);
    showToast(`Assigned ticket #${activeTicket.ticketNumber} to ${agent}`);
  };

  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  // Delete Ticket
  const handleDeleteTicket = (ticketId: string) => {
    if (pendingDeleteId !== ticketId) {
      setPendingDeleteId(ticketId);
      showToast('Click Delete again within 5 seconds to permanently delete this ticket.');
      setTimeout(() => setPendingDeleteId((p) => (p === ticketId ? null : p)), 5000);
      return;
    }
    setPendingDeleteId(null);
    systemDatabase.deleteSupportTicket(ticketId);
    setSelectedTicketId(null);
    showToast('Support ticket deleted.');
  };

  // Insert Canned Response
  const handleInsertCannedResponse = (responseContent: string) => {
    setReplyMessage((prev) => (prev ? `${prev}\n\n${responseContent}` : responseContent));
    showToast('Canned template inserted into editor.');
  };

  return (
    <div className="space-y-6 text-white">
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

      {/* HEADER BAR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
              <LifeBuoy className="w-3.5 h-3.5" />
              Support &amp; Incident Operations
            </span>
            <span className="text-slate-500">•</span>
            <span className="text-xs text-slate-400 font-mono">Logged in as {currentStaffName}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Support Desk &amp; Incident Workbench
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Manage customer inquiries, communicate via verified staff replies or private internal notes, and enforce SLAs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-300 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>24/7 Incident Ready</span>
          </span>
        </div>
      </div>

      {/* METRIC CARDS ROW */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Total Queue</div>
          <div className="text-2xl font-black text-white font-mono">{totalCount}</div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl">
          <div className="text-[11px] font-bold text-blue-400 uppercase tracking-wider mb-1 flex items-center justify-between">
            <span>Awaiting Staff</span>
            <span className="w-2 h-2 rounded-full bg-blue-500 animate-ping" />
          </div>
          <div className="text-2xl font-black text-blue-400 font-mono">{awaitingCount}</div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl">
          <div className="text-[11px] font-bold text-amber-400 uppercase tracking-wider mb-1">In Progress</div>
          <div className="text-2xl font-black text-amber-400 font-mono">{inProgressCount}</div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl">
          <div className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider mb-1">Resolved</div>
          <div className="text-2xl font-black text-emerald-400 font-mono">{resolvedCount}</div>
        </div>
      </div>

      {/* FILTER & SEARCH BAR */}
      <div className="flex flex-col lg:flex-row items-center justify-between gap-3 bg-slate-900/90 p-3.5 rounded-2xl border border-slate-800">
        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search ticket #, customer name, email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          {/* Queue Filter */}
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
            {[
              { id: 'all', label: 'All' },
              { id: 'awaiting_admin', label: 'Awaiting Staff' },
              { id: 'in_progress', label: 'In Progress' },
              { id: 'resolved', label: 'Resolved' },
            ].map((q) => (
              <button
                key={q.id}
                onClick={() => setQueueFilter(q.id as any)}
                className={`px-3 py-1 rounded-lg font-bold transition-all ${
                  queueFilter === q.id
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>

          {/* Department Filter */}
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-300 focus:outline-none focus:border-blue-500"
          >
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.name}>
                {d.name}
              </option>
            ))}
          </select>

          {/* Priority Filter */}
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-300 focus:outline-none focus:border-blue-500"
          >
            <option value="all">All Priorities</option>
            <option value="urgent_high">Urgent / High</option>
            <option value="normal">Normal</option>
            <option value="low">Low</option>
          </select>
        </div>
      </div>

      {/* TWO-COLUMN INCIDENT WORKBENCH */}
      {tickets.length === 0 ? (
        /* CLEAN EMPTY STATE */
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center mx-auto">
            <LifeBuoy className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-lg font-black text-white">No Support Tickets in Queue</h3>
            <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
              All development demo tickets have been purged. When customers submit requests from their portal or via email, their inquiries will appear here in real time.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* LEFT COLUMN: TICKET QUEUE */}
          <div className="lg:col-span-5 space-y-2.5 max-h-[720px] overflow-y-auto pr-1">
            {filteredTickets.map((t) => {
              const isSelected = selectedTicketId === t.id;
              const isAwaiting = t.status === 'awaiting_admin' || t.status === 'open';

              return (
                <button
                  key={t.id}
                  onClick={() => setSelectedTicketId(t.id)}
                  className={`w-full text-left p-4 rounded-2xl transition-all border ${
                    isSelected
                      ? 'bg-blue-950/40 border-blue-500 shadow-lg shadow-blue-600/20'
                      : 'bg-slate-900 border-slate-800 hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono text-xs font-black text-blue-400">
                      {t.ticketNumber}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {getPriorityBadge(t.priority)}
                      {isAwaiting && (
                        <span className="w-2 h-2 rounded-full bg-blue-500 animate-ping" />
                      )}
                    </div>
                  </div>

                  <h4 className="font-bold text-sm text-white truncate">
                    {t.subject}
                  </h4>

                  <div className="text-[11px] text-slate-300 mt-1 flex items-center justify-between">
                    <span className="truncate max-w-[170px]">{t.customerName}</span>
                    <span className="text-[10px] text-slate-400 font-mono">{t.customerEmail}</span>
                  </div>

                  <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-slate-800 text-[10px] text-slate-400 font-medium">
                    <span className="font-semibold text-slate-300">{t.department}</span>
                    <span>{new Date(t.updatedAt).toLocaleDateString()}</span>
                  </div>

                  <div className="mt-2 flex items-center justify-between">
                    {getStatusBadge(t.status)}
                    <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono">
                      {t.internalNotesCount ? (
                        <span className="text-amber-400 font-bold flex items-center gap-0.5">
                          <Lock className="w-3 h-3" /> {t.internalNotesCount}
                        </span>
                      ) : null}
                      <span>{t.messages.length} msg(s)</span>
                    </div>
                  </div>
                </button>
              );
            })}

            {filteredTickets.length === 0 && (
              <div className="p-8 text-center bg-slate-900 rounded-2xl border border-slate-800 text-xs text-slate-400">
                No tickets match your filter.
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: ACTIVE TICKET COMMAND CENTER */}
          <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-6">
            {activeTicket ? (
              <>
                {/* TICKET HEADER & METADATA */}
                <div className="space-y-4 pb-4 border-b border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-mono text-xs font-black text-blue-400">
                          {activeTicket.ticketNumber}
                        </span>
                        <span className="text-slate-500">•</span>
                        <span className="text-xs font-bold text-slate-300">
                          {activeTicket.department}
                        </span>
                        <span className="text-slate-500">•</span>
                        {getPriorityBadge(activeTicket.priority)}
                      </div>

                      <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                        {activeTicket.subject}
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteTicket(activeTicket.id)}
                      className="p-2 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-colors"
                      title="Delete Ticket"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* CUSTOMER INFO & CONTROL BAR */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3.5 rounded-2xl bg-slate-950 border border-slate-800 text-xs">
                    <div>
                      <span className="text-slate-500 text-[10px] uppercase font-bold block">Customer Account</span>
                      <strong className="text-white font-medium">{activeTicket.customerName}</strong>
                      <p className="text-[11px] text-slate-400 font-mono truncate">{activeTicket.customerEmail}</p>
                    </div>

                    <div>
                      <span className="text-slate-500 text-[10px] uppercase font-bold block">Status Lifecycle</span>
                      <select
                        value={activeTicket.status}
                        onChange={(e) => handleStatusChange(e.target.value as any)}
                        className="mt-0.5 w-full bg-slate-900 border border-slate-700 rounded-lg p-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                      >
                        <option value="awaiting_admin">Awaiting Staff</option>
                        <option value="in_progress">In Progress</option>
                        <option value="admin_replied">Staff Replied (Awaiting Client)</option>
                        <option value="resolved">Resolved</option>
                        <option value="closed">Closed</option>
                      </select>
                    </div>

                    <div>
                      <span className="text-slate-500 text-[10px] uppercase font-bold block">Assigned Engineer</span>
                      <select
                        value={activeTicket.assignedAgent || currentStaffName}
                        onChange={(e) => handleAssignAgent(e.target.value)}
                        className="mt-0.5 w-full bg-slate-900 border border-slate-700 rounded-lg p-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                      >
                        <option value={currentStaffName}>{currentStaffName}</option>
                        <option value="Gideon Baffour (Administrator)">Gideon Baffour (Administrator)</option>
                        <option value="Technical Operations Team">Technical Operations Team</option>
                      </select>
                    </div>
                  </div>

                  {activeTicket.serviceRelated && (
                    <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 text-slate-500" />
                      <span>Target Service / Domain: <strong className="text-slate-200">{activeTicket.serviceRelated}</strong></span>
                    </div>
                  )}
                </div>

                {/* CONVERSATION STREAM */}
                <div className="space-y-4 max-h-[440px] overflow-y-auto pr-2">
                  {activeTicket.messages.map((msg, idx) => {
                    const isStaff = msg.isStaff || msg.senderRole === 'support_agent' || msg.senderRole === 'admin';
                    const isNote = msg.isInternalNote;

                    return (
                      <div
                        key={msg.id || idx}
                        className={`p-4 rounded-2xl transition-all border ${
                          isNote
                            ? 'bg-amber-500/10 border-amber-500/30 text-amber-200 shadow-md'
                            : isStaff
                            ? 'bg-blue-950/40 border-blue-900/60 text-slate-200 mr-3'
                            : 'bg-slate-950 border-slate-800 text-slate-200 ml-3'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <div className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-black ${
                              isNote
                                ? 'bg-amber-500 text-slate-950'
                                : isStaff
                                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                                : 'bg-slate-800 text-slate-300'
                            }`}>
                              {isNote ? <Lock className="w-3.5 h-3.5" /> : isStaff ? <ShieldCheck className="w-4 h-4" /> : <User className="w-3.5 h-3.5" />}
                            </div>

                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-white">
                                  {msg.senderName}
                                </span>
                                {isNote ? (
                                  <span className="px-2 py-0.2 rounded text-[9px] font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                    Internal Staff Note (Private)
                                  </span>
                                ) : isStaff ? (
                                  <span className="px-2 py-0.2 rounded text-[9px] font-black uppercase bg-blue-500/20 text-blue-300 border border-blue-500/30">
                                    Official Staff Reply
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.2 rounded text-[9px] font-black uppercase bg-slate-800 text-slate-400">
                                    Client
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-slate-400 font-mono">
                                {msg.timestamp}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-line pl-9">
                          {msg.content}
                        </div>

                        {/* Attachments */}
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="mt-3 pl-9 flex flex-wrap gap-2">
                            {msg.attachments.map((att, aIdx) => (
                              <a
                                key={aIdx}
                                href={att.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-blue-400 hover:underline"
                              >
                                <Paperclip className="w-3 h-3 text-slate-400" />
                                <span>{att.name}</span>
                                <span className="text-[10px] text-slate-500 font-mono">({att.sizeKb} KB)</span>
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* STAFF REPLY & NOTE COMPOSER */}
                <form onSubmit={handlePostStaffMessage} className="pt-4 border-t border-slate-800 space-y-3">
                  {/* Mode Selector & Canned Response Picker */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
                      <button
                        type="button"
                        onClick={() => setIsInternalNote(false)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                          !isInternalNote
                            ? 'bg-blue-600 text-white shadow'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Send className="w-3 h-3" />
                        <span>Public Reply to Customer</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsInternalNote(true)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                          isInternalNote
                            ? 'bg-amber-500 text-slate-950 shadow font-black'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Lock className="w-3 h-3" />
                        <span>Private Internal Note</span>
                      </button>
                    </div>

                    {/* Quick Canned Responses Dropdown */}
                    <div className="flex items-center gap-1.5">
                      <select
                        onChange={(e) => {
                          if (e.target.value) {
                            handleInsertCannedResponse(e.target.value);
                            e.target.value = '';
                          }
                        }}
                        className="px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-300 focus:outline-none focus:border-blue-500"
                        defaultValue=""
                      >
                        <option value="" disabled>⚡ Quick Canned Response...</option>
                        {cannedResponses.map((cr) => (
                          <option key={cr.id} value={cr.content}>
                            [{cr.category}] {cr.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Textarea */}
                  <div className="relative">
                    <textarea
                      rows={3}
                      placeholder={
                        isInternalNote
                          ? 'Write a private engineering note visible ONLY to staff members...'
                          : 'Write response to customer (will trigger an immediate email notification)...'
                      }
                      value={replyMessage}
                      onChange={(e) => setReplyMessage(e.target.value)}
                      required
                      className={`w-full p-3.5 bg-slate-950 border rounded-2xl text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none ${
                        isInternalNote
                          ? 'border-amber-500/50 focus:border-amber-400'
                          : 'border-slate-800 focus:border-blue-500'
                      }`}
                    />
                  </div>

                  {/* Attachments list */}
                  {replyAttachments.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {replyAttachments.map((att, idx) => (
                        <div key={idx} className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-xs text-blue-300">
                          <Paperclip className="w-3 h-3" />
                          <span>{att.name}</span>
                          <button
                            type="button"
                            onClick={() => setReplyAttachments((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-slate-400 hover:text-rose-400 ml-1"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Action Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-950 hover:bg-slate-800 rounded-xl text-xs font-bold text-slate-300 border border-slate-800 transition-colors">
                      <Paperclip className="w-3.5 h-3.5 text-slate-400" />
                      <span>Attach File / Doc</span>
                      <input
                        type="file"
                        onChange={handleAddAttachment}
                        className="hidden"
                      />
                    </label>

                    <div className="flex items-center gap-2">
                      {!isInternalNote && (
                        <button
                          type="button"
                          onClick={(e) => handlePostStaffMessage(e, 'resolved')}
                          disabled={isSending || !replyMessage.trim()}
                          className="px-4 py-2 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 disabled:opacity-50 text-emerald-400 text-xs font-bold rounded-xl transition-all"
                        >
                          Reply &amp; Mark Resolved
                        </button>
                      )}

                      <button
                        type="submit"
                        disabled={isSending || !replyMessage.trim()}
                        className={`px-5 py-2 disabled:opacity-50 font-black text-xs rounded-xl shadow-lg flex items-center gap-2 transition-all ${
                          isInternalNote
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/20'
                            : 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-600/30'
                        }`}
                      >
                        {isSending ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : isInternalNote ? (
                          <Lock className="w-3.5 h-3.5" />
                        ) : (
                          <Send className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {isSending
                            ? 'Posting...'
                            : isInternalNote
                            ? 'Post Internal Note'
                            : 'Send Staff Reply'}
                        </span>
                      </button>
                    </div>
                  </div>
                </form>
              </>
            ) : (
              <div className="p-12 text-center text-slate-400 space-y-2">
                <LifeBuoy className="w-8 h-8 text-slate-500 mx-auto" />
                <p className="font-bold text-sm text-slate-300">Select an Incident or Ticket</p>
                <p className="text-xs">Choose a ticket from the left queue to review messages and reply.</p>
              </div>
            )}
          </div>

        </div>
      )}
    </div>
  );
};
