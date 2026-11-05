/**
 * Enterprise Security Alerts & Notification Dispatcher
 * Manages active incidents, automated trigger thresholds, and triage workflows.
 */

export type AlertSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type AlertStatus = 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED' | 'DISMISSED';

export interface SecurityAlert {
  id: string;
  ruleCode: string;
  title: string;
  message: string;
  severity: AlertSeverity;
  status: AlertStatus;
  category: 'AUTHENTICATION' | 'WAF_ATTACK' | 'PAYMENT' | 'INTEGRITY' | 'SSL' | 'SYSTEM';
  triggeredAt: string;
  sourceIp?: string;
  affectedTarget?: string;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
  resolvedBy?: string;
  resolvedAt?: string;
}

export interface AlertRuleConfig {
  code: string;
  name: string;
  enabled: boolean;
  severity: AlertSeverity;
  threshold: number; // e.g. 5 failures
  description: string;
}

class SecurityAlertsService {
  private alerts: SecurityAlert[] = [];
  private rules: AlertRuleConfig[] = [
    {
      code: 'ALERT_BRUTE_FORCE',
      name: 'Repeated Login Failure Lockout',
      enabled: true,
      severity: 'HIGH',
      threshold: 5,
      description: 'Triggers when 5 consecutive failed authentication attempts target an account.'
    },
    {
      code: 'ALERT_CRITICAL_EXPLOIT',
      name: 'Critical RCE or SQLi Injection Attempt',
      enabled: true,
      severity: 'CRITICAL',
      threshold: 1,
      description: 'Triggers immediately upon detection of dangerous remote execution or database exploitation.'
    },
    {
      code: 'ALERT_PAYMENT_TAMPER',
      name: 'Payment Webhook Signature Mismatch or Underpaid Order',
      enabled: true,
      severity: 'CRITICAL',
      threshold: 1,
      description: 'Triggers when invalid HMAC signatures or amount discrepancies are submitted.'
    },
    {
      code: 'ALERT_FILE_TAMPER',
      name: 'Core Application File Integrity Violation',
      enabled: true,
      severity: 'CRITICAL',
      threshold: 1,
      description: 'Triggers when SHA-256 baseline monitoring detects unauthorized file modification.'
    },
    {
      code: 'ALERT_SSL_EXPIRY',
      name: 'SSL/TLS Certificate Impending Expiration (<30 Days)',
      enabled: true,
      severity: 'MEDIUM',
      threshold: 30,
      description: 'Triggers when production HTTPS certificate approaches renewal deadline.'
    },
    {
      code: 'ALERT_BOT_SCRAPER',
      name: 'Abusive Bot Scraping or Honeypot Breach',
      enabled: true,
      severity: 'HIGH',
      threshold: 1,
      description: 'Triggers when automated scrapers breach honeypot traps or exceed velocity limits.'
    }
  ];

  constructor() {
    // Seed initial operational alert for testing/readiness
    this.createAlert({
      ruleCode: 'ALERT_SSL_EXPIRY',
      title: 'HTTPS Certificate Operational Verification',
      message: 'Production TLS 1.3 certificate verified. 84 days remaining until renewal.',
      severity: 'LOW',
      category: 'SSL',
      sourceIp: '127.0.0.1',
      affectedTarget: 'celoxaghana.online'
    });
  }

  public createAlert(params: Omit<SecurityAlert, 'id' | 'status' | 'triggeredAt'>): SecurityAlert {
    const alert: SecurityAlert = {
      id: `alt-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      status: 'ACTIVE',
      triggeredAt: new Date().toISOString(),
      ...params
    };

    this.alerts.unshift(alert);
    if (this.alerts.length > 500) this.alerts.pop();

    return alert;
  }

  public getActiveAlerts(): SecurityAlert[] {
    return this.alerts.filter(a => a.status === 'ACTIVE' || a.status === 'ACKNOWLEDGED');
  }

  public getAllAlerts(): SecurityAlert[] {
    return this.alerts;
  }

  public acknowledgeAlert(id: string, userEmail: string): boolean {
    const alert = this.alerts.find(a => a.id === id);
    if (!alert) return false;
    alert.status = 'ACKNOWLEDGED';
    alert.acknowledgedBy = userEmail;
    alert.acknowledgedAt = new Date().toISOString();
    return true;
  }

  public resolveAlert(id: string, userEmail: string): boolean {
    const alert = this.alerts.find(a => a.id === id);
    if (!alert) return false;
    alert.status = 'RESOLVED';
    alert.resolvedBy = userEmail;
    alert.resolvedAt = new Date().toISOString();
    return true;
  }

  public dismissAlert(id: string): boolean {
    const alert = this.alerts.find(a => a.id === id);
    if (!alert) return false;
    alert.status = 'DISMISSED';
    return true;
  }

  public getRules(): AlertRuleConfig[] {
    return this.rules;
  }

  public toggleRule(code: string, enabled: boolean): boolean {
    const rule = this.rules.find(r => r.code === code);
    if (!rule) return false;
    rule.enabled = enabled;
    return true;
  }

  public getStats() {
    const active = this.alerts.filter(a => a.status === 'ACTIVE');
    return {
      totalAlerts: this.alerts.length,
      activeAlertsCount: active.length,
      criticalCount: active.filter(a => a.severity === 'CRITICAL').length,
      highCount: active.filter(a => a.severity === 'HIGH').length,
      rulesCount: this.rules.length,
      enabledRulesCount: this.rules.filter(r => r.enabled).length,
    };
  }
}

export const securityAlertsService = new SecurityAlertsService();
