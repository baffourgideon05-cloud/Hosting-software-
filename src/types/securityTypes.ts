export type DisasterCategory =
  | 'database_failure'
  | 'deployment_failure'
  | 'service_failure'
  | 'accidental_deletion'
  | 'security_incident';

export interface RecoveryRunbookStep {
  stepNumber: number;
  title: string;
  description: string;
  actionKey: string;
  automated: boolean;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'SKIPPED';
  executedAt?: string;
  outputLog?: string;
}

export interface DisasterPlaybook {
  id: DisasterCategory;
  category?: DisasterCategory;
  title: string;
  severity: 'P1_CRITICAL' | 'P2_HIGH' | 'P3_MEDIUM';
  description: string;
  targetRtoMinutes: number; // Recovery Time Objective
  targetRpoMinutes: number; // Recovery Point Objective
  status: 'HEALTHY' | 'DEGRADED' | 'DRILL_ACTIVE' | 'INCIDENT_ACTIVE';
  lastDrillAt: string;
  lastDrillStatus: 'PASSED' | 'FAILED' | 'NONE';
  steps: RecoveryRunbookStep[];
}

export interface SoftDeletedItem {
  id: string;
  entityType: 'user' | 'domain' | 'service' | 'invoice' | 'ticket' | 'order' | 'secret' | 'config';
  entityName: string;
  deletedAt: string;
  deletedBy: string;
  canRestore: boolean;
  serializedData: string;
}

export interface IncidentLockdownState {
  isLockdownActive: boolean;
  activatedAt?: string;
  activatedBy?: string;
  reason?: string;
  sessionsTerminatedCount?: number;
  strictWafEnforced?: boolean;
  readOnlyMode?: boolean;
}

export interface BackupRecord {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  type: 'manual' | 'daily_automated' | 'weekly_scheduled' | 'pre_disaster_safety';
  recordsCount: number;
  sizeBytes: number;
  sha256Checksum: string;
  isEncrypted: boolean;
  status: 'VERIFIED' | 'VALIDATING' | 'FAILED' | 'ARCHIVED';
  verifiedAt: string;
  creator: string;
  retentionDays?: number;
}

export interface BackupValidationCheck {
  backupId: string;
  timestamp: string;
  checksumMatches: boolean;
  decryptionSucceeded: boolean;
  recordIntegrityPassed: boolean;
  overallValid: boolean;
  diagnostics: string[];
}

export type ScanFrequency = 'daily' | 'weekly' | 'manual';

export interface ScanScheduleConfig {
  enabled: boolean;
  frequency: ScanFrequency;
  scheduledTimeUtc: string; // e.g. "02:00"
  dayOfWeek?: number; // 0 = Sunday, 1 = Monday, etc. (for weekly)
  targetSuites: {
    wafRules: boolean;
    sslCertificates: boolean;
    cveVulnerabilities: boolean;
    iamMfaCompliance: boolean;
    databaseShield: boolean;
    bruteForceAndLimits: boolean;
  };
  lastRunAt?: string;
  nextRunAt?: string;
  notifyOnCritical?: boolean;
  notificationEmail?: string;
}

export interface ScanRunResult {
  id: string;
  timestamp: string;
  frequency: ScanFrequency;
  initiatedBy: string; // 'scheduler' | 'admin'
  durationMs: number;
  totalChecksPassed: number;
  totalFindings: number;
  severityBreakdown: {
    critical: number;
    high: number;
    medium: number;
    low: number;
  };
  suiteResults: {
    suiteName: string;
    status: 'PASS' | 'WARNING' | 'FAIL';
    summary: string;
  }[];
}

export interface ThreatSummaryItem {
  threatType: string;
  count: number;
  mitigation: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
}

export interface ImportantSecurityEvent {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  details: string;
  severity: 'INFO' | 'WARNING' | 'ALERT';
}

export interface SecurityReport {
  id: string;
  generatedAt: string;
  timeframe: '24h' | '7d' | '30d' | 'custom' | '90d';
  systemHealthScore: number;
  overallStatus: 'OPTIMAL' | 'ELEVATED' | 'AT_RISK';
  threats: {
    totalThreatsMitigated: number;
    breakdown: ThreatSummaryItem[];
  };
  blockedRequests: {
    totalBlocked: number;
    byWaf: number;
    byBots: number;
    byRateLimits: number;
    byGeoFencing: number;
    byIpFirewall: number;
  };
  vulnerabilities: {
    totalFound: number;
    critical: number;
    high: number;
    medium: number;
    low: number;
    unresolvedCount?: number;
    cvesRemediated?: number;
  };
  authentication: {
    totalLogins?: number;
    failedAttempts?: number;
    successfulLogins: number;
    failedLogins: number;
    activeLockouts: number;
    mfaChallengesIssued: number;
    mfaVerifications?: number;
    accountLockouts?: number;
    passwordResets?: number;
    suspiciousSessionAlerts?: number;
  };
  systemHealth: {
    subsystemsOnlineCount: number;
    totalSubsystems: number;
    overallUptimePercent: number;
    uptimePercentage?: number;
    sslProtocol: string;
    sslDaysRemaining: number;
    databaseIntegrityVerified?: boolean;
    backupAgeHours?: number;
  };
  importantEvents: ImportantSecurityEvent[];
  recentImportantEvents?: ImportantSecurityEvent[];
}

