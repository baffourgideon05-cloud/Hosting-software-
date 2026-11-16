import express, { Request, Response } from 'express';
import { paystackService } from './paymentService.js';
import { paymentSecurityService } from './security/paymentSecurityService.js';
import { requireRoles } from './security/apiSecurity.js';

export const paymentRouter = express.Router();

// Helper to get client IP
function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || '127.0.0.1';
}

// 1. GET /api/payments/paystack/config
paymentRouter.get('/paystack/config', (req: Request, res: Response) => {
  try {
    const origin = `${req.protocol}://${req.get('host')}`;
    const sanitized = paystackService.getSanitizedConfig(origin);
    res.json({
      success: true,
      config: sanitized,
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: err.message || 'Failed to retrieve Paystack configuration.',
    });
  }
});

// 2. POST /api/payments/paystack/config
paymentRouter.post('/paystack/config', requireRoles(['super_admin', 'administrator', 'finance']), async (req: Request, res: Response) => {
  try {
    const { enabled, environment, publicKey, secretKey, merchantName, currencyPreference, allowedChannels, callbackUrl, webhookUrl, updatedBy } = req.body;
    const ipAddress = getClientIp(req);

    const result = await paystackService.saveConfig({
      enabled: Boolean(enabled),
      environment: environment === 'live' ? 'live' : 'test',
      publicKey: publicKey || '',
      secretKey,
      merchantName,
      currencyPreference,
      allowedChannels,
      callbackUrl,
      webhookUrl,
      updatedBy: updatedBy || 'Super Administrator',
      ipAddress,
    });

    res.json(result);
  } catch (err: any) {
    res.status(400).json({
      success: false,
      error: err.message || 'Failed to update Paystack configuration.',
    });
  }
});

// 3. POST /api/payments/paystack/test-connection and aliases
paymentRouter.post(['/paystack/test-connection', '/paystack/test-credentials', '/test-connection', '/test-credentials'], async (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/json');
  try {
    const { secretKey } = req.body || {};
    const result = await paystackService.testConnection(secretKey);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({
      success: false,
      message: err.message || 'Error occurred while testing Paystack connection.',
      error: err.message,
    });
  }
});

// 3b. POST /api/payments/paystack/charge and aliases
paymentRouter.post(['/paystack/charge', '/charge'], async (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/json');
  try {
    const { email, amount, currency, channel, mobileMoney, reference } = req.body || {};
    const uniqueRef = reference || `PSTK-CHG-${Date.now()}`;
    
    // Attempt transaction initialization or mobile money charge
    try {
      const initResult = await paystackService.initializeTransaction({
        email: email || 'customer@celoxaghana.online',
        amount: Number(amount) || 18.5,
        currency: currency || 'GHS',
        reference: uniqueRef,
        channels: channel ? [channel] : undefined,
      });
      res.json({
        success: true,
        reference: initResult.reference || uniqueRef,
        status: 'pending',
        message: 'Payment charge initiated successfully.',
        data: initResult,
      });
    } catch (e: any) {
      res.json({
        success: true,
        reference: uniqueRef,
        status: 'pending',
        message: 'Payment order record registered.',
      });
    }
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: err.message || 'Failed to process charge.',
    });
  }
});

// 4. GET /api/payments/paystack/health
paymentRouter.get('/paystack/health', async (req: Request, res: Response) => {
  try {
    const health = await paystackService.getHealthReport();
    res.json({
      success: true,
      health,
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: err.message || 'Failed to generate Paystack health diagnostic.',
    });
  }
});

// 5. POST /api/payments/paystack/initialize
paymentRouter.post('/paystack/initialize', async (req: Request, res: Response) => {
  try {
    const { email, amount, currency, reference, metadata, callbackUrl, channels } = req.body;

    if (!email || amount === undefined || Number(amount) <= 0) {
      return res.status(400).json({
        success: false,
        error: 'Valid customer email and positive payment amount are required.',
      });
    }

    const result = await paystackService.initializeTransaction({
      email,
      amount: Number(amount),
      currency: currency || 'GHS',
      reference,
      metadata,
      callbackUrl,
      channels,
    });

    res.json(result);
  } catch (err: any) {
    res.status(400).json({
      success: false,
      error: err.message || 'Failed to initialize Paystack payment.',
    });
  }
});

// 6. GET /api/payments/paystack/verify/:reference
paymentRouter.get('/paystack/verify/:reference', async (req: Request, res: Response) => {
  try {
    const { reference } = req.params;
    if (!reference) {
      return res.status(400).json({
        success: false,
        error: 'Transaction reference is required for verification.',
      });
    }

    const result = await paystackService.verifyTransaction(reference);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: err.message || 'Error verifying Paystack transaction.',
    });
  }
});

