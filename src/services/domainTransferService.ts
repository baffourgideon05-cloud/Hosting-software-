/**
 * Authoritative Domain Inbound Transfer Engine
 * Handles transfer eligibility verification, registrar lock checks, EPP/Auth code validation,
 * nameserver preservation options, pricing in GHS/USD with automatic +1 Year renewal extension,
 * and end-to-end ICANN transfer lifecycle state machine.
 */

import { DomainTransferRecord, DomainTransferStatus, Currency } from '../types';
import { systemDatabase } from './systemDatabase';
import { lookupWhoisAuthoritative, probeSingleDomainAvailability } from './universalDomainVerifier';
import { brandConfigService } from './brandConfigService';

export interface DomainTransferEligibilityReport {
  domain: string;
  tld: string;
  isRegistered: boolean;
  isEligible: boolean;
  isLocked: boolean;
  registrarName?: string;
  nameservers: string[];
  creationDate?: string;
  expiryDate?: string;
  transferPriceGhs: number;
  transferPriceUsd: number;
  renewalExtensionYears: number; // 1 year ICANN standard
  lockWarning?: string;
  eligibilityNotes: string[];
  recommendedAction: 'proceed_with_transfer' | 'register_new' | 'unlock_first';
}

const DEFAULT_INITIAL_TRANSFERS: DomainTransferRecord[] = [
  {
    id: 'trf-99410-demo',
    domain: 'myghanamarket.com',
    ownerUserId: 'user-admin-google-001',
    ownerEmail: 'baffourgideon05@gmail.com',
    ownerName: 'Gideon Baffour (Google Admin)',
    authCode: 'EPP-8829-GHANAMKT-V1',
    previousRegistrar: 'GoDaddy.com, LLC',
    targetRegistrar: 'Celoxa Ghana Cloud Systems / ApexDomain Enterprise',
    status: 'awaiting_approval',
    statusMessage: 'EPP Code verified. Awaiting 5-day release confirmation from previous registrar.',
    autoRenew: true,
    whoisPrivacy: true,
    keepExistingNameservers: true,
    nameservers: ['ns1.godaddy.com', 'ns2.godaddy.com'],
    transferPrice: 13.99,
    transferPriceGhs: 215.00,
    currency: 'GHS',
    orderId: 'ORD-TRF-1092',
    invoiceId: 'INV-2026-TRF-01',
    initiatedAt: '2026-09-05T10:00:00Z',
    estimatedCompletionDate: '2026-09-10T10:00:00Z',
    history: [
      {
        timestamp: '2026-09-05T10:00:00Z',
        stage: 'initiated',
        note: 'Transfer order submitted and payment confirmed.',
        actor: 'Client'
      },
      {
        timestamp: '2026-09-05T10:05:00Z',
        stage: 'epp_submitted',
        note: 'EPP Authorization code validated against central registry.',
        actor: 'System Automation'
      },
      {
        timestamp: '2026-09-05T14:30:00Z',
        stage: 'awaiting_approval',
        note: 'Automated transfer request sent to GoDaddy.com, LLC. 5-day release timer active.',
        actor: 'Registry Gateway'
      }
    ]
  }
];

class DomainTransferService {
  private transfersCache: DomainTransferRecord[] | null = null;

