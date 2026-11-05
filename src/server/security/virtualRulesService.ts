import { Request, Response, NextFunction } from 'express';
import { realtimeEventsService } from './realtimeEventsService.js';
import { iamStore } from '../iamStore.js';

/**
 * Enterprise Virtual Patching & Emergency Security Rules Engine
 * Deploys zero-day mitigation filters dynamically at runtime without restarting the server.
 */

export type VirtualPatchTarget = 'PATH' | 'HEADER' | 'QUERY' | 'BODY' | 'METHOD';
export type VirtualPatchAction = 'BLOCK_403' | 'DROP' | 'LOG_ONLY';

export interface VirtualSecurityRule {
  id: string;
  name: string;
  cveId?: string;
  description: string;
  target: VirtualPatchTarget;
  headerName?: string;
  pattern: string; // Regex string pattern
  action: VirtualPatchAction;
  enabled: boolean;
  hitCount: number;
  lastTriggeredAt?: string;
  createdAt: string;
  createdBy: string;
}

class VirtualRulesService {
  private rules: VirtualSecurityRule[] = [
    {
      id: 'vp-rule-001',
      name: 'Spring4Shell / ClassLoader Injection Hotfix',
      cveId: 'CVE-2022-22965',
      description: 'Emergency block for class.module.classLoader payloads targeting enterprise containers.',
      target: 'QUERY',
      pattern: 'class\\.module\\.classLoader|classLoader',
      action: 'BLOCK_403',
      enabled: true,
      hitCount: 0,
      createdAt: new Date().toISOString(),
      createdBy: 'System / Emergency SecOps'
    },
    {
      id: 'vp-rule-002',
      name: 'Log4j JNDI Lookup Header Probe Block',
      cveId: 'CVE-2021-44228',
      description: 'Blocks LDAP and JNDI lookups inside User-Agent and client request headers.',
      target: 'HEADER',
      headerName: 'user-agent',
      pattern: '\\$\\{jndi:(ldap|rmi|dns|nis):',
      action: 'BLOCK_403',
      enabled: true,
      hitCount: 0,
      createdAt: new Date().toISOString(),
      createdBy: 'System / Emergency SecOps'
    },
    {
      id: 'vp-rule-003',
      name: 'Actuator & Heap Dump Exposure Hotfix',
      cveId: 'CWE-200',
      description: 'Zero-lag block on unauthorized heapdump, env, and metrics exfiltration URLs.',
      target: 'PATH',
      pattern: '/(actuator/(heapdump|env|metrics|logfile)|druid/index\\.html)',
      action: 'BLOCK_403',
      enabled: true,
      hitCount: 0,
      createdAt: new Date().toISOString(),
      createdBy: 'System / Emergency SecOps'
    }
  ];

  public getRules(): VirtualSecurityRule[] {
    return this.rules;
  }

  public addRule(rule: Omit<VirtualSecurityRule, 'id' | 'hitCount' | 'createdAt'>): VirtualSecurityRule {
    const newRule: VirtualSecurityRule = {
      id: `vp-rule-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      hitCount: 0,
      createdAt: new Date().toISOString(),
      ...rule
    };
    this.rules.unshift(newRule);
    return newRule;
  }

  public updateRule(id: string, updates: Partial<VirtualSecurityRule>): boolean {
    const rule = this.rules.find(r => r.id === id);
    if (!rule) return false;
    Object.assign(rule, updates);
    return true;
  }

  public deleteRule(id: string): boolean {
    const idx = this.rules.findIndex(r => r.id === id);
    if (idx === -1) return false;
    this.rules.splice(idx, 1);
    return true;
  }

  public toggleRule(id: string, enabled: boolean): boolean {
    const rule = this.rules.find(r => r.id === id);
    if (!rule) return false;
    rule.enabled = enabled;
    return true;
  }

  /**
   * Request inspection middleware
   */
  public middleware() {
    return (req: Request, res: Response, next: NextFunction) => {
      // Skip asset routes
      if (
        req.path.startsWith('/@') ||
        req.path.startsWith('/src/') ||
        req.path.match(/\.(png|jpg|jpeg|gif|svg|css|js|woff2|ico)$/i)
      ) {
        return next();
      }

      for (const rule of this.rules) {
        if (!rule.enabled) continue;

        let contentToTest = '';
        try {
          if (rule.target === 'PATH') {
            contentToTest = req.originalUrl || req.path;
          } else if (rule.target === 'QUERY') {
            contentToTest = JSON.stringify(req.query || {});
          } else if (rule.target === 'HEADER' && rule.headerName) {
            contentToTest = String(req.headers[rule.headerName.toLowerCase()] || '');
          } else if (rule.target === 'BODY') {
            contentToTest = req.body && typeof req.body === 'object' ? JSON.stringify(req.body) : String(req.body || '');
          } else if (rule.target === 'METHOD') {
            contentToTest = req.method;
          }

          const regex = new RegExp(rule.pattern, 'i');
          if (regex.test(contentToTest)) {
            rule.hitCount++;
            rule.lastTriggeredAt = new Date().toISOString();

            const ip = req.ip || req.socket.remoteAddress || '127.0.0.1';

            // Record real-time event & audit log
            realtimeEventsService.recordEvent({
              severity: 'CRITICAL',
              category: 'WAF_INTERCEPTION',
              title: `Virtual Patch Triggered: ${rule.name}`,
              details: `Blocked payload matching emergency rule [${rule.id}] ${rule.cveId || ''} on ${rule.target}`,
              actor: 'Virtual Patch Shield',
              ipAddress: ip,
              target: req.originalUrl
            });

            iamStore.recordAuditLog(
              'Virtual Patch Shield',
              'VIRTUAL_PATCH_BLOCKED',
              rule.name,
              `Intercepted ${rule.id} from IP ${ip} on ${req.method} ${req.originalUrl}`
            );

            if (rule.action === 'BLOCK_403') {
              res.setHeader('X-Virtual-Patch-Blocked', rule.id);
              return res.status(403).json({
                error: 'Forbidden: Emergency Security Policy',
                code: 'VIRTUAL_PATCH_BLOCKED',
                patchId: rule.id,
                cve: rule.cveId,
                message: `Request was blocked by virtual security rule: ${rule.name}.`
              });
            } else if (rule.action === 'DROP') {
              req.socket.destroy();
              return;
            }
          }
        } catch {
          // If a user supplied invalid regex, continue safely
        }
      }

      next();
    };
  }

  public getStats() {
    const totalHits = this.rules.reduce((acc, r) => acc + r.hitCount, 0);
    return {
      totalRulesCount: this.rules.length,
      activeRulesCount: this.rules.filter(r => r.enabled).length,
      totalThreatsIntercepted: totalHits,
      lastTriggeredAt: this.rules.map(r => r.lastTriggeredAt).filter(Boolean).sort().reverse()[0] || null
    };
  }
}

export const virtualRulesService = new VirtualRulesService();
