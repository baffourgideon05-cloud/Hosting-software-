import { 
  SupportTicket, 
  SupportDepartment, 
  KnowledgeBaseArticle, 
  CannedResponseTemplate, 
  SlaRule 
} from '../types';

export const DEFAULT_SUPPORT_DEPARTMENTS: SupportDepartment[] = [
  {
    id: 'dept-tech',
    name: 'Technical Support',
    description: 'Handles server configurations, DNS propagation, cPanel/WHM issues, SSL certificates, and PHP errors.',
    email: 'support@celoxaghana.online',
    assignedStaff: ['Gideon Baffour'],
    autoAssignment: true,
    defaultPriority: 'normal',
    slaHours: 4,
    autoReplyTemplate: 'Thank you for reaching Technical Support. A systems engineer is reviewing your request and will inspect server telemetry shortly.',
    isActive: true,
    ticketsCount: 0,
  },
  {
    id: 'dept-hosting',
    name: 'Hosting Support',
    description: 'Assists with cPanel hosting accounts, NVMe web space, WordPress setups, email mailboxes, and server migrations.',
    email: 'hosting@celoxaghana.online',
    assignedStaff: ['Gideon Baffour'],
    autoAssignment: true,
    defaultPriority: 'normal',
    slaHours: 4,
    autoReplyTemplate: 'Your hosting inquiry has been received. Our cloud hosting team is on standby to ensure 100% uptime.',
    isActive: true,
    ticketsCount: 0,
  },
  {
    id: 'dept-domain',
    name: 'Domain Support',
    description: 'Domain registrations, EPP transfer codes, DNSSEC, nameserver propagation, and WHOIS privacy management.',
    email: 'domains@celoxaghana.online',
    assignedStaff: ['Gideon Baffour'],
    autoAssignment: true,
    defaultPriority: 'normal',
    slaHours: 6,
    autoReplyTemplate: 'Thank you for contacting the Domain Registry Desk. We are checking DNS zone records and registry registry status.',
    isActive: true,
    ticketsCount: 0,
  },
  {
    id: 'dept-billing',
    name: 'Billing & Payments',
    description: 'Invoice settlements, Paystack Mobile Money verifications, custom bank transfers, and wallet deposits.',
    email: 'billing@celoxaghana.online',
    assignedStaff: ['Gideon Baffour (Google Admin)'],
    autoAssignment: false,
    defaultPriority: 'high',
    slaHours: 2,
    autoReplyTemplate: 'Your billing inquiry has been queued for immediate review by our finance team.',
    isActive: true,
    ticketsCount: 0,
  },
  {
    id: 'dept-sales',
    name: 'Sales & Enterprise Solutions',
    description: 'Pre-sales inquiries, enterprise dedicated servers, custom cloud cluster deployments, and volume discounts.',
    email: 'sales@celoxaghana.online',
    assignedStaff: ['Gideon Baffour (Google Admin)'],
    autoAssignment: true,
    defaultPriority: 'normal',
    slaHours: 8,
    autoReplyTemplate: 'Welcome to Celoxa Cloud Enterprise! A sales consultant will prepare your tailored proposal shortly.',
    isActive: true,
    ticketsCount: 0,
  },
  {
    id: 'dept-general',
    name: 'General Inquiries',
    description: 'General questions, account guidance, portal navigation, and partnership queries.',
    email: 'info@celoxaghana.online',
    assignedStaff: ['Gideon Baffour'],
    autoAssignment: true,
    defaultPriority: 'low',
    slaHours: 12,
    autoReplyTemplate: 'Thank you for contacting Celoxa. We will respond to your general inquiry as soon as possible.',
    isActive: true,
    ticketsCount: 0,
  },
];

