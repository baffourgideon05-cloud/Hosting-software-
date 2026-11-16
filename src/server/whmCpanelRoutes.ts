import { Router } from 'express';
import { cPanelService } from './cPanelService.js';
import { getRequestAuthUser } from './security/apiSecurity.js';

export const whmCpanelRouter = Router();

function rejectIfStandardClient(req: any, res: any): boolean {
  const auth = getRequestAuthUser(req);
  if (auth) {
    const role = String(auth.user.platformRole || auth.user.role || '').toLowerCase();
    if (!['super_admin', 'administrator', 'admin', 'staff', 'hosting'].includes(role)) {
      res.status(403).json({
        success: false,
        error: 'Permission Denied',
        code: 'INSUFFICIENT_PERMISSIONS',
        message: 'Only administrators or hosting staff may modify WHM server credentials or run cluster commands.',
      });
      return true;
    }
  }
  return false;
}

// GET /api/whm/public-config - Safe public metadata (nameservers, hostname, cPanel/Webmail ports, isConfigured)
whmCpanelRouter.get('/public-config', (req, res) => {
  res.json({
    success: true,
    ...cPanelService.getPublicConfig(),
  });
});

// GET /api/whm/servers - Safe server list with masked tokens (never leaks plaintext tokens)
whmCpanelRouter.get('/servers', (req, res) => {
  res.json({
    success: true,
    isConfigured: cPanelService.isConfigured(),
    servers: cPanelService.getServers(),
  });
});

// POST /api/whm/save-server - Save or update WHM Reseller / Root server config
whmCpanelRouter.post('/save-server', (req, res) => {
  if (rejectIfStandardClient(req, res)) return;
  const result = cPanelService.saveServer(req.body || {});
  if (!result.success) {
    return res.status(400).json(result);
  }
  res.json({
    success: true,
    message: 'WHM/cPanel server credentials saved securely.',
    server: result.server,
  });
});

// DELETE /api/whm/servers/:id - Remove a configured WHM server
whmCpanelRouter.delete('/servers/:id', (req, res) => {
  if (rejectIfStandardClient(req, res)) return;
  const deleted = cPanelService.deleteServer(req.params.id);
  if (!deleted) {
    return res.status(404).json({ success: false, error: 'WHM server configuration not found.' });
  }
  res.json({ success: true, message: 'WHM server configuration removed.' });
});

// POST /api/whm/test-connection - Genuine WHM JSON API /version test (no fake success)
whmCpanelRouter.post('/test-connection', async (req, res) => {
  if (rejectIfStandardClient(req, res)) return;
  const result = await cPanelService.testConnection(req.body || {});
  return res.status(result.success ? 200 : 400).json(result);
});

// POST /api/whm/listaccts - Live WHM listaccts
whmCpanelRouter.post('/listaccts', async (req, res) => {
  if (rejectIfStandardClient(req, res)) return;
  const { search, serverId } = req.body || {};
  const result = await cPanelService.listAccounts(search, serverId);
  return res.status(result.success ? 200 : 400).json(result);
});

// POST /api/whm/listpkgs - Live WHM listpkgs (reseller hosting packages)
whmCpanelRouter.post('/listpkgs', async (req, res) => {
  if (rejectIfStandardClient(req, res)) return;
  const { serverId } = req.body || {};
  const result = await cPanelService.listPackages(serverId);
  return res.status(result.success ? 200 : 400).json(result);
});

// POST /api/whm/accountsummary - Live WHM accountsummary for a cPanel user
whmCpanelRouter.post('/accountsummary', async (req, res) => {
  const { cpanelUser, user, serverId } = req.body || {};
  const targetUser = String(cpanelUser || user || '').trim();
  const result = await cPanelService.getAccountSummary(targetUser, serverId);
  return res.status(result.success ? 200 : 400).json(result);
});

// POST /api/whm/create-user-session - Authentic WHM create_user_session SSO URL generator
whmCpanelRouter.post('/create-user-session', async (req, res) => {
  const { user, cpanelUser, username, domain, service = 'cpaneld', app, serverId } = req.body || {};
  const resolvedUser = String(cpanelUser || user || username || '').trim();
  const requestedService = (service === 'webmaild' || service === 'whostmgrd' ? service : 'cpaneld') as
    | 'cpaneld'
    | 'webmaild'
    | 'whostmgrd';

  // Only allow WHM root/reseller SSO for admin/staff contexts
  if (requestedService === 'whostmgrd' && rejectIfStandardClient(req, res)) {
    return;
  }

  const result = await cPanelService.createUserSession({
    user: resolvedUser,
    domain: domain ? String(domain).trim().toLowerCase() : undefined,
    service: requestedService,
    app: app ? String(app).trim() : undefined,
    serverId: serverId ? String(serverId).trim() : undefined,
  });

  return res.status(result.success ? 200 : 400).json(result);
});

// POST /api/whm/createacct - Authentic WHM createacct
whmCpanelRouter.post('/createacct', async (req, res) => {
  if (rejectIfStandardClient(req, res)) return;
  const result = await cPanelService.createAccount(req.body || {});
  return res.status(result.success ? 200 : 400).json(result);
});

// POST /api/whm/suspendacct - Authentic WHM suspendacct
whmCpanelRouter.post('/suspendacct', async (req, res) => {
  if (rejectIfStandardClient(req, res)) return;
  const { user, reason, serverId } = req.body || {};
  const result = await cPanelService.suspendAccount(user, reason, serverId);
  return res.status(result.success ? 200 : 400).json(result);
});

// POST /api/whm/unsuspendacct - Authentic WHM unsuspendacct
whmCpanelRouter.post('/unsuspendacct', async (req, res) => {
  if (rejectIfStandardClient(req, res)) return;
  const { user, serverId } = req.body || {};
  const result = await cPanelService.unsuspendAccount(user, serverId);
  return res.status(result.success ? 200 : 400).json(result);
});

// POST /api/whm/changepackage - Authentic WHM changepackage
whmCpanelRouter.post('/changepackage', async (req, res) => {
  if (rejectIfStandardClient(req, res)) return;
  const { user, pkg, serverId } = req.body || {};
  const result = await cPanelService.changePackage(user, pkg, serverId);
  return res.status(result.success ? 200 : 400).json(result);
});

// POST /api/whm/passwd - Authentic WHM cPanel account password change
whmCpanelRouter.post('/passwd', async (req, res) => {
  const { user, cpanelUser, password, newPassword, serverId } = req.body || {};
  const result = await cPanelService.changePassword(cpanelUser || user, newPassword || password, serverId);
  return res.status(result.success ? 200 : 400).json(result);
});

// POST /api/whm/terminateacct - Authentic WHM removeacct
whmCpanelRouter.post('/terminateacct', async (req, res) => {
  if (rejectIfStandardClient(req, res)) return;
  const { user, keepdns = 0, serverId } = req.body || {};
  const result = await cPanelService.terminateAccount(user, keepdns, serverId);
  return res.status(result.success ? 200 : 400).json(result);
});

// POST /api/cpanel/uapi - Authentic cPanel UAPI via WHM API proxy
whmCpanelRouter.post('/uapi', async (req, res) => {
  if (rejectIfStandardClient(req, res)) return;
  const { module, func, params = {}, cpanelUser, user, serverId } = req.body || {};
  const result = await cPanelService.executeUapi(cpanelUser || user || '', module, func, params, serverId);
  return res.status(result.success ? 200 : 400).json(result);
});
