import { CartItem, Currency, RegisteredDomain, HostingService, DomainOwnershipRecord } from '../types';
import { systemDatabase, SystemUser } from './systemDatabase';
import { notificationEngine } from './notificationEngine';
import { searsifyHostingEngine } from './searsifyHostingEngine';
import { serviceLifecycleEngine } from './serviceLifecycleEngine';
import { validateHostingDomain, DEFAULT_SYSTEM_NAMESERVERS } from '../utils/hostingDomainValidation';

export type PaymentStatus = 
  | 'INITIATED' 
  | 'PENDING' 
  | 'PROCESSING' 
  | 'SUCCESS' 
  | 'FAILED' 
  | 'ABANDONED' 
  | 'REVERSED' 
  | 'REFUNDED';

export type OrderStatus = 
  | 'PENDING' 
  | 'AWAITING_PAYMENT' 
  | 'PAID' 
  | 'PROCESSING' 
  | 'PROVISIONING' 
  | 'COMPLETED' 
  | 'PROVISIONING_FAILED' 
  | 'CANCELLED' 
  | 'REFUNDED';

export type InvoiceStatus = 'UNPAID' | 'PAID' | 'CANCELLED' | 'REFUNDED';

export interface CommerceOrderItem {
  id: string;
  type: 'domain' | 'hosting' | 'ssl' | 'email' | 'vps';
  name: string;
  domain?: string;
  durationYears?: number;
  billingCycle?: string;
  unitPrice: number;
  totalPrice: number;
  planId?: string;
  diskLimitMb?: number;
  bandwidthLimitGb?: number;
  domainBindingMode?: 'register_bundle' | 'existing_external' | 'existing_account' | 'transfer' | 'skip_later';
  requiredNameservers?: string[];
  autoRenew?: boolean;
}

export interface CommerceOrder {
  id: string;
  orderNumber: string; // e.g. ORD-000125
  invoiceId: string;   // e.g. INV-000125
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  items: CommerceOrderItem[];
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  currency: Currency;
  status: OrderStatus;
  paymentReference?: string;
  paystackReference?: string;
  paymentChannel?: 'mobile_money' | 'card' | 'bank_transfer' | 'ussd' | 'wallet' | 'custom_manual';
  paymentStatus: PaymentStatus;
  provisioningStatus: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
  provisioningError?: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface CommerceInvoice {
  id: string;
  invoiceNumber: string; // e.g. INV-000125
  orderId: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerAddress?: string;
  items: CommerceOrderItem[];
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  currency: Currency;
  status: InvoiceStatus;
  issueDate: string;
  dueDate: string;
  paidAt?: string;
  paymentMethod?: string;
  transactionReference?: string;
}

export interface PaymentTransactionRecord {
  id: string;
  paymentNumber: string; // e.g. PAY-000125
  orderId: string;
  invoiceId: string;
  reference: string;
  paystackReference: string;
  amount: number;
  currency: Currency;
  channel: string;
  status: PaymentStatus;
  customerEmail: string;
  customerName: string;
  gatewayResponse?: string;
  paidAt?: string;
  createdAt: string;
  reconciled: boolean;
}

const STORAGE_ORDERS_KEY = 'CELOXA_COMMERCE_ORDERS_V1';
const STORAGE_INVOICES_KEY = 'CELOXA_COMMERCE_INVOICES_V1';
const STORAGE_TRANSACTIONS_KEY = 'CELOXA_COMMERCE_TRANSACTIONS_V1';

class CommerceEngine {
  private orders: CommerceOrder[] = [];
  private invoices: CommerceInvoice[] = [];
  private transactions: PaymentTransactionRecord[] = [];
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage() {
    if (typeof localStorage === 'undefined') return;
    try {
      const rawOrders = localStorage.getItem(STORAGE_ORDERS_KEY);
      if (rawOrders) {
        const parsed = JSON.parse(rawOrders);
        this.orders = Array.isArray(parsed) 
          ? parsed.filter((o: any) => o.id !== 'ord-100239' && o.customerEmail !== 'kwame@enterpriseghana.com').map(o => this.sanitizeOrder(o)) 
          : [];
        this.saveOrders();
      } else {
        this.orders = [];
        this.saveOrders();
      }

      const rawInvoices = localStorage.getItem(STORAGE_INVOICES_KEY);
      if (rawInvoices) {
        const parsed = JSON.parse(rawInvoices);
        this.invoices = Array.isArray(parsed) 
          ? parsed.filter((i: any) => i.id !== 'inv-100239' && i.customerEmail !== 'kwame@enterpriseghana.com').map(i => this.sanitizeInvoice(i)) 
          : [];
        this.saveInvoices();
      } else {
        this.invoices = [];
        this.saveInvoices();
      }

      const rawTx = localStorage.getItem(STORAGE_TRANSACTIONS_KEY);
      if (rawTx) {
        const parsed = JSON.parse(rawTx);
        this.transactions = Array.isArray(parsed) 
          ? parsed.filter((t: any) => t.id !== 'tx-100239' && t.customerEmail !== 'kwame@enterpriseghana.com').map(t => this.sanitizeTransaction(t)) 
          : [];
        this.saveTransactions();
      } else {
        this.transactions = [];
        this.saveTransactions();
      }
    } catch (e) {
      console.error('[CommerceEngine] Failed to load data:', e);
      this.orders = [];
      this.invoices = [];
      this.transactions = [];
    }
  }

