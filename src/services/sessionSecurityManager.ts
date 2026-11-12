/**
 * Session Security & Sanitization Engine
 * 
 * Enforces:
 * 1. Automatic logout after 5 minutes of leaving the site (tab hidden/blurred/closed) or in-page inactivity.
 * 2. Strict input sanitization for authentication (emails, passwords, search strings).
 * 3. Rate limiting and brute-force mitigation on credential validation.
 * 4. Cross-tab session sync and security notices.
 */

import { systemDatabase } from './systemDatabase';

export const INACTIVITY_TIMEOUT_MS = 5 * 60 * 1000; // Exactly 5 minutes (300,000 ms)
const STORAGE_LAST_ACTIVE_KEY = 'CELOXA_LAST_ACTIVE_TIMESTAMP';
const STORAGE_LOGOUT_NOTICE_KEY = 'CELOXA_LOGOUT_NOTICE';
const STORAGE_RATE_LIMIT_KEY = 'CELOXA_AUTH_RATE_LIMITS';

export interface RateLimitState {
  attempts: number;
  lockedUntil: number | null;
}

class SessionSecurityManager {
  private timerId: any = null;
  private isInitialized = false;
  private logoutCallbacks: Set<(reason: string) => void> = new Set();
  private lastActivityThrottle = 0;

  constructor() {
    // Initialization is deferred to avoid circular dependency TDZ on module evaluation
  }

