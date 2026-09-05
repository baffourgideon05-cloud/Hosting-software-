import { 
  HostingService, 
  SslService, 
  EmailService, 
  VpsService, 
  Invoice, 
  CustomerWallet, 
  TeamMember, 
  SupportTicket, 
  CustomerTimelineEvent, 
  RenewalReminderRule,
  CannedResponseTemplate
} from '../types';

export const DEFAULT_HOSTING_SERVICES: HostingService[] = [
  {
    id: 'hs-reseller-basic',
    name: 'Reseller Hosting - Basic',
    domain: 'celoxaghana.online',
    planName: 'Reseller Hosting - Basic',
    diskUsageMb: 12400,
    diskLimitMb: 50000,
    bandwidthUsageGb: 48.5,
    bandwidthLimitGb: 500,
    ipAddress: '198.51.100.42',
    phpVersion: 'PHP 8.2',
    cpanelUser: 'celoxareseller',
    price: 60.00,
    billingCycle: 'monthly',
    startDate: '2025-08-03',
    expiryDate: '2026-08-03',
    autoRenew: false,
    status: 'terminated',
    timeline: [
      { id: 'st-reseller-1', title: 'Reseller Package Ordered', description: 'Basic reseller node assigned', timestamp: '2025-08-03 10:00', type: 'created' },
      { id: 'st-reseller-2', title: 'Account Terminated', description: 'Service expired and archived per retention policy', timestamp: '2026-08-03 23:59', type: 'suspended' },
    ],
  },
  {
    id: 'hs-shared-starter',
    name: 'Shared Hosting - Starter',
    domain: 'celoxagh.com',
    planName: 'Shared Hosting - Starter',
    diskUsageMb: 850,
    diskLimitMb: 10000,
    bandwidthUsageGb: 5.2,
    bandwidthLimitGb: 100,
    ipAddress: '198.51.100.89',
    phpVersion: 'PHP 8.3',
    cpanelUser: 'celoxashared',
    price: 100.00,
    billingCycle: 'annually',
    startDate: '2025-08-23',
    expiryDate: '2026-08-23',
    autoRenew: true,
    status: 'pending',
    timeline: [
      { id: 'st-shared-1', title: 'Order Submitted', description: 'Pending nameserver DNS validation', timestamp: '2025-08-23 12:00', type: 'created' },
    ],
  },
  {
    id: 'hs-celoxa',
    name: 'Enterprise Cloud NVMe Pro',
    domain: 'celoxaghana.online',
    planName: 'Enterprise Cloud NVMe Pro',
    diskUsageMb: 3420,
    diskLimitMb: 50000,
    bandwidthUsageGb: 62.5,
    bandwidthLimitGb: 1000,
    ipAddress: '198.51.100.42',
    phpVersion: 'PHP 8.3',
    cpanelUser: 'celoxa_admin',
    price: 180.00,
    billingCycle: 'annually',
    startDate: '2025-01-01',
    expiryDate: '2028-01-01',
    autoRenew: true,
    status: 'active',
    timeline: [
      { id: 'st-celoxa-1', title: 'Celoxa Site Live & Active', description: 'Web app online on celoxaghana.online with Anycast CDN acceleration', timestamp: '2025-01-01 08:00', type: 'created' },
      { id: 'st-celoxa-2', title: 'NVMe Storage Allocated', description: '50GB NVMe partition mounted on US-East WHM Cluster', timestamp: '2025-01-01 08:05', type: 'provisioned' },
      { id: 'st-celoxa-3', title: 'Wildcard SSL Active', description: 'Let\'s Encrypt 4096-bit SSL deployed', timestamp: '2025-01-01 08:10', type: 'ssl_installed' },
    ],
  },
];
export const MOCK_HOSTING_SERVICES = DEFAULT_HOSTING_SERVICES;

