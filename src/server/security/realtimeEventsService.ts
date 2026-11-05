/**
 * Enterprise Real-Time Security Event Feed & Unified Audit Log
 * Broadcasts live attacks, blocks, administrator actions, and security events.
 */

export type SecurityEventSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'INFO';

export type SecurityEventCategory = 
  | 'WAF_INTERCEPTION'
  | 'BOT_DEFENSE'
  | 'GEO_RESTRICTION'
  | 'AUTHENTICATION'
  | 'ADMIN_ACTION'
  | 'PAYMENT_SECURITY'
  | 'FILE_PROTECTION'
  | 'DATABASE_SHIELD';

export interface SecurityEvent {
  id: string;
  timestamp: string;
  severity: SecurityEventSeverity;
  category: SecurityEventCategory;
  title: string;
  details: string;
  actor: string;
  ipAddress: string;
  target?: string;
  metadata?: Record<string, any>;
}

class RealtimeEventsService {
  private events: SecurityEvent[] = [];
  private maxEvents = 1000;
  private listeners: Array<(event: SecurityEvent) => void> = [];

  constructor() {
    // Seed initial event
    this.recordEvent({
      severity: 'INFO',
      category: 'ADMIN_ACTION',
      title: 'Security Defense Core Armed',
      details: 'WAF, Bot Shield, Rate Limiting, and Geo Access active with 0-lag event monitoring.',
      actor: 'System / Kernel',
      ipAddress: '127.0.0.1'
    });
  }

  public recordEvent(params: Omit<SecurityEvent, 'id' | 'timestamp'>): SecurityEvent {
    const event: SecurityEvent = {
      id: `evt-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      timestamp: new Date().toISOString(),
      ...params
    };

    this.events.unshift(event);
    if (this.events.length > this.maxEvents) {
      this.events.pop();
    }

    // Notify any active SSE or WebSocket streaming subscribers
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch {}
    }

    return event;
  }

  public getRecentEvents(limit: number = 100, category?: SecurityEventCategory, minSeverity?: SecurityEventSeverity): SecurityEvent[] {
    let result = this.events;
    if (category) {
      result = result.filter(e => e.category === category);
    }
    if (minSeverity) {
      const severityOrder: Record<SecurityEventSeverity, number> = {
        'CRITICAL': 4,
        'HIGH': 3,
        'MEDIUM': 2,
        'INFO': 1
      };
      const minRank = severityOrder[minSeverity] || 1;
      result = result.filter(e => severityOrder[e.severity] >= minRank);
    }
    return result.slice(0, limit);
  }

  public subscribe(callback: (event: SecurityEvent) => void): () => void {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter(l => l !== callback);
    };
  }

  public getStats() {
    const lastHour = Date.now() - 3600000;
    const recent = this.events.filter(e => new Date(e.timestamp).getTime() > lastHour);
    
    return {
      totalEvents: this.events.length,
      eventsLastHour: recent.length,
      criticalEventsCount: this.events.filter(e => e.severity === 'CRITICAL').length,
      highEventsCount: this.events.filter(e => e.severity === 'HIGH').length,
      categoriesBreakdown: {
        waf: this.events.filter(e => e.category === 'WAF_INTERCEPTION').length,
        bot: this.events.filter(e => e.category === 'BOT_DEFENSE').length,
        geo: this.events.filter(e => e.category === 'GEO_RESTRICTION').length,
        auth: this.events.filter(e => e.category === 'AUTHENTICATION').length,
        admin: this.events.filter(e => e.category === 'ADMIN_ACTION').length,
        payment: this.events.filter(e => e.category === 'PAYMENT_SECURITY').length,
      }
    };
  }

  public exportAuditLogJson(): string {
    return JSON.stringify(this.events, null, 2);
  }

  public exportAuditLogCsv(): string {
    const headers = ['ID', 'Timestamp', 'Severity', 'Category', 'Title', 'Actor', 'IP Address', 'Details'];
    const rows = this.events.map(e => [
      `"${e.id}"`,
      `"${e.timestamp}"`,
      `"${e.severity}"`,
      `"${e.category}"`,
      `"${e.title.replace(/"/g, '""')}"`,
      `"${e.actor.replace(/"/g, '""')}"`,
      `"${e.ipAddress}"`,
      `"${e.details.replace(/"/g, '""')}"`
    ]);
    return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  }
}

export const realtimeEventsService = new RealtimeEventsService();