export const DEFAULT_KNOWLEDGE_BASE_ARTICLES: KnowledgeBaseArticle[] = [
  {
    id: 'kb-1',
    title: 'How to Update Domain Nameservers (DNS Delegation)',
    slug: 'how-to-update-domain-nameservers',
    category: 'Domains',
    excerpt: 'Step-by-step instructions on setting custom or system default nameservers for your registered domain name.',
    content: `### Domain Nameserver Configuration Guide

Nameservers tell the global Internet which servers are authoritative for hosting your website's DNS zone files.

#### Using Celoxa Authoritative Anycast Nameservers (Recommended)
1. Navigate to **Domain Management Hub** > **My Domains**.
2. Click **Manage** on your domain (e.g. \`celoxaghana.online\`).
3. Under the **Nameservers** tab, select **System Default Nameservers**:
   * \`ns1.celoxaghana.online\`
   * \`ns2.celoxaghana.online\`
   * \`ns3.celoxaghana.online\`
   * \`ns4.celoxaghana.online\`
4. Click **Save Nameserver Configuration**.

#### Using Custom External Nameservers (e.g. Cloudflare, AWS Route53)
1. Select **Custom Nameservers** in the modal.
2. Enter your primary and secondary nameserver hostnames.
3. Allow **1 to 24 hours** for global root DNS caches to propagate worldwide.`,
    viewsCount: 1420,
    helpfulCount: 384,
    tags: ['nameservers', 'dns', 'propagation', 'cloudflare'],
    updatedAt: '2026-08-18 10:30',
  },
  {
    id: 'kb-2',
    title: 'How to Access cPanel & Control Panel Webmail',
    slug: 'how-to-access-cpanel-and-webmail',
    category: 'Hosting',
    excerpt: 'Quick SSO access to cPanel, phpMyAdmin, and roundcube webmail directly from your client hub.',
    content: `### Accessing Your cPanel Hosting Environment

Every active hosting package on Celoxa provides instant Single Sign-On (SSO) as well as direct browser links.

#### 1. Single Sign-On (SSO) Direct Login
1. Log into your **Customer Dashboard**.
2. Under **Active Hosting Services**, click **Manage Hosting** on your plan.
3. Click the **Launch cPanel Control Panel** or **Webmail** button.
4. You will be authenticated automatically without typing a password.

#### 2. Direct Browser Access
* **cPanel URL**: \`https://yourdomain.com:2083\` or \`https://cpanel.yourdomain.com\`
* **Webmail URL**: \`https://yourdomain.com:2096\` or \`https://webmail.yourdomain.com\`

*Note: Use the cPanel username and password sent to your registered email address upon account provisioning.*`,
    viewsCount: 2190,
    helpfulCount: 512,
    tags: ['cpanel', 'webmail', 'sso', 'hosting', 'login'],
    updatedAt: '2026-08-19 14:00',
  },
  {
    id: 'kb-3',
    title: 'How to Pay Invoices via Paystack (MTN MoMo, Telecel & Cards)',
    slug: 'how-to-pay-invoices-via-paystack',
    category: 'Billing',
    excerpt: 'Learn how to settle unpaid domain and hosting invoices with instant automatic activation via Mobile Money or debit cards.',
    content: `### Automated Invoice Payment with Paystack

All payments on Celoxa are processed through PCI-DSS Level 1 certified gateways with real-time provisioning.

#### Steps to Settle an Invoice:
1. Go to **Billing** > **Invoices**.
2. Click **Pay Now** on any unpaid invoice.
3. Choose **Paystack Gateway** or **Prepaid Wallet Balance**.
4. If using Paystack:
   * Select **Mobile Money** (MTN MoMo, Telecel Cash, AT Money) or **Bank Card** (Visa/Mastercard).
   * Enter your phone number and authorize the prompt on your mobile handset.
5. Once confirmed, your invoice status updates to **PAID** in real time and hosting/domain services are provisioned instantly!`,
    viewsCount: 3105,
    helpfulCount: 890,
    tags: ['payment', 'paystack', 'momo', 'mtn', 'invoice', 'billing'],
    updatedAt: '2026-08-20 08:45',
  },
  {
    id: 'kb-4',
    title: 'How to Connect a Domain Name to Your Hosting Plan',
    slug: 'how-to-connect-domain-to-hosting',
    category: 'cPanel & DNS',
    excerpt: 'Point your domain to your hosting server IP and configure the primary A record and CNAMEs.',
    content: `### Linking Your Registered Domain to Web Hosting

If your domain and hosting were purchased together, our provisioning automation connects them automatically. If purchased separately, follow these steps:

1. Look up your **Server IP Address** in your Hosting Overview (e.g. \`198.51.100.42\`).
2. Go to **DNS Zone Manager** for your domain.
3. Ensure the root **A Record** (\`@\`) points to your server IP.
4. Ensure the **CNAME Record** (\`www\`) points to your root domain (\`yourdomain.com\`).
5. Free Wildcard SSL will auto-issue within 15 minutes of DNS verification.`,
    viewsCount: 1840,
    helpfulCount: 420,
    tags: ['dns', 'a-record', 'cname', 'ssl', 'hosting'],
    updatedAt: '2026-08-15 16:20',
  },
  {
    id: 'kb-5',
    title: 'Understanding Domain Expiration & 30-Day Grace Period',
    slug: 'understanding-domain-expiration-and-grace-period',
    category: 'Domains',
    excerpt: 'What happens when a domain expires, renewal timelines, and redemption period policies.',
    content: `### Domain Expiration Lifecycle

1. **Active Period**: Your domain operates normally. You can enable Auto-Renewal at any time.
2. **Grace Period (0–30 Days post-expiry)**: The website and DNS may suspend, but you can still renew at standard renewal pricing without penalty.
3. **Redemption Period (30–60 Days post-expiry)**: Registry holds the domain; restoration requires an additional registry redemption fee.
4. **Pending Deletion**: Domain is permanently purged by the registry and made available for public registration.

*Tip: Keep Auto-Renewal enabled in your Domain Hub to avoid accidental domain drops.*`,
    viewsCount: 960,
    helpfulCount: 230,
    tags: ['renewal', 'expiry', 'grace-period', 'redemption'],
    updatedAt: '2026-08-12 11:10',
  },
];