export const DEFAULT_SSL_SERVICES: SslService[] = [
  {
    id: 'ssl-celoxa',
    domain: 'celoxaghana.online',
    type: 'EV SSL',
    issuer: 'DigiCert High-Assurance EV Wildcard',
    issuedDate: '2025-01-01',
    expiryDate: '2028-01-01',
    autoRenew: true,
    status: 'active',
    sanDomains: ['*.celoxaghana.online', 'celoxaghana.online', 'www.celoxaghana.online'],
    timeline: [
      { id: 'st-ssl-celoxa', title: 'EV SSL Issued & Active', description: '4096-bit RSA certificate deployed to Anycast Edge Nodes', timestamp: '2025-01-01 08:10', type: 'ssl_installed' },
    ],
  },
  {
    id: 'ssl-201',
    domain: 'celoxaghana.online',
    type: 'Wildcard SSL',
    issuer: 'Sectigo RSA Wildcard CA',
    issuedDate: '2025-08-15',
    expiryDate: '2026-08-15',
    autoRenew: true,
    status: 'active',
    sanDomains: ['*.celoxaghana.online', 'celoxaghana.online'],
    timeline: [
      { id: 'st-ssl-1', title: 'CSR Validation', description: 'Domain ownership verified via DNS TXT record', timestamp: '2025-08-15 10:18', type: 'created' },
      { id: 'st-ssl-2', title: 'Wildcard Cert Issued', description: 'RSA 2048-bit key deployed to edge nodes', timestamp: '2025-08-15 10:22', type: 'ssl_installed' },
    ],
  },
  {
    id: 'ssl-202',
    domain: 'apexdomain.com',
    type: 'EV SSL',
    issuer: 'DigiCert Extended Validation CA',
    issuedDate: '2025-09-01',
    expiryDate: '2026-09-01',
    autoRenew: true,
    status: 'active',
    sanDomains: ['apexdomain.com', 'www.apexdomain.com'],
    timeline: [
      { id: 'st-ssl-3', title: 'EV Green Bar Issued', description: 'Organization identity validated for Celoxa Cloud Enterprise', timestamp: '2025-09-01 11:00', type: 'ssl_installed' },
    ],
  },
];
export const MOCK_SSL_SERVICES = DEFAULT_SSL_SERVICES;

export const DEFAULT_EMAIL_SERVICES: EmailService[] = [
  {
    id: 'em-301',
    domain: 'celoxaghana.online',
    provider: 'Google Workspace',
    mailboxesCount: 8,
    maxMailboxes: 20,
    storagePerMailboxGb: 30,
    price: 6.00,
    expiryDate: '2026-09-15',
    autoRenew: true,
    status: 'active',
    timeline: [
      { id: 'st-em-1', title: 'Workspace DNS MX Synced', description: 'Google MX and DKIM TXT keys configured', timestamp: '2025-08-16 08:30', type: 'created' },
    ],
  },
  {
    id: 'em-302',
    domain: 'apexdomain.com',
    provider: 'Titan Business Email',
    mailboxesCount: 5,
    maxMailboxes: 10,
    storagePerMailboxGb: 10,
    price: 2.50,
    expiryDate: '2026-09-20',
    autoRenew: true,
    status: 'active',
    timeline: [
      { id: 'st-em-2', title: 'Titan Suite Provisioned', description: '5 Business Accounts generated', timestamp: '2025-09-02 12:00', type: 'provisioned' },
    ],
  },
];
export const MOCK_EMAIL_SERVICES = DEFAULT_EMAIL_SERVICES;

export const DEFAULT_VPS_SERVICES: VpsService[] = [
  {
    id: 'vps-401',
    hostname: 'vps-01.celoxaghana.online',
    os: 'Ubuntu 24.04 LTS (64-bit)',
    vCpus: 4,
    ramGb: 8,
    ssdGb: 160,
    ipAddress: '198.51.100.99',
    datacenterRegion: 'Frankfurt, DE (EU-Central-1)',
    price: 24.99,
    expiryDate: '2026-09-30',
    autoRenew: true,
    status: 'active',
    timeline: [
      { id: 'st-vps-1', title: 'KVM Node Provisioned', description: 'Dedicated CPU pinning enabled in Frankfurt DC', timestamp: '2025-09-05 14:00', type: 'created' },
    ],
  },
];
export const MOCK_VPS_SERVICES = DEFAULT_VPS_SERVICES;

