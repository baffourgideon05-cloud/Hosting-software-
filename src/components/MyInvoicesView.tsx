import React, { useState } from 'react';
import {
  Receipt,
  CreditCard,
  Wallet,
  ArrowLeft,
  Search,
  CheckCircle2,
  AlertTriangle,
  Download,
  Eye,
  X,
  Plus
} from 'lucide-react';
import { Invoice, Currency } from '../types';
import { PaystackCheckoutModal } from './PaystackCheckoutModal';
import { systemDatabase } from '../services/systemDatabase';
import { commerceEngine } from '../services/commerceEngine';
import { CURRENCY_RATES } from '../utils/domainSearchEngine';
import { generatePrintablePdfDocument } from '../services/clientDocumentGenerator';

interface MyInvoicesViewProps {
  invoices: Invoice[];
  setInvoices: React.Dispatch<React.SetStateAction<Invoice[]>>;
  currency: Currency;
  customerEmail: string;
  customerName: string;
  onNavigateHome: () => void;
  onNavigateDashboard: () => void;
  onOpenAddFunds: () => void;
}

export const MyInvoicesView: React.FC<MyInvoicesViewProps> = ({
  invoices,
  setInvoices,
  currency,
  customerEmail,
  customerName,
  onNavigateHome,
  onNavigateDashboard,
  onOpenAddFunds
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unpaid' | 'paid' | 'cancelled'>('all');
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [viewInvoiceModal, setViewInvoiceModal] = useState<Invoice | null>(null);

  const currentSettings = systemDatabase.getSettings();

  const formatMoney = (amountGhs: number) => {
    const ghsRate = CURRENCY_RATES.GHS?.rate || 15.5;
    const rateInfo = CURRENCY_RATES[currency] || CURRENCY_RATES.GHS;
    if (currency === 'GHS') return `GH₵ ${amountGhs.toFixed(2)}`;
    const amountUsd = amountGhs / ghsRate;
    const converted = amountUsd * (rateInfo?.rate || 1);
    return `${rateInfo?.symbol || '$'}${converted.toFixed(2)}`;
  };

  const filteredInvoices = invoices.filter(inv => {
    const matchesSearch = inv.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          inv.items.some(i => i.description.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesStatus = statusFilter === 'all' || inv.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const overdueInvoices = invoices.filter(inv => inv.status === 'unpaid');
  const totalOverdue = overdueInvoices.reduce((acc, curr) => acc + curr.total, 0);

  const handlePaySuccess = (ref: string) => {
    if (selectedInvoice) {
      setInvoices(prev => prev.map(inv => inv.id === selectedInvoice.id ? { ...inv, status: 'paid', paidDate: new Date().toISOString().split('T')[0] } : inv));
      commerceEngine.markInvoiceAsPaid(selectedInvoice.id, customerName || 'Paystack Customer', `Paystack (${ref})`);
      
      // Dispatch real invoice paid receipt directly to customer's email inbox within seconds
      import('../services/emailTemplateEngine').then(({ emailTemplateEngine }) => {
        emailTemplateEngine.dispatchEmail({
          templateId: 'INVOICE_MARKED_PAID',
          recipientEmail: customerEmail,
          recipientName: customerName,
          variables: {
            customerName,
            customerEmail,
            invoiceNumber: selectedInvoice.invoiceNumber,
            amount: selectedInvoice.total.toFixed(2),
            currency: currency === 'GHS' ? 'GH₵' : '$',
            paymentMethod: `Paystack (${ref})`,
            date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
          }
        });
      }).catch(() => {});

      setIsPayModalOpen(false);
      setSelectedInvoice(null);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Header & Breadcrumbs */}
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          My Invoices
        </h1>
        <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
          <button 
            onClick={onNavigateHome}
            className="hover:text-blue-500 hover:underline transition-colors"
          >
            Portal Home
          </button>
          <span>/</span>
          <button 
            onClick={onNavigateDashboard}
            className="hover:text-blue-500 hover:underline transition-colors"
          >
            Client Area
          </button>
          <span>/</span>
          <span className="text-slate-600 dark:text-slate-300 font-semibold">My Invoices</span>
        </div>
      </div>

      {/* Overdue Warning Alert */}
      {overdueInvoices.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <div>
              You have <strong>{overdueInvoices.length} unpaid invoice(s)</strong> with an outstanding balance of <strong>{formatMoney(totalOverdue)}</strong>.
            </div>
          </div>
          <button
            onClick={() => {
              setSelectedInvoice(overdueInvoices[0]);
              setIsPayModalOpen(true);
            }}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs rounded-xl shadow-sm self-end sm:self-auto shrink-0"
          >
            Pay Invoice #{overdueInvoices[0].invoiceNumber} ({formatMoney(overdueInvoices[0].total)})
          </button>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Left Sidebar Actions */}
        <div className="lg:col-span-3 space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Billing Actions
            </h3>

            <div className="space-y-2">
              <button
                onClick={onOpenAddFunds}
                className="w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 flex items-center gap-2.5 transition-colors"
              >
                <Wallet className="w-4 h-4 text-emerald-500" />
                <span>Add Funds to Wallet</span>
              </button>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800" />

              <button
                onClick={onNavigateDashboard}
                className="w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 transition-colors"
              >
                <ArrowLeft className="w-4 h-4 text-slate-400" />
                <span>Back to Dashboard</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Invoices Table */}
        <div className="lg:col-span-9 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-5">
          
          {/* Top Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Invoices ({invoices.length})</option>
                <option value="unpaid">Unpaid ({invoices.filter(i => i.status === 'unpaid').length})</option>
                <option value="paid">Paid ({invoices.filter(i => i.status === 'paid').length})</option>
                <option value="cancelled">Cancelled ({invoices.filter(i => i.status === 'cancelled').length})</option>
              </select>
            </div>

            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search invoices..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase text-[10px] font-black tracking-wider">
                  <th className="pb-3 px-3">Invoice #</th>
                  <th className="pb-3 px-3">Invoice Date</th>
                  <th className="pb-3 px-3">Due Date</th>
                  <th className="pb-3 px-3">Total</th>
                  <th className="pb-3 px-3">Status</th>
                  <th className="pb-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {filteredInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      No invoices found.
                    </td>
                  </tr>
                ) : (
                  filteredInvoices.map((inv, invIdx) => (
                    <tr 
                      key={inv.id || `invoice-${inv.invoiceNumber || invIdx}`}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                      onClick={() => setViewInvoiceModal(inv)}
                    >
                      <td className="py-4 px-3 font-extrabold text-blue-600 dark:text-blue-400 font-mono">
                        #{inv.invoiceNumber}
                      </td>

                      <td className="py-4 px-3 text-slate-600 dark:text-slate-400">
                        {inv.issueDate || (inv as any).createdAt || 'Recent'}
                      </td>

                      <td className="py-4 px-3 text-slate-800 dark:text-slate-200 font-semibold">
                        {inv.dueDate}
                      </td>

                      <td className="py-4 px-3 font-extrabold text-slate-900 dark:text-white">
                        {formatMoney(inv.total)}
                      </td>

                      <td className="py-4 px-3">
                        {inv.status === 'paid' ? (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            Paid
                          </span>
                        ) : inv.status === 'unpaid' ? (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                            Unpaid
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600">
                            {inv.status}
                          </span>
                        )}
                      </td>

                      <td className="py-4 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-2">
                          {inv.status === 'unpaid' && (
                            <button
                              onClick={() => {
                                setSelectedInvoice(inv);
                                setIsPayModalOpen(true);
                              }}
                              className="px-3 py-1 bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px] rounded-lg shadow-sm"
                            >
                              Pay Now
                            </button>
                          )}
                          <button
                            onClick={() => {
                              generatePrintablePdfDocument({
                                id: inv.id,
                                type: inv.status === 'paid' ? 'receipt' : 'invoice',
                                title: `Invoice #${inv.invoiceNumber}`,
                                docNumber: inv.invoiceNumber,
                                date: inv.issueDate || 'Today',
                                customerName,
                                customerEmail,
                                amount: inv.total,
                                currency: currency === 'USD' ? 'USD' : currency === 'EUR' ? 'EUR' : currency === 'GBP' ? 'GBP' : 'GHS',
                                status: inv.status === 'paid' ? 'paid' : 'unpaid',
                                paymentMethod: inv.status === 'paid' ? 'Paystack / Mobile Money' : 'Pending Payment',
                                items: inv.items.map(it => ({ description: it.description, quantity: 1, amount: it.amount })),
                                subtotal: inv.total,
                                tax: 0,
                                total: inv.total
                              });
                            }}
                            className="p-1.5 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Download PDF Invoice / Receipt"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setViewInvoiceModal(inv)}
                            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="View Invoice"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

        </div>

      </div>

      {/* Invoice View Modal */}
      {viewInvoiceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-lg p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                  Invoice #{viewInvoiceModal.invoiceNumber}
                </h3>
                <span className={`text-[11px] font-bold uppercase ${viewInvoiceModal.status === 'paid' ? 'text-emerald-600' : 'text-rose-600'}`}>
                  Status: {viewInvoiceModal.status}
                </span>
              </div>
              <button onClick={() => setViewInvoiceModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="font-bold text-slate-400 uppercase text-[10px]">Line Items</div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {viewInvoiceModal.items.map((item, itemIdx) => (
                  <div key={(item as any).id || `invoice-item-${itemIdx}-${item.description}`} className="py-2 flex justify-between">
                    <span className="text-slate-700 dark:text-slate-300 font-medium">{item.description}</span>
                    <span className="font-bold text-slate-900 dark:text-white">{formatMoney(item.amount)}</span>
                  </div>
                ))}
              </div>
              <div className="pt-2 flex justify-between text-sm font-extrabold border-t border-slate-200 dark:border-slate-700">
                <span>Total Due:</span>
                <span>{formatMoney(viewInvoiceModal.total)}</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => {
                  generatePrintablePdfDocument({
                    id: viewInvoiceModal.id,
                    type: viewInvoiceModal.status === 'paid' ? 'receipt' : 'invoice',
                    title: `Invoice #${viewInvoiceModal.invoiceNumber}`,
                    docNumber: viewInvoiceModal.invoiceNumber,
                    date: viewInvoiceModal.issueDate || 'Today',
                    customerName,
                    customerEmail,
                    amount: viewInvoiceModal.total,
                    currency: currency === 'USD' ? 'USD' : currency === 'EUR' ? 'EUR' : currency === 'GBP' ? 'GBP' : 'GHS',
                    status: viewInvoiceModal.status === 'paid' ? 'paid' : 'unpaid',
                    paymentMethod: viewInvoiceModal.status === 'paid' ? 'Paystack / Mobile Money' : 'Pending Payment',
                    items: viewInvoiceModal.items.map(it => ({ description: it.description, quantity: 1, amount: it.amount })),
                    subtotal: viewInvoiceModal.total,
                    tax: 0,
                    total: viewInvoiceModal.total
                  });
                }}
                className="px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 flex items-center gap-1.5"
              >
                <Download className="w-4 h-4 text-emerald-500" />
                <span>Download Official PDF</span>
              </button>

              {viewInvoiceModal.status === 'unpaid' && (
                <button
                  onClick={() => {
                    const inv = viewInvoiceModal;
                    setViewInvoiceModal(null);
                    setSelectedInvoice(inv);
                    setIsPayModalOpen(true);
                  }}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white font-extrabold text-xs rounded-xl shadow-md"
                >
                  Pay Invoice Now
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Paystack Checkout Modal */}
      {isPayModalOpen && selectedInvoice && (
        <PaystackCheckoutModal
          onClose={() => setIsPayModalOpen(false)}
          amount={selectedInvoice.total}
          customerEmail={customerEmail}
          customerName={customerName}
          description={`Payment for Invoice #${selectedInvoice.invoiceNumber}`}
          onSuccess={handlePaySuccess}
          currency={currency}
          orderId={selectedInvoice.invoiceNumber}
          paystackConfig={systemDatabase.getPaymentSettings().paystack}
        />
      )}

    </div>
  );
};
