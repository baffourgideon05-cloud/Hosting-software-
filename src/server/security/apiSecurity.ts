import { Request, Response, NextFunction } from 'express';
import { iamStore, PlatformRole } from '../iamStore.js';

/**
 * Enterprise API Security Framework
 * Standardizes authentication, RBAC authorization, Sudo verification,
 * logging, and production error sanitization across all REST endpoints.
 */

function parseCookies(cookieHeader?: string): Record<string, string> {
  const list: Record<string, string> = {};
  if (!cookieHeader) return list;
  cookieHeader.split(';').forEach(cookie => {
    const parts = cookie.split('=');
    if (parts.length >= 2) {
      list[parts[0].trim()] = decodeURIComponent(parts.slice(1).join('=').trim());
    }
  });
  return list;
}

export function getRequestAuthUser(req: Request) {
  const cookies = parseCookies(req.headers.cookie);
  const sessionId = cookies['celoxa_session'] || (req.headers['x-session-id'] as string);
  if (!sessionId) return null;

  const session = iamStore.validateSession(sessionId);
  if (!session) return null;

  const user = iamStore.findUserById(session.userId);
  if (!user) return null;

  const sudoToken = req.headers['x-admin-sudo-token'] as string;
  const hasSudo = sudoToken ? iamStore.verifyAdminSudo(sudoToken) : false;

  return { user, session, hasSudo };
}

/**
 * Middleware: Requires an authenticated user session
 */
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const auth = getRequestAuthUser(req);
  if (!auth) {
    return res.status(401).json({
      error: 'Authentication Required',
      code: 'AUTH_REQUIRED',
      message: 'Active session is required to access this API resource.',
    });
  }
  (req as any).user = auth.user;
  (req as any).session = auth.session;
  (req as any).hasSudo = auth.hasSudo;
  next();
}

/**
 * Middleware: Requires specific administrative or staff platform role
 */
export function requireRoles(allowedRoles: PlatformRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const auth = getRequestAuthUser(req);
    if (!auth) {
      return res.status(401).json({
        error: 'Authentication Required',
        code: 'AUTH_REQUIRED',
        message: 'Active session required for privileged access.',
      });
    }

    const userRole = (auth.user.platformRole || auth.user.role) as PlatformRole;
    if (userRole !== 'super_admin' && !allowedRoles.includes(userRole)) {
      iamStore.recordAuditLog(
        auth.user.email,
        'API_PERMISSION_DENIED',
        req.originalUrl,
        `Role "${userRole}" attempted to access restricted endpoint ${req.method} ${req.originalUrl}`
      );
      return res.status(403).json({
        error: 'Permission Denied',
        code: 'INSUFFICIENT_PERMISSIONS',
        message: `Requires elevated permissions (${allowedRoles.join(', ')}). Current role: ${userRole}.`,
      });
    }

    (req as any).user = auth.user;
    (req as any).session = auth.session;
    (req as any).hasSudo = auth.hasSudo;
    next();
  };
}

/**
 * Middleware: Requires Administrator Sudo Mode for dangerous operations
 */
export function requireAdminSudo(req: Request, res: Response, next: NextFunction) {
  const auth = getRequestAuthUser(req);
  if (!auth) {
    return res.status(401).json({ error: 'Authentication Required', code: 'AUTH_REQUIRED' });
  }

  if (!auth.hasSudo) {
    return res.status(403).json({
      error: 'Elevated Authorization Required',
      code: 'SUDO_MODE_REQUIRED',
      message: 'This sensitive action requires Admin Sudo Mode re-authentication.',
    });
  }

  (req as any).user = auth.user;
  (req as any).session = auth.session;
  (req as any).hasSudo = true;
  next();
}

/**
 * Safe Global Error Handling Middleware: Strips internal stack traces and server internals
 */
export function safeErrorHandler(err: any, req: Request, res: Response, next: NextFunction) {
  const isDev = process.env.NODE_ENV === 'development';
  const statusCode = err.status || err.statusCode || 500;
  const errorRef = `ERR-${Date.now().toString(36).toUpperCase()}`;

  // Log internal details to server console / audit logs
  console.error(`[API Security Error] [${errorRef}] ${req.method} ${req.originalUrl}:`, err);

  res.status(statusCode).json({
    error: statusCode === 500 ? 'Internal Server Error' : err.message || 'Request Failed',
    code: err.code || 'API_ERROR',
    errorRef,
    message: statusCode === 500 
      ? 'An unexpected error occurred. A secure log has been recorded for review.' 
      : err.message,
    ...(isDev && statusCode !== 500 ? { stack: err.stack } : {}),
  });
}
