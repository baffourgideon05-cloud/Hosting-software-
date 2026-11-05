/**
 * Domain Brokerage & Acquisition Engine
 * 
 * Enables customers to acquire domains that are already taken / active by third parties.
 * Features:
 * - Brokerage inquiry intake (budget, urgency, valuation, escrow protection)
 * - Acquisition workflow status tracking (received -> evaluating -> owner_contacted -> in_negotiation -> escrow_funded -> transfer_ready -> completed)
 * - Admin management of domain broker deals
 */

export interface DomainBrokerInquiry {
  id: string;
  domain: string;
  clientName: string;
  clientEmail: string;
  clientPhone?: string;
  budgetAmount: number;
  budgetCurrency: 'USD' | 'GHS';
  estimatedValuationUsd: number;
  urgency: 'urgent' | 'standard' | 'flexible';
  intendedUse?: string;
  currentRegistrar?: string;
  notes?: string;
  status: 
    | 'received' 
    | 'evaluating' 
    | 'owner_contacted' 
    | 'in_negotiation' 
    | 'escrow_funded' 
    | 'transfer_ready' 
    | 'completed' 
    | 'unavailable';
  statusNotes?: string;
  assignedBroker?: string;
  counterOfferUsd?: number;
  createdAt: string;
  updatedAt: string;
}

// In-Memory store for Domain Broker Deals
const brokerInquiries: Map<string, DomainBrokerInquiry> = new Map([
  [
    'brk-sample-01',
    {
      id: 'brk-sample-01',
      domain: 'cloudghana.com',
      clientName: 'Kwame Mensah',
      clientEmail: 'kwame@venturesgh.com',
      clientPhone: '+233 24 555 0192',
      budgetAmount: 1500,
      budgetCurrency: 'USD',
      estimatedValuationUsd: 1850,
      urgency: 'standard',
      intendedUse: 'Corporate SaaS portal for West Africa cloud infrastructure',
      currentRegistrar: 'GoDaddy LLC / ICANN Accredited',
      status: 'owner_contacted',
      statusNotes: 'Initial outreach letter sent to current registrant admin contact with escrow guarantee.',
      assignedBroker: 'Celoxa Senior Domain Broker',
      createdAt: new Date(Date.now() - 3600000 * 24 * 3).toISOString(),
      updatedAt: new Date(Date.now() - 3600000 * 4).toISOString(),
    },
  ],
]);

class DomainBrokerService {
  public getAllInquiries(): DomainBrokerInquiry[] {
    return Array.from(brokerInquiries.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  public getInquiriesForUser(email: string): DomainBrokerInquiry[] {
    const cleanEmail = email.toLowerCase().trim();
    return this.getAllInquiries().filter((i) => i.clientEmail.toLowerCase().trim() === cleanEmail);
  }

  public getInquiryById(id: string): DomainBrokerInquiry | null {
    return brokerInquiries.get(id) || null;
  }

  public createInquiry(data: Omit<DomainBrokerInquiry, 'id' | 'status' | 'createdAt' | 'updatedAt'>): DomainBrokerInquiry {
    const id = `brk-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
    const newInquiry: DomainBrokerInquiry = {
      ...data,
      id,
      status: 'received',
      statusNotes: 'Inquiry received. Our domain acquisition specialist will review WHOIS records and initiate seller outreach.',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    brokerInquiries.set(id, newInquiry);
    return newInquiry;
  }

  public updateInquiryStatus(
    id: string,
    update: {
      status?: DomainBrokerInquiry['status'];
      statusNotes?: string;
      assignedBroker?: string;
      counterOfferUsd?: number;
    }
  ): DomainBrokerInquiry | null {
    const existing = brokerInquiries.get(id);
    if (!existing) return null;

    const updated: DomainBrokerInquiry = {
      ...existing,
      ...update,
      updatedAt: new Date().toISOString(),
    };

    brokerInquiries.set(id, updated);
    return updated;
  }
}

export const domainBrokerService = new DomainBrokerService();