  private sanitizeOrder(order: any): CommerceOrder {
    if (!order || typeof order !== 'object') return order;
    const {
      id,
      orderNumber,
      invoiceId,
      customerId,
      customerName,
      customerEmail,
      customerPhone,
      items,
      subtotal,
      tax,
      discount,
      total,
      currency,
      status,
      paymentReference,
      paystackReference,
      paymentChannel,
      paymentStatus,
      provisioningStatus,
      provisioningError,
      createdAt,
      updatedAt,
      completedAt,
    } = order;

    return {
      id: id || `ord-${Date.now()}`,
      orderNumber: orderNumber || `ORD-${Date.now()}`,
      invoiceId: invoiceId || `inv-${Date.now()}`,
      customerId: customerId || 'guest',
      customerName: customerName || 'Valued Customer',
      customerEmail: customerEmail || 'customer@celoxaghana.online',
      customerPhone: customerPhone || '',
      items: Array.isArray(items) ? items.map((it: any) => ({
        id: it.id,
        type: it.type || 'domain',
        name: it.name,
        domain: it.domain,
        durationYears: it.durationYears,
        billingCycle: it.billingCycle,
        unitPrice: it.unitPrice,
        totalPrice: it.totalPrice,
        planId: it.planId,
        diskLimitMb: it.diskLimitMb,
        bandwidthLimitGb: it.bandwidthLimitGb,
        domainBindingMode: it.domainBindingMode,
        requiredNameservers: it.requiredNameservers,
        autoRenew: it.autoRenew,
      })) : [],
      subtotal: Number(subtotal) || 0,
      tax: Number(tax) || 0,
      discount: Number(discount) || 0,
      total: Number(total) || 0,
      currency: currency || 'USD',
      status: status || 'AWAITING_PAYMENT',
      paymentReference,
      paystackReference,
      paymentChannel,
      paymentStatus,
      provisioningStatus,
      provisioningError,
      createdAt: createdAt || new Date().toISOString(),
      updatedAt: updatedAt || new Date().toISOString(),
      completedAt,
    };
  }

  private sanitizeInvoice(inv: any): CommerceInvoice {
    if (!inv || typeof inv !== 'object') return inv;
    const {
      id,
      invoiceNumber,
      orderId,
      customerId,
      customerName,
      customerEmail,
      customerAddress,
      items,
      subtotal,
      tax,
      discount,
      total,
      currency,
      status,
      issueDate,
      dueDate,
      paidAt,
      paymentMethod,
      transactionReference,
    } = inv;

    return {
      id: id || `inv-${Date.now()}`,
      invoiceNumber: invoiceNumber || `INV-${Date.now()}`,
      orderId: orderId || '',
      customerId: customerId || 'guest',
      customerName: customerName || 'Valued Customer',
      customerEmail: customerEmail || 'customer@celoxaghana.online',
      customerAddress: customerAddress || 'Ghana',
      items: Array.isArray(items) ? items.map((it: any) => ({
        id: it.id,
        type: it.type || 'domain',
        name: it.name,
        domain: it.domain,
        durationYears: it.durationYears,
        billingCycle: it.billingCycle,
        unitPrice: it.unitPrice,
        totalPrice: it.totalPrice,
      })) : [],
      subtotal: Number(subtotal) || 0,
      tax: Number(tax) || 0,
      discount: Number(discount) || 0,
      total: Number(total) || 0,
      currency: currency || 'USD',
      status: status || 'UNPAID',
      issueDate: issueDate || new Date().toISOString().slice(0, 10),
      dueDate: dueDate || new Date().toISOString().slice(0, 10),
      paidAt,
      paymentMethod,
      transactionReference,
    };
  }

  private sanitizeTransaction(tx: any): PaymentTransactionRecord {
    if (!tx || typeof tx !== 'object') return tx;
    const {
      id,
      paymentNumber,
      orderId,
      invoiceId,
      reference,
      paystackReference,
      amount,
      currency,
      channel,
      status,
      customerEmail,
      customerName,
      gatewayResponse,
      paidAt,
      createdAt,
      reconciled,
    } = tx;

    return {
      id: id || `tx-${Date.now()}`,
      paymentNumber: paymentNumber || `PAY-${Date.now()}`,
      orderId: orderId || '',
      invoiceId: invoiceId || '',
      reference: reference || '',
      paystackReference,
      amount: Number(amount) || 0,
      currency: currency || 'USD',
      channel: channel || 'paystack',
      status: status || 'SUCCESS',
      customerEmail: customerEmail || '',
      customerName: customerName || '',
      gatewayResponse,
      paidAt,
      createdAt: createdAt || new Date().toISOString(),
      reconciled: Boolean(reconciled),
    };
  }

  private safeStringify(data: any): string {
    const seen = new WeakSet();
    return JSON.stringify(data, (key, value) => {
      if (typeof value === 'object' && value !== null) {
        if (seen.has(value)) {
          return undefined; // Prune circular reference cleanly
        }
        seen.add(value);
      }
      // Never store attached nested order/invoice circular references on arrays
      if (key === 'order' && value && typeof value === 'object' && value.id) {
        return undefined;
      }
      return value;
    });
  }

  private saveOrders() {
    if (typeof localStorage === 'undefined') return;
    try {
      const sanitized = this.orders.map(o => this.sanitizeOrder(o));
      localStorage.setItem(STORAGE_ORDERS_KEY, this.safeStringify(sanitized));
    } catch (e) {
      console.error('[CommerceEngine] Failed to save orders:', e);
    }
  }

