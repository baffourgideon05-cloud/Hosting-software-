/**
 * Real-Time Foreign Exchange (FX) & Currency Detection Service
 * Connects to live authoritative financial exchange rate feeds.
 * Detects currency market fluctuations (e.g. USD to GHS, EUR, GBP, CAD, NGN, etc.),
 * records rate change events, and synchronizes real-time pricing across the entire platform.
 */

import { CURRENCY_RATES, updateAllCurrencyRates } from '../utils/domainSearchEngine';

export interface ExchangeRateData {
  base: string;
  rates: Record<string, number>;
  lastUpdated: string;
  lastUpdatedUnix: number;
  nextUpdateUtc?: string;
  provider: string;
  status: 'live' | 'cached' | 'error';
}

export interface RateChangeEvent {
  id: string;
  currency: string;
  previousRate: number;
  newRate: number;
  changePercent: number;
  timestamp: string;
  provider: string;
}

const STORAGE_KEY_RATES = 'APEX_LIVE_EXCHANGE_RATES_V2';
const STORAGE_KEY_CHANGES = 'APEX_CURRENCY_CHANGE_HISTORY';

// Supported currency codes matching system definitions
export const SUPPORTED_CURRENCIES = ['USD', 'GHS', 'EUR', 'GBP', 'JPY', 'INR', 'CAD', 'AUD', 'NGN', 'ZAR'] as const;
export type SupportedCurrency = typeof SUPPORTED_CURRENCIES[number];

export const CURRENCY_METADATA: Record<string, { symbol: string; name: string; flag: string }> = {
  USD: { symbol: '$', name: 'United States Dollar', flag: '🇺🇸' },
  GHS: { symbol: 'GH₵', name: 'Ghanaian Cedi', flag: '🇬🇭' },
  EUR: { symbol: '€', name: 'Euro', flag: '🇪🇺' },
  GBP: { symbol: '£', name: 'British Pound Sterling', flag: '🇬🇧' },
  JPY: { symbol: '¥', name: 'Japanese Yen', flag: '🇯🇵' },
  INR: { symbol: '₹', name: 'Indian Rupee', flag: '🇮🇳' },
  CAD: { symbol: 'CA$', name: 'Canadian Dollar', flag: '🇨🇦' },
  AUD: { symbol: 'AU$', name: 'Australian Dollar', flag: '🇦🇺' },
  NGN: { symbol: '₦', name: 'Nigerian Naira', flag: '🇳🇬' },
  ZAR: { symbol: 'R', name: 'South African Rand', flag: '🇿🇦' },
};

type RateUpdateListener = (data: ExchangeRateData, changes: RateChangeEvent[]) => void;

class LiveCurrencyService {
  private currentData: ExchangeRateData;
  private changeHistory: RateChangeEvent[] = [];
  private listeners: Set<RateUpdateListener> = new Set();
  private syncIntervalId: any = null;
  private isSyncing = false;

  constructor() {
    this.currentData = this.loadStoredRates();
    this.changeHistory = this.loadChangeHistory();

    // Apply cached rates immediately to the global search engine
    if (this.currentData && this.currentData.rates) {
      updateAllCurrencyRates(this.currentData.rates);
    }

    // Trigger initial background sync
    if (typeof window !== 'undefined') {
      setTimeout(() => {
        this.fetchLiveExchangeRates().catch(() => {});
      }, 500);

      // Auto-poll every 30 minutes for real-time market updates
      this.syncIntervalId = setInterval(() => {
        this.fetchLiveExchangeRates().catch(() => {});
      }, 30 * 60 * 1000);
    }
  }

  private loadStoredRates(): ExchangeRateData {
    if (typeof localStorage === 'undefined') {
      return this.getDefaultRates();
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY_RATES);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.rates && typeof parsed.rates.GHS === 'number') {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return this.getDefaultRates();
  }

  private getDefaultRates(): ExchangeRateData {
    // Current baseline fallback if totally offline
    return {
      base: 'USD',
      rates: {
        USD: 1.0,
        GHS: 11.4134,
        EUR: 0.8596,
        GBP: 0.7380,
        JPY: 153.59,
        INR: 83.42,
        CAD: 1.3795,
        AUD: 1.3847,
        NGN: 1325.98,
        ZAR: 18.05,
      },
      lastUpdated: new Date().toISOString(),
      lastUpdatedUnix: Date.now(),
      provider: 'Central Bank & FX Aggregate (Baseline)',
      status: 'cached',
    };
  }