  /**
   * Normalizes domain name input
   */
  public cleanDomainName(input: string): string {
    return input
      .toLowerCase()
      .trim()
      .replace(/^https?:\/\//i, '')
      .replace(/^www\./i, '')
      .split('/')[0]
      .split('?')[0]
      .split('#')[0]
      .trim();
  }

  /**
   * Extract extension/TLD (e.g. .com, .com.gh, .online, .org)
   */
  public extractTld(domain: string): string {
    const clean = this.cleanDomainName(domain);
    const parts = clean.split('.');
    if (parts.length >= 3 && ['com.gh', 'org.gh', 'gov.gh', 'edu.gh', 'co.uk'].some(twoPart => clean.endsWith(twoPart))) {
      return `.${parts.slice(-2).join('.')}`;
    }
    return parts.length > 1 ? `.${parts.slice(1).join('.')}` : '.com';
  }

  /**
   * Evaluates if a domain can be transferred to our platform.
   * Probes WHOIS & DNS in real-time.
   */
  public async verifyDomainTransferEligibility(domainInput: string): Promise<DomainTransferEligibilityReport> {
    const clean = this.cleanDomainName(domainInput);
    const tld = this.extractTld(clean);

    // 1. Look up pricing from database
    const tldList = systemDatabase.getTlds();
    const tldItem = tldList.find(t => (t.tld || t.name || '').toLowerCase().replace(/^\./, '') === tld.toLowerCase().replace(/^\./, ''));
    
    const transferPriceGhs = tldItem?.transferPriceGhs || (tldItem?.priceGhs ? Math.round(tldItem.priceGhs * 0.95) : 220);
    const transferPriceUsd = Number((transferPriceGhs / 15.5).toFixed(2));

    // 2. Perform live WHOIS & DNS lookup
    let isRegistered = false;
    let isLocked = false;
    let registrarName = 'External Registrar';
    let nameservers: string[] = [];
    let creationDate: string | undefined;
    let expiryDate: string | undefined;
    const eligibilityNotes: string[] = [];

    try {
      const whois = await lookupWhoisAuthoritative(clean);
      registrarName = whois.registrar || whois.brandRegistrar || 'External Registrar';
      nameservers = whois.nameServers || [];
      creationDate = whois.creationDate;
      expiryDate = whois.expirationDate;

      // Also verify using probe
      const probe = await probeSingleDomainAvailability(clean);
      isRegistered = !probe.isAvailable;

      // Inspect for registrar lock in raw WHOIS or flags
      const rawLower = (whois.rawWhoisText || '').toLowerCase();
      if (
        rawLower.includes('clienttransferprohibited') ||
        rawLower.includes('transferprohibited') ||
        rawLower.includes('status: locked') ||
        rawLower.includes('servertransferprohibited')
      ) {
        isLocked = true;
      }
    } catch (e) {
      console.warn('Error during transfer eligibility check, using fallback analysis:', e);
      // If it has at least a dot and non-empty, assume registered for transfer evaluation
      isRegistered = clean.includes('.');
    }

    // Check if domain is already in-house in our system database
    const inHouseDomain = systemDatabase.findDomainOwnership(clean);
    if (inHouseDomain) {
      if (inHouseDomain.status === 'active') {
        eligibilityNotes.push('This domain is already registered and active in our system.');
      } else if (inHouseDomain.status === 'pending_transfer') {
        eligibilityNotes.push('A transfer for this domain is already currently pending in our queue.');
      }
    }

    if (!isRegistered) {
      return {
        domain: clean,
        tld,
        isRegistered: false,
        isEligible: false,
        isLocked: false,
        registrarName: undefined,
        nameservers: [],
        transferPriceGhs,
        transferPriceUsd,
        renewalExtensionYears: 1,
        eligibilityNotes: ['Domain is currently unregistered and available for new registration.'],
        recommendedAction: 'register_new',
      };
    }

    let lockWarning: string | undefined;
    if (isLocked) {
      lockWarning = 'Domain Lock is ACTIVE at your current registrar (status: clientTransferProhibited). You must log into your current registrar account and turn off Domain Lock before the transfer can complete.';
    }

    eligibilityNotes.push('ICANN Transfer Standard: Includes 1 full year automatic renewal extension upon completion.');
    eligibilityNotes.push('Zero-Downtime Guarantee: Existing DNS records and nameservers can be preserved during the transition.');

    return {
      domain: clean,
      tld,
      isRegistered: true,
      isEligible: true,
      isLocked,
      registrarName,
      nameservers,
      creationDate,
      expiryDate,
      transferPriceGhs,
      transferPriceUsd,
      renewalExtensionYears: 1,
      lockWarning,
      eligibilityNotes,
      recommendedAction: isLocked ? 'unlock_first' : 'proceed_with_transfer',
    };
  }

  /**
   * Validates EPP Authorization Key format
   */
  public validateEppCode(authCode: string): { isValid: boolean; message: string } {
    const trimmed = (authCode || '').trim();
    if (!trimmed) {
      return { isValid: false, message: 'EPP / Authorization Code is required.' };
    }
    if (trimmed.length < 5) {
      return { isValid: false, message: 'EPP Code must be at least 5 characters long.' };
    }
    return { isValid: true, message: 'EPP Code format is valid.' };
  }

  /**
   * Retrieves all inbound domain transfers
   */
  public getAllTransfers(): DomainTransferRecord[] {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = localStorage.getItem('CELOXA_DOMAIN_TRANSFERS_V1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed;
          }
        }
      } catch (e) {
        // Fallback to initial
      }
    }
    return DEFAULT_INITIAL_TRANSFERS;
  }

  private persistTransfers(list: DomainTransferRecord[]): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        localStorage.setItem('CELOXA_DOMAIN_TRANSFERS_V1', JSON.stringify(list));
      } catch (e) {
        // Fallback
      }
    }
  }

  /**
   * Retrieves inbound transfers for a specific user
   */
  public getTransfersForUser(userId?: string, userEmail?: string): DomainTransferRecord[] {
    const all = this.getAllTransfers();
    let targetUserId = userId;
    let targetEmail = userEmail;
    if (!targetUserId && !targetEmail) {
      const cur = systemDatabase.getCurrentUser();
      if (!cur) return all;
      targetUserId = cur.id;
      targetEmail = cur.email;
    }
    const cleanEmail = (targetEmail || '').toLowerCase().trim();
    return all.filter((t) => 
      (targetUserId && t.ownerUserId === targetUserId) ||
      (cleanEmail && t.ownerEmail.toLowerCase().trim() === cleanEmail)
    );
  }

  /**
   * Submits and registers a new inbound domain transfer order
   */
  public initiateDomainTransfer(params: {
    domain: string;
    authCode: string;
    ownerUserId?: string;
    ownerEmail: string;
    ownerName?: string;
    previousRegistrar?: string;
    autoRenew?: boolean;
    whoisPrivacy?: boolean;
    keepExistingNameservers?: boolean;
    customNameservers?: string[];
    currency?: Currency;
    transferPrice?: number;
    transferPriceGhs?: number;
    orderId?: string;
    invoiceId?: string;
  }): DomainTransferRecord {
    const brand = brandConfigService.getConfig();
    const clean = this.cleanDomainName(params.domain);
    const currentUser = systemDatabase.getCurrentUser();

    const transferId = `trf-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const now = new Date().toISOString();
    const estDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(); // 5 days ICANN standard window

    const record: DomainTransferRecord = {
      id: transferId,
      domain: clean,
      ownerUserId: params.ownerUserId || currentUser?.id || 'guest-user',
      ownerEmail: params.ownerEmail || currentUser?.email || 'client@celoxaghana.online',
      ownerName: params.ownerName || currentUser?.fullName || 'Valued Client',
      authCode: params.authCode.trim(),
      previousRegistrar: params.previousRegistrar || 'External Registrar',
      targetRegistrar: brand.registrarName,
      status: 'initiated',
      statusMessage: 'Transfer initiated. EPP Authorization Code queued for registry handshake.',
      autoRenew: params.autoRenew ?? true,
      whoisPrivacy: params.whoisPrivacy ?? true,
      keepExistingNameservers: params.keepExistingNameservers ?? true,
      nameservers: params.customNameservers && params.customNameservers.length > 0 
        ? params.customNameservers 
        : ['ns1.apexdomain.com', 'ns2.apexdomain.com'],
      transferPrice: params.transferPrice || 14.99,
      transferPriceGhs: params.transferPriceGhs || 230,
      currency: params.currency || (brand.currency as Currency) || 'GHS',
      orderId: params.orderId || `ORD-TRF-${Date.now().toString().slice(-6)}`,
      invoiceId: params.invoiceId || `INV-TRF-${Date.now().toString().slice(-6)}`,
      initiatedAt: now,
      estimatedCompletionDate: estDate,
      history: [
        {
          timestamp: now,
          stage: 'initiated',
          note: `Inbound transfer initiated for ${clean}. EPP code recorded securely.`,
          actor: params.ownerEmail || currentUser?.email || 'Client'
        }
      ]
    };

    // Save to database
    const all = this.getAllTransfers();
    const updated = [record, ...all.filter(t => t.id !== record.id)];
    
    // Also save a placeholder in domainOwnership as pending_transfer
    systemDatabase.saveDomainOwnership({
      id: `own-${clean.replace(/[^a-z0-9]/g, '-')}`,
      domain: clean,
      ownerUserId: record.ownerUserId,
      ownerEmail: record.ownerEmail,
      ownerName: record.ownerName,
      status: 'pending_transfer',
      registeredDate: now.split('T')[0],
      expiryDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      autoRenew: record.autoRenew,
      locked: true,
      whoisPrivacy: record.whoisPrivacy,
      authCode: record.authCode,
      nameservers: record.nameservers,
      registrarName: brand.registrarName,
      orderId: record.orderId,
    });

    this.persistTransfers(updated);
    systemDatabase.addAuditLog({
      action: 'DOMAIN_TRANSFER_INITIATED',
      actor: record.ownerEmail,
      target: clean,
      ipAddress: '127.0.0.1',
      details: `Transfer initiated for ${clean} with order ID ${record.orderId}`,
      status: 'info'
    });

    return record;
  }

  /**
   * Updates the stage and status of an inbound transfer
   */
  public updateTransferStage(
    transferId: string, 
    newStage: DomainTransferStatus, 
    note: string, 
    actor: string = 'Staff / Automation'
  ): DomainTransferRecord | null {
    const all = this.getAllTransfers();
    const target = all.find(t => t.id === transferId);
    if (!target) return null;

    const now = new Date().toISOString();
    const updated: DomainTransferRecord = {
      ...target,
      status: newStage,
      statusMessage: note,
      completedAt: newStage === 'completed' ? now : target.completedAt,
      history: [
        ...target.history,
        {
          timestamp: now,
          stage: newStage,
          note,
          actor
        }
      ]
    };

    // If completed, update the domain ownership status to active and extend 1 year
    if (newStage === 'completed') {
      const existing = systemDatabase.findDomainOwnership(target.domain);
      if (existing) {
        const currentExp = new Date(existing.expiryDate).getTime() || Date.now();
        const newExpDate = new Date(currentExp + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        systemDatabase.saveDomainOwnership({
          ...existing,
          status: 'active',
          expiryDate: newExpDate,
          locked: true,
        });
      }
    }

    const updatedList = all.map(t => t.id === transferId ? updated : t);
    this.persistTransfers(updatedList);
    systemDatabase.addAuditLog({
      action: 'DOMAIN_TRANSFER_STAGE_UPDATED',
      actor,
      target: target.domain,
      ipAddress: '127.0.0.1',
      details: `Transfer stage advanced to ${newStage} for ${target.domain}: ${note}`,
      status: 'info'
    });

    return updated;
  }

  /**
   * Updates the EPP authorization code for a pending transfer
   */
  public updateTransferEppCode(transferId: string, newAuthCode: string): boolean {
    const all = this.getAllTransfers();
    const target = all.find(t => t.id === transferId);
    if (!target) return false;

    return Boolean(this.updateTransferStage(
      transferId, 
      'epp_submitted', 
      `EPP authorization code re-submitted by client: ${newAuthCode.slice(0, 3)}••••••`,
      'Client'
    ));
  }

  /**
   * Cancels a pending transfer
   */
  public cancelTransfer(transferId: string, reason: string): boolean {
    return Boolean(this.updateTransferStage(
      transferId, 
      'cancelled', 
      `Transfer cancelled: ${reason}`,
      'Client / Staff'
    ));
  }
}

export const domainTransferService = new DomainTransferService();
