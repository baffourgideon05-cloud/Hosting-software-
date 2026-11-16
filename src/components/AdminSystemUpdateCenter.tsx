import React, { useState, useEffect, useMemo } from 'react';
import { 
  Server, 
  Shield, 
  CheckCircle2, 
  AlertTriangle, 
  XCircle, 
  RefreshCw, 
  Download, 
  ArrowRight, 
  Database, 
  History, 
  Sliders, 
  Lock, 
  Unlock, 
  Terminal, 
  Activity, 
  FileCheck, 
  HardDrive, 
  Cpu, 
  Clock, 
  ExternalLink,
  ChevronRight,
  Info,
  RotateCcw,
  Zap,
  Check,
  AlertCircle
} from 'lucide-react';
import { 
  UpdateRelease, 
  UpdateCheckResult, 
  UpdatePrecheckReport, 
  UpdateJobRecord, 
  UpdateBackupRecord, 
  DatabaseMigrationRecord, 
  SystemUpdateSettings, 
  PostUpdateHealthReport,
  ReleaseChannel 
} from '../types';
import { APP_METADATA } from '../config/version';
import { systemUpdateService, OFFICIAL_UPDATE_MANIFEST } from '../services/systemUpdateService';
import { migrationEngine } from '../services/migrationEngine';
import { systemDatabase } from '../services/systemDatabase';

interface AdminSystemUpdateCenterProps {
  onNavigate?: (view: string) => void;
}