export const DEFAULT_CANNED_RESPONSES: CannedResponseTemplate[] = [
  {
    id: 'crt-1',
    title: 'DNS Propagation Delay & Flush Cache',
    category: 'Domains',
    content: `Hello,

DNS updates typically take between 15 minutes and 24 hours to propagate across global ISP networks due to TTL caching. 

You can check real-time global propagation across 30+ regional nodes using DNSChecker.org. To refresh your local computer DNS resolver cache, run:
* **Windows**: \`ipconfig /flushdns\`
* **macOS**: \`sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder\`

Please let us know if you need us to review your zone records further.

Best regards,
Celoxa Systems Engineering`,
  },
  {
    id: 'crt-2',
    title: 'Payment Received & Service Activated',
    category: 'Billing',
    content: `Hello,

We have verified your payment. Your invoice has been marked as PAID and your service has been fully provisioned and activated.

You can download your official tax receipt anytime under Billing > Invoices in your Client Dashboard.

Thank you for choosing Celoxa Cloud Enterprise!`,
  },
  {
    id: 'crt-3',
    title: 'Hosting PHP Memory & Execution Limits Adjusted',
    category: 'Hosting',
    content: `Hello,

We have adjusted your hosting environment parameters:
* memory_limit: 512M
* upload_max_filesize: 128M
* post_max_size: 128M
* max_execution_time: 300s

Your PHP-FPM application worker pool has been reloaded. Please re-test your application import or execution now.`,
  },
  {
    id: 'crt-4',
    title: 'Free AutoSSL Certificate Provisioning',
    category: 'Technical',
    content: `Hello,

We checked your domain SSL status. The Let's Encrypt / cPanel AutoSSL certificate has been successfully generated and installed for both your root domain and \`www\` subdomain.

HTTPS is now enforced with HTTP/2 and TLS 1.3 security.`,
  },
];

export const DEFAULT_SLA_RULES: SlaRule[] = [
  { id: 'sla-1', department: 'Technical Support', priority: 'urgent', targetResponseHours: 1, escalateAfterHours: 2, enabled: true },
  { id: 'sla-2', department: 'Technical Support', priority: 'high', targetResponseHours: 2, escalateAfterHours: 4, enabled: true },
  { id: 'sla-3', department: 'Technical Support', priority: 'normal', targetResponseHours: 4, escalateAfterHours: 8, enabled: true },
  { id: 'sla-4', department: 'Billing & Payments', priority: 'urgent', targetResponseHours: 1, escalateAfterHours: 2, enabled: true },
  { id: 'sla-5', department: 'Billing & Payments', priority: 'high', targetResponseHours: 2, escalateAfterHours: 4, enabled: true },
  { id: 'sla-6', department: 'Billing & Payments', priority: 'normal', targetResponseHours: 4, escalateAfterHours: 8, enabled: true },
  { id: 'sla-7', department: 'Hosting Support', priority: 'normal', targetResponseHours: 4, escalateAfterHours: 8, enabled: true },
  { id: 'sla-8', department: 'Domain Support', priority: 'normal', targetResponseHours: 6, escalateAfterHours: 12, enabled: true },
];

/**
 * Clean support tickets: all demo tickets have been removed.
 * Real tickets appear only when actual registered users open them.
 */
export const INITIAL_SUPPORT_TICKETS: SupportTicket[] = [];