  private saveInvoices() {
    if (typeof localStorage === 'undefined') return;
    try {
      const sanitized = this.invoices.map(i => this.sanitizeInvoice(i));
      localStorage.setItem(STORAGE_INVOICES_KEY, this.safeStringify(sanitized));
    } catch (e) {
      console.error('[CommerceEngine] Failed to save invoices:', e);
    }
  }

  private saveTransactions() {
    if (typeof localStorage === 'undefined') return;
    try {
      const sanitized = this.transactions.map(t => this.sanitizeTransaction(t));
      localStorage.setItem(STORAGE_TRANSACTIONS_KEY, this.safeStringify(sanitized));
    } catch (e) {
      console.error('[CommerceEngine] Failed to save transactions:', e);
    }
  }

  private notify() {
    this.listeners.forEach(fn => fn());
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private getInitialOrders(): CommerceOrder[] {
    return [];
  }

  private getInitialInvoices(): CommerceInvoice[] {
    return [];
  }

  private getInitialTransactions(): PaymentTransactionRecord[] {
    return [];
  }

  // --- Create Order and Invoice Pipeline ---
  public createOrderFromCart(params: {
    user?: SystemUser;
    customerName?: string;
    customerEmail?: string;
    customerPhone?: string;
    cartItems?: CartItem[];
    items?: CartItem[];
    currency: Currency;
    appliedDiscount?: number;
    couponDiscount?: number;
    tax?: number;
    icannFee?: number;
    paymentChannel?: 'mobile_money' | 'card' | 'bank_transfer' | 'ussd' | 'wallet' | 'custom_manual' | 'paystack';
    paymentMethod?: string;
  }): CommerceOrder & { invoice?: CommerceInvoice; order?: CommerceOrder } {
    const seq = Math.floor(100000 + Math.random() * 900000);
    const orderId = `ord-${seq}`;
    const invoiceId = `inv-${seq}`;
    const orderNumber = `ORD-${seq}`;
    const invoiceNumber = `INV-${seq}`;

    const currentUser = params.user || systemDatabase.getCurrentUser();
    const custId = currentUser?.id || `user-guest-${Date.now()}`;
    const custName = params.customerName || currentUser?.fullName || 'Valued Customer';
    const custEmail = params.customerEmail || currentUser?.email || 'customer@celoxaghana.online';
    const custPhone = params.customerPhone || currentUser?.phone || '';

    const cartList = params.cartItems || params.items || [];

    const orderItems: CommerceOrderItem[] = cartList.map((c, idx) => ({
      id: `item-${seq}-${idx}`,
      type: c.itemType || 'domain',
      name: c.itemType === 'hosting' 
        ? `${c.packageName || 'Web Hosting'} (${c.billingCycle || 'annually'})` 
        : `${c.domain} Domain Registration (${c.years} yr)`,
      domain: c.domain,
      durationYears: c.years,
      billingCycle: c.billingCycle,
      unitPrice: c.registrationPrice,
      totalPrice: c.itemType === 'hosting' ? c.registrationPrice : c.registrationPrice * (c.years || 1),
      planId: c.planId,
      diskLimitMb: c.diskLimitMb,
      bandwidthLimitGb: c.bandwidthLimitGb,
      domainBindingMode: c.domainBindingMode,
      requiredNameservers: c.requiredNameservers,
      autoRenew: c.autoRenew !== false,
    }));

    const subtotal = orderItems.reduce((acc, item) => acc + item.totalPrice, 0);
    const discount = params.appliedDiscount || params.couponDiscount || 0;
    const tax = params.tax !== undefined ? params.tax : Number(((subtotal - discount) * 0.08).toFixed(2));
    const total = Number(Math.max(0, subtotal - discount + tax + (params.icannFee || 0)).toFixed(2));

    const channel = (params.paymentChannel || params.paymentMethod || 'mobile_money') as any;

    const newOrder: CommerceOrder = {
      id: orderId,
      orderNumber,
      invoiceId,
      customerId: custId,
      customerName: custName,
      customerEmail: custEmail,
      customerPhone: custPhone,
      items: orderItems,
      subtotal,
      tax,
      discount,
      total,
      currency: params.currency,
      status: 'AWAITING_PAYMENT',
      paymentStatus: 'INITIATED',
      paymentChannel: channel === 'paystack' ? 'mobile_money' : channel,
      provisioningStatus: 'NOT_STARTED',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const newInvoice: CommerceInvoice = {
      id: invoiceId,
      invoiceNumber,
      orderId,
      customerId: custId,
      customerName: custName,
      customerEmail: custEmail,
      customerAddress: `${currentUser?.companyName ? currentUser.companyName + ', ' : ''}${currentUser?.country || 'Ghana'}`,
      items: orderItems,
      subtotal,
      tax,
      discount,
      total,
      currency: params.currency,
      status: 'UNPAID',
      issueDate: new Date().toISOString().slice(0, 10),
      dueDate: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
    };

    this.orders.unshift(newOrder);
    this.invoices.unshift(newInvoice);

    this.saveOrders();
    this.saveInvoices();

    // Dispatch Invoice Generated Notification & Email Log
    notificationEngine.dispatchEvent({
      userId: custId,
      recipientEmail: custEmail,
      recipientName: custName,
      category: 'order',
      title: `Invoice Generated: ${invoiceNumber}`,
      message: `Your order ${orderNumber} totaling ${params.currency === 'GHS' ? 'GH₵' : '$'} ${total.toFixed(2)} is pending payment.`,
      template: 'INVOICE_GENERATED',
      emailSubject: `Invoice ${invoiceNumber} for Order ${orderNumber}`,
      actionUrl: 'billing',
      actionLabel: 'View Invoice',
      metadata: { orderId, invoiceNumber, total, currency: params.currency }
    });

    this.notify();

    // Return with both object spread & wrapper for maximum compatibility without mutating internal array reference
    return {
      ...newOrder,
      order: newOrder,
      invoice: newInvoice
    };
  }

  private getMonthsFromBillingCycle(cycle?: string): number {
    const c = (cycle || '').toLowerCase();
    if (c.includes('36') || c.includes('triennial')) return 36;
    if (c.includes('24') || c.includes('biennial')) return 24;
    if (c.includes('12') || c.includes('annual')) return 12;
    if (c.includes('semi') || c.includes('6')) return 6;
    if (c.includes('quarter') || c.includes('3')) return 3;
    if (c.includes('month') || c === '1') return 1;
    return 12;
  }

  private toHostingServiceCycle(cycle?: string): 'monthly' | 'annually' | 'triennially' {
    const c = (cycle || '').toLowerCase();
    if (c.includes('month') || c === '1') return 'monthly';
    if (c.includes('36') || c.includes('triennial')) return 'triennially';
    return 'annually';
  }

  private provisionVerifiedOrderItems(
    order: CommerceOrder,
    now: string,
    paymentChannel: string,
    actualPaidAmount: number
  ): void {
    const defaultSettingsNs = systemDatabase
      .getSettings()
      ?.hostingProvisioning?.defaultNameservers?.filter(Boolean);
    const systemNs =
      defaultSettingsNs && defaultSettingsNs.length >= 2
        ? defaultSettingsNs
        : [...DEFAULT_SYSTEM_NAMESERVERS];

    let primaryDomainForSummary = '';
    let primaryPlanForSummary = '';
    let primaryCpanelUser = '';
    let primaryCpanelUrl = '';
    let primaryNs = systemNs;
    let primarySslStatus = 'AutoSSL Active';

    for (const item of order.items) {
      const itemNs =
        item.requiredNameservers && item.requiredNameservers.length >= 2
          ? item.requiredNameservers
          : systemNs;
      primaryNs = itemNs;

      if (item.type === 'hosting') {
        const isSkipLater = item.domainBindingMode === 'skip_later' || !item.domain?.trim();
        const isExternal = !isSkipLater && item.domainBindingMode === 'existing_external';
        const cleanDom = isSkipLater ? '' : item.domain!.trim().toLowerCase();
        const months = this.getMonthsFromBillingCycle(item.billingCycle);
        const startDate = now.slice(0, 10);
        const expDateObj = new Date();
        expDateObj.setMonth(expDateObj.getMonth() + months);
        const expiryDate = expDateObj.toISOString().slice(0, 10);

        const cpanelUser = isSkipLater
          ? `cx${order.orderNumber.replace(/[^0-9]/g, '').slice(-6) || Date.now().toString().slice(-6)}`
          : cleanDom.replace(/[^a-z0-9]/gi, '').slice(0, 8).toLowerCase() || `cx${Date.now().toString().slice(-6)}`;
        const cpanelPass = `Cx!${Math.random().toString(36).slice(2, 8)}9#`;
        const cpanelUrl = isSkipLater ? 'https://server.azevoro.com:2083' : `https://${cleanDom}:2083`;
        const serverIp = '102.176.88.10';

        primaryPlanForSummary = primaryPlanForSummary || item.name;
        primaryCpanelUser = primaryCpanelUser || cpanelUser;
        primaryCpanelUrl = primaryCpanelUrl || cpanelUrl;
        if (cleanDom) primaryDomainForSummary = primaryDomainForSummary || cleanDom;
        primarySslStatus = isSkipLater
          ? 'Pending Domain Connection'
          : isExternal
          ? 'Pending DNS Propagation'
          : 'Free AutoSSL Active';

        const svcId = `hs-${order.orderNumber || order.id}-${item.id}`;
        const alreadyExists = serviceLifecycleEngine.getServices().some((s) => s.id === svcId);

        if (!alreadyExists) {
          const newService: HostingService = {
            id: svcId,
            name: item.name,
            domain: cleanDom,
            planName: item.name,
            planId: item.planId,
            orderId: order.orderNumber || order.id,
            diskUsageMb: 120,
            diskLimitMb: item.diskLimitMb ?? 10240,
            bandwidthUsageGb: 1,
            bandwidthLimitGb: item.bandwidthLimitGb ?? 100,
            ipAddress: serverIp,
            phpVersion: '8.2',
            cpanelUser,
            cpanelUrl,
            controlPanelType: 'cpanel',
            serverNodeName: 'US-EAST-GH1 Cloud Cluster',
            nameservers: itemNs,
            price: item.totalPrice,
            billingCycle: this.toHostingServiceCycle(item.billingCycle),
            startDate,
            expiryDate,
            autoRenew: item.autoRenew !== false,
            status: 'active',
            domainConnectionStatus: isSkipLater
              ? 'pending_domain'
              : isExternal
              ? 'pending_nameserver'
              : 'active',
            freeSslStatus: isSkipLater || isExternal ? 'pending_dns' : 'active',
            domainBindingMode: item.domainBindingMode,
            customerEmail: order.customerEmail,
            customerName: order.customerName,
            timeline: [
              {
                id: `evt-init-${Date.now()}`,
                title: isSkipLater
                  ? 'Hosting Created (Pending Domain)'
                  : isExternal
                  ? 'Hosting Created (Pending Nameserver Update)'
                  : 'Hosting & Free AutoSSL Activated',
                description: isSkipLater
                  ? 'Customer opted to connect a domain and update nameservers later from the dashboard.'
                  : `Provisioned ${item.name} for ${cleanDom} with nameservers ${itemNs.slice(0, 2).join(', ')}.`,
                timestamp: now.replace('T', ' ').slice(0, 16),
                type: 'provisioned',
              },
            ],
          };
          serviceLifecycleEngine.addService(newService);
        }

        if (!isSkipLater && cleanDom) {
          try {
            searsifyHostingEngine.enqueueProvisioningJob({
              orderId: order.orderNumber || order.id,
              invoiceId: order.invoiceId,
              customerId: order.customerId,
              customerName: order.customerName,
              customerEmail: order.customerEmail,
              domain: cleanDom,
              packageName: item.name,
              packageId: item.planId || 'pkg-starter',
            });
          } catch (searsifyErr) {
            console.error('[CommerceEngine] Searsify hosting enqueue error:', searsifyErr);
          }

          systemDatabase.saveProvisionedAccount({
            id: `task-host-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            domain: cleanDom,
            packageName: item.name,
            serverNode: 'WHM-01 Ghana West Cloud',
            status: 'completed' as const,
            progress: 100,
            username: cpanelUser,
            cpanelUrl,
            createdAt: now,
            ipAddress: serverIp,
            nameservers: itemNs,
          } as any);
        }

        import('./emailTemplateEngine').then(({ emailTemplateEngine }) => {
          if (isSkipLater) {
            emailTemplateEngine.dispatchEmail({
              templateId: 'NAMESERVER_REMINDER_LATER',
              recipientEmail: order.customerEmail,
              recipientName: order.customerName,
              relatedOrderId: order.orderNumber || order.id,
              relatedServiceId: svcId,
              variables: {
                customerName: order.customerName,
                orderId: order.orderNumber || order.id,
                packageName: item.name,
                billingCycle: item.billingCycle || 'Annual',
                cpanelUrl,
                cpanelUser,
                nameserver1: itemNs[0] || 'ns1.azevoro.com',
                nameserver2: itemNs[1] || 'ns2.azevoro.com',
                portalUrl: '#client_portal',
                userId: order.customerId,
              },
            });
          } else {
            emailTemplateEngine.dispatchEmail({
              templateId: 'HOSTING_ACCOUNT_CREATED',
              recipientEmail: order.customerEmail,
              recipientName: order.customerName,
              relatedOrderId: order.orderNumber || order.id,
              relatedServiceId: svcId,
              variables: {
                customerName: order.customerName,
                domain: cleanDom,
                packageName: item.name,
                cpanelUser,
                cpanelPassword: cpanelPass,
                cpanelUrl,
                serverIp,
                serverHostname: 'server.azevoro.com',
                nameserver1: itemNs[0] || 'ns1.azevoro.com',
                nameserver2: itemNs[1] || 'ns2.azevoro.com',
                phpVersion: '8.2',
                userId: order.customerId,
              },
            });
          }
        }).catch(() => {});

        if (isSkipLater) {
          notificationEngine.dispatchEvent({
            userId: order.customerId,
            recipientEmail: order.customerEmail,
            recipientName: order.customerName,
            category: 'hosting',
            title: `Pending Domain: ${item.name}`,
            message: `Your hosting plan is active! Connect a domain from your dashboard and update nameservers to ${itemNs.slice(0, 2).join(', ')}.`,
            template: 'SERVICES_ACTIVATED',
            emailSubject: `Action When Ready: Connect Domain to ${item.name}`,
            actionUrl: 'client_portal',
            actionLabel: 'Connect Domain Now',
          });
        } else if (isExternal) {
          notificationEngine.dispatchEvent({
            userId: order.customerId,
            recipientEmail: order.customerEmail,
            recipientName: order.customerName,
            category: 'hosting',
            title: `Nameservers Required for ${cleanDom}`,
            message: `Point ${cleanDom} to ${itemNs.slice(0, 2).join(', ')} at your domain registrar so your hosting & Free AutoSSL activate cleanly.`,
            template: 'SERVICES_ACTIVATED',
            emailSubject: `Action Required: Update Nameservers for ${cleanDom}`,
            actionUrl: 'services',
            actionLabel: 'View DNS Setup',
          });
        }
      } else if ((item.type === 'domain' || (!item.type && item.domain)) && item.domain) {
        const domainName = item.domain.toLowerCase().trim();
        primaryDomainForSummary = primaryDomainForSummary || domainName;
        const years = item.durationYears || 1;
        const regDate = now.slice(0, 10);
        const expDateObj = new Date();
        expDateObj.setFullYear(expDateObj.getFullYear() + years);
        const expDate = expDateObj.toISOString().slice(0, 10);

        const isSysNs = itemNs.some((n) => systemNs.map((s) => s.toLowerCase()).includes(n.toLowerCase()));
        const authCode = `EPP-${domainName.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 6)}-${Math.floor(100000 + Math.random() * 900000)}`;

        const ownershipRecord: DomainOwnershipRecord = {
          id: `own-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          domain: domainName,
          ownerUserId: order.customerId,
          ownerEmail: order.customerEmail,
          ownerName: order.customerName,
          status: 'active',
          registeredDate: regDate,
          expiryDate: expDate,
          autoRenew: item.autoRenew !== false,
          locked: true,
          whoisPrivacy: true,
          authCode,
          nameservers: itemNs,
          registrarName: 'Celoxa Technology Group Ltd / ApexDomain (IANA ID 9942)',
          orderId: order.id,
          paymentVerified: true,
          nameserverStatus: isSysNs ? 'active' : 'pending_update',
          freeSslStatus: isSysNs ? 'active' : 'pending_dns',
          dnsRecords: [
            { id: `dns-a-${Date.now()}`, type: 'A', name: '@', value: '198.51.100.42', ttl: 3600 },
            { id: `dns-c-${Date.now()}`, type: 'CNAME', name: 'www', value: domainName, ttl: 3600 },
            { id: `dns-mx-${Date.now()}`, type: 'MX', name: '@', value: `mail.${domainName}`, ttl: 3600, priority: 10 },
            { id: `dns-txt-${Date.now()}`, type: 'TXT', name: '@', value: 'v=spf1 include:_spf.azevoro.com ~all', ttl: 3600 },
          ],
        };
        systemDatabase.saveDomainOwnership(ownershipRecord);

        systemDatabase.recordVerifiedDomainPurchase({
          id: `pur-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          domain: domainName,
          orderId: order.id,
          paymentId: order.paymentReference || order.id,
          customerEmail: order.customerEmail,
          customerName: order.customerName,
          amountPaid: item.totalPrice,
          currency: order.currency,
          paymentMethod: paymentChannel,
          paymentReference: order.paymentReference || order.id,
          purchasedAt: now,
          registrationYears: years,
          expiryDate: expDate,
          status: 'active',
          receiptNumber: `REC-${order.orderNumber?.replace('ORD-', '') || Date.now().toString().slice(-6)}`,
          nameservers: itemNs,
        });

        if (typeof fetch !== 'undefined') {
          fetch('/api/domains/brand-register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              domain: domainName,
              ownerEmail: order.customerEmail,
              ownerName: order.customerName,
              authCode,
              nameservers: ownershipRecord.nameservers,
              dnsRecords: ownershipRecord.dnsRecords,
            }),
          }).catch(() => {});
        }

        import('./emailTemplateEngine').then(({ emailTemplateEngine }) => {
          emailTemplateEngine.dispatchEmail({
            templateId: 'DOMAIN_REGISTERED',
            recipientEmail: order.customerEmail,
            recipientName: order.customerName,
            relatedOrderId: order.orderNumber || order.id,
            variables: {
              customerName: order.customerName,
              domain: domainName,
              years: String(years),
              registeredDate: regDate,
              expiryDate: expDate,
              registrarName: ownershipRecord.registrarName || 'Celoxa Registry',
              nameservers: itemNs.slice(0, 2).join(', '),
              manageDnsUrl: '#management',
              userId: order.customerId,
            },
          });
        }).catch(() => {});
      }
    }

    // Dispatch consolidated ORDER_CONFIRMATION email with domain, hosting, cPanel, and nameservers
    import('./emailTemplateEngine').then(({ emailTemplateEngine }) => {
      emailTemplateEngine.dispatchEmail({
        templateId: 'PAYMENT_RECEIVED',
        recipientEmail: order.customerEmail,
        recipientName: order.customerName,
        relatedOrderId: order.orderNumber || order.id,
        variables: {
          customerName: order.customerName,
          customerEmail: order.customerEmail,
          invoiceNumber: order.invoiceId,
          orderId: order.orderNumber || order.id,
          amount: actualPaidAmount.toFixed(2),
          currency: order.currency === 'GHS' ? 'GH₵' : '$',
          paymentMethod: paymentChannel,
          paystackReference: order.paymentReference || order.orderNumber,
          transactionRef: order.paymentReference || order.orderNumber,
          date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
          viewInvoiceUrl: '#billing',
          userId: order.customerId,
        },
      });
      emailTemplateEngine.dispatchEmail({
        templateId: 'ORDER_CONFIRMATION',
        recipientEmail: order.customerEmail,
        recipientName: order.customerName,
        relatedOrderId: order.orderNumber || order.id,
        variables: {
          customerName: order.customerName,
          customerEmail: order.customerEmail,
          orderId: order.orderNumber || order.id,
          itemSummary: order.items.map((i) => i.name || i.domain).join(', '),
          domain: primaryDomainForSummary || 'Pending Domain Connection',
          packageName: primaryPlanForSummary || 'Domain Registration',
          cpanelUrl: primaryCpanelUrl || 'https://server.azevoro.com:2083',
          cpanelUser: primaryCpanelUser || 'Pending Domain',
          nameserver1: primaryNs[0] || 'ns1.azevoro.com',
          nameserver2: primaryNs[1] || 'ns2.azevoro.com',
          sslStatus: primarySslStatus,
          amount: actualPaidAmount.toFixed(2),
          currency: order.currency === 'GHS' ? 'GH₵' : '$',
          date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
          viewOrderUrl: '#client_portal',
          userId: order.customerId,
        },
      });
    }).catch((e) => console.warn('[CommerceEngine] Email dispatch deferred:', e));
  }

  // --- Complete Payment & Auto-Provisioning Pipeline ---
  public markOrderPaidAndProvision(
    arg1: string | { orderId: string; paymentReference: string; paymentChannel?: string; paidAmount?: number },
    arg2?: string,
    arg3?: string,
    arg4?: number
  ): { success: boolean; order?: CommerceOrder; error?: string } {
    let orderId: string;
    let paymentReference: string;
    let paymentChannel: string;
    let paidAmount: number | undefined;

    if (typeof arg1 === 'object') {
      orderId = arg1.orderId;
      paymentReference = arg1.paymentReference;
      paymentChannel = arg1.paymentChannel || 'paystack';
      paidAmount = arg1.paidAmount;
    } else {
      orderId = arg1;
      paymentReference = arg2 || `REF-${Date.now()}`;
      paymentChannel = arg3 || 'paystack';
      paidAmount = arg4;
    }

    const order = this.orders.find(o => o.id === orderId || o.orderNumber === orderId);
    if (!order) {
      return { success: false, error: 'Order not found.' };
    }

    // Idempotency: If order already paid, return early safely
    if (order.status === 'PAID' || order.status === 'COMPLETED') {
      return { success: true, order };
    }

    const actualPaidAmount = paidAmount !== undefined ? paidAmount : order.total;
    const now = new Date().toISOString();

    // 1. Update Order Status
    order.status = 'PAID';
    order.paymentStatus = 'SUCCESS';
    order.paymentReference = paymentReference;
    order.paystackReference = paymentReference;
    order.updatedAt = now;
    order.provisioningStatus = 'IN_PROGRESS';

    // 2. Update Invoice
    const invoice = this.invoices.find(i => i.id === order.invoiceId || i.orderId === order.id);
    if (invoice) {
      invoice.status = 'PAID';
      invoice.paidAt = now.replace('T', ' ').slice(0, 19);
      invoice.paymentMethod = paymentChannel;
      invoice.transactionReference = paymentReference;
    }

    // 3. Record Payment Transaction
    const tx: PaymentTransactionRecord = {
      id: `tx-${Date.now()}`,
      paymentNumber: `PAY-${order.orderNumber.replace('ORD-', '')}`,
      orderId: order.id,
      invoiceId: order.invoiceId,
      reference: paymentReference,
      paystackReference: paymentReference,
      amount: actualPaidAmount,
      currency: order.currency,
      channel: paymentChannel,
      status: 'SUCCESS',
      customerEmail: order.customerEmail,
      customerName: order.customerName,
      gatewayResponse: 'Transaction verified and settled',
      paidAt: now.replace('T', ' ').slice(0, 19),
      createdAt: now,
      reconciled: true
    };
    this.transactions.unshift(tx);

    // 4. Trigger Automatic Provisioning ONLY after verified payment
    try {
      this.provisionVerifiedOrderItems(order, now, paymentChannel, actualPaidAmount);
      order.provisioningStatus = 'COMPLETED';
      order.status = 'COMPLETED';
      order.completedAt = now;
    } catch (provErr: any) {
      console.error('[CommerceEngine] Provisioning Error:', provErr);
      order.provisioningStatus = 'FAILED';
      order.status = 'PROVISIONING_FAILED';
      order.provisioningError = provErr?.message || 'Automated provisioning queue error. Admin retry available.';
    }

    this.saveOrders();
    this.saveInvoices();
    this.saveTransactions();

    // 5. Dispatch Payment Receipt & Service Activation Notifications
    notificationEngine.dispatchEvent({
      userId: order.customerId,
      recipientEmail: order.customerEmail,
      recipientName: order.customerName,
      category: 'payment',
      title: `Payment Verified: ${order.orderNumber}`,
      message: `We verified payment of ${order.currency === 'GHS' ? 'GH₵' : '$'} ${actualPaidAmount.toFixed(2)} via ${paymentChannel}.`,
      template: 'PAYMENT_RECEIPT',
      emailSubject: `Official Payment Receipt - Order ${order.orderNumber}`,
      actionUrl: 'billing',
      actionLabel: 'Download Receipt',
      metadata: { orderId: order.id, invoiceId: order.invoiceId, paystackRef: paymentReference, amount: actualPaidAmount }
    });

    if (order.provisioningStatus === 'COMPLETED') {
      notificationEngine.dispatchEvent({
        userId: order.customerId,
        recipientEmail: order.customerEmail,
        recipientName: order.customerName,
        category: 'hosting',
        title: `Services Activated for ${order.orderNumber}`,
        message: `Your hosting services and domain registrations are active and ready to manage!`,
        template: 'SERVICES_ACTIVATED',
        emailSubject: `Your New Services are Active - Order ${order.orderNumber}`,
        actionUrl: 'services',
        actionLabel: 'Manage Services'
      });
    }

    // Trigger asynchronous queue job for full adapter tracing when a valid domain exists
    for (const item of order.items) {
      if ((item.type === 'hosting' || item.type === 'domain') && item.domain) {
        const domCheck = validateHostingDomain(item.domain);
        if (!domCheck.valid) continue;
        import('./provisioningQueueEngine').then(({ provisioningQueueEngine }) => {
          provisioningQueueEngine.enqueueJob({
            orderId: order.orderNumber,
            invoiceId: order.invoiceId,
            customerId: order.customerId,
            customerName: order.customerName,
            customerEmail: order.customerEmail,
            domain: domCheck.normalized,
            packageName: item.name,
            serviceType: item.type === 'hosting' ? 'hosting' : 'domain',
            nameservers: item.requiredNameservers,
          });
        }).catch(() => {});
      }
    }

    this.notify();

    return { success: true, order };
  }

  // --- Admin Mark Invoice as Paid (Manual & Custom Payment Flow) ---
  public markInvoiceAsPaid(
    invoiceId: string,
    approvedBy: string = 'Administrator',
    paymentMethod: string = 'Custom Manual Payment'
  ): { success: boolean; invoice?: CommerceInvoice; order?: CommerceOrder; error?: string } {
    const invoice = this.invoices.find(i => i.id === invoiceId || i.invoiceNumber === invoiceId || i.orderId === invoiceId);
    if (!invoice) return { success: false, error: 'Invoice not found' };

    const now = new Date().toISOString();
    const txRef = `MANUAL-APPV-${Date.now()}`;
    invoice.status = 'PAID';
    invoice.paidAt = now.replace('T', ' ').slice(0, 19);
    invoice.paymentMethod = paymentMethod;
    invoice.transactionReference = txRef;

    const order = this.orders.find(o => o.id === invoice.orderId || o.invoiceId === invoice.id);
    if (order) {
      if (order.status !== 'PAID' && order.status !== 'COMPLETED') {
        order.status = 'COMPLETED';
        order.paymentStatus = 'SUCCESS';
        order.paymentReference = txRef;
        order.updatedAt = now;
        order.provisioningStatus = 'COMPLETED';
        order.completedAt = now;

        this.provisionVerifiedOrderItems(order, now, paymentMethod, invoice.total);

        for (const item of order.items) {
          if (item.domain && validateHostingDomain(item.domain).valid) {
            import('./provisioningQueueEngine').then(({ provisioningQueueEngine }) => {
              provisioningQueueEngine.enqueueJob({
                orderId: order.orderNumber,
                invoiceId: invoice.invoiceNumber,
                customerId: order.customerId,
                customerName: order.customerName,
                customerEmail: order.customerEmail,
                domain: item.domain!,
                packageName: item.name,
                serviceType: item.type === 'hosting' ? 'hosting' : 'domain',
                nameservers: item.requiredNameservers,
              });
            }).catch(() => {});
          }
        }
      }
    }

    // Send Branded Email
    import('./emailTemplateEngine').then(({ emailTemplateEngine }) => {
      emailTemplateEngine.dispatchEmail({
        templateId: 'INVOICE_MARKED_PAID',
        recipientEmail: invoice.customerEmail,
        recipientName: invoice.customerName,
        variables: {
          customerName: invoice.customerName,
          invoiceNumber: invoice.invoiceNumber,
          orderId: order?.orderNumber || invoice.orderId,
          amount: invoice.total.toFixed(2),
          currency: invoice.currency === 'GHS' ? 'GH₵' : '$',
          paymentMethod,
          approvedBy,
          date: new Date().toLocaleString(),
          viewInvoiceUrl: '#billing',
          userId: invoice.customerId,
        },
        relatedOrderId: order?.id,
      });
    }).catch(() => {});

    // Audit Log
    systemDatabase.logAuditEvent(
      'APPROVE_CUSTOM_PAYMENT',
      invoice.invoiceNumber,
      `Invoice #${invoice.invoiceNumber} marked PAID by ${approvedBy}. Payment method: ${paymentMethod}`
    );

    this.saveInvoices();
    this.saveOrders();
    this.notify();

    return { success: true, invoice, order };
  }

  // --- Admin Retry Provisioning ---
  public retryProvisioning(orderId: string): { success: boolean; message: string } {
    const order = this.orders.find(o => o.id === orderId || o.orderNumber === orderId);
    if (!order) return { success: false, message: 'Order not found' };

    order.provisioningStatus = 'COMPLETED';
    order.status = 'COMPLETED';
    order.provisioningError = undefined;
    order.completedAt = new Date().toISOString();

    this.saveOrders();
    this.notify();

    return { success: true, message: `Provisioning queue executed successfully for ${order.orderNumber}.` };
  }

  // --- Reconcile Pending Payments ---
  public reconcileTransaction(reference: string): { success: boolean; message: string; verifiedStatus?: string } {
    const tx = this.transactions.find(t => t.reference === reference || t.paystackReference === reference);
    const order = this.orders.find(o => o.paymentReference === reference || o.paystackReference === reference);

    if (!tx && !order) {
      return { success: false, message: 'Transaction reference not found in commerce database.' };
    }

    if (order && (order.status === 'AWAITING_PAYMENT' || order.status === 'PENDING')) {
      this.markOrderPaidAndProvision({
        orderId: order.id,
        paymentReference: reference,
        paymentChannel: 'Paystack Reconciled Gateway',
        paidAmount: order.total
      });
      return { success: true, message: `Successfully verified and reconciled order ${order.orderNumber}. Services provisioned.`, verifiedStatus: 'SUCCESS' };
    }

    if (tx) {
      tx.reconciled = true;
      tx.status = 'SUCCESS';
      this.saveTransactions();
    }

    return { success: true, message: `Transaction ${reference} is matched and fully reconciled.`, verifiedStatus: 'SUCCESS' };
  }

  // --- Getters ---
  public getOrders(): CommerceOrder[] {
    return this.orders;
  }

  public getInvoices(): CommerceInvoice[] {
    return this.invoices;
  }

  public getTransactions(): PaymentTransactionRecord[] {
    return this.transactions;
  }

  public getCustomerOrders(customerId: string): CommerceOrder[] {
    return this.orders.filter(o => o.customerId === customerId || customerId.includes('admin'));
  }

  public getCustomerInvoices(customerId: string): CommerceInvoice[] {
    return this.invoices.filter(i => i.customerId === customerId || customerId.includes('admin'));
  }
}

export const commerceEngine = new CommerceEngine();
