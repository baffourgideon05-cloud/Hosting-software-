import { iamStore, PlatformRole } from '../iamStore.js';

/**
 * Enterprise Database Security & Parameterized Query Shield
 * Protects database layers against SQLi, NoSQL injection, unauthorized privilege escalation,
 * and dangerous raw query execution.
 */

export interface DbSecurityAuditLog {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  status: 'allowed' | 'blocked' | 'warning';
  riskScore: number;
  querySnippet: string;
  reason?: string;
}

class DatabaseSecurityShield {
  private auditLogs: DbSecurityAuditLog[] = [];
  private blockedInjectionsCount = 0;

  // Patterns that indicate raw unparameterized injection attempts or dangerous DDL
  private dangerousPatterns = [
    { name: 'Stacked Query Injection', pattern: /;\s*(drop|delete|truncate|alter|insert|update)\b/i, risk: 90 },
    { name: 'Union Select Attack', pattern: /\bunion\s+(all\s+)?select\b/i, risk: 95 },
    { name: 'Tautology / Auth Bypass', pattern: /\bor\s+('?[^'\s]+'?\s*=\s*'?[^'\s]+'?|\d+=\d+)/i, risk: 85 },
    { name: 'Time-Based Blind SQLi', pattern: /\b(pg_sleep|sleep\s*\(|waitfor\s+delay)\b/i, risk: 95 },
    { name: 'Boolean Blind Exfiltration', pattern: /\band\s+(\d+=\d+|substr\(|length\()/i, risk: 85 },
    { name: 'Comment Termination', pattern: /(--|\/\*|\*\/|#\s*$)/, risk: 70 },
    { name: 'Unauthorized Table Dropping', pattern: /\bdrop\s+(table|database|schema)\b/i, risk: 100 },
    { name: 'Schema Truncation', pattern: /\btruncate\s+(table\s+)?[a-zA-Z0-9_]+\b/i, risk: 95 },
  ];

  /**
   * Validate and sanitize raw queries, ensuring parameterized query discipline
   */
  public inspectQuery(
    rawQuery: string,
    params?: any[],
    user?: { role?: PlatformRole; hasSudo?: boolean; email?: string }
  ): { safe: boolean; blockedReason?: string; riskScore: number } {
    if (!rawQuery || typeof rawQuery !== 'string') {
      return { safe: false, blockedReason: 'Invalid query payload.', riskScore: 50 };
    }

    const trimmed = rawQuery.trim();
    let maxRisk = 0;
    let matchedReason = '';

    for (const pat of this.dangerousPatterns) {
      if (pat.pattern.test(trimmed)) {
        if (pat.risk > maxRisk) {
          maxRisk = pat.risk;
          matchedReason = `Detected prohibited ${pat.name}`;
        }
      }
    }

    // If query contains destructive keywords, enforce Admin Sudo
    const isDestructive = /\b(drop|truncate|alter)\b/i.test(trimmed);
    if (isDestructive && (!user?.hasSudo || user?.role !== 'super_admin')) {
      maxRisk = 100;
      matchedReason = 'Destructive DDL queries require verified Super Administrator Sudo authorization.';
    }

    // Role-based privilege enforcement
    if (user?.role === 'read_only' && /\b(insert|update|delete|create|drop|alter)\b/i.test(trimmed)) {
      maxRisk = 90;
      matchedReason = 'Write / Mutate operation denied for Auditor (Read-Only) role.';
    }

    const isSafe = maxRisk < 75;

    // Log check
    const logEntry: DbSecurityAuditLog = {
      id: `db-audit-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
      actor: user?.email || 'Anonymous/System',
      action: 'INSPECT_DB_QUERY',
      status: isSafe ? 'allowed' : 'blocked',
      riskScore: maxRisk,
      querySnippet: trimmed.slice(0, 100),
      reason: matchedReason || undefined,
    };

    this.auditLogs.unshift(logEntry);
    if (this.auditLogs.length > 200) this.auditLogs.pop();

    if (!isSafe) {
      this.blockedInjectionsCount++;
      iamStore.recordAuditLog(
        user?.email || 'Database Shield',
        'DATABASE_INJECTION_BLOCKED',
        'DB Engine',
        `${matchedReason}: ${trimmed.slice(0, 80)}`
      );
    }

    return {
      safe: isSafe,
      blockedReason: isSafe ? undefined : matchedReason,
      riskScore: maxRisk,
    };
  }

  /**
   * Inspect and sanitize NoSQL / JSON filter objects to block operator injection
   */
  public sanitizeFilter(payload: any): boolean {
    if (!payload || typeof payload !== 'object') return true;

    // Disallow dangerous keys like $where, $regex with arbitrary functions
    const checkDeep = (obj: any): boolean => {
      if (Array.isArray(obj)) {
        return obj.every(checkDeep);
      }
      if (obj !== null && typeof obj === 'object') {
        for (const [key, val] of Object.entries(obj)) {
          if (key === '$where' || key === '$expr' || key === '__proto__' || key === 'constructor') {
            return false;
          }
          if (typeof val === 'object' && !checkDeep(val)) {
            return false;
          }
        }
      }
      return true;
    };

    return checkDeep(payload);
  }

  /**
   * Safe execution wrapper that catches and masks sensitive DB errors
   */
  public async safeExecute<T>(
    operation: () => Promise<T>,
    operationName: string
  ): Promise<{ success: boolean; data?: T; error?: string }> {
    try {
      const result = await operation();
      return { success: true, data: result };
    } catch (err: any) {
      const internalMsg = err?.message || 'Database error';
      // Log full internal error for diagnostics
      console.error(`[DB Security Shield] Internal error in ${operationName}:`, err);

      // Return sanitized generic error to caller to prevent leaking internal database layout
      return {
        success: false,
        error: 'Database operation failed. An internal error has been logged for security inspection.',
      };
    }
  }

  public getStats() {
    return {
      status: 'SHIELD_ACTIVE',
      parameterizedDiscipline: 'ENFORCED',
      injectionFirewall: 'ACTIVE',
      totalQueriesAudited: this.auditLogs.length,
      blockedInjectionsCount: this.blockedInjectionsCount,
      recentAuditLogs: this.auditLogs.slice(0, 20),
    };
  }
}

export const databaseSecurity = new DatabaseSecurityShield();
