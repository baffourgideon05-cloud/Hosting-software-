import { EmailTemplate, EmailBrandingConfig, EmailOutboxRecord, EmailTemplateId } from '../types';
import { notificationEngine } from './notificationEngine';
import { systemDatabase } from './systemDatabase';

const STORAGE_BRANDING_KEY = 'CELOXA_EMAIL_BRANDING_V1';
const STORAGE_TEMPLATES_KEY = 'CELOXA_EMAIL_TEMPLATES_V1';
const STORAGE_OUTBOX_KEY = 'CELOXA_EMAIL_OUTBOX_V1';

export const DEFAULT_EMAIL_BRANDING: EmailBrandingConfig = {
  companyName: 'Celoxa Ghana Cloud Systems',
  brandTagline: 'Enterprise Tier 3 Cloud Datacenter & Domain Registry',
  logoUrl: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=200&auto=format&fit=crop&q=80',
  brandLogoHeight: 40,
  brandPreset: 'celoxa_enterprise',
  buttonStyle: 'rounded',
  headerBgColor: '#0f172a',
  senderName: 'Celoxa Automated Provisioning & Security',
  senderEmail: 'baffourgideon05@gmail.com',
  supportEmail: 'baffourgideon05@gmail.com',
  supportPhone: '+233 (0) 24 123 4567',
  websiteUrl: 'https://celoxaghana.online',
  primaryColor: '#4f46e5', // Indigo 600
  accentColor: '#10b981', // Emerald 500
  footerText: 'Celoxa Ghana Cloud Infrastructure & Domain Registry Services • Enterprise Tier 3 Cloud Datacenter, Accra, Ghana',
};

export interface BrandPresetOption {
  id: 'celoxa_enterprise' | 'apex_cloud' | 'gold_coast' | 'cyber_shield' | 'modern_minimal' | 'custom';
  name: string;
  tagline: string;
  companyName: string;
  logoUrl: string;
  primaryColor: string;
  accentColor: string;
  headerBgColor: string;
  buttonStyle: 'rounded' | 'pill' | 'square';
  description: string;
}

export const BRAND_PRESETS: BrandPresetOption[] = [
  {
    id: 'celoxa_enterprise',
    name: 'Celoxa Ghana Enterprise (Default)',
    tagline: 'Enterprise Tier 3 Cloud Datacenter & Domain Registry',
    companyName: 'Celoxa Ghana Cloud Systems',
    logoUrl: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=200&auto=format&fit=crop&q=80',
    primaryColor: '#4f46e5',
    accentColor: '#10b981',
    headerBgColor: '#0f172a',
    buttonStyle: 'rounded',
    description: 'Corporate indigo and emerald theme with midnight navy header.',
  },
  {
    id: 'apex_cloud',
    name: 'Apex Global Cloud (Sky & Obsidian)',
    tagline: 'High-Availability Global NVMe Cloud Infrastructure',
    companyName: 'Apex Cloud Networks',
    logoUrl: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=200&auto=format&fit=crop&q=80',
    primaryColor: '#0284c7',
    accentColor: '#38bdf8',
    headerBgColor: '#030712',
    buttonStyle: 'pill',
    description: 'Modern sky blue and deep obsidian with rounded pill buttons.',
  },
  {
    id: 'cyber_shield',
    name: 'CyberSec Shield (Security & Compliance)',
    tagline: 'DDoS-Shielded NVMe & Encrypted Cloud Hosting',
    companyName: 'CyberSec Shield Cloud',
    logoUrl: 'https://images.unsplash.com/photo-1563986768609-322da13575f3?w=200&auto=format&fit=crop&q=80',
    primaryColor: '#059669',
    accentColor: '#10b981',
    headerBgColor: '#064e3b',
    buttonStyle: 'rounded',
    description: 'High-trust security emerald palette with forest dark header.',
  },
  {
    id: 'gold_coast',
    name: 'Gold Coast Prestige (African Tech Hub)',
    tagline: 'Premier West African Domain & Cloud Services',
    companyName: 'Gold Coast Web Registry',
    logoUrl: 'https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?w=200&auto=format&fit=crop&q=80',
    primaryColor: '#d97706',
    accentColor: '#f59e0b',
    headerBgColor: '#18181b',
    buttonStyle: 'rounded',
    description: 'Prestigious warm amber and zinc luxury theme.',
  },
  {
    id: 'modern_minimal',
    name: 'Modern Clean Light (Minimalist White)',
    tagline: 'Ultra-Fast Developer Cloud Infrastructure',
    companyName: 'NovaCloud Systems',
    logoUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200&auto=format&fit=crop&q=80',
    primaryColor: '#2563eb',
    accentColor: '#64748b',
    headerBgColor: '#ffffff',
    buttonStyle: 'pill',
    description: 'Crisp light aesthetic with cobalt accents for contemporary brands.',
  },
];

