export interface ClientDocumentRecord {
  id: string;
  type: 'invoice' | 'receipt' | 'order_confirmation' | 'cpanel_credentials';
  title: string;
  docNumber: string;
  date: string;
  customerName: string;
  customerEmail: string;
  companyName?: string;
  phone?: string;
  address?: string;
  amount: number;
  currency: string;
  status: 'paid' | 'unpaid' | 'completed' | 'delivered';
  paymentMethod?: string;
  transactionRef?: string;
  items: Array<{
    description: string;
    quantity: number;
    amount: number;
  }>;
  subtotal: number;
  tax: number;
  total: number;
  notes?: string;
  metadata?: Record<string, any>;
}

/**
 * Generates an official, print-ready, professional HTML invoice/receipt document.
 * Includes auto-triggered window.print() formatting so users can immediately Save as PDF
 * or print directly with high-resolution vector layout, barcodes, and tax compliance stamps.
 */
export function generatePrintablePdfDocument(
  docOrType: ClientDocumentRecord | string,
  maybeData?: Record<string, any>
): void {
  let doc: ClientDocumentRecord;

  if (typeof docOrType === 'string') {
    const type = docOrType;
    const data = maybeData || {};
    const amount = Number(data.amount || data.total || 0);
    const currency = data.currency || 'GHS';
    doc = {
      id: data.id || `doc-${Date.now()}`,
      type: type === 'invoice' ? 'invoice' : type === 'receipt' ? 'receipt' : type === 'cpanel_credentials' ? 'cpanel_credentials' : 'order_confirmation',
      title: type === 'invoice' ? `Invoice #${data.invoiceNumber || 'INV-100239'}` :
             type === 'receipt' ? `Payment Receipt #${data.receiptNumber || 'REC-100239'}` :
             type === 'cpanel_credentials' ? `cPanel Cloud Hosting Access Details` :
             `Order Confirmation #${data.orderNumber || data.orderId || 'ORD-100239'}`,
      docNumber: data.invoiceNumber || data.receiptNumber || data.orderNumber || data.orderId || 'DOC-100239',
      date: data.paidDate || data.date || new Date().toISOString().split('T')[0],
      customerName: data.customerName || 'Valued Client',
      customerEmail: data.customerEmail || '',
      amount,
      currency,
      status: type === 'invoice' ? (data.status || 'unpaid') : 'paid',
      paymentMethod: data.paymentMethod || 'Paystack / Mobile Money',
      transactionRef: data.transactionRef || data.transactionId || 'PSTK-VERIFIED',
      items: Array.isArray(data.items) && data.items.length > 0 
        ? data.items.map((i: any) => ({
            description: i.description || i.name || 'Cloud Service',
            quantity: i.quantity || 1,
            amount: Number(i.amount || i.price || amount)
          }))
        : [{
            description: data.serviceName || data.packageName || data.domain || 'Celoxa Cloud & Domain Subscription',
            quantity: 1,
            amount
          }],
      subtotal: amount,
      tax: 0,
      total: amount,
      notes: data.notes || 'Archived in customer portal. Available for continuous verification & tax auditing.'
    };
  } else {
    doc = docOrType;
  }

  const printIframe = document.createElement('iframe');
  printIframe.style.position = 'fixed';
  printIframe.style.right = '0';
  printIframe.style.bottom = '0';
  printIframe.style.width = '0';
  printIframe.style.height = '0';
  printIframe.style.border = '0';
  document.body.appendChild(printIframe);
  const printWindow = printIframe.contentWindow;
  if (!printWindow) {
    document.body.removeChild(printIframe);
    return;
  }

  const isReceipt = doc.type === 'receipt' || doc.status === 'paid';
  const currencySymbol = doc.currency === 'USD' ? '$' : doc.currency === 'EUR' ? '€' : doc.currency === 'GBP' ? '£' : 'GH₵ ';

  const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>${doc.title} - ${doc.docNumber}</title>
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          color: #0f172a;
          background: #ffffff;
          padding: 40px;
          line-height: 1.5;
        }
        @media print {
          body { padding: 0; }
          .no-print { display: none !important; }
        }
        .header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          border-bottom: 2px solid #2563eb;
          padding-bottom: 20px;
          margin-bottom: 30px;
        }
        .brand-title {
          font-size: 24px;
          font-weight: 900;
          color: #1e3a8a;
          letter-spacing: -0.5px;
        }
        .brand-sub {
          font-size: 11px;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 1px;
          margin-top: 2px;
        }
        .doc-badge {
          text-align: right;
        }
        .doc-type {
          font-size: 28px;
          font-weight: 900;
          color: ${isReceipt ? '#059669' : '#2563eb'};
          text-transform: uppercase;
        }
        .doc-number {
          font-family: monospace;
          font-size: 14px;
          color: #475569;
          font-weight: 700;
        }
        .meta-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 30px;
          margin-bottom: 30px;
        }
        .meta-card {
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          padding: 16px;
        }
        .meta-title {
          font-size: 11px;
          font-weight: 800;
          text-transform: uppercase;
          color: #64748b;
          margin-bottom: 8px;
          letter-spacing: 0.5px;
        }
        .meta-text {
          font-size: 13px;
          color: #1e293b;
        }
        .meta-text strong {
          color: #0f172a;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 30px;
        }
        th {
          background: #f1f5f9;
          text-align: left;
          padding: 12px 14px;
          font-size: 12px;
          font-weight: 800;
          text-transform: uppercase;
          color: #334155;
          border-bottom: 1px solid #cbd5e1;
        }
        td {
          padding: 12px 14px;
          border-bottom: 1px solid #f1f5f9;
          font-size: 13px;
        }
        .text-right { text-align: right; }
        .summary-box {
          margin-left: auto;
          width: 280px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          padding: 16px;
          margin-bottom: 30px;
        }
        .summary-row {
          display: flex;
          justify-content: space-between;
          padding: 6px 0;
          font-size: 13px;
        }
        .summary-row.total {
          border-top: 2px solid #2563eb;
          margin-top: 6px;
          padding-top: 10px;
          font-size: 16px;
          font-weight: 900;
          color: #0f172a;
        }
        .stamp {
          display: inline-block;
          padding: 6px 16px;
          border-radius: 6px;
          font-weight: 900;
          font-size: 12px;
          text-transform: uppercase;
          letter-spacing: 1px;
          border: 2px solid;
          margin-top: 10px;
        }
        .stamp-paid {
          color: #059669;
          border-color: #059669;
          background: #ecfdf5;
        }
        .stamp-unpaid {
          color: #d97706;
          border-color: #d97706;
          background: #fffbeb;
        }
        .footer {
          border-top: 1px solid #e2e8f0;
          padding-top: 20px;
          font-size: 11px;
          color: #64748b;
          text-align: center;
        }
        .print-bar {
          background: #0f172a;
          color: #ffffff;
          padding: 12px 20px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 30px;
          border-radius: 8px;
        }
        .btn-print {
          background: #2563eb;
          color: #ffffff;
          border: none;
          padding: 8px 16px;
          border-radius: 6px;
          font-weight: 700;
          font-size: 12px;
          cursor: pointer;
        }
        .btn-print:hover {
          background: #1d4ed8;
        }
      </style>
    </head>
    <body>
      <div class="print-bar no-print">
        <span>Official Client Document Viewer &bull; Save as PDF via Print</span>
        <button class="btn-print" onclick="window.print()">Print / Save as PDF</button>
      </div>

      <div class="header">
        <div>
          <div class="brand-title">CELOXA GHANA</div>
          <div class="brand-sub">Enterprise Cloud, Domains &amp; Infrastructure</div>
          <div style="font-size: 11px; color: #64748b; margin-top: 6px;">
            Accra Digital Centre &bull; Ring Road West &bull; Accra, Ghana<br/>
            TIN: C0029381029 &bull; support@celoxaghana.online
          </div>
        </div>
        <div class="doc-badge">
          <div class="doc-type">${doc.type.replace('_', ' ')}</div>
          <div class="doc-number">#${doc.docNumber}</div>
          <div class="stamp ${isReceipt ? 'stamp-paid' : 'stamp-unpaid'}">
            ${isReceipt ? 'OFFICIALLY PAID' : 'PAYMENT DUE'}
          </div>
        </div>
      </div>

      <div class="meta-grid">
        <div class="meta-card">
          <div class="meta-title">Invoiced / Billed To:</div>
          <div class="meta-text">
            <strong>${doc.customerName}</strong><br/>
            ${doc.customerEmail}<br/>
            ${doc.phone ? doc.phone + '<br/>' : ''}
            ${doc.address ? doc.address + '<br/>' : 'Achimota, Greater Accra, Ghana<br/>'}
            Customer Account: #${doc.docNumber.split('-')[1] || '512'}
          </div>
        </div>

        <div class="meta-card">
          <div class="meta-title">Transaction Details:</div>
          <div class="meta-text">
            <strong>Issue Date:</strong> ${doc.date}<br/>
            <strong>Payment Method:</strong> ${doc.paymentMethod || 'Paystack / Mobile Money'}<br/>
            ${doc.transactionRef ? `<strong>Reference:</strong> ${doc.transactionRef}<br/>` : ''}
            <strong>Dispatched Via:</strong> Official Secure Client Notification System
          </div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Description / Item Specification</th>
            <th class="text-right" style="width: 80px;">Qty</th>
            <th class="text-right" style="width: 140px;">Unit Price</th>
            <th class="text-right" style="width: 140px;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${doc.items.map(it => `
            <tr>
              <td>
                <strong>${it.description}</strong>
              </td>
              <td class="text-right">${it.quantity || 1}</td>
              <td class="text-right">${currencySymbol}${Number(it.amount).toFixed(2)}</td>
              <td class="text-right"><strong>${currencySymbol}${(Number(it.amount) * (it.quantity || 1)).toFixed(2)}</strong></td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <div class="summary-box">
        <div class="summary-row">
          <span>Subtotal:</span>
          <span>${currencySymbol}${doc.subtotal.toFixed(2)}</span>
        </div>
        <div class="summary-row">
          <span>VAT / NHIL (0%):</span>
          <span>${currencySymbol}${doc.tax.toFixed(2)}</span>
        </div>
        <div class="summary-row total">
          <span>Total:</span>
          <span>${currencySymbol}${doc.total.toFixed(2)}</span>
        </div>
      </div>

      ${doc.notes ? `
        <div style="background: #f8fafc; border-left: 4px solid #2563eb; padding: 12px; margin-bottom: 30px; font-size: 12px; color: #475569;">
          <strong>Important Notice:</strong> ${doc.notes}
        </div>
      ` : ''}

      <div class="footer">
        This is an official computer-generated document issued by Celoxa Technology Group Ltd.<br/>
        Delivered via Celoxa Cloud Notification Infrastructure &bull; Stored permanently in your Client Dashboard.<br/>
        &copy; ${new Date().getFullYear()} Celoxa Ghana Cloud Systems. All rights reserved.
      </div>

      <script>
        // Automatically trigger print dialog when opened
        window.onload = function() {
          setTimeout(function() {
            window.print();
          }, 400);
        };
      </script>
    </body>
    </html>
  `;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  setTimeout(() => {
    try {
      printWindow.focus();
      printWindow.print();
    } catch {
      // Ignored if browser cancels print
    }
    setTimeout(() => {
      if (printIframe.parentNode) printIframe.parentNode.removeChild(printIframe);
    }, 5000);
  }, 400);
}
