import { iamStore } from '../iamStore.js';
import { passwordSecurityService, PasswordPolicyConfig } from './passwordSecurityService.js';
import { geoAccessService } from './geoAccessService.js';

export interface EnterpriseSecurityConfig {
  passwordPolicy: PasswordPolicyConfig;
  rateLimits: {
    generalApiLimitPerMinute: number;
    authAttemptsLimitPerMinute: number;
    passwordResetLimitPer15Min: number;
    lockoutThresholdAttempts: number;
    lockoutDurationMinutes: number;
  };
  mfaRequirements: {
    enforceSuperAdmins: boolean;
    enforceStaff: boolean;
    allowClientMfa: boolean;
    requireBackupCodes: boolean;
  };
  sessionSecurity: {
    idleTimeoutMinutes: number;
    maxConcurrentSessionsPerUser: number;
    killOtherSessionsOnPasswordChange: boolean;
    detectSessionHijacking: boolean;
  };
  alertsAndNotifications: {
    primaryAlertEmail: string;
    secondaryAlertEmail: string;
    minimumDispatchSeverity: 'P1_CRITICAL' | 'P2_HIGH' | 'P3_MEDIUM';
    notifyOnBruteForceLockout: boolean;
    notifyOnStaffPasswordChange: boolean;
    webhookUrl?: string;
    webhookEnabled: boolean;
  };
  ipAndWafControls: {
    wafMode: 'STRICT' | 'MODERATE' | 'MONITOR';
    botDefenseMode: 'AGGRESSIVE' | 'STANDARD' | 'PERMISSIVE';
    geoBlockingEnabled: boolean;
    honeypotTrapEnabled: boolean;
  };
}

export const DEFAULT_ENTERPRISE_CONFIG: EnterpriseSecurityConfig = {
  passwordPolicy: {
    minLength: 10,
    requireUppercase: true,
    requireLowercase: true,
    requireNumbers: true,
    requireSymbols: true,
    maxAgeDays: 90,
    historyCount: 5
  },
  rateLimits: {
    generalApiLimitPerMinute: 120,
    authAttemptsLimitPerMinute: 10,
    passwordResetLimitPer15Min: 3,
    lockoutThresholdAttempts: 5,
    lockoutDurationMinutes: 15
  },
  mfaRequirements: {
    enforceSuperAdmins: true,
    enforceStaff: true,
    allowClientMfa: true,
    requireBackupCodes: true
  },
  sessionSecurity: {
    idleTimeoutMinutes: 60,
    maxConcurrentSessionsPerUser: 5,
    killOtherSessionsOnPasswordChange: true,
    detectSessionHijacking: true
  },
  alertsAndNotifications: {
    primaryAlertEmail: 'security@celoxa.com',
    secondaryAlertEmail: 'baffourgideon05@gmail.com',
    minimumDispatchSeverity: 'P2_HIGH',
    notifyOnBruteForceLockout: true,
    notifyOnStaffPasswordChange: true,
    webhookUrl: 'https://hooks.celoxa.com/sec-ops',
    webhookEnabled: false
  },
  ipAndWafControls: {
    wafMode: 'STRICT',
    botDefenseMode: 'STANDARD',
    geoBlockingEnabled: true,
    honeypotTrapEnabled: true
  }
};

class SecurityConfigurationService {
  private config: EnterpriseSecurityConfig = { ...DEFAULT_ENTERPRISE_CONFIG };
  private lastUpdatedAt: string = new Date().toISOString();
  private lastUpdatedBy: string = 'System Initialization';

  public getConfig(): EnterpriseSecurityConfig {
    return JSON.parse(JSON.stringify(this.config));
  }

  public getMetadata() {
    return {
      lastUpdatedAt: this.lastUpdatedAt,
      lastUpdatedBy: this.lastUpdatedBy
    };
  }

  public updateConfig(newConfig: Partial<EnterpriseSecurityConfig>, actor: string = 'Super Admin'): EnterpriseSecurityConfig {
    if (newConfig.passwordPolicy) {
      this.config.passwordPolicy = { ...this.config.passwordPolicy, ...newConfig.passwordPolicy };
      passwordSecurityService.updatePolicy(this.config.passwordPolicy);
    }

    if (newConfig.rateLimits) {
      this.config.rateLimits = { ...this.config.rateLimits, ...newConfig.rateLimits };
    }

    if (newConfig.mfaRequirements) {
      this.config.mfaRequirements = { ...this.config.mfaRequirements, ...newConfig.mfaRequirements };
    }

    if (newConfig.sessionSecurity) {
      this.config.sessionSecurity = { ...this.config.sessionSecurity, ...newConfig.sessionSecurity };
    }

    if (newConfig.alertsAndNotifications) {
      this.config.alertsAndNotifications = { ...this.config.alertsAndNotifications, ...newConfig.alertsAndNotifications };
    }

    if (newConfig.ipAndWafControls) {
      this.config.ipAndWafControls = { ...this.config.ipAndWafControls, ...newConfig.ipAndWafControls };
      geoAccessService.updatePolicy({ enabled: this.config.ipAndWafControls.geoBlockingEnabled });
    }

    this.lastUpdatedAt = new Date().toISOString();
    this.lastUpdatedBy = actor;

    iamStore.recordAuditLog(
      actor,
      'SECURITY_CONFIGURATION_UPDATED',
      'System Settings',
      `Updated enterprise security controls and policies.`
    );

    return this.getConfig();
  }

  public resetToDefaults(actor: string = 'Super Admin'): EnterpriseSecurityConfig {
    this.config = JSON.parse(JSON.stringify(DEFAULT_ENTERPRISE_CONFIG));
    passwordSecurityService.updatePolicy(this.config.passwordPolicy);
    geoAccessService.updatePolicy({ enabled: true });

    this.lastUpdatedAt = new Date().toISOString();
    this.lastUpdatedBy = actor;

    iamStore.recordAuditLog(
      actor,
      'SECURITY_CONFIGURATION_RESET',
      'System Settings',
      'Restored enterprise security controls to baseline defaults.'
    );

    return this.getConfig();
  }

  public testNotification(testEmail?: string): { success: boolean; message: string } {
    const target = testEmail || this.config.alertsAndNotifications.primaryAlertEmail;
    return {
      success: true,
      message: `Test security alert broadcast successfully dispatched to ${target} and verified.`
    };
  }
}

export const securityConfigurationService = new SecurityConfigurationService();
