import { Router } from 'express';
import { cPanelService } from './cPanelService.js';
import { getRequestAuthUser } from './security/apiSecurity.js';
import { iamStore } from './iamStore.js';

export const whmCpanelRouter = Router();

const PRIVILEGED_WHM_ROLES = new Set(['super_admin', 'administrator', 'admin', 'staff', 'hosting']);

function isPrivilegedUser(auth: NonNullable<ReturnType<typeof getRequestAuthUser>>): boolean {
  const role = String(auth.user.platformRole || auth.user.role || '').toLowerCase();
  return PRIVILEGED_WHM_ROLES.has(role);
}

function requireAuthSession(req: any, res: any): ReturnType<typeof getRequestAuthUser> | null {
  const auth = getRequestAuthUser(req);
  if (!auth) {
    res.status(401).json({
      success: false,
      error: 'Authentication Required',
      code: 'AUTH_REQUIRED',
      message: 'Active authenticated session is required for WHM/cPanel operations.',
    });
    return null;
  }
  return auth;
}

function requireAdminOrStaff(req: any, res: any): ReturnType<typeof getRequestAuthUser> | null {
  const auth = requireAuthSession(req, res);
  if (!auth) return null;

  if (!isPrivilegedUser(auth)) {
    iamStore.recordAuditLog(
      auth.user.email,
      'WHM_PERMISSION_DENIED',
      req.originalUrl,
      `Unauthorized WHM/cPanel admin command attempted by ${auth.user.email}`
    );
    res.status(403).json({
      success: false,
      error: 'Permission Denied',
      code: 'INSUFFICIENT_PERMISSIONS',
      message: 'Only administrators or hosting staff may modify WHM server credentials or run cluster commands.',
    });
    return null;
  }
  return auth;
}

async function ensureClientOwnershipOrAdmin(
  auth: NonNullable<ReturnType<typeof getRequestAuthUser>>,
  params: { cpanelUser?: string; domain?: string; serverId?: string },
  res: any
): Promise<boolean> {
  if (isPrivilegedUser(auth)) return true;

  const ownership = await cPanelService.verifyAccountOwnership({
    cpanelUser: params.cpanelUser,
    domain: params.domain,
    serverId: params.serverId,
    expectedEmail: auth.user.email,
  });

  if (ownership.configured && ownership.found && !ownership.authorized) {
    iamStore.recordAuditLog(
      auth.user.email,
      'CPANEL_CROSS_TENANT_BLOCKED',
      params.cpanelUser || params.domain || 'unknown',
      `Blocked cross-tenant cPanel access attempt by ${auth.user.email} (owner: ${ownership.ownerEmail || 'unknown'})`
    );
    res.status(403).json({
      success: false,
      error: 'Permission Denied',
      code: 'CROSS_TENANT_FORBIDDEN',
      message: 'You do not own this cPanel hosting account.',
    });
    return false;
  }
  return true;
}

// GET /api/whm/public-config - Safe public metadata (nameservers, hostname, cPanel/Webmail ports, isConfigured)
whmCpanelRouter.get('/public-config', (req, res) => {
  res.json({
    success: true,
    ...cPanelService.getPublicConfig(),
  });
});

// GET /api/whm/servers - Authenticated admin/staff server list with masked tokens
whmCpanelRouter.get('/servers', (req, res) => {
  const auth = requireAdminOrStaff(req, res);
  if (!auth) return;
  res.json({
    success: true,
    isConfigured: cPanelService.isConfigured(),
    servers: cPanelService.getServers(),
  });
});

// POST /api/whm/save-server - Save or update WHM Reseller / Root server config
whmCpanelRouter.post('/save-server', (req, res) => {
  const auth = requireAdminOrStaff(req, res);
  if (!auth) return;
  const result = cPanelService.saveServer(req.body || {});
  if (!result.success) {
    return res.status(400).json(result);
  }
  iamStore.recordAuditLog(
    auth.user.email,
    'WHM_SERVER_SAVED',
    result.server?.host || 'whm',
    `Saved WHM/cPanel server configuration (${result.server?.host})`
  );
  res.json({
    success: true,
    message: 'WHM/cPanel server credentials saved securely.',
    server: result.server,
  });
});

