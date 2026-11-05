import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { iamStore, PlatformRole, ModulePermissions } from '../iamStore.js';
import { rateLimiterRegistry } from './rateLimiter.js';
import { securityAlertsService } from './securityAlertsService.js';
import { wafEngine } from './wafEngine.js';
import { realtimeEventsService } from './realtimeEventsService.js';

export type GranularPermission =
  | 'hosting.read'
  | 'hosting.create'
  | 'hosting.suspend'
  | 'hosting.terminate'
  | 'domain.read'
  | 'domain.register'
  | 'domain.transfer'
  | 'domain.dns'
  | 'payment.read'
  | 'payment.charge'
  | 'payment.refund'
  | 'payment.settings'
  | 'security.read'
  | 'security.manage'
  | 'security.rules'
  | 'security.lockdown'
  | 'system.read'
  | 'system.settings'
  | 'system.backup'
  | 'system.deploy'
  | 'support.read'
  | 'support.reply'
  | 'support.manage';

export interface SecurityEventOptions {
  category: 'AUTH' | 'WAF' | 'PAYMENT' | 'DATA_ACCESS' | 'ADMIN' | 'JOB' | 'INCIDENT';
  severity: 'INFO' | 'WARN' | 'CRITICAL';
  action: string;
  actor: string;
  target?: string;
  details: string;
  ipAddress?: string;
  metadata?: Record<string, any>;
}

export interface SecurityContext {
  user: any;
  session: any;
  role: PlatformRole;
  isClient: boolean;
  isStaff: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  hasSudo: boolean;
  ip: string;
  userAgent: string;
}

class SecurityArchitectureEngine {
  private maintenanceMode: {
    enabled: boolean;
    reason: string;
    allowedIps: Set<string>;
    activatedAt: string | null;
    activatedBy: string | null;
  } = {
    enabled: false,
    reason: 'Routine scheduled system security maintenance',
    allowedIps: new Set(['127.0.0.1', '::1']),
    activatedAt: null,
    activatedBy: null
  };

  // Safe development/test mode environment state (Requirement 41)
  private devModeConfig = {
    isSafeDevMode: process.env.NODE_ENV !== 'production',
    allowMockGateways: process.env.NODE_ENV !== 'production',
    sandboxPayments: true,
    dryRunProvisioning: false,
    strictSslBypassAllowed: false,
    simulatedLatencyMs: 0
  };

  // Fail-Safe Service Status Registry (Requirement 44)
  private criticalServiceHealth: Map<string, { healthy: boolean; consecutiveFailures: number; lastCheckedAt: string }> = new Map([
    ['auth_store', { healthy: true, consecutiveFailures: 0, lastCheckedAt: new Date().toISOString() }],
    ['waf_shield', { healthy: true, consecutiveFailures: 0, lastCheckedAt: new Date().toISOString() }],
    ['database_core', { healthy: true, consecutiveFailures: 0, lastCheckedAt: new Date().toISOString() }],
    ['rate_limiter', { healthy: true, consecutiveFailures: 0, lastCheckedAt: new Date().toISOString() }],
    ['payment_service', { healthy: true, consecutiveFailures: 0, lastCheckedAt: new Date().toISOString() }],
    ['background_runner', { healthy: true, consecutiveFailures: 0, lastCheckedAt: new Date().toISOString() }]
  ]);