export const DEFAULT_TEMPLATES: EmailTemplate[] = [
  {
    id: 'CLIENT_WELCOME_ACCOUNT_CREATED',
    name: 'Client Welcome & Account Activation (Automated on Registration)',
    category: 'system',
    description: 'Automatically dispatched to the client registered email address immediately upon creating an account.',
    variables: ['customerName', 'customerEmail', 'portalUrl', 'loginUrl', 'accountType', 'temporaryPassword', 'supportEmail', 'supportPhone', 'date', 'verificationUrl'],
    subjectTemplate: 'Welcome to {companyName} - Your Account is Active & Ready!',
    bodyTemplate: `
      <div style="padding: 24px; background: #ffffff; border-radius: 12px;">
        <div style="text-align: center; margin-bottom: 20px;">
          <div style="display: inline-block; padding: 12px 18px; background: #eff6ff; border-radius: 50px; color: #4338ca; font-size: 16px; font-weight: bold;">
            🚀 Welcome to {companyName}
          </div>
          <h2 style="color: #0f172a; margin-top: 14px; margin-bottom: 4px; font-size: 22px; font-weight: 800;">Account Successfully Activated!</h2>
          <p style="color: #64748b; font-size: 14px; margin-top: 0;">Your enterprise cloud infrastructure and domain client profile is ready.</p>
        </div>

        <p style="color: #334155; font-size: 15px; line-height: 1.6;">
          Hello <strong>{customerName}</strong>,
        </p>
        <p style="color: #475569; font-size: 15px; line-height: 1.6;">
          Thank you for joining <strong>{companyName}</strong>. Your account has been registered with the email address <strong>{customerEmail}</strong>. You can now manage domain names, launch high-performance NVMe cPanel hosting, access 24/7 engineering support, and track your invoices in one unified client portal.
        </p>

        <div style="margin: 22px 0; padding: 18px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px;">
          <h3 style="color: #0f172a; margin-top: 0; margin-bottom: 12px; font-size: 15px; font-weight: 700;">Your Registered Account Details</h3>
          <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
            <tr>
              <td style="padding: 6px 0; color: #64748b; width: 140px;">Registered Email:</td>
              <td style="padding: 6px 0; color: #0f172a; font-weight: 700;"><strong>{customerEmail}</strong></td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #64748b;">Account Type:</td>
              <td style="padding: 6px 0; color: #0f172a; font-weight: 600;">{accountType}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #64748b;">Registration Date:</td>
              <td style="padding: 6px 0; color: #0f172a;">{date}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #64748b;">Security Status:</td>
              <td style="padding: 6px 0; color: #16a34a; font-weight: 700;">✓ Active & Operational</td>
            </tr>
          </table>
        </div>

        <div style="margin: 26px 0; text-align: center;">
          <a href="{portalUrl}" style="background: #4f46e5; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 10px; font-weight: 800; font-size: 15px; display: inline-block; box-shadow: 0 4px 12px rgba(79, 70, 229, 0.3);">Access Client Dashboard</a>
        </div>

        <div style="margin-top: 24px; padding: 16px; background: #f0fdf4; border-left: 4px solid #22c55e; border-radius: 6px;">
          <h4 style="margin: 0 0 6px 0; color: #15803d; font-size: 13px; font-weight: 700;">What you can do next:</h4>
          <ul style="margin: 0; padding-left: 18px; color: #166534; font-size: 13px; line-height: 1.6;">
            <li>Register or transfer custom domain names (.com, .online, .org, .net)</li>
            <li>Deploy NVMe SSD Cloud Hosting with free SSL and automated backups</li>
            <li>Submit 24/7 technical support tickets directly from your dashboard</li>
          </ul>
        </div>

        <p style="margin-top: 20px; color: #94a3b8; font-size: 12px; line-height: 1.5;">
          This automatic notification was sent to <strong>{customerEmail}</strong> because an account was created on {companyName}. If you did not make this request, please contact our security team immediately at <a href="mailto:{supportEmail}" style="color: #4f46e5;">{supportEmail}</a>.
        </p>
      </div>
    `,
    enabled: true,
    lastUpdated: new Date().toISOString(),
  },
  {
    id: 'ADMIN_CUSTOM_MESSAGE',
    name: 'Admin Custom Message & Direct Broadcast',
    category: 'custom',
    description: 'Custom email communications composed and dispatched by administrators to individual clients or broadcasted.',
    variables: ['customerName', 'customerEmail', 'subject', 'customMessage', 'priority', 'adminSenderName', 'actionButtonText', 'actionButtonUrl', 'date'],
    subjectTemplate: '{subject}',
    bodyTemplate: `
      <div style="padding: 24px; background: #ffffff; border-radius: 12px;">
        <div style="border-bottom: 2px solid #f1f5f9; padding-bottom: 16px; margin-bottom: 18px;">
          <span style="display: inline-block; padding: 4px 12px; background: #ede9fe; color: #6d28d9; font-size: 11px; font-weight: 800; border-radius: 20px; text-transform: uppercase;">
            Official Notice from {companyName} Management
          </span>
          <h2 style="color: #0f172a; margin-top: 10px; margin-bottom: 4px; font-size: 20px; font-weight: 800;">{subject}</h2>
          <p style="color: #64748b; font-size: 12px; margin: 0;">Dispatched on {date} by {adminSenderName}</p>
        </div>

        <p style="color: #334155; font-size: 15px; line-height: 1.6;">
          Dear <strong>{customerName}</strong>,
        </p>

        <div style="color: #1e293b; font-size: 15px; line-height: 1.7; margin: 20px 0; padding: 18px; background: #f8fafc; border-left: 4px solid #4f46e5; border-radius: 6px; white-space: pre-line;">
{customMessage}
        </div>

        <div style="margin: 28px 0; text-align: center;">
          <a href="{actionButtonUrl}" style="background: #4f46e5; color: #ffffff; padding: 13px 26px; text-decoration: none; border-radius: 8px; font-weight: 700; font-size: 14px; display: inline-block; box-shadow: 0 4px 12px rgba(79, 70, 229, 0.25);">
            {actionButtonText}
          </a>
        </div>

        <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #f1f5f9;">
          <p style="margin: 0; color: #64748b; font-size: 13px; line-height: 1.5;">
            Best regards,<br/>
            <strong>{adminSenderName}</strong><br/>
            <span style="color: #94a3b8; font-size: 12px;">{companyName} Operations & Executive Office</span>
          </p>
        </div>
      </div>
    `,
    enabled: true,
    lastUpdated: new Date().toISOString(),
  },
  {
    id: 'INVOICE_MARKED_PAID',
    name: 'Invoice Marked as Paid (Manual & Custom Payment Approval)',
    category: 'billing',
    description: 'Sent when an administrator verifies a custom bank/MoMo transaction and marks the invoice as Paid.',
    variables: ['customerName', 'invoiceNumber', 'orderId', 'amount', 'currency', 'paymentMethod', 'approvedBy', 'date', 'viewInvoiceUrl'],
    subjectTemplate: 'Payment Received & Verified: Invoice #{invoiceNumber} - {companyName}',
    bodyTemplate: `
      <div style="padding: 24px; background: #ffffff; border-radius: 12px;">
        <h2 style="color: #1e293b; margin-top: 0; font-size: 20px;">Payment Verified Successfully</h2>
        <p style="color: #475569; font-size: 15px; line-height: 1.6;">
          Hello <strong>{customerName}</strong>,
        </p>
        <p style="color: #475569; font-size: 15px; line-height: 1.6;">
          We have successfully received and verified your payment of <strong>{currency} {amount}</strong> for Invoice <strong>#{invoiceNumber}</strong> (Order #{orderId}).
        </p>
        <div style="margin: 20px 0; padding: 16px; background: #f8fafc; border-left: 4px solid #10b981; border-radius: 6px;">
          <p style="margin: 4px 0; color: #334155; font-size: 14px;"><strong>Payment Method:</strong> {paymentMethod}</p>
          <p style="margin: 4px 0; color: #334155; font-size: 14px;"><strong>Verified By:</strong> {approvedBy}</p>
          <p style="margin: 4px 0; color: #334155; font-size: 14px;"><strong>Timestamp:</strong> {date}</p>
          <p style="margin: 4px 0; color: #334155; font-size: 14px;"><strong>Status:</strong> <span style="color: #10b981; font-weight: bold;">PAID & PROVISIONING INITIATED</span></p>
        </div>
        <p style="color: #475569; font-size: 14px;">
          All associated hosting and domain services are being provisioned immediately. You will receive your access credentials shortly.
        </p>
        <div style="margin-top: 24px;">
          <a href="{viewInvoiceUrl}" style="background: #4f46e5; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">View Official Paid Invoice</a>
        </div>
      </div>
    `,
    enabled: true,
    lastUpdated: new Date().toISOString(),
  },
  {
    id: 'HOSTING_ACCOUNT_CREATED',
    name: 'Hosting Account Welcome & Control Panel Access',
    category: 'hosting',
    description: 'Dispatched immediately when cPanel/DirectAdmin/Plesk account creation succeeds.',
    variables: ['customerName', 'domain', 'packageName', 'cpanelUser', 'cpanelPassword', 'cpanelUrl', 'serverIp', 'serverHostname', 'nameserver1', 'nameserver2', 'phpVersion'],
    subjectTemplate: 'Your Web Hosting Account is Ready: {domain} ({packageName})',
    bodyTemplate: `
      <div style="padding: 24px; background: #ffffff; border-radius: 12px;">
        <h2 style="color: #1e293b; margin-top: 0; font-size: 20px;">Welcome to Your New Hosting Account!</h2>
        <p style="color: #475569; font-size: 15px; line-height: 1.6;">
          Hello <strong>{customerName}</strong>,
        </p>
        <p style="color: #475569; font-size: 15px; line-height: 1.6;">
          Your web hosting plan for <strong>{domain}</strong> has been provisioned on our high-speed cloud infrastructure.
        </p>
        
        <div style="margin: 20px 0; padding: 18px; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px;">
          <h3 style="color: #166534; margin-top: 0; font-size: 16px;">Control Panel Login Details</h3>
          <p style="margin: 6px 0; font-size: 14px; color: #1e293b;"><strong>Control Panel URL:</strong> <a href="{cpanelUrl}" style="color: #4f46e5;">{cpanelUrl}</a></p>
          <p style="margin: 6px 0; font-size: 14px; color: #1e293b;"><strong>Username:</strong> <code style="background: #e2e8f0; padding: 2px 6px; border-radius: 4px;">{cpanelUser}</code></p>
          <p style="margin: 6px 0; font-size: 14px; color: #1e293b;"><strong>Temporary Password:</strong> <code style="background: #e2e8f0; padding: 2px 6px; border-radius: 4px;">{cpanelPassword}</code></p>
          <p style="margin: 6px 0; font-size: 14px; color: #1e293b;"><strong>Dedicated IP:</strong> {serverIp}</p>
          <p style="margin: 6px 0; font-size: 14px; color: #1e293b;"><strong>PHP Version:</strong> {phpVersion}</p>
        </div>

        <div style="margin: 20px 0; padding: 18px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;">
          <h3 style="color: #334155; margin-top: 0; font-size: 16px;">Assigned Nameservers (DNS)</h3>
          <p style="margin: 4px 0; font-size: 14px; color: #475569;">1. {nameserver1}</p>
          <p style="margin: 4px 0; font-size: 14px; color: #475569;">2. {nameserver2}</p>
        </div>

        <div style="margin-top: 24px;">
          <a href="{cpanelUrl}" style="background: #4f46e5; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Log in to Control Panel</a>
        </div>
      </div>
    `,
    enabled: true,
    lastUpdated: new Date().toISOString(),
  },
  {
    id: 'DOMAIN_REGISTERED',
    name: 'Domain Registration Confirmation',
    category: 'domain',
    description: 'Dispatched when a domain registration is completed via registrar adapter.',
    variables: ['customerName', 'domain', 'years', 'registeredDate', 'expiryDate', 'registrarName', 'nameservers', 'manageDnsUrl'],
    subjectTemplate: 'Domain Active: {domain} Registered Successfully',
    bodyTemplate: `
      <div style="padding: 24px; background: #ffffff; border-radius: 12px;">
        <h2 style="color: #1e293b; margin-top: 0; font-size: 20px;">Domain Name Registration Active</h2>
        <p style="color: #475569; font-size: 15px; line-height: 1.6;">
          Hello <strong>{customerName}</strong>,
        </p>
        <p style="color: #475569; font-size: 15px; line-height: 1.6;">
          Congratulations! Your domain name <strong>{domain}</strong> has been registered for <strong>{years} year(s)</strong> with <strong>{registrarName}</strong>.
        </p>

        <div style="margin: 20px 0; padding: 16px; background: #f8fafc; border-left: 4px solid #4f46e5; border-radius: 6px;">
          <p style="margin: 4px 0; font-size: 14px;"><strong>Domain:</strong> {domain}</p>
          <p style="margin: 4px 0; font-size: 14px;"><strong>Registered On:</strong> {registeredDate}</p>
          <p style="margin: 4px 0; font-size: 14px;"><strong>Expiration Date:</strong> {expiryDate}</p>
          <p style="margin: 4px 0; font-size: 14px;"><strong>Active Nameservers:</strong> {nameservers}</p>
          <p style="margin: 4px 0; font-size: 14px;"><strong>WHOIS Privacy:</strong> <span style="color: #10b981;">Enabled</span></p>
        </div>

        <div style="margin-top: 24px;">
          <a href="{manageDnsUrl}" style="background: #4f46e5; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Manage DNS & Nameservers</a>
        </div>
      </div>
    `,
    enabled: true,
    lastUpdated: new Date().toISOString(),
  },
  {
    id: 'PAYMENT_RECEIVED',
    name: 'Online Payment Receipt (Paystack Gateway)',
    category: 'billing',
    description: 'Instant receipt sent when customer pays online via Paystack Mobile Money or Card.',
    variables: ['customerName', 'invoiceNumber', 'orderId', 'amount', 'currency', 'paystackReference', 'date', 'viewInvoiceUrl'],
    subjectTemplate: 'Official Receipt for Payment #{paystackReference} ({currency} {amount})',
    bodyTemplate: `
      <div style="padding: 24px; background: #ffffff; border-radius: 12px;">
        <h2 style="color: #1e293b; margin-top: 0; font-size: 20px;">Payment Receipt Confirmation</h2>
        <p style="color: #475569; font-size: 15px; line-height: 1.6;">
          Hello <strong>{customerName}</strong>, thank you for your payment!
        </p>
        <div style="margin: 20px 0; padding: 16px; background: #f8fafc; border-left: 4px solid #10b981; border-radius: 6px;">
          <p style="margin: 4px 0; font-size: 14px;"><strong>Invoice Number:</strong> #{invoiceNumber}</p>
          <p style="margin: 4px 0; font-size: 14px;"><strong>Amount Paid:</strong> {currency} {amount}</p>
          <p style="margin: 4px 0; font-size: 14px;"><strong>Paystack Ref:</strong> {paystackReference}</p>
          <p style="margin: 4px 0; font-size: 14px;"><strong>Date:</strong> {date}</p>
        </div>
        <div style="margin-top: 24px;">
          <a href="{viewInvoiceUrl}" style="background: #4f46e5; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Download Official Receipt</a>
        </div>
      </div>
    `,
    enabled: true,
    lastUpdated: new Date().toISOString(),
  },
  {
    id: 'INVOICE_CREATED',
    name: 'New Invoice Issued (Pending Custom / Manual Payment)',
    category: 'billing',
    description: 'Sent when an order is placed with Custom Payment and is awaiting customer deposit.',
    variables: ['customerName', 'invoiceNumber', 'orderId', 'amount', 'currency', 'paymentInstructions', 'dueDate', 'viewInvoiceUrl'],
    subjectTemplate: 'New Invoice #{invoiceNumber} Issued - Action Required ({currency} {amount})',
    bodyTemplate: `
      <div style="padding: 24px; background: #ffffff; border-radius: 12px;">
        <h2 style="color: #1e293b; margin-top: 0; font-size: 20px;">Invoice #{invoiceNumber} Issued</h2>
        <p style="color: #475569; font-size: 15px; line-height: 1.6;">
          Hello <strong>{customerName}</strong>, your invoice has been generated and is ready for payment.
        </p>
        <div style="margin: 20px 0; padding: 16px; background: #fffbeb; border-left: 4px solid #f59e0b; border-radius: 6px;">
          <p style="margin: 4px 0; font-size: 14px;"><strong>Amount Due:</strong> {currency} {amount}</p>
          <p style="margin: 4px 0; font-size: 14px;"><strong>Due Date:</strong> {dueDate}</p>
          <div style="margin-top: 10px; font-size: 13px; color: #92400e;">
            <strong>Custom Payment Instructions:</strong><br/>
            {paymentInstructions}
          </div>
        </div>
        <div style="margin-top: 24px;">
          <a href="{viewInvoiceUrl}" style="background: #4f46e5; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">View & Pay Invoice</a>
        </div>
      </div>
    `,
    enabled: true,
    lastUpdated: new Date().toISOString(),
  },
  {
    id: 'PROVISIONING_FAILED',
    name: 'Provisioning Alert & Support Escalation',
    category: 'hosting',
    description: 'Triggered if a registrar or control panel API returns an error during automated provisioning.',
    variables: ['customerName', 'orderId', 'serviceName', 'errorDetails', 'supportTicketId', 'supportUrl'],
    subjectTemplate: 'Action Required: Service Provisioning Notice for Order #{orderId}',
    bodyTemplate: `
      <div style="padding: 24px; background: #ffffff; border-radius: 12px;">
        <h2 style="color: #991b1b; margin-top: 0; font-size: 20px;">Service Activation Pending Manual Review</h2>
        <p style="color: #475569; font-size: 15px; line-height: 1.6;">
          Hello <strong>{customerName}</strong>,
        </p>
        <p style="color: #475569; font-size: 15px; line-height: 1.6;">
          We received your payment for <strong>{serviceName}</strong> (Order #{orderId}). However, automated registrar or server provisioning required manual administrative verification.
        </p>
        <div style="margin: 20px 0; padding: 16px; background: #fef2f2; border-left: 4px solid #ef4444; border-radius: 6px;">
          <p style="margin: 4px 0; font-size: 14px; color: #991b1b;"><strong>Status:</strong> Queued for Tier 2 Engineer Dispatch</p>
          <p style="margin: 4px 0; font-size: 13px; color: #7f1d1d;"><strong>Diagnostic Note:</strong> {errorDetails}</p>
        </div>
        <p style="color: #475569; font-size: 14px;">
          Our 24/7 technical operations desk has automatically been alerted. No further action is required from you.
        </p>
        <div style="margin-top: 24px;">
          <a href="{supportUrl}" style="background: #4f46e5; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Track Support Ticket #{supportTicketId}</a>
        </div>
      </div>
    `,
    enabled: true,
    lastUpdated: new Date().toISOString(),
  },
  {
    id: 'SERVICE_SUSPENDED',
    name: 'Service Suspension Notice',
    category: 'hosting',
    description: 'Sent when an account is suspended due to overdue invoice or administrative action.',
    variables: ['customerName', 'serviceName', 'domain', 'reason', 'invoiceId', 'paymentUrl'],
    subjectTemplate: 'Service Suspension Notice: {domain} ({serviceName})',
    bodyTemplate: `
      <div style="padding: 24px; background: #ffffff; border-radius: 12px;">
        <h2 style="color: #991b1b; margin-top: 0; font-size: 20px;">Hosting Service Suspended</h2>
        <p style="color: #475569; font-size: 15px; line-height: 1.6;">
          Hello <strong>{customerName}</strong>, your service <strong>{domain}</strong> has been suspended.
        </p>
        <p style="color: #475569; font-size: 14px;"><strong>Reason:</strong> {reason}</p>
        <div style="margin-top: 24px;">
          <a href="{paymentUrl}" style="background: #4f46e5; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Reactivate Service (Pay Invoice)</a>
        </div>
      </div>
    `,
    enabled: true,
    lastUpdated: new Date().toISOString(),
  },
  {
    id: 'SERVICE_TERMINATED',
    name: 'Service Termination Notice',
    category: 'hosting',
    description: 'Sent when a hosting service is permanently removed from the server.',
    variables: ['customerName', 'serviceName', 'domain', 'reason', 'date'],
    subjectTemplate: 'Service Terminated: {domain}',
    bodyTemplate: `
      <div style="padding: 24px; background: #ffffff; border-radius: 12px;">
        <h2 style="color: #1e293b; margin-top: 0; font-size: 20px;">Service Termination Confirmation</h2>
        <p style="color: #475569; font-size: 15px; line-height: 1.6;">
          Hello <strong>{customerName}</strong>, the service for <strong>{domain}</strong> has been terminated as of {date}.
        </p>
      </div>
    `,
    enabled: true,
    lastUpdated: new Date().toISOString(),
  },
  {
    id: 'DOMAIN_RENEWAL',
    name: 'Domain Renewal Reminder',
    category: 'domain',
    description: 'Sent 30/15/7 days before a domain expires.',
    variables: ['customerName', 'domain', 'expiryDate', 'daysRemaining', 'renewalPrice', 'renewUrl'],
    subjectTemplate: 'Domain Renewal Notice: {domain} expires in {daysRemaining} days',
    bodyTemplate: `
      <div style="padding: 24px; background: #ffffff; border-radius: 12px;">
        <h2 style="color: #1e293b; margin-top: 0; font-size: 20px;">Domain Expiration Reminder</h2>
        <p style="color: #475569; font-size: 15px; line-height: 1.6;">
          Hello <strong>{customerName}</strong>, your domain <strong>{domain}</strong> will expire on <strong>{expiryDate}</strong> ({daysRemaining} days remaining).
        </p>
        <div style="margin-top: 24px;">
          <a href="{renewUrl}" style="background: #10b981; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Renew Domain Now</a>
        </div>
      </div>
    `,
    enabled: true,
    lastUpdated: new Date().toISOString(),
  },
  {
    id: 'PASSWORD_RESET',
    name: 'Password Reset & 6-Digit OTP Security Code',
    category: 'system',
    description: 'Dispatched when a registered account user initiates a password reset request with a 6-digit OTP code and direct reset link.',
    variables: ['customerName', 'customerEmail', 'resetCode', 'resetToken', 'resetUrl', 'expiryMinutes', 'ipAddress', 'date'],
    subjectTemplate: 'Your 6-Digit Security Code & Password Reset - {companyName}',
    bodyTemplate: `
      <div style="padding: 28px; background: #ffffff; border-radius: 12px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
        <div style="text-align: center; margin-bottom: 20px;">
          <div style="display: inline-block; padding: 8px 16px; background: #eff6ff; border-radius: 50px; color: #4338ca; font-size: 13px; font-weight: 700;">
            🔒 Security Authorization Request
          </div>
          <h2 style="color: #0f172a; margin-top: 12px; margin-bottom: 4px; font-size: 22px; font-weight: 800;">Password Reset Verification</h2>
          <p style="color: #64748b; font-size: 14px; margin-top: 0;">We received a request to securely reset the password for your account.</p>
        </div>

        <p style="color: #334155; font-size: 15px; line-height: 1.6;">
          Hello <strong>{customerName}</strong>,
        </p>
        <p style="color: #475569; font-size: 15px; line-height: 1.6;">
          Use the 6-digit security code below to complete your password reset. For security purposes, this code expires in <strong>{expiryMinutes} minutes</strong>.
        </p>

        <!-- 6-DIGIT SECURITY OTP CODE BOX -->
        <div style="margin: 24px 0; padding: 24px 16px; background: #f8fafc; border: 2px dashed {primaryColor}; border-radius: 14px; text-align: center;">
          <p style="margin: 0 0 8px 0; color: #64748b; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.12em;">Your 6-Digit Verification Code</p>
          <div style="font-size: 38px; font-weight: 900; letter-spacing: 12px; color: {primaryColor}; font-family: 'Courier New', monospace; padding: 10px 0; display: inline-block;">
            {resetCode}
          </div>
          <p style="margin: 6px 0 0 0; color: #94a3b8; font-size: 12px; font-weight: 600;">Valid for {expiryMinutes} minutes • Single-use security authorization</p>
        </div>

        <p style="color: #475569; font-size: 14px; text-align: center; margin-bottom: 16px;">
          Or click the direct secure button below to set your new password:
        </p>

        <div style="text-align: center; margin-bottom: 24px;">
          <a href="{resetUrl}" style="background: {primaryColor}; color: #ffffff; padding: 14px 32px; text-decoration: none; border-radius: 10px; font-weight: 800; font-size: 15px; display: inline-block; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.25);">
            Reset Password Online
          </a>
        </div>

        <div style="margin-top: 24px; padding: 14px; background: #fef2f2; border-left: 4px solid #ef4444; border-radius: 6px;">
          <h4 style="margin: 0 0 4px 0; color: #b91c1c; font-size: 13px; font-weight: 700;">Security Notice</h4>
          <p style="margin: 0; color: #991b1b; font-size: 12px; line-height: 1.5;">
            If you did not request a password reset, please ignore this email or notify our security operations team immediately at <a href="mailto:{supportEmail}" style="color: #b91c1c; font-weight: bold;">{supportEmail}</a>. Your account password remains unchanged.
          </p>
        </div>
      </div>
    `,
    enabled: true,
    lastUpdated: new Date().toISOString(),
  },
  {
    id: 'PASSWORD_CHANGED_CONFIRMATION',
    name: 'Password Changed Confirmation & Security Alert',
    category: 'system',
    description: 'Dispatched immediately when an account password has been successfully updated.',
    variables: ['customerName', 'customerEmail', 'date', 'ipAddress', 'supportEmail'],
    subjectTemplate: 'Security Alert: Your Account Password Was Changed - {companyName}',
    bodyTemplate: `
      <div style="padding: 24px; background: #ffffff; border-radius: 12px;">
        <div style="text-align: center; margin-bottom: 20px;">
          <div style="display: inline-block; padding: 8px 16px; background: #ecfdf5; border-radius: 50px; color: #059669; font-size: 13px; font-weight: 700;">
            ✓ Password Updated Successfully
          </div>
          <h2 style="color: #0f172a; margin-top: 12px; font-size: 20px; font-weight: 800;">Account Password Changed</h2>
        </div>

        <p style="color: #334155; font-size: 15px; line-height: 1.6;">
          Hello <strong>{customerName}</strong>,
        </p>
        <p style="color: #475569; font-size: 15px; line-height: 1.6;">
          The password for your registered account (<strong>{customerEmail}</strong>) was successfully updated on <strong>{date}</strong>.
        </p>

        <div style="margin: 20px 0; padding: 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;">
          <p style="margin: 4px 0; font-size: 13px; color: #64748b;"><strong>Security Status:</strong> <span style="color: #16a34a; font-weight: bold;">Protected</span></p>
          <p style="margin: 4px 0; font-size: 13px; color: #64748b;"><strong>Timestamp:</strong> {date}</p>
        </div>

        <div style="margin-top: 20px; padding: 14px; background: #fffbeb; border-left: 4px solid #f59e0b; border-radius: 6px;">
          <p style="margin: 0; color: #92400e; font-size: 12px; line-height: 1.5;">
            <strong>Did not perform this action?</strong> If you did not authorize this change, please immediately contact our 24/7 Security Team at <a href="mailto:{supportEmail}" style="color: #b45309; font-weight: bold;">{supportEmail}</a> to lock and secure your account.
          </p>
        </div>
      </div>
    `,
    enabled: true,
    lastUpdated: new Date().toISOString(),
  },
  {
    id: 'ORDER_CONFIRMATION',
    name: 'Order Confirmation & Hosting/Domain Summary',
    category: 'billing',
    description: 'Sent when a new order payment is verified, containing domain, hosting, cPanel login details, and nameserver instructions.',
    variables: ['customerName', 'orderId', 'itemSummary', 'domain', 'packageName', 'cpanelUrl', 'cpanelUser', 'nameserver1', 'nameserver2', 'sslStatus', 'amount', 'currency', 'date', 'viewOrderUrl'],
    subjectTemplate: 'Order Confirmed: #{orderId} — Domain, Hosting & Setup Details',
    bodyTemplate: `
      <div style="padding: 24px; background: #ffffff; border-radius: 12px;">
        <h2 style="color: #1e293b; margin-top: 0; font-size: 20px;">Order Confirmation &amp; Service Details</h2>
        <p style="color: #475569; font-size: 15px; line-height: 1.6;">
          Hello <strong>{customerName}</strong>, thank you for your verified order! Your purchased services and DNS details are summarized below.
        </p>
        <div style="margin: 20px 0; padding: 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;">
          <p style="margin: 4px 0; font-size: 14px;"><strong>Order ID:</strong> #{orderId}</p>
          <p style="margin: 4px 0; font-size: 14px;"><strong>Domain:</strong> {domain}</p>
          <p style="margin: 4px 0; font-size: 14px;"><strong>Hosting Plan:</strong> {packageName}</p>
          <p style="margin: 4px 0; font-size: 14px;"><strong>Items:</strong> {itemSummary}</p>
          <p style="margin: 4px 0; font-size: 14px;"><strong>Total Paid:</strong> {currency} {amount}</p>
          <p style="margin: 4px 0; font-size: 14px;"><strong>Free AutoSSL:</strong> {sslStatus}</p>
          <p style="margin: 4px 0; font-size: 14px;"><strong>Date:</strong> {date}</p>
        </div>
        <div style="margin: 20px 0; padding: 16px; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px;">
          <p style="margin: 0 0 6px 0; font-size: 14px; font-weight: bold; color: #166534;">Nameserver &amp; Control Panel Setup</p>
          <p style="margin: 4px 0; font-size: 13px; color: #1e293b;"><strong>Control Panel URL:</strong> <a href="{cpanelUrl}" style="color: #4f46e5;">{cpanelUrl}</a> (Username: <code>{cpanelUser}</code>)</p>
          <p style="margin: 4px 0; font-size: 13px; color: #1e293b;"><strong>Point your domain to:</strong> <code>{nameserver1}</code> and <code>{nameserver2}</code></p>
        </div>
        <div style="margin-top: 24px;">
          <a href="{viewOrderUrl}" style="background: #4f46e5; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Open Client Dashboard</a>
        </div>
      </div>
    `,
    enabled: true,
    lastUpdated: new Date().toISOString(),
  },
  {
    id: 'NAMESERVER_REMINDER_LATER',
    name: 'Hosting Active — Connect Your Domain & Update Nameservers Later',
    category: 'hosting',
    description: 'Sent when customer buys hosting choosing "Update Nameservers Later" / skips domain for now.',
    variables: ['customerName', 'orderId', 'packageName', 'billingCycle', 'cpanelUrl', 'cpanelUser', 'nameserver1', 'nameserver2', 'portalUrl'],
    subjectTemplate: 'Hosting Ready ({packageName}) — Connect a Domain & Update Nameservers When Ready',
    bodyTemplate: `
      <div style="padding: 24px; background: #ffffff; border-radius: 12px;">
        <h2 style="color: #0f172a; margin-top: 0; font-size: 20px;">Your Hosting Account is Active (Pending Domain)</h2>
        <p style="color: #475569; font-size: 15px; line-height: 1.6;">
          Hello <strong>{customerName}</strong>, your <strong>{packageName}</strong> ({billingCycle}) hosting subscription for Order <strong>#{orderId}</strong> has been created and marked as <strong>Pending Domain</strong>.
        </p>
        <div style="margin: 20px 0; padding: 16px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 8px;">
          <p style="margin: 0 0 8px 0; font-size: 14px; font-weight: bold; color: #92400e;">Next Step When You Are Ready:</p>
          <p style="margin: 4px 0; font-size: 14px; color: #78350f;">1. Log in to your Client Dashboard and click <strong>Connect Domain Now</strong> on your hosting card.</p>
          <p style="margin: 4px 0; font-size: 14px; color: #78350f;">2. Point your domain nameservers to:</p>
          <p style="margin: 6px 0; font-family: monospace; font-size: 14px; color: #0f172a;"><strong>{nameserver1}</strong> &bull; <strong>{nameserver2}</strong></p>
          <p style="margin: 4px 0; font-size: 13px; color: #78350f;">3. Free AutoSSL will automatically install once DNS propagation completes.</p>
        </div>
        <div style="margin: 16px 0; padding: 14px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;">
          <p style="margin: 4px 0; font-size: 13px;"><strong>Control Panel URL:</strong> {cpanelUrl}</p>
          <p style="margin: 4px 0; font-size: 13px;"><strong>Temporary Panel User:</strong> {cpanelUser}</p>
        </div>
        <div style="margin-top: 24px;">
          <a href="{portalUrl}" style="background: #4f46e5; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Connect Domain in Dashboard</a>
        </div>
      </div>
    `,
    enabled: true,
    lastUpdated: new Date().toISOString(),
  },
  {
    id: 'SUPPORT_TICKET_REPLY',
    name: 'Support Ticket Staff Response',
    category: 'system',
    description: 'Sent when a technical support engineer responds to a client ticket.',
    variables: ['customerName', 'ticketNumber', 'ticketSubject', 'replyAuthor', 'replyContent', 'ticketUrl', 'date'],
    subjectTemplate: 'New Response: Support Ticket #{ticketNumber} - {ticketSubject}',
    bodyTemplate: `
      <div style="padding: 24px; background: #ffffff; border-radius: 12px;">
        <h2 style="color: #1e293b; margin-top: 0; font-size: 20px;">Support Ticket Update</h2>
        <p style="color: #475569; font-size: 15px; line-height: 1.6;">
          Hello <strong>{customerName}</strong>, our support engineer <strong>{replyAuthor}</strong> has replied to your ticket.
        </p>
        <div style="margin: 20px 0; padding: 16px; background: #f8fafc; border-left: 4px solid #6366f1; border-radius: 6px;">
          <p style="margin: 0 0 8px 0; font-size: 13px; color: #64748b;"><strong>Ticket #{ticketNumber}:</strong> {ticketSubject}</p>
          <p style="margin: 0; font-size: 14px; color: #1e293b; white-space: pre-line;">{replyContent}</p>
        </div>
        <div style="margin-top: 24px;">
          <a href="{ticketUrl}" style="background: #4f46e5; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Reply to Support Ticket</a>
        </div>
      </div>
    `,
    enabled: true,
    lastUpdated: new Date().toISOString(),
  },
  {
    id: 'STAFF_INVITATION',
    name: 'Staff & Team Portal Invitation',
    category: 'system',
    description: 'Dispatched when Super Admin invites an engineer or manager to join staff portal.',
    variables: ['fullName', 'inviteEmail', 'role', 'department', 'staffTitle', 'inviteUrl', 'expiresAt'],
    subjectTemplate: 'Staff Invitation: Join {companyName} as {staffTitle}',
    bodyTemplate: `
      <div style="padding: 24px; background: #ffffff; border-radius: 12px;">
        <h2 style="color: #1e293b; margin-top: 0; font-size: 20px;">You are invited to join {companyName}</h2>
        <p style="color: #475569; font-size: 15px; line-height: 1.6;">
          Hello <strong>{fullName}</strong>, you have been invited to join the enterprise team as <strong>{staffTitle}</strong> ({department}).
        </p>
        <div style="margin: 20px 0; padding: 16px; background: #f8fafc; border-left: 4px solid #10b981; border-radius: 6px;">
          <p style="margin: 4px 0; font-size: 14px;"><strong>Staff Role:</strong> {role}</p>
          <p style="margin: 4px 0; font-size: 14px;"><strong>Department:</strong> {department}</p>
          <p style="margin: 4px 0; font-size: 14px;"><strong>Email:</strong> {inviteEmail}</p>
        </div>
        <div style="margin-top: 24px;">
          <a href="{inviteUrl}" style="background: #10b981; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Accept Staff Invitation</a>
        </div>
      </div>
    `,
    enabled: true,
    lastUpdated: new Date().toISOString(),
  },
];