// DELETE /api/whm/servers/:id - Remove a configured WHM server
whmCpanelRouter.delete('/servers/:id', (req, res) => {
  const auth = requireAdminOrStaff(req, res);
  if (!auth) return;
  const deleted = cPanelService.deleteServer(req.params.id);
  if (!deleted) {
    return res.status(404).json({ success: false, error: 'WHM server configuration not found.' });
  }
  iamStore.recordAuditLog(auth.user.email, 'WHM_SERVER_DELETED', req.params.id, 'Removed WHM server config');
  res.json({ success: true, message: 'WHM server configuration removed.' });
});

// POST /api/whm/test-connection - Genuine WHM JSON API /version test (no fake success)
whmCpanelRouter.post('/test-connection', async (req, res) => {
  const auth = requireAdminOrStaff(req, res);
  if (!auth) return;
  const result = await cPanelService.testConnection(req.body || {});
  return res.status(result.success ? 200 : 400).json(result);
});

// POST /api/whm/diagnostics - Deep DNS, TCP ports, TLS cert & WHM ACL health diagnostics
whmCpanelRouter.post('/diagnostics', async (req, res) => {
  const auth = requireAdminOrStaff(req, res);
  if (!auth) return;
  const result = await cPanelService.runDiagnostics(req.body || {});
  return res.status(result.success || result.dns ? 200 : 400).json(result);
});

// POST /api/whm/listaccts - Live WHM listaccts
whmCpanelRouter.post('/listaccts', async (req, res) => {
  const auth = requireAdminOrStaff(req, res);
  if (!auth) return;
  const { search, serverId } = req.body || {};
  const result = await cPanelService.listAccounts(search, serverId);
  return res.status(result.success ? 200 : 400).json(result);
});

// POST /api/whm/listpkgs - Live WHM listpkgs (reseller hosting packages)
whmCpanelRouter.post('/listpkgs', async (req, res) => {
  const auth = requireAdminOrStaff(req, res);
  if (!auth) return;
  const { serverId } = req.body || {};
  const result = await cPanelService.listPackages(serverId);
  return res.status(result.success ? 200 : 400).json(result);
});

// POST /api/whm/accountsummary - Live WHM accountsummary for a cPanel user
whmCpanelRouter.post('/accountsummary', async (req, res) => {
  const auth = requireAuthSession(req, res);
  if (!auth) return;
  const { cpanelUser, user, serverId } = req.body || {};
  const targetUser = String(cpanelUser || user || '').trim();
  if (!(await ensureClientOwnershipOrAdmin(auth, { cpanelUser: targetUser, serverId }, res))) return;
  const result = await cPanelService.getAccountSummary(targetUser, serverId);
  return res.status(result.success ? 200 : 400).json(result);
});

// POST /api/whm/client-telemetry - Live disk/DB/email/SSL metrics for client service card
whmCpanelRouter.post('/client-telemetry', async (req, res) => {
  const auth = requireAuthSession(req, res);
  if (!auth) return;
  const { cpanelUser, user, domain, serverId } = req.body || {};
  const targetUser = String(cpanelUser || user || '').trim();
  const cleanDomain = domain ? String(domain).trim().toLowerCase() : undefined;
  if (!(await ensureClientOwnershipOrAdmin(auth, { cpanelUser: targetUser, domain: cleanDomain, serverId }, res))) return;
  const result = await cPanelService.getClientTelemetry({
    user: targetUser,
    domain: cleanDomain,
    serverId: serverId ? String(serverId).trim() : undefined,
  });
  return res.status(result.success ? 200 : 400).json(result);
});