  // Sensitive Field Redactor for Safe Logging & Error Sanitization (Requirement 77 & 78)
  public sanitizeSensitiveData(input: any): any {
    if (!input) return input;
    if (typeof input === 'string') {
      return input
        .replace(/([a-zA-Z0-9_\-\.]+)@([a-zA-Z0-9_\-\.]+)\.([a-zA-Z]{2,5})/g, (match, p1, p2, p3) => `${p1.slice(0, 2)}***@${p2}.${p3}`)
        .replace(/(password|secret|token|apiKey|card_number|cvv|private_key)["']?\s*[:=]\s*["']?([^"',\s&]+)/gi, '$1=***REDACTED***');
    }
    if (Array.isArray(input)) {
      return input.map(item => this.sanitizeSensitiveData(item));
    }
    if (typeof input === 'object') {
      const sanitized: Record<string, any> = {};
      const forbiddenKeys = [
        'password', 'passwordhash', 'pass', 'token', 'authtoken', 'sessionid',
        'secret', 'mcasecret', 'mfasecret', 'cvv', 'cardnumber', 'pin',
        'privatekey', 'recoverytoken', 'apikey', 'refreshtoken'
      ];
      for (const [key, val] of Object.entries(input)) {
        if (forbiddenKeys.includes(key.toLowerCase())) {
          sanitized[key] = '***REDACTED_BY_SECURITY_FRAMEWORK***';
        } else if (typeof val === 'object') {
          sanitized[key] = this.sanitizeSensitiveData(val);
        } else {
          sanitized[key] = val;
        }
      }
      return sanitized;
    }
    return input;
  }

  // Safe development mode inspector & modifier (Item 41)
  public getDevModeStatus() {
    return { ...this.devModeConfig };
  }

  public updateDevModeConfig(updates: Partial<typeof this.devModeConfig>, actorEmail: string) {
    this.devModeConfig = { ...this.devModeConfig, ...updates };
    this.logSecurityEvent({
      category: 'ADMIN',
      severity: 'WARN',
      action: 'SAFE_DEV_MODE_UPDATED',
      actor: actorEmail,
      details: `Development environment safety config adjusted: ${JSON.stringify(updates)}`
    });
    return this.devModeConfig;
  }

  // Central Security Event Logger (Item 42, 47, 50, 78)
  public logSecurityEvent(opts: SecurityEventOptions): void {
    const cleanDetails = typeof opts.details === 'string' ? opts.details : JSON.stringify(opts.details);
    const sanitizedDetails = this.sanitizeSensitiveData(cleanDetails);

    // 1. Immutable Audit Logging via IAM engine
    iamStore.recordAuditLog(
      opts.actor,
      opts.action,
      opts.target || 'System',
      sanitizedDetails,
      opts.ipAddress || '127.0.0.1'
    );

    // 2. Real-time SOC event stream
    realtimeEventsService.recordEvent({
      title: `Security Event: ${opts.action}`,
      category: 'ADMIN_ACTION',
      severity: opts.severity === 'CRITICAL' ? 'CRITICAL' : opts.severity === 'WARN' ? 'HIGH' : 'INFO',
      actor: opts.actor,
      ipAddress: opts.ipAddress || '127.0.0.1',
      details: sanitizedDetails,
      target: opts.target,
      metadata: opts.metadata ? this.sanitizeSensitiveData(opts.metadata) : undefined
    });

    // 3. Centralized Alert Dispatch if severity is WARN or CRITICAL
    if (opts.severity === 'CRITICAL' || opts.severity === 'WARN') {
      securityAlertsService.createAlert({
        ruleCode: `ALERT_${opts.category.toUpperCase()}`,
        title: `Security Event: ${opts.action}`,
        severity: opts.severity === 'CRITICAL' ? 'CRITICAL' : 'HIGH',
        category: 'SYSTEM',
        message: sanitizedDetails,
        sourceIp: opts.ipAddress || '127.0.0.1',
        affectedTarget: opts.target
      });
    }
  }

  // Fail-Safe Service Checker (Item 44)
  public recordServiceFailure(serviceName: string, errorMsg: string) {
    const service = this.criticalServiceHealth.get(serviceName) || { healthy: true, consecutiveFailures: 0, lastCheckedAt: new Date().toISOString() };
    service.consecutiveFailures += 1;
    service.lastCheckedAt = new Date().toISOString();
    if (service.consecutiveFailures >= 3) {
      service.healthy = false;
      this.logSecurityEvent({
        category: 'INCIDENT',
        severity: 'CRITICAL',
        action: 'CRITICAL_SERVICE_DEGRADED',
        actor: 'FailSafeEngine',
        target: serviceName,
        details: `Service ${serviceName} reached ${service.consecutiveFailures} consecutive failures. Triggering Fail-Safe protections: ${errorMsg}`
      });
    }
    this.criticalServiceHealth.set(serviceName, service);
  }

  public recordServiceSuccess(serviceName: string) {
    const service = this.criticalServiceHealth.get(serviceName);
    if (service) {
      service.healthy = true;
      service.consecutiveFailures = 0;
      service.lastCheckedAt = new Date().toISOString();
    }
  }

  public isServiceHealthy(serviceName: string): boolean {
    const s = this.criticalServiceHealth.get(serviceName);
    return s ? s.healthy : true;
  }

  // Granular Permission Verification Matrix (Item 45 & 53)
  public hasGranularPermission(user: any, permission: GranularPermission): boolean {
    if (!user) return false;
    const role: PlatformRole = user.platformRole || user.role;
    if (role === 'super_admin') return true;

    // Mapping granular permission to role & module permissions
    const permMap: Record<GranularPermission, { module: keyof ModulePermissions; action: string; allowedRoles?: PlatformRole[] }> = {
      'hosting.read': { module: 'hosting', action: 'view' },
      'hosting.create': { module: 'hosting', action: 'provision' },
      'hosting.suspend': { module: 'hosting', action: 'suspend' },
      'hosting.terminate': { module: 'hosting', action: 'terminate' },
      'domain.read': { module: 'domains', action: 'view' },
      'domain.register': { module: 'domains', action: 'register' },
      'domain.transfer': { module: 'domains', action: 'transfer' },
      'domain.dns': { module: 'domains', action: 'manageDns' },
      'payment.read': { module: 'billing', action: 'viewInvoices' },
      'payment.charge': { module: 'billing', action: 'createInvoice' },
      'payment.refund': { module: 'billing', action: 'processRefund' },
      'payment.settings': { module: 'billing', action: 'manageGateways' },
      'security.read': { module: 'security', action: 'viewSoc' },
      'security.manage': { module: 'security', action: 'manageWaf' },
      'security.rules': { module: 'security', action: 'manageWaf' },
      'security.lockdown': { module: 'security', action: 'manageWaf', allowedRoles: ['super_admin', 'administrator', 'security'] },
      'system.read': { module: 'system', action: 'viewSettings' },
      'system.settings': { module: 'system', action: 'editSettings' },
      'system.backup': { module: 'system', action: 'editSettings' },
      'system.deploy': { module: 'system', action: 'editSettings', allowedRoles: ['super_admin'] },
      'support.read': { module: 'tickets', action: 'view' },
      'support.reply': { module: 'tickets', action: 'reply' },
      'support.manage': { module: 'tickets', action: 'close' }
    };

    const rule = permMap[permission];
    if (!rule) return false;

    if (rule.allowedRoles && !rule.allowedRoles.includes(role)) {
      return false;
    }

    if (user.permissions && user.permissions[rule.module]) {
      return Boolean((user.permissions[rule.module] as any)[rule.action]);
    }

    return false;
  }

  // Customer Data Isolation Guard (Item 45 & 68)
  public verifyCustomerOwnership(authContext: SecurityContext, resourceOwnerId: string): boolean {
    if (!authContext || !authContext.user) return false;
    // Admins and authorized staff can inspect for support
    if (authContext.isSuperAdmin || authContext.isAdmin || authContext.isStaff) {
      return true;
    }
    // Customers can strictly ONLY access their own resources
    return authContext.user.id === resourceOwnerId;
  }

  // Maintenance Mode (Item 75)
  public getMaintenanceMode() {
    return {
      enabled: this.maintenanceMode.enabled,
      reason: this.maintenanceMode.reason,
      activatedAt: this.maintenanceMode.activatedAt,
      activatedBy: this.maintenanceMode.activatedBy,
      allowedIpsCount: this.maintenanceMode.allowedIps.size
    };
  }

  public setMaintenanceMode(enabled: boolean, reason: string, actorEmail: string, allowedIps: string[] = ['127.0.0.1']) {
    this.maintenanceMode.enabled = enabled;
    this.maintenanceMode.reason = reason;
    this.maintenanceMode.activatedAt = enabled ? new Date().toISOString() : null;
    this.maintenanceMode.activatedBy = enabled ? actorEmail : null;
    this.maintenanceMode.allowedIps = new Set(allowedIps);

    this.logSecurityEvent({
      category: 'ADMIN',
      severity: enabled ? 'WARN' : 'INFO',
      action: enabled ? 'MAINTENANCE_MODE_ENABLED' : 'MAINTENANCE_MODE_DISABLED',
      actor: actorEmail,
      details: enabled 
        ? `System placed into maintenance mode. Reason: "${reason}". Allowed IPs: ${allowedIps.join(', ')}` 
        : 'System maintenance mode disabled. Normal traffic resumed.'
    });

    return this.getMaintenanceMode();
  }

  public isMaintenanceModeActive(clientIp: string): boolean {
    if (!this.maintenanceMode.enabled) return false;
    if (this.maintenanceMode.allowedIps.has(clientIp)) return false;
    return true;
  }
}

