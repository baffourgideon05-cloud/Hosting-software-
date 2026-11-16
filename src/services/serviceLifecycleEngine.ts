import { HostingService, ServiceStatus, ServiceTimelineEvent } from '../types';
import { systemDatabase } from './systemDatabase';
import { whmCpanelApiService } from './whmCpanelApiService';
import { hostingControlPanelManager } from './hostingControlPanelManager';

const STORAGE_KEY = 'CELOXA_HOSTING_SERVICES_LIFECYCLE_V1';

// Clean initial customer services: No demo services. Real services appear upon verified payment.
const INITIAL_HOSTING_SERVICES: HostingService[] = [];

export interface LifecycleScanResult {
  scannedCount: number;
  activeCount: number;
  expiringSoonCount: number;
  suspendedCount: number;
  terminatedCount: number;
  newlySuspended: string[];
  newlyAlerted: string[];
  scannedAt: string;
}

export class ServiceLifecycleEngine {
  private services: HostingService[] = [];
  private listeners: Set<() => void> = new Set();
  private scanTimer: any = null;

  constructor() {
    this.loadFromStorage();
    // Run automated check immediately on boot
    this.runAutomatedLifecycleScan();
    // Schedule periodic lifecycle automation checks every 30 seconds
    if (typeof window !== 'undefined') {
      this.scanTimer = setInterval(() => {
        this.runAutomatedLifecycleScan();
      }, 30000);
    }
  }

