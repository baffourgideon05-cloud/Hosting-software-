import nodemailer from 'nodemailer';
import { batchCheckAvailability, lookupDomainAuthoritative, checkDomainFastAvailability } from '../../src/server/domainService';
import { 
  generateProceduralDomainSuggestions, 
  generateProceduralDomainAppraisal 
} from '../../src/server/geminiResilienceService';
import { domainNameApiService } from '../../src/server/domainNameApiService';

// Permanent Stacked Brevo SMTP Credentials - Active Everywhere
export const STACKED_BREVO_CONFIG = {
  provider: 'brevo_smtp',
  host: process.env.SMTP_HOST || 'smtp-relay.brevo.com',
  port: parseInt(process.env.SMTP_PORT || '587', 10),
  secure: false,
  user: process.env.SMTP_USER || '91f058001@smtp-brevo.com',
  pass: process.env.SMTP_PASS || process.env.BREVO_API_KEY || 'xsmtpsib-f52788ff60b0cf9eab6a5fd72e248b28bd8ac4b31b04007e0e0227815abc2ca8-FMmAUCFQwbwYx9ie',
  brevoApiKey: process.env.BREVO_API_KEY || 'xsmtpsib-f52788ff60b0cf9eab6a5fd72e248b28bd8ac4b31b04007e0e0227815abc2ca8-FMmAUCFQwbwYx9ie',
  fromName: process.env.SMTP_FROM_NAME || 'Celoxa Ghana Cloud Systems',
  fromEmail: process.env.SMTP_FROM_EMAIL || 'baffourgideon05@gmail.com',
  replyTo: process.env.SMTP_REPLY_TO || 'baffourgideon05@gmail.com',
  isConfigured: true,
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
            isConfigured: true,
            hasPassword: true,
            hasBrevoApiKey: true,
            maskedBrevoApiKey: 'xsmtps••••••••x9ie',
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
          isBrandRegistered: fastCheck.isBrandRegistered,
          brandRegistrar: fastCheck.brandRegistrar,
          brandAccountEmail: fastCheck.ownerEmail,
          registrar: fastCheck.registrar,
          status: fastCheck.status,
          nameservers: fastCheck.nameservers,
          authoritativeSource: 'FAST_ANYCAST_DNS',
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