export const securityArchitecture = new SecurityArchitectureEngine();

/**
 * Middleware: Enforces Granular Permission
 */
export function requireGranularPermission(permission: GranularPermission) {
  return (req: Request, res: Response, next: NextFunction) => {
    // Fail-safe check: If auth subsystem is marked degraded, fail safely
    if (!securityArchitecture.isServiceHealthy('auth_store')) {
      return res.status(503).json({
        error: 'Security Subsystem Degraded',
        code: 'FAIL_SAFE_ENGAGED',
        message: 'Security authorization service is operating under fail-safe isolation mode. Privileged operations are temporarily restricted.'
      });
    }

    const auth = (req as any).user ? { user: (req as any).user, session: (req as any).session } : null;
    if (!auth || !auth.user) {
      return res.status(401).json({
        error: 'Authentication Required',
        code: 'AUTH_REQUIRED',
        message: 'Active session required to perform this action.'
      });
    }

    const hasPerm = securityArchitecture.hasGranularPermission(auth.user, permission);
    if (!hasPerm) {
      securityArchitecture.logSecurityEvent({
        category: 'ADMIN',
        severity: 'WARN',
        action: 'PERMISSION_DENIED',
        actor: auth.user.email,
        target: permission,
        ipAddress: req.ip || '127.0.0.1',
        details: `User ${auth.user.email} denied access for granular permission "${permission}".`
      });

      return res.status(403).json({
        error: 'Permission Denied',
        code: 'INSUFFICIENT_GRANULAR_PERMISSION',
        requiredPermission: permission,
        message: `Your staff/admin role does not possess the granular privilege '${permission}'.`
      });
    }

    next();
  };
}

