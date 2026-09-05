import nodemailer from 'nodemailer';
import fs from 'fs';
import path from 'path';

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  fromName: string;
  fromEmail: string;
  replyTo?: string;
  provider?: 'gmail' | 'brevo' | 'sendgrid' | 'mailgun' | 'cpanel' | 'custom';
  isConfigured: boolean;
}

export interface EmailDispatchLog {
  id: string;
  to: string;
  subject: string;
  category: string;
  status: 'delivered' | 'failed' | 'simulated_fallback';
  timestamp: string;
  messageId?: string;
  error?: string;
  previewUrl?: string;
}

const CONFIG_FILE_PATH = path.join(process.cwd(), '.server_email_config.json');
const LOGS_FILE_PATH = path.join(process.cwd(), '.server_email_logs.json');

// Default initial SMTP configuration (prefilled with sensible defaults or env vars)
function loadInitialConfig(): SmtpConfig {
  try {
    if (fs.existsSync(CONFIG_FILE_PATH)) {
      const raw = fs.readFileSync(CONFIG_FILE_PATH, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (err) {
    console.error('Failed to load .server_email_config.json:', err);
  }

  // Fallback to environment variables or initial Gmail template
  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = parseInt(process.env.SMTP_PORT || '465', 10);
  const secure = process.env.SMTP_SECURE !== 'false';
  const user = process.env.SMTP_USER || 'baffourgideon05@gmail.com';
  const pass = process.env.SMTP_PASS || '';
  const fromName = process.env.SMTP_FROM_NAME || 'Celoxa Ghana Cloud & Domain Registry';
  const fromEmail = process.env.SMTP_FROM_EMAIL || 'baffourgideon05@gmail.com';

  return {
    host,
    port,
    secure,
    user,
    pass,
    fromName,
    fromEmail,
    replyTo: process.env.SMTP_REPLY_TO || 'baffourgideon05@gmail.com',
    provider: 'gmail',
    isConfigured: Boolean(process.env.SMTP_PASS || false),
  };
}

let activeConfig: SmtpConfig = loadInitialConfig();
let dispatchLogs: EmailDispatchLog[] = [];

// Load cached logs if available
try {
  if (fs.existsSync(LOGS_FILE_PATH)) {
    const raw = fs.readFileSync(LOGS_FILE_PATH, 'utf-8');
    dispatchLogs = JSON.parse(raw);
  }
} catch {
  dispatchLogs = [];
}

function saveConfig(config: SmtpConfig) {
  activeConfig = config;
  try {
    fs.writeFileSync(CONFIG_FILE_PATH, JSON.stringify(config, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to save .server_email_config.json:', err);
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

export function getEmailConfig(): Omit<SmtpConfig, 'pass'> & { hasPassword: boolean } {
  return {
    host: activeConfig.host,
    port: activeConfig.port,
    secure: activeConfig.secure,
    user: activeConfig.user,
    fromName: activeConfig.fromName,
    fromEmail: activeConfig.fromEmail,
    replyTo: activeConfig.replyTo,
    provider: activeConfig.provider || 'custom',
    isConfigured: Boolean(activeConfig.user && activeConfig.pass),
    hasPassword: Boolean(activeConfig.pass && activeConfig.pass.length > 0),
  };
}

export function updateEmailConfig(newConfig: Partial<SmtpConfig>): { success: boolean; config: any } {
  const updated: SmtpConfig = {
    ...activeConfig,
    ...newConfig,
    // Preserve existing password if not provided in update
    pass: (newConfig.pass !== undefined && newConfig.pass !== '') ? newConfig.pass : activeConfig.pass,
    isConfigured: Boolean(
      (newConfig.user || activeConfig.user) && 
      ((newConfig.pass !== undefined && newConfig.pass !== '') ? newConfig.pass : activeConfig.pass)
    ),
  };

  saveConfig(updated);
  return {
    success: true,
    config: getEmailConfig(),
  };
}

export function getEmailLogs(): EmailDispatchLog[] {
  return dispatchLogs;
}

// Create Nodemailer Transporter instance
function createTransporter(config: SmtpConfig) {
  if (!config.host || !config.user) {
    throw new Error('SMTP host and user must be configured to send real emails.');
  }

  const transportOptions: any = {
    host: config.host,
    port: config.port,
    secure: config.secure, // true for 465, false for other ports
    auth: {
      user: config.user,
      pass: config.pass,
    },
    tls: {
      // Do not fail on invalid certs for self-signed cPanel mail servers
      rejectUnauthorized: false,
    },
  };

  return nodemailer.createTransport(transportOptions);
}

export interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
  text?: string;
  fromName?: string;
  fromEmail?: string;
  replyTo?: string;
  category?: string;
}

export async function sendRealEmail(params: SendEmailParams): Promise<{
  success: boolean;
  messageId?: string;
  response?: string;
  previewUrl?: string;
  error?: string;
}> {
  const logId = `email-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const category = params.category || 'general';

  // Check if SMTP is configured with password
  if (!activeConfig.pass || !activeConfig.user || !activeConfig.host) {
    console.warn(`[EMAIL SERVER] Real SMTP password not yet saved. Email to <${params.to}> recorded.`);
    const log: EmailDispatchLog = {
      id: logId,
      to: params.to,
      subject: params.subject,
      category,
      status: 'simulated_fallback',
      timestamp: new Date().toISOString(),
      error: 'SMTP credentials not fully configured. Please configure your Gmail/cPanel/Brevo SMTP password in System Settings.',
    };
    appendLog(log);

    return {
      success: false,
      error: 'SMTP credentials not fully configured on server. Please enter your SMTP Password or Gmail App Password in Admin Email Settings to deliver directly to inboxes.',
    };
  }

  try {
    const transporter = createTransporter(activeConfig);

    const fromAddress = `"${params.fromName || activeConfig.fromName}" <${params.fromEmail || activeConfig.fromEmail}>`;
    const mailOptions = {
      from: fromAddress,
      to: params.to,
      replyTo: params.replyTo || activeConfig.replyTo || activeConfig.fromEmail,
      subject: params.subject,
      html: params.html,
      text: params.text || params.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    };

    const info = await transporter.sendMail(mailOptions);
    console.log(`[EMAIL SERVER] Real email sent to ${params.to}. MessageId: ${info.messageId}`);

    const log: EmailDispatchLog = {
      id: logId,
      to: params.to,
      subject: params.subject,
      category,
      status: 'delivered',
      timestamp: new Date().toISOString(),
      messageId: info.messageId,
    };
    appendLog(log);

    return {
      success: true,
      messageId: info.messageId,
      response: info.response,
    };
  } catch (err: any) {
    console.error(`[EMAIL SERVER] Error sending real email to ${params.to}:`, err);

    const log: EmailDispatchLog = {
      id: logId,
      to: params.to,
      subject: params.subject,
      category,
      status: 'failed',
      timestamp: new Date().toISOString(),
      error: err.message || 'SMTP delivery failure',
    };
    appendLog(log);

    return {
      success: false,
      error: err.message || 'Failed to dispatch email through SMTP gateway',
    };
  }
}

// Test SMTP Connection and optionally send a test email
export async function testSmtpConnection(testRecipient?: string): Promise<{
  success: boolean;
  message: string;
  details?: any;
}> {
  if (!activeConfig.host || !activeConfig.user || !activeConfig.pass) {
    return {
      success: false,
      message: 'SMTP Host, User, and Password are required to test connection.',
    };
  }

  try {
    const transporter = createTransporter(activeConfig);
    await transporter.verify();

    if (testRecipient && testRecipient.includes('@')) {
      const testResult = await sendRealEmail({
        to: testRecipient,
        subject: `[Celoxa Ghana] Test Email Delivery Confirmation – ${new Date().toLocaleTimeString()}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; background: #ffffff;">
            <div style="background: #0f172a; padding: 24px; text-align: center; color: #ffffff;">
              <h1 style="margin: 0; font-size: 20px; font-weight: bold; letter-spacing: 0.5px;">Celoxa Cloud Systems</h1>
              <p style="margin: 4px 0 0 0; font-size: 12px; color: #38bdf8;">Real SMTP Delivery Diagnostic</p>
            </div>
            <div style="padding: 24px; color: #334155; line-height: 1.6;">
              <h2 style="color: #0f172a; font-size: 16px; margin-top: 0;">🎉 SMTP Delivery Success!</h2>
              <p>This email confirms that your Celoxa Cloud email dispatch gateway is <strong>properly connected and delivering real emails</strong> directly to your inbox (<code>${testRecipient}</code>).</p>
              <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 16px 0; font-size: 13px;">
                <strong>SMTP Server:</strong> ${activeConfig.host}:${activeConfig.port}<br/>
                <strong>Sender:</strong> ${activeConfig.fromName} &lt;${activeConfig.fromEmail}&gt;<br/>
                <strong>Encryption:</strong> ${activeConfig.secure ? 'SSL/TLS (Port 465)' : 'STARTTLS (Port 587)'}<br/>
                <strong>Dispatched At:</strong> ${new Date().toUTCString()}
              </div>
              <p style="font-size: 12px; color: #64748b; margin-bottom: 0;">All automated customer emails (account creation, invoices, cPanel logins, support tickets, and admin broadcasts) will now be delivered via this active gateway.</p>
            </div>
            <div style="background: #f1f5f9; padding: 16px; text-align: center; font-size: 11px; color: #64748b;">
              &copy; ${new Date().getFullYear()} Celoxa Technology Group Ltd • Accra Digital Centre, Ghana
            </div>
          </div>
        `,
        category: 'test',
      });

      if (!testResult.success) {
        return {
          success: false,
          message: `SMTP Connected, but failed to deliver test email: ${testResult.error}`,
        };
      }

      return {
        success: true,
        message: `SMTP verified successfully! Real test email sent to ${testRecipient}. (MessageId: ${testResult.messageId})`,
      };
    }

    return {
      success: true,
      message: 'SMTP credentials verified successfully! The mail server is reachable and authenticated.',
    };
  } catch (err: any) {
    return {
      success: false,
      message: `SMTP Connection Failed: ${err.message || 'Unknown network/authentication error'}`,
    };
  }
}
