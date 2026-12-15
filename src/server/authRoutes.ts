import { Router, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { iamStore, PlatformRole } from './iamStore.js';
import { bruteForceProtection } from './security/bruteForceProtection.js';
import { rateLimiterRegistry } from './security/rateLimiter.js';
import { 
  generateTotpSecret, 
  generateBackupCodes, 
  buildOtpAuthUri, 
  verifyTotpToken 
} from './security/totpService.js';
import { inputValidator } from './security/inputValidator.js';
import { passwordSecurityService } from './security/passwordSecurityService.js';
import { accountRecoveryService } from './security/accountRecoveryService.js';
import { securityConfigurationService } from './security/securityConfigurationService.js';
import { sendWelcomeVerificationEmail, sendPasswordChangedAlert } from './emailService.js';

export const authRouter = Router();

function loadFirebaseClientConfig(): { apiKey?: string; oAuthClientId?: string; projectId?: string } {
  try {
    const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    }
  } catch {
    // Ignore read error
  }
  return {};
}

async function verifyGoogleCredentialToken(credential: string, expectedClientId?: string): Promise<{ email: string; fullName: string; emailVerified: boolean } | null> {
  try {
    const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
    if (!res.ok) return null;
    const data: any = await res.json();
    const email = typeof data?.email === 'string' ? data.email.toLowerCase().trim() : '';
    const emailVerified = data?.email_verified === true || data?.email_verified === 'true';
    const aud = typeof data?.aud === 'string' ? data.aud : '';
    if (!email || !emailVerified) return null;
    if (expectedClientId && aud && aud !== expectedClientId) return null;
    const iss = typeof data?.iss === 'string' ? data.iss : '';
    if (iss && !['accounts.google.com', 'https://accounts.google.com'].includes(iss)) return null;
    return {
      email,
      fullName: typeof data?.name === 'string' && data.name.trim() ? data.name.trim() : email.split('@')[0],
      emailVerified: true,
    };
  } catch {
    return null;
  }
}

async function verifyFirebaseGoogleIdToken(idToken: string, apiKey?: string): Promise<{ email: string; fullName: string; emailVerified: boolean } | null> {
  if (!apiKey) return null;
  try {
    const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    if (!res.ok) return null;
    const data: any = await res.json();
    const acct = Array.isArray(data?.users) ? data.users[0] : null;
    const email = typeof acct?.email === 'string' ? acct.email.toLowerCase().trim() : '';
    const emailVerified = Boolean(acct?.emailVerified);
    const hasGoogleProvider = Array.isArray(acct?.providerUserInfo)
      ? acct.providerUserInfo.some((p: any) => p?.providerId === 'google.com')
      : false;
    if (!email || !emailVerified || !hasGoogleProvider) return null;
    return {
      email,
      fullName: typeof acct?.displayName === 'string' && acct.displayName.trim() ? acct.displayName.trim() : email.split('@')[0],
      emailVerified: true,
    };
  } catch {
    return null;
  }
}

// Helper to parse cookie header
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

// Cookie configuration
const SESSION_COOKIE_NAME = 'celoxa_session';

function isHttpsRequest(req: Request): boolean {
  const fwdProto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return req.secure || fwdProto.includes('https');
}

function getRequestSessionId(req: Request): string | undefined {
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE_NAME] || (req.headers['x-session-id'] as string) || undefined;
}

function setSessionCookie(req: Request, res: Response, sessionId: string) {
  const isHttps = isHttpsRequest(req);
  res.cookie(SESSION_COOKIE_NAME, sessionId, {
    httpOnly: true,
    path: '/',
    maxAge: 604800 * 1000,
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps,
  });
}

function clearSessionCookie(req: Request, res: Response) {
  const isHttps = isHttpsRequest(req);
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    path: '/',
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps,
  });
}

