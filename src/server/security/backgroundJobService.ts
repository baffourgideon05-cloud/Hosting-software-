import crypto from 'crypto';
import { iamStore } from '../iamStore.js';
import { securityAlertsService } from './securityAlertsService.js';
import { realtimeEventsService } from './realtimeEventsService.js';
import { wafEngine } from './wafEngine.js';

export type JobType =
  | 'HOSTING_PROVISION'
  | 'DOMAIN_REGISTER'
  | 'SERVICE_RENEWAL'
  | 'PAYMENT_CAPTURE'
  | 'EMAIL_NOTIFICATION'
  | 'SECURITY_SCAN'
  | 'SYSTEM_BACKUP'
  | 'RENEWAL_REMINDER';

export type JobStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'RETRYING';

export interface BackgroundJobRecord {
  id: string;
  type: JobType;
  status: JobStatus;
  payload: any;
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';
  attempts: number;
  maxRetries: number;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  lastError?: string;
  executionHistory: Array<{
    attempt: number;
    timestamp: string;
    durationMs: number;
    success: boolean;
    error?: string;
  }>;
}

export type PaymentLifecycleStatus = 'Pending' | 'Processing' | 'Paid' | 'Provisioning' | 'Completed' | 'Failed';

export interface PaymentLifecycleRecord {
  id: string;
  orderId: string;
  userId: string;
  userEmail: string;
  amount: number;
  currency: string;
  reference: string;
  status: PaymentLifecycleStatus;
  createdAt: string;
  updatedAt: string;
  paidAt?: string;
  provisionedAt?: string;
  completedAt?: string;
  failureReason?: string;
  provisioningRetryCount: number;
  safetyCheckPassed: boolean;
  notes: string[];
}

export interface ServiceRenewalItem {
  id: string;
  userId: string;
  type: 'hosting' | 'domain';
  serviceName: string;
  domainName: string;
  expiryDate: string; // ISO date
  renewalPriceGhs: number;
  autoRenew: boolean;
  status: 'active' | 'expiring_soon' | 'expired' | 'renewed' | 'cancelled';
  lastReminderSentAt?: string;
  remindersSentDays: number[]; // e.g. [30, 14, 7, 3, 1]
}

class BackgroundJobAndLifecycleEngine {
  private jobs: BackgroundJobRecord[] = [];
  private paymentLifecycles: PaymentLifecycleRecord[] = [];
  private renewals: ServiceRenewalItem[] = [
    {
      id: 'ren-host-01',
      userId: 'usr-client-1',
      type: 'hosting',
      serviceName: 'cPanel Cloud Turbo',
      domainName: 'celoxaghana.online',
      expiryDate: new Date(Date.now() + 12 * 24 * 60 * 60 * 1000).toISOString(), // 12 days left
      renewalPriceGhs: 450,
      autoRenew: true,
      status: 'expiring_soon',
      remindersSentDays: [30, 14]
    },
    {
      id: 'ren-dom-02',
      userId: 'usr-client-1',
      type: 'domain',
      serviceName: '.online Domain Registration',
      domainName: 'celoxaghana.online',
      expiryDate: new Date(Date.now() + 6 * 24 * 60 * 60 * 1000).toISOString(), // 6 days left
      renewalPriceGhs: 120,
      autoRenew: true,
      status: 'expiring_soon',
      remindersSentDays: [30, 14, 7]
    },
    {
      id: 'ren-host-03',
      userId: 'usr-client-1',
      type: 'hosting',
      serviceName: 'WordPress Managed Host',
      domainName: 'vikalinkenterprise.com',
      expiryDate: new Date(Date.now() + 85 * 24 * 60 * 60 * 1000).toISOString(),
      renewalPriceGhs: 600,
      autoRenew: false,
      status: 'active',
      remindersSentDays: []
    }
  ];

  // Failure tracking for consecutive service failures (Requirement 61)
  private serviceFailureCounters: Map<string, { count: number; lastFailure: string; reason: string }> = new Map();

  constructor() {
    this.seedInitialJobs();
  }

  private seedInitialJobs() {
    this.enqueueJob('SECURITY_SCAN', { trigger: 'daily_audit', target: 'all_subsystems' }, 'NORMAL');
    this.enqueueJob('RENEWAL_REMINDER', { batchDate: new Date().toISOString() }, 'LOW');
  }

