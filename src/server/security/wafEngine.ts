import { Request, Response, NextFunction } from 'express';

export type ThreatCategory = 
  | 'SQL_INJECTION' 
  | 'CROSS_SITE_SCRIPTING' 
  | 'PATH_TRAVERSAL' 
  | 'COMMAND_INJECTION' 
  | 'SENSITIVE_PROBE' 
  | 'MALICIOUS_BOT' 
  | 'SUSPICIOUS_PAYLOAD';

export type ThreatSeverity = 'low' | 'medium' | 'high' | 'critical';

export interface WafThreatLog {
  id: string;
  timestamp: string;
  ip: string;
  method: string;
  path: string;
  category: ThreatCategory;
  severity: ThreatSeverity;
  ruleMatched: string;
  snippet: string;
  actionTaken: 'blocked' | 'flagged' | 'ip_banned';
  userAgent: string;
}

export interface BannedIpRecord {
  ip: string;
  reason: string;
  bannedAt: string;
  expiresAt: string; // ISO String
  attackCount: number;
}

export interface WafRule {
  id: string;
  name: string;
  category: ThreatCategory;
  severity: ThreatSeverity;
  description: string;
  enabled: boolean;
  patterns: RegExp[];
}

class WafEngine {
  private threatLogs: WafThreatLog[] = [];
  private bannedIps: Map<string, BannedIpRecord> = new Map();
  private whitelistedIps: Set<string> = new Set();
  private ipAttackWindow: Map<string, { count: number; firstAt: number }> = new Map();