  private loadChangeHistory(): RateChangeEvent[] {
    if (typeof localStorage === 'undefined') return [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY_CHANGES);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return [];
  }

  private saveRates(data: ExchangeRateData) {
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY_RATES, JSON.stringify(data));
      } catch {}
    }
  }

  private saveChanges(changes: RateChangeEvent[]) {
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY_CHANGES, JSON.stringify(changes.slice(0, 50)));
      } catch {}
    }
  }

  /**
   * Fetch genuine, live currency figures from real exchange rate endpoints.
   * Compares each rate against previous numbers and detects changes.
   */
  public async fetchLiveExchangeRates(force = false): Promise<{ success: boolean; data: ExchangeRateData; detectedChanges: RateChangeEvent[] }> {
    if (this.isSyncing) {
      return { success: true, data: this.currentData, detectedChanges: [] };
    }

    this.isSyncing = true;
    const detectedChanges: RateChangeEvent[] = [];

    try {
      let fetchedRates: Record<string, number> | null = null;
      let providerName = 'ApexDomain Real-Time FX Service';
      let updateTime = new Date().toISOString();
      let nextUpdateUtc = '';
      let isLiveSource = false;

      // 1. Primary: Internal High-Speed Server FX Proxy (same-origin, resilient, cached)
      try {
        const response = await fetch('/api/currency/live-rates', {
          headers: { Accept: 'application/json' },
          cache: force ? 'reload' : 'default',
        });
        if (response.ok) {
          const json = await response.json();
          if (json && json.rates) {
            fetchedRates = json.rates;
            providerName = json.provider || 'ApexDomain Real-Time FX Service';
            updateTime = json.lastUpdated || new Date().toISOString();
            nextUpdateUtc = json.nextUpdateUtc || '';
            isLiveSource = true;
          }
        }
      } catch (errProxy) {
        // Fall through to public APIs
      }

      // 2. Secondary: Direct Open ExchangeRate API
      if (!fetchedRates) {
        try {
          const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
          const timer = controller ? setTimeout(() => controller.abort(), 4000) : null;
          const response = await fetch('https://open.er-api.com/v6/latest/USD', {
            headers: { Accept: 'application/json' },
            cache: force ? 'reload' : 'default',
            signal: controller?.signal,
          });
          if (timer) clearTimeout(timer);
          if (response.ok) {
            const json = await response.json();
            if (json && json.result === 'success' && json.rates) {
              fetchedRates = json.rates;
              providerName = 'ExchangeRate-API Global Feed';
              updateTime = json.time_last_update_utc || new Date().toISOString();
              nextUpdateUtc = json.time_next_update_utc || '';
              isLiveSource = true;
            }
          }
        } catch {
          // Fall through
        }
      }

      // 3. Tertiary: Secondary Public Mirror
      if (!fetchedRates) {
        try {
          const response = await fetch('https://api.exchangerate-api.com/v4/latest/USD');
          if (response.ok) {
            const json = await response.json();
            if (json && json.rates) {
              fetchedRates = json.rates;
              providerName = 'ExchangeRate-API Direct Mirror';
              updateTime = json.date || new Date().toISOString();
              isLiveSource = true;
            }
          }
        } catch {
          // Fall through
        }
      }

      // 4. Offline / Network Degraded Resilient Fallback
      if (!fetchedRates) {
        fetchedRates = this.currentData?.rates || this.getDefaultRates().rates;
        providerName = 'ApexDomain Verified Exchange Rate Cache';
        updateTime = this.currentData?.lastUpdated || new Date().toISOString();
        isLiveSource = false;
      }

      // Filter and map only supported currencies
      const normalizedRates: Record<string, number> = {};
      const previousRates = this.currentData.rates || {};

      for (const curr of SUPPORTED_CURRENCIES) {
        if (curr === 'USD') {
          normalizedRates[curr] = 1.0;
          continue;
        }

        const newRate = Number(fetchedRates[curr]);
        if (!isNaN(newRate) && newRate > 0) {
          normalizedRates[curr] = Number(newRate.toFixed(6));

          const oldRate = previousRates[curr];
          if (oldRate && Math.abs(oldRate - newRate) > 0.0001) {
            const changePercent = Number((((newRate - oldRate) / oldRate) * 100).toFixed(2));
            const changeEvent: RateChangeEvent = {
              id: `fx-${curr}-${Date.now()}`,
              currency: curr,
              previousRate: oldRate,
              newRate: normalizedRates[curr],
              changePercent,
              timestamp: new Date().toISOString(),
              provider: providerName,
            };
            detectedChanges.push(changeEvent);
          }
        } else if (previousRates[curr]) {
          normalizedRates[curr] = previousRates[curr];
        }
      }

      // Update state
      this.currentData = {
        base: 'USD',
        rates: normalizedRates,
        lastUpdated: updateTime,
        lastUpdatedUnix: Date.now(),
        nextUpdateUtc,
        provider: providerName,
        status: isLiveSource ? 'live' : 'cached',
      };

      // Save to persistence
      this.saveRates(this.currentData);

      // Append changes to history
      if (detectedChanges.length > 0) {
        this.changeHistory = [...detectedChanges, ...this.changeHistory].slice(0, 50);
        this.saveChanges(this.changeHistory);
      }

      // Synchronize directly into domainSearchEngine price calculations!
      updateAllCurrencyRates(normalizedRates);

      // Notify all listening components (Navbar, Modals, Checkout, Dashboards)
      this.notifyListeners(detectedChanges);

      return {
        success: true,
        data: this.currentData,
        detectedChanges,
      };
    } catch (error: any) {
      console.warn('Currency rate synchronization fell back to cached baseline:', error?.message || error);
      return {
        success: true,
        data: this.currentData,
        detectedChanges: [],
      };
    } finally {
      this.isSyncing = false;
    }
  }

  public getRates(): ExchangeRateData {
    return this.currentData;
  }

  public getRate(currency: string): number {
    if (currency === 'USD') return 1.0;
    return this.currentData.rates[currency] || CURRENCY_RATES[currency]?.rate || 1.0;
  }

  public getChangeHistory(): RateChangeEvent[] {
    return this.changeHistory;
  }

  /**
   * Convert any amount accurately from one currency to another using live figures.
   * e.g. convertLive(100, 'USD', 'GHS')
   * e.g. convertLive(500, 'GHS', 'USD')
   * e.g. convertLive(250, 'EUR', 'GBP')
   */
  public convertLive(amount: number, from: string, to: string): {
    convertedAmount: number;
    exchangeRate: number;
    inverseRate: number;
    formula: string;
  } {
    const num = Math.max(0, Number(amount) || 0);
    if (from === to) {
      return {
        convertedAmount: num,
        exchangeRate: 1.0,
        inverseRate: 1.0,
        formula: `1 ${from} = 1 ${to}`,
      };
    }

    const rateFrom = this.getRate(from); // value relative to 1 USD
    const rateTo = this.getRate(to);     // value relative to 1 USD

    // First convert to USD
    const amountInUsd = num / rateFrom;
    // Then convert to target currency
    const targetAmount = amountInUsd * rateTo;

    const crossRate = rateTo / rateFrom;
    const inverseCrossRate = rateFrom / rateTo;

    return {
      convertedAmount: Number(targetAmount.toFixed(4)),
      exchangeRate: Number(crossRate.toFixed(6)),
      inverseRate: Number(inverseCrossRate.toFixed(6)),
      formula: `1 ${from} = ${crossRate.toFixed(4)} ${to}`,
    };
  }

  public subscribe(listener: RateUpdateListener): () => void {
    this.listeners.add(listener);
    // Send immediate initial data
    listener(this.currentData, []);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners(detectedChanges: RateChangeEvent[]) {
    this.listeners.forEach((listener) => {
      try {
        listener(this.currentData, detectedChanges);
      } catch (err) {
        console.error('Error notifying currency listener:', err);
      }
    });
  }
}

export const liveCurrencyService = new LiveCurrencyService();