export const DEFAULT_INVOICES: Invoice[] = [
  {
    id: 'inv-1001',
    invoiceNumber: 'INV-2026-1001',
    orderId: 'APX-928172',
    customerName: 'Gideon Baffour',
    customerEmail: 'gideon@celoxaghana.online',
    items: [
      { description: 'Domain Registration - celoxaghana.online (1 Year)', serviceType: 'domain', amount: 14.99 },
      { description: 'Cloud Business Pro Hosting (1 Year)', serviceType: 'hosting', amount: 155.88 },
      { description: 'Wildcard SSL Certificate', serviceType: 'ssl', amount: 49.99 },
    ],
    subtotal: 220.86,
    tax: 17.67,
    total: 238.53,
    currency: 'GHS',
    status: 'paid',
    issueDate: '2025-08-15',
    dueDate: '2025-08-15',
    paidDate: '2025-08-15 10:25',
    paymentMethod: 'Paystack MoMo (MTN)',
  },
  {
    id: 'inv-1002',
    invoiceNumber: 'INV-2026-1002',
    orderId: 'APX-817263',
    customerName: 'Gideon Baffour',
    customerEmail: 'gideon@celoxaghana.online',
    items: [
      { description: 'Google Workspace Starter (8 Mailboxes - 1 Month)', serviceType: 'email', amount: 48.00 },
    ],
    subtotal: 48.00,
    tax: 3.84,
    total: 51.84,
    currency: 'GHS',
    status: 'paid',
    issueDate: '2026-07-15',
    dueDate: '2026-07-15',
    paidDate: '2026-07-15 11:10',
    paymentMethod: 'Account Wallet Credit',
  },
  {
    id: 'inv-1003',
    invoiceNumber: 'INV-2026-1003',
    orderId: 'APX-773821',
    customerName: 'Gideon Baffour',
    customerEmail: 'gideon@celoxaghana.online',
    items: [
      { description: 'Annual Domain Renewal - apexdomain.com', serviceType: 'domain', amount: 12.99 },
      { description: 'Managed WP Enterprise Hosting Renewal', serviceType: 'hosting', amount: 239.88 },
    ],
    subtotal: 252.87,
    tax: 20.23,
    total: 273.10,
    currency: 'GHS',
    status: 'unpaid',
    issueDate: '2026-08-01',
    dueDate: '2026-09-01',
  },
];
export const MOCK_INVOICES = DEFAULT_INVOICES;

export const DEFAULT_CUSTOMER_WALLET: CustomerWallet = {
  balance: 385.50,
  currency: 'GHS',
  transactions: [
    { id: 'wtx-101', type: 'credit', amount: 500.00, currency: 'GHS', description: 'Wallet Top-Up via Paystack MTN MoMo', reference: 'PSTK-WAL-99281', date: '2026-07-01 14:22', balanceAfter: 500.00 },
    { id: 'wtx-102', type: 'debit', amount: 51.84, currency: 'GHS', description: 'Paid Invoice #INV-2026-1002 (Google Workspace)', reference: 'INV-2026-1002', date: '2026-07-15 11:10', balanceAfter: 448.16 },
    { id: 'wtx-103', type: 'debit', amount: 62.66, currency: 'GHS', description: 'Domain Backorder Deposit (.ai priority queue)', reference: 'BKO-88219', date: '2026-07-28 09:15', balanceAfter: 385.50 },
  ],
};
export const MOCK_CUSTOMER_WALLET = DEFAULT_CUSTOMER_WALLET;