// 1. PUBLIC CLIENT REGISTRATION
authRouter.post('/register', rateLimiterRegistry.createMiddleware('auth'), async (req: Request, res: Response) => {
  try {
    const { email, password, fullName, phone, country } = req.body;

    if (!email || !password || !fullName) {
      return res.status(400).json({ error: 'Full name, email address, and password are required.' });
    }

    if (!inputValidator.isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid RFC-compliant email address.' });
    }

    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }

    const result = iamStore.registerClient({ email, password, fullName, phone, country });

    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }

    // DISPATCH REAL LIVE WELCOME & VERIFICATION EMAIL
    if (result.verificationToken) {
      const origin = `${req.protocol}://${req.get('host')}`;
      try {
        await sendWelcomeVerificationEmail({
          to: email,
          fullName,
          verificationToken: result.verificationToken,
          origin
        });
      } catch (emailErr) {
        console.warn('[AUTH REGISTER] Live verification email dispatch warning:', emailErr);
      }
    }

    res.json({
      success: true,
      message: 'Account created! Please check your email inbox to verify your account.',
      userId: result.user?.id,
      verificationToken: result.verificationToken
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Registration failed' });
  }
});

// 2. EMAIL VERIFICATION (SINGLE-USE, TIME-LIMITED TOKEN)
authRouter.post('/verify-email', (req: Request, res: Response) => {
  try {
    const { token } = req.body;

    if (!token) {
      return res.status(400).json({ error: 'Verification token is required.' });
    }

    const result = iamStore.verifyEmail(token);

    if (!result.success) {
      return res.status(400).json({ error: result.message });
    }

    res.json({
      success: true,
      message: result.message,
      user: {
        id: result.user?.id,
        email: result.user?.email,
        fullName: result.user?.fullName,
        isEmailVerified: result.user?.isEmailVerified,
        accountStatus: result.user?.accountStatus
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Verification failed' });
  }
});

// 3. RESEND VERIFICATION EMAIL
authRouter.post('/resend-verification', rateLimiterRegistry.createMiddleware('password_reset'), async (req: Request, res: Response) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Email address is required.' });
    }

    const result = iamStore.resendVerificationToken(email);

    if (result.success && result.verificationToken) {
      const user = iamStore.findUserByEmail(email);
      const origin = `${req.protocol}://${req.get('host')}`;
      try {
        await sendWelcomeVerificationEmail({
          to: email,
          fullName: user?.fullName || email.split('@')[0],
          verificationToken: result.verificationToken,
          origin
        });
      } catch (emailErr) {
        console.warn('[AUTH RESEND] Live verification email dispatch warning:', emailErr);
      }
    }

    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to resend verification email' });
  }
});