export interface ScorePillarBreakdown {
  name: string;
  category: 'IAM' | 'NETWORK' | 'DATA' | 'VULNERABILITY';
  earnedScore: number;
  maxScore: number;
  weightPercent: number;
  items: {
    key: string;
    label: string;
    passed: boolean;
    points: number;
    maxPoints: number;
    description: string;
    remediationAction?: string;
  }[];
}

export interface SecurityScoreReport {
  overallScore: number; // 0 - 100
  grade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
  letterGrade?: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
  calculatedAt: string;
  generatedAt?: string;
  status: 'EXCELLENT' | 'GOOD' | 'NEEDS_IMPROVEMENT' | 'CRITICAL';
  pillars: ScorePillarBreakdown[];
  recommendations: {
    id: string;
    priority: 'HIGH' | 'MEDIUM' | 'LOW';
    pillar: string;
    title: string;
    description: string;
    actionKey: string;
  }[];
}

export interface PasswordPolicyConfig {
  minLength: number;
  requireUppercase: boolean;
  requireLowercase: boolean;
  requireNumbers: boolean;
  requireSymbols: boolean;
  maxAgeDays: number;
  historyCount: number;
}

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
    secondaryAlertEmail: 'soc@celoxa.com',
    minimumDispatchSeverity: 'P2_HIGH',
    notifyOnBruteForceLockout: true,
    notifyOnStaffPasswordChange: true,
    webhookEnabled: false
  },
  ipAndWafControls: {
    wafMode: 'STRICT',
    botDefenseMode: 'AGGRESSIVE',
    geoBlockingEnabled: true,
    honeypotTrapEnabled: true
  }
};

export interface SafeDevModeConfig {
  isSafeDevMode: boolean;
  allowMockGateways: boolean;
  sandboxPayments: boolean;
  dryRunProvisioning: boolean;
  strictSslBypassAllowed: boolean;
  simulatedLatencyMs: number;
}

export interface BackgroundJobClientRecord {
  id: string;
  type: string;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'RETRYING';
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';
  attempts: number;
  maxRetries: number;
  createdAt: string;
  updatedAt: string;
  lastError?: string;
}

export interface ServiceRenewalClientItem {
  id: string;
  userId: string;
  type: 'hosting' | 'domain';
  serviceName: string;
  domainName: string;
  expiryDate: string;
  renewalPriceGhs: number;
  autoRenew: boolean;
  status: 'active' | 'expiring_soon' | 'expired' | 'renewed' | 'cancelled';
  lastReminderSentAt?: string;
  remindersSentDays: number[];
}

export interface DeploymentClientRecord {
  deploymentId: string;
  version: string;
  gitCommit: string;
  deployedAt: string;
  deployedBy: string;
  status: 'ACTIVE' | 'ROLLED_BACK' | 'FAILED' | 'ARCHIVED';
  preDeploymentBackupId?: string;
  changelog: string[];
}

export interface CorrelatedThreatClientItem {
  id: string;
  ip: string;
  firstSeenAt: string;
  lastSeenAt: string;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  riskScore: number;
  triggers: string[];
  recommendedAction: string;
  isAutoContained: boolean;
  contributingEvents: Array<{
    source: string;
    severity: string;
    description: string;
    timestamp: string;
  }>;
}

export interface IncidentInvestigationClientItem {
  id: string;
  targetIpOrUser: string;
  type: 'IP_ADDRESS' | 'USER_ACCOUNT';
  openedAt: string;
  openedBy: string;
  status: 'OPEN' | 'INVESTIGATING' | 'CONTAINED' | 'RESOLVED' | 'FALSE_POSITIVE';
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  evidenceCount: number;
  containmentActionsTaken: string[];
  notes: string[];
}

export interface MaintenanceModeClientState {
  enabled: boolean;
  reason: string;
  activatedAt: string | null;
  activatedBy: string | null;
  allowedIpsCount: number;
}

