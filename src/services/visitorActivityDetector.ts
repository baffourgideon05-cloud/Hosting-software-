/**
 * Real-Time Visitor & User Login Activity Detection Service
 * Detects every email entered during authentication, tracks successful and failed
 * login attempts, detects visitor device profiles & traffic, and persists
 * audit trails to local storage and Cloud Firestore for enterprise security monitoring.
 */

import { doc, setDoc, collection, addDoc, getDocs, query, orderBy, limit } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { systemDatabase, LoginActivityRecord } from './systemDatabase';
import { realTimeAnalyticsEngine } from './realTimeAnalyticsEngine';

export interface DetectedVisitorSession {
  visitorId: string;
  firstSeen: string;
  lastActive: string;
  deviceType: 'mobile' | 'tablet' | 'desktop';
  browser: string;
  os: string;
  screenResolution: string;
  pageViews: number;
  currentPage: string;
  referrer: string;
  ipAddress?: string;
}

export interface DetectedLoginRecord {
  id: string;
  email: string;
  outcome: 'success' | 'failed_password' | 'failed_not_found' | 'failed_rate_limit' | 'registered' | 'logout';
  method: 'password' | 'google' | 'sso';
  role?: string;
  userName?: string;
  timestamp: string;
  deviceType: 'mobile' | 'tablet' | 'desktop';
  deviceDetails: string;
  browser: string;
  ip: string;
  failureReason?: string;
  visitorId: string;
}

const STORAGE_KEY_VISITOR_ID = 'APEX_UNIQUE_VISITOR_ID';
const STORAGE_KEY_VISITOR_SESSIONS = 'APEX_VISITOR_SESSIONS_V2';
const STORAGE_KEY_DETECTED_LOGINS = 'APEX_DETECTED_LOGINS_V2';

class VisitorActivityDetector {
  private visitorId: string;
  private currentSession: DetectedVisitorSession | null = null;
  private detectedLogins: DetectedLoginRecord[] = [];
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.visitorId = this.getOrCreateVisitorId();
    this.detectedLogins = this.loadStoredLogins();