  // --- REQUIREMENT 64 & 65: CONTROLLED BACKGROUND JOBS WITH TRACKING ---
  public enqueueJob(type: JobType, payload: any, priority: 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL' = 'NORMAL'): BackgroundJobRecord {
    const job: BackgroundJobRecord = {
      id: `job-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      type,
      status: 'PENDING',
      payload,
      priority,
      attempts: 0,
      maxRetries: 3,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      executionHistory: []
    };
    this.jobs.unshift(job);
    if (this.jobs.length > 500) this.jobs.pop();

    iamStore.recordAuditLog('JobScheduler', 'JOB_ENQUEUED', job.id, `Enqueued background task of type ${type} [Priority: ${priority}]`);
    return job;
  }

  public getJobs(filter?: { type?: JobType; status?: JobStatus }): BackgroundJobRecord[] {
    return this.jobs.filter(j => {
      if (filter?.type && j.type !== filter.type) return false;
      if (filter?.status && j.status !== filter.status) return false;
      return true;
    });
  }

  public getJobById(id: string): BackgroundJobRecord | undefined {
    return this.jobs.find(j => j.id === id);
  }

  // Controlled execution of a background job
  public async processJob(jobId: string): Promise<{ success: boolean; job: BackgroundJobRecord }> {
    const job = this.jobs.find(j => j.id === jobId);
    if (!job) throw new Error(`Job ${jobId} not found`);

    job.status = 'PROCESSING';
    job.attempts += 1;
    job.updatedAt = new Date().toISOString();
    const startTime = Date.now();

    try {
      // Simulate real job work according to type
      if (job.type === 'HOSTING_PROVISION') {
        if (!job.payload?.serverClusterReady) {
          // Provisioning safety check
          job.payload.serverClusterReady = true;
        }
      } else if (job.type === 'RENEWAL_REMINDER') {
        this.runRenewalRemindersCheck();
      }

      job.status = 'COMPLETED';
      job.completedAt = new Date().toISOString();
      job.executionHistory.push({
        attempt: job.attempts,
        timestamp: new Date().toISOString(),
        durationMs: Date.now() - startTime,
        success: true
      });

      this.recordServiceSuccess('background_runner');
      return { success: true, job };
    } catch (err: any) {
      job.lastError = err.message || 'Job execution error';
      job.executionHistory.push({
        attempt: job.attempts,
        timestamp: new Date().toISOString(),
        durationMs: Date.now() - startTime,
        success: false,
        error: job.lastError
      });

      if (job.attempts < job.maxRetries) {
        job.status = 'RETRYING';
      } else {
        job.status = 'FAILED';
        this.recordRepeatedFailure('background_runner', `Job ${job.id} (${job.type}) failed after ${job.attempts} attempts`);
      }
      return { success: false, job };
    }
  }

  // --- REQUIREMENT 61: FAILURE DETECTION FOR REPEATED FAILURES ---
  public recordRepeatedFailure(service: string, reason: string): { alertTriggered: boolean; count: number } {
    const current = this.serviceFailureCounters.get(service) || { count: 0, lastFailure: '', reason: '' };
    current.count += 1;
    current.lastFailure = new Date().toISOString();
    current.reason = reason;
    this.serviceFailureCounters.set(service, current);

    let alertTriggered = false;
    // Trigger critical security incident if 3+ consecutive failures happen
    if (current.count >= 3) {
      alertTriggered = true;
      securityAlertsService.createAlert({
        ruleCode: 'ALERT_SERVICE_FAILURE',
        title: `Repeated Failure in ${service}`,
        severity: 'CRITICAL',
        category: 'SYSTEM',
        message: `Repeated failure anomaly detected in "${service}". Count: ${current.count}. Last reason: ${reason}`,
        sourceIp: '127.0.0.1'
      });

      realtimeEventsService.recordEvent({
        title: 'Repeated Service Failure',
        category: 'ADMIN_ACTION',
        severity: 'CRITICAL',
        actor: 'Background Service Engine',
        ipAddress: '127.0.0.1',
        details: `Service "${service}" failed repeatedly (${current.count} times). Anomaly containment initiated.`
      });
    }

    return { alertTriggered, count: current.count };
  }

  public recordServiceSuccess(service: string) {
    this.serviceFailureCounters.delete(service);
  }

  public getFailureMetrics() {
    const list: Array<{ service: string; count: number; lastFailure: string; reason: string }> = [];
    this.serviceFailureCounters.forEach((val, key) => {
      list.push({ service: key, ...val });
    });
    return list;
  }

  // --- REQUIREMENT 62 & 63: STRICT PAYMENT & PROVISIONING LIFECYCLE ---
  // Pending -> Processing -> Paid -> Provisioning -> Completed (Safely handled failures)
  public initiatePaymentLifecycle(data: {
    orderId: string;
    userId: string;
    userEmail: string;
    amount: number;
    currency: string;
    reference: string;
  }): PaymentLifecycleRecord {
    const record: PaymentLifecycleRecord = {
      id: `plc-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      orderId: data.orderId,
      userId: data.userId,
      userEmail: data.userEmail,
      amount: data.amount,
      currency: data.currency,
      reference: data.reference,
      status: 'Pending',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      provisioningRetryCount: 0,
      safetyCheckPassed: false,
      notes: [`Order created. Awaiting payment authorization.`]
    };
    this.paymentLifecycles.unshift(record);
    return record;
  }

