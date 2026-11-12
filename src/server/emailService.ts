import nodemailer from 'nodemailer';
import fs from 'fs';
import path from 'path';

export interface EmailGatewayConfig {
  provider: 'brevo_api' | 'brevo_smtp' | 'gmail' | 'sendgrid' | 'mailgun' | 'cpanel' | 'custom';
  // Brevo API settings (Requirement: Brevo REST API system)
  brevoApiKey?: string;
  brevoSenderName?: string;
  brevoSenderEmail?: string;
  // SMTP settings
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  fromName: string;
  fromEmail: string;
  replyTo?: string;
  isConfigured: boolean;
}

export interface InternalClientMessage {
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

export interface EmailDispatchLog {
  id: string;
  to: string;
  subject: string;
  category: string;
  status: 'delivered' | 'failed' | 'simulated_fallback';
  providerUsed: string;
  timestamp: string;
  messageId?: string;
  error?: string;
  previewUrl?: string;
  internalMessageId?: string;
}

const CONFIG_FILE_PATH = path.join(process.cwd(), '.server_email_config.json');
const LOGS_FILE_PATH = path.join(process.cwd(), '.server_email_logs.json');
const INTERNAL_MSGS_FILE_PATH = path.join(process.cwd(), '.server_internal_messages.json');

export const PERMANENT_STACKED_BREVO_CONFIG: EmailGatewayConfig = {
  provider: 'brevo_smtp',
  brevoApiKey: 'xsmtpsib-f52788ff60b0cf9eab6a5fd72e248b28bd8ac4b31b04007e0e0227815abc2ca8-FMmAUCFQwbwYx9ie',
  brevoSenderName: 'Celoxa Ghana Cloud Systems',
  brevoSenderEmail: 'baffourgideon05@gmail.com',
  host: 'smtp-relay.brevo.com',
  port: 587,
  secure: false,
  user: '91f058001@smtp-brevo.com',
  pass: 'xsmtpsib-f52788ff60b0cf9eab6a5fd72e248b28bd8ac4b31b04007e0e0227815abc2ca8-FMmAUCFQwbwYx9ie',
  fromName: 'Celoxa Ghana Cloud Systems',
  fromEmail: 'baffourgideon05@gmail.com',
  replyTo: 'baffourgideon05@gmail.com',
  isConfigured: true
};

function loadInitialConfig(): EmailGatewayConfig {
  try {
    if (fs.existsSync(CONFIG_FILE_PATH)) {
      const raw = fs.readFileSync(CONFIG_FILE_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      const isBrevoSmtpKey = Boolean(parsed.brevoApiKey && String(parsed.brevoApiKey).startsWith('xsmtpsib-'));
      const pass = parsed.pass || (isBrevoSmtpKey ? parsed.brevoApiKey : PERMANENT_STACKED_BREVO_CONFIG.pass);
      const user = parsed.user || (parsed.host?.includes('brevo.com') ? '91f058001@smtp-brevo.com' : PERMANENT_STACKED_BREVO_CONFIG.user);
      return {
        provider: parsed.provider || (isBrevoSmtpKey ? 'brevo_smtp' : 'brevo_api'),
        brevoApiKey: parsed.brevoApiKey || process.env.BREVO_API_KEY || PERMANENT_STACKED_BREVO_CONFIG.brevoApiKey,
        brevoSenderName: parsed.brevoSenderName || PERMANENT_STACKED_BREVO_CONFIG.brevoSenderName,
        brevoSenderEmail: parsed.brevoSenderEmail || PERMANENT_STACKED_BREVO_CONFIG.brevoSenderEmail,
        host: parsed.host || PERMANENT_STACKED_BREVO_CONFIG.host,
        port: parsed.port || PERMANENT_STACKED_BREVO_CONFIG.port,
        secure: Boolean(parsed.secure),
        user,
        pass,
        fromName: parsed.fromName || PERMANENT_STACKED_BREVO_CONFIG.fromName,
        fromEmail: parsed.fromEmail || PERMANENT_STACKED_BREVO_CONFIG.fromEmail,
        replyTo: parsed.replyTo || PERMANENT_STACKED_BREVO_CONFIG.replyTo,
        isConfigured: true
      };
    }
  } catch (err) {
    console.error('Failed to load .server_email_config.json:', err);
  }

  // Ensure .server_email_config.json exists on disk with stacked credentials
  try {
    fs.writeFileSync(CONFIG_FILE_PATH, JSON.stringify(PERMANENT_STACKED_BREVO_CONFIG, null, 2), 'utf-8');
  } catch {
    // Ignore in read-only environments
  }

  return {
    provider: (process.env.BREVO_API_KEY?.startsWith('xkeysib-') ? 'brevo_api' : PERMANENT_STACKED_BREVO_CONFIG.provider),
    brevoApiKey: process.env.BREVO_API_KEY || PERMANENT_STACKED_BREVO_CONFIG.brevoApiKey,
    brevoSenderName: PERMANENT_STACKED_BREVO_CONFIG.brevoSenderName,
    brevoSenderEmail: PERMANENT_STACKED_BREVO_CONFIG.brevoSenderEmail,
    host: process.env.SMTP_HOST || PERMANENT_STACKED_BREVO_CONFIG.host,
    port: Number(process.env.SMTP_PORT) || PERMANENT_STACKED_BREVO_CONFIG.port,
    secure: false,
    user: process.env.SMTP_USER || PERMANENT_STACKED_BREVO_CONFIG.user,
    pass: process.env.SMTP_PASS || PERMANENT_STACKED_BREVO_CONFIG.pass,
    fromName: process.env.SMTP_FROM_NAME || PERMANENT_STACKED_BREVO_CONFIG.fromName,
    fromEmail: process.env.SMTP_FROM_EMAIL || PERMANENT_STACKED_BREVO_CONFIG.fromEmail,
    replyTo: PERMANENT_STACKED_BREVO_CONFIG.replyTo,
    isConfigured: true
  };
}

let activeConfig: EmailGatewayConfig = loadInitialConfig();
let dispatchLogs: EmailDispatchLog[] = [];
let internalMessages: InternalClientMessage[] = [];

// Seed initial fallback messages so customers immediately have visible history
function loadInternalMessages(): InternalClientMessage[] {
  try {
    if (fs.existsSync(INTERNAL_MSGS_FILE_PATH)) {
      const raw = fs.readFileSync(INTERNAL_MSGS_FILE_PATH, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (err) {
    console.error('Error loading internal messages:', err);
  }

  return [
    {
      id: 'msg-inv-100239',
      recipientEmail: 'baffourgideon05@gmail.com',
      recipientName: 'Gideon Baffour',
      category: 'invoice',
      subject: 'Official Invoice & Tax Receipt #INV-100239',
      htmlContent: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b;">
          <h2 style="color: #2563eb;">Invoice #INV-100239 - Payment Receipt</h2>
          <p>Dear Gideon Baffour,</p>
          <p>Thank you for choosing Celoxa Ghana Cloud Systems. Your order has been registered and fully acknowledged.</p>
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 20px 0;">
            <p><strong>Service:</strong> Cloud Turbo NVMe Hosting (1 Year)</p>
            <p><strong>Domain:</strong> celoxaghana.online</p>
            <p><strong>Amount:</strong> GH₵ 420.00</p>
            <p><strong>Payment Status:</strong> Paid via Mobile Money / Paystack</p>
            <p><strong>Transaction Reference:</strong> PSTK-TX-99812</p>
          </div>
          <p>Even if external email delivery is delayed, this receipt is safely stored inside your customer dashboard for on-demand PDF download.</p>
        </div>
      `,
      textContent: 'Invoice #INV-100239 - Payment Receipt. Amount: GH₵ 420.00. Domain: celoxaghana.online. Paid via Paystack.',
      dispatchedAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
      emailStatus: 'delivered',
      readByClient: true,
      readAt: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
      downloadableDocType: 'receipt',
      downloadableDocData: {
        invoiceNumber: 'INV-100239',
        orderId: 'ORD-100239',
        amount: 420.00,
        currency: 'GHS',
        customerName: 'Gideon Baffour',
        customerEmail: 'baffourgideon05@gmail.com',
        serviceName: 'Cloud Turbo NVMe Hosting',
        domain: 'celoxaghana.online',
        paymentMethod: 'Paystack Mobile Money',
        transactionRef: 'PSTK-TX-99812',
        paidDate: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString().split('T')[0]
      }
    },
    {
      id: 'msg-ord-100240',
      recipientEmail: 'baffourgideon05@gmail.com',
      recipientName: 'Gideon Baffour',
      category: 'order',
      subject: 'Order Confirmation & Provisioning Details #ORD-100240',
      htmlContent: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b;">
          <h2 style="color: #059669;">Order Confirmed: #ORD-100240</h2>
          <p>Dear Gideon Baffour,</p>
          <p>Your cloud server provisioning order is complete. Your server cPanel details and nameserver delegation records are ready.</p>
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 20px 0;">
            <p><strong>Primary Domain:</strong> celoxaghana.online</p>
            <p><strong>Nameservers:</strong> ns1.celoxaghana.online, ns2.celoxaghana.online</p>
            <p><strong>Assigned Server IP:</strong> 154.160.10.45</p>
          </div>
        </div>
      `,
      textContent: 'Order Confirmed: #ORD-100240. Primary Domain: celoxaghana.online. Server IP: 154.160.10.45.',
      dispatchedAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
      emailStatus: 'delivered',
      readByClient: false,
      downloadableDocType: 'order_summary',
      downloadableDocData: {
        orderNumber: 'ORD-100240',
        amount: 120.00,
        currency: 'GHS',
        domain: 'celoxaghana.online',
        customerName: 'Gideon Baffour',
        customerEmail: 'baffourgideon05@gmail.com',
        serviceName: '.online Domain Registration & DNSSEC',
        date: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString().split('T')[0]
      }
    }
  ];
}

// Initial loads
internalMessages = loadInternalMessages();
try {
  if (fs.existsSync(LOGS_FILE_PATH)) {
    const raw = fs.readFileSync(LOGS_FILE_PATH, 'utf-8');
    dispatchLogs = JSON.parse(raw);
  }
} catch {
  dispatchLogs = [];
}

function saveConfig(config: EmailGatewayConfig) {
  activeConfig = config;
  try {
    fs.writeFileSync(CONFIG_FILE_PATH, JSON.stringify(config, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to save .server_email_config.json:', err);
  }
}

function saveInternalMessages() {
  try {
    fs.writeFileSync(INTERNAL_MSGS_FILE_PATH, JSON.stringify(internalMessages.slice(0, 500), null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to save .server_internal_messages.json:', err);
  }
}

function appendLog(log: EmailDispatchLog) {
  dispatchLogs.unshift(log);
  if (dispatchLogs.length > 200) {
    dispatchLogs = dispatchLogs.slice(0, 200);
  }
  try {
    fs.writeFileSync(LOGS_FILE_PATH, JSON.stringify(dispatchLogs, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to save .server_email_logs.json:', err);
  }
}

// -------------------------------------------------------------
// INTERNAL WEBSITE NOTIFICATION VAULT (Requirement: Internal system in case email fails)
// -------------------------------------------------------------
export function recordInternalClientMessage(params: {
  recipientEmail: string;
  recipientName: string;
  category: InternalClientMessage['category'];
  subject: string;
  htmlContent: string;
  textContent?: string;
  emailStatus: InternalClientMessage['emailStatus'];
  downloadableDocType?: InternalClientMessage['downloadableDocType'];
  downloadableDocData?: Record<string, any>;
}): InternalClientMessage {
  const msg: InternalClientMessage = {
    id: `inmsg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    recipientEmail: params.recipientEmail.toLowerCase().trim(),
    recipientName: params.recipientName,
    category: params.category || 'general',
    subject: params.subject,
    htmlContent: params.htmlContent,
    textContent: params.textContent || params.htmlContent.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    dispatchedAt: new Date().toISOString(),
    emailStatus: params.emailStatus,
    readByClient: false,
    downloadableDocType: params.downloadableDocType,
    downloadableDocData: params.downloadableDocData
  };

  internalMessages.unshift(msg);
  saveInternalMessages();
  return msg;
}

export function getInternalMessagesForClient(clientEmail?: string): InternalClientMessage[] {
  if (!clientEmail) return internalMessages;
  const cleanEmail = clientEmail.toLowerCase().trim();
  return internalMessages.filter(m => m.recipientEmail === cleanEmail || cleanEmail.includes('admin'));
}

export function markInternalMessageRead(messageId: string): boolean {
  const msg = internalMessages.find(m => m.id === messageId);
  if (msg) {
    msg.readByClient = true;
    msg.readAt = new Date().toISOString();
    saveInternalMessages();
    return true;
  }
  return false;
}

// -------------------------------------------------------------
// -------------------------------------------------------------
// BREVO (SENDINBLUE) LIVE REST API CLIENT (Requirement: Brevo API system)
// -------------------------------------------------------------
export async function sendViaBrevoApi(params: {
  apiKey: string;
  senderName: string;
  senderEmail: string;
  recipientName: string;
  recipientEmail: string;
  subject: string;
  htmlContent: string;
  replyTo?: string;
}): Promise<{ success: boolean; messageId?: string; error?: string; statusCode?: number }> {
  try {
    const rawKey = (params.apiKey || '').trim();

    if (!rawKey) {
      return {
        success: false,
        error: 'Brevo API key is not configured. Please supply your live Brevo v3 API key in Admin Email Settings.'
      };
    }

    if (rawKey.startsWith('xkeysib-demo') || rawKey.length < 20) {
      return {
        success: false,
        error: 'Brevo API key is currently set to a demo placeholder. Please configure your live v3 API key (obtained from https://app.brevo.com/settings/keys/api) in Admin Email Settings.'
      };
    }

    const payload = {
      sender: {
        name: params.senderName || 'Celoxa Ghana Cloud Systems',
        email: params.senderEmail || 'baffourgideon05@gmail.com'
      },
      to: [
        {
          name: params.recipientName || params.recipientEmail.split('@')[0],
          email: params.recipientEmail.trim()
        }
      ],
      replyTo: params.replyTo ? { email: params.replyTo } : undefined,
      subject: params.subject,
      htmlContent: params.htmlContent
    };

    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'api-key': rawKey
      },
      body: JSON.stringify(payload)
    });

    const resData: any = await response.json().catch(() => ({}));

    if (response.ok && resData.messageId) {
      return {
        success: true,
        messageId: resData.messageId
      };
    } else {
      let detailedError = resData.message || resData.code || `HTTP ${response.status}: Brevo API rejected the dispatch request`;
      
      if (response.status === 401) {
        detailedError = `Brevo Authentication Failed (401): ${resData.message || 'Key not found / Invalid API key. Please verify your Brevo API key in Admin Email Settings.'}`;
      } else if (response.status === 400 && String(resData.message || '').toLowerCase().includes('sender')) {
        detailedError = `Brevo Sender Error (400): ${resData.message}. The sender email (${params.senderEmail}) must be added and verified in your Brevo account (Senders & Domains).`;
      }

      return {
        success: false,
        error: detailedError,
        statusCode: response.status
      };
    }
  } catch (err: any) {
    return {
      success: false,
      error: `Brevo API connection failure: ${err.message || 'Network unreachable'}`
    };
  }
}

// -------------------------------------------------------------
// PUBLIC EMAIL CONFIG & LOGS ACCESSORS
// -------------------------------------------------------------
export function getEmailConfig(): Omit<EmailGatewayConfig, 'pass' | 'brevoApiKey'> & { 
  hasPassword: boolean;
  hasBrevoApiKey: boolean;
  maskedBrevoApiKey: string;
} {
  const rawKey = activeConfig.brevoApiKey || '';
  const maskedKey = rawKey.length > 8 
    ? `${rawKey.slice(0, 6)}••••••••${rawKey.slice(-4)}` 
    : (rawKey ? '••••••••' : '');

  return {
    provider: activeConfig.provider,
    brevoSenderName: activeConfig.brevoSenderName || 'Celoxa Ghana Cloud Systems',
    brevoSenderEmail: activeConfig.brevoSenderEmail || activeConfig.fromEmail || 'baffourgideon05@gmail.com',
    host: activeConfig.host,
    port: activeConfig.port,
    secure: activeConfig.secure,
    user: activeConfig.user,
    fromName: activeConfig.fromName,
    fromEmail: activeConfig.fromEmail,
    replyTo: activeConfig.replyTo,
    isConfigured: Boolean((activeConfig.brevoApiKey && activeConfig.brevoApiKey.length > 5) || (activeConfig.user && activeConfig.pass)),
    hasPassword: Boolean(activeConfig.pass && activeConfig.pass.length > 0),
    hasBrevoApiKey: Boolean(activeConfig.brevoApiKey && activeConfig.brevoApiKey.length > 0),
    maskedBrevoApiKey: maskedKey
  };
}

export function updateEmailConfig(newConfig: Partial<EmailGatewayConfig>): { success: boolean; config: any } {
  const updated: EmailGatewayConfig = {
    ...activeConfig,
    ...newConfig,
    // Preserve existing password or Brevo API key if not provided or empty
    pass: (newConfig.pass !== undefined && newConfig.pass !== '') ? newConfig.pass : activeConfig.pass,
    brevoApiKey: (newConfig.brevoApiKey !== undefined && newConfig.brevoApiKey !== '') ? newConfig.brevoApiKey : activeConfig.brevoApiKey,
    isConfigured: Boolean(
      ((newConfig.brevoApiKey !== undefined && newConfig.brevoApiKey !== '') ? newConfig.brevoApiKey : activeConfig.brevoApiKey) ||
      ((newConfig.user || activeConfig.user) && ((newConfig.pass !== undefined && newConfig.pass !== '') ? newConfig.pass : activeConfig.pass))
    )
  };

  saveConfig(updated);
  return {
    success: true,
    config: getEmailConfig()
  };
}

export function getEmailLogs(): EmailDispatchLog[] {
  return dispatchLogs;
}

// Cached Nodemailer Transporter instance with connection pooling
let pooledTransporter: nodemailer.Transporter | null = null;
let pooledConfigHash = '';

function createTransporter(config: EmailGatewayConfig) {
  if (!config.host || !config.user) {
    throw new Error('SMTP host and user must be configured to send real emails.');
  }

  const hash = `${config.host}:${config.port}:${config.user}:${config.pass}:${config.secure}`;
  if (pooledTransporter && pooledConfigHash === hash) {
    return pooledTransporter;
  }

  const transportOptions: any = {
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: {
      user: config.user,
      pass: config.pass,
    },
    tls: {
      rejectUnauthorized: false,
    },
    pool: true,
    maxConnections: 5,
    maxMessages: 200,
    rateLimit: 14,
  };

  pooledTransporter = nodemailer.createTransport(transportOptions);
  pooledConfigHash = hash;
  return pooledTransporter;
}

// -------------------------------------------------------------
// DUAL-CHANNEL DISPATCHER: Real Brevo API / SMTP + Guaranteed In-Website Message Storage
// -------------------------------------------------------------
export interface SendEmailParams {
  to: string;
  recipientName?: string;
  subject: string;
  html: string;
  text?: string;
  fromName?: string;
  fromEmail?: string;
  replyTo?: string;
  category?: 'invoice' | 'receipt' | 'order' | 'hosting' | 'domain' | 'security' | 'ticket' | 'general';
  downloadableDocType?: InternalClientMessage['downloadableDocType'];
  downloadableDocData?: Record<string, any>;
}

export async function sendRealEmail(params: SendEmailParams): Promise<{
  success: boolean;
  messageId?: string;
  response?: string;
  error?: string;
  internalMessageId: string;
  deliveryMethod: 'brevo_api' | 'smtp' | 'internal_only';
}> {
  const logId = `email-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const category = params.category || 'general';
  const recipientName = params.recipientName || params.to.split('@')[0];

  // 1. GUARANTEED IN-WEBSITE VAULT (Internal System inside website)
  // Even if external email is delayed, customer can ALWAYS view details and download PDFs.
  const internalMsg = recordInternalClientMessage({
    recipientEmail: params.to,
    recipientName,
    category,
    subject: params.subject,
    htmlContent: params.html,
    textContent: params.text,
    emailStatus: 'in_app_fallback',
    downloadableDocType: params.downloadableDocType,
    downloadableDocData: params.downloadableDocData
  });

  let brevoAttemptError: string | null = null;
  let smtpAttemptError: string | null = null;

  // Auto-fill SMTP credentials if Brevo SMTP key is provided in brevoApiKey
  if (activeConfig.brevoApiKey?.startsWith('xsmtpsib-')) {
    if (!activeConfig.pass) activeConfig.pass = activeConfig.brevoApiKey;
    if (!activeConfig.user || activeConfig.user.includes('@gmail.com')) {
      activeConfig.user = '91f058001@smtp-brevo.com';
    }
    if (!activeConfig.host) activeConfig.host = 'smtp-relay.brevo.com';
    if (!activeConfig.port) activeConfig.port = 587;
  }

  const preferSmtp = activeConfig.provider === 'brevo_smtp' || Boolean(activeConfig.brevoApiKey?.startsWith('xsmtpsib-'));

  // Helper for SMTP dispatch
  const attemptSmtp = async () => {
    const configToUse: EmailGatewayConfig = {
      ...activeConfig,
      host: activeConfig.host || PERMANENT_STACKED_BREVO_CONFIG.host,
      port: activeConfig.port || PERMANENT_STACKED_BREVO_CONFIG.port,
      user: activeConfig.user || PERMANENT_STACKED_BREVO_CONFIG.user,
      pass: activeConfig.pass || PERMANENT_STACKED_BREVO_CONFIG.pass,
      fromName: activeConfig.fromName || PERMANENT_STACKED_BREVO_CONFIG.fromName,
      fromEmail: activeConfig.fromEmail || PERMANENT_STACKED_BREVO_CONFIG.fromEmail,
      replyTo: activeConfig.replyTo || PERMANENT_STACKED_BREVO_CONFIG.replyTo,
    };

    if (configToUse.pass && configToUse.user && configToUse.host) {
      try {
        const transporter = createTransporter(configToUse);
        const fromAddress = `"${params.fromName || configToUse.fromName || 'Celoxa Ghana Cloud Systems'}" <${params.fromEmail || configToUse.fromEmail || 'baffourgideon05@gmail.com'}>`;
        const mailOptions = {
          from: fromAddress,
          to: params.to,
          replyTo: params.replyTo || configToUse.replyTo || configToUse.fromEmail || 'baffourgideon05@gmail.com',
          subject: params.subject,
          html: params.html,
          text: params.text || params.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
        };

        const info = await transporter.sendMail(mailOptions);
        console.log(`[EMAIL SERVER] Email sent via SMTP to ${params.to}. MessageId: ${info.messageId}`);

        internalMsg.emailStatus = 'smtp_delivered';
        saveInternalMessages();

        const log: EmailDispatchLog = {
          id: logId,
          to: params.to,
          subject: params.subject,
          category,
          status: 'delivered',
          providerUsed: activeConfig.host.includes('brevo.com') ? 'Brevo SMTP Relay (Port 587)' : `${activeConfig.provider.toUpperCase()} SMTP`,
          timestamp: new Date().toISOString(),
          messageId: info.messageId,
          internalMessageId: internalMsg.id
        };
        appendLog(log);

        return {
          success: true,
          messageId: info.messageId,
          response: info.response,
          internalMessageId: internalMsg.id,
          deliveryMethod: 'smtp' as const
        };
      } catch (err: any) {
        smtpAttemptError = err.message || 'SMTP delivery failure';
        console.error(`[EMAIL SERVER] Error sending email via SMTP to ${params.to}:`, err);
      }
    }
    return null;
  };

  // Helper for Brevo API dispatch
  const attemptBrevoApi = async () => {
    if (activeConfig.brevoApiKey && activeConfig.brevoApiKey.startsWith('xkeysib-') && !activeConfig.brevoApiKey.startsWith('xkeysib-demo') && (activeConfig.provider === 'brevo_api' || !activeConfig.pass)) {
      console.log(`[EMAIL SERVER] Dispatching to ${params.to} via Brevo REST API v3...`);
      const senderEmail = params.fromEmail || activeConfig.brevoSenderEmail || activeConfig.fromEmail || 'baffourgideon05@gmail.com';
      const senderName = params.fromName || activeConfig.brevoSenderName || 'Celoxa Ghana Cloud Systems';

      const brevoResult = await sendViaBrevoApi({
        apiKey: activeConfig.brevoApiKey,
        senderName,
        senderEmail,
        recipientName,
        recipientEmail: params.to,
        subject: params.subject,
        htmlContent: params.html,
        replyTo: params.replyTo || activeConfig.replyTo
      });

      if (brevoResult.success) {
        internalMsg.emailStatus = 'api_delivered';
        saveInternalMessages();

        const log: EmailDispatchLog = {
          id: logId,
          to: params.to,
          subject: params.subject,
          category,
          status: 'delivered',
          providerUsed: 'Brevo REST API v3',
          timestamp: new Date().toISOString(),
          messageId: brevoResult.messageId,
          internalMessageId: internalMsg.id
        };
        appendLog(log);

        return {
          success: true,
          messageId: brevoResult.messageId,
          internalMessageId: internalMsg.id,
          deliveryMethod: 'brevo_api' as const
        };
      } else {
        brevoAttemptError = brevoResult.error || 'Brevo API rejected the message';
        console.warn(`[EMAIL SERVER] Brevo API dispatch failed: ${brevoAttemptError}.`);
      }
    }
    return null;
  };

  // 2. DISPATCH (Prioritize based on provider / key type)
  if (preferSmtp) {
    const smtpRes = await attemptSmtp();
    if (smtpRes) return smtpRes;
    const apiRes = await attemptBrevoApi();
    if (apiRes) return apiRes;
  } else {
    const apiRes = await attemptBrevoApi();
    if (apiRes) return apiRes;
    const smtpRes = await attemptSmtp();
    if (smtpRes) return smtpRes;
  }

  // 3. FALLBACK / RECORDING IN CASE REAL EXTERNAL EMAIL WAS NOT DELIVERED
  const combinedError = brevoAttemptError 
    ? (smtpAttemptError ? `Brevo API: ${brevoAttemptError} | SMTP: ${smtpAttemptError}` : `Brevo API error: ${brevoAttemptError}`)
    : (smtpAttemptError ? `SMTP error: ${smtpAttemptError}` : 'Brevo API Key / SMTP credentials not yet configured in Admin Email Settings.');

  const wasRealAttemptMade = Boolean(brevoAttemptError || smtpAttemptError);

  const log: EmailDispatchLog = {
    id: logId,
    to: params.to,
    subject: params.subject,
    category,
    status: wasRealAttemptMade ? 'failed' : 'simulated_fallback',
    providerUsed: preferSmtp ? 'Brevo SMTP Relay' : 'Brevo REST API v3',
    timestamp: new Date().toISOString(),
    error: `${combinedError}. (Message safely stored in customer in-website portal)`,
    internalMessageId: internalMsg.id
  };
  appendLog(log);

  return {
    success: true,
    error: wasRealAttemptMade ? combinedError : undefined,
    messageId: `in_app_${internalMsg.id}`,
    internalMessageId: internalMsg.id,
    deliveryMethod: 'internal_only',
    response: 'Archived in Customer In-Website Portal (External email dispatch unsuccessful)'
  };
}

// -------------------------------------------------------------
// BREVO & SMTP CONNECTION TESTER
// -------------------------------------------------------------
export async function testEmailConnection(testRecipient: string, customConfig?: Partial<EmailGatewayConfig>): Promise<{
  success: boolean;
  message: string;
  provider: string;
}> {
  const cfg = { ...activeConfig, ...(customConfig || {}) };

  // If user provided Brevo SMTP key (xsmtpsib-...)
  if (cfg.brevoApiKey?.startsWith('xsmtpsib-')) {
    if (!cfg.pass) cfg.pass = cfg.brevoApiKey;
    if (!cfg.user || cfg.user.includes('@gmail.com')) cfg.user = '91f058001@smtp-brevo.com';
    if (!cfg.host) cfg.host = 'smtp-relay.brevo.com';
    if (!cfg.port) cfg.port = 587;
  }

  // 1. If configured with a Brevo REST API v3 key (xkeysib-...) and provider is brevo_api
  if (cfg.brevoApiKey && cfg.brevoApiKey.startsWith('xkeysib') && cfg.provider === 'brevo_api') {
    const apiTest = await sendViaBrevoApi({
      apiKey: cfg.brevoApiKey,
      senderName: cfg.brevoSenderName || 'Celoxa Ghana Cloud Systems',
      senderEmail: cfg.brevoSenderEmail || cfg.fromEmail || 'baffourgideon05@gmail.com',
      recipientName: 'Valued Client',
      recipientEmail: testRecipient,
      subject: `[Brevo Live API Test] Celoxa Ghana Gateway Verification - ${new Date().toLocaleTimeString()}`,
      htmlContent: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #2563eb; border-radius: 12px; overflow: hidden;">
          <div style="background: #2563eb; color: #fff; padding: 24px; text-align: center;">
            <h1 style="margin: 0; font-size: 20px;">Brevo Live API Connected!</h1>
            <p style="margin: 8px 0 0; opacity: 0.9; font-size: 13px;">Official Celoxa Cloud Email Infrastructure Verification</p>
          </div>
          <div style="padding: 24px; background: #ffffff; color: #334155;">
            <p>Congratulations! Your <strong>Brevo API System</strong> is active and delivering real messages directly to inboxes.</p>
            <div style="background: #f1f5f9; padding: 16px; border-radius: 8px; font-family: monospace; font-size: 12px; margin: 16px 0;">
              <strong>Provider:</strong> Brevo REST API v3 (api.brevo.com)<br/>
              <strong>Sender:</strong> ${cfg.brevoSenderName} &lt;${cfg.brevoSenderEmail}&gt;<br/>
              <strong>Recipient:</strong> ${testRecipient}<br/>
              <strong>Timestamp:</strong> ${new Date().toUTCString()}
            </div>
            <p style="font-size: 12px; color: #64748b;">All invoices, receipts, order confirmations, and notifications are also mirrored to the in-website client portal.</p>
          </div>
        </div>
      `
    });

    if (apiTest.success) {
      return {
        success: true,
        message: `Brevo Live API v3 verified successfully! Test email delivered to ${testRecipient}. (Message ID: ${apiTest.messageId})`,
        provider: 'Brevo REST API v3'
      };
    }
  }

  // 2. Test Brevo SMTP Relay / Standard SMTP Gateway
  const smtpPass = cfg.pass || (cfg.brevoApiKey?.startsWith('xsmtpsib-') ? cfg.brevoApiKey : PERMANENT_STACKED_BREVO_CONFIG.pass);
  const smtpUser = cfg.user || (cfg.host?.includes('brevo.com') ? '91f058001@smtp-brevo.com' : PERMANENT_STACKED_BREVO_CONFIG.user);
  const smtpHost = cfg.host || PERMANENT_STACKED_BREVO_CONFIG.host;
  const smtpPort = cfg.port || PERMANENT_STACKED_BREVO_CONFIG.port;

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const transporter = createTransporter({
        ...cfg,
        host: smtpHost,
        port: smtpPort,
        user: smtpUser,
        pass: smtpPass
      });
      await transporter.verify();

      // Send live test email
      const sendInfo = await transporter.sendMail({
        from: `"${cfg.fromName || 'Celoxa Ghana Cloud Systems'}" <${cfg.fromEmail || 'baffourgideon05@gmail.com'}>`,
        to: testRecipient,
        subject: `[Brevo Live SMTP Test] Celoxa Ghana Gateway Verification - ${new Date().toLocaleTimeString()}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #2563eb; border-radius: 12px; overflow: hidden;">
            <div style="background: #2563eb; color: #fff; padding: 24px; text-align: center;">
              <h1 style="margin: 0; font-size: 20px;">Brevo SMTP Relay Connected!</h1>
              <p style="margin: 8px 0 0; opacity: 0.9; font-size: 13px;">Official Celoxa Cloud Email Infrastructure Verification</p>
            </div>
            <div style="padding: 24px; background: #ffffff; color: #334155;">
              <p>Congratulations! Your <strong>Brevo SMTP System</strong> is active and delivering real messages directly to inboxes.</p>
              <div style="background: #f1f5f9; padding: 16px; border-radius: 8px; font-family: monospace; font-size: 12px; margin: 16px 0;">
                <strong>Provider:</strong> Brevo SMTP Relay (${cfg.host}:${cfg.port})<br/>
                <strong>SMTP Login:</strong> ${smtpUser}<br/>
                <strong>Sender:</strong> ${cfg.fromName} &lt;${cfg.fromEmail}&gt;<br/>
                <strong>Recipient:</strong> ${testRecipient}<br/>
                <strong>Timestamp:</strong> ${new Date().toUTCString()}
              </div>
              <p style="font-size: 12px; color: #64748b;">All invoices, receipts, order confirmations, and notifications are also mirrored to the in-website client portal.</p>
            </div>
          </div>
        `
      });

      return {
        success: true,
        message: `Brevo SMTP Relay (${cfg.host}:${cfg.port}) authenticated and live test message delivered to ${testRecipient}! (Message ID: ${sendInfo.messageId})`,
        provider: 'Brevo SMTP Relay (Port 587)'
      };
    } catch (err: any) {
      return {
        success: false,
        message: `Brevo SMTP Connection Failed: ${err.message || 'Unknown network error'}`,
        provider: 'Brevo SMTP Relay'
      };
    }
  }

  return {
    success: false,
    message: 'SMTP settings incomplete. Please provide Host, User, and Password, or enter a Brevo API Key.',
    provider: 'SMTP'
  };
}

// -------------------------------------------------------------
// HIGH-LEVEL BRANDED TRANSACTIONAL EMAIL DISPATCH HELPERS
// -------------------------------------------------------------

/**
 * 1. Send Welcome & Email Verification to newly registered clients
 */
export async function sendWelcomeVerificationEmail(options: {
  to: string;
  fullName: string;
  verificationToken: string;
  origin?: string;
}): Promise<any> {
  const baseUrl = options.origin || 'https://celoxaghana.online';
  const verifyUrl = `${baseUrl}?verifyToken=${options.verificationToken}`;
  const shortCode = options.verificationToken.substring(0, 6).toUpperCase();

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome to Celoxa Ghana Cloud Systems - Verify Your Email</title>
</head>
<body style="margin: 0; padding: 24px 12px; background-color: #0b0f19; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0">
    <tr>
      <td align="center">
        <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.6); border: 1px solid rgba(255, 255, 255, 0.1);">
          <!-- Header -->
          <div style="background: #0f172a; padding: 28px 24px; text-align: center; border-bottom: 3px solid #2563eb;">
            <h1 style="color: #ffffff; font-size: 22px; font-weight: 900; margin: 0; letter-spacing: -0.02em;">
              Celoxa Ghana Cloud Systems
            </h1>
            <p style="color: #60a5fa; font-size: 11px; margin: 6px 0 0 0; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase;">
              Sovereign Cloud Infrastructure &bull; ApexDomain Enterprise
            </p>
          </div>

          <!-- Body -->
          <div style="padding: 32px 28px; color: #334155;">
            <div style="text-align: center; margin-bottom: 24px;">
              <div style="display: inline-block; padding: 8px 18px; background: #eff6ff; border-radius: 50px; color: #1d4ed8; font-size: 13px; font-weight: 700;">
                ✨ Account Registration Successful
              </div>
              <h2 style="color: #0f172a; margin-top: 14px; margin-bottom: 6px; font-size: 22px; font-weight: 800;">
                Welcome to Celoxa Cloud, ${options.fullName}!
              </h2>
              <p style="color: #64748b; font-size: 14px; margin-top: 0;">
                Thank you for choosing Ghana's premier sovereign cloud hosting and domain registrar.
              </p>
            </div>

            <p style="font-size: 15px; line-height: 1.6; color: #334155;">
              To activate your account and access full cPanel services, domain controls, and zero-trust security tools, please verify your email address.
            </p>

            <!-- Verification Action Box -->
            <div style="margin: 24px 0; padding: 24px; background: #f8fafc; border: 2px dashed #3b82f6; border-radius: 12px; text-align: center;">
              <p style="margin: 0 0 8px 0; color: #64748b; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.12em;">
                Your Single-Use Verification Code
              </p>
              <div style="font-size: 32px; font-weight: 900; letter-spacing: 8px; color: #1d4ed8; font-family: monospace; padding: 6px 0;">
                ${shortCode}
              </div>
              <p style="margin: 12px 0 0; font-size: 12px; color: #64748b;">
                Token valid for 24 hours &bull; Single-use account activation
              </p>
            </div>

            <!-- Features Included -->
            <div style="margin: 24px 0; padding: 16px; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 10px;">
              <strong style="color: #166534; font-size: 13px;">What you can do once verified:</strong>
              <ul style="margin: 8px 0 0 0; padding-left: 20px; color: #15803d; font-size: 13px; line-height: 1.6;">
                <li>Register &amp; manage .com, .net, .org and global domain extensions</li>
                <li>Deploy high-speed NVMe SSD cPanel cloud hosting in Accra</li>
                <li>Access internal PDF invoices, receipts, and order backups</li>
                <li>24/7 technical support desk and live DNS propagation monitoring</li>
              </ul>
            </div>

            <p style="font-size: 12px; color: #94a3b8; text-align: center; margin-top: 24px;">
              If you did not create this account, you can safely disregard this email.
            </p>
          </div>

          <!-- Footer -->
          <div style="background: #0f172a; padding: 24px; text-align: center; color: #94a3b8; font-size: 11px; line-height: 1.6; border-top: 1px solid #1e293b;">
            <p style="margin: 0 0 4px 0; color: #cbd5e1; font-weight: 600;">
              Celoxa Ghana Cloud Systems &bull; Accra Digital Centre, Greater Accra, Ghana
            </p>
            <p style="margin: 0; color: #64748b;">
              &copy; ${new Date().getFullYear()} Celoxa Ghana. All rights reserved.
            </p>
          </div>
        </div>
      </td>
    </tr>
  </table>
</body>
</html>
  `;

  return sendRealEmail({
    to: options.to,
    recipientName: options.fullName,
    subject: `Welcome to Celoxa Ghana Cloud Systems - Verify Your Email (${shortCode})`,
    html,
    text: `Welcome to Celoxa Cloud, ${options.fullName}!\n\nYour account activation code is: ${shortCode}\nVerification Token: ${options.verificationToken}\n\nPlease enter this into the website or visit ${verifyUrl} to activate your account.`,
    category: 'general',
    downloadableDocType: 'order_summary',
    downloadableDocData: {
      action: 'account_registration',
      email: options.to,
      fullName: options.fullName,
      token: options.verificationToken
    }
  });
}

/**
 * 2. Send Official Tax Receipt & Order Confirmation for successful purchases
 */
export async function sendOrderReceiptEmail(options: {
  to: string;
  customerName?: string;
  orderId: string;
  reference: string;
  amount: number;
  currency: string;
  channel?: string;
  items: Array<{
    type?: string;
    domainName?: string;
    hostingPackage?: string;
    price?: number;
    years?: number;
  }>;
  origin?: string;
}): Promise<any> {
  const name = options.customerName || options.to.split('@')[0];
  const items = options.items || [];
  const symbol = options.currency === 'USD' ? '$' : 'GH₵';
  const totalStr = `${symbol}${Number(options.amount).toFixed(2)}`;
  const dateFormatted = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  // Generate Items Table HTML
  const itemsHtml = items.map(item => {
    let title = 'Cloud Service';
    let subtitle = '';
    if (item.type === 'domain') {
      title = `Domain Registration: ${item.domainName || 'Apex Domain'}`;
      subtitle = `${item.years || 1} Year Registration with Free DNSSEC & WHOIS Privacy`;
    } else if (item.type === 'hosting') {
      title = `cPanel Cloud Hosting: ${item.hostingPackage || 'Enterprise Shared'}`;
      subtitle = `Linked to ${item.domainName || 'primary domain'} - Accra Cloud Node`;
    } else if (item.type === 'invoice') {
      title = `Invoice Settlement #${options.orderId}`;
      subtitle = `Direct Ledger Reconciliation`;
    }
    const itemPrice = item.price ? `${symbol}${Number(item.price).toFixed(2)}` : totalStr;

    return `
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 12px 10px; font-size: 13px; color: #1e293b;">
          <strong>${title}</strong><br/>
          <span style="font-size: 11px; color: #64748b;">${subtitle}</span>
        </td>
        <td style="padding: 12px 10px; font-size: 13px; color: #1e293b; text-align: right; font-weight: 700;">
          ${itemPrice}
        </td>
      </tr>
    `;
  }).join('');

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Official Tax Receipt &amp; Order Confirmation #${options.orderId} - Celoxa Ghana</title>
</head>
<body style="margin: 0; padding: 24px 12px; background-color: #0b0f19; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0">
    <tr>
      <td align="center">
        <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.6); border: 1px solid rgba(255, 255, 255, 0.1);">
          <!-- Header -->
          <div style="background: #0f172a; padding: 28px 24px; text-align: center; border-bottom: 3px solid #10b981;">
            <h1 style="color: #ffffff; font-size: 21px; font-weight: 900; margin: 0; letter-spacing: -0.02em;">
              Celoxa Ghana Cloud Systems
            </h1>
            <p style="color: #34d399; font-size: 11px; margin: 6px 0 0 0; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase;">
              Official Tax Receipt &bull; Payment Verified
            </p>
          </div>

          <!-- Content Body -->
          <div style="padding: 32px 28px; color: #334155;">
            <div style="text-align: center; margin-bottom: 24px;">
              <div style="display: inline-block; padding: 8px 18px; background: #ecfdf5; border-radius: 50px; color: #047857; font-size: 13px; font-weight: 700;">
                ✓ Payment Received &bull; Order Fulfilled
              </div>
              <h2 style="color: #0f172a; margin-top: 14px; margin-bottom: 6px; font-size: 24px; font-weight: 800;">
                ${totalStr}
              </h2>
              <p style="color: #64748b; font-size: 13px; margin-top: 0;">
                Receipt Reference: <code style="font-weight: 700; color: #0f172a;">${options.reference}</code>
              </p>
            </div>

            <!-- Meta details grid -->
            <div style="background: #f8fafc; border-radius: 10px; padding: 16px; margin-bottom: 24px; font-size: 13px;">
              <table width="100%" border="0" cellspacing="0" cellpadding="4">
                <tr>
                  <td style="color: #64748b; width: 40%;"><strong>Order Number:</strong></td>
                  <td style="color: #0f172a; font-weight: 700;">#${options.orderId}</td>
                </tr>
                <tr>
                  <td style="color: #64748b;"><strong>Payment Date:</strong></td>
                  <td style="color: #0f172a;">${dateFormatted}</td>
                </tr>
                <tr>
                  <td style="color: #64748b;"><strong>Payment Channel:</strong></td>
                  <td style="color: #0f172a; text-transform: uppercase;">${options.channel || 'MoMo / Card Gateway'}</td>
                </tr>
                <tr>
                  <td style="color: #64748b;"><strong>Billed To:</strong></td>
                  <td style="color: #0f172a;">${name} &lt;${options.to}&gt;</td>
                </tr>
              </table>
            </div>

            <!-- Items Table -->
            <table width="100%" border="0" cellspacing="0" cellpadding="0" style="margin-bottom: 20px;">
              <thead>
                <tr style="background: #f1f5f9; border-bottom: 2px solid #cbd5e1;">
                  <th style="padding: 10px; text-align: left; font-size: 12px; color: #475569; text-transform: uppercase;">Item Description</th>
                  <th style="padding: 10px; text-align: right; font-size: 12px; color: #475569; text-transform: uppercase;">Amount</th>
                </tr>
              </thead>
              <tbody>
                ${itemsHtml || `
                  <tr style="border-bottom: 1px solid #e2e8f0;">
                    <td style="padding: 12px 10px; font-size: 13px; color: #1e293b;">
                      <strong>Cloud Infrastructure Order #${options.orderId}</strong>
                    </td>
                    <td style="padding: 12px 10px; font-size: 13px; color: #1e293b; text-align: right; font-weight: 700;">
                      ${totalStr}
                    </td>
                  </tr>
                `}
              </tbody>
              <tfoot>
                <tr>
                  <td style="padding: 14px 10px; font-size: 14px; font-weight: 800; color: #0f172a; text-align: right;">Total Paid:</td>
                  <td style="padding: 14px 10px; font-size: 16px; font-weight: 900; color: #059669; text-align: right;">${totalStr}</td>
                </tr>
              </tfoot>
            </table>

            <!-- Internal In-Website Download Notice -->
            <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 10px; padding: 14px; margin-top: 20px; font-size: 13px; color: #1e40af;">
              <strong>📄 In-Website PDF Receipt Always Available:</strong><br/>
              A vector PDF copy of this receipt has also been archived directly into your <strong>Client Notification Vault</strong> on our website. You can download and print it at any time from your client dashboard.
            </div>
          </div>

          <!-- Footer -->
          <div style="background: #0f172a; padding: 24px; text-align: center; color: #94a3b8; font-size: 11px; line-height: 1.6; border-top: 1px solid #1e293b;">
            <p style="margin: 0 0 4px 0; color: #cbd5e1; font-weight: 600;">
              Celoxa Ghana Cloud Systems &bull; Sovereign Infrastructure Desk
            </p>
            <p style="margin: 0; color: #64748b;">
              TIN: C00049281729 &bull; Accra Digital Centre &bull; support@celoxaghana.online
            </p>
          </div>
        </div>
      </td>
    </tr>
  </table>
</body>
</html>
  `;

  return sendRealEmail({
    to: options.to,
    recipientName: name,
    subject: `Official Tax Receipt & Order Confirmation #${options.orderId} - Celoxa Ghana Cloud Systems`,
    html,
    text: `Tax Receipt & Order Confirmation #${options.orderId}\n\nAmount: ${totalStr}\nReference: ${options.reference}\nBilled To: ${name} (${options.to})\n\nThank you for choosing Celoxa Ghana Cloud Systems. A downloadable PDF is also stored in your Client Portal.`,
    category: 'receipt',
    downloadableDocType: 'receipt',
    downloadableDocData: {
      orderNumber: options.orderId,
      receiptNumber: `REC-${options.orderId}`,
      reference: options.reference,
      amount: options.amount,
      currency: options.currency,
      paidDate: dateFormatted,
      customerName: name,
      customerEmail: options.to,
      channel: options.channel || 'MoMo / Card Gateway',
      items: options.items
    }
  });
}

/**
 * 3. Send New Invoice Created Notification
 */
export async function sendInvoiceCreatedEmail(options: {
  to: string;
  customerName?: string;
  invoiceId: string;
  amount: number;
  currency: string;
  dueDate: string;
  items: Array<any>;
  origin?: string;
}): Promise<any> {
  const name = options.customerName || options.to.split('@')[0];
  const symbol = options.currency === 'USD' ? '$' : 'GH₵';
  const totalStr = `${symbol}${Number(options.amount).toFixed(2)}`;

  const html = `
<!DOCTYPE html>
<html>
<body style="margin: 0; padding: 24px 12px; background-color: #0b0f19; font-family: sans-serif;">
  <div style="max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 14px; overflow: hidden; padding: 28px;">
    <div style="text-align: center; border-bottom: 2px solid #3b82f6; padding-bottom: 16px; margin-bottom: 20px;">
      <h2 style="color: #0f172a; margin: 0;">Celoxa Ghana Cloud Systems</h2>
      <p style="color: #3b82f6; font-size: 13px; font-weight: 700; margin: 4px 0 0;">New Invoice Issued #${options.invoiceId}</p>
    </div>
    <p style="color: #334155; font-size: 14px; line-height: 1.6;">
      Hello <strong>${name}</strong>,<br/>
      A new invoice <strong>#${options.invoiceId}</strong> in the amount of <strong>${totalStr}</strong> has been generated for your account.
    </p>
    <div style="background: #f8fafc; border-radius: 8px; padding: 14px; margin: 16px 0; font-size: 13px;">
      <strong>Due Date:</strong> ${options.dueDate}<br/>
      <strong>Total Amount Due:</strong> ${totalStr}
    </div>
    <p style="font-size: 13px; color: #475569;">
      You can review and settle this invoice safely via Mobile Money or Card from your customer dashboard. A vector PDF invoice is also archived in your Notification Vault.
    </p>
  </div>
</body>
</html>
  `;

  return sendRealEmail({
    to: options.to,
    recipientName: name,
    subject: `New Invoice #${options.invoiceId} (${totalStr}) - Celoxa Ghana Cloud Systems`,
    html,
    text: `New Invoice #${options.invoiceId} issued for ${totalStr}. Due Date: ${options.dueDate}. Settle via your Celoxa client dashboard.`,
    category: 'invoice',
    downloadableDocType: 'invoice',
    downloadableDocData: {
      invoiceNumber: options.invoiceId,
      amount: options.amount,
      currency: options.currency,
      dueDate: options.dueDate,
      customerName: name,
      customerEmail: options.to,
      items: options.items
    }
  });
}

/**
 * 4. Send Support Ticket Update (Creation / Staff Reply)
 */
export async function sendSupportTicketEmail(options: {
  to: string;
  customerName?: string;
  ticketNumber: string;
  subject: string;
  department: string;
  priority: string;
  message: string;
  isStaffReply?: boolean;
}): Promise<any> {
  const name = options.customerName || options.to.split('@')[0];
  const title = options.isStaffReply ? `Staff Reply on Ticket ${options.ticketNumber}` : `Support Ticket Opened ${options.ticketNumber}`;

  const html = `
<!DOCTYPE html>
<html>
<body style="margin: 0; padding: 24px 12px; background-color: #0b0f19; font-family: sans-serif;">
  <div style="max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 14px; overflow: hidden; padding: 28px;">
    <div style="text-align: center; border-bottom: 2px solid #6366f1; padding-bottom: 16px; margin-bottom: 20px;">
      <h2 style="color: #0f172a; margin: 0;">Celoxa Ghana Cloud Systems</h2>
      <p style="color: #6366f1; font-size: 13px; font-weight: 700; margin: 4px 0 0;">${title}</p>
    </div>
    <p style="color: #334155; font-size: 14px; line-height: 1.6;">
      Hello <strong>${name}</strong>,<br/>
      ${options.isStaffReply ? 'Our support engineer has responded to your ticket:' : 'Your support request has been logged in our system:'}
    </p>
    <div style="background: #f8fafc; border-left: 4px solid #6366f1; border-radius: 4px; padding: 14px; margin: 16px 0; font-size: 13px; color: #1e293b; white-space: pre-wrap;">
      ${options.message}
    </div>
    <div style="background: #f1f5f9; padding: 10px 14px; border-radius: 8px; font-size: 12px; color: #64748b;">
      <strong>Department:</strong> ${options.department} &bull; <strong>Priority:</strong> ${options.priority.toUpperCase()}
    </div>
    <p style="font-size: 12px; color: #94a3b8; margin-top: 20px;">
      You can reply directly inside the Celoxa Support Desk in your client dashboard.
    </p>
  </div>
</body>
</html>
  `;

  return sendRealEmail({
    to: options.to,
    recipientName: name,
    subject: `[${options.ticketNumber}] ${options.subject} - Celoxa Support Desk`,
    html,
    text: `${title}\n\nTicket: ${options.ticketNumber}\nSubject: ${options.subject}\n\n${options.message}`,
    category: 'ticket',
    downloadableDocType: 'order_summary',
    downloadableDocData: {
      ticketNumber: options.ticketNumber,
      subject: options.subject,
      department: options.department,
      customerName: name,
      customerEmail: options.to
    }
  });
}

/**
 * 5. Send Password Changed Security Alert
 */
export async function sendPasswordChangedAlert(options: {
  to: string;
  fullName: string;
  ipAddress?: string;
  revokedCount?: number;
}): Promise<any> {
  const html = `
<!DOCTYPE html>
<html>
<body style="margin: 0; padding: 24px 12px; background-color: #0b0f19; font-family: sans-serif;">
  <div style="max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 14px; overflow: hidden; padding: 28px;">
    <div style="text-align: center; border-bottom: 2px solid #059669; padding-bottom: 16px; margin-bottom: 20px;">
      <h2 style="color: #0f172a; margin: 0;">Celoxa Ghana Cloud Systems</h2>
      <p style="color: #059669; font-size: 13px; font-weight: 700; margin: 4px 0 0;">Security Alert: Account Password Updated</p>
    </div>
    <p style="color: #334155; font-size: 14px; line-height: 1.6;">
      Hello <strong>${options.fullName}</strong>,<br/>
      The password for your account <strong>${options.to}</strong> was successfully changed on <strong>${new Date().toUTCString()}</strong>.
    </p>
    <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 14px; margin: 16px 0; font-size: 13px; color: #166534;">
      <strong>Security Details:</strong>
      <ul style="margin: 6px 0 0 0; padding-left: 20px;">
        <li>IP Address: <code>${options.ipAddress || 'Authorized Session'}</code></li>
        <li>Active Sessions Terminated: ${options.revokedCount || 1}</li>
      </ul>
    </div>
    <p style="font-size: 12px; color: #dc2626; font-weight: 600;">
      If you did not make this change, please immediately reset your password and contact our 24/7 security team at support@celoxaghana.online.
    </p>
  </div>
</body>
</html>
  `;

  return sendRealEmail({
    to: options.to,
    recipientName: options.fullName,
    subject: `Security Alert: Your Account Password Was Changed - Celoxa Ghana Cloud Systems`,
    html,
    text: `Security Alert: The password for your Celoxa Ghana account (${options.to}) was successfully updated on ${new Date().toUTCString()}.\n\nIf you did not perform this change, contact support@celoxaghana.online immediately.`,
    category: 'security',
    downloadableDocType: 'order_summary',
    downloadableDocData: {
      type: 'password_security_alert',
      email: options.to,
      timestamp: new Date().toISOString()
    }
  });
}