  // Configurable WAF Rules
  public rules: WafRule[] = [
    {
      id: 'waf-sqli-01',
      name: 'SQL Injection Defense',
      category: 'SQL_INJECTION',
      severity: 'critical',
      description: 'Detects classical and blind SQL injection payloads, UNION extracts, and comment truncations.',
      enabled: true,
      patterns: [
        /(\b(union(\s+all)?\s+select|select\s+.*\s+from|insert\s+into\s+.*values|drop\s+table|delete\s+from|update\s+.*set)\b)/i,
        /('(\s*or\s*|\s*and\s*)'?\d+'?\s*=\s*'?\d+)/i,
        /('(\s*or\s*|\s*and\s*)'?true'?\s*=\s*'?true'?)/i,
        /(;\s*drop\s+|;\s*shutdown|;\s*truncate)/i,
        /(benchmark\s*\(\s*\d+\s*,|sleep\s*\(\s*\d+\s*\))/i,
        /(information_schema|load_file|into\s+outfile|into\s+dumpfile)/i
      ]
    },
    {
      id: 'waf-xss-01',
      name: 'Cross-Site Scripting (XSS) Filter',
      category: 'CROSS_SITE_SCRIPTING',
      severity: 'high',
      description: 'Blocks embedded script tags, JavaScript URI vectors, SVG event handlers, and eval constructs.',
      enabled: true,
      patterns: [
        /<script\b[^>]*>([\s\S]*?)<\/script>/i,
        /<iframe\b[^>]*>/i,
        /javascript\s*:\s*[^\s]+/i,
        /\bon(error|load|click|mouseover|submit|focus|blur|change)\s*=/i,
        /<svg\b[^>]*\bon\w+\s*=/i,
        /<img\b[^>]*\bonerror\s*=/i,
        /eval\s*\(\s*.*?\s*\)/i,
        /document\.(cookie|location|write)/i
      ]
    },
    {
      id: 'waf-traversal-01',
      name: 'Path Traversal & LFI Filter',
      category: 'PATH_TRAVERSAL',
      severity: 'critical',
      description: 'Prevents relative directory traversal attempts to access sensitive system files.',
      enabled: true,
      patterns: [
        /(\.\.\/|\.\.\\){2,}/,
        /(\%2e\%2e\%2f|\%2e\%2e\/|\.\.\%2f)/i,
        /(\/etc\/(passwd|shadow|hosts|issue))/i,
        /(c:\\windows\\system32|boot\.ini|win\.ini)/i,
        /(\/proc\/self\/environ|\/proc\/version)/i
      ]
    },
    {
      id: 'waf-rce-01',
      name: 'Remote Command Execution (RCE)',
      category: 'COMMAND_INJECTION',
      severity: 'critical',
      description: 'Intercepts shell pipelines, subshells, curl/wget execution, and command chaining.',
      enabled: true,
      patterns: [
        /(;\s*(cat|ls|id|whoami|pwd|uname|chmod|rm\s+-rf)\b)/i,
        /(\|\s*(cat|ls|id|whoami|bash|sh|zsh|curl|wget)\b)/i,
        /(`.*?(whoami|id|cat\s+\/etc|uname).*?`)/i,
        /(\$\(\s*(whoami|id|cat\s+\/etc|uname)\s*\))/i,
        /(powershell\.exe|cmd\.exe\s+\/c)/i
      ]
    },
    {
      id: 'waf-probe-01',
      name: 'Sensitive Infrastructure Probe Defense',
      category: 'SENSITIVE_PROBE',
      severity: 'high',
      description: 'Blocks scanners hunting for exposed config files, .env, git repositories, or WordPress scripts.',
      enabled: true,
      patterns: [
        /(\.env|\.git(\/|\b)|\.aws\/|\.ssh\/|\.docker\/)/i,
        /(\/wp-admin|\/wp-login\.php|\/xmlrpc\.php|\/wp-content)/i,
        /(\/phpmyadmin|\/pma|\/adminer|\/myadmin)/i,
        /(\/actuator\/health|\/api\/v1\/swagger\.json|\/\.well-known\/security\.txt)/i,
        /(\/\.ds_store|\/web\.config|\/server-status)/i
      ]
    },
    {
      id: 'waf-bot-01',
      name: 'Automated Vulnerability Scanner Detection',
      category: 'MALICIOUS_BOT',
      severity: 'high',
      description: 'Identifies known security auditing bots, automated exploit frameworks, and suspicious scanners.',
      enabled: true,
      patterns: [
        /(sqlmap|nikto|wpscan|acunetix|nessus|masscan|zgrab|nmap|dirbuster|gobuster)/i
      ]
    }
  ];

  constructor() {
    // Periodically prune expired IP bans (every 60 seconds)
    setInterval(() => this.cleanupExpiredBans(), 60000);
  }

  public getClientIp(req: Request): string {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string') {
      return forwarded.split(',')[0].trim();
    }
    return req.ip || req.socket.remoteAddress || '127.0.0.1';
  }

  public isIpBanned(ip: string): boolean {
    const record = this.bannedIps.get(ip);
    if (!record) return false;

    if (new Date(record.expiresAt).getTime() < Date.now()) {
      this.bannedIps.delete(ip);
      return false;
    }
    return true;
  }

  public banIp(ip: string, reason: string, durationMinutes: number = 60) {
    if (this.whitelistedIps.has(ip)) return;
    const expiresAt = new Date(Date.now() + durationMinutes * 60 * 1000).toISOString();
    const existing = this.bannedIps.get(ip);
    this.bannedIps.set(ip, {
      ip,
      reason,
      bannedAt: new Date().toISOString(),
      expiresAt,
      attackCount: (existing?.attackCount || 0) + 1
    });
  }

  public unbanIp(ip: string): boolean {
    return this.bannedIps.delete(ip);
  }

  public getBannedIps(): BannedIpRecord[] {
    this.cleanupExpiredBans();
    return Array.from(this.bannedIps.values());
  }

  public addWhitelistIp(ip: string) {
    this.whitelistedIps.add(ip);
    this.bannedIps.delete(ip);
  }

  public removeWhitelistIp(ip: string) {
    this.whitelistedIps.delete(ip);
  }

  public getWhitelistedIps(): string[] {
    return Array.from(this.whitelistedIps);
  }

  private cleanupExpiredBans() {
    const now = Date.now();
    for (const [ip, record] of this.bannedIps.entries()) {
      if (new Date(record.expiresAt).getTime() < now) {
        this.bannedIps.delete(ip);
      }
    }
  }

  public logThreat(threat: Omit<WafThreatLog, 'id' | 'timestamp'>) {
    const log: WafThreatLog = {
      id: `waf-log-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      timestamp: new Date().toISOString(),
      ...threat
    };

    this.threatLogs.unshift(log);
    if (this.threatLogs.length > 500) {
      this.threatLogs.pop();
    }

    // IP Attack rate monitoring
    const now = Date.now();
    const windowData = this.ipAttackWindow.get(threat.ip) || { count: 0, firstAt: now };
    if (now - windowData.firstAt > 10 * 60 * 1000) {
      windowData.count = 1;
      windowData.firstAt = now;
    } else {
      windowData.count += 1;
    }
    this.ipAttackWindow.set(threat.ip, windowData);

    // Auto-ban if >= 5 malicious attacks within 10 minutes
    if (windowData.count >= 5) {
      this.banIp(threat.ip, `Automated WAF defense: Exceeded attack threshold (${windowData.count} attacks in 10 mins)`, 60);
    }
  }

  public getThreatLogs(): WafThreatLog[] {
    return this.threatLogs;
  }

  public clearThreatLogs() {
    this.threatLogs = [];
  }

  /**
   * Inspects a string payload against all active WAF rules
   */
  public inspectPayload(content: string, sourceName: string): { matched: boolean; rule?: WafRule; snippet?: string } {
    if (!content || typeof content !== 'string') return { matched: false };

    for (const rule of this.rules) {
      if (!rule.enabled) continue;
      for (const pattern of rule.patterns) {
        const match = content.match(pattern);
        if (match) {
          return {
            matched: true,
            rule,
            snippet: `${sourceName}: "${match[0].slice(0, 100)}"`
          };
        }
      }
    }

    return { matched: false };
  }

  /**
   * Express Middleware that scans incoming requests
   */
  public middleware() {
    return (req: Request, res: Response, next: NextFunction) => {
      const ip = this.getClientIp(req);

      // Check if IP is in whitelist
      if (this.whitelistedIps.has(ip)) {
        return next();
      }

      // Check if IP is currently banned
      if (this.isIpBanned(ip)) {
        const record = this.bannedIps.get(ip);
        return res.status(403).json({
          error: 'Access Denied by Celoxa Web Application Firewall',
          code: 'IP_BLOCKED',
          details: `Your IP address has been temporarily restricted due to suspicious activities. Reason: ${record?.reason || 'Threat detected'}`,
          expiresAt: record?.expiresAt
        });
      }

      const userAgent = req.headers['user-agent'] || '';

      // 1. Scan User-Agent for known scanning tools
      const uaCheck = this.inspectPayload(userAgent, 'User-Agent Header');
      if (uaCheck.matched && uaCheck.rule) {
        this.logThreat({
          ip,
          method: req.method,
          path: req.originalUrl,
          category: uaCheck.rule.category,
          severity: uaCheck.rule.severity,
          ruleMatched: uaCheck.rule.name,
          snippet: uaCheck.snippet || userAgent,
          actionTaken: 'blocked',
          userAgent
        });

        return res.status(403).json({
          error: 'Forbidden by WAF',
          code: 'MALICIOUS_CLIENT_DETECTED',
          message: 'Automated vulnerability scanner rejected.'
        });
      }

      // 2. Scan URL and Query String
      let fullUrl = req.originalUrl;
      try {
        fullUrl = decodeURIComponent(req.originalUrl);
      } catch {
        fullUrl = req.originalUrl;
      }
      const urlCheck = this.inspectPayload(fullUrl, 'URL/Query');
      if (urlCheck.matched && urlCheck.rule) {
        this.logThreat({
          ip,
          method: req.method,
          path: req.originalUrl,
          category: urlCheck.rule.category,
          severity: urlCheck.rule.severity,
          ruleMatched: urlCheck.rule.name,
          snippet: urlCheck.snippet || fullUrl,
          actionTaken: 'blocked',
          userAgent
        });

        return res.status(403).json({
          error: 'Forbidden by WAF',
          code: 'MALICIOUS_REQUEST_BLOCKED',
          message: `Request contained prohibited ${urlCheck.rule.name} syntax.`
        });
      }

      // 3. Scan JSON Body (if present, except simulation and inspector endpoints)
      if (
        req.originalUrl.includes('/api/security/waf/simulate') ||
        req.originalUrl.includes('/api/security/database/inspect-query') ||
        req.originalUrl.includes('/api/security/files/upload')
      ) {
        return next();
      }

      if (req.body && typeof req.body === 'object') {
        const bodyStr = JSON.stringify(req.body);
        const bodyCheck = this.inspectPayload(bodyStr, 'Request Body');
        if (bodyCheck.matched && bodyCheck.rule) {
          this.logThreat({
            ip,
            method: req.method,
            path: req.originalUrl,
            category: bodyCheck.rule.category,
            severity: bodyCheck.rule.severity,
            ruleMatched: bodyCheck.rule.name,
            snippet: bodyCheck.snippet || 'Prohibited payload in body',
            actionTaken: 'blocked',
            userAgent
          });

          return res.status(403).json({
            error: 'Forbidden by WAF',
            code: 'MALICIOUS_BODY_BLOCKED',
            message: `Request payload rejected by ${bodyCheck.rule.name}.`
          });
        }
      }

      next();
    };
  }

  public toggleRule(ruleId: string, enabled?: boolean): boolean {
    const rule = this.rules.find(r => r.id === ruleId);
    if (!rule) return false;
    rule.enabled = enabled !== undefined ? enabled : !rule.enabled;
    return true;
  }

  public simulateInspection(payload: string, source: string = 'Simulation') {
    const check = this.inspectPayload(payload, source);
    return {
      blocked: check.matched,
      ruleMatched: check.rule?.name || null,
      category: check.rule?.category || null,
      severity: check.rule?.severity || null,
      snippet: check.snippet || null,
      message: check.matched 
        ? `WAF intercepted threat: Pattern matched [${check.rule?.name}]` 
        : 'Payload passed WAF inspection without triggering threat rules.'
    };
  }

  public getStats() {
    const totalThreats = this.threatLogs.length;
    const criticalThreats = this.threatLogs.filter(t => t.severity === 'critical').length;
    const sqliCount = this.threatLogs.filter(t => t.category === 'SQL_INJECTION').length;
    const xssCount = this.threatLogs.filter(t => t.category === 'CROSS_SITE_SCRIPTING').length;
    const probeCount = this.threatLogs.filter(t => t.category === 'SENSITIVE_PROBE').length;
    const rceCount = this.threatLogs.filter(t => t.category === 'COMMAND_INJECTION').length;

    return {
      status: 'active',
      activeRulesCount: this.rules.filter(r => r.enabled).length,
      totalRulesCount: this.rules.length,
      totalThreatsBlocked: totalThreats,
      bannedIpsCount: this.bannedIps.size,
      criticalThreats,
      categories: {
        sqlInjection: sqliCount,
        xss: xssCount,
        probes: probeCount,
        rce: rceCount,
        other: totalThreats - (sqliCount + xssCount + probeCount + rceCount)
      }
    };
  }
}

export const wafEngine = new WafEngine();