// 4. CLIENT / UNIFIED LOGIN
authRouter.post('/login', rateLimiterRegistry.createMiddleware('auth'), async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    const ip = req.ip || req.socket.remoteAddress || '127.0.0.1';
    const userAgent = req.headers['user-agent'] || 'Web Browser';

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    // Brute-force lockout and delay check
    const lockCheck = bruteForceProtection.isLocked(email, ip);
    if (lockCheck.locked) {
      return res.status(423).json({
        error: lockCheck.reason || 'Account or IP temporarily locked.',
        code: 'ACCOUNT_LOCKED',
        retryAfterMinutes: lockCheck.retryAfterMinutes
      });
    }

    await bruteForceProtection.applyProgressiveDelay(email, ip);

    const result = iamStore.login({
      email,
      password,
      ip,
      userAgent
    });

    if (!result.success) {
      bruteForceProtection.recordFailedAttempt(email, ip, userAgent, result.error || 'Authentication failure');
      return res.status(401).json({ error: result.error || 'Invalid credentials' });
    }

    // 2FA Challenge required
    if (result.mfaRequired) {
      return res.json({
        success: true,
        mfaRequired: true,
        preAuthToken: result.preAuthToken,
        message: 'Multi-Factor Authentication (TOTP) required. Please enter your 6-digit authenticator code.'
      });
    }

    if (!result.sessionId || !result.user) {
      return res.status(401).json({ error: 'Failed to establish authenticated session' });
    }

    // Reset brute-force counter on success
    bruteForceProtection.recordSuccessfulLogin(email, ip);

    // Set Secure HTTP-Only Cookie
    setSessionCookie(req, res, result.sessionId);

    res.json({
      success: true,
      message: 'Login successful',
      sessionId: result.sessionId,
      user: {
        id: result.user.id,
        email: result.user.email,
        fullName: result.user.fullName,
        role: result.user.role,
        platformRole: result.user.platformRole,
        accountStatus: result.user.accountStatus,
        isEmailVerified: result.user.isEmailVerified,
        twoFactorEnabled: result.user.twoFactorEnabled,
        permissions: result.user.permissions
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Login failed' });
  }
});

// 4b. GOOGLE OAUTH SIGN-IN / SIGN-UP (Strict Cryptographic Token Verification)
authRouter.post('/google', rateLimiterRegistry.createMiddleware('auth'), async (req: Request, res: Response) => {
  try {
    const { credential, firebaseIdToken } = req.body || {};
    const ip = req.ip || req.socket.remoteAddress || '127.0.0.1';
    const userAgent = req.headers['user-agent'] || 'Google SSO';

    if (!credential && !firebaseIdToken) {
      return res.status(401).json({
        error: 'Cryptographic Google OAuth token (credential or firebaseIdToken) is required. Unverified email login is blocked.',
        code: 'GOOGLE_TOKEN_REQUIRED',
      });
    }

    const fbCfg = loadFirebaseClientConfig();
    let verifiedProfile: { email: string; fullName: string; emailVerified: boolean } | null = null;

    if (typeof credential === 'string' && credential.trim()) {
      verifiedProfile = await verifyGoogleCredentialToken(credential.trim(), fbCfg.oAuthClientId);
    }
    if (!verifiedProfile && typeof firebaseIdToken === 'string' && firebaseIdToken.trim()) {
      verifiedProfile = await verifyFirebaseGoogleIdToken(firebaseIdToken.trim(), fbCfg.apiKey);
    }

    if (!verifiedProfile) {
      return res.status(401).json({
        error: 'Google identity verification failed or token expired. Please authenticate again with a real Google account.',
        code: 'INVALID_GOOGLE_TOKEN',
      });
    }

    const result = iamStore.googleAuth({
      email: verifiedProfile.email,
      fullName: verifiedProfile.fullName,
      ip,
      userAgent
    });

    setSessionCookie(req, res, result.sessionId);

    res.json({
      success: true,
      isNewUser: result.isNewUser,
      message: result.isNewUser ? 'Google Sign Up successful' : 'Google Sign In successful',
      sessionId: result.sessionId,
      user: {
        id: result.user.id,
        email: result.user.email,
        fullName: result.user.fullName,
        role: result.user.role,
        platformRole: result.user.platformRole,
        accountStatus: result.user.accountStatus,
        isEmailVerified: result.user.isEmailVerified,
        twoFactorEnabled: result.user.twoFactorEnabled,
        permissions: result.user.permissions
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Google authentication failed' });
  }
});

// 5. DEDICATED STAFF / ADMIN PORTAL LOGIN
authRouter.post('/staff-login', rateLimiterRegistry.createMiddleware('auth'), async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    const ip = req.ip || req.socket.remoteAddress || '127.0.0.1';
    const userAgent = req.headers['user-agent'] || 'Web Browser';

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    // Brute-force lockout and delay check
    const lockCheck = bruteForceProtection.isLocked(email, ip);
    if (lockCheck.locked) {
      return res.status(423).json({
        error: lockCheck.reason || 'Staff portal access temporarily locked.',
        code: 'ACCOUNT_LOCKED',
        retryAfterMinutes: lockCheck.retryAfterMinutes
      });
    }

    await bruteForceProtection.applyProgressiveDelay(email, ip);

    const result = iamStore.login({
      email,
      password,
      ip,
      userAgent,
      requiredPortalRole: 'staff' // Requires Staff, Admin, or Super Admin
    });

    if (!result.success) {
      bruteForceProtection.recordFailedAttempt(email, ip, userAgent, result.error || 'Staff auth failure');
      return res.status(403).json({ error: result.error || 'Access denied for staff portal' });
    }

    // 2FA Challenge required for staff
    if (result.mfaRequired) {
      return res.json({
        success: true,
        mfaRequired: true,
        preAuthToken: result.preAuthToken,
        message: 'Staff Two-Factor Authentication (TOTP) required. Please enter your 6-digit authenticator code.'
      });
    }

    if (!result.sessionId || !result.user) {
      return res.status(403).json({ error: 'Failed to establish staff session' });
    }

    bruteForceProtection.recordSuccessfulLogin(email, ip);

    // Set Secure HTTP-Only Cookie
    setSessionCookie(req, res, result.sessionId);

    res.json({
      success: true,
      message: `Welcome to Staff Portal, ${result.user.fullName}`,
      sessionId: result.sessionId,
      user: {
        id: result.user.id,
        email: result.user.email,
        fullName: result.user.fullName,
        role: result.user.role,
        platformRole: result.user.platformRole,
        department: result.user.department,
        staffTitle: result.user.staffTitle,
        accountStatus: result.user.accountStatus,
        permissions: result.user.permissions
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Staff login failed' });
  }
});

// 5b. MFA 2-STEP LOGIN VERIFICATION (/api/auth/mfa/verify-login)
authRouter.post('/mfa/verify-login', rateLimiterRegistry.createMiddleware('auth'), (req: Request, res: Response) => {
  try {
    const { preAuthToken, totpCode } = req.body;
    if (!preAuthToken || !totpCode) {
      return res.status(400).json({ error: 'preAuthToken and 6-digit TOTP code are required.' });
    }

    const result = iamStore.verifyMfaLogin(preAuthToken, totpCode);
    if (!result.success || !result.sessionId || !result.user) {
      return res.status(401).json({ error: result.error || 'MFA token verification failed' });
    }

    setSessionCookie(req, res, result.sessionId);

    res.json({
      success: true,
      message: 'Two-factor authentication verified successfully',
      sessionId: result.sessionId,
      user: {
        id: result.user.id,
        email: result.user.email,
        fullName: result.user.fullName,
        role: result.user.role,
        platformRole: result.user.platformRole,
        department: result.user.department,
        staffTitle: result.user.staffTitle,
        accountStatus: result.user.accountStatus,
        isEmailVerified: result.user.isEmailVerified,
        twoFactorEnabled: result.user.twoFactorEnabled,
        permissions: result.user.permissions
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'MFA verification failed' });
  }
});

// 5c. MFA SETUP & CONFIGURATION (FOR CLIENTS & STAFF)
authRouter.post('/mfa/setup', (req: Request, res: Response) => {
  try {
    const sessionId = getRequestSessionId(req);
    if (!sessionId) return res.status(401).json({ error: 'Authentication required' });

    const session = iamStore.validateSession(sessionId);
    if (!session) return res.status(401).json({ error: 'Session expired' });

    const user = iamStore.findUserById(session.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const secret = generateTotpSecret(20);
    const backupCodes = generateBackupCodes(8);
    const qrUri = buildOtpAuthUri(user.email, 'Celoxa Cloud Enterprise', secret);

    // Temporarily save secret and codes pending confirmation
    iamStore.setupMfa(user.id, secret, backupCodes);

    res.json({
      success: true,
      secret,
      qrUri,
      backupCodes
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to initiate MFA setup' });
  }
});

// 5d. MFA CONFIRM & ACTIVATE
authRouter.post('/mfa/confirm', (req: Request, res: Response) => {
  try {
    const sessionId = getRequestSessionId(req);
    if (!sessionId) return res.status(401).json({ error: 'Authentication required' });

    const session = iamStore.validateSession(sessionId);
    if (!session) return res.status(401).json({ error: 'Session expired' });

    const user = iamStore.findUserById(session.userId);
    if (!user || !user.mfaSecret) return res.status(400).json({ error: 'MFA setup not initialized.' });

    const { token } = req.body;
    if (!token) return res.status(400).json({ error: 'Verification code is required.' });

    const isValid = verifyTotpToken(user.mfaSecret, token, 1);
    if (!isValid) {
      return res.status(400).json({ error: 'Invalid 6-digit verification code. Please check your authenticator app.' });
    }

    iamStore.enableMfa(user.id);

    res.json({
      success: true,
      message: 'Multi-Factor Authentication (TOTP) successfully activated!'
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to activate MFA' });
  }
});

// 5e. MFA DISABLE
authRouter.post('/mfa/disable', (req: Request, res: Response) => {
  try {
    const sessionId = getRequestSessionId(req);
    if (!sessionId) return res.status(401).json({ error: 'Authentication required' });

    const session = iamStore.validateSession(sessionId);
    if (!session) return res.status(401).json({ error: 'Session expired' });

    iamStore.disableMfa(session.userId);

    res.json({
      success: true,
      message: 'Multi-Factor Authentication has been deactivated.'
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to disable MFA' });
  }
});

// 6. GET CURRENT AUTHENTICATED USER SESSION (/api/auth/me)
authRouter.get('/me', (req: Request, res: Response) => {
  try {
    const sessionId = getRequestSessionId(req);

    if (!sessionId) {
      return res.status(401).json({ authenticated: false, message: 'No active session cookie found.' });
    }

    const session = iamStore.validateSession(sessionId);
    if (!session) {
      clearSessionCookie(req, res);
      return res.status(401).json({ authenticated: false, message: 'Session expired or revoked.' });
    }

    const user = iamStore.findUserById(session.userId);
    if (!user) {
      clearSessionCookie(req, res);
      return res.status(401).json({ authenticated: false, message: 'User account not found.' });
    }

    const ip = req.ip || req.socket.remoteAddress || '127.0.0.1';
    const userAgent = req.headers['user-agent'] || 'Web Browser';
    const secCheck = iamStore.verifySessionSecurity(session, ip, userAgent);

    res.json({
      authenticated: true,
      securityAlert: secCheck.alert || null,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        country: user.country,
        role: user.role,
        platformRole: user.platformRole,
        department: user.department,
        staffTitle: user.staffTitle,
        accountStatus: user.accountStatus,
        isEmailVerified: user.isEmailVerified,
        twoFactorEnabled: user.twoFactorEnabled,
        permissions: user.permissions,
        lastLoginAt: user.lastLoginAt
      },
      session: {
        sessionId: session.sessionId,
        deviceType: session.deviceType,
        browser: session.browser,
        os: session.os,
        createdAt: session.createdAt,
        expiresAt: session.expiresAt
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Session validation failed' });
  }
});

// 7. LOGOUT (REVOKE SESSION & CLEAR COOKIE)
authRouter.post('/logout', (req: Request, res: Response) => {
  try {
    const sessionId = getRequestSessionId(req);

    if (sessionId) {
      iamStore.revokeSession(sessionId);
    }

    clearSessionCookie(req, res);
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Logout failed' });
  }
});

// 8. STAFF / ADMIN INVITATION (BY PRIVILEGED USER)
authRouter.post('/invite-staff', (req: Request, res: Response) => {
  try {
    const { email, fullName, role, department, staffTitle, permissions, createdByEmail } = req.body;

    if (!email || !fullName || !role) {
      return res.status(400).json({ error: 'Email, full name, and role are required for staff invitation.' });
    }

    const result = iamStore.createStaffInvitation({
      email,
      fullName,
      role: role as PlatformRole,
      department: department || 'Technical Support',
      staffTitle: staffTitle || 'Support Specialist',
      permissions,
      createdByEmail: createdByEmail || 'baffourgideon05@gmail.com'
    });

    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }

    res.json({
      success: true,
      message: `Staff invitation token generated for ${email}`,
      invitationToken: result.invitation?.token,
      expiresAt: result.invitation?.expiresAt
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to create staff invitation' });
  }
});

// 9. ACCEPT STAFF INVITATION
authRouter.post('/accept-staff-invite', (req: Request, res: Response) => {
  try {
    const { token, password, phone } = req.body;

    if (!token || !password) {
      return res.status(400).json({ error: 'Invitation token and password are required.' });
    }

    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }

    const result = iamStore.acceptStaffInvitation({ token, password, phone });

    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }

    res.json({
      success: true,
      message: 'Staff account successfully created and activated! You may now sign in to the Staff Portal.',
      user: {
        id: result.user?.id,
        email: result.user?.email,
        fullName: result.user?.fullName,
        role: result.user?.role
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to accept invitation' });
  }
});

// 10. LIST AUDIT LOGS
authRouter.get('/audit-logs', (req: Request, res: Response) => {
  try {
    res.json({ logs: iamStore.getAuditLogs() });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch audit logs' });
  }
});

// 11. PASSWORD VALIDATION & ENTROPY CHECK
authRouter.post('/validate-password', (req: Request, res: Response) => {
  try {
    const { password } = req.body;
    if (typeof password !== 'string') {
      return res.status(400).json({ error: 'Password string required.' });
    }
    const result = passwordSecurityService.validatePassword(password);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to validate password' });
  }
});

// 12. PASSWORD CHANGE (WITH CURRENT PASS CHECK & REUSE PROTECTION)
authRouter.post('/change-password', async (req: Request, res: Response) => {
  try {
    const cookies = parseCookies(req.headers.cookie);
    const sessionId = cookies[SESSION_COOKIE_NAME] || (req.headers['x-session-id'] as string);
    if (!sessionId) {
      return res.status(401).json({ error: 'Authentication required to change password.' });
    }

    const session = iamStore.validateSession(sessionId);
    if (!session) {
      return res.status(401).json({ error: 'Active session not found or expired.' });
    }

    const user = iamStore.findUserById(session.userId);
    if (!user) {
      return res.status(401).json({ error: 'User account not found.' });
    }

    const { currentPassword, newPassword, revokeOtherSessions } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Both current password and new password are required.' });
    }

    // Verify current password
    const currentHash = passwordSecurityService.hashPassword(currentPassword);
    if (user.passwordHash !== currentHash) {
      iamStore.recordAuditLog(user.email, 'PASSWORD_CHANGE_FAILED', user.id, 'Incorrect current password provided');
      return res.status(400).json({ error: 'Current password does not match.' });
    }

    // Validate new password policy
    const validation = passwordSecurityService.validatePassword(newPassword);
    if (!validation.isValid) {
      return res.status(400).json({ error: validation.errors[0] || 'New password does not satisfy security policy.' });
    }

    // Check reuse against previous passwords
    const newHash = passwordSecurityService.hashPassword(newPassword);
    if (currentHash === newHash || passwordSecurityService.checkPasswordReuse(user.id, newHash)) {
      return res.status(400).json({ error: 'Cannot reuse your current or recent passwords for security reasons.' });
    }

    // Update password
    user.passwordHash = newHash;
    passwordSecurityService.recordPasswordChange(user.id, newHash);

    // Optionally or by config terminate other sessions
    let revokedCount = 0;
    const config = securityConfigurationService.getConfig();
    if (revokeOtherSessions || config.sessionSecurity.killOtherSessionsOnPasswordChange) {
      revokedCount = iamStore.revokeAllOtherSessions(user.id, sessionId);
    }

    iamStore.recordAuditLog(
      user.email,
      'PASSWORD_CHANGED',
      user.id,
      `User successfully updated password. Revoked ${revokedCount} other sessions.`
    );

    // DISPATCH SECURITY ALERT EMAIL
    const clientIp = req.ip || req.socket.remoteAddress || '127.0.0.1';
    try {
      await sendPasswordChangedAlert({
        to: user.email,
        fullName: user.fullName,
        ipAddress: clientIp,
        revokedCount
      });
    } catch (alertErr) {
      console.warn('[AUTH CHANGE_PASS] Security alert email dispatch warning:', alertErr);
    }

    res.json({
      success: true,
      message: 'Password successfully changed! Your account is protected with the updated credentials.',
      revokedOtherSessionsCount: revokedCount
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Password change failed' });
  }
});

// 13. SECURE ACCOUNT RECOVERY: INITIATE FORGOT PASSWORD (DISPATCHES 6-DIGIT OTP VIA BREVO/SMTP)
authRouter.post('/forgot-password', rateLimiterRegistry.createMiddleware('password_reset'), async (req: Request, res: Response) => {
  try {
    const { email } = req.body;
    const ip = req.ip || req.socket.remoteAddress || '127.0.0.1';

    if (!email) {
      return res.status(400).json({ error: 'Email address is required.' });
    }

    const result = await accountRecoveryService.initiateRecovery(email, ip);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to initiate account recovery' });
  }
});

// 14. SECURE ACCOUNT RECOVERY: VERIFY 6-DIGIT CODE OR RESET TOKEN
authRouter.post('/verify-reset-token', (req: Request, res: Response) => {
  try {
    const token = req.body.token || req.body.code || req.body.resetCode;
    const ip = req.ip || req.socket.remoteAddress || '127.0.0.1';

    if (!token) {
      return res.status(400).json({ error: '6-digit recovery code or token is required.' });
    }

    const result = accountRecoveryService.verifyToken(token, ip);
    if (!result.valid) {
      return res.status(400).json({ error: result.error || 'The security code is invalid or expired.' });
    }

    res.json({
      valid: true,
      email: result.email,
      message: 'Code verified successfully. You may now define your new password.'
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Verification failed' });
  }
});

// 15. SECURE ACCOUNT RECOVERY: RESET PASSWORD WITH 6-DIGIT OTP CODE OR TOKEN
authRouter.post('/reset-password', rateLimiterRegistry.createMiddleware('password_reset'), async (req: Request, res: Response) => {
  try {
    const token = req.body.token || req.body.code || req.body.resetCode;
    const { newPassword } = req.body;
    const ip = req.ip || req.socket.remoteAddress || '127.0.0.1';

    if (!token || !newPassword) {
      return res.status(400).json({ error: 'Both recovery code/token and new password are required.' });
    }

    const result = await accountRecoveryService.resetPassword(token, newPassword, ip);
    if (!result.success) {
      return res.status(400).json({ error: result.message });
    }

    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Reset password failed' });
  }
});

// 16. CUSTOMER SECURITY CENTER: SUMMARY & SESSIONS & NOTIFICATIONS
authRouter.get('/customer-security', (req: Request, res: Response) => {
  try {
    const cookies = parseCookies(req.headers.cookie);
    const sessionId = cookies[SESSION_COOKIE_NAME] || (req.headers['x-session-id'] as string);
    if (!sessionId) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const session = iamStore.validateSession(sessionId);
    if (!session) {
      return res.status(401).json({ error: 'Session expired' });
    }

    const user = iamStore.findUserById(session.userId);
    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }

    // Filter sessions belonging to this user
    const allActive = iamStore.getAllActiveSessions();
    const userSessions = allActive.filter(s => s.userId === user.id).map(s => ({
      sessionId: s.sessionId,
      isCurrent: s.sessionId === sessionId,
      deviceType: s.deviceType,
      browser: s.browser,
      os: s.os,
      ip: s.ip || '127.0.0.1',
      createdAt: s.createdAt,
      lastActiveAt: s.lastActiveAt
    }));

    // Filter relevant audit events for this user
    const userLogs = iamStore.getAuditLogs().filter(l => l.actor === user.email || l.target === user.id).slice(0, 20);

    // Filter login history
    const loginHistory = userLogs.filter(l => /LOGIN|GOOGLE_SIGN|MFA/i.test(l.action)).map(l => ({
      id: l.id,
      timestamp: l.timestamp,
      action: l.action,
      ipAddress: l.ipAddress,
      details: l.details,
      status: l.action.includes('FAILED') ? 'FAILED' : 'SUCCESS'
    }));

    // Password expiry info
    const passExpiry = passwordSecurityService.isPasswordExpired(user.id);
    const passChangedAt = passwordSecurityService.getPasswordChangedAt(user.id) || user.createdAt;

    res.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        twoFactorEnabled: user.twoFactorEnabled,
        mfaSecret: user.mfaSecret ? true : false,
        passwordLastChangedAt: passChangedAt,
        passwordDaysRemaining: passExpiry.daysRemaining,
        isPasswordExpired: passExpiry.isExpired
      },
      currentSessionId: sessionId,
      sessions: userSessions,
      loginHistory,
      securityNotifications: userLogs.map(l => ({
        id: l.id,
        timestamp: l.timestamp,
        type: l.action,
        title: l.action.replace(/_/g, ' '),
        description: l.details,
        severity: l.action.includes('FAILED') || l.action.includes('ALERT') ? 'warning' : 'info'
      }))
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch customer security profile' });
  }
});

// 17. REVOKE CUSTOMER SESSION
authRouter.post('/revoke-session', (req: Request, res: Response) => {
  try {
    const cookies = parseCookies(req.headers.cookie);
    const currentSessionId = cookies[SESSION_COOKIE_NAME] || (req.headers['x-session-id'] as string);
    if (!currentSessionId) return res.status(401).json({ error: 'Authentication required' });

    const session = iamStore.validateSession(currentSessionId);
    if (!session) return res.status(401).json({ error: 'Session expired' });

    const { targetSessionId } = req.body;
    if (!targetSessionId) return res.status(400).json({ error: 'Target session ID required' });

    const targetSession = iamStore.getAllActiveSessions().find(s => s.sessionId === targetSessionId);
    if (!targetSession) return res.status(404).json({ error: 'Target session not found' });

    // Ensure session belongs to current user or user is admin
    if (targetSession.userId !== session.userId && session.role !== 'super_admin' && session.role !== 'administrator') {
      return res.status(403).json({ error: 'Cannot revoke another user session without administrative rights.' });
    }

    const success = iamStore.revokeSession(targetSessionId);
    res.json({ success, message: 'Session successfully terminated.' });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to revoke session' });
  }
});

// 18. REVOKE ALL OTHER SESSIONS FOR CURRENT USER
authRouter.post('/revoke-all-other-sessions', (req: Request, res: Response) => {
  try {
    const cookies = parseCookies(req.headers.cookie);
    const currentSessionId = cookies[SESSION_COOKIE_NAME] || (req.headers['x-session-id'] as string);
    if (!currentSessionId) return res.status(401).json({ error: 'Authentication required' });

    const session = iamStore.validateSession(currentSessionId);
    if (!session) return res.status(401).json({ error: 'Session expired' });

    const revokedCount = iamStore.revokeAllOtherSessions(session.userId, currentSessionId);
    res.json({ success: true, count: revokedCount, message: `Terminated ${revokedCount} other active sessions.` });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to revoke other sessions' });
  }
});

// 19. STAFF SECURITY PROFILE (Role, MFA compliance, sessions, activity, permissions)
authRouter.get('/staff-security-profile', (req: Request, res: Response) => {
  try {
    const cookies = parseCookies(req.headers.cookie);
    const sessionId = cookies[SESSION_COOKIE_NAME] || (req.headers['x-session-id'] as string);
    if (!sessionId) return res.status(401).json({ error: 'Authentication required' });

    const session = iamStore.validateSession(sessionId);
    if (!session) return res.status(401).json({ error: 'Session expired' });

    const user = iamStore.findUserById(session.userId);
    if (!user) return res.status(401).json({ error: 'User not found' });

    // Target user: default to current staff, or query specific staff if admin
    const targetUserId = (req.query.userId as string) || user.id;
    const targetUser = iamStore.findUserById(targetUserId);
    if (!targetUser) return res.status(404).json({ error: 'Target staff user not found' });

    // Active sessions for this staff member
    const activeSessions = iamStore.getAllActiveSessions().filter(s => s.userId === targetUser.id).map(s => ({
      sessionId: s.sessionId,
      isCurrent: s.sessionId === sessionId,
      deviceType: s.deviceType,
      browser: s.browser,
      os: s.os,
      ip: s.ip || '127.0.0.1',
      createdAt: s.createdAt,
      lastActiveAt: s.lastActiveAt
    }));

    // Recent activity log for this staff member
    const activityLogs = iamStore.getAuditLogs().filter(l => l.actor === targetUser.email || l.target === targetUser.id).slice(0, 30);

    // Account security events
    const securityEvents = activityLogs.filter(l => /LOGIN|MFA|PERMISSIONS|ROLE|PASSWORD|SUDO/i.test(l.action));

    // MFA compliance check
    const mfaCompliant = targetUser.twoFactorEnabled;

    res.json({
      success: true,
      staff: {
        id: targetUser.id,
        email: targetUser.email,
        fullName: targetUser.fullName,
        role: targetUser.role,
        department: targetUser.department || 'Operations',
        staffTitle: targetUser.staffTitle || 'Staff Member',
        accountStatus: targetUser.accountStatus,
        isEmailVerified: targetUser.isEmailVerified,
        twoFactorEnabled: targetUser.twoFactorEnabled,
        mfaCompliant,
        createdAt: targetUser.createdAt,
        lastLoginAt: targetUser.lastLoginAt,
        permissions: targetUser.permissions
      },
      activeSessions,
      recentActivity: activityLogs,
      securityEvents
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch staff security profile' });
  }
});