class EmailTemplateEngine {
  private branding: EmailBrandingConfig = DEFAULT_EMAIL_BRANDING;
  private templates: EmailTemplate[] = [];
  private outbox: EmailOutboxRecord[] = [];
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage() {
    if (typeof localStorage === 'undefined') return;
    try {
      const rawBranding = localStorage.getItem(STORAGE_BRANDING_KEY);
      if (rawBranding) {
        this.branding = JSON.parse(rawBranding);
      } else {
        this.branding = DEFAULT_EMAIL_BRANDING;
        this.saveBranding();
      }

      const rawTemplates = localStorage.getItem(STORAGE_TEMPLATES_KEY);
      const templateMap = new Map<EmailTemplateId, EmailTemplate>();
      // Initialize with pristine defaults
      DEFAULT_TEMPLATES.forEach(dt => templateMap.set(dt.id, dt));
      if (rawTemplates) {
        try {
          const parsed: EmailTemplate[] = JSON.parse(rawTemplates);
          if (Array.isArray(parsed)) {
            parsed.forEach(t => {
              if (t && t.id) {
                templateMap.set(t.id, t);
              }
            });
          }
        } catch (err) {
          console.warn('[EmailTemplateEngine] Failed parsing stored templates:', err);
        }
      }
      this.templates = Array.from(templateMap.values());
      this.saveTemplates();

      const rawOutbox = localStorage.getItem(STORAGE_OUTBOX_KEY);
      if (rawOutbox) {
        this.outbox = JSON.parse(rawOutbox);
      } else {
        this.outbox = this.getInitialOutbox();
        this.saveOutbox();
      }
    } catch (e) {
      console.error('[EmailTemplateEngine] Storage load error:', e);
      this.branding = DEFAULT_EMAIL_BRANDING;
      this.templates = DEFAULT_TEMPLATES;
      this.outbox = this.getInitialOutbox();
    }
  }