export const DEFAULT_TEAM_MEMBERS: TeamMember[] = [
  {
    id: 'tm-1',
    name: 'Gideon Baffour',
    email: 'gideon@celoxaghana.online',
    role: 'Owner',
    isPrimaryOwner: true,
    status: 'active',
    addedDate: '2025-08-01',
    permissions: {
      viewInvoices: true,
      payInvoices: true,
      downloadReceipts: true,
      manageDomains: true,
      manageHosting: true,
      cancelHosting: true,
      openTickets: true,
      manageTeam: true,
    },
  },
  {
    id: 'tm-2',
    name: 'Sarah Connor',
    email: 'sarah.billing@celoxaghana.online',
    role: 'Billing Contact',
    isPrimaryOwner: false,
    status: 'active',
    addedDate: '2025-09-10',
    permissions: {
      viewInvoices: true,
      payInvoices: true,
      downloadReceipts: true,
      manageDomains: false,
      manageHosting: false,
      cancelHosting: false,
      openTickets: true,
      manageTeam: false,
    },
  },
  {
    id: 'tm-3',
    name: 'Michael Vance',
    email: 'michael.tech@celoxaghana.online',
    role: 'Technical Contact',
    isPrimaryOwner: false,
    status: 'active',
    addedDate: '2025-10-05',
    permissions: {
      viewInvoices: false,
      payInvoices: false,
      downloadReceipts: false,
      manageDomains: true,
      manageHosting: true,
      cancelHosting: false,
      openTickets: true,
      manageTeam: false,
    },
  },
];
export const MOCK_TEAM_MEMBERS = DEFAULT_TEAM_MEMBERS;

export const DEFAULT_SUPPORT_TICKETS: SupportTicket[] = [
  {
    id: 'tkt-582',
    ticketNumber: 'TKT-58291',
    customerName: 'Gideon Baffour',
    customerEmail: 'gideon@celoxaghana.online',
    subject: 'DNS Propagation verification for celoxaghana.online Wildcard SSL',
    department: 'Domains',
    serviceRelated: 'celoxaghana.online',
    priority: 'high',
    status: 'in_progress',
    waitingFor: 'customer',
    assignedAgent: 'Sarah Jenkins (Senior Systems Engineer)',
    createdAt: '2026-08-07 14:30',
    updatedAt: '2026-08-08 09:15',
    slaTargetHours: 2,
    messages: [
      {
        id: 'msg-1',
        senderName: 'Gideon Baffour',
        senderEmail: 'gideon@celoxaghana.online',
        isStaff: false,
        isInternalNote: false,
        content: 'Hi support team, I added a new A record sub.celoxaghana.online pointing to 198.51.100.42. Some of our team in Accra are seeing a 404 while US nodes resolve fine. Can you check Anycast DNS sync?',
        timestamp: '2026-08-07 14:30',
        attachments: [
          { name: 'dns-dig-output.txt', sizeKb: 12, url: '#' }
        ]
      },
      {
        id: 'msg-2',
        senderName: 'Sarah Jenkins',
        senderEmail: 's.jenkins@celoxaghana.online',
        isStaff: true,
        isInternalNote: true,
        content: 'INTERNAL NOTE: Checked Anycast Node AF-ACC-01. ISP caching TTL was set to 7200 in upstream router. Flushed edge DNS cache manually.',
        timestamp: '2026-08-07 15:10',
      },
      {
        id: 'msg-3',
        senderName: 'Sarah Jenkins',
        senderEmail: 's.jenkins@celoxaghana.online',
        isStaff: true,
        isInternalNote: false,
        content: 'Hello Gideon, thank you for reaching out. I inspected our African Anycast cluster node (AF-ACC-01). The record has successfully propagated globally. Please flush your local DNS cache (`ipconfig /flushdns`) or test via Google DNS 8.8.8.8.',
        timestamp: '2026-08-08 09:15',
      },
    ],
  },
  {
    id: 'tkt-583',
    ticketNumber: 'TKT-58292',
    customerName: 'Michael Vance',
    customerEmail: 'michael.tech@celoxaghana.online',
    subject: 'Request PHP memory limit increase to 512M on WordPress Cloud',
    department: 'Hosting',
    serviceRelated: 'apexdomain.com',
    priority: 'normal',
    status: 'open',
    waitingFor: 'admin',
    assignedAgent: 'David Osei (Cloud Platform)',
    createdAt: '2026-08-08 10:00',
    updatedAt: '2026-08-08 10:00',
    slaTargetHours: 4,
    messages: [
      {
        id: 'msg-10',
        senderName: 'Michael Vance',
        senderEmail: 'michael.tech@celoxaghana.online',
        isStaff: false,
        isInternalNote: false,
        content: 'We are importing a large WooCommerce catalog onto apexdomain.com and hit the 256M memory limit. Could you bump memory_limit to 512M in php.ini?',
        timestamp: '2026-08-08 10:00',
      },
    ],
  },
];
export const MOCK_SUPPORT_TICKETS = DEFAULT_SUPPORT_TICKETS;

