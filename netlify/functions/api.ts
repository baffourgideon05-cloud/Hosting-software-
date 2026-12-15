import nodemailer from 'nodemailer';
import { batchCheckAvailability, lookupDomainAuthoritative, checkDomainFastAvailability } from '../../src/server/domainService';
import { 
  generateProceduralDomainSuggestions, 
  generateProceduralDomainAppraisal 
} from '../../src/server/geminiResilienceService';
import { domainNameApiService } from '../../src/server/domainNameApiService';
import { cPanelService } from '../../src/server/cPanelService';

// Brevo SMTP Credentials (read from environment variables)
const BREVO_ENV_KEY = (process.env.BREVO_API_KEY || '').trim();
const SMTP_ENV_PASS = (process.env.SMTP_PASS || BREVO_ENV_KEY || '').trim();

export const STACKED_BREVO_CONFIG = {
  provider: 'brevo_smtp',
  host: process.env.SMTP_HOST || 'smtp-relay.brevo.com',
  port: parseInt(process.env.SMTP_PORT || '587', 10),
  secure: false,
  user: process.env.SMTP_USER || '',
  pass: SMTP_ENV_PASS,
  brevoApiKey: BREVO_ENV_KEY,
  fromName: process.env.SMTP_FROM_NAME || 'Celoxa Ghana Cloud Systems',
  fromEmail: process.env.SMTP_FROM_EMAIL || 'admin@celoxaghana.online',
  replyTo: process.env.SMTP_REPLY_TO || 'admin@celoxaghana.online',
  isConfigured: Boolean(SMTP_ENV_PASS && (process.env.SMTP_USER || '')),
};

let pooledTransporter: nodemailer.Transporter | null = null;

function getTransporter() {
  if (!pooledTransporter) {
    pooledTransporter = nodemailer.createTransport({
      host: STACKED_BREVO_CONFIG.host,
      port: STACKED_BREVO_CONFIG.port,
      secure: STACKED_BREVO_CONFIG.secure,
      auth: {
        user: STACKED_BREVO_CONFIG.user,
        pass: STACKED_BREVO_CONFIG.pass,
      },
      tls: {
        rejectUnauthorized: false,
      },
    });
  }
  return pooledTransporter;
}

interface NetlifyEvent {
  path: string;
  httpMethod: string;
  headers: Record<string, string>;
  body: string | null;
  queryStringParameters?: Record<string, string>;
}