  private saveBranding() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_BRANDING_KEY, JSON.stringify(this.branding));
    } catch (e) {
      console.error('[EmailTemplateEngine] Failed to save branding:', e);
    }
  }

  private saveTemplates() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_TEMPLATES_KEY, JSON.stringify(this.templates));
    } catch (e) {
      console.error('[EmailTemplateEngine] Failed to save templates:', e);
    }
  }

  private saveOutbox() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_OUTBOX_KEY, JSON.stringify(this.outbox.slice(0, 300)));
    } catch (e) {
      console.error('[EmailTemplateEngine] Failed to save outbox:', e);
    }
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private getInitialOutbox(): EmailOutboxRecord[] {
    return [
      {
        id: 'outbox-1',
        recipientEmail: 'baffourgideon05@gmail.com',
        recipientName: 'Gideon Baffour',
        subject: 'Payment Received & Verified: Invoice #INV-100239 - Celoxa Ghana Cloud Systems',
        templateId: 'INVOICE_MARKED_PAID',
        category: 'billing',
        status: 'sent',
        renderedHtml: '<p>Invoice #INV-100239 marked paid.</p>',
        sentAt: new Date(Date.now() - 3600000 * 2).toISOString(),
        relatedOrderId: 'ORD-100239',
      },
      {
        id: 'outbox-2',
        recipientEmail: 'kwame@enterpriseghana.com',
        recipientName: 'Kwame Mensah',
        subject: 'Your Web Hosting Account is Ready: enterpriseghana.com',
        templateId: 'HOSTING_ACCOUNT_CREATED',
        category: 'hosting',
        status: 'sent',
        renderedHtml: '<p>cPanel account provisioned successfully.</p>',
        sentAt: new Date(Date.now() - 3600000 * 24).toISOString(),
        relatedOrderId: 'ORD-100230',
      },
    ];
  }

  public getBranding(): EmailBrandingConfig {
    return { ...this.branding };
  }

  public saveBrandingConfig(config: EmailBrandingConfig) {
    this.branding = config;
    this.saveBranding();
    this.notify();
    systemDatabase.logAuditEvent(
      'UPDATE_EMAIL_BRANDING',
      config.companyName,
      `Updated email template header/footer branding & colors`
    );
  }

  public getTemplates(): EmailTemplate[] {
    return [...this.templates];
  }

  public getTemplateById(id: EmailTemplateId): EmailTemplate | undefined {
    return this.templates.find((t) => t.id === id);
  }

  public saveTemplate(template: EmailTemplate) {
    this.templates = this.templates.map((t) => (t.id === template.id ? { ...template, lastUpdated: new Date().toISOString() } : t));
    this.saveTemplates();
    this.notify();
    systemDatabase.logAuditEvent(
      'UPDATE_EMAIL_TEMPLATE',
      template.name,
      `Modified template markup for ${template.id}`
    );
  }

  public renderEmail(templateId: EmailTemplateId, variables: Record<string, any>): { subject: string; html: string } {
    const template = this.getTemplateById(templateId);
    const branding = this.branding;

    const primaryColor = branding.primaryColor || '#4f46e5';
    const accentColor = branding.accentColor || '#10b981';
    const headerBgColor = branding.headerBgColor || '#0f172a';
    const tagline = branding.brandTagline || 'Enterprise Cloud & Domain Automation Infrastructure';
    const isLightHeader = headerBgColor.toLowerCase() === '#ffffff' || headerBgColor.toLowerCase() === '#f8fafc';
    const headerTextColor = isLightHeader ? '#0f172a' : '#ffffff';
    const headerSubtextColor = isLightHeader ? primaryColor : (primaryColor === '#4f46e5' ? '#818cf8' : primaryColor);
    const buttonRadius = branding.buttonStyle === 'pill' ? '50px' : branding.buttonStyle === 'square' ? '4px' : '10px';

    const mergedVars: Record<string, any> = {
      companyName: branding.companyName,
      brandTagline: tagline,
      logoUrl: branding.logoUrl || '',
      primaryColor,
      accentColor,
      headerBgColor,
      senderEmail: branding.senderEmail,
      supportEmail: branding.supportEmail,
      supportPhone: branding.supportPhone || '',
      websiteUrl: branding.websiteUrl,
      year: new Date().getFullYear().toString(),
      ...variables,
    };

    let subject = template?.subjectTemplate || 'Notification from {companyName}';
    let body = template?.bodyTemplate || '<p>{message}</p>';

    // Replace variables
    Object.entries(mergedVars).forEach(([key, val]) => {
      const regex = new RegExp(`\\{${key}\\}`, 'g');
      subject = subject.replace(regex, String(val ?? ''));
      body = body.replace(regex, String(val ?? ''));
    });

    const logoHtml = branding.logoUrl
      ? `<div style="margin-bottom: 12px; text-align: center;">
          <img src="${branding.logoUrl}" alt="${branding.companyName}" style="height: ${branding.brandLogoHeight || 40}px; width: auto; max-width: 220px; object-fit: contain; display: inline-block; border-radius: 6px;" />
         </div>`
      : '';

    // Wrap in responsive HTML email envelope customized to the active brand
    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
  <style>
    body { margin: 0; padding: 0; background-color: #0b0f19; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
    .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; }
    .header { background: ${headerBgColor}; padding: 28px 24px; text-align: center; border-bottom: 3px solid ${primaryColor}; }
    .title { color: ${headerTextColor}; font-size: 20px; font-weight: 800; margin: 0; letter-spacing: -0.02em; }
    .tagline { color: ${headerSubtextColor}; font-size: 12px; margin: 6px 0 0 0; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase; }
    .content { padding: 32px 28px; color: #334155; }
    .footer { background: #0f172a; padding: 26px 24px; text-align: center; color: #94a3b8; font-size: 11px; line-height: 1.6; border-top: 1px solid #1e293b; }
    .footer a { color: ${primaryColor}; text-decoration: none; font-weight: bold; }
    .btn-brand { background: ${primaryColor}; color: #ffffff !important; border-radius: ${buttonRadius}; text-decoration: none; font-weight: bold; display: inline-block; }
  </style>
</head>
<body style="margin: 0; padding: 24px 12px; background-color: #0b0f19;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0">
    <tr>
      <td align="center">
        <div class="container" style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.6); border: 1px solid rgba(255, 255, 255, 0.1);">
          <!-- Branded Header -->
          <div class="header" style="background: ${headerBgColor}; padding: 28px 24px; text-align: center; border-bottom: 3px solid ${primaryColor};">
            ${logoHtml}
            <h1 class="title" style="color: ${headerTextColor}; font-size: 21px; font-weight: 900; margin: 0; letter-spacing: -0.02em;">
              ${branding.companyName}
            </h1>
            <p class="tagline" style="color: ${headerSubtextColor}; font-size: 11px; margin: 6px 0 0 0; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase;">
              ${tagline}
            </p>
          </div>

          <!-- Body Content -->
          <div class="content" style="padding: 30px 26px;">
            ${body}
          </div>

          <!-- Branded Footer -->
          <div class="footer" style="background: #0f172a; padding: 26px 24px; text-align: center; color: #94a3b8; font-size: 11px; line-height: 1.6; border-top: 1px solid #1e293b;">
            <p style="margin: 0 0 6px 0; color: #cbd5e1; font-weight: 600;">${branding.footerText}</p>
            <p style="margin: 0;">Need technical assistance? Email <a href="mailto:${branding.supportEmail}" style="color: ${primaryColor}; font-weight: bold;">${branding.supportEmail}</a> or call ${branding.supportPhone || '+233 (0) 24 123 4567'}</p>
            <p style="margin: 6px 0 0 0; color: #64748b;">© ${new Date().getFullYear()} ${branding.companyName}. All rights reserved.</p>
          </div>
        </div>
      </td>
    </tr>
  </table>
</body>
</html>
    `;

    return { subject, html };
  }

  public getLastDispatchedForEmail(email: string): EmailOutboxRecord | undefined {
    const clean = email.trim().toLowerCase();
    return this.outbox.find((o) => o.recipientEmail.toLowerCase() === clean);
  }

  public getOutboxForEmail(email: string): EmailOutboxRecord[] {
    const clean = email.trim().toLowerCase();
    return this.outbox.filter((o) => o.recipientEmail.toLowerCase() === clean);
  }

  public dispatchEmail(params: {
    templateId: EmailTemplateId;
    recipientEmail: string;
    recipientName: string;
    variables: Record<string, any>;
    relatedOrderId?: string;
    relatedServiceId?: string;
  }): EmailOutboxRecord {
    const { subject, html } = this.renderEmail(params.templateId, params.variables);

    const record: EmailOutboxRecord = {
      id: `outbox-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      recipientEmail: params.recipientEmail,
      recipientName: params.recipientName,
      subject,
      templateId: params.templateId,
      category: this.getTemplateById(params.templateId)?.category || 'system',
      status: 'sent',
      renderedHtml: html,
      sentAt: new Date().toISOString(),
      relatedOrderId: params.relatedOrderId,
      relatedServiceId: params.relatedServiceId,
    };

    this.outbox = [record, ...this.outbox.slice(0, 299)];
    this.saveOutbox();

    // Determine downloadable document metadata for in-website vault & PDF download
    let downloadableDocType: 'invoice' | 'receipt' | 'order_summary' | 'cpanel_credentials' | undefined = undefined;
    let downloadableDocData: Record<string, any> | undefined = undefined;

    if (params.templateId === 'ORDER_CONFIRMATION') {
      downloadableDocType = 'order_summary';
      downloadableDocData = {
        orderNumber: params.variables?.orderId || params.relatedOrderId || `ORD-${Date.now().toString().slice(-6)}`,
        customerName: params.recipientName,
        customerEmail: params.recipientEmail,
        total: parseFloat(params.variables?.amount) || 0,
        currency: params.variables?.currency || 'GH₵',
        date: params.variables?.date || new Date().toISOString().split('T')[0],
        status: 'Confirmed & Provisioned',
        items: [
          {
            name: params.variables?.packageName || params.variables?.domain || 'Cloud Hosting & Domain Services',
            period: '1 Year',
            price: parseFloat(params.variables?.amount) || 0
          }
        ]
      };
    } else if (params.templateId === 'INVOICE_CREATED' || params.templateId === 'INVOICE_MARKED_PAID') {
      downloadableDocType = params.templateId === 'INVOICE_MARKED_PAID' ? 'receipt' : 'invoice';
      downloadableDocData = {
        invoiceNumber: params.variables?.invoiceNumber || `INV-${Date.now().toString().slice(-6)}`,
        orderId: params.variables?.orderId || params.relatedOrderId,
        amount: parseFloat(params.variables?.amount) || 0,
        currency: params.variables?.currency || 'GH₵',
        customerName: params.recipientName,
        customerEmail: params.recipientEmail,
        date: params.variables?.date || new Date().toISOString().split('T')[0],
        dueDate: params.variables?.dueDate || new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
        status: params.templateId === 'INVOICE_MARKED_PAID' ? 'Paid' : 'Unpaid',
        items: [
          {
            description: params.variables?.packageName || params.variables?.domain || 'Cloud Subscription Invoice',
            amount: parseFloat(params.variables?.amount) || 0
          }
        ]
      };
    } else if (params.templateId === 'PAYMENT_RECEIVED') {
      downloadableDocType = 'receipt';
      downloadableDocData = {
        receiptNumber: `REC-${Date.now().toString().slice(-6)}`,
        invoiceNumber: params.variables?.invoiceNumber || `INV-${Date.now().toString().slice(-6)}`,
        orderId: params.variables?.orderId || params.relatedOrderId,
        amount: parseFloat(params.variables?.amount) || 0,
        currency: params.variables?.currency || 'GH₵',
        customerName: params.recipientName,
        customerEmail: params.recipientEmail,
        paymentMethod: params.variables?.paymentMethod || 'Mobile Money / Bank Card',
        transactionRef: params.variables?.transactionRef || `TXN-${Date.now().toString().slice(-8)}`,
        paidDate: params.variables?.date || new Date().toISOString().split('T')[0]
      };
    } else if (params.templateId === 'HOSTING_ACCOUNT_CREATED') {
      downloadableDocType = 'cpanel_credentials';
      downloadableDocData = {
        domain: params.variables?.domain || 'celoxaghana.online',
        packageName: params.variables?.packageName || 'NVMe Cloud Hosting',
        cpanelUser: params.variables?.cpanelUser || 'cpanel_user',
        cpanelPassword: params.variables?.cpanelPassword || '••••••••',
        cpanelUrl: params.variables?.cpanelUrl || 'https://celoxaghana.online:2083',
        serverIp: params.variables?.serverIp || '154.160.10.45',
        nameservers: [
          params.variables?.nameserver1 || 'ns1.azevoro.com',
          params.variables?.nameserver2 || 'ns2.azevoro.com'
        ]
      };
    }

    // Trigger Real Server-Side Email Dispatch via Brevo API / SMTP Gateway
    try {
      fetch('/api/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: params.recipientEmail,
          recipientName: params.recipientName,
          subject: subject,
          html: html,
          fromName: this.branding.senderName,
          fromEmail: this.branding.senderEmail,
          replyTo: this.branding.supportEmail,
          category: record.category,
          downloadableDocType,
          downloadableDocData
        }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data && data.success && data.messageId) {
            record.realDelivered = true;
            record.deliveryMessageId = data.messageId;
            this.saveOutbox();
            this.notify();
          }
        })
        .catch((err) => {
          console.warn('[EmailEngine] Real SMTP dispatch notification:', err.message);
        });
    } catch {
      // Non-blocking in frontend
    }

    // Also dispatch to system in-app notifications
    notificationEngine.dispatchEvent({
      userId: params.variables.userId || 'user-admin-google-001',
      recipientEmail: params.recipientEmail,
      recipientName: params.recipientName,
      category: record.category as any,
      title: subject,
      message: `Email dispatched: ${subject}`,
      template: params.templateId,
      emailSubject: subject,
      metadata: params.variables,
    });

    this.notify();
    return record;
  }

  public dispatchCustomEmail(params: {
    recipientEmail: string;
    recipientName: string;
    subject: string;
    message: string;
    priority?: 'normal' | 'high' | 'urgent' | 'announcement';
    actionButtonText?: string;
    actionButtonUrl?: string;
    adminSenderName?: string;
    category?: string;
  }): EmailOutboxRecord {
    const branding = this.branding;
    const adminName = params.adminSenderName || branding.senderName || 'Celoxa Cloud Administration';
    const actionText = params.actionButtonText || 'Access Client Portal';
    const actionUrl = params.actionButtonUrl || branding.websiteUrl;
    const formattedDate = new Date().toLocaleDateString('en-GB', { 
      day: 'numeric', 
      month: 'short', 
      year: 'numeric', 
      hour: '2-digit', 
      minute: '2-digit' 
    });

    const variables: Record<string, any> = {
      customerName: params.recipientName,
      customerEmail: params.recipientEmail,
      subject: params.subject,
      customMessage: params.message,
      priority: params.priority || 'normal',
      adminSenderName: adminName,
      actionButtonText: actionText,
      actionButtonUrl: actionUrl,
      date: formattedDate,
      companyName: branding.companyName,
      portalUrl: branding.websiteUrl,
      supportEmail: branding.supportEmail,
    };

    const { subject, html } = this.renderEmail('ADMIN_CUSTOM_MESSAGE', variables);

    const record: EmailOutboxRecord = {
      id: `outbox-custom-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      recipientEmail: params.recipientEmail,
      recipientName: params.recipientName,
      subject: subject || params.subject,
      templateId: 'ADMIN_CUSTOM_MESSAGE',
      category: params.category || 'custom',
      status: 'sent',
      renderedHtml: html,
      sentAt: new Date().toISOString(),
      isCustomEmail: true,
      priority: params.priority || 'normal',
      adminSenderName: adminName,
    };

    this.outbox = [record, ...this.outbox.slice(0, 299)];
    this.saveOutbox();

    // Trigger Real Server-Side Custom Email Dispatch via SMTP Gateway
    try {
      fetch('/api/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: params.recipientEmail,
          subject: subject || params.subject,
          html: html,
          fromName: adminName,
          fromEmail: branding.senderEmail,
          replyTo: branding.supportEmail,
          category: record.category,
        }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data && data.success && data.messageId) {
            record.realDelivered = true;
            record.deliveryMessageId = data.messageId;
            this.saveOutbox();
            this.notify();
          }
        })
        .catch((err) => {
          console.warn('[EmailEngine] Real custom email dispatch notification:', err.message);
        });
    } catch {
      // Non-blocking in frontend
    }

    // Trigger system notification
    notificationEngine.dispatchEvent({
      userId: 'user-admin-google-001',
      recipientEmail: params.recipientEmail,
      recipientName: params.recipientName,
      category: 'account',
      title: `[Custom Message Sent] ${params.subject}`,
      message: `Admin ${adminName} sent custom message to ${params.recipientEmail}: "${params.subject}"`,
      template: 'ADMIN_CUSTOM_MESSAGE',
      emailSubject: params.subject,
      metadata: { ...variables, customMessage: params.message },
    });

    this.notify();
    return record;
  }

  public broadcastCustomEmail(params: {
    recipients: Array<{ email: string; fullName: string }>;
    subject: string;
    message: string;
    priority?: 'normal' | 'high' | 'urgent' | 'announcement';
    actionButtonText?: string;
    actionButtonUrl?: string;
    adminSenderName?: string;
  }): EmailOutboxRecord[] {
    return params.recipients.map(r => 
      this.dispatchCustomEmail({
        recipientEmail: r.email,
        recipientName: r.fullName,
        subject: params.subject,
        message: params.message,
        priority: params.priority,
        actionButtonText: params.actionButtonText,
        actionButtonUrl: params.actionButtonUrl,
        adminSenderName: params.adminSenderName,
        category: 'broadcast',
      })
    );
  }

  public getOutbox(): EmailOutboxRecord[] {
    return [...this.outbox];
  }

  public clearOutbox() {
    this.outbox = [];
    this.saveOutbox();
    this.notify();
  }
}

export const emailTemplateEngine = new EmailTemplateEngine();