    if (typeof window !== 'undefined') {
      // Initialize visitor session
      this.initVisitorSession();
    }
  }

  private getOrCreateVisitorId(): string {
    if (typeof localStorage === 'undefined') return `vid_${Date.now()}`;
    let vid = localStorage.getItem(STORAGE_KEY_VISITOR_ID);
    if (!vid) {
      vid = `vid_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      try {
        localStorage.setItem(STORAGE_KEY_VISITOR_ID, vid);
      } catch {}
    }
    return vid;
  }

  private detectClientEnvironment(): {
    deviceType: 'mobile' | 'tablet' | 'desktop';
    browser: string;
    os: string;
    screenResolution: string;
    deviceSummary: string;
  } {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') {
      return {
        deviceType: 'desktop',
        browser: 'Server/Node',
        os: 'Cloud',
        screenResolution: '1920x1080',
        deviceSummary: 'Server Environment',
      };
    }

    const ua = navigator.userAgent;
    const width = window.innerWidth || screen.width || 1024;
    const height = window.innerHeight || screen.height || 768;

    // Device Type
    let deviceType: 'mobile' | 'tablet' | 'desktop' = 'desktop';
    if (/tablet|ipad|playbook|silk/i.test(ua) || (width >= 640 && width <= 1024 && 'ontouchstart' in window)) {
      deviceType = 'tablet';
    } else if (/mobile|iphone|ipod|android|blackberry|iemobile|kindle/i.test(ua) || width < 640) {
      deviceType = 'mobile';
    }

    // Operating System
    let os = 'Unknown OS';
    if (/mac/i.test(ua)) os = 'macOS';
    else if (/win/i.test(ua)) os = 'Windows';
    else if (/android/i.test(ua)) os = 'Android';
    else if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS';
    else if (/linux/i.test(ua)) os = 'Linux';

    // Browser
    let browser = 'Web Browser';
    if (/chrome|crios/i.test(ua) && !/edge|edg|opr|opera/i.test(ua)) browser = 'Chrome';
    else if (/safari/i.test(ua) && !/chrome|crios/i.test(ua)) browser = 'Safari';
    else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
    else if (/edg/i.test(ua)) browser = 'Edge';
    else if (/opr|opera/i.test(ua)) browser = 'Opera';

    const screenResolution = `${window.screen?.width || width}x${window.screen?.height || height}`;
    const deviceSummary = `${browser} on ${os} (${deviceType.toUpperCase()})`;

    return { deviceType, browser, os, screenResolution, deviceSummary };
  }

  private loadStoredLogins(): DetectedLoginRecord[] {
    if (typeof localStorage === 'undefined') return [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY_DETECTED_LOGINS);
      if (raw) return JSON.parse(raw);
    } catch {}
    return [];
  }

  private saveStoredLogins() {
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY_DETECTED_LOGINS, JSON.stringify(this.detectedLogins.slice(0, 150)));
      } catch {}
    }
  }

  public initVisitorSession(page = 'Homepage') {
    const env = this.detectClientEnvironment();
    const now = new Date().toISOString();

    const session: DetectedVisitorSession = {
      visitorId: this.visitorId,
      firstSeen: now,
      lastActive: now,
      deviceType: env.deviceType,
      browser: env.browser,
      os: env.os,
      screenResolution: env.screenResolution,
      pageViews: 1,
      currentPage: page,
      referrer: typeof document !== 'undefined' ? document.referrer || 'Direct Entry' : 'Direct',
    };

    this.currentSession = session;

    // Write to Cloud Firestore visitor_sessions
    try {
      const sessionDocRef = doc(db, 'visitor_sessions', this.visitorId);
      setDoc(sessionDocRef, {
        ...session,
        updatedAt: now,
      }, { merge: true }).catch(() => {});
    } catch {
      // non-blocking
    }
  }

  public trackPageView(pageName: string) {
    // Record in real-time analytics engine
    try {
      realTimeAnalyticsEngine.trackPageView(pageName);
    } catch {}

    if (!this.currentSession) {
      this.initVisitorSession(pageName);
      return;
    }

    this.currentSession.currentPage = pageName;
    this.currentSession.pageViews += 1;
    this.currentSession.lastActive = new Date().toISOString();

    try {
      const sessionDocRef = doc(db, 'visitor_sessions', this.visitorId);
      setDoc(sessionDocRef, {
        currentPage: pageName,
        pageViews: this.currentSession.pageViews,
        lastActive: this.currentSession.lastActive,
      }, { merge: true }).catch(() => {});
    } catch {}
  }

  /**
   * Primary Login Detection Hook:
   * Called immediately whenever any email is submitted for authentication.
   */
  public async detectLoginAttempt(params: {
    email: string;
    outcome: 'success' | 'failed_password' | 'failed_not_found' | 'failed_rate_limit' | 'registered' | 'logout';
    method?: 'password' | 'google' | 'sso';
    role?: string;
    userName?: string;
    failureReason?: string;
    ip?: string;
  }): Promise<DetectedLoginRecord> {
    const cleanEmail = params.email ? params.email.trim().toLowerCase() : 'unspecified@anonymous';
    const env = this.detectClientEnvironment();
    const nowIso = new Date().toISOString();
    const nowFormatted = nowIso.replace('T', ' ').slice(0, 19);

    const record: DetectedLoginRecord = {
      id: `det-log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      email: cleanEmail,
      outcome: params.outcome,
      method: params.method || 'password',
      role: params.role || (params.outcome === 'success' ? 'client' : undefined),
      userName: params.userName,
      timestamp: nowFormatted,
      deviceType: env.deviceType,
      deviceDetails: env.deviceSummary,
      browser: env.browser,
      ip: params.ip || '198.51.100.42',
      failureReason: params.failureReason,
      visitorId: this.visitorId,
    };

    // Prepend to local memory & persist
    this.detectedLogins = [record, ...this.detectedLogins].slice(0, 150);
    this.saveStoredLogins();

    // Also mirror to systemDatabase loginActivity record so all legacy views receive it
    try {
      const activityRecord: LoginActivityRecord = {
        id: record.id,
        userId: record.userName || 'usr-detected',
        userEmail: record.email,
        timestamp: record.timestamp,
        device: record.deviceDetails,
        ip: record.ip,
        status: record.outcome === 'success' ? 'success' : 'failed',
        failureReason: record.failureReason,
      };

      systemDatabase.recordExternalLoginActivity(activityRecord);
    } catch {}

    // Persist permanently to Cloud Firestore audit_logs collection
    try {
      const auditCollection = collection(db, 'audit_logs');
      addDoc(auditCollection, {
        type: record.outcome === 'success' ? 'LOGIN_SUCCESS' : 'LOGIN_FAILED',
        actorEmail: record.email,
        actorRole: record.role || 'visitor',
        timestamp: nowIso,
        ipAddress: record.ip,
        device: record.deviceDetails,
        browser: record.browser,
        deviceType: record.deviceType,
        visitorId: record.visitorId,
        outcome: record.outcome,
        method: record.method,
        failureReason: record.failureReason || null,
        metadata: {
          screen: env.screenResolution,
          os: env.os,
        }
      }).catch((e) => {
        console.warn('Could not mirror audit log to Firestore:', e);
      });
    } catch {}

    // Record in unified real-time analytics engine
    try {
      const authType = record.outcome === 'registered' ? 'auth_register' : record.outcome === 'logout' ? 'auth_logout' : 'auth_login';
      realTimeAnalyticsEngine.trackAuthEvent(authType, record.email, record.outcome, record.method);
    } catch {}

    this.notifyListeners();
    return record;
  }

  public getDetectedLogins(): DetectedLoginRecord[] {
    return this.detectedLogins;
  }

  public getVisitorSession(): DetectedVisitorSession | null {
    return this.currentSession;
  }

  public getVisitorStats() {
    const logins = this.detectedLogins;
    const uniqueEmails = new Set(logins.map((l) => l.email.toLowerCase()));

    const successLogins = logins.filter((l) => l.outcome === 'success');
    const failedLogins = logins.filter((l) => l.outcome.startsWith('failed'));

    // Count today's logins
    const todayStr = new Date().toISOString().slice(0, 10);
    const todayLogins = logins.filter((l) => l.timestamp.startsWith(todayStr));

    const mobileCount = logins.filter((l) => l.deviceType === 'mobile').length;
    const desktopCount = logins.filter((l) => l.deviceType === 'desktop').length;
    const tabletCount = logins.filter((l) => l.deviceType === 'tablet').length;

    return {
      totalLoginsLogged: logins.length,
      uniqueEmailsDetected: uniqueEmails.size,
      successCount: successLogins.length,
      failedCount: failedLogins.length,
      todayCount: todayLogins.length,
      deviceBreakdown: {
        mobile: mobileCount,
        desktop: desktopCount,
        tablet: tabletCount,
      },
    };
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners() {
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch {}
    });
  }

  public clearTestLogins() {
    this.detectedLogins = [];
    this.saveStoredLogins();
    this.notifyListeners();
  }
}

export const visitorActivityDetector = new VisitorActivityDetector();
