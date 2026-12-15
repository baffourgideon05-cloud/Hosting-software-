import React, { useState, useEffect } from 'react';
import {
  Shield,
  ShieldCheck,
  ShieldAlert,
  Lock,
  Key,
  Smartphone,
  Globe,
  Clock,
  LogOut,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Eye,
  EyeOff,
  History,
  Bell,
  Cpu,
  Laptop,
  Check,
  AlertCircle
} from 'lucide-react';
import { securityFetch } from '../services/securityApi';

interface SessionItem {
  sessionId: string;
  isCurrent: boolean;
  deviceType: string;
  browser: string;
  os: string;
  ip: string;
  createdAt: string;
  lastActiveAt: string;
}

interface LoginHistoryItem {
  id: string;
  timestamp: string;
  action: string;
  ipAddress: string;
  details: string;
  status: 'SUCCESS' | 'FAILED';
}

interface SecurityNotificationItem {
  id: string;
  timestamp: string;
  type: string;
  title: string;
  description: string;
  severity: 'info' | 'warning' | 'alert';
}

export const CustomerSecurityCenter: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [userData, setUserData] = useState<any>(null);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [loginHistory, setLoginHistory] = useState<LoginHistoryItem[]>([]);
  const [notifications, setNotifications] = useState<SecurityNotificationItem[]>([]);
  const [activeTab, setActiveTab] = useState<'sessions' | 'login_history' | 'mfa' | 'password' | 'notifications'>('sessions');

  // Password Change Form State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [revokeOtherSessions, setRevokeOtherSessions] = useState(true);
  const [passSubmitting, setPassSubmitting] = useState(false);
  const [passMessage, setPassMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Password Policy live validation
  const [validationScore, setValidationScore] = useState(0);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  // MFA Setup State
  const [mfaSecretData, setMfaSecretData] = useState<{ secret: string; otpAuthUri: string; backupCodes: string[] } | null>(null);
  const [totpVerifyCode, setTotpVerifyCode] = useState('');
  const [mfaLoading, setMfaLoading] = useState(false);
  const [mfaMessage, setMfaMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmDisableMfa, setConfirmDisableMfa] = useState(false);

  useEffect(() => {
    fetchSecurityProfile();
  }, []);

  useEffect(() => {
    if (!newPassword) {
      setValidationScore(0);
      setValidationErrors([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await securityFetch('/api/auth/validate-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: newPassword })
        });
        const data = await res.json();
        setValidationScore(data.score || 0);
        setValidationErrors(data.errors || []);
      } catch {
        // Fallback local validation
        const len = newPassword.length >= 10;
        const up = /[A-Z]/.test(newPassword);
        const low = /[a-z]/.test(newPassword);
        const num = /[0-9]/.test(newPassword);
        const sym = /[!@#$%^&*]/.test(newPassword);
        let sc = 0;
        if (len) sc += 30;
        if (up) sc += 20;
        if (low) sc += 15;
        if (num) sc += 15;
        if (sym) sc += 20;
        setValidationScore(sc);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [newPassword]);

  const fetchSecurityProfile = async () => {
    setLoading(true);
    try {
      const res = await securityFetch('/api/auth/customer-security');
      if (res.ok) {
        const data = await res.json();
        setUserData(data.user);
        setSessions(data.sessions || []);
        setLoginHistory(data.loginHistory || []);
        setNotifications(data.securityNotifications || []);
      }
    } catch (err) {
      console.error('Error fetching security profile:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    try {
      const res = await securityFetch('/api/auth/revoke-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetSessionId: sessionId })
      });
      const data = await res.json();
      if (data.success) {
        fetchSecurityProfile();
      }
    } catch (err) {
      console.error('Failed to revoke session:', err);
    }
  };

  const handleRevokeAllOtherSessions = async () => {
    try {
      const res = await securityFetch('/api/auth/revoke-all-other-sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json();
      if (data.success) {
        fetchSecurityProfile();
      }
    } catch (err) {
      console.error('Failed to revoke other sessions:', err);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMessage(null);

    if (newPassword !== confirmPassword) {
      setPassMessage({ type: 'error', text: 'New password and confirm password do not match.' });
      return;
    }

    if (validationErrors.length > 0) {
      setPassMessage({ type: 'error', text: validationErrors[0] });
      return;
    }

    setPassSubmitting(true);
    try {
      const res = await securityFetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          revokeOtherSessions
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setPassMessage({ type: 'success', text: data.message });
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        fetchSecurityProfile();
      } else {
        setPassMessage({ type: 'error', text: data.error || 'Failed to update password.' });
      }
    } catch (err: any) {
      setPassMessage({ type: 'error', text: err.message || 'Network error while changing password.' });
    } finally {
      setPassSubmitting(false);
    }
  };

  const handleInitiateMfaSetup = async () => {
    setMfaLoading(true);
    setMfaMessage(null);
    try {
      const res = await securityFetch('/api/auth/mfa/setup');
      const data = await res.json();
      if (data.success) {
        setMfaSecretData(data);
      } else {
        setMfaMessage({ type: 'error', text: data.error || 'Failed to initiate MFA setup' });
      }
    } catch (err: any) {
      setMfaMessage({ type: 'error', text: err.message || 'Error initiating MFA' });
    } finally {
      setMfaLoading(false);
    }
  };

  const handleVerifyAndEnableMfa = async () => {
    if (!totpVerifyCode) {
      setMfaMessage({ type: 'error', text: 'Please enter the 6-digit code from your authenticator app.' });
      return;
    }
    setMfaLoading(true);
    try {
      const res = await securityFetch('/api/auth/mfa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: totpVerifyCode })
      });
      const data = await res.json();
      if (data.success) {
        setMfaMessage({ type: 'success', text: 'Multi-Factor Authentication (TOTP) successfully activated!' });
        setMfaSecretData(null);
        setTotpVerifyCode('');
        fetchSecurityProfile();
      } else {
        setMfaMessage({ type: 'error', text: data.error || 'Invalid verification code.' });
      }
    } catch (err: any) {
      setMfaMessage({ type: 'error', text: err.message || 'Verification failed.' });
    } finally {
      setMfaLoading(false);
    }
  };

  const handleDisableMfa = async () => {
    if (!confirmDisableMfa) {
      setConfirmDisableMfa(true);
      setMfaMessage({ type: 'error', text: 'Click "Confirm Deactivate 2FA" to deactivate multi-factor protection.' });
      setTimeout(() => setConfirmDisableMfa(false), 5000);
      return;
    }
    setConfirmDisableMfa(false);
    setMfaLoading(true);
    try {
      const res = await securityFetch('/api/auth/mfa/disable', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setMfaMessage({ type: 'success', text: 'MFA deactivated successfully.' });
        fetchSecurityProfile();
      }
    } catch (err: any) {
      setMfaMessage({ type: 'error', text: err.message || 'Failed to disable MFA.' });
    } finally {
      setMfaLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800">
        <RefreshCw className="w-8 h-8 text-blue-600 animate-spin mb-3" />
        <p className="text-sm font-bold text-slate-600 dark:text-slate-300">Loading Customer Security Center...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-slate-800 rounded-3xl p-6 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 bg-indigo-500/20 text-indigo-300 font-extrabold text-[10px] rounded-full uppercase tracking-wider border border-indigo-500/30">
                Customer Security Suite
              </span>
              {userData?.twoFactorEnabled ? (
                <span className="px-2.5 py-0.5 bg-emerald-500/20 text-emerald-300 font-extrabold text-[10px] rounded-full flex items-center gap-1 border border-emerald-500/30">
                  <ShieldCheck className="w-3 h-3" /> 2FA Protected
                </span>
              ) : (
                <span className="px-2.5 py-0.5 bg-amber-500/20 text-amber-300 font-extrabold text-[10px] rounded-full flex items-center gap-1 border border-amber-500/30">
                  <AlertTriangle className="w-3 h-3" /> 2FA Recommended
                </span>
              )}
            </div>
            <h1 className="text-xl font-black tracking-tight text-white flex items-center gap-2">
              <Shield className="w-5 h-5 text-indigo-400" />
              Account Security & Session Center
            </h1>
            <p className="text-xs text-slate-400 max-w-2xl">
              Inspect your active sessions across devices, monitor login history, manage multi-factor authentication, and enforce strong password policies.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchSecurityProfile}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 flex items-center gap-1.5 transition-all"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh Status</span>
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-slate-200 dark:border-slate-800">
        <button
          onClick={() => setActiveTab('sessions')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 shrink-0 ${
            activeTab === 'sessions'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800'
          }`}
        >
          <Laptop className="w-3.5 h-3.5" />
          <span>Active Sessions ({sessions.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('login_history')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 shrink-0 ${
            activeTab === 'login_history'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>Login History ({loginHistory.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('mfa')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 shrink-0 ${
            activeTab === 'mfa'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>Multi-Factor Authentication (2FA)</span>
        </button>

        <button
          onClick={() => setActiveTab('password')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 shrink-0 ${
            activeTab === 'password'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800'
          }`}
        >
          <Key className="w-3.5 h-3.5" />
          <span>Password & Credentials</span>
        </button>

        <button
          onClick={() => setActiveTab('notifications')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 shrink-0 ${
            activeTab === 'notifications'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800'
          }`}
        >
          <Bell className="w-3.5 h-3.5" />
          <span>Security Notifications ({notifications.length})</span>
        </button>
      </div>

      {/* TAB 1: SESSIONS */}
      {activeTab === 'sessions' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">Active Device Sessions</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                You are currently signed in on these web browsers and devices. Terminate any unfamiliar sessions immediately.
              </p>
            </div>
            {sessions.filter(s => !s.isCurrent).length > 0 && (
              <button
                onClick={handleRevokeAllOtherSessions}
                className="px-3 py-1.5 bg-rose-600/10 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 dark:border-rose-900/50 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Revoke All Other Sessions</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sessions.map(sess => (
              <div
                key={sess.sessionId}
                className={`p-5 rounded-2xl border transition-all ${
                  sess.isCurrent
                    ? 'bg-blue-50/50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900/50 shadow-sm'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300">
                      {sess.deviceType === 'Mobile' ? <Smartphone className="w-5 h-5" /> : <Laptop className="w-5 h-5" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-xs text-slate-900 dark:text-white">
                          {sess.browser} on {sess.os}
                        </span>
                        {sess.isCurrent && (
                          <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-extrabold text-[10px] rounded-full border border-emerald-500/30">
                            Current Device
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                        <Globe className="w-3 h-3" /> IP: {sess.ip}
                      </p>
                    </div>
                  </div>

                  {!sess.isCurrent && (
                    <button
                      onClick={() => handleRevokeSession(sess.sessionId)}
                      className="px-2.5 py-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg text-xs font-bold border border-rose-200 dark:border-rose-900/40 transition-all flex items-center gap-1"
                    >
                      <LogOut className="w-3 h-3" />
                      <span>Revoke</span>
                    </button>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Signed in: {new Date(sess.createdAt).toLocaleDateString()}
                  </span>
                  <span>Last active: {new Date(sess.lastActiveAt).toLocaleTimeString()}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: LOGIN HISTORY */}
      {activeTab === 'login_history' && (
        <div className="space-y-4">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">Recent Authentication History</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Audit log of recent sign-in attempts, MFA challenges, and credential verifications.
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 font-extrabold">
                    <th className="py-3 px-4">Event Type</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">IP Address</th>
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {loginHistory.map(item => (
                    <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                        {item.action.replace(/_/g, ' ')}
                      </td>
                      <td className="py-3 px-4">
                        {item.status === 'SUCCESS' ? (
                          <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-extrabold text-[10px] rounded-full flex items-center gap-1 w-max">
                            <CheckCircle2 className="w-3 h-3" /> Success
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 bg-rose-500/10 text-rose-600 dark:text-rose-400 font-extrabold text-[10px] rounded-full flex items-center gap-1 w-max">
                            <XCircle className="w-3 h-3" /> Failed
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 font-mono text-[11px]">
                        {item.ipAddress}
                      </td>
                      <td className="py-3 px-4 text-slate-500 dark:text-slate-400">
                        {new Date(item.timestamp).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 text-[11px] max-w-xs truncate">
                        {item.details}
                      </td>
                    </tr>
                  ))}
                  {loginHistory.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400 text-xs">
                        No login events recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MFA MANAGEMENT */}
      {activeTab === 'mfa' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-blue-600" />
                Two-Factor Authentication (TOTP Authenticator)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Protect your client account by requiring a 6-digit code from Google Authenticator, Authy, or 1Password when signing in.
              </p>
            </div>

            <div>
              {userData?.twoFactorEnabled ? (
                <button
                  onClick={handleDisableMfa}
                  disabled={mfaLoading}
                  className={`px-4 py-2 text-white rounded-xl text-xs font-bold transition-all shadow-md ${
                    confirmDisableMfa
                      ? 'bg-amber-600 hover:bg-amber-500 shadow-amber-600/20'
                      : 'bg-rose-600 hover:bg-rose-500 shadow-rose-600/20'
                  }`}
                >
                  {confirmDisableMfa ? 'Confirm Deactivate 2FA' : 'Deactivate 2FA'}
                </button>
              ) : (
                <button
                  onClick={handleInitiateMfaSetup}
                  disabled={mfaLoading}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-600/20 flex items-center gap-1.5"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Setup Authenticator App</span>
                </button>
              )}
            </div>
          </div>

          {mfaMessage && (
            <div
              className={`p-4 rounded-xl text-xs font-bold flex items-center gap-2 ${
                mfaMessage.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                  : 'bg-rose-50 text-rose-800 dark:bg-rose-950/30 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
              }`}
            >
              {mfaMessage.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
              <span>{mfaMessage.text}</span>
            </div>
          )}

          {/* MFA Setup Wizard */}
          {mfaSecretData && (
            <div className="p-6 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
              <h3 className="font-extrabold text-xs text-slate-900 dark:text-white uppercase tracking-wider">
                Step 1: Scan Secret or Add Manually
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Open your authenticator app and enter the secret key below, or use the account name <code className="bg-slate-200 dark:bg-slate-800 px-1.5 py-0.5 rounded text-[11px] font-mono">{userData?.email}</code>.
              </p>

              <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <p className="text-[10px] text-slate-400 uppercase font-bold">Secret Key</p>
                  <p className="font-mono text-sm font-black text-blue-600 dark:text-blue-400 tracking-wider">
                    {mfaSecretData.secret}
                  </p>
                </div>
              </div>

              {/* Emergency Backup Codes */}
              {mfaSecretData.backupCodes && (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    Emergency Backup Codes (Save these in a secure password manager):
                  </p>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {mfaSecretData.backupCodes.map((code, idx) => (
                      <div key={idx} className="p-2 bg-white dark:bg-slate-900 rounded-lg text-center font-mono text-xs font-bold border border-slate-200 dark:border-slate-800">
                        {code}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <h3 className="font-extrabold text-xs text-slate-900 dark:text-white uppercase tracking-wider">
                  Step 2: Enter 6-digit Code to Confirm
                </h3>
                <div className="flex items-center gap-3">
                  <input
                    type="text"
                    maxLength={6}
                    value={totpVerifyCode}
                    onChange={(e) => setTotpVerifyCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    className="w-48 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono text-sm tracking-widest text-center font-black focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    onClick={handleVerifyAndEnableMfa}
                    disabled={mfaLoading || totpVerifyCode.length !== 6}
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-emerald-600/20"
                  >
                    Verify & Activate 2FA
                  </button>
                  <button
                    onClick={() => setMfaSecretData(null)}
                    className="px-4 py-2.5 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: PASSWORD & CREDENTIALS */}
      {activeTab === 'password' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-6">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-blue-600" />
              Change Password & Manage Credentials
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Ensure your password complies with enterprise security standards. Passwords cannot be reused from recent history.
            </p>
          </div>

          {passMessage && (
            <div
              className={`p-4 rounded-xl text-xs font-bold flex items-center gap-2 ${
                passMessage.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                  : 'bg-rose-50 text-rose-800 dark:bg-rose-950/30 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
              }`}
            >
              {passMessage.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
              <span>{passMessage.text}</span>
            </div>
          )}

          <form onSubmit={handleChangePassword} className="space-y-4 max-w-lg">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Current Password
              </label>
              <div className="relative">
                <input
                  type={showCurrentPass ? 'text' : 'password'}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPass(!showCurrentPass)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  {showCurrentPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                New Secure Password
              </label>
              <div className="relative">
                <input
                  type={showNewPass ? 'text' : 'password'}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 10 characters, upper/lowercase, numbers & symbols"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPass(!showNewPass)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {/* Password Strength Meter */}
              {newPassword && (
                <div className="mt-2 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-slate-500">Strength Score:</span>
                    <span className={`font-black ${validationScore >= 80 ? 'text-emerald-500' : validationScore >= 50 ? 'text-amber-500' : 'text-rose-500'}`}>
                      {validationScore}% ({validationScore >= 80 ? 'Strong' : validationScore >= 50 ? 'Moderate' : 'Weak'})
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        validationScore >= 80 ? 'bg-emerald-500' : validationScore >= 50 ? 'bg-amber-500' : 'bg-rose-500'
                      }`}
                      style={{ width: `${validationScore}%` }}
                    />
                  </div>
                  {validationErrors.length > 0 && (
                    <ul className="text-[11px] text-rose-500 space-y-0.5 pt-1">
                      {validationErrors.map((err, i) => (
                        <li key={i} className="flex items-center gap-1">
                          <XCircle className="w-3 h-3 shrink-0" /> {err}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="revoke_others"
                checked={revokeOtherSessions}
                onChange={(e) => setRevokeOtherSessions(e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
              />
              <label htmlFor="revoke_others" className="text-xs text-slate-600 dark:text-slate-400 font-bold">
                Log out of all other active devices on password change (Recommended)
              </label>
            </div>

            <button
              type="submit"
              disabled={passSubmitting || (newPassword ? validationErrors.length > 0 : false)}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-600/20"
            >
              {passSubmitting ? 'Updating Password...' : 'Save New Password'}
            </button>
          </form>
        </div>
      )}

      {/* TAB 5: NOTIFICATIONS */}
      {activeTab === 'notifications' && (
        <div className="space-y-4">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">Account Security Notifications</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Real-time security events, session changes, and authentication alerts for your account.
            </p>
          </div>

          <div className="space-y-3">
            {notifications.map(n => (
              <div
                key={n.id}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start gap-3 shadow-sm"
              >
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  n.severity === 'alert'
                    ? 'bg-rose-500/10 text-rose-600'
                    : n.severity === 'warning'
                    ? 'bg-amber-500/10 text-amber-600'
                    : 'bg-blue-500/10 text-blue-600'
                }`}>
                  <Bell className="w-4 h-4" />
                </div>
                <div className="space-y-0.5 flex-1">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-xs text-slate-900 dark:text-white">{n.title}</h3>
                    <span className="text-[10px] text-slate-400">{new Date(n.timestamp).toLocaleString()}</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{n.description}</p>
                </div>
              </div>
            ))}
            {notifications.length === 0 && (
              <div className="p-8 text-center text-slate-400 text-xs bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                No new security notifications. Your account is operating normally.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