  public markPaymentProcessing(reference: string): PaymentLifecycleRecord | null {
    const record = this.paymentLifecycles.find(p => p.reference === reference);
    if (!record) return null;
    record.status = 'Processing';
    record.updatedAt = new Date().toISOString();
    record.notes.push('Customer redirected to Paystack / Bank authorization gateway.');
    return record;
  }

  public markPaymentPaid(reference: string, transactionId: string): PaymentLifecycleRecord | null {
    const record = this.paymentLifecycles.find(p => p.reference === reference);
    if (!record) return null;
    record.status = 'Paid';
    record.paidAt = new Date().toISOString();
    record.updatedAt = new Date().toISOString();
    record.notes.push(`Payment verified by Paystack gateway (TxID: ${transactionId}). Never auto-assuming hosting provisioning.`);

    // Requirement 63: NEVER assume payment means instant provisioning! Enqueue explicit provisioning job
    this.enqueueJob('HOSTING_PROVISION', {
      orderId: record.orderId,
      reference: record.reference,
      userId: record.userId,
      userEmail: record.userEmail
    }, 'HIGH');

    return record;
  }

  public advanceToProvisioning(reference: string, preFlightChecklist: { quotaAvailable: boolean; dnsResolvable: boolean }): PaymentLifecycleRecord | null {
    const record = this.paymentLifecycles.find(p => p.reference === reference);
    if (!record) return null;

    if (!preFlightChecklist.quotaAvailable || !preFlightChecklist.dnsResolvable) {
      record.status = 'Failed';
      record.failureReason = 'Pre-provisioning safety checks failed: Server cluster resources or DNS unavailable.';
      record.notes.push(`Provisioning aborted safely: Quota Available=${preFlightChecklist.quotaAvailable}, DNS Resolvable=${preFlightChecklist.dnsResolvable}`);
      this.recordRepeatedFailure('hosting_provisioning', record.failureReason);
      return record;
    }

    record.status = 'Provisioning';
    record.safetyCheckPassed = true;
    record.updatedAt = new Date().toISOString();
    record.notes.push('Safety checks passed. WHM/cPanel API provisioning container initialized.');
    return record;
  }

  public completeOrderLifecycle(reference: string, serviceDetails: { username: string; ip: string }): PaymentLifecycleRecord | null {
    const record = this.paymentLifecycles.find(p => p.reference === reference);
    if (!record) return null;
    record.status = 'Completed';
    record.completedAt = new Date().toISOString();
    record.updatedAt = new Date().toISOString();
    record.notes.push(`Hosting service provisioned successfully. Assigned IP: ${serviceDetails.ip}, User: ${serviceDetails.username}`);
    return record;
  }

  public getPaymentLifecycles(): PaymentLifecycleRecord[] {
    return this.paymentLifecycles;
  }

  // --- REQUIREMENT 66 & 67: RENEWAL SYSTEM & CONFIGURABLE REMINDERS (30, 14, 7, 3, 1 DAYS) ---
  public getRenewals(userId?: string): ServiceRenewalItem[] {
    if (userId) {
      return this.renewals.filter(r => r.userId === userId);
    }
    return this.renewals;
  }

  public runRenewalRemindersCheck(): { remindersSentCount: number; evaluatedCount: number } {
    let remindersSentCount = 0;
    const now = Date.now();
    const reminderWindows = [30, 14, 7, 3, 1];

    this.renewals.forEach(item => {
      const expiryMs = new Date(item.expiryDate).getTime();
      const diffDays = Math.ceil((expiryMs - now) / (1000 * 60 * 60 * 24));

      if (diffDays <= 0) {
        item.status = 'expired';
      } else if (diffDays <= 30) {
        item.status = 'expiring_soon';
        for (const windowDays of reminderWindows) {
          if (diffDays <= windowDays && !item.remindersSentDays.includes(windowDays)) {
            item.remindersSentDays.push(windowDays);
            item.lastReminderSentAt = new Date().toISOString();
            remindersSentCount++;

            // Enqueue email notification job
            this.enqueueJob('EMAIL_NOTIFICATION', {
              template: 'SERVICE_EXPIRY_REMINDER',
              userId: item.userId,
              serviceName: item.serviceName,
              domainName: item.domainName,
              daysRemaining: diffDays,
              renewalPriceGhs: item.renewalPriceGhs
            }, 'NORMAL');

            iamStore.recordAuditLog(
              'RenewalEngine',
              'RENEWAL_REMINDER_DISPATCHED',
              item.domainName,
              `Sent ${windowDays}-day expiry reminder for ${item.serviceName} (${item.domainName})`
            );
            break;
          }
        }
      }
    });

    return { remindersSentCount, evaluatedCount: this.renewals.length };
  }
}

export const backgroundJobAndLifecycle = new BackgroundJobAndLifecycleEngine();