/**
 * Middleware: Customer Data Isolation Guard
 */
export function enforceCustomerDataIsolation(ownerIdExtractor: (req: Request) => string | undefined) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user;
    if (!user) {
      return res.status(401).json({ error: 'Authentication Required', code: 'AUTH_REQUIRED' });
    }

    const targetOwnerId = ownerIdExtractor(req);
    if (!targetOwnerId) {
      return next(); // Nothing to restrict
    }

    const role: PlatformRole = user.platformRole || user.role;
    const isStaffOrAdmin = ['super_admin', 'administrator', 'staff', 'support', 'finance', 'hosting', 'domains', 'security'].includes(role);

    if (user.id !== targetOwnerId && !isStaffOrAdmin) {
      securityArchitecture.logSecurityEvent({
        category: 'DATA_ACCESS',
        severity: 'CRITICAL',
        action: 'CROSS_TENANT_ACCESS_PREVENTED',
        actor: user.email,
        target: targetOwnerId,
        ipAddress: req.ip || '127.0.0.1',
        details: `Customer ${user.email} attempted unauthorized access to data belonging to account ${targetOwnerId}. Request blocked.`
      });

      return res.status(403).json({
        error: 'Access Denied',
        code: 'TENANT_ISOLATION_VIOLATION',
        message: 'You are not authorized to view or manipulate resources belonging to another account.'
      });
    }

    next();
  };
}

/**
 * Middleware: Maintenance Mode Guard
 */
export function maintenanceModeMiddleware(req: Request, res: Response, next: NextFunction) {
  // Allow health checks and static assets even during maintenance
  if (req.path.startsWith('/api/health') || req.path.startsWith('/assets/')) {
    return next();
  }

  const clientIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip || '127.0.0.1';

  if (securityArchitecture.isMaintenanceModeActive(clientIp)) {
    const info = securityArchitecture.getMaintenanceMode();
    return res.status(503).json({
      error: 'System Under Maintenance',
      code: 'MAINTENANCE_MODE_ACTIVE',
      message: info.reason,
      activatedAt: info.activatedAt
    });
  }

  next();
}