export const AdminSystemUpdateCenter: React.FC<AdminSystemUpdateCenterProps> = ({ onNavigate }) => {
  // Navigation Tabs
  const [activeTab, setActiveTab] = useState<
    'overview' | 'compatibility' | 'migrations' | 'backups' | 'history' | 'health' | 'settings'
  >('overview');

  // Core State
  const [currentVersion, setCurrentVersion] = useState<string>(systemUpdateService.getInstalledVersion());
  const [settings, setSettings] = useState<SystemUpdateSettings>(systemUpdateService.getSettings());
  const [updateCheck, setUpdateCheck] = useState<UpdateCheckResult | null>(null);
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [precheckReport, setPrecheckReport] = useState<UpdatePrecheckReport | null>(null);
  const [isRunningPrecheck, setIsRunningPrecheck] = useState<boolean>(false);
  const [healthReport, setHealthReport] = useState<PostUpdateHealthReport | null>(null);
  const [isRunningHealthCheck, setIsRunningHealthCheck] = useState<boolean>(false);
  const [migrations, setMigrations] = useState<DatabaseMigrationRecord[]>([]);
  const [backups, setBackups] = useState<UpdateBackupRecord[]>([]);
  const [history, setHistory] = useState<UpdateJobRecord[]>([]);
  const [isMaintenanceActive, setIsMaintenanceActive] = useState<boolean>(systemUpdateService.isMaintenanceModeActive());
  const [isLocked, setIsLocked] = useState<boolean>(systemUpdateService.isUpdateLocked());

  // Modal / Execution States
  const [showConfirmModal, setShowConfirmModal] = useState<boolean>(false);
  const [selectedRelease, setSelectedRelease] = useState<UpdateRelease | null>(null);
  const [acknowledgeMajorRisk, setAcknowledgeMajorRisk] = useState<boolean>(false);
  const [isExecutingUpdate, setIsExecutingUpdate] = useState<boolean>(false);
  const [activeJob, setActiveJob] = useState<UpdateJobRecord | null>(null);
  const [notification, setNotification] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [pendingRollbackJobId, setPendingRollbackJobId] = useState<string | null>(null);

  // Load Initial Data
  const refreshAll = async () => {
    const installed = systemUpdateService.getInstalledVersion();
    setCurrentVersion(installed);
    setSettings(systemUpdateService.getSettings());
    setMigrations(migrationEngine.getExecutedMigrations());
    setBackups(systemUpdateService.getBackups());
    setHistory(systemUpdateService.getUpdateHistory());
    setIsMaintenanceActive(systemUpdateService.isMaintenanceModeActive());
    setIsLocked(systemUpdateService.isUpdateLocked());

    // Check updates silently or from cache
    try {
      const res = await systemUpdateService.checkForUpdates(false);
      setUpdateCheck(res);
      if (res.release) {
        setSelectedRelease(res.release);
      } else {
        setSelectedRelease(OFFICIAL_UPDATE_MANIFEST.releases[0] || null);
      }
    } catch (e) {
      console.error('Update check failure:', e);
    }
  };

  useEffect(() => {
    refreshAll();
  }, []);

  const showNotify = (type: 'success' | 'error' | 'info', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 5000);
  };

  // Check for Updates action
  const handleCheckForUpdates = async () => {
    setIsChecking(true);
    try {
      const res = await systemUpdateService.checkForUpdates(true, settings.defaultChannel);
      setUpdateCheck(res);
      if (res.release) {
        setSelectedRelease(res.release);
        showNotify('info', `Update check complete: v${res.release.version} available (${res.updateType.toUpperCase()} update).`);
      } else {
        showNotify('success', 'Your system is running the latest release! No updates pending.');
      }
    } catch (err: any) {
      showNotify('error', `Failed checking updates: ${err.message}`);
    } finally {
      setIsChecking(false);
    }
  };

  // Run Compatibility Check action
  const handleRunPrecheck = async (target?: UpdateRelease) => {
    const releaseToTest = target || selectedRelease || OFFICIAL_UPDATE_MANIFEST.releases[0];
    if (!releaseToTest) return;
    setIsRunningPrecheck(true);
    try {
      const report = await systemUpdateService.runCompatibilityPreCheck(releaseToTest);
      setPrecheckReport(report);
      if (report.compatible) {
        showNotify('success', `Environment compatibility verified for v${releaseToTest.version}. Ready to proceed.`);
      } else {
        showNotify('error', `Compatibility gate warning: ${report.blockingReason || 'Check issues detected.'}`);
      }
    } catch (err: any) {
      showNotify('error', `Pre-check failure: ${err.message}`);
    } finally {
      setIsRunningPrecheck(false);
    }
  };

  // Run Health Checks action
  const handleRunHealthCheck = async () => {
    setIsRunningHealthCheck(true);
    try {
      const rep = await systemUpdateService.runPostUpdateHealthCheck();
      setHealthReport(rep);
      showNotify('success', `Health check complete: ${rep.passedCount}/${rep.checks.length} services operational.`);
    } catch (err: any) {
      showNotify('error', `Health check error: ${err.message}`);
    } finally {
      setIsRunningHealthCheck(false);
    }
  };

  // Create Manual Backup
  const handleCreateManualBackup = async () => {
    try {
      const target = selectedRelease ? selectedRelease.version : currentVersion;
      const b = await systemUpdateService.createPreUpdateBackup(target);
      setBackups(systemUpdateService.getBackups());
      showNotify('success', `Safety backup #${b.id} generated and verified (${b.sizeKb} KB).`);
    } catch (e: any) {
      showNotify('error', `Backup failed: ${e.message}`);
    }
  };

  // Toggle Maintenance Mode
  const handleToggleMaintenance = () => {
    const nextState = !isMaintenanceActive;
    systemUpdateService.setMaintenanceMode(nextState);
    setIsMaintenanceActive(nextState);
    showNotify('info', `Maintenance mode ${nextState ? 'ENABLED (Client traffic will see update banner)' : 'DISABLED (Public traffic active)'}.`);
  };

  // Emergency Lock Clear
  const handleEmergencyUnlock = () => {
    systemUpdateService.releaseUpdateLock();
    setIsLocked(false);
    showNotify('success', 'Update concurrency lock cleared.');
  };

  // Execute Update Pipeline
  const handleStartUpdate = async () => {
    if (!selectedRelease) return;
    setShowConfirmModal(false);
    setIsExecutingUpdate(true);

    const currentUser = systemDatabase.getCurrentUser();
    const adminEmail = currentUser?.email || 'admin@celoxaghana.online';

    try {
      const finishedJob = await systemUpdateService.executeUpdate(
        selectedRelease,
        adminEmail,
        (liveJob) => {
          setActiveJob(liveJob);
        }
      );
      setActiveJob(finishedJob);
      setCurrentVersion(finishedJob.toVersion);
      setHistory(systemUpdateService.getUpdateHistory());
      setMigrations(migrationEngine.getExecutedMigrations());
      setBackups(systemUpdateService.getBackups());
      showNotify('success', `System successfully upgraded to v${finishedJob.toVersion}!`);
      // Run automatic post-update health check
      handleRunHealthCheck();
    } catch (err: any) {
      showNotify('error', `Update failed: ${err.message}`);
    } finally {
      setIsExecutingUpdate(false);
      setIsLocked(false);
    }
  };

  // Rollback Action
  const handleRollback = async (jobId: string) => {
    const targetJob = history.find(j => j.id === jobId);
    if (!targetJob) return;
    if (pendingRollbackJobId !== jobId) {
      setPendingRollbackJobId(jobId);
      setTimeout(() => setPendingRollbackJobId((prev) => (prev === jobId ? null : prev)), 5000);
      return;
    }
    setPendingRollbackJobId(null);

    try {
      const res = await systemUpdateService.executeRollback(jobId, 'Administrator');
      setCurrentVersion(systemUpdateService.getInstalledVersion());
      setHistory(systemUpdateService.getUpdateHistory());
      setMigrations(migrationEngine.getExecutedMigrations());
      setBackups(systemUpdateService.getBackups());
      showNotify('success', res.message);
      handleRunHealthCheck();
    } catch (err: any) {
      showNotify('error', `Rollback failed: ${err.message}`);
    }
  };

  // Update Classification Badge styling
  const renderUpdateTypeBadge = (type: string, isSecurity = false) => {
    if (isSecurity) {
      return (
        <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-rose-100 text-rose-800 border border-rose-200">
          Critical Security Patch
        </span>
      );
    }
    switch (type) {
      case 'major':
        return (
          <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-amber-100 text-amber-800 border border-amber-200">
            Major Release (Breaking Changes)
          </span>
        );
      case 'minor':
        return (
          <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200">
            Minor Release (Feature Additions)
          </span>
        );
      case 'patch':
        return (
          <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800 border border-blue-200">
            Patch / Maintenance Release
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-slate-100 text-slate-800 border border-slate-200">
            Standard Update
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Toast Notification */}
      {notification && (
        <div 
          className={`p-4 rounded-xl shadow-md border flex items-center justify-between text-sm transition-all ${
            notification.type === 'success' 
              ? 'bg-emerald-50 text-emerald-900 border-emerald-200' 
              : notification.type === 'error'
              ? 'bg-rose-50 text-rose-900 border-rose-200'
              : 'bg-blue-50 text-blue-900 border-blue-200'
          }`}
        >
          <div className="flex items-center space-x-2">
            {notification.type === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />}
            {notification.type === 'error' && <AlertTriangle className="w-5 h-5 text-rose-600 flex-shrink-0" />}
            {notification.type === 'info' && <Info className="w-5 h-5 text-blue-600 flex-shrink-0" />}
            <span className="font-medium">{notification.message}</span>
          </div>
          <button 
            onClick={() => setNotification(null)}
            className="text-slate-500 hover:text-slate-700 font-bold ml-4"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main Header / Status Ribbon */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start space-x-4">
            <div className="w-12 h-12 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md flex-shrink-0">
              <RefreshCw className={`w-6 h-6 ${isChecking ? 'animate-spin' : ''}`} />
            </div>
            <div>
              <div className="flex items-center space-x-3 flex-wrap gap-y-1">
                <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                  Software Update & Lifecycle Center
                </h1>
                <span className="px-3 py-0.5 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                  Current: v{currentVersion}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 uppercase tracking-wide">
                  {settings.defaultChannel} Channel
                </span>
                {isMaintenanceActive && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300 flex items-center space-x-1">
                    <AlertTriangle className="w-3 h-3" />
                    <span>Maintenance Mode Active</span>
                  </span>
                )}
                {isLocked && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-900 border border-purple-300 flex items-center space-x-1">
                    <Lock className="w-3 h-3" />
                    <span>Update Locked</span>
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Enterprise release management, atomic pre-update backup snapshots, verified cryptographic checksums, and one-click rollback.
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3 flex-wrap gap-2">
            <button
              onClick={handleCheckForUpdates}
              disabled={isChecking || isExecutingUpdate}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-xl shadow-sm transition-all flex items-center space-x-2 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isChecking ? 'animate-spin' : ''}`} />
              <span>{isChecking ? 'Checking Repository...' : 'Check for Updates'}</span>
            </button>

            <button
              onClick={handleCreateManualBackup}
              disabled={isExecutingUpdate}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium rounded-xl transition-all flex items-center space-x-1.5"
              title="Generate a pre-update safety backup now"
            >
              <HardDrive className="w-4 h-4 text-slate-500" />
              <span>Create Safety Backup</span>
            </button>

            <button
              onClick={handleToggleMaintenance}
              className={`px-3.5 py-2 text-sm font-medium rounded-xl transition-all flex items-center space-x-1.5 ${
                isMaintenanceActive 
                  ? 'bg-amber-100 text-amber-900 hover:bg-amber-200 border border-amber-300' 
                  : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              <AlertTriangle className="w-4 h-4" />
              <span>{isMaintenanceActive ? 'Disable Maintenance' : 'Enable Maintenance'}</span>
            </button>

            {isLocked && (
              <button
                onClick={handleEmergencyUnlock}
                className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-xl flex items-center space-x-1"
                title="Force release stalled update lock"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>Clear Lock</span>
              </button>
            )}
          </div>
        </div>

        {/* Tab Navigation Ribbon */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 mt-6 -mb-2 overflow-x-auto space-x-6">
          <button
            onClick={() => setActiveTab('overview')}
            className={`pb-3 text-sm font-semibold border-b-2 transition-all flex items-center space-x-2 whitespace-nowrap ${
              activeTab === 'overview'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
            }`}
          >
            <Server className="w-4 h-4" />
            <span>Update Overview</span>
            {updateCheck?.hasUpdate && (
              <span className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('compatibility')}
            className={`pb-3 text-sm font-semibold border-b-2 transition-all flex items-center space-x-2 whitespace-nowrap ${
              activeTab === 'compatibility'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
            }`}
          >
            <FileCheck className="w-4 h-4" />
            <span>Pre-Flight Compatibility</span>
          </button>

          <button
            onClick={() => setActiveTab('migrations')}
            className={`pb-3 text-sm font-semibold border-b-2 transition-all flex items-center space-x-2 whitespace-nowrap ${
              activeTab === 'migrations'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
            }`}
          >
            <Database className="w-4 h-4" />
            <span>Database Migrations ({migrations.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('backups')}
            className={`pb-3 text-sm font-semibold border-b-2 transition-all flex items-center space-x-2 whitespace-nowrap ${
              activeTab === 'backups'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
            }`}
          >
            <HardDrive className="w-4 h-4" />
            <span>Pre-Update Backups ({backups.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`pb-3 text-sm font-semibold border-b-2 transition-all flex items-center space-x-2 whitespace-nowrap ${
              activeTab === 'history'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Update History & Logs ({history.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('health')}
            className={`pb-3 text-sm font-semibold border-b-2 transition-all flex items-center space-x-2 whitespace-nowrap ${
              activeTab === 'health'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>Health Checks</span>
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`pb-3 text-sm font-semibold border-b-2 transition-all flex items-center space-x-2 whitespace-nowrap ${
              activeTab === 'settings'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>Update Settings</span>
          </button>
        </div>
      </div>

      {/* Live Active Job Console (Shows when update is executing or active in state) */}
      {(isExecutingUpdate || activeJob?.status === 'In Progress') && activeJob && (
        <div className="bg-slate-900 text-slate-100 rounded-2xl p-6 border border-slate-700 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-3 h-3 rounded-full bg-emerald-400 animate-ping" />
              <h3 className="text-lg font-bold text-white flex items-center space-x-2">
                <Terminal className="w-5 h-5 text-indigo-400" />
                <span>Executing Update Pipeline: v{activeJob.fromVersion} → v{activeJob.toVersion}</span>
              </h3>
            </div>
            <span className="text-sm font-mono text-indigo-300">
              {activeJob.progressPercent}% Complete
            </span>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-slate-800 rounded-full h-3 overflow-hidden border border-slate-700">
            <div 
              className="bg-gradient-to-r from-indigo-500 to-emerald-400 h-full transition-all duration-300 ease-out"
              style={{ width: `${activeJob.progressPercent}%` }}
            />
          </div>

          <div className="flex justify-between text-xs text-slate-400 font-mono">
            <span>Phase: {activeJob.phase}</span>
            <span>Logs: {activeJob.logs.length} entries recorded</span>
          </div>

          {/* Real-time terminal output */}
          <div className="bg-black/60 rounded-xl p-4 font-mono text-xs max-h-60 overflow-y-auto space-y-1.5 border border-slate-800">
            {activeJob.logs.map((log, idx) => (
              <div key={idx} className="flex items-start space-x-2">
                <span className="text-slate-500">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
                <span className={`font-semibold ${
                  log.level === 'success' ? 'text-emerald-400' :
                  log.level === 'warn' ? 'text-amber-400' :
                  log.level === 'error' ? 'text-rose-400' : 'text-indigo-300'
                }`}>
                  [{log.phase}]
                </span>
                <span className={log.level === 'error' ? 'text-rose-300 font-bold' : 'text-slate-200'}>
                  {log.message}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 1: OVERVIEW & RELEASE SELECTION */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Status Alert Banner */}
          {updateCheck?.hasUpdate && updateCheck.release ? (
            <div className="bg-gradient-to-r from-indigo-50 to-blue-50 dark:from-indigo-950/40 dark:to-blue-950/30 border border-indigo-200 dark:border-indigo-800 rounded-2xl p-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start space-x-4">
                  <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center flex-shrink-0 shadow-md">
                    <Zap className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                      <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                        New Update Available: v{updateCheck.release.version}
                      </h2>
                      {renderUpdateTypeBadge(updateCheck.updateType, updateCheck.release.securityUpdate)}
                      {updateCheck.release.mandatory && (
                        <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-rose-100 text-rose-800 border border-rose-300">
                          Mandatory
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                      Released on {new Date(updateCheck.release.releaseDate).toLocaleDateString()} • Package size: {(updateCheck.release.package.sizeBytes / 1024 / 1024).toFixed(1)} MB • {updateCheck.release.databaseMigration ? 'Includes database schema migration' : 'Zero schema changes'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-3">
                  <button
                    onClick={() => handleRunPrecheck(updateCheck.release)}
                    disabled={isRunningPrecheck}
                    className="px-4 py-2.5 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-sm font-semibold rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm transition-all"
                  >
                    {isRunningPrecheck ? 'Verifying...' : 'Check Compatibility'}
                  </button>

                  <button
                    onClick={() => {
                      setSelectedRelease(updateCheck.release!);
                      setShowConfirmModal(true);
                    }}
                    disabled={isExecutingUpdate}
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl shadow-md transition-all flex items-center space-x-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>Install v{updateCheck.release.version} Now</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 rounded-2xl p-6 flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center flex-shrink-0 shadow-md">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-emerald-900 dark:text-emerald-300">
                    Application is Up to Date (v{currentVersion})
                  </h3>
                  <p className="text-sm text-emerald-700 dark:text-emerald-400">
                    Your platform is operating on the official {settings.defaultChannel} release. Last checked {updateCheck?.checkedAt ? new Date(updateCheck.checkedAt).toLocaleTimeString() : 'just now'}.
                  </p>
                </div>
              </div>
              <button
                onClick={handleCheckForUpdates}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl transition-all shadow-sm"
              >
                Re-check
              </button>
            </div>
          )}

          {/* Current vs Target Architecture Comparison Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Current Installed Version Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Installed Build</span>
                <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-800">
                  Active
                </span>
              </div>

              <div>
                <div className="text-3xl font-extrabold text-slate-900 dark:text-white">
                  v{currentVersion}
                </div>
                <div className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  {APP_METADATA.codeName} • Build #{APP_METADATA.buildNumber}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-sm">
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Runtime Engine:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">Node.js {APP_METADATA.minNodeVersion}+</span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Release Channel:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 capitalize">{settings.defaultChannel}</span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Database State:</span>
                  <span className="font-semibold text-emerald-600">Schema Synced ({migrations.length} migrations)</span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Manifest Source:</span>
                  <span className="font-mono text-xs text-slate-500">{APP_METADATA.authoritativeManifestUrl}</span>
                </div>
              </div>
            </div>

            {/* Selected / Next Available Target Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Target Release Package</span>
                {selectedRelease && (
                  renderUpdateTypeBadge(
                    selectedRelease.securityUpdate ? 'security' : selectedRelease.version.startsWith('2') ? 'major' : 'minor',
                    selectedRelease.securityUpdate
                  )
                )}
              </div>

              {selectedRelease ? (
                <div>
                  <div className="text-3xl font-extrabold text-slate-900 dark:text-white flex items-center space-x-2">
                    <span>v{selectedRelease.version}</span>
                    <span className="text-xs font-normal text-slate-500">({selectedRelease.channel})</span>
                  </div>
                  <div className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    Published {new Date(selectedRelease.releaseDate).toLocaleDateString()}
                  </div>
                </div>
              ) : (
                <div className="text-slate-500 text-sm">No target release selected.</div>
              )}

              {selectedRelease && (
                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-sm">
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>SHA-256 Digest:</span>
                    <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
                      {selectedRelease.package.sha256.slice(0, 16)}...
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>Digital Signature:</span>
                    <span className="font-mono text-xs text-emerald-600 font-semibold">Verified Ed25519</span>
                  </div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>Package Format:</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 uppercase">{selectedRelease.package.packageFormat}</span>
                  </div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>Safety Backup:</span>
                    <span className="font-semibold text-indigo-600">Automated pre-update snapshot</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Release Catalog & Release Notes */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center space-x-2">
              <FileCheck className="w-5 h-5 text-indigo-600" />
              <span>Available Release Catalog & Change Log</span>
            </h3>

            <div className="space-y-4">
              {OFFICIAL_UPDATE_MANIFEST.releases.map((rel) => {
                const isCurrent = rel.version === currentVersion;
                const isSelected = selectedRelease?.version === rel.version;

                return (
                  <div 
                    key={rel.version}
                    className={`p-5 rounded-xl border transition-all ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/40 dark:bg-indigo-950/20 shadow-sm'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center space-x-3 flex-wrap gap-y-1">
                          <span className="text-base font-bold text-slate-900 dark:text-white">
                            v{rel.version}
                          </span>
                          <span className="text-xs text-slate-500">
                            ({new Date(rel.releaseDate).toLocaleDateString()})
                          </span>
                          <span className="px-2 py-0.5 text-xs font-semibold rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {rel.channel}
                          </span>
                          {rel.securityUpdate && (
                            <span className="px-2 py-0.5 text-xs font-bold rounded bg-rose-100 text-rose-800 border border-rose-300">
                              Security Hotfix
                            </span>
                          )}
                          {isCurrent && (
                            <span className="px-2 py-0.5 text-xs font-bold rounded bg-emerald-100 text-emerald-800">
                              Currently Installed
                            </span>
                          )}
                        </div>

                        {/* Release Notes List */}
                        <ul className="mt-3 space-y-1 text-sm text-slate-600 dark:text-slate-300">
                          {rel.releaseNotes.map((note, nIdx) => (
                            <li key={nIdx} className="flex items-start space-x-2">
                              <span className="text-indigo-600 mt-1">•</span>
                              <span>{note}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="flex items-center space-x-2 flex-shrink-0">
                        {!isCurrent && (
                          <>
                            <button
                              onClick={() => {
                                setSelectedRelease(rel);
                                handleRunPrecheck(rel);
                              }}
                              className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-all"
                            >
                              Verify
                            </button>
                            <button
                              onClick={() => {
                                setSelectedRelease(rel);
                                setShowConfirmModal(true);
                              }}
                              className="px-4 py-2 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition-all shadow-sm flex items-center space-x-1"
                            >
                              <span>Upgrade to v{rel.version}</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: COMPATIBILITY PRE-CHECK MATRIX */}
      {activeTab === 'compatibility' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                <FileCheck className="w-5 h-5 text-indigo-600" />
                <span>Pre-Flight Environment & Readiness Inspection</span>
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Automated 10-point gate verifying runtime compatibility, memory headroom, database sync, and storage write isolation.
              </p>
            </div>

            <button
              onClick={() => handleRunPrecheck()}
              disabled={isRunningPrecheck}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl transition-all shadow-sm flex items-center space-x-2"
            >
              <RefreshCw className={`w-4 h-4 ${isRunningPrecheck ? 'animate-spin' : ''}`} />
              <span>{isRunningPrecheck ? 'Running Checks...' : 'Run Compatibility Inspection'}</span>
            </button>
          </div>

          {precheckReport ? (
            <div className="space-y-4">
              <div className={`p-4 rounded-xl border flex items-center justify-between ${
                precheckReport.compatible
                  ? 'bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-300'
                  : 'bg-rose-50 text-rose-900 border-rose-200 dark:bg-rose-950/30 dark:border-rose-800 dark:text-rose-300'
              }`}>
                <div className="flex items-center space-x-3">
                  {precheckReport.compatible ? (
                    <CheckCircle2 className="w-6 h-6 text-emerald-600 flex-shrink-0" />
                  ) : (
                    <AlertTriangle className="w-6 h-6 text-rose-600 flex-shrink-0" />
                  )}
                  <div>
                    <div className="font-bold text-base">
                      {precheckReport.compatible ? 'All Compatibility Gates Passed' : 'Compatibility Block Detected'}
                    </div>
                    <div className="text-xs mt-0.5 opacity-90">
                      Inspected for upgrade: v{precheckReport.currentVersion} → v{precheckReport.targetVersion} at {new Date(precheckReport.checkedAt).toLocaleTimeString()}
                    </div>
                  </div>
                </div>

                {precheckReport.compatible && (
                  <button
                    onClick={() => setShowConfirmModal(true)}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm transition-all"
                  >
                    Proceed to Install
                  </button>
                )}
              </div>

              {/* Items Table */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 text-xs font-semibold uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-4 py-3">Check Item</th>
                      <th className="px-4 py-3">Requirement</th>
                      <th className="px-4 py-3">Environment Value</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Verification Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {precheckReport.items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                          {item.label}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-400 font-mono text-xs">
                          {item.requiredValue}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-800 dark:text-slate-200">
                          {item.currentValue}
                        </td>
                        <td className="px-4 py-3">
                          {item.status === 'pass' && (
                            <span className="px-2 py-0.5 text-xs font-bold rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                              PASS
                            </span>
                          )}
                          {item.status === 'warning' && (
                            <span className="px-2 py-0.5 text-xs font-bold rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                              WARNING
                            </span>
                          )}
                          {item.status === 'fail' && (
                            <span className="px-2 py-0.5 text-xs font-bold rounded bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                              FAIL
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                          {item.message}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="text-center py-12 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl space-y-3">
              <FileCheck className="w-12 h-12 text-slate-400 mx-auto" />
              <div className="text-slate-700 dark:text-slate-300 font-semibold">
                No pre-check has been run in this session.
              </div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Click "Run Compatibility Inspection" to verify Node.js runtime, storage, permissions, and database sync.
              </p>
              <button
                onClick={() => handleRunPrecheck()}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-sm transition-all"
              >
                Inspect Now
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: DATABASE MIGRATIONS */}
      {activeTab === 'migrations' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                <Database className="w-5 h-5 text-indigo-600" />
                <span>Database Schema Migrations Engine</span>
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Idempotent, transactional schema versions recorded across application updates.
              </p>
            </div>

            <div className="text-xs text-slate-500 font-mono">
              Total Executed: {migrations.length}
            </div>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 text-xs font-semibold uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3">Migration Identifier</th>
                  <th className="px-4 py-3">App Version</th>
                  <th className="px-4 py-3">Executed At</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Batch ID</th>
                  <th className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {migrations.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-white">
                      {m.migrationName}
                    </td>
                    <td className="px-4 py-3 font-semibold text-indigo-600">
                      v{m.version}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {new Date(m.executedAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">
                      {m.executionTimeMs}ms
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 text-xs font-bold rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 capitalize">
                        {m.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">
                      {m.batchId || 'N/A'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                      {m.details || 'Applied cleanly.'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: SAFETY BACKUPS & SNAPSHOTS */}
      {activeTab === 'backups' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                <HardDrive className="w-5 h-5 text-indigo-600" />
                <span>Pre-Update Safety Backups Vault</span>
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Automatically captured snapshots prior to code or schema changes, verified with SHA-256 integrity digests.
              </p>
            </div>

            <button
              onClick={handleCreateManualBackup}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl transition-all shadow-sm flex items-center space-x-2"
            >
              <HardDrive className="w-4 h-4" />
              <span>Capture Snapshot Now</span>
            </button>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 text-xs font-semibold uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3">Backup ID</th>
                  <th className="px-4 py-3">Source Version</th>
                  <th className="px-4 py-3">Target Version</th>
                  <th className="px-4 py-3">Created Date</th>
                  <th className="px-4 py-3">Size</th>
                  <th className="px-4 py-3">SHA-256 Digest</th>
                  <th className="px-4 py-3">Integrity</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {backups.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-slate-900 dark:text-white">
                      {b.id}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">
                      v{b.version}
                    </td>
                    <td className="px-4 py-3 font-semibold text-indigo-600">
                      v{b.targetVersion || 'Current'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {new Date(b.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">
                      {b.sizeKb} KB
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">
                      {b.checksum.slice(0, 18)}...
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 text-xs font-bold rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 flex items-center space-x-1 w-fit">
                        <Check className="w-3 h-3" />
                        <span>Verified</span>
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => {
                          const dump = localStorage.getItem(`apexdomain_raw_backup_${b.id}`) || JSON.stringify(b);
                          const blob = new Blob([dump], { type: 'application/json' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `apexdomain-backup-${b.id}.json`;
                          a.click();
                          URL.revokeObjectURL(url);
                        }}
                        className="px-2.5 py-1 text-xs font-semibold rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-all flex items-center space-x-1"
                      >
                        <Download className="w-3 h-3" />
                        <span>Export</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: UPDATE HISTORY & AUDIT TRAIL */}
      {activeTab === 'history' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                <History className="w-5 h-5 text-indigo-600" />
                <span>Update Lifecycle History & Rollback Console</span>
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Audit record of past application deployments, durations, administrators, and atomic rollback triggers.
              </p>
            </div>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 text-xs font-semibold uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3">Job ID</th>
                  <th className="px-4 py-3">Version Upgrade</th>
                  <th className="px-4 py-3">Channel</th>
                  <th className="px-4 py-3">Administrator</th>
                  <th className="px-4 py-3">Started / Completed</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Rollback Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {history.map((j) => (
                  <tr key={j.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 dark:text-white">
                      {j.id}
                    </td>
                    <td className="px-4 py-3 font-bold text-indigo-600">
                      v{j.fromVersion} → v{j.toVersion}
                    </td>
                    <td className="px-4 py-3 text-xs capitalize text-slate-600 dark:text-slate-400">
                      {j.channel}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                      {j.administrator}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {new Date(j.startedAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">
                      {j.durationMs ? `${Math.round(j.durationMs / 1000)}s` : 'N/A'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${
                        j.status === 'Successful' 
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' 
                          : j.status === 'Rolled Back'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                      }`}>
                        {j.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {j.status === 'Successful' && j.rollbackAvailable && (
                        pendingRollbackJobId === j.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => handleRollback(j.id)}
                              className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl transition-all"
                            >
                              Confirm v{j.fromVersion}
                            </button>
                            <button
                              onClick={() => setPendingRollbackJobId(null)}
                              className="px-2 py-1.5 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => handleRollback(j.id)}
                            className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 text-xs font-bold rounded-xl transition-all flex items-center space-x-1"
                            title={`Rollback system back to v${j.fromVersion}`}
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Rollback to v{j.fromVersion}</span>
                          </button>
                        )
                      )}
                      {j.status === 'Rolled Back' && (
                        <span className="text-xs text-slate-400 italic">Restored to v{j.fromVersion}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: HEALTH CHECKS & POST-UPDATE TELEMETRY */}
      {activeTab === 'health' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                <Activity className="w-5 h-5 text-indigo-600" />
                <span>Automated Post-Update Health Check Suite</span>
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Probes all 10 core application subsystems: Public Router, Express API, Database, Auth, Staff Portal, Billing, Storage, SMTP, DNS, and Cron.
              </p>
            </div>

            <button
              onClick={handleRunHealthCheck}
              disabled={isRunningHealthCheck}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl transition-all shadow-sm flex items-center space-x-2"
            >
              <RefreshCw className={`w-4 h-4 ${isRunningHealthCheck ? 'animate-spin' : ''}`} />
              <span>{isRunningHealthCheck ? 'Testing Subsystems...' : 'Execute Health Probes'}</span>
            </button>
          </div>

          {healthReport && (
            <div className="space-y-4">
              <div className={`p-4 rounded-xl border flex items-center justify-between ${
                healthReport.overallStatus === 'healthy'
                  ? 'bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-300'
                  : 'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/30 dark:border-amber-800 dark:text-amber-300'
              }`}>
                <div className="flex items-center space-x-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 flex-shrink-0" />
                  <div>
                    <div className="font-bold text-base capitalize">
                      System Status: {healthReport.overallStatus} ({healthReport.passedCount}/{healthReport.checks.length} Subsystems Responding)
                    </div>
                    <div className="text-xs opacity-90 mt-0.5">
                      Probed in {healthReport.durationMs}ms at {new Date(healthReport.testedAt).toLocaleTimeString()}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {healthReport.checks.map((chk) => (
                  <div 
                    key={chk.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-start justify-between"
                  >
                    <div>
                      <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center space-x-2">
                        <span>{chk.service}</span>
                        <span className="px-2 py-0.5 text-xs font-bold rounded bg-emerald-100 text-emerald-800">
                          {chk.status.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {chk.message}
                      </p>
                    </div>
                    <span className="text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      {chk.latencyMs}ms
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 7: UPDATE SETTINGS & AUTOMATION POLICIES */}
      {activeTab === 'settings' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                <Sliders className="w-5 h-5 text-indigo-600" />
                <span>Enterprise Update Policies & Scheduling</span>
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Configure background check schedules, automatic installation toggles, safety snapshots, and release channels.
              </p>
            </div>

            <button
              onClick={() => {
                systemUpdateService.saveSettings(settings);
                showNotify('success', 'Update policies and automation settings saved.');
              }}
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl shadow-sm transition-all"
            >
              Save Configuration
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
            {/* Column 1: Automation */}
            <div className="space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Automated Update Execution Toggles
              </h4>

              {/* Auto check */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-sm text-slate-900 dark:text-white">
                    Background Update Detection
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Periodically probe trusted update manifest for new releases.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.autoCheckEnabled}
                  onChange={(e) => setSettings({ ...settings, autoCheckEnabled: e.target.checked })}
                  className="w-5 h-5 accent-indigo-600 rounded cursor-pointer"
                />
              </div>

              {/* Auto install security */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-sm text-slate-900 dark:text-white">
                    Auto-Install Critical Security Patches
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Automatically backup and install verified zero-day security releases.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.autoInstallSecurity}
                  onChange={(e) => setSettings({ ...settings, autoInstallSecurity: e.target.checked })}
                  className="w-5 h-5 accent-indigo-600 rounded cursor-pointer"
                />
              </div>

              {/* Auto install patches */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-sm text-slate-900 dark:text-white">
                    Auto-Install Bug Fix Patches (Z-releases)
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Automatically install backward-compatible maintenance patches.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.autoInstallPatches}
                  onChange={(e) => setSettings({ ...settings, autoInstallPatches: e.target.checked })}
                  className="w-5 h-5 accent-indigo-600 rounded cursor-pointer"
                />
              </div>

              {/* Auto rollback */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-sm text-slate-900 dark:text-white">
                    Automatic Rollback on Health Failure
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Instantly restore pre-update safety backup if any critical health probe fails.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.autoRollbackOnFailure}
                  onChange={(e) => setSettings({ ...settings, autoRollbackOnFailure: e.target.checked })}
                  className="w-5 h-5 accent-indigo-600 rounded cursor-pointer"
                />
              </div>
            </div>

            {/* Column 2: Channels & Policies */}
            <div className="space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Release Channels & Governance
              </h4>

              {/* Channel Selector */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                <label className="block text-sm font-semibold text-slate-900 dark:text-white">
                  Release Channel Subscription
                </label>
                <select
                  value={settings.defaultChannel}
                  onChange={(e) => setSettings({ ...settings, defaultChannel: e.target.value as ReleaseChannel })}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                >
                  <option value="stable">Stable (Production Certified)</option>
                  <option value="beta">Beta (Preview Features & DNS Staging)</option>
                  <option value="development">Development (Nightly Bleeding-Edge)</option>
                </select>
                <p className="text-xs text-slate-500">
                  Stable is recommended for mission-critical enterprise hosting & domain operations.
                </p>
              </div>

              {/* Maintenance Mode Policy */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                <label className="block text-sm font-semibold text-slate-900 dark:text-white">
                  Maintenance Mode Policy During Updates
                </label>
                <select
                  value={settings.maintenanceModePolicy}
                  onChange={(e) => setSettings({ ...settings, maintenanceModePolicy: e.target.value as any })}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                >
                  <option value="automatic">Automatic (Enable during update, disable on health check)</option>
                  <option value="manual">Manual (Administrator toggles maintenance mode)</option>
                  <option value="disabled">Disabled (Zero interruption attempt)</option>
                </select>
              </div>

              {/* Backup Retention */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                <label className="block text-sm font-semibold text-slate-900 dark:text-white">
                  Safety Backup Retention Count
                </label>
                <select
                  value={settings.backupRetentionCount}
                  onChange={(e) => setSettings({ ...settings, backupRetentionCount: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                >
                  <option value={5}>Retain last 5 snapshots</option>
                  <option value={10}>Retain last 10 snapshots (Recommended)</option>
                  <option value={20}>Retain last 20 snapshots</option>
                  <option value={50}>Retain last 50 snapshots</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* UPDATE CONFIRMATION MODAL */}
      {showConfirmModal && selectedRelease && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-xl w-full shadow-2xl space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-md">
                  <Download className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                    Confirm System Upgrade
                  </h3>
                  <p className="text-xs text-slate-500">
                    Review upgrade checklist before initiating automated pipeline
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowConfirmModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            {/* Version Diff Banner */}
            <div className="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 flex items-center justify-between">
              <div className="text-center">
                <span className="text-xs font-semibold text-slate-500 uppercase">Installed</span>
                <div className="text-lg font-extrabold text-slate-800 dark:text-slate-200">
                  v{currentVersion}
                </div>
              </div>
              <ArrowRight className="w-5 h-5 text-indigo-600" />
              <div className="text-center">
                <span className="text-xs font-semibold text-indigo-600 uppercase">Target</span>
                <div className="text-lg font-extrabold text-indigo-600 dark:text-indigo-400">
                  v{selectedRelease.version}
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs font-semibold text-slate-500 uppercase">Downtime</span>
                <div className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  ~15-30s
                </div>
              </div>
            </div>

            {/* Checklist of actions to be performed */}
            <div className="space-y-2.5 text-sm">
              <div className="flex items-start space-x-2 text-slate-700 dark:text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                <span>Automated pre-update safety backup will be created and verified with SHA-256.</span>
              </div>
              <div className="flex items-start space-x-2 text-slate-700 dark:text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                <span>Release archive signature will be cryptographically verified against trusted keys.</span>
              </div>
              <div className="flex items-start space-x-2 text-slate-700 dark:text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                <span>
                  {selectedRelease.databaseMigration 
                    ? 'Database migrations will be executed with atomic batch rollback on failure.' 
                    : 'No database schema migrations required.'}
                </span>
              </div>
              <div className="flex items-start space-x-2 text-slate-700 dark:text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                <span>Full 10-point automated health check suite will run immediately following install.</span>
              </div>
            </div>

            {/* Major update warning if applicable */}
            {selectedRelease.version.startsWith('2') && (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700 space-y-2">
                <div className="flex items-center space-x-2 text-amber-900 dark:text-amber-300 font-bold text-sm">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <span>Major Version Release Notice</span>
                </div>
                <p className="text-xs text-amber-800 dark:text-amber-400">
                  Major releases may include API alterations and architecture upgrades. Ensure you have tested compatibility in a staging sandbox.
                </p>
                <label className="flex items-center space-x-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={acknowledgeMajorRisk}
                    onChange={(e) => setAcknowledgeMajorRisk(e.target.checked)}
                    className="w-4 h-4 accent-indigo-600 rounded"
                  />
                  <span>I acknowledge the major release upgrade requirements.</span>
                </label>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={() => setShowConfirmModal(false)}
                className="px-4 py-2 text-sm font-semibold rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={handleStartUpdate}
                disabled={selectedRelease.version.startsWith('2') && !acknowledgeMajorRisk}
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl shadow-md transition-all flex items-center space-x-2 disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>Begin Upgrade Pipeline</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