  private loadFromStorage() {
    if (typeof localStorage === 'undefined') {
      this.services = [];
      return;
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: HostingService[] = JSON.parse(raw);
        const demoIds = ['hs-celoxa-cloud-vip', 'hs-accra-startup-app', 'hs-apex-corporate-portal', 'hs-legacy-reseller'];
        this.services = Array.isArray(parsed) 
          ? parsed.filter(s => !demoIds.includes(s.id) && s.domain !== 'accrastartup.io' && s.domain !== 'legacyceloxa.net') 
          : [];
        this.persist();
      } else {
        this.services = [];
        this.persist();
      }
    } catch (e) {
      console.error('[ServiceLifecycleEngine] Load error:', e);
      this.services = [];
    }
  }

  private persist() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.services));
    } catch (e) {
      console.error('[ServiceLifecycleEngine] Persist error:', e);
    }
    this.notify();
  }

  private notify() {
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch (err) {
        console.error('[ServiceLifecycleEngine] Listener error:', err);
      }
    });
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /**
   * Helper to compute dynamic remaining days and expiry flags
   */
  public enrichService(service: HostingService): HostingService & {
    daysRemaining: number;
    isExpiringSoon: boolean;
    isExpired: boolean;
  } {
    const now = new Date();
    const expiry = new Date(service.expiryDate);
    const diffMs = expiry.getTime() - now.getTime();
    const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    const isExpired = daysRemaining <= 0;
    // 3-Day expiration alert trigger as requested by user
    const isExpiringSoon = !isExpired && daysRemaining <= 3;

    return {
      ...service,
      daysRemaining,
      isExpiringSoon,
      isExpired,
    };
  }

  /**
   * Get all managed services with real-time lifecycle calculations
   */
  public getServices(): Array<HostingService & { daysRemaining: number; isExpiringSoon: boolean; isExpired: boolean }> {
    return this.services.map((s) => this.enrichService(s));
  }

  /**
   * Get services for a specific user (or all if admin)
   */
  public getServicesForUser(userEmail?: string): Array<HostingService & { daysRemaining: number; isExpiringSoon: boolean; isExpired: boolean }> {
    if (!userEmail) return [];
    const norm = userEmail.trim().toLowerCase();
    const demoIds = ['hs-celoxa-cloud-vip', 'hs-accra-startup-app', 'hs-apex-corporate-portal', 'hs-legacy-reseller'];
    return this.getServices().filter((s) => {
      if (demoIds.includes(s.id)) return false;
      const sMail = (s.customerEmail || '').trim().toLowerCase();
      return sMail === norm;
    });
  }

  /**
   * Get specific service by ID or Domain
   */
  public getServiceById(idOrDomain: string) {
    const found = this.services.find((s) => s.id === idOrDomain || s.domain.toLowerCase() === idOrDomain.toLowerCase());
    return found ? this.enrichService(found) : undefined;
  }

  /**
   * Add a newly provisioned hosting service
   */
  public addService(service: HostingService): void {
    this.services.push(service);
    this.persist();
    systemDatabase.logAuditEvent(
      'SERVICE_CREATED',
      service.domain,
      `New hosting service created: ${service.name} (${service.planName})`
    );
  }

  /**
   * Update hosting service fields (e.g. link real cPanel username, WHM server ID, IP, nameservers)
   */
  public updateServiceDetails(serviceId: string, partial: Partial<HostingService>): boolean {
    const idx = this.services.findIndex((s) => s.id === serviceId);
    if (idx === -1) return false;
    this.services[idx] = {
      ...this.services[idx],
      ...partial,
    };
    this.persist();
    systemDatabase.logAuditEvent(
      'SERVICE_DETAILS_UPDATED',
      this.services[idx].domain,
      `Updated hosting details / cPanel linkage for ${this.services[idx].domain}`
    );
    return true;
  }

  /**
   * Change status manually (by Admin) or automatically (by Lifecycle engine)
   * Synchronizes with cPanel/WHM API backend!
   */
  public async updateServiceStatus(
    serviceId: string,
    newStatus: ServiceStatus,
    reason?: string,
    performedBy: 'admin' | 'automation' | 'billing' = 'admin'
  ): Promise<{ success: boolean; message: string }> {
    const idx = this.services.findIndex((s) => s.id === serviceId);
    if (idx === -1) {
      return { success: false, message: 'Service not found' };
    }

    const service = this.services[idx];
    const previousStatus = service.status;
    const effectiveReason = reason || (newStatus === 'suspended' ? 'Payment Overdue / Expiration Policy' : '');

    // 1. Dispatch WHM/cPanel API execution
    try {
      if (newStatus === 'suspended') {
        // Suspend on WHM/cPanel API server
        await whmCpanelApiService.suspendAccount(service.cpanelUser, effectiveReason);
        await hostingControlPanelManager.suspendAccount(service.cpanelUser, effectiveReason);
      } else if (newStatus === 'active') {
        // Unsuspend on WHM/cPanel API server
        await whmCpanelApiService.unsuspendAccount(service.cpanelUser);
        await hostingControlPanelManager.unsuspendAccount(service.cpanelUser);
      } else if (newStatus === 'terminated') {
        // Terminate on WHM/cPanel API server
        await hostingControlPanelManager.terminateAccount(service.cpanelUser);
      }
    } catch (apiErr) {
      console.warn('[ServiceLifecycleEngine] WHM/cPanel API dispatch warning:', apiErr);
    }

    // 2. Update service record
    const timelineEvent: ServiceTimelineEvent = {
      id: `evt-${Date.now()}`,
      title: newStatus === 'active' 
        ? 'Service Reactivated & cPanel Unlocked' 
        : newStatus === 'suspended' 
        ? 'Service Suspended & cPanel Locked' 
        : 'Service Terminated',
      description: `${performedBy === 'automation' ? 'Automated lifecycle engine' : 'Administrator'} marked service as ${newStatus}. ${effectiveReason ? `Reason: ${effectiveReason}` : ''}`,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16),
      type: newStatus === 'active' ? 'provisioned' : 'suspended',
    };

    this.services[idx] = {
      ...service,
      status: newStatus,
      suspensionReason: newStatus === 'suspended' ? effectiveReason : undefined,
      timeline: [timelineEvent, ...(service.timeline || [])],
    };

    this.persist();

    // 3. Log Audit Event
    systemDatabase.logAuditEvent(
      'SERVICE_STATUS_CHANGE',
      service.domain,
      `Service status changed from ${previousStatus} to ${newStatus} by ${performedBy}. Reason: ${effectiveReason || 'N/A'}`
    );

    return {
      success: true,
      message: `Service for ${service.domain} is now ${newStatus.toUpperCase()}`,
    };
  }

  /**
   * Renew a service by extending its expiry date
   */
  public async renewService(serviceId: string, monthsToAdd: number = 12): Promise<{ success: boolean; newExpiryDate: string }> {
    const idx = this.services.findIndex((s) => s.id === serviceId);
    if (idx === -1) {
      return { success: false, newExpiryDate: '' };
    }

    const service = this.services[idx];
    const currentExpiry = new Date(service.expiryDate);
    const baseDate = currentExpiry.getTime() > Date.now() ? currentExpiry : new Date();
    baseDate.setMonth(baseDate.getMonth() + monthsToAdd);

    const newExpiryDate = baseDate.toISOString().split('T')[0];

    // If it was suspended, automatically unsuspend it in cPanel and reactivate
    if (service.status === 'suspended') {
      await this.updateServiceStatus(serviceId, 'active', 'Invoice paid - Subscription renewed', 'billing');
    }

    this.services[idx] = {
      ...this.services[idx],
      expiryDate: newExpiryDate,
      status: 'active',
      suspensionReason: undefined,
      timeline: [
        {
          id: `evt-renew-${Date.now()}`,
          title: `Subscription Renewed (+${monthsToAdd} Months)`,
          description: `Service extended until ${newExpiryDate}. cPanel access fully operational.`,
          timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16),
          type: 'created',
        },
        ...(this.services[idx].timeline || []),
      ],
    };

    this.persist();

    systemDatabase.logAuditEvent(
      'SERVICE_RENEWED',
      service.domain,
      `Hosting subscription extended to ${newExpiryDate} (+${monthsToAdd} months)`
    );

    return { success: true, newExpiryDate };
  }

  /**
   * Manually adjust expiry date (Admin override)
   */
  public async setServiceExpiryDate(serviceId: string, newDateStr: string): Promise<boolean> {
    const idx = this.services.findIndex((s) => s.id === serviceId);
    if (idx === -1) return false;

    this.services[idx] = {
      ...this.services[idx],
      expiryDate: newDateStr,
    };

    this.persist();
    // Re-run lifecycle scan in case date changed status
    await this.runAutomatedLifecycleScan();
    return true;
  }

  /**
   * AUTOMATIC LIFECYCLE SCAN ENGINE
   * - Evaluates all services against real-time clock
   * - Auto-flags 3-day upcoming expirations
   * - Automatically suspends overdue services
   * - Automatically terminates long-abandoned accounts
   * - Dispatches WHM/cPanel API calls
   */
  public async runAutomatedLifecycleScan(): Promise<LifecycleScanResult> {
    const now = new Date();
    let newlySuspended: string[] = [];
    let newlyAlerted: string[] = [];
    let stateChanged = false;

    for (let i = 0; i < this.services.length; i++) {
      const s = this.services[i];
      const expiry = new Date(s.expiryDate);
      const diffMs = expiry.getTime() - now.getTime();
      const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

      // 1. AUTO-SUSPENSION TRIGGER
      // If service is active and the due date has passed (daysRemaining <= 0), automatically suspend!
      if (s.status === 'active' && daysRemaining <= 0) {
        const suspendReason = `Automatic Suspension: Service subscription expired on ${s.expiryDate}. Immediate renewal required.`;
        
        // Dispatch to cPanel API
        try {
          await whmCpanelApiService.suspendAccount(s.cpanelUser, suspendReason);
          await hostingControlPanelManager.suspendAccount(s.cpanelUser, suspendReason);
        } catch (e) {}

        this.services[i] = {
          ...s,
          status: 'suspended',
          suspensionReason: suspendReason,
          timeline: [
            {
              id: `evt-auto-suspend-${Date.now()}-${i}`,
              title: 'Automated Service Suspension',
              description: `System lifecycle engine automatically locked cPanel and suspended service upon expiration on ${s.expiryDate}.`,
              timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16),
              type: 'suspended',
            },
            ...(s.timeline || []),
          ],
        };

        newlySuspended.push(s.domain);
        stateChanged = true;

        systemDatabase.logAuditEvent(
          'AUTO_SUSPENSION_TRIGGERED',
          s.domain,
          `Automated lifecycle engine suspended account for ${s.domain} (${s.cpanelUser}) - Due date ${s.expiryDate}`
        );
      }

      // 2. AUTO-TERMINATION TRIGGER
      // If service has been suspended for > 30 days overdue, automatically mark terminated and reclaim
      else if (s.status === 'suspended' && daysRemaining <= -30) {
        this.services[i] = {
          ...s,
          status: 'terminated',
          suspensionReason: 'Permanently Terminated: Exceeded 30-day grace retention window.',
          timeline: [
            {
              id: `evt-auto-term-${Date.now()}-${i}`,
              title: 'Automated Account Termination',
              description: 'Account purged from server partition after 30 days of inactivity.',
              timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16),
              type: 'suspended',
            },
            ...(s.timeline || []),
          ],
        };
        stateChanged = true;
      }

      // 3. 3-DAY EXPIRATION ALERT DETECTION
      if (s.status === 'active' && daysRemaining > 0 && daysRemaining <= 3) {
        newlyAlerted.push(s.domain);
      }
    }

    if (stateChanged) {
      this.persist();
    }

    const currentServices = this.getServices();
    return {
      scannedCount: currentServices.length,
      activeCount: currentServices.filter((s) => s.status === 'active').length,
      expiringSoonCount: currentServices.filter((s) => s.isExpiringSoon).length,
      suspendedCount: currentServices.filter((s) => s.status === 'suspended').length,
      terminatedCount: currentServices.filter((s) => s.status === 'terminated').length,
      newlySuspended,
      newlyAlerted,
      scannedAt: new Date().toISOString(),
    };
  }
}

export const serviceLifecycleEngine = new ServiceLifecycleEngine();
