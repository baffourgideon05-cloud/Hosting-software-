import { 
  collection, 
  doc, 
  setDoc, 
  getDocs, 
  onSnapshot, 
  query, 
  where, 
  orderBy, 
  updateDoc, 
  serverTimestamp
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { SupportTicket, TicketMessage, TicketPriority, TicketStatus, TicketWaitingFor, DiagnosticSnapshot } from '../types';
import { systemDatabase } from './systemDatabase';

class FirebaseSupportService {
  private isFirestoreReady: boolean = true;

  constructor() {
    // Initialized gracefully without blocking testConnection
  }

  // Subscribe to real-time tickets from Firestore with fallback to systemDatabase
  public subscribeTickets(
    userEmail: string,
    callback: (tickets: SupportTicket[]) => void,
    isAdminView: boolean = false
  ): () => void {
    // Immediate callback from systemDatabase with strict user isolation
    const getLocal = () => {
      const all = systemDatabase.getSupportTickets();
      if (isAdminView) {
        return all;
      }
      const em = userEmail?.toLowerCase().trim() || '';
      return all.filter(
        (t) =>
          (em && t.customerEmail?.toLowerCase().trim() === em) ||
          (t.userId && t.userId === systemDatabase.getCurrentUser()?.id)
      );
    };

    callback(getLocal());

    // Also try to listen to Firestore if available
    let unsubscribeFirestore = () => {};
    try {
      const ticketsRef = collection(db, 'tickets');
      unsubscribeFirestore = onSnapshot(
        ticketsRef,
        (snapshot) => {
          if (!snapshot.empty) {
            const firestoreTickets: SupportTicket[] = [];
            snapshot.forEach((docSnap) => {
              const data = docSnap.data() as SupportTicket;
              firestoreTickets.push({
                ...data,
                id: docSnap.id,
              });
            });

            // Merge with local tickets
            const local = systemDatabase.getSupportTickets();
            const merged = [...firestoreTickets];
            local.forEach((lt) => {
              if (!merged.some((ft) => ft.id === lt.id || ft.ticketNumber === lt.ticketNumber)) {
                merged.push(lt);
              }
            });

            if (isAdminView) {
              callback(merged);
            } else {
              const em = userEmail?.toLowerCase().trim() || '';
              const filtered = merged.filter(
                (t) =>
                  (em && t.customerEmail?.toLowerCase().trim() === em) ||
                  (t.userId && t.userId === systemDatabase.getCurrentUser()?.id)
              );
              callback(filtered);
            }
          }
        },
        (error) => {
          console.warn('[FirebaseSupport] Firestore listener fallback to local:', error?.message);
        }
      );
    } catch (err) {
      console.warn('[FirebaseSupport] Firestore init listener error:', err);
    }

    const unsubLocal = systemDatabase.subscribe(() => {
      callback(getLocal());
    });

    return () => {
      unsubscribeFirestore();
      unsubLocal();
    };
  }

  // Create new support ticket with optional Diagnostic Snapshot
  public async createTicket(input: {
    userId?: string;
    customerName: string;
    customerEmail: string;
    customerPhone?: string;
    subject: string;
    departmentId?: string;
    department: string;
    serviceCategory?: string;
    serviceRelated?: string;
    relatedDomain?: string;
    relatedHosting?: string;
    relatedInvoice?: string;
    priority: TicketPriority;
    initialMessage: string;
    attachments?: Array<{ name: string; sizeKb: number; url: string; type?: string }>;
    diagnosticSnapshot?: DiagnosticSnapshot;
  }): Promise<SupportTicket> {
    // 1. Commit to systemDatabase immediately for instant UI feedback
    const localCreated = systemDatabase.createSupportTicket({
      ...input,
      initialMessage: input.initialMessage,
      attachments: input.attachments || [],
    });

    // If diagnostic snapshot attached, save it into ticket
    if (input.diagnosticSnapshot) {
      const currentList = systemDatabase.getSupportTickets();
      const idx = currentList.findIndex((t) => t.id === localCreated.id);
      if (idx >= 0) {
        currentList[idx].diagnosticSnapshot = input.diagnosticSnapshot;
        if (currentList[idx].messages.length > 0) {
          currentList[idx].messages[0].diagnosticSnapshot = input.diagnosticSnapshot;
        }
      }
    }

    // 2. Push to backend Express API
    try {
      fetch('/api/support/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...input,
          ticketNumber: localCreated.ticketNumber,
        }),
      }).catch((err) => console.warn('[SupportAPI] Backend sync notice:', err));
    } catch {}

    // 3. Write to Firestore doc
    try {
      const ticketDocRef = doc(db, 'tickets', localCreated.id);
      await setDoc(ticketDocRef, {
        ...localCreated,
        diagnosticSnapshot: input.diagnosticSnapshot || null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.warn('[FirebaseSupport] Firestore write fallback:', error);
    }

    return localCreated;
  }

  // Add Message Reply (Customer or Staff)
  public async addTicketMessage(
    ticketId: string,
    message: {
      senderName: string;
      senderEmail: string;
      senderRole?: 'customer' | 'support_agent' | 'admin' | 'staff';
      isStaff?: boolean;
      staffBadge?: string;
      isInternalNote?: boolean;
      content: string;
      attachments?: Array<{ name: string; sizeKb: number; url: string; type?: string }>;
      diagnosticSnapshot?: DiagnosticSnapshot;
    }
  ): Promise<SupportTicket | null> {
    const role = message.senderRole || (message.isStaff ? 'support_agent' : 'customer');
    // 1. Commit to systemDatabase
    const updated = systemDatabase.addTicketMessage(ticketId, {
      ...message,
      senderRole: role,
      isStaff: message.isStaff || false,
      isInternalNote: message.isInternalNote || false,
      attachments: message.attachments || [],
    });

    // If diagnostic snapshot was attached to reply
    if (message.diagnosticSnapshot) {
      const tickets = systemDatabase.getSupportTickets();
      const tIdx = tickets.findIndex((t) => t.id === ticketId || t.ticketNumber === ticketId);
      if (tIdx >= 0 && tickets[tIdx].messages.length > 0) {
        const lastMsgIdx = tickets[tIdx].messages.length - 1;
        tickets[tIdx].messages[lastMsgIdx].diagnosticSnapshot = message.diagnosticSnapshot;
        if (message.staffBadge) {
          tickets[tIdx].messages[lastMsgIdx].staffBadge = message.staffBadge;
        }
      }
    }

    // 2. Push to backend API
    try {
      fetch(`/api/support/tickets/${ticketId}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...message,
          senderRole: role,
        }),
      }).catch(() => {});
    } catch {}

    // 3. Write to Firestore
    try {
      const currentTicket = systemDatabase.getSupportTickets().find((t) => t.id === ticketId || t.ticketNumber === ticketId);
      if (currentTicket) {
        const ticketDocRef = doc(db, 'tickets', currentTicket.id);
        await updateDoc(ticketDocRef, {
          messages: currentTicket.messages,
          status: currentTicket.status,
          waitingFor: currentTicket.waitingFor,
          updatedAt: new Date().toISOString(),
          lastReplyAt: new Date().toISOString(),
          lastReplyBy: message.senderName,
        });
      }
    } catch (error) {
      console.warn('[FirebaseSupport] Firestore reply sync warning:', error);
    }

    return updated;
  }

  // Update Status / Assignment
  public async updateTicketStatus(
    ticketId: string,
    status: TicketStatus,
    waitingFor?: TicketWaitingFor,
    actor: string = 'Support Staff'
  ) {
    systemDatabase.updateTicketStatus(ticketId, status, waitingFor, actor);

    try {
      fetch(`/api/support/tickets/${ticketId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, waitingFor }),
      }).catch(() => {});

      const current = systemDatabase.getSupportTickets().find((t) => t.id === ticketId || t.ticketNumber === ticketId);
      if (current) {
        const ticketDocRef = doc(db, 'tickets', current.id);
        await updateDoc(ticketDocRef, {
          status,
          waitingFor: waitingFor || current.waitingFor,
          updatedAt: new Date().toISOString(),
          resolvedAt: status === 'resolved' || status === 'closed' ? new Date().toISOString() : null,
        });
      }
    } catch {}
  }

  // AI Assistant Resolution Generation
  public async requestAiTriage(params: {
    ticketSubject: string;
    department: string;
    serviceRelated?: string;
    messages: TicketMessage[];
  }): Promise<string> {
    try {
      const response = await fetch('/api/support/ai-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success && data.suggestedResolution) {
          return data.suggestedResolution;
        }
      }
    } catch (err) {
      console.warn('[SupportAPI] AI Triage fetch error:', err);
    }

    return 'Thank you for reaching out. Our infrastructure operations team is examining your nameserver and service telemetry. We will post an update shortly.';
  }
}

export const firebaseSupportService = new FirebaseSupportService();