export const handler = async (event: NetlifyEvent) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-csrf-token, x-xsrf-token',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Content-Type': 'application/json',
  };

  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: corsHeaders,
      body: JSON.stringify({ ok: true }),
    };
  }

  // Normalize path
  let path = event.path || '';
  // Remove /.netlify/functions/api or /api prefix
  path = path.replace(/^\/\.netlify\/functions\/api/, '').replace(/^\/api/, '');
  if (!path.startsWith('/')) path = '/' + path;

  try {
    // 1. Health check
    if (path === '/health') {
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({ 
          status: 'ok', 
          runtime: 'netlify-serverless', 
          emailGateway: 'Brevo SMTP Relay Stacked',
          timestamp: new Date().toISOString() 
        }),
      };
    }

    // 2. Brand info
    if (path === '/brand/info') {
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          brandName: 'ApexDomain Enterprise',
          parentCompany: 'Celoxa Technology Group Ltd',
          officialDomain: 'celoxaghana.online',
          ianaId: '9942',
          dnsCluster: 'Celoxa Anycast DNS Global',
        }),
      };
    }

    // -------------------------------------------------------------
    // BREVO EMAIL DISPATCH & CONFIGURATION ENDPOINTS (NETLIFY SERVERLESS)
    // -------------------------------------------------------------

    // 3. Email Config: GET /email/config
    if (path === '/email/config') {
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          success: true,
          config: {
            provider: STACKED_BREVO_CONFIG.provider,
            brevoSenderName: STACKED_BREVO_CONFIG.fromName,
            brevoSenderEmail: STACKED_BREVO_CONFIG.fromEmail,
            host: STACKED_BREVO_CONFIG.host,
            port: STACKED_BREVO_CONFIG.port,
            secure: STACKED_BREVO_CONFIG.secure,
            user: STACKED_BREVO_CONFIG.user,
            fromName: STACKED_BREVO_CONFIG.fromName,
            fromEmail: STACKED_BREVO_CONFIG.fromEmail,
            replyTo: STACKED_BREVO_CONFIG.replyTo,
            isConfigured: STACKED_BREVO_CONFIG.isConfigured,
            hasPassword: Boolean(STACKED_BREVO_CONFIG.pass),
            hasBrevoApiKey: Boolean(STACKED_BREVO_CONFIG.brevoApiKey),
            maskedBrevoApiKey: STACKED_BREVO_CONFIG.brevoApiKey
              ? `${STACKED_BREVO_CONFIG.brevoApiKey.slice(0, 6)}••••••••${STACKED_BREVO_CONFIG.brevoApiKey.slice(-4)}`
              : '',
          },
        }),
      };
    }

    // 4. Send Real Email: POST /email/send
    if (path === '/email/send' && event.httpMethod === 'POST') {
      let body: any = {};
      try {
        body = event.body ? JSON.parse(event.body) : {};
      } catch {
        body = {};
      }

      const { to, recipientName, subject, html, text, fromName, fromEmail, replyTo } = body;
      if (!to || !subject || !html) {
        return {
          statusCode: 400,
          headers: corsHeaders,
          body: JSON.stringify({ error: 'Missing required parameters: "to", "subject", and "html" are required.' }),
        };
      }

      if (!STACKED_BREVO_CONFIG.pass || !STACKED_BREVO_CONFIG.user) {
        return {
          statusCode: 503,
          headers: corsHeaders,
          body: JSON.stringify({ error: 'SMTP/Brevo environment variables (SMTP_USER, SMTP_PASS/BREVO_API_KEY) are not configured.' }),
        };
      }

      const transporter = getTransporter();
      const senderFrom = `"${fromName || STACKED_BREVO_CONFIG.fromName}" <${fromEmail || STACKED_BREVO_CONFIG.fromEmail}>`;
      const plainText = text || html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

      const sendInfo = await transporter.sendMail({
        from: senderFrom,
        to: String(to).trim(),
        replyTo: replyTo || STACKED_BREVO_CONFIG.replyTo,
        subject: String(subject).trim(),
        html: String(html),
        text: plainText,
      });

      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          success: true,
          deliveryMethod: 'smtp',
          providerUsed: 'Brevo SMTP Relay (Port 587)',
          messageId: sendInfo.messageId,
          message: `Delivered via Brevo SMTP relay to ${to}.`,
        }),
      };
    }

    // 5. Test Brevo SMTP Connection: POST /email/test-connection
    if (path === '/email/test-connection' && event.httpMethod === 'POST') {
      let body: any = {};
      try {
        body = event.body ? JSON.parse(event.body) : {};
      } catch {
        body = {};
      }

      const testRecipient = String(body.testRecipient || 'baffourgideon05@gmail.com').trim();
      const transporter = getTransporter();

      const testHtml = `
        <div style="font-family: Arial, sans-serif; padding: 24px; background: #0f172a; color: #f8fafc; border-radius: 12px; max-width: 600px; margin: 0 auto; border: 1px solid #334155;">
          <div style="background: linear-gradient(135deg, #4f46e5, #06b6d4); padding: 16px 20px; border-radius: 8px; margin-bottom: 20px; text-align: center;">
            <h1 style="margin: 0; font-size: 20px; color: #ffffff;">Brevo SMTP Relay Connected!</h1>
            <p style="margin: 4px 0 0 0; font-size: 13px; color: #e0e7ff;">Celoxa Ghana Cloud Systems • Netlify Live Gateway</p>
          </div>
          <p style="font-size: 14px; line-height: 1.6; color: #cbd5e1;">
            Congratulations! Your <strong>Brevo SMTP System</strong> is permanently stacked and delivering live messages directly to customer inboxes.
          </p>
          <div style="background: #1e293b; padding: 14px; border-radius: 8px; font-family: monospace; font-size: 12px; margin: 16px 0; color: #38bdf8; border-left: 4px solid #06b6d4;">
            <strong>Provider:</strong> Brevo SMTP Relay (${STACKED_BREVO_CONFIG.host}:${STACKED_BREVO_CONFIG.port})<br/>
            <strong>SMTP Login:</strong> ${STACKED_BREVO_CONFIG.user}<br/>
            <strong>Sender Identity:</strong> ${STACKED_BREVO_CONFIG.fromName} &lt;${STACKED_BREVO_CONFIG.fromEmail}&gt;<br/>
            <strong>Target Recipient:</strong> ${testRecipient}<br/>
            <strong>Verified At:</strong> ${new Date().toISOString()}
          </div>
          <p style="font-size: 12px; color: #64748b; margin-top: 20px; text-align: center;">
            This is an automated gateway verification from Celoxa Cloud & ApexDomain.
          </p>
        </div>
      `;

      const sendInfo = await transporter.sendMail({
        from: `"${STACKED_BREVO_CONFIG.fromName}" <${STACKED_BREVO_CONFIG.fromEmail}>`,
        to: testRecipient,
        subject: `[Brevo Live SMTP Test] Celoxa Gateway Verification - ${new Date().toLocaleTimeString()}`,
        html: testHtml,
        text: `Brevo SMTP Relay (${STACKED_BREVO_CONFIG.host}:${STACKED_BREVO_CONFIG.port}) authenticated and live test delivered to ${testRecipient}!`,
      });

      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          success: true,
          message: `Brevo SMTP Relay (${STACKED_BREVO_CONFIG.host}:${STACKED_BREVO_CONFIG.port}) authenticated and live test message delivered to ${testRecipient}! (Message ID: ${sendInfo.messageId})`,
          provider: 'Brevo SMTP Relay (Port 587)',
        }),
      };
    }

    // -------------------------------------------------------------
    // DOMAIN & AI DOMAIN BRAIN ENDPOINTS (NETLIFY SERVERLESS)
    // -------------------------------------------------------------

    // 6. Single domain check: GET/POST /domains/check or /domains/check-availability
    if (path === '/domains/check' || path === '/domains/check-availability') {
      let domain = event.queryStringParameters?.domain || '';
      if (!domain && event.body) {
        try {
          const parsed = JSON.parse(event.body);
          domain = parsed.domain || '';
        } catch {}
      }

      if (!domain) {
        return {
          statusCode: 400,
          headers: corsHeaders,
          body: JSON.stringify({ error: 'Domain parameter is required' }),
        };
      }

      const fastCheck = await checkDomainFastAvailability(domain);
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          domain: fastCheck.domain.toLowerCase(),
          isAvailable: fastCheck.isAvailable,
          unableToVerify: Boolean(fastCheck.unableToVerify),
          isBrandRegistered: fastCheck.isBrandRegistered,
          brandRegistrar: fastCheck.brandRegistrar,
          brandAccountEmail: fastCheck.ownerEmail,
          registrar: fastCheck.registrar,
          status: fastCheck.status,
          nameservers: fastCheck.nameservers,
          authoritativeSource: fastCheck.authoritativeSource || 'LIVE_RDAP_WHOIS_DNS',
          creationDate: fastCheck.creationDate,
          expirationDate: fastCheck.expirationDate,
        }),
      };
    }

    // 7. Batch domain availability check: POST /domains/batch-check
    if (path === '/domains/batch-check' && event.httpMethod === 'POST') {
      let body: any = {};
      try {
        body = event.body ? JSON.parse(event.body) : {};
      } catch {
        body = {};
      }

      const domains: string[] = Array.isArray(body.domains) ? body.domains : [];
      const results = await batchCheckAvailability(domains);

      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          success: true,
          count: results.length,
          results,
        }),
      };
    }

    // 8. Authoritative WHOIS: GET /whois/:domain
    if (path.startsWith('/whois/')) {
      const domain = decodeURIComponent(path.replace('/whois/', '').trim());
      if (!domain) {
        return {
          statusCode: 400,
          headers: corsHeaders,
          body: JSON.stringify({ error: 'Domain parameter required' }),
        };
      }

      const whois = await lookupDomainAuthoritative(domain);
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({ success: true, whois }),
      };
    }

    // 9. AI Domain Brain Suggestions: POST /domains/ai-generate
    if (path === '/domains/ai-generate' && event.httpMethod === 'POST') {
      let body: any = {};
      try {
        body = event.body ? JSON.parse(event.body) : {};
      } catch {
        body = {};
      }

      const keyword = String(body.keyword || 'brand').trim();
      const category = String(body.category || 'Tech & AI');
      const style = String(body.style || 'Creative');
      const count = typeof body.count === 'number' ? body.count : 8;

      const suggestions = generateProceduralDomainSuggestions(keyword, category, style, count);
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({ suggestions, source: 'ai_domain_brain' }),
      };
    }

    // 10. AI Domain Brain Appraisal: POST /domains/appraise
    if (path === '/domains/appraise' && event.httpMethod === 'POST') {
      let body: any = {};
      try {
        body = event.body ? JSON.parse(event.body) : {};
      } catch {
        body = {};
      }

      const domain = String(body.domain || 'example.com').trim();
      const appraisal = generateProceduralDomainAppraisal(domain);
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({ appraisal, source: 'ai_domain_brain' }),
      };
    }

    // -------------------------------------------------------------
    // DOMAINNAMEAPI RESELLER GATEWAY & PROVISIONING ENDPOINTS
    // -------------------------------------------------------------

    // 11. DomainNameAPI Status & Configuration
    if (path === '/domains/registrar-api/status') {
      const config = domainNameApiService.getConfig();
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          success: true,
          isConfigured: domainNameApiService.isConfigured(),
          config,
        }),
      };
    }

    if (path === '/domains/registrar-api/config' && event.httpMethod === 'POST') {
      let body: any = {};
      try { body = event.body ? JSON.parse(event.body) : {}; } catch {}
      const updated = domainNameApiService.updateConfig(body);
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({ success: true, message: 'DomainNameAPI configuration updated', config: updated }),
      };
    }

    if (path === '/domains/registrar-api/test' && event.httpMethod === 'POST') {
      const status = await domainNameApiService.testConnection();
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify(status),
      };
    }

    if (path === '/domains/registrar-api/check' && event.httpMethod === 'POST') {
      let body: any = {};
      try { body = event.body ? JSON.parse(event.body) : {}; } catch {}
      const domain = String(body.domain || '').trim();
      if (!domain) {
        return {
          statusCode: 400,
          headers: corsHeaders,
          body: JSON.stringify({ error: 'Domain is required' }),
        };
      }
      const result = await domainNameApiService.checkSingleDomain(domain);
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({ success: true, result }),
      };
    }

    if (path === '/domains/registrar-api/register' && event.httpMethod === 'POST') {
      let body: any = {};
      try { body = event.body ? JSON.parse(event.body) : {}; } catch {}
      const result = await domainNameApiService.registerDomain(body);
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify(result),
      };
    }

    if (path === '/domains/registrar-api/nameservers' && event.httpMethod === 'POST') {
      let body: any = {};
      try { body = event.body ? JSON.parse(event.body) : {}; } catch {}
      const result = await domainNameApiService.modifyNameservers(body.domain || '', body.nameservers || []);
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify(result),
      };
    }

    if (path === '/domains/registrar-api/tlds') {
      const tlds = domainNameApiService.getTldPricing();
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({ success: true, count: tlds.length, tlds }),
      };
    }

    if (path === '/domains/registrar-api/balance') {
      const accountStatus = await domainNameApiService.testConnection();
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          success: accountStatus.success,
          balance: accountStatus.balance,
          currency: accountStatus.currency,
          environment: accountStatus.environment,
          resellerId: accountStatus.resellerId,
        }),
      };
    }

    // -------------------------------------------------------------
    // PAYSTACK PAYMENT & WALLET ENDPOINTS (NETLIFY SERVERLESS)
    // -------------------------------------------------------------
    const PAYSTACK_SECRET = (process.env.PAYSTACK_SECRET_KEY || '').replace(/[\u200B-\u200F\u202A-\u202E\uFEFF\s]/g, '');
    const PAYSTACK_PUBLIC = (process.env.PAYSTACK_PUBLIC_KEY || '').replace(/[\u200B-\u200F\u202A-\u202E\uFEFF\s]/g, '');

    if (path === '/payments/paystack/config') {
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          success: true,
          config: {
            enabled: Boolean(PAYSTACK_SECRET && PAYSTACK_PUBLIC),
            environment: PAYSTACK_SECRET.startsWith('sk_live_') ? 'live' : 'test',
            publicKey: PAYSTACK_PUBLIC,
            isSecretKeyConfigured: Boolean(PAYSTACK_SECRET),
            merchantName: 'Celoxa Ghana / ApexDomain Enterprise (Live Paystack)',
            currencyPreference: 'GHS',
            allowedChannels: ['card', 'mobile_money', 'bank_transfer', 'ussd'],
            healthStatus: (PAYSTACK_SECRET && PAYSTACK_PUBLIC) ? 'healthy' : 'unconfigured',
          },
        }),
      };
    }

    if (path === '/payments/paystack/initialize' && event.httpMethod === 'POST') {
      let body: any = {};
      try { body = event.body ? JSON.parse(event.body) : {}; } catch {}
      const cleanEmail = String(body.email || 'customer@celoxaghana.online').trim().toLowerCase();
      const safeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ? cleanEmail : 'customer@celoxaghana.online';
      const numericAmount = Number(body.amount);
      const cleanCurrency = String(body.currency || 'GHS').toUpperCase();

      if (!Number.isFinite(numericAmount) || numericAmount < 1) {
        return {
          statusCode: 400,
          headers: corsHeaders,
          body: JSON.stringify({ success: false, error: `Minimum payment amount is 1.00 ${cleanCurrency}.` }),
        };
      }

      if (!PAYSTACK_SECRET) {
        return {
          statusCode: 503,
          headers: corsHeaders,
          body: JSON.stringify({ success: false, error: 'Paystack secret key environment variable (PAYSTACK_SECRET_KEY) is not configured.' }),
        };
      }

      const reference = body.reference || `PSTK-WAL-${Date.now()}`;
      const paystackRes = await fetch('https://api.paystack.co/transaction/initialize', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${PAYSTACK_SECRET}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: safeEmail,
          amount: Math.round(numericAmount * 100),
          currency: cleanCurrency,
          reference,
          metadata: body.metadata || {},
          callback_url: body.callbackUrl || undefined,
          channels: body.channels || ['card', 'mobile_money', 'bank_transfer', 'ussd'],
        }),
      });
      const paystackData = await paystackRes.json();
      if (paystackRes.ok && paystackData.status) {
        return {
          statusCode: 200,
          headers: corsHeaders,
          body: JSON.stringify({
            success: true,
            authorization_url: paystackData.data.authorization_url,
            access_code: paystackData.data.access_code,
            reference: paystackData.data.reference || reference,
            publicKey: PAYSTACK_PUBLIC,
            amountSubunits: Math.round(numericAmount * 100),
            currency: cleanCurrency,
          }),
        };
      }
      return {
        statusCode: 400,
        headers: corsHeaders,
        body: JSON.stringify({ success: false, error: paystackData.message || 'Paystack initialization failed.' }),
      };
    }

    if (path.startsWith('/payments/paystack/verify/')) {
      const ref = decodeURIComponent(path.replace('/payments/paystack/verify/', '').trim());
      const paystackRes = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(ref)}`, {
        headers: { Authorization: `Bearer ${PAYSTACK_SECRET}` },
      });
      const data = await paystackRes.json();
      const verified = Boolean(paystackRes.ok && data.status && data.data?.status === 'success');
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          success: Boolean(paystackRes.ok && data.status),
          verified,
          status: data.data?.status || 'failed',
          amount: (data.data?.amount || 0) / 100,
          currency: data.data?.currency || 'GHS',
          channel: data.data?.channel || 'paystack',
          reference: data.data?.reference || ref,
          error: verified ? undefined : (data.message || 'Transaction not successful'),
        }),
      };
    }

    if (path === '/payments/wallet/ledger' && event.httpMethod === 'GET') {
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({ success: true, records: [] }),
      };
    }

    if (path === '/payments/verify-and-fulfill' && event.httpMethod === 'POST') {
      let body: any = {};
      try { body = event.body ? JSON.parse(event.body) : {}; } catch {}
      const ref = String(body.reference || '').trim();
      const expectedAmount = Number(body.expectedAmount || 0);
      if (!ref) {
        return {
          statusCode: 400,
          headers: corsHeaders,
          body: JSON.stringify({ success: false, verified: false, message: 'Transaction reference is required.' }),
        };
      }
      const paystackRes = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(ref)}`, {
        headers: { Authorization: `Bearer ${PAYSTACK_SECRET}` },
      });
      const data = await paystackRes.json();
      if (!paystackRes.ok || !data.status || !data.data || data.data.status !== 'success') {
        return {
          statusCode: 400,
          headers: corsHeaders,
          body: JSON.stringify({
            success: false,
            verified: false,
            message: data?.message || `Transaction status is ${data?.data?.status || 'unverified'}.`,
          }),
        };
      }
      const paidUnits = (data.data.amount || 0) / 100;
      if (paidUnits < expectedAmount * 0.99) {
        return {
          statusCode: 400,
          headers: corsHeaders,
          body: JSON.stringify({
            success: false,
            verified: false,
            message: `Payment amount insufficient: expected ${expectedAmount}, received ${paidUnits}.`,
          }),
        };
      }
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          success: true,
          verified: true,
          message: 'Payment verified and fulfilled successfully.',
          record: {
            reference: data.data.reference,
            paidAmount: paidUnits,
            currency: data.data.currency,
            channel: data.data.channel,
          },
        }),
      };
    }

    // -------------------------------------------------------------
    // AUTHENTIC WHM & CPANEL API ENDPOINTS (NETLIFY SERVERLESS)
    // -------------------------------------------------------------
    if (path === '/whm/public-config') {
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({ success: true, ...cPanelService.getPublicConfig() }),
      };
    }

    if (path === '/whm/servers' && event.httpMethod === 'GET') {
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          success: true,
          isConfigured: cPanelService.isConfigured(),
          servers: cPanelService.getServers(),
        }),
      };
    }

    if (path === '/whm/save-server' && event.httpMethod === 'POST') {
      let body: any = {};
      try { body = event.body ? JSON.parse(event.body) : {}; } catch {}
      const result = cPanelService.saveServer(body);
      return {
        statusCode: result.success ? 200 : 400,
        headers: corsHeaders,
        body: JSON.stringify(result),
      };
    }

    if (path.startsWith('/whm/servers/') && event.httpMethod === 'DELETE') {
      const serverId = decodeURIComponent(path.replace('/whm/servers/', '').trim());
      const deleted = cPanelService.deleteServer(serverId);
      return {
        statusCode: deleted ? 200 : 404,
        headers: corsHeaders,
        body: JSON.stringify({ success: deleted }),
      };
    }

    if (path === '/whm/test-connection' && event.httpMethod === 'POST') {
      let body: any = {};
      try { body = event.body ? JSON.parse(event.body) : {}; } catch {}
      const result = await cPanelService.testConnection(body);
      return {
        statusCode: result.success ? 200 : 400,
        headers: corsHeaders,
        body: JSON.stringify(result),
      };
    }

    if (path === '/whm/listaccts' && event.httpMethod === 'POST') {
      let body: any = {};
      try { body = event.body ? JSON.parse(event.body) : {}; } catch {}
      const result = await cPanelService.listAccounts(body.search, body.serverId);
      return {
        statusCode: result.success ? 200 : 400,
        headers: corsHeaders,
        body: JSON.stringify(result),
      };
    }

    if (path === '/whm/listpkgs' && event.httpMethod === 'POST') {
      let body: any = {};
      try { body = event.body ? JSON.parse(event.body) : {}; } catch {}
      const result = await cPanelService.listPackages(body.serverId);
      return {
        statusCode: result.success ? 200 : 400,
        headers: corsHeaders,
        body: JSON.stringify(result),
      };
    }

    if (path === '/whm/accountsummary' && event.httpMethod === 'POST') {
      let body: any = {};
      try { body = event.body ? JSON.parse(event.body) : {}; } catch {}
      const result = await cPanelService.getAccountSummary(body.cpanelUser || body.user || '', body.serverId);
      return {
        statusCode: result.success ? 200 : 400,
        headers: corsHeaders,
        body: JSON.stringify(result),
      };
    }

    if (path === '/whm/create-user-session' && event.httpMethod === 'POST') {
      let body: any = {};
      try { body = event.body ? JSON.parse(event.body) : {}; } catch {}
      const service = body.service === 'webmaild' || body.service === 'whostmgrd' ? body.service : 'cpaneld';
      const result = await cPanelService.createUserSession({
        user: String(body.cpanelUser || body.user || body.username || '').trim(),
        service,
        app: body.app ? String(body.app).trim() : undefined,
        serverId: body.serverId ? String(body.serverId).trim() : undefined,
      });
      return {
        statusCode: result.success ? 200 : 400,
        headers: corsHeaders,
        body: JSON.stringify(result),
      };
    }

    if (path === '/whm/createacct' && event.httpMethod === 'POST') {
      let body: any = {};
      try { body = event.body ? JSON.parse(event.body) : {}; } catch {}
      const result = await cPanelService.createAccount(body);
      return {
        statusCode: result.success ? 200 : 400,
        headers: corsHeaders,
        body: JSON.stringify(result),
      };
    }

    if (path === '/whm/suspendacct' && event.httpMethod === 'POST') {
      let body: any = {};
      try { body = event.body ? JSON.parse(event.body) : {}; } catch {}
      const result = await cPanelService.suspendAccount(body.user, body.reason, body.serverId);
      return {
        statusCode: result.success ? 200 : 400,
        headers: corsHeaders,
        body: JSON.stringify(result),
      };
    }

    if (path === '/whm/unsuspendacct' && event.httpMethod === 'POST') {
      let body: any = {};
      try { body = event.body ? JSON.parse(event.body) : {}; } catch {}
      const result = await cPanelService.unsuspendAccount(body.user, body.serverId);
      return {
        statusCode: result.success ? 200 : 400,
        headers: corsHeaders,
        body: JSON.stringify(result),
      };
    }

    if (path === '/whm/changepackage' && event.httpMethod === 'POST') {
      let body: any = {};
      try { body = event.body ? JSON.parse(event.body) : {}; } catch {}
      const result = await cPanelService.changePackage(body.user, body.pkg, body.serverId);
      return {
        statusCode: result.success ? 200 : 400,
        headers: corsHeaders,
        body: JSON.stringify(result),
      };
    }

    if (path === '/whm/passwd' && event.httpMethod === 'POST') {
      let body: any = {};
      try { body = event.body ? JSON.parse(event.body) : {}; } catch {}
      const result = await cPanelService.changePassword(body.cpanelUser || body.user, body.newPassword || body.password, body.serverId);
      return {
        statusCode: result.success ? 200 : 400,
        headers: corsHeaders,
        body: JSON.stringify(result),
      };
    }

    if (path === '/whm/terminateacct' && event.httpMethod === 'POST') {
      let body: any = {};
      try { body = event.body ? JSON.parse(event.body) : {}; } catch {}
      const result = await cPanelService.terminateAccount(body.user, body.keepdns || 0, body.serverId);
      return {
        statusCode: result.success ? 200 : 400,
        headers: corsHeaders,
        body: JSON.stringify(result),
      };
    }

    if (path === '/cpanel/uapi' && event.httpMethod === 'POST') {
      let body: any = {};
      try { body = event.body ? JSON.parse(event.body) : {}; } catch {}
      const result = await cPanelService.executeUapi(body.cpanelUser || body.user || '', body.module, body.func, body.params || {}, body.serverId);
      return {
        statusCode: result.success ? 200 : 400,
        headers: corsHeaders,
        body: JSON.stringify(result),
      };
    }

    // Default 404 for unknown endpoints
    return {
      statusCode: 404,
      headers: corsHeaders,
      body: JSON.stringify({ error: 'API route not found', requestedPath: path }),
    };
  } catch (error: any) {
    console.error('Netlify function error:', error);
    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({
        error: 'Internal serverless execution error',
        message: error?.message || 'Unknown error',
      }),
    };
  }
};
