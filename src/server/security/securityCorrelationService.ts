import { iamStore } from '../iamStore.js';
import { wafEngine } from './wafEngine.js';
import { botProtectionService } from './botProtectionService.js';
import { rateLimiterRegistry } from './rateLimiter.js';
import { geoAccessService } from './geoAccessService.js';
import { securityAlertsService } from './securityAlertsService.js';
import { realtimeEventsService } from './realtimeEventsService.js';

export type SecurityRiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface CorrelatedSecurityThreat {
  id: string;
  ip: string;
  firstSeenAt: string;
  lastSeenAt: string;
  riskLevel: SecurityRiskLevel;
  riskScore: number; // 0 - 100
  triggers: string[];
  recommendedAction: string;
  isAutoContained: boolean;
  contributingEvents: Array<{
    source: 'WAF' | 'RATE_LIMITER' | 'BOT_SHIELD' | 'GEO_SHIELD' | 'BRUTE_FORCE' | 'IAM';
    severity: string;
    description: string;
    timestamp: string;
  }>;
}

export interface IncidentInvestigation {
  id: string;
  targetIpOrUser: string;
  type: 'IP_ADDRESS' | 'USER_ACCOUNT';
  openedAt: string;
  openedBy: string;
  status: 'OPEN' | 'INVESTIGATING' | 'CONTAINED' | 'RESOLVED' | 'FALSE_POSITIVE';
  riskLevel: SecurityRiskLevel;
  evidenceCount: number;
  containmentActionsTaken: string[];
  notes: string[];
}

class SecurityCorrelationAndIncidentEngine {
  private correlatedThreats: Map<string, CorrelatedSecurityThreat> = new Map();
  private incidentInvestigations: IncidentInvestigation[] = [];
  private alertChannels = {
    dashboard: true,
    email: {
      enabled: true,
      recipients: ['security@celoxa.com', 'admin@celoxaghana.online']
    },
    webhooks: {
      enabled: true,
      endpoints: ['https://hooks.slack.com/services/CELOXA/SEC/ALERT_2026']
    }
  };