export const DEFAULT_CUSTOMER_TIMELINE: CustomerTimelineEvent[] = [
  { id: 'ctl-1', category: 'service', title: 'Hosting Renewed', description: 'Business Pro Cloud Hosting auto-renewed for 12 months', timestamp: 'Today, 11:20 AM', actor: 'System Auto-Renew' },
  { id: 'ctl-2', category: 'billing', title: 'Payment Received', description: 'GH₵ 238.53 received via Paystack MoMo', timestamp: 'Yesterday, 04:15 PM', actor: 'Gideon Baffour', statusBadge: 'Paid' },
  { id: 'ctl-3', category: 'domain', title: 'DNS Records Updated', description: 'Added CNAME www -> celoxaghana.online and A record @ -> 198.51.100.42', timestamp: 'Aug 07, 2026', actor: 'Michael Vance' },
  { id: 'ctl-4', category: 'support', title: 'Ticket #TKT-582 Updated', description: 'Support agent Sarah Jenkins replied to ticket', timestamp: 'Aug 07, 2026', actor: 'Sarah Jenkins' },
  { id: 'ctl-5', category: 'security', title: 'Team Member Invited', description: 'Invited Sarah Connor as Billing Contact', timestamp: 'Aug 01, 2026', actor: 'Gideon Baffour' },
];
export const MOCK_CUSTOMER_TIMELINE = DEFAULT_CUSTOMER_TIMELINE;

export const DEFAULT_RENEWAL_RULES: RenewalReminderRule[] = [
  { id: 'rr-1', days: 60, timing: 'before_expiry', enabled: true, channel: 'email', subjectTemplate: 'Notice: Your domain {domain} expires in 60 days' },
  { id: 'rr-2', days: 30, timing: 'before_expiry', enabled: true, channel: 'email', subjectTemplate: 'Action Required: Renew {domain} before {expiry_date}' },
  { id: 'rr-3', days: 14, timing: 'before_expiry', enabled: true, channel: 'sms', subjectTemplate: 'ApexDomain Alert: {domain} expires in 14 days. Auto-renew status: {auto_renew}' },
  { id: 'rr-4', days: 7, timing: 'before_expiry', enabled: true, channel: 'email', subjectTemplate: 'URGENT: {domain} renewal due in 7 days' },
  { id: 'rr-5', days: 1, timing: 'before_expiry', enabled: true, channel: 'dashboard_banner', subjectTemplate: 'FINAL REMINDER: {domain} expires tomorrow!' },
  { id: 'rr-6', days: 1, timing: 'after_expiry', enabled: true, channel: 'email', subjectTemplate: 'Notice: {domain} has expired and entered Grace Period' },
];
export const MOCK_RENEWAL_RULES = DEFAULT_RENEWAL_RULES;

export const CANNED_RESPONSE_TEMPLATES: CannedResponseTemplate[] = [
  { id: 'crt-1', title: 'DNS Propagation Delay Instructions', category: 'Domains', content: 'Hello,\n\nDNS changes typically take 1 to 24 hours to propagate globally due to ISP TTL caching. You can verify global DNS propagation across 30+ regional locations at DNSChecker.org.\n\nIf you need immediate verification on your device, try flushing your OS DNS cache using:\n`ipconfig /flushdns` (Windows) or `sudo dscacheutil -flushcache` (macOS).\n\nBest regards,\nSupport Team' },
  { id: 'crt-2', title: 'Payment Confirmation & Receipt', category: 'Billing', content: 'Hello,\n\nWe have successfully received your payment. Your invoice has been marked as PAID, and your services have been automatically extended.\n\nYou can view and download your official PDF receipt anytime under Billing > Invoices in your portal.\n\nThank you for choosing ApexDomain!' },
  { id: 'crt-3', title: 'PHP Memory Limit & Max Upload Bump', category: 'Hosting', content: 'Hello,\n\nWe have updated your hosting server configuration:\n- memory_limit: 512M\n- upload_max_filesize: 128M\n- max_execution_time: 300s\n\nYour web server FPM pool has been reloaded. Please test your site upload/import now.' },
];
