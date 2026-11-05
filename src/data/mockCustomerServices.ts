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

/**
 * CLEAN INITIAL SERVICE STATES
 * 
 * All demo services, demo packages, and demo invoices have been removed.
 * Active services, domains, and invoices appear ONLY when a genuine customer has completed a verified payment.
 */
export const DEFAULT_HOSTING_SERVICES: HostingService[] = [];
export const MOCK_HOSTING_SERVICES = DEFAULT_HOSTING_SERVICES;

export const DEFAULT_SSL_SERVICES: SslService[] = [];
export const MOCK_SSL_SERVICES = DEFAULT_SSL_SERVICES;

export const DEFAULT_EMAIL_SERVICES: EmailService[] = [];
export const MOCK_EMAIL_SERVICES = DEFAULT_EMAIL_SERVICES;

export const DEFAULT_VPS_SERVICES: VpsService[] = [];
export const MOCK_VPS_SERVICES = DEFAULT_VPS_SERVICES;

export const DEFAULT_INVOICES: Invoice[] = [];
export const MOCK_INVOICES = DEFAULT_INVOICES;

export const DEFAULT_CUSTOMER_WALLET: CustomerWallet = {
  balance: 0.00,
  currency: 'GHS',
  transactions: [],
};
export const MOCK_CUSTOMER_WALLET = DEFAULT_CUSTOMER_WALLET;

export const DEFAULT_TEAM_MEMBERS: TeamMember[] = [];
export const MOCK_TEAM_MEMBERS = DEFAULT_TEAM_MEMBERS;

export const DEFAULT_SUPPORT_TICKETS: SupportTicket[] = [];
export const MOCK_SUPPORT_TICKETS = DEFAULT_SUPPORT_TICKETS;

export const DEFAULT_CUSTOMER_TIMELINE: CustomerTimelineEvent[] = [];
export const MOCK_CUSTOMER_TIMELINE = DEFAULT_CUSTOMER_TIMELINE;

export const DEFAULT_RENEWAL_RULES: RenewalReminderRule[] = [
  { id: 'rr-1', days: 60, timing: 'before_expiry', enabled: true, channel: 'email', subjectTemplate: 'Notice: Your domain {domain} expires in 60 days' },
  { id: 'rr-2', days: 30, timing: 'before_expiry', enabled: true, channel: 'email', subjectTemplate: 'Action Required: Renew {domain} before {expiry_date}' },
  { id: 'rr-3', days: 14, timing: 'before_expiry', enabled: true, channel: 'sms', subjectTemplate: 'Alert: {domain} expires in 14 days. Auto-renew status: {auto_renew}' },
  { id: 'rr-4', days: 7, timing: 'before_expiry', enabled: true, channel: 'email', subjectTemplate: 'URGENT: {domain} renewal due in 7 days' },
  { id: 'rr-5', days: 1, timing: 'before_expiry', enabled: true, channel: 'dashboard_banner', subjectTemplate: 'FINAL REMINDER: {domain} expires tomorrow!' },
  { id: 'rr-6', days: 1, timing: 'after_expiry', enabled: true, channel: 'email', subjectTemplate: 'Notice: {domain} has expired and entered Grace Period' },
];
export const MOCK_RENEWAL_RULES = DEFAULT_RENEWAL_RULES;

export const CANNED_RESPONSE_TEMPLATES: CannedResponseTemplate[] = [
  { id: 'crt-1', title: 'DNS Propagation Delay Instructions', category: 'Domains', content: 'Hello,\n\nDNS changes typically take 1 to 24 hours to propagate globally due to ISP TTL caching. You can verify global DNS propagation across 30+ regional locations at DNSChecker.org.\n\nIf you need immediate verification on your device, try flushing your OS DNS cache using:\n`ipconfig /flushdns` (Windows) or `sudo dscacheutil -flushcache` (macOS).\n\nBest regards,\nSupport Team' },
  { id: 'crt-2', title: 'Payment Confirmation & Receipt', category: 'Billing', content: 'Hello,\n\nWe have successfully received your payment. Your invoice has been marked as PAID, and your services have been automatically extended.\n\nYou can view and download your official PDF receipt anytime under Billing > Invoices in your portal.\n\nThank you for choosing Celoxa Ghana Cloud Systems!' },
  { id: 'crt-3', title: 'PHP Memory Limit & Max Upload Bump', category: 'Hosting', content: 'Hello,\n\nWe have updated your hosting server configuration:\n- memory_limit: 512M\n- upload_max_filesize: 128M\n- max_execution_time: 300s\n\nYour web server FPM pool has been reloaded. Please test your site upload/import now.' },
];