  /**
   * Initializes browser listeners for tab visibility, focus, pagehide, and idle tracking.
   */
  public init() {
    if (this.isInitialized || typeof window === 'undefined') return;
    this.isInitialized = true;

    // Record initial active timestamp on boot if logged in
    this.recordActivity();

    // Check if session had already expired while the user was away before this page load
    this.checkAndEnforceTimeout('site_reopen');

    // 1. Tab visibility changes (User switches tabs or minimizes browser)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.recordActivity();
      } else if (document.visibilityState === 'visible') {
        // User just returned to the tab
        this.checkAndEnforceTimeout('tab_returned');
        this.recordActivity();
      }
    });

    // 2. Window focus & blur
    window.addEventListener('blur', () => {
      this.recordActivity();
    });

    window.addEventListener('focus', () => {
      this.checkAndEnforceTimeout('window_focus');
      this.recordActivity();
    });

    // 3. Page unload & hide (when closing or navigating away)
    window.addEventListener('pagehide', () => {
      this.recordActivity();
    });

    window.addEventListener('beforeunload', () => {
      this.recordActivity();
    });

    // 4. User interaction events (throttled to avoid heavy CPU overhead)
    const interactionEvents: Array<keyof WindowEventMap> = [
      'mousedown',
      'keydown',
      'touchstart',
      'scroll',
      'click'
    ];

    interactionEvents.forEach((evt) => {
      window.addEventListener(evt, () => this.handleUserInteraction(), { passive: true });
    });

    // 5. Periodic Heartbeat Timer (every 5 seconds) to enforce 5-minute timeout even if tab is left open
    if (this.timerId) clearInterval(this.timerId);
    this.timerId = setInterval(() => {
      this.checkAndEnforceTimeout('heartbeat_inactivity');
    }, 5000);

    // 6. Cross-tab storage synchronization
    window.addEventListener('storage', (e) => {
      if (e.key === STORAGE_LAST_ACTIVE_KEY && e.newValue) {
        // Updated in another tab
      }
    });
  }

  private handleUserInteraction() {
    const now = Date.now();
    // Throttle writing to localStorage to once every 2 seconds
    if (now - this.lastActivityThrottle > 2000) {
      this.lastActivityThrottle = now;
      this.recordActivity();
    }
  }

  /**
   * Records the current timestamp as the user's latest active moment.
   */
  public recordActivity() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_LAST_ACTIVE_KEY, Date.now().toString());
    } catch {
      // Storage unavailable or full
    }
  }

  /**
   * Checks if more than 5 minutes have elapsed since the user last interacted or left.
   * If so and a user is logged in, cleanly terminates the session.
   */
  public checkAndEnforceTimeout(triggerContext: string): boolean {
    if (typeof localStorage === 'undefined') return false;

    const currentUser = systemDatabase.getCurrentUser();
    if (!currentUser) {
      return false; // No active session to invalidate
    }

    const rawLast = localStorage.getItem(STORAGE_LAST_ACTIVE_KEY);
    if (!rawLast) {
      this.recordActivity();
      return false;
    }

    const lastActiveTs = parseInt(rawLast, 10);
    if (isNaN(lastActiveTs)) {
      this.recordActivity();
      return false;
    }

    const elapsed = Date.now() - lastActiveTs;

    if (elapsed >= INACTIVITY_TIMEOUT_MS) {
      // 5 minutes (or more) have passed since user left or became inactive
      const notice = 'You were automatically logged out after 5 minutes of leaving the site for security protection.';
      
      try {
        localStorage.setItem(STORAGE_LOGOUT_NOTICE_KEY, notice);
      } catch {}

      // Log out user in database
      systemDatabase.logoutUser();

      // Notify all registered UI listeners
      this.logoutCallbacks.forEach((cb) => {
        try {
          cb(notice);
        } catch (err) {
          console.error('[SessionSecurityManager] Listener error:', err);
        }
      });

      console.warn(`[SessionSecurityManager] User session auto-terminated (${triggerContext}): elapsed ${Math.round(elapsed / 1000)}s >= 300s`);
      return true;
    }

    return false;
  }

  /**
   * Subscribe to auto-logout notification events.
   */
  public onAutoLogout(callback: (reason: string) => void): () => void {
    this.logoutCallbacks.add(callback);
    return () => {
      this.logoutCallbacks.delete(callback);
    };
  }

  /**
   * Consume and clear any pending logout notice message.
   */
  public consumeLogoutNotice(): string | null {
    if (typeof localStorage === 'undefined') return null;
    const notice = localStorage.getItem(STORAGE_LOGOUT_NOTICE_KEY);
    if (notice) {
      localStorage.removeItem(STORAGE_LOGOUT_NOTICE_KEY);
    }
    return notice;
  }

  /**
   * Clears security timestamps on explicit user logout.
   */
  public clearSessionTimers() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.removeItem(STORAGE_LAST_ACTIVE_KEY);
    } catch {}
  }

  // ==========================================
  // INPUT SANITIZATION & SECURITY VALIDATORS
  // ==========================================

  /**
   * Sanitizes and rigorously validates an email address:
   * - Trims whitespace
   * - Converts to lowercase
   * - Strips dangerous injection/script characters
   * - Enforces strict RFC 5322 regex and minimum length checks
   * - Rejects single-character inputs, dots, and malformed strings
   */
  public sanitizeEmail(email: string): { clean: string; isValid: boolean; error?: string } {
    if (!email || typeof email !== 'string') {
      return { clean: '', isValid: false, error: 'Email address is required.' };
    }

    const clean = email.trim().toLowerCase().replace(/[<>'"`;\\]/g, '');
    
    if (clean.length < 5) {
      return { clean, isValid: false, error: 'Email address is too short. Please enter your complete registered email.' };
    }

    if (!clean.includes('@') || clean.startsWith('@') || clean.endsWith('@')) {
      return { clean, isValid: false, error: 'Email address must contain a valid username and domain separated by @.' };
    }

    // Strict RFC 5322 compatible regex
    const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

    if (!emailRegex.test(clean)) {
      return { clean, isValid: false, error: 'Please enter a valid, well-formed email address (e.g. user@domain.com).' };
    }

    const parts = clean.split('@');
    if (parts.length !== 2 || parts[0].length < 1 || parts[1].length < 3 || !parts[1].includes('.')) {
      return { clean, isValid: false, error: 'Please enter a complete and valid domain (e.g. yourname@domain.com).' };
    }

    const domainParts = parts[1].split('.');
    const tld = domainParts[domainParts.length - 1];
    if (!tld || tld.length < 2) {
      return { clean, isValid: false, error: 'Email domain must have a valid extension (e.g., .com, .net, .org, .online).' };
    }

    return { clean, isValid: true };
  }

  /**
   * Validates full name fields to prevent single-letter or fake inputs.
   */
  public sanitizeName(name: string, fieldName = 'Name'): { clean: string; isValid: boolean; error?: string } {
    if (!name || typeof name !== 'string') {
      return { clean: '', isValid: false, error: `${fieldName} is required.` };
    }

    const clean = name.trim().replace(/[<>'"`;\\]/g, '');
    if (clean.length < 2) {
      return { clean, isValid: false, error: `${fieldName} must be at least 2 characters long.` };
    }

    if (!/^[a-zA-Z\s\-'.]+$/.test(clean)) {
      return { clean, isValid: false, error: `${fieldName} should contain only letters, hyphens, and apostrophes.` };
    }

    return { clean, isValid: true };
  }

  /**
   * Sanitizes generic text input against XSS, script injection, and SQL/NoSQL payload characters.
   */
  public sanitizeText(input: string): string {
    if (!input || typeof input !== 'string') return '';
    return input
      .trim()
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/[<>'"`;]/g, (char) => {
        switch (char) {
          case '<': return '&lt;';
          case '>': return '&gt;';
          case '"': return '&quot;';
          case "'": return '&#39;';
          case '`': return '&#96;';
          case ';': return '&#59;';
          default: return char;
        }
      });
  }

  /**
   * Validates password entry for accurate credential authentication.
   */
  public sanitizePassword(password: string): { clean: string; isValid: boolean; error?: string } {
    if (!password || typeof password !== 'string') {
      return { clean: '', isValid: false, error: 'Password is required to authenticate.' };
    }

    // Passwords should be trimmed of leading/trailing linebreaks and null bytes
    const clean = password.replace(/[\0\r\n]/g, '');

    if (clean.trim().length === 0) {
      return { clean: '', isValid: false, error: 'Password cannot be blank or whitespace-only.' };
    }

    if (clean.length < 3) {
      return { clean, isValid: false, error: 'Please enter your complete account password.' };
    }

    return { clean, isValid: true };
  }

  // ==========================================
  // RATE LIMITING & BRUTE FORCE DEFENSE
  // ==========================================

  private getRateLimitStore(): Record<string, { count: number; firstAttempt: number; lockedUntil: number | null }> {
    if (typeof localStorage === 'undefined') return {};
    try {
      const raw = localStorage.getItem(STORAGE_RATE_LIMIT_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  private saveRateLimitStore(store: Record<string, any>) {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_RATE_LIMIT_KEY, JSON.stringify(store));
    } catch {}
  }

  /**
   * Checks if an email / IP is currently rate-limited due to repeated incorrect password attempts.
   */
  public checkRateLimit(identifier: string): { isLocked: boolean; waitSeconds: number } {
    const cleanId = identifier.trim().toLowerCase();
    const store = this.getRateLimitStore();
    const entry = store[cleanId];

    if (!entry) return { isLocked: false, waitSeconds: 0 };

    const now = Date.now();

    // Check if lockout is active
    if (entry.lockedUntil && entry.lockedUntil > now) {
      const remainingSecs = Math.ceil((entry.lockedUntil - now) / 1000);
      return { isLocked: true, waitSeconds: remainingSecs };
    }

    // If lockout has expired or time window has passed (5 mins), reset count
    if (now - entry.firstAttempt > 5 * 60 * 1000) {
      delete store[cleanId];
      this.saveRateLimitStore(store);
      return { isLocked: false, waitSeconds: 0 };
    }

    return { isLocked: false, waitSeconds: 0 };
  }

  /**
   * Records a failed authentication attempt. Locks account access for 60 seconds after 5 consecutive failures.
   */
  public recordFailedAttempt(identifier: string): { isNowLocked: boolean; remainingAttempts: number; waitSeconds: number } {
    const cleanId = identifier.trim().toLowerCase();
    const store = this.getRateLimitStore();
    const now = Date.now();

    let entry = store[cleanId];
    if (!entry || now - entry.firstAttempt > 5 * 60 * 1000) {
      entry = { count: 1, firstAttempt: now, lockedUntil: null };
    } else {
      entry.count += 1;
    }

    const MAX_ATTEMPTS = 5;
    const LOCKOUT_DURATION_MS = 60 * 1000; // 60 seconds lockout

    if (entry.count >= MAX_ATTEMPTS) {
      entry.lockedUntil = now + LOCKOUT_DURATION_MS;
      store[cleanId] = entry;
      this.saveRateLimitStore(store);
      return { isNowLocked: true, remainingAttempts: 0, waitSeconds: 60 };
    }

    store[cleanId] = entry;
    this.saveRateLimitStore(store);

    return {
      isNowLocked: false,
      remainingAttempts: MAX_ATTEMPTS - entry.count,
      waitSeconds: 0
    };
  }

  /**
   * Resets rate-limit counter upon successful authentication.
   */
  public resetFailedAttempts(identifier: string) {
    const cleanId = identifier.trim().toLowerCase();
    const store = this.getRateLimitStore();
    if (store[cleanId]) {
      delete store[cleanId];
      this.saveRateLimitStore(store);
    }
  }
}

export const sessionSecurityManager = new SessionSecurityManager();
