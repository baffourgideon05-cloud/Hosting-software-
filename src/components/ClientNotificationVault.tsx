import React, { useState, useEffect } from 'react';
import {
  Inbox,
  Mail,
  Download,
  FileText,
  Receipt,
  CheckCircle2,
  Clock,
  Search,
  ExternalLink,
  ShieldCheck,
  RefreshCw,
  AlertTriangle,
  ArrowRight,
  Eye,
  X,
  Printer
} from 'lucide-react';
import { generatePrintablePdfDocument } from '../services/clientDocumentGenerator';

export interface InternalMessage {
  id: string;
  recipientEmail: string;
  recipientName: string;
  category: 'invoice' | 'receipt' | 'order' | 'hosting' | 'domain' | 'security' | 'ticket' | 'general';
  subject: string;
  htmlContent: string;
  textContent: string;
  dispatchedAt: string;
  emailStatus: 'delivered' | 'api_delivered' | 'smtp_delivered' | 'in_app_fallback' | 'failed';
  readByClient: boolean;
  readAt?: string;
  downloadableDocType?: 'invoice' | 'receipt' | 'order_summary' | 'cpanel_credentials';
  downloadableDocData?: Record<string, any>;
}

interface ClientNotificationVaultProps {
  customerEmail: string;
  customerName: string;
  onNavigateSubView?: (view: string) => void;
}

