export interface FailedLoginRecord {
  id: string;
  timestamp: string;
  email: string;
  ip: string;
  userAgent: string;
  failureReason: string;
}

export interface LockoutRecord {
  key: string; // 'email:...' or 'ip:...'
  target: string;
  type: 'email' | 'ip';
  failedAttempts: number;
  lockedAt: string;
  lockedUntil: string;
  reason: string;
}

class BruteForceProtectionService {
  private failedAttemptsByTarget: Map<string, { count: number; lastAttempt: number }> = new Map();
  private lockouts: Map<string, LockoutRecord> = new Map();
  private failedLoginLogs: FailedLoginRecord[] = [];

  private readonly MAX_FAILED_ATTEMPTS = 5;
  private readonly LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes
  private readonly PROGRESSIVE_DELAY_THRESHOLD = 3;

  constructor() {
    // Cleanup expired lockouts periodically
    setInterval(() => this.cleanupExpiredLockouts(), 60000);
  }

  private cleanupExpiredLockouts() {
    const now = Date.now();
    for (const [key, record] of this.lockouts.entries()) {
      if (new Date(record.lockedUntil).getTime() < now) {
        this.lockouts.delete(key);
      }
    }
  }

  public isLocked(email: string, ip: string): { locked: boolean; reason?: string; retryAfterMinutes?: number } {
    const now = Date.now();
    this.cleanupExpiredLockouts();

    // Check IP lock
    const ipKey = `ip:${ip}`;
    const ipLock = this.lockouts.get(ipKey);
    if (ipLock && new Date(ipLock.lockedUntil).getTime() > now) {
      const remainingMs = new Date(ipLock.lockedUntil).getTime() - now;
      return {
        locked: true,
        reason: 'Too many failed login attempts from this network IP address.',
        retryAfterMinutes: Math.ceil(remainingMs / (60 * 1000))
      };
    }

    // Check Email account lock
    const emailKey = `email:${email.toLowerCase().trim()}`;
    const emailLock = this.lockouts.get(emailKey);
    if (emailLock && new Date(emailLock.lockedUntil).getTime() > now) {
      const remainingMs = new Date(emailLock.lockedUntil).getTime() - now;
      return {
        locked: true,
        reason: 'Account temporarily locked due to multiple consecutive failed passwords.',
        retryAfterMinutes: Math.ceil(remainingMs / (60 * 1000))
      };
    }

    return { locked: false };
  }

  public async applyProgressiveDelay(email: string, ip: string): Promise<void> {
    const emailKey = `email:${email.toLowerCase().trim()}`;
    const attempts = this.failedAttemptsByTarget.get(emailKey)?.count || 0;

    if (attempts >= this.PROGRESSIVE_DELAY_THRESHOLD) {
      // Add progressive artificial delay between 1.5s and 3s to deter rapid dictionary attacks
      const delayMs = Math.min(3000, 1500 + (attempts - 3) * 500);
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }

  public recordFailedAttempt(email: string, ip: string, userAgent: string, reason: string = 'Invalid password'): void {
    const now = Date.now();
    const cleanEmail = email.toLowerCase().trim();
    const emailKey = `email:${cleanEmail}`;
    const ipKey = `ip:${ip}`;

    // Update email count
    const emailData = this.failedAttemptsByTarget.get(emailKey) || { count: 0, lastAttempt: now };
    emailData.count += 1;
    emailData.lastAttempt = now;
    this.failedAttemptsByTarget.set(emailKey, emailData);

    // Update IP count
    const ipData = this.failedAttemptsByTarget.get(ipKey) || { count: 0, lastAttempt: now };
    ipData.count += 1;
    ipData.lastAttempt = now;
    this.failedAttemptsByTarget.set(ipKey, ipData);

    // Log event
    const log: FailedLoginRecord = {
      id: `fail-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      timestamp: new Date().toISOString(),
      email: cleanEmail,
      ip,
      userAgent,
      failureReason: reason
    };
    this.failedLoginLogs.unshift(log);
    if (this.failedLoginLogs.length > 300) {
      this.failedLoginLogs.pop();
    }

    // Check if account lockout threshold met
    if (emailData.count >= this.MAX_FAILED_ATTEMPTS) {
      const lockedUntil = new Date(now + this.LOCKOUT_DURATION_MS).toISOString();
      this.lockouts.set(emailKey, {
        key: emailKey,
        target: cleanEmail,
        type: 'email',
        failedAttempts: emailData.count,
        lockedAt: new Date().toISOString(),
        lockedUntil,
        reason: 'Repeated failed login attempts'
      });
    }

    // Check if IP lockout threshold met
    if (ipData.count >= this.MAX_FAILED_ATTEMPTS * 2) {
      const lockedUntil = new Date(now + this.LOCKOUT_DURATION_MS).toISOString();
      this.lockouts.set(ipKey, {
        key: ipKey,
        target: ip,
        type: 'ip',
        failedAttempts: ipData.count,
        lockedAt: new Date().toISOString(),
        lockedUntil,
        reason: 'Excessive password guessing from host IP'
      });
    }
  }

  public recordSuccessfulLogin(email: string, ip: string): void {
    const cleanEmail = email.toLowerCase().trim();
    this.failedAttemptsByTarget.delete(`email:${cleanEmail}`);
    this.lockouts.delete(`email:${cleanEmail}`);

    const ipKey = `ip:${ip}`;
    const ipData = this.failedAttemptsByTarget.get(ipKey);
    if (ipData && ipData.count > 0) {
      ipData.count = Math.max(0, ipData.count - 1);
    }
  }

  public unlockAccount(email: string): boolean {
    const clean = email.toLowerCase().trim();
    this.failedAttemptsByTarget.delete(`email:${clean}`);
    return this.lockouts.delete(`email:${clean}`);
  }

  public unlockIp(ip: string): boolean {
    this.failedAttemptsByTarget.delete(`ip:${ip}`);
    return this.lockouts.delete(`ip:${ip}`);
  }

  public getLockouts(): LockoutRecord[] {
    this.cleanupExpiredLockouts();
    return Array.from(this.lockouts.values());
  }

  public getFailedLogs(): FailedLoginRecord[] {
    return this.failedLoginLogs;
  }

  public getStats() {
    return {
      activeLockoutsCount: this.lockouts.size,
      totalRecentFailedAttempts: this.failedLoginLogs.length,
      topTargetedAccounts: Array.from(this.failedAttemptsByTarget.entries())
        .filter(([k]) => k.startsWith('email:'))
        .sort((a, b) => b[1].count - a[1].count)
        .slice(0, 5)
        .map(([k, v]) => ({ email: k.replace('email:', ''), failedCount: v.count }))
    };
  }
}

export const bruteForceProtection = new BruteForceProtectionService();
