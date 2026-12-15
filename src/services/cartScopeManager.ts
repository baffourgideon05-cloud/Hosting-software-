import { CartItem } from '../types';
import { systemDatabase, SystemUser } from './systemDatabase';

const GUEST_SESSION_ID_KEY = 'CELOXA_GUEST_SESSION_ID';
const STORAGE_PREFIX = 'CELOXA_SCOPED_CART_';

function dedupeCartItems(items: CartItem[]): CartItem[] {
  if (!Array.isArray(items)) return [];
  const seenIds = new Set<string>();
  const seenDomains = new Set<string>();
  const result: CartItem[] = [];
  for (const item of items) {
    if (!item) continue;
    const idKey = String(item.id || '').trim();
    const domainKey = item.domain
      ? `${item.domain.toLowerCase().trim()}::${item.itemType || 'domain'}`
      : '';
    if ((idKey && seenIds.has(idKey)) || (domainKey && seenDomains.has(domainKey))) {
      continue;
    }
    if (idKey) seenIds.add(idKey);
    if (domainKey) seenDomains.add(domainKey);
    result.push(item);
  }
  return result;
}

class CartScopeManager {
  private guestSessionId: string = '';
  private activeCart: CartItem[] = [];
  private listeners: Set<() => void> = new Set();
  private currentScopeKey: string = '';

  constructor() {
    this.initGuestSession();
    this.refreshActiveScope();
    
    // Listen for database user switches
    systemDatabase.subscribe(() => {
      this.refreshActiveScope();
    });
  }

  private initGuestSession() {
    if (typeof localStorage === 'undefined') return;
    try {
      let id = localStorage.getItem(GUEST_SESSION_ID_KEY);
      if (!id) {
        id = `guest_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
        localStorage.setItem(GUEST_SESSION_ID_KEY, id);
      }
      this.guestSessionId = id;
    } catch (e) {
      this.guestSessionId = `guest_fallback_${Date.now()}`;
    }
  }

  public getScopeKey(user?: SystemUser | null, adminForCustomerId?: string): string {
    if (adminForCustomerId) {
      const adminId = user?.id || 'admin';
      return `${STORAGE_PREFIX}ADMIN_${adminId}_FOR_${adminForCustomerId}`;
    }
    if (user && user.id) {
      return `${STORAGE_PREFIX}USER_${user.id}`;
    }
    return `${STORAGE_PREFIX}${this.guestSessionId}`;
  }

  public refreshActiveScope() {
    const user = systemDatabase.getCurrentUser();
    const newScopeKey = this.getScopeKey(user);

    if (this.currentScopeKey !== newScopeKey) {
      this.currentScopeKey = newScopeKey;
      this.loadCartForScope(newScopeKey);
    }
  }

  private loadCartForScope(scopeKey: string) {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(scopeKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        const deduped = dedupeCartItems(parsed);
        this.activeCart = deduped;
        if (Array.isArray(parsed) && deduped.length !== parsed.length) {
          this.saveCartForScope(scopeKey, deduped);
        }
      } else {
        this.activeCart = [];
      }
      this.notify();
    } catch (e) {
      console.error('[CartScopeManager] Failed to load cart for scope:', scopeKey, e);
      this.activeCart = [];
    }
  }

  private saveCartForScope(scopeKey: string, items: CartItem[]) {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(scopeKey, JSON.stringify(dedupeCartItems(items)));
    } catch (e) {
      console.error('[CartScopeManager] Failed to save cart:', e);
    }
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  public getCart(customUser?: SystemUser | null, adminForCustomerId?: string): CartItem[] {
    const scope = this.getScopeKey(customUser !== undefined ? customUser : systemDatabase.getCurrentUser(), adminForCustomerId);
    if (typeof localStorage !== 'undefined') {
      try {
        const raw = localStorage.getItem(scope);
        if (raw) {
          const parsed = JSON.parse(raw);
          const deduped = dedupeCartItems(parsed);
          if (Array.isArray(parsed) && deduped.length !== parsed.length) {
            this.saveCartForScope(scope, deduped);
          }
          return deduped;
        }
      } catch (e) {}
    }
    return scope === this.currentScopeKey ? [...this.activeCart] : [];
  }

  public setCart(items: CartItem[], customUser?: SystemUser | null, adminForCustomerId?: string) {
    const scope = this.getScopeKey(customUser !== undefined ? customUser : systemDatabase.getCurrentUser(), adminForCustomerId);
    const deduped = dedupeCartItems(items);
    this.saveCartForScope(scope, deduped);
    if (scope === this.currentScopeKey) {
      this.activeCart = deduped;
      this.notify();
    }
  }

  public addItem(item: CartItem, customUser?: SystemUser | null, adminForCustomerId?: string) {
    const current = this.getCart(customUser, adminForCustomerId);
    const targetDomain = item.domain?.toLowerCase().trim();
    // Prevent exact duplicate IDs or domains/plans
    const exists = current.some(
      (i) =>
        i.id === item.id ||
        (targetDomain && i.domain?.toLowerCase().trim() === targetDomain && i.itemType === item.itemType)
    );
    let updated: CartItem[];
    if (exists) {
      updated = current.map((i) =>
        i.id === item.id ||
        (targetDomain && i.domain?.toLowerCase().trim() === targetDomain && i.itemType === item.itemType)
          ? item
          : i
      );
    } else {
      updated = [...current, item];
    }
    this.setCart(updated, customUser, adminForCustomerId);
  }

  public removeItem(itemId: string, customUser?: SystemUser | null, adminForCustomerId?: string) {
    const current = this.getCart(customUser, adminForCustomerId);
    const updated = current.filter((i) => i.id !== itemId);
    this.setCart(updated, customUser, adminForCustomerId);
  }

  public clearCart(customUser?: SystemUser | null, adminForCustomerId?: string) {
    this.setCart([], customUser, adminForCustomerId);
  }

  public migrateGuestCartToUser(userId: string) {
    const guestKey = `${STORAGE_PREFIX}${this.guestSessionId}`;
    const userKey = `${STORAGE_PREFIX}USER_${userId}`;

    if (typeof localStorage === 'undefined') return;
    try {
      const guestRaw = localStorage.getItem(guestKey);
      if (guestRaw) {
        const guestItems: CartItem[] = JSON.parse(guestRaw);
        if (guestItems.length > 0) {
          const userRaw = localStorage.getItem(userKey);
          const userItems: CartItem[] = userRaw ? JSON.parse(userRaw) : [];
          
          // Merge & deduplicate items
          const merged = dedupeCartItems([...userItems, ...guestItems]);
          localStorage.setItem(userKey, JSON.stringify(merged));
          // Clear guest cart
          localStorage.removeItem(guestKey);
        }
      }
      this.refreshActiveScope();
    } catch (e) {
      console.error('[CartScopeManager] Failed to migrate guest cart:', e);
    }
  }
}

export const cartScopeManager = new CartScopeManager();