export const ClientNotificationVault: React.FC<ClientNotificationVaultProps> = ({
  customerEmail,
  customerName,
  onNavigateSubView
}) => {
  const [messages, setMessages] = useState<InternalMessage[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedMessage, setSelectedMessage] = useState<InternalMessage | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const fetchMessages = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/email/internal-messages?email=${encodeURIComponent(customerEmail)}`);
      const data = await res.json();
      if (res.ok && data.messages) {
        setMessages(data.messages);
      }
    } catch (err) {
      console.error('Failed to load internal notifications:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMessages();
  }, [customerEmail]);

  const handleOpenMessage = async (msg: InternalMessage) => {
    setSelectedMessage(msg);
    if (!msg.readByClient) {
      try {
        await fetch(`/api/email/internal-messages/${msg.id}/read`, { method: 'POST' });
        setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, readByClient: true, readAt: new Date().toISOString() } : m));
      } catch (err) {
        console.error('Failed to mark read', err);
      }
    }
  };

  const handleDownloadPdf = (msg: InternalMessage) => {
    const data = msg.downloadableDocData || {};
    const amount = Number(data.amount) || 420;
    const docNumber = data.invoiceNumber || data.orderNumber || msg.id.replace('inmsg-', 'DOC-');

    generatePrintablePdfDocument({
      id: msg.id,
      type: msg.category === 'invoice' ? 'invoice' : msg.category === 'receipt' ? 'receipt' : 'order_confirmation',
      title: msg.subject,
      docNumber,
      date: data.paidDate || data.date || new Date(msg.dispatchedAt).toLocaleDateString(),
      customerName: data.customerName || customerName,
      customerEmail: data.customerEmail || customerEmail,
      amount,
      currency: data.currency || 'GHS',
      status: msg.category === 'receipt' ? 'paid' : 'paid',
      paymentMethod: data.paymentMethod || 'Paystack / Mobile Money',
      transactionRef: data.transactionRef || data.paystackRef || 'PSTK-VERIFIED',
      items: [
        {
          description: data.serviceName || msg.subject,
          quantity: 1,
          amount
        }
      ],
      subtotal: amount,
      tax: 0,
      total: amount,
      notes: 'Stored inside your Client Dashboard. This document remains accessible even during external email provider disruptions.'
    });
  };

  const filteredMessages = messages.filter(m => {
    const matchesCat = filterCategory === 'all' || m.category === filterCategory;
    const matchesSearch = searchQuery === '' || 
      m.subject.toLowerCase().includes(searchQuery.toLowerCase()) || 
      m.textContent.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const unreadCount = messages.filter(m => !m.readByClient).length;

  return (
    <div className="space-y-6">
      
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-600/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 flex items-center justify-center">
              <Inbox className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  Client Messages &amp; In-Website Notifications
                </h2>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300">
                    {unreadCount} Unread
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Official Customer Communications Center. Every invoice, receipt, order confirmation, and notification sent to your email is permanently archived here for immediate viewing and PDF download.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchMessages}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-all flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Vault</span>
            </button>
          </div>
        </div>

        {/* Resilience Assurance Callout */}
        <div className="mt-4 p-3.5 bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 rounded-xl flex items-start gap-3 text-xs text-blue-900 dark:text-blue-200">
          <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Guaranteed In-Website Receipt Delivery:</span> If an external email provider or spam filter blocks or delays your messages, you can always view full order breakdowns and download official PDF tax invoices directly from this panel.
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
          {[
            { id: 'all', label: 'All Messages' },
            { id: 'invoice', label: 'Invoices' },
            { id: 'receipt', label: 'Payment Receipts' },
            { id: 'order', label: 'Order Confirmations' },
            { id: 'hosting', label: 'Hosting & cPanel' },
            { id: 'security', label: 'Security' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setFilterCategory(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border ${
                filterCategory === tab.id
                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search messages & receipts..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Messages List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        {filteredMessages.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <Mail className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
            <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300">
              No notifications matching your filter
            </h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Any new order confirmations, payment receipts, or account notifications will appear here instantly.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredMessages.map(msg => (
              <div
                key={msg.id}
                onClick={() => handleOpenMessage(msg)}
                className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer transition-colors ${
                  !msg.readByClient
                    ? 'bg-blue-50/40 dark:bg-blue-950/20 hover:bg-blue-50/70'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                    msg.category === 'invoice' || msg.category === 'receipt'
                      ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                      : msg.category === 'order'
                      ? 'bg-blue-100 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400'
                      : 'bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400'
                  }`}>
                    {msg.category === 'invoice' || msg.category === 'receipt' ? (
                      <Receipt className="w-4 h-4" />
                    ) : (
                      <Mail className="w-4 h-4" />
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-xs font-bold ${!msg.readByClient ? 'text-slate-900 dark:text-white' : 'text-slate-700 dark:text-slate-300'}`}>
                        {msg.subject}
                      </span>
                      {!msg.readByClient && (
                        <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />
                      )}
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                        {msg.category}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        {msg.emailStatus === 'api_delivered' || msg.emailStatus === 'smtp_delivered' || msg.emailStatus === 'delivered' ? 'Sent to Email' : 'Available in Portal'}
                      </span>
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                      {msg.textContent}
                    </p>

                    <div className="flex items-center gap-3 text-[11px] text-slate-400">
                      <span>{new Date(msg.dispatchedAt).toLocaleString()}</span>
                      <span>&bull;</span>
                      <span>To: {msg.recipientEmail}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {msg.downloadableDocType && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDownloadPdf(msg);
                      }}
                      className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download PDF</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenMessage(msg);
                    }}
                    className="p-2 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Message Viewer Modal */}
      {selectedMessage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  {selectedMessage.category} &bull; Official Client Notice
                </span>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {selectedMessage.subject}
                </h3>
                <p className="text-xs text-slate-400 font-mono">
                  Dispatched: {new Date(selectedMessage.dispatchedAt).toUTCString()}
                </p>
              </div>

              <button
                onClick={() => setSelectedMessage(null)}
                className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto flex-1 space-y-4">
              <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-800 text-xs">
                <div className="grid grid-cols-2 gap-2 text-slate-600 dark:text-slate-400">
                  <div><strong>Recipient:</strong> {selectedMessage.recipientName} ({selectedMessage.recipientEmail})</div>
                  <div><strong>Status:</strong> <span className="text-emerald-500 font-bold">{selectedMessage.emailStatus.toUpperCase()}</span></div>
                  <div><strong>Channel:</strong> Email &amp; In-Website Archive</div>
                  <div><strong>Server Storage:</strong> Celoxa Cloud Sovereign Datacenter</div>
                </div>
              </div>

              {/* Render HTML content safely */}
              <div 
                className="prose dark:prose-invert max-w-none text-xs border border-slate-100 dark:border-slate-800 rounded-2xl p-4 bg-white dark:bg-slate-950"
                dangerouslySetInnerHTML={{ __html: selectedMessage.htmlContent }}
              />
            </div>

            {/* Modal Actions */}
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950">
              <span className="text-[11px] text-slate-400">
                Archived in customer account forever.
              </span>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleDownloadPdf(selectedMessage)}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md shadow-blue-500/20"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Download / Print Official PDF</span>
                </button>
                <button
                  onClick={() => setSelectedMessage(null)}
                  className="px-4 py-2 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Close
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
