import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  User,
  Key,
  Smartphone,
  Lock,
  Clock,
  Globe,
  LogOut,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Activity,
  History,
  Layers,
  RefreshCw,
  Check,
  X,
  FileText
} from 'lucide-react';
import { ModulePermissions } from '../types';
import { securityFetch } from '../services/securityApi';

interface StaffUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  department: string;
  staffTitle: string;
  accountStatus: string;
  isEmailVerified: boolean;
  twoFactorEnabled: boolean;
  mfaCompliant: boolean;
  createdAt: string;
  lastLoginAt?: string;
  permissions: ModulePermissions;
}

interface StaffSecurityProfileProps {
  userId?: string;
  onRefresh?: () => void;
}

export const StaffSecurityProfileView: React.FC<StaffSecurityProfileProps> = ({ userId, onRefresh }) => {
  const [loading, setLoading] = useState(true);
  const [staff, setStaff] = useState<StaffUser | null>(null);
  const [activeSessions, setActiveSessions] = useState<any[]>([]);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [securityEvents, setSecurityEvents] = useState<any[]>([]);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    fetchStaffProfile();
  }, [userId]);

  const fetchStaffProfile = async () => {
    setLoading(true);
    try {
      const url = userId ? `/api/auth/staff-security-profile?userId=${userId}` : '/api/auth/staff-security-profile';
      const res = await securityFetch(url);
      if (res.ok) {
        const data = await res.json();
        setStaff(data.staff);
        setActiveSessions(data.activeSessions || []);
        setRecentActivity(data.recentActivity || []);
        setSecurityEvents(data.securityEvents || []);
      }
    } catch (err) {
      console.error('Failed to fetch staff security profile:', err);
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
        setStatusMessage({ type: 'success', text: 'Staff session terminated successfully.' });
        fetchStaffProfile();
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to revoke session' });
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-slate-900 rounded-3xl border border-slate-800">
        <RefreshCw className="w-8 h-8 text-indigo-400 animate-spin mb-3" />
        <p className="text-sm font-bold text-slate-300">Loading Staff Security Profile...</p>
      </div>
    );
  }

  if (!staff) {
    return (
      <div className="p-8 text-center text-slate-400 text-xs bg-slate-900 rounded-3xl border border-slate-800">
        Staff profile record not available.
      </div>
    );
  }

  return (
    <div className="space-y-6 text-slate-100">
      {/* Top Profile Summary Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 font-black text-xl">
              {staff.fullName.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-black text-white">{staff.fullName}</h1>
                <span className="px-2.5 py-0.5 bg-indigo-500/20 text-indigo-300 font-extrabold text-[10px] rounded-full border border-indigo-500/30 uppercase">
                  {staff.role.replace(/_/g, ' ')}
                </span>
                {staff.mfaCompliant ? (
                  <span className="px-2.5 py-0.5 bg-emerald-500/20 text-emerald-300 font-extrabold text-[10px] rounded-full border border-emerald-500/30 flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> MFA COMPLIANT
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 bg-rose-500/20 text-rose-300 font-extrabold text-[10px] rounded-full border border-rose-500/30 flex items-center gap-1">
                    <ShieldAlert className="w-3 h-3" /> ACTION REQUIRED: NO MFA
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {staff.staffTitle} • {staff.department} • <span className="font-mono">{staff.email}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchStaffProfile}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 flex items-center gap-1.5 transition-all"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh Profile</span>
            </button>
          </div>
        </div>

        {statusMessage && (
          <div
            className={`p-4 rounded-xl text-xs font-bold flex items-center gap-2 ${
              statusMessage.type === 'success'
                ? 'bg-emerald-950/40 text-emerald-300 border border-emerald-800'
                : 'bg-rose-950/40 text-rose-300 border border-rose-800'
            }`}
          >
            {statusMessage.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* Security Metric Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t border-slate-800">
          <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800/80">
            <span className="text-[10px] uppercase font-bold text-slate-400">Account Status</span>
            <p className="font-extrabold text-xs text-emerald-400 uppercase mt-0.5">{staff.accountStatus}</p>
          </div>
          <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800/80">
            <span className="text-[10px] uppercase font-bold text-slate-400">Two-Factor Authentication</span>
            <p className={`font-extrabold text-xs uppercase mt-0.5 ${staff.twoFactorEnabled ? 'text-emerald-400' : 'text-rose-400'}`}>
              {staff.twoFactorEnabled ? 'Active (TOTP)' : 'Disabled'}
            </p>
          </div>
          <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800/80">
            <span className="text-[10px] uppercase font-bold text-slate-400">Active Sessions</span>
            <p className="font-extrabold text-xs text-indigo-400 mt-0.5">{activeSessions.length} Devices Online</p>
          </div>
          <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800/80">
            <span className="text-[10px] uppercase font-bold text-slate-400">Last Login</span>
            <p className="font-extrabold text-xs text-slate-200 mt-0.5">
              {staff.lastLoginAt ? new Date(staff.lastLoginAt).toLocaleDateString() : 'N/A'}
            </p>
          </div>
        </div>
      </div>

      {/* Permissions Matrix */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
        <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
          <Layers className="w-4 h-4 text-indigo-400" />
          Assigned Module Permissions Matrix
        </h2>
        <p className="text-xs text-slate-400">
          Granular permission flags granted by the administrative role engine for module access.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Object.entries(staff.permissions || {}).map(([moduleKey, perms]: [string, any]) => (
            <div key={moduleKey} className="p-4 bg-slate-950 border border-slate-800 rounded-2xl space-y-2">
              <h3 className="font-extrabold text-xs text-indigo-300 uppercase tracking-wide">
                {moduleKey}
              </h3>
              <div className="space-y-1">
                {Object.entries(perms).map(([actionKey, isAllowed]: [string, any]) => (
                  <div key={actionKey} className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">{actionKey}:</span>
                    {isAllowed ? (
                      <span className="font-bold text-emerald-400 flex items-center gap-1">
                        <Check className="w-3 h-3" /> ALLOWED
                      </span>
                    ) : (
                      <span className="font-bold text-slate-600 flex items-center gap-1">
                        <X className="w-3 h-3" /> DENIED
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Active Sessions & Security Events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Active Staff Sessions */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
          <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
            <Key className="w-4 h-4 text-indigo-400" />
            Active Staff Sessions ({activeSessions.length})
          </h2>
          <div className="space-y-3">
            {activeSessions.map(sess => (
              <div
                key={sess.sessionId}
                className="p-4 bg-slate-950 border border-slate-800/80 rounded-2xl flex items-center justify-between"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-white">
                      {sess.browser} on {sess.os}
                    </span>
                    {sess.isCurrent && (
                      <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 font-bold text-[10px] rounded">
                        Current
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-2 font-mono">
                    <Globe className="w-3 h-3 text-slate-500" /> IP: {sess.ip} • Last active: {new Date(sess.lastActiveAt).toLocaleTimeString()}
                  </p>
                </div>

                {!sess.isCurrent && (
                  <button
                    onClick={() => handleRevokeSession(sess.sessionId)}
                    className="px-3 py-1 bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 border border-rose-800/60 rounded-xl text-xs font-bold transition-all"
                  >
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Account Security Events */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
          <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
            <Activity className="w-4 h-4 text-indigo-400" />
            Account Security Events & Audit Trail
          </h2>
          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {securityEvents.map(evt => (
              <div
                key={evt.id}
                className="p-3 bg-slate-950 border border-slate-800/60 rounded-xl flex items-start justify-between text-xs"
              >
                <div>
                  <span className="font-bold text-slate-200">{evt.action.replace(/_/g, ' ')}</span>
                  <p className="text-[11px] text-slate-400 mt-0.5">{evt.details}</p>
                </div>
                <span className="text-[10px] text-slate-500 shrink-0 ml-2">
                  {new Date(evt.timestamp).toLocaleTimeString()}
                </span>
              </div>
            ))}
            {securityEvents.length === 0 && (
              <p className="text-xs text-slate-500 text-center py-6">No recent security events recorded.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
