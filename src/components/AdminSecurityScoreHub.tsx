import React, { useState, useEffect } from 'react';
import {
  Award,
  Shield,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Zap,
  ArrowRight,
  Lock,
  Layers,
  Database,
  Check
} from 'lucide-react';
import { SecurityScoreReport } from '../types/securityTypes';
import { securityFetch } from '../services/securityApi';

export const AdminSecurityScoreHub: React.FC = () => {
  const [scoreReport, setScoreReport] = useState<SecurityScoreReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [remediatingKey, setRemediatingKey] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    fetchScore();
  }, []);

  const fetchScore = async () => {
    setLoading(true);
    try {
      const res = await securityFetch('/api/security/score');
      if (res.ok) {
        const data = await res.json();
        setScoreReport(data.report);
      }
    } catch (err) {
      console.error('Failed to load security score:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRemediate = async (actionKey: string) => {
    setRemediatingKey(actionKey);
    setMessage(null);
    try {
      const res = await securityFetch('/api/security/score/remediate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actionKey })
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: data.message });
        setScoreReport(data.updatedReport);
      } else {
        setMessage({ type: 'error', text: data.error || 'Remediation failed' });
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Remediation error' });
    } finally {
      setRemediatingKey(null);
    }
  };

  if (loading || !scoreReport) {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-slate-900 rounded-3xl border border-slate-800">
        <RefreshCw className="w-8 h-8 text-indigo-400 animate-spin mb-3" />
        <p className="text-sm font-bold text-slate-300">Evaluating System Security Configuration Score...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-slate-100">
      {/* Top Banner with Big Score Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 bg-emerald-500/20 text-emerald-300 font-extrabold text-[10px] rounded-full uppercase border border-emerald-500/30">
                100% Deterministic Engine
              </span>
              <span className="px-2.5 py-0.5 bg-indigo-500/20 text-indigo-300 font-extrabold text-[10px] rounded-full uppercase border border-indigo-500/30">
                Real Configuration Audit
              </span>
            </div>
            <h1 className="text-xl font-black text-white flex items-center gap-2 mt-1">
              <Award className="w-5 h-5 text-indigo-400" />
              Dynamic Security Posture Score
            </h1>
            <p className="text-xs text-slate-400 max-w-2xl">
              Calculated exclusively from verified runtime configuration flags, active firewall rules, encryption certificates, staff MFA enforcement, and dependency vulnerabilities.
            </p>
          </div>

          <div className="flex items-center gap-4 bg-slate-950 p-4 rounded-2xl border border-slate-800 shrink-0">
            <div className="text-center px-2">
              <span className="text-[10px] text-slate-400 uppercase font-black block">Grade</span>
              <span className={`text-4xl font-black ${
                scoreReport.grade === 'A+' || scoreReport.grade === 'A'
                  ? 'text-emerald-400'
                  : scoreReport.grade === 'B'
                  ? 'text-indigo-400'
                  : 'text-amber-400'
              }`}>
                {scoreReport.grade}
              </span>
            </div>

            <div className="h-10 w-px bg-slate-800" />

            <div className="text-center px-2">
              <span className="text-[10px] text-slate-400 uppercase font-black block">Score</span>
              <span className="text-3xl font-black text-white">
                {scoreReport.overallScore} <span className="text-sm text-slate-500 font-medium">/ 100</span>
              </span>
            </div>

            <button
              onClick={fetchScore}
              className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-all"
              title="Re-evaluate"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 4 Pillars Progress Meters */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-4 border-t border-slate-800">
          {scoreReport.pillars.map(p => (
            <div key={p.category} className="p-3 bg-slate-950 rounded-xl border border-slate-800/80 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold text-white text-[11px] truncate">{p.name}</span>
                <span className="font-mono font-black text-indigo-400">{p.earnedScore}/{p.maxScore}</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                  style={{ width: `${(p.earnedScore / p.maxScore) * 100}%` }}
                />
              </div>
            </div>
          ))}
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
          {message.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Actionable Recommendations with 1-Click Remediate */}
      {scoreReport.recommendations.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
          <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-400" />
            Actionable Remediation Directives ({scoreReport.recommendations.length})
          </h2>
          <p className="text-xs text-slate-400">
            Fix detected gaps directly to harden your perimeter and instantly raise your security score.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {scoreReport.recommendations.map(rec => (
              <div
                key={rec.id}
                className="p-4 bg-slate-950 border border-slate-800 rounded-2xl flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 text-[10px] font-bold rounded uppercase">
                      {rec.pillar}
                    </span>
                    <span className="text-[10px] text-slate-500 uppercase font-bold">{rec.priority} PRIORITY</span>
                  </div>
                  <h3 className="font-extrabold text-xs text-white mt-2">{rec.title}</h3>
                  <p className="text-[11px] text-slate-400 mt-1">{rec.description}</p>
                </div>

                <button
                  onClick={() => handleRemediate(rec.actionKey)}
                  disabled={remediatingKey === rec.actionKey}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-indigo-600/20 flex items-center justify-center gap-1.5"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{remediatingKey === rec.actionKey ? 'Applying Remediation...' : 'Remediate Now (+Points)'}</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Itemized Score Breakdown Table */}
      <div className="space-y-4">
        <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
          <Layers className="w-4 h-4 text-indigo-400" />
          Full Itemized Security Configuration Audit
        </h2>

        <div className="space-y-4">
          {scoreReport.pillars.map(pillar => (
            <div key={pillar.category} className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <h3 className="font-extrabold text-xs text-white uppercase">{pillar.name}</h3>
                <span className="font-mono font-black text-xs text-indigo-400">
                  {pillar.earnedScore} / {pillar.maxScore} Pts
                </span>
              </div>

              <div className="space-y-2">
                {pillar.items.map(item => (
                  <div
                    key={item.key}
                    className="p-3 bg-slate-950 border border-slate-800/80 rounded-xl flex items-center justify-between text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        {item.passed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                        )}
                        <span className="font-bold text-white">{item.label}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 pl-6">{item.description}</p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className={`font-mono font-black ${item.passed ? 'text-emerald-400' : 'text-amber-400'}`}>
                        +{item.points} / {item.maxPoints} pts
                      </span>

                      {!item.passed && item.remediationAction && (
                        <button
                          onClick={() => handleRemediate(item.remediationAction!)}
                          disabled={remediatingKey === item.remediationAction}
                          className="px-2.5 py-1 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white rounded-lg text-[10px] font-bold border border-indigo-500/30 transition-all"
                        >
                          Fix
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
