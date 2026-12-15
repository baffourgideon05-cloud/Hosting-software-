import { Router, Request, Response } from 'express';
import { resellerGatewayService } from './resellerGatewayService.js';
import { requireRoles, getRequestAuthUser } from './security/apiSecurity.js';

export const resellerRouter = Router();

// All reseller gateway routes require Administrator or Super Admin authentication
const requireAdmin = requireRoles(['super_admin', 'administrator']);

// GET /api/resellers/status - Full provider catalog, master switch, masked credential states & order queue
resellerRouter.get('/status', requireAdmin, (_req: Request, res: Response) => {
  try {
    res.json({ success: true, ...resellerGatewayService.getPublicStatus() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to fetch reseller gateway status' });
  }
});

// PUT /api/resellers/settings - Toggle master auto-fulfillment kill-switch, failover, default nameservers
resellerRouter.put('/settings', requireAdmin, (req: Request, res: Response) => {
  try {
    const auth = getRequestAuthUser(req);
    const { autoFulfillOnPayment, enableFailover, defaultNameservers, defaultCountry } = req.body || {};
    const settings = resellerGatewayService.updateSettings(
      { autoFulfillOnPayment, enableFailover, defaultNameservers, defaultCountry },
      auth?.user.email || 'Admin'
    );
    res.json({ success: true, settings, ...resellerGatewayService.getPublicStatus() });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update reseller settings' });
  }
});

// PUT /api/resellers/providers/:id - Enable/disable provider, set primary, switch sandbox/production, save encrypted creds
resellerRouter.put('/providers/:id', requireAdmin, (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!resellerGatewayService.isValidProviderId(id)) {
      return res.status(400).json({ success: false, error: 'Unsupported reseller provider ID' });
    }
    const auth = getRequestAuthUser(req);
    const { enabled, isPrimary, environment, priority, credentials } = req.body || {};
    const status = resellerGatewayService.updateProvider(
      id,
      { enabled, isPrimary, environment, priority, credentials },
      auth?.user.email || 'Admin'
    );
    res.json({ success: true, ...status });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update provider' });
  }
});

// POST /api/resellers/providers/:id/test - Test live connectivity & balance against official provider API
resellerRouter.post('/providers/:id/test', requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!resellerGatewayService.isValidProviderId(id)) {
      return res.status(400).json({ success: false, error: 'Unsupported reseller provider ID' });
    }
    const auth = getRequestAuthUser(req);
    const result = await resellerGatewayService.testProviderConnection(id, auth?.user.email || 'Admin');
    res.json({ ...result, gateway: resellerGatewayService.getPublicStatus() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Connection test failed' });
  }
});

// POST /api/resellers/queue/enqueue-test - Queue a test domain order to verify Safe Queue vs Auto-Fulfill flow
resellerRouter.post('/queue/enqueue-test', requireAdmin, async (req: Request, res: Response) => {
  try {
    const auth = getRequestAuthUser(req);
    const { domain, years = 1, customerEmail, customerName, nameservers } = req.body || {};
    if (!domain || typeof domain !== 'string') {
      return res.status(400).json({ success: false, error: 'Domain name is required.' });
    }
    const order = await resellerGatewayService.fulfillPaidDomainOrder({
      orderId: `ORD-TEST-${Date.now()}`,
      paymentReference: `TEST-REF-${Date.now()}`,
      domain,
      years: Number(years) || 1,
      customerEmail: (typeof customerEmail === 'string' && customerEmail.trim()) || auth?.user.email || 'admin@celoxaghana.online',
      customerName: (typeof customerName === 'string' && customerName.trim()) || auth?.user.fullName || 'Test Client',
      nameservers: Array.isArray(nameservers) ? nameservers : undefined,
    });
    res.json({ success: true, order, gateway: resellerGatewayService.getPublicStatus() });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to enqueue order' });
  }
});

// POST /api/resellers/queue/:orderId/dispatch - Manually dispatch/retry a queued domain order to active reseller
resellerRouter.post('/queue/:orderId/dispatch', requireAdmin, async (req: Request, res: Response) => {
  try {
    const auth = getRequestAuthUser(req);
    const { providerId } = req.body || {};
    if (providerId && !resellerGatewayService.isValidProviderId(providerId)) {
      return res.status(400).json({ success: false, error: 'Invalid providerId' });
    }
    const order = await resellerGatewayService.dispatchQueueOrder(
      req.params.orderId,
      auth?.user.email || 'Admin',
      providerId
    );
    res.json({ success: order.status === 'REGISTERED', order, gateway: resellerGatewayService.getPublicStatus() });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to dispatch order' });
  }
});

// POST /api/resellers/queue/:orderId/mark-manual - Mark a queued order completed after buying it manually at a reseller
resellerRouter.post('/queue/:orderId/mark-manual', requireAdmin, (req: Request, res: Response) => {
  try {
    const auth = getRequestAuthUser(req);
    const { registrarOrderId, providerName, notes } = req.body || {};
    const order = resellerGatewayService.markOrderManuallyCompleted(
      req.params.orderId,
      { registrarOrderId, providerName, notes },
      auth?.user.email || 'Admin'
    );
    res.json({ success: true, order, gateway: resellerGatewayService.getPublicStatus() });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to mark order complete' });
  }
});