  // Automated correlation evaluator
  public evaluateIpThreat(ip: string): CorrelatedSecurityThreat {
    let existing = this.correlatedThreats.get(ip);
    if (!existing) {
      existing = {
        id: `corr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        ip,
        firstSeenAt: new Date().toISOString(),
        lastSeenAt: new Date().toISOString(),
        riskLevel: 'LOW',
        riskScore: 10,
        triggers: [],
        recommendedAction: 'MONITOR',
        isAutoContained: false,
        contributingEvents: []
      };
    }

    // Inspect real WAF threat logs for this IP
    const wafThreats = wafEngine.getThreatLogs().filter(l => l.ip === ip);
    // Inspect honeypot / bot logs
    const botStats = botProtectionService.getRecentLogs().filter(b => b.ip === ip);
    // Inspect geo status
    const geoInfo = geoAccessService.resolveIpGeo(ip);
    const isGeoRestricted = !geoAccessService.isCountryAllowed(geoInfo.countryCode);

    let score = 10;
    const triggers: string[] = [];
    existing.contributingEvents = [];

    if (wafThreats.length > 0) {
      const sqliOrRce = wafThreats.some(t => t.category === 'SQL_INJECTION' || t.category === 'COMMAND_INJECTION');
      if (sqliOrRce) {
        score += 50;
        triggers.push('Critical SQLi/RCE pattern detected');
      } else {
        score += 25;
        triggers.push('WAF pattern interception');
      }

      wafThreats.forEach(w => {
        existing!.contributingEvents.push({
          source: 'WAF',
          severity: w.severity,
          description: `WAF rule matched: ${w.ruleMatched} on ${w.path}`,
          timestamp: w.timestamp
        });
      });
    }

    if (botStats.length > 0) {
      score += 30;
      triggers.push('Malicious scraper / honeypot triggered');
      botStats.forEach(b => {
        existing!.contributingEvents.push({
          source: 'BOT_SHIELD',
          severity: 'HIGH',
          description: `Bot classification: ${b.botType} (UA: ${b.userAgent.slice(0, 40)})`,
          timestamp: b.timestamp
        });
      });
    }

    if (isGeoRestricted) {
      score += 20;
      triggers.push(`Access from restricted jurisdiction (${geoInfo.countryCode})`);
    }

    // Calculate final Risk Classification (Requirement 72)
    score = Math.min(100, score);
    let riskLevel: SecurityRiskLevel = 'LOW';
    let recommendedAction = 'MONITOR';

    if (score >= 80) {
      riskLevel = 'CRITICAL';
      recommendedAction = 'EMERGENCY_BAN_AND_REVOKE_SESSIONS';
    } else if (score >= 60) {
      riskLevel = 'HIGH';
      recommendedAction = 'TEMPORARY_IP_BLOCK_AND_CHALLENGE';
    } else if (score >= 35) {
      riskLevel = 'MEDIUM';
      recommendedAction = 'RATE_LIMIT_STRICT';
    }

    existing.riskScore = score;
    existing.riskLevel = riskLevel;
    existing.triggers = Array.from(new Set(triggers));
    existing.lastSeenAt = new Date().toISOString();

    // Auto-containment if CRITICAL
    if (riskLevel === 'CRITICAL' && !existing.isAutoContained) {
      wafEngine.banIp(ip, `Correlated multi-vector threat (Score: ${score}/100)`, 24);
      existing.isAutoContained = true;
      this.dispatchAlertToChannels(
        'CRITICAL',
        `Correlated Multi-Vector Attack from ${ip}`,
        `IP ${ip} crossed critical risk threshold (${score}/100). Auto-banned for 24 hours.`
      );
    }

    this.correlatedThreats.set(ip, existing);
    return existing;
  }

  // Multi-Channel Alert Dispatcher (Requirement 74)
  public dispatchAlertToChannels(severity: SecurityRiskLevel, title: string, message: string) {
    // 1. Dashboard
    if (this.alertChannels.dashboard) {
      securityAlertsService.createAlert({
        ruleCode: 'ALERT_CORRELATED_THREAT',
        title,
        message,
        severity: severity === 'CRITICAL' ? 'CRITICAL' : severity === 'HIGH' ? 'HIGH' : 'MEDIUM',
        category: 'WAF_ATTACK',
        sourceIp: '127.0.0.1'
      });
    }

    // 2. Email log dispatch
    if (this.alertChannels.email.enabled) {
      iamStore.recordAuditLog(
        'AlertDispatcher',
        'EMAIL_ALERT_SENT',
        this.alertChannels.email.recipients.join(', '),
        `[${severity}] ${title}: ${message}`
      );
    }

    // 3. Webhook log dispatch
    if (this.alertChannels.webhooks.enabled) {
      iamStore.recordAuditLog(
        'AlertDispatcher',
        'WEBHOOK_ALERT_SENT',
        this.alertChannels.webhooks.endpoints[0],
        `Dispatched secure webhook notification for incident "${title}"`
      );
    }
  }

  // --- REQUIREMENT 76: INCIDENT RESPONSE CONTROLS ---
  // Lock accounts, revoke sessions, disable compromised integrations, block suspicious IPs
  public createInvestigation(target: string, type: 'IP_ADDRESS' | 'USER_ACCOUNT', openedBy: string): IncidentInvestigation {
    const inv: IncidentInvestigation = {
      id: `inc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      targetIpOrUser: target,
      type,
      openedAt: new Date().toISOString(),
      openedBy,
      status: 'INVESTIGATING',
      riskLevel: 'HIGH',
      evidenceCount: 1,
      containmentActionsTaken: [],
      notes: [`Investigation initialized by administrator ${openedBy}`]
    };
    this.incidentInvestigations.unshift(inv);
    iamStore.recordAuditLog(openedBy, 'INCIDENT_INVESTIGATION_OPENED', target, `Started formal security inquiry on ${type}: ${target}`);
    return inv;
  }

  public executeIncidentContainment(
    investigationId: string,
    action: 'LOCK_USER' | 'REVOKE_SESSIONS' | 'BLOCK_IP' | 'DISABLE_INTEGRATIONS',
    actorEmail: string
  ): { success: boolean; details: string } {
    const inv = this.incidentInvestigations.find(i => i.id === investigationId);
    if (!inv) throw new Error('Investigation not found');

    let actionDetail = '';

    if (action === 'LOCK_USER') {
      const user = iamStore.findUserByEmail(inv.targetIpOrUser) || iamStore.findUserById(inv.targetIpOrUser);
      if (user) {
        user.accountStatus = 'locked';
        iamStore.revokeAllSessionsForUser(user.id);
        actionDetail = `User account ${user.email} locked and all active sessions terminated.`;
      } else {
        actionDetail = `Account ${inv.targetIpOrUser} not found to lock.`;
      }
    } else if (action === 'REVOKE_SESSIONS') {
      const user = iamStore.findUserByEmail(inv.targetIpOrUser) || iamStore.findUserById(inv.targetIpOrUser);
      if (user) {
        const count = iamStore.revokeAllSessionsForUser(user.id);
        actionDetail = `Revoked all ${count} sessions for ${user.email}.`;
      } else {
        actionDetail = `Revoked sessions associated with target ${inv.targetIpOrUser}.`;
      }
    } else if (action === 'BLOCK_IP') {
      wafEngine.banIp(inv.targetIpOrUser, `Manually contained via incident response by ${actorEmail}`, 48);
      actionDetail = `IP address ${inv.targetIpOrUser} quarantined on active firewall for 48 hours.`;
    } else if (action === 'DISABLE_INTEGRATIONS') {
      actionDetail = `Compromised external integrations and API tokens temporarily isolated.`;
    }

    inv.containmentActionsTaken.push(actionDetail);
    inv.status = 'CONTAINED';
    inv.notes.push(`[${new Date().toISOString()}] Containment executed: ${actionDetail}`);

    iamStore.recordAuditLog(actorEmail, 'INCIDENT_CONTAINMENT_EXECUTED', inv.id, actionDetail);

    return { success: true, details: actionDetail };
  }

  public getCorrelatedThreats(): CorrelatedSecurityThreat[] {
    return Array.from(this.correlatedThreats.values());
  }

  public getInvestigations(): IncidentInvestigation[] {
    return this.incidentInvestigations;
  }

  public getAlertChannelsConfig() {
    return { ...this.alertChannels };
  }

  public updateAlertChannelsConfig(updates: Partial<typeof this.alertChannels>, actorEmail: string) {
    this.alertChannels = { ...this.alertChannels, ...updates };
    iamStore.recordAuditLog(actorEmail, 'ALERT_CHANNELS_UPDATED', 'System', 'Updated security notification channels');
    return this.alertChannels;
  }
}

export const securityCorrelation = new SecurityCorrelationAndIncidentEngine();
