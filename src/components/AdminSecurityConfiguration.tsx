import React, { useState, useEffect } from 'react';
import {
  Sliders,
  Shield,
  Key,
  Lock,
  Clock,
  Bell,
  Globe,
  RefreshCw,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Send,
  Check
} from 'lucide-react';
import { EnterpriseSecurityConfig, DEFAULT_ENTERPRISE_CONFIG } from '../types/securityTypes';
import { securityFetch } from '../services/securityApi';

interface AdminSecurityConfigurationProps {
  onSaved?: () => void;
}

export const AdminSecurityConfiguration: React.FC<AdminSecurityConfigurationProps> = ({ onSaved }) => {
  const [config, setConfig] = useState<EnterpriseSecurityConfig>(DEFAULT_ENTERPRISE_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [testEmail, setTestEmail] = useState('');
  const [testingAlert, setTestingAlert] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    fetchConfig();
  }, []);

  const fetchConfig = async () => {
    setLoading(true);
    try {
      const res = await securityFetch('/api/security/configuration');
      if (res.ok) {
        const data = await res.json();
        if (data.config) {
          setConfig(data.config);
          setTestEmail(data.config.alertsAndNotifications?.primaryAlertEmail || '');
        }
      }
    } catch (err) {
      console.error('Failed to load security configuration:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await securityFetch('/api/security/configuration/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config)
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: 'Enterprise security policies and controls updated successfully!' });
        if (onSaved) onSaved();
      } else {
        setMessage({ type: 'error', text: data.error || 'Failed to update configuration.' });
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Error updating configuration' });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!confirmReset) {
      setConfirmReset(true);
      setMessage({ type: 'error', text: 'Click "Confirm Reset Baseline" again to restore baseline defaults.' });
      setTimeout(() => setConfirmReset(false), 5000);
      return;
    }
    setConfirmReset(false);
    setSaving(true);
    try {
      const res = await securityFetch('/api/security/configuration/reset', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setConfig(data.config);
        setMessage({ type: 'success', text: 'Security policies reset to baseline defaults.' });
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Reset failed' });
    } finally {
      setSaving(false);
    }
  };

  const handleTestAlert = async () => {
    setTestingAlert(true);
    try {
      const res = await securityFetch('/api/security/configuration/test-alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ testEmail })
      });
      const data = await res.json();
      setMessage({ type: 'success', text: data.message });
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Test alert failed' });
    } finally {
      setTestingAlert(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-slate-900 rounded-3xl border border-slate-800">
        <RefreshCw className="w-8 h-8 text-indigo-400 animate-spin mb-3" />
        <p className="text-sm font-bold text-slate-300">Loading Enterprise Security Configuration...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-slate-100">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 p-6 rounded-3xl border border-slate-800 shadow-xl">
        <div>
          <h1 className="text-lg font-black text-white flex items-center gap-2">
            <Sliders className="w-5 h-5 text-indigo-400" />
            Enterprise Security Policy & Controls Configuration
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Centrally manage password complexity, brute-force rate limits, multi-factor mandates, session timeouts, and intrusion alerting.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleReset}
            disabled={saving}
            className={`px-3.5 py-2 text-xs font-bold rounded-xl border flex items-center gap-1.5 transition-all ${
              confirmReset
                ? 'bg-rose-600 hover:bg-rose-500 text-white border-rose-500'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{confirmReset ? 'Confirm Reset Baseline' : 'Reset to Baseline'}</span>
          </button>

          <button
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/30 flex items-center gap-1.5 transition-all"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Configuration'}</span>
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`p-4 rounded-xl text-xs font-bold flex items-center gap-2 ${
            message.type === 'success'
              ? 'bg-emerald-950/50 text-emerald-300 border border-emerald-800'
              : 'bg-rose-950/50 text-rose-300 border border-rose-800'
          }`}
        >
          {message.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Grid of Configuration Sections */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* SECTION 1: PASSWORD POLICY */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 shadow-sm">
          <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
            <Key className="w-4 h-4 text-indigo-400" />
            Password Complexity & Expiration Policy
          </h2>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-slate-400 font-bold mb-1">Minimum Password Length (Characters)</label>
              <input
                type="number"
                min={8}
                max={32}
                value={config.passwordPolicy.minLength}
                onChange={(e) => setConfig({
                  ...config,
                  passwordPolicy: { ...config.passwordPolicy, minLength: Number(e.target.value) }
                })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.passwordPolicy.requireUppercase}
                  onChange={(e) => setConfig({
                    ...config,
                    passwordPolicy: { ...config.passwordPolicy, requireUppercase: e.target.checked }
                  })}
                  className="w-4 h-4 rounded text-indigo-600"
                />
                <span className="text-slate-300">Require Uppercase (A-Z)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.passwordPolicy.requireNumbers}
                  onChange={(e) => setConfig({
                    ...config,
                    passwordPolicy: { ...config.passwordPolicy, requireNumbers: e.target.checked }
                  })}
                  className="w-4 h-4 rounded text-indigo-600"
                />
                <span className="text-slate-300">Require Numbers (0-9)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.passwordPolicy.requireSymbols}
                  onChange={(e) => setConfig({
                    ...config,
                    passwordPolicy: { ...config.passwordPolicy, requireSymbols: e.target.checked }
                  })}
                  className="w-4 h-4 rounded text-indigo-600"
                />
                <span className="text-slate-300">Require Symbols (!@#$)</span>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <div>
                <label className="block text-slate-400 font-bold mb-1">Password Max Age (Days)</label>
                <input
                  type="number"
                  min={0}
                  max={365}
                  value={config.passwordPolicy.maxAgeDays}
                  onChange={(e) => setConfig({
                    ...config,
                    passwordPolicy: { ...config.passwordPolicy, maxAgeDays: Number(e.target.value) }
                  })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono"
                />
                <span className="text-[10px] text-slate-500">Set 0 for no expiration</span>
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1">Password History Reuse Limit</label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={config.passwordPolicy.historyCount}
                  onChange={(e) => setConfig({
                    ...config,
                    passwordPolicy: { ...config.passwordPolicy, historyCount: Number(e.target.value) }
                  })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono"
                />
                <span className="text-[10px] text-slate-500">Prevents reusing last N passwords</span>
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 2: RATE LIMITS & BRUTE FORCE */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 shadow-sm">
          <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
            <Shield className="w-4 h-4 text-indigo-400" />
            Rate Limiting & Brute-Force Lockouts
          </h2>

          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 font-bold mb-1">General API Limit (/min per IP)</label>
                <input
                  type="number"
                  min={20}
                  max={1000}
                  value={config.rateLimits.generalApiLimitPerMinute}
                  onChange={(e) => setConfig({
                    ...config,
                    rateLimits: { ...config.rateLimits, generalApiLimitPerMinute: Number(e.target.value) }
                  })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1">Auth Limit (/min per IP)</label>
                <input
                  type="number"
                  min={3}
                  max={60}
                  value={config.rateLimits.authAttemptsLimitPerMinute}
                  onChange={(e) => setConfig({
                    ...config,
                    rateLimits: { ...config.rateLimits, authAttemptsLimitPerMinute: Number(e.target.value) }
                  })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 font-bold mb-1">Lockout Threshold (Failed Attempts)</label>
                <input
                  type="number"
                  min={3}
                  max={20}
                  value={config.rateLimits.lockoutThresholdAttempts}
                  onChange={(e) => setConfig({
                    ...config,
                    rateLimits: { ...config.rateLimits, lockoutThresholdAttempts: Number(e.target.value) }
                  })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1">Lockout Duration (Minutes)</label>
                <input
                  type="number"
                  min={5}
                  max={1440}
                  value={config.rateLimits.lockoutDurationMinutes}
                  onChange={(e) => setConfig({
                    ...config,
                    rateLimits: { ...config.rateLimits, lockoutDurationMinutes: Number(e.target.value) }
                  })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono"
                />
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 3: MFA REQUIREMENTS */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 shadow-sm">
          <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
            <Lock className="w-4 h-4 text-indigo-400" />
            MFA Requirements & Enforcement
          </h2>

          <div className="space-y-3 text-xs">
            <label className="flex items-center gap-2 cursor-pointer p-2.5 bg-slate-950 rounded-xl border border-slate-800">
              <input
                type="checkbox"
                checked={config.mfaRequirements.enforceSuperAdmins}
                onChange={(e) => setConfig({
                  ...config,
                  mfaRequirements: { ...config.mfaRequirements, enforceSuperAdmins: e.target.checked }
                })}
                className="w-4 h-4 rounded text-indigo-600"
              />
              <div>
                <span className="font-bold text-white block">Mandatory MFA for Super Administrators</span>
                <span className="text-[11px] text-slate-400">Requires TOTP authenticator token on every admin login.</span>
              </div>
            </label>

            <label className="flex items-center gap-2 cursor-pointer p-2.5 bg-slate-950 rounded-xl border border-slate-800">
              <input
                type="checkbox"
                checked={config.mfaRequirements.enforceStaff}
                onChange={(e) => setConfig({
                  ...config,
                  mfaRequirements: { ...config.mfaRequirements, enforceStaff: e.target.checked }
                })}
                className="w-4 h-4 rounded text-indigo-600"
              />
              <div>
                <span className="font-bold text-white block">Mandatory MFA for Support & Operations Staff</span>
                <span className="text-[11px] text-slate-400">Enforces 2FA compliance before accessing staff portals.</span>
              </div>
            </label>

            <label className="flex items-center gap-2 cursor-pointer p-2.5 bg-slate-950 rounded-xl border border-slate-800">
              <input
                type="checkbox"
                checked={config.mfaRequirements.allowClientMfa}
                onChange={(e) => setConfig({
                  ...config,
                  mfaRequirements: { ...config.mfaRequirements, allowClientMfa: e.target.checked }
                })}
                className="w-4 h-4 rounded text-indigo-600"
              />
              <div>
                <span className="font-bold text-white block">Allow Client Two-Factor Authentication</span>
                <span className="text-[11px] text-slate-400">Enables self-service 2FA in Customer Security Center.</span>
              </div>
            </label>
          </div>
        </div>

        {/* SECTION 4: SESSIONS & HIJACKING */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 shadow-sm">
          <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-400" />
            Session Controls & Hijacking Defense
          </h2>

          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 font-bold mb-1">Session Idle Timeout (Minutes)</label>
                <input
                  type="number"
                  min={10}
                  max={1440}
                  value={config.sessionSecurity.idleTimeoutMinutes}
                  onChange={(e) => setConfig({
                    ...config,
                    sessionSecurity: { ...config.sessionSecurity, idleTimeoutMinutes: Number(e.target.value) }
                  })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1">Max Concurrent Sessions / User</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={config.sessionSecurity.maxConcurrentSessionsPerUser}
                  onChange={(e) => setConfig({
                    ...config,
                    sessionSecurity: { ...config.sessionSecurity, maxConcurrentSessionsPerUser: Number(e.target.value) }
                  })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 cursor-pointer p-2.5 bg-slate-950 rounded-xl border border-slate-800">
              <input
                type="checkbox"
                checked={config.sessionSecurity.killOtherSessionsOnPasswordChange}
                onChange={(e) => setConfig({
                  ...config,
                  sessionSecurity: { ...config.sessionSecurity, killOtherSessionsOnPasswordChange: e.target.checked }
                })}
                className="w-4 h-4 rounded text-indigo-600"
              />
              <div>
                <span className="font-bold text-white block">Terminate Other Sessions on Password Change</span>
                <span className="text-[11px] text-slate-400">Invalidates all other active sessions when credentials change.</span>
              </div>
            </label>
          </div>
        </div>

        {/* SECTION 5: ALERTS & NOTIFICATIONS */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 shadow-sm md:col-span-2">
          <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
            <Bell className="w-4 h-4 text-indigo-400" />
            Security Alerts & Real-Time Incident Notifications
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block text-slate-400 font-bold mb-1">Primary Alert Email</label>
              <input
                type="email"
                value={config.alertsAndNotifications.primaryAlertEmail}
                onChange={(e) => setConfig({
                  ...config,
                  alertsAndNotifications: { ...config.alertsAndNotifications, primaryAlertEmail: e.target.value }
                })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1">Secondary Alert Email</label>
              <input
                type="email"
                value={config.alertsAndNotifications.secondaryAlertEmail}
                onChange={(e) => setConfig({
                  ...config,
                  alertsAndNotifications: { ...config.alertsAndNotifications, secondaryAlertEmail: e.target.value }
                })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1">Minimum Alert Severity for Instant Dispatch</label>
              <select
                value={config.alertsAndNotifications.minimumDispatchSeverity}
                onChange={(e: any) => setConfig({
                  ...config,
                  alertsAndNotifications: { ...config.alertsAndNotifications, minimumDispatchSeverity: e.target.value }
                })}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white"
              >
                <option value="P1_CRITICAL">P1 Critical Only (Breaches & Outages)</option>
                <option value="P2_HIGH">P2 High & Above (Lockouts, WAF Attacks)</option>
                <option value="P3_MEDIUM">P3 Medium & Above (All Security Events)</option>
              </select>
            </div>
          </div>

          <div className="pt-2 flex flex-col md:flex-row md:items-center justify-between gap-4 border-t border-slate-800">
            <div className="flex items-center gap-2">
              <input
                type="email"
                placeholder="test-recipient@domain.com"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                className="px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs w-64"
              />
              <button
                type="button"
                onClick={handleTestAlert}
                disabled={testingAlert}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold transition-all flex items-center gap-1 border border-slate-700"
              >
                <Send className="w-3 h-3" />
                <span>{testingAlert ? 'Dispatching...' : 'Send Test Alert'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
