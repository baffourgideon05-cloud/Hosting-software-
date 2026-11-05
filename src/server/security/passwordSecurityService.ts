import crypto from 'crypto';

export interface PasswordPolicyConfig {
  minLength: number;
  requireUppercase: boolean;
  requireLowercase: boolean;
  requireNumbers: boolean;
  requireSymbols: boolean;
  maxAgeDays: number;
  historyCount: number; // prevent reusing last N passwords
}

export const DEFAULT_PASSWORD_POLICY: PasswordPolicyConfig = {
  minLength: 10,
  requireUppercase: true,
  requireLowercase: true,
  requireNumbers: true,
  requireSymbols: true,
  maxAgeDays: 90,
  historyCount: 5
};

// Common breached or insecure passwords blacklist
const COMMON_PASSWORDS_BLACKLIST = new Set([
  'password', 'password123', 'admin', 'admin123', 'admin2026', 'celoxa2026',
  '12345678', '123456789', '1234567890', 'qwerty', 'qwertyuiop', 'welcome',
  'welcome123', 'letmein', 'letmein123', 'monkey', 'iloveyou', 'sunshine',
  'dragon', 'football', 'master', 'shadow', 'superman', 'trustno1', 'secret'
]);

export interface PasswordValidationResult {
  isValid: boolean;
  score: number; // 0 - 100
  errors: string[];
  rules: {
    minLength: boolean;
    hasUppercase: boolean;
    hasLowercase: boolean;
    hasNumber: boolean;
    hasSymbol: boolean;
    notCommon: boolean;
  };
}

class PasswordSecurityService {
  private policy: PasswordPolicyConfig = { ...DEFAULT_PASSWORD_POLICY };
  // User ID to array of hashed previous passwords
  private passwordHistory: Map<string, string[]> = new Map();
  // User ID to last changed timestamp
  private passwordChangedAt: Map<string, string> = new Map();

  public getPolicy(): PasswordPolicyConfig {
    return { ...this.policy };
  }

  public updatePolicy(newPolicy: Partial<PasswordPolicyConfig>) {
    this.policy = { ...this.policy, ...newPolicy };
  }

  /**
   * Cryptographic salted hash for passwords
   * Uses SHA-256 with an application-specific cryptographic salt
   */
  public hashPassword(password: string, userSalt: string = 'celoxa_secure_iam_salt_2026'): string {
    return crypto.createHash('sha256').update(password + userSalt).digest('hex');
  }

  /**
   * Validate password against system requirements and policy
   */
  public validatePassword(password: string): PasswordValidationResult {
    const errors: string[] = [];
    const minLen = password.length >= this.policy.minLength;
    const hasUpper = /[A-Z]/.test(password);
    const hasLower = /[a-z]/.test(password);
    const hasNum = /[0-9]/.test(password);
    const hasSym = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);
    const isCommon = COMMON_PASSWORDS_BLACKLIST.has(password.toLowerCase().trim());

    if (!minLen) {
      errors.push(`Password must be at least ${this.policy.minLength} characters in length.`);
    }
    if (this.policy.requireUppercase && !hasUpper) {
      errors.push('Password must contain at least one uppercase letter (A-Z).');
    }
    if (this.policy.requireLowercase && !hasLower) {
      errors.push('Password must contain at least one lowercase letter (a-z).');
    }
    if (this.policy.requireNumbers && !hasNum) {
      errors.push('Password must contain at least one numerical digit (0-9).');
    }
    if (this.policy.requireSymbols && !hasSym) {
      errors.push('Password must contain at least one special symbol (!@#$%^&*).');
    }
    if (isCommon) {
      errors.push('Password is too common and easily guessed. Please select a more unique password.');
    }

    let score = 0;
    if (minLen) score += 20;
    if (password.length >= 12) score += 10;
    if (hasUpper) score += 20;
    if (hasLower) score += 15;
    if (hasNum) score += 15;
    if (hasSym) score += 20;
    if (isCommon) score = Math.min(score, 20);

    return {
      isValid: errors.length === 0,
      score: Math.min(100, score),
      errors,
      rules: {
        minLength: minLen,
        hasUppercase: hasUpper,
        hasLowercase: hasLower,
        hasNumber: hasNum,
        hasSymbol: hasSym,
        notCommon: !isCommon
      }
    };
  }

  /**
   * Check if the new password has been used recently by this user
   */
  public checkPasswordReuse(userId: string, newPasswordHash: string): boolean {
    const history = this.passwordHistory.get(userId) || [];
    return history.includes(newPasswordHash);
  }

  /**
   * Record a password change in user history and update timestamp
   */
  public recordPasswordChange(userId: string, newPasswordHash: string) {
    const history = this.passwordHistory.get(userId) || [];
    history.unshift(newPasswordHash);
    if (history.length > this.policy.historyCount) {
      history.splice(this.policy.historyCount);
    }
    this.passwordHistory.set(userId, history);
    this.passwordChangedAt.set(userId, new Date().toISOString());
  }

  /**
   * Check if user's password has expired based on policy
   */
  public isPasswordExpired(userId: string): { isExpired: boolean; daysRemaining: number } {
    if (this.policy.maxAgeDays <= 0) {
      return { isExpired: false, daysRemaining: 999 };
    }
    const changedAtStr = this.passwordChangedAt.get(userId);
    if (!changedAtStr) {
      // Default to fresh
      return { isExpired: false, daysRemaining: this.policy.maxAgeDays };
    }

    const changedAt = new Date(changedAtStr).getTime();
    const elapsedDays = (Date.now() - changedAt) / (1000 * 60 * 60 * 24);
    const daysRemaining = Math.max(0, Math.round(this.policy.maxAgeDays - elapsedDays));

    return {
      isExpired: elapsedDays >= this.policy.maxAgeDays,
      daysRemaining
    };
  }

  public getPasswordChangedAt(userId: string): string | null {
    return this.passwordChangedAt.get(userId) || null;
  }
}

export const passwordSecurityService = new PasswordSecurityService();