// POST /api/whm/create-user-session - Authentic WHM create_user_session SSO URL generator
whmCpanelRouter.post('/create-user-session', async (req, res) => {
  const auth = requireAuthSession(req, res);
  if (!auth) return;

  const { user, cpanelUser, username, domain, service = 'cpaneld', app, serverId } = req.body || {};
  const resolvedUser = String(cpanelUser || user || username || '').trim();
  const cleanDomain = domain ? String(domain).trim().toLowerCase() : undefined;
  const requestedService = (service === 'webmaild' || service === 'whostmgrd' ? service : 'cpaneld') as
    | 'cpaneld'
    | 'webmaild'
    | 'whostmgrd';

  // Strictly block WHM root/reseller SSO unless admin/staff
  if (requestedService === 'whostmgrd' && !isPrivilegedUser(auth)) {
    return res.status(403).json({
      success: false,
      error: 'Permission Denied',
      code: 'INSUFFICIENT_PERMISSIONS',
      message: 'Only administrators or hosting staff may launch WHM root/reseller sessions.',
    });
  }

  if (!(await ensureClientOwnershipOrAdmin(auth, { cpanelUser: resolvedUser, domain: cleanDomain, serverId }, res))) {
    return;
  }

  const result = await cPanelService.createUserSession({
    user: resolvedUser,
    domain: cleanDomain,
    service: requestedService,
    app: app ? String(app).trim() : undefined,
    serverId: serverId ? String(serverId).trim() : undefined,
  });

  if (result.success) {
    iamStore.recordAuditLog(
      auth.user.email,
      'WHM_SSO_LAUNCHED',
      result.username || cleanDomain || requestedService,
      `Generated ${requestedService} SSO session for ${result.username}`
    );
  }

  return res.status(result.success ? 200 : 400).json(result);
});

// POST /api/whm/createacct - Authentic WHM createacct
whmCpanelRouter.post('/createacct', async (req, res) => {
  const auth = requireAdminOrStaff(req, res);
  if (!auth) return;
  const result = await cPanelService.createAccount(req.body || {});
  return res.status(result.success ? 200 : 400).json(result);
});

// POST /api/whm/suspendacct - Authentic WHM suspendacct
whmCpanelRouter.post('/suspendacct', async (req, res) => {
  const auth = requireAdminOrStaff(req, res);
  if (!auth) return;
  const { user, reason, serverId } = req.body || {};
  const result = await cPanelService.suspendAccount(user, reason, serverId);
  return res.status(result.success ? 200 : 400).json(result);
});

// POST /api/whm/unsuspendacct - Authentic WHM unsuspendacct
whmCpanelRouter.post('/unsuspendacct', async (req, res) => {
  const auth = requireAdminOrStaff(req, res);
  if (!auth) return;
  const { user, serverId } = req.body || {};
  const result = await cPanelService.unsuspendAccount(user, serverId);
  return res.status(result.success ? 200 : 400).json(result);
});

// POST /api/whm/changepackage - Authentic WHM changepackage
whmCpanelRouter.post('/changepackage', async (req, res) => {
  const auth = requireAdminOrStaff(req, res);
  if (!auth) return;
  const { user, pkg, serverId } = req.body || {};
  const result = await cPanelService.changePackage(user, pkg, serverId);
  return res.status(result.success ? 200 : 400).json(result);
});

// POST /api/whm/passwd - Authentic WHM cPanel account password change
whmCpanelRouter.post('/passwd', async (req, res) => {
  const auth = requireAuthSession(req, res);
  if (!auth) return;
  const { user, cpanelUser, password, newPassword, serverId } = req.body || {};
  const targetUser = String(cpanelUser || user || '').trim();
  if (!(await ensureClientOwnershipOrAdmin(auth, { cpanelUser: targetUser, serverId }, res))) return;
  const result = await cPanelService.changePassword(targetUser, newPassword || password, serverId);
  return res.status(result.success ? 200 : 400).json(result);
});

// POST /api/whm/terminateacct - Authentic WHM removeacct
whmCpanelRouter.post('/terminateacct', async (req, res) => {
  const auth = requireAdminOrStaff(req, res);
  if (!auth) return;
  const { user, keepdns = 0, serverId } = req.body || {};
  const result = await cPanelService.terminateAccount(user, keepdns, serverId);
  return res.status(result.success ? 200 : 400).json(result);
});

// POST /api/cpanel/uapi - Authentic cPanel UAPI via WHM API proxy
whmCpanelRouter.post('/uapi', async (req, res) => {
  const auth = requireAdminOrStaff(req, res);
  if (!auth) return;
  const { module, func, params = {}, cpanelUser, user, serverId } = req.body || {};
  const result = await cPanelService.executeUapi(cpanelUser || user || '', module, func, params, serverId);
  return res.status(result.success ? 200 : 400).json(result);
});