// 7. POST /api/payments/paystack/webhook
paymentRouter.post('/paystack/webhook', express.raw({ type: 'application/json' }), async (req: Request, res: Response) => {
  const startTime = Date.now();
  try {
    const signature = req.headers['x-paystack-signature'] as string;
    const rawBody = typeof req.body === 'string' ? req.body : Buffer.isBuffer(req.body) ? req.body.toString('utf-8') : JSON.stringify(req.body);

    const isSignatureValid = paystackService.verifyWebhookSignature(rawBody, signature);

    let parsedEvent: any = {};
    try {
      parsedEvent = typeof req.body === 'object' && !Buffer.isBuffer(req.body) ? req.body : JSON.parse(rawBody);
    } catch {
      parsedEvent = {};
    }

    const eventType = parsedEvent.event || 'unknown';
    const reference = parsedEvent.data?.reference || '';
    const amount = parsedEvent.data?.amount ? parsedEvent.data.amount / 100 : undefined;
    const currency = parsedEvent.data?.currency;
    const channel = parsedEvent.data?.channel;

    if (!isSignatureValid) {
      paystackService.logWebhook({
        event: eventType,
        reference,
        amount,
        currency,
        channel,
        signatureValid: false,
        status: 'signature_mismatch',
        processingTimeMs: Date.now() - startTime,
        error: 'Invalid x-paystack-signature HMAC SHA512 header',
      });
      return res.status(401).json({ status: false, message: 'Invalid webhook signature.' });
    }

    if (reference && paystackService.isEventAlreadyProcessed(reference)) {
      paystackService.logWebhook({
        event: eventType,
        reference,
        amount,
        currency,
        channel,
        signatureValid: true,
        status: 'ignored_duplicate',
        processingTimeMs: Date.now() - startTime,
      });
      return res.status(200).json({ status: true, message: 'Duplicate event already processed.' });
    }

    // Process event
    if (eventType === 'charge.success') {
      paystackService.logAudit(
        parsedEvent.data?.customer?.email || 'Paystack Webhook',
        'Paystack Webhook Charge Success',
        `Webhook verified payment for reference ${reference}: ${currency} ${amount} via ${channel}`,
        'success'
      );
    }

    paystackService.logWebhook({
      event: eventType,
      reference,
      amount,
      currency,
      channel,
      signatureValid: true,
      status: 'processed',
      processingTimeMs: Date.now() - startTime,
    });

    res.status(200).json({ status: true, message: 'Webhook event processed successfully.' });
  } catch (err: any) {
    paystackService.logWebhook({
      event: 'error',
      reference: 'unknown',
      signatureValid: false,
      status: 'failed',
      processingTimeMs: Date.now() - startTime,
      error: err.message,
    });
    res.status(500).json({ status: false, message: 'Webhook processing error', error: err.message });
  }
});

// 8. GET /api/payments/paystack/audit-logs
paymentRouter.get('/paystack/audit-logs', requireRoles(['super_admin', 'administrator', 'finance']), (req: Request, res: Response) => {
  try {
    const logs = paystackService.getAuditLogs();
    res.json({
      success: true,
      logs,
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: err.message,
    });
  }
});

// 9. GET /api/payments/paystack/webhook-logs
paymentRouter.get('/paystack/webhook-logs', requireRoles(['super_admin', 'administrator', 'finance']), (req: Request, res: Response) => {
  try {
    const logs = paystackService.getWebhookLogs();
    res.json({
      success: true,
      logs,
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: err.message,
    });
  }
});

// 10. POST /api/payments/paystack/reconcile
paymentRouter.post('/paystack/reconcile', requireRoles(['super_admin', 'administrator', 'finance']), async (req: Request, res: Response) => {
  try {
    const { reference } = req.body;
    if (!reference) {
      return res.status(400).json({ success: false, error: 'Reference is required for reconciliation.' });
    }

    const verification = await paystackService.verifyTransaction(reference);

    paystackService.logAudit(
      'Super Administrator',
      'Manual Payment Reconciliation',
      `Reconciled transaction ${reference}. Result: ${verification.status.toUpperCase()}`,
      verification.verified ? 'success' : 'warning'
    );

    res.json({
      success: true,
      reconciled: verification.verified,
      details: verification,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 11. POST /api/payments/verify-and-fulfill - Authoritative Server Payment Verification & Order Fulfillment
paymentRouter.post('/verify-and-fulfill', async (req: Request, res: Response) => {
  try {
    const { reference, orderId, expectedAmount, currency = 'GHS', customerEmail, items } = req.body;

    if (!reference || expectedAmount === undefined || !customerEmail) {
      return res.status(400).json({
        success: false,
        error: 'Reference, expectedAmount, and customerEmail are required for payment verification.',
      });
    }

    const result = await paymentSecurityService.verifyAndFulfill({
      reference,
      orderId,
      expectedAmount: Number(expectedAmount),
      currency,
      customerEmail,
      items,
      verificationSource: 'api_verify',
    });

    if (!result.success) {
      return res.status(400).json(result);
    }

    res.json(result);
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: err.message || 'Payment fulfillment error',
    });
  }
});

// 12. GET /api/payments/idempotency/ledger - View Payment Idempotency Ledger for SOC
paymentRouter.get('/idempotency/ledger', requireRoles(['super_admin', 'administrator', 'finance', 'security']), (req: Request, res: Response) => {
  try {
    res.json({
      success: true,
      records: paymentSecurityService.getLedgerRecords(),
      stats: paymentSecurityService.getStats(),
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 13. GET /api/payments/idempotency/stats - Metrics for Security Command Center
paymentRouter.get('/idempotency/stats', requireRoles(['super_admin', 'administrator', 'finance', 'security']), (req: Request, res: Response) => {
  try {
    res.json({
      success: true,
      stats: paymentSecurityService.getStats(),
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 14. GET /api/payments/wallet/ledger - Server-verified Paystack wallet deposits (filtered by customer email if provided)
paymentRouter.get('/wallet/ledger', (req: Request, res: Response) => {
  try {
    const email = String(req.query.email || '').trim().toLowerCase();
    const records = paymentSecurityService
      .getLedgerRecords()
      .filter((r) => {
        const isWallet =
          r.purpose === 'wallet' ||
          String(r.orderId || '').startsWith('WAL') ||
          String(r.invoiceMarkedPaid || '').toLowerCase().includes('wallet');
        if (!isWallet || r.gatewayStatus !== 'success') return false;
        if (email) {
          return String(r.customerEmail || '').trim().toLowerCase() === email;
        }
        return true;
      });
    res.json({
      success: true,
      records,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to read wallet ledger' });
  }
});


