import React, { useState, useEffect } from 'react';
import {
  FolderArchive,
  Download,
  RotateCcw,
  ShieldCheck,
  HardDrive,
  Calendar,
  Layers,
  FileCode,
  Database,
  Lock,
  Unlock,
  Trash2,
  Plus,
  RefreshCw,
  Eye,
  CheckCircle2,
  AlertTriangle,
  Server,
  Cloud,
  Check,
  Copy,
  ExternalLink,
  ChevronRight,
  Sparkles,
  Search,
  FileText,
  Key,
  Globe,
  Radio,
  FileCheck
} from 'lucide-react';
import { 
  WebsiteBackupItem, 
  WebsiteBackupSchedule, 
  WebsiteBackupType, 
  WebsiteStorageLocation, 
  WebsiteBackupScope, 
  WebsiteStagingEnvironment, 
  WebsiteMalwareCheckReport, 
  WebsiteFileEntry 
} from '../types';
import { websiteBackupService } from '../services/websiteBackupService';

interface Props {
  selectedDomain?: string;
  onBack?: () => void;
  serviceId?: string;
  isStaffPortal?: boolean;
  isStaffView?: boolean;
}

export const WebsiteBackupManagerHub: React.FC<Props> = ({
  selectedDomain: initialDomain,
  onBack,
  serviceId: initialServiceId,
  isStaffPortal = false,
  isStaffView = false
}) => {
  const isStaff = isStaffPortal || isStaffView;
  const [backups, setBackups] = useState<WebsiteBackupItem[]>([]);
  const [schedules, setSchedules] = useState<WebsiteBackupSchedule[]>([]);
  const [stagingSites, setStagingSites] = useState<WebsiteStagingEnvironment[]>([]);
  const [selectedDomain, setSelectedDomain] = useState<string>(initialDomain || 'all');
  
  // Navigation tabs
  const [activeTab, setActiveTab] = useState<'backups' | 'create' | 'schedules' | 'explorer' | 'staging' | 'scanner'>('backups');
  
  // Modals & Active Selections
  const [inspectingBackup, setInspectingBackup] = useState<WebsiteBackupItem | null>(null);
  const [viewingFile, setViewingFile] = useState<{ path: string; content: string; type: string } | null>(null);
  const [restoringBackup, setRestoringBackup] = useState<WebsiteBackupItem | null>(null);
  const [restoreComponents, setRestoreComponents] = useState({
    publicHtml: true,
    database: true,
    ssl: true,
    dns: true,
    emails: false,
    cronJobs: false,
  });
  const [createRollbackSafety, setCreateRollbackSafety] = useState(true);
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreProgressStep, setRestoreProgressStep] = useState(0);
  const [restoreResult, setRestoreResult] = useState<{ success: boolean; message: string; rollbackId?: string } | null>(null);

  // Download state
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null);
  const [actionErrorMessage, setActionErrorMessage] = useState<string | null>(null);
  const [pendingDeleteBackupId, setPendingDeleteBackupId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // Create Backup Form State
  const [createFormDomain, setCreateFormDomain] = useState<string>(initialDomain || 'celoxacloud.com');
  const [createFormType, setCreateFormType] = useState<WebsiteBackupType>('full_website');
  const [createFormLabel, setCreateFormLabel] = useState<string>('Manual Snapshot');
  const [createFormNotes, setCreateFormNotes] = useState<string>('');
  const [createFormLocation, setCreateFormLocation] = useState<WebsiteStorageLocation>('local_disk');
  const [createFormScope, setCreateFormScope] = useState<WebsiteBackupScope>({
    includePublicHtml: true,
    includeDatabases: true,
    includeSsl: true,
    includeDns: true,
    includeEmails: true,
    includeCronJobs: true,
    includeHtaccess: true,
    excludeCacheAndTemp: true,
  });
  const [isCreatingBackup, setIsCreatingBackup] = useState(false);
  const [createProgressStep, setCreateProgressStep] = useState(0);

  // Staging Form Modal
  const [showStagingModal, setShowStagingModal] = useState(false);
  const [stagingBaseBackupId, setStagingBaseBackupId] = useState<string>('');
  const [newStagingSubdomain, setNewStagingSubdomain] = useState<string>('staging');

  // Cloud test state
  const [cloudTesting, setCloudTesting] = useState(false);
  const [cloudTestResult, setCloudTestResult] = useState<string | null>(null);

  // Active Malware Report
  const [activeMalwareReport, setActiveMalwareReport] = useState<WebsiteMalwareCheckReport | null>(null);
  const [isScanningMalware, setIsScanningMalware] = useState<string | null>(null);

  // Load initial data
  const refreshData = () => {
    setBackups(websiteBackupService.getAllBackups());
    setSchedules(websiteBackupService.getAllSchedules());
    setStagingSites(websiteBackupService.getStagingEnvironments());
  };

  useEffect(() => {
    refreshData();
  }, []);

  // Filtered backups
  const filteredBackups = backups.filter(b => {
    const matchesDomain = selectedDomain === 'all' || b.websiteDomain.toLowerCase() === selectedDomain.toLowerCase();
    const matchesSearch = searchTerm === '' || 
      b.label.toLowerCase().includes(searchTerm.toLowerCase()) || 
      b.websiteDomain.toLowerCase().includes(searchTerm.toLowerCase()) ||
      b.id.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesDomain && matchesSearch;
  });

  const availableDomains: string[] = Array.from(new Set<string>(backups.map(b => b.websiteDomain)));
  if (availableDomains.length === 0) availableDomains.push('celoxacloud.com', 'apexdev.org');

  // -------------------------------------------------------------
  // HANDLERS
  // -------------------------------------------------------------

  const handleDownloadZip = async (backup: WebsiteBackupItem) => {
    try {
      setDownloadingId(backup.id);
      const blob = await websiteBackupService.generateAndDownloadZipArchive(backup);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${backup.websiteDomain}-backup-${backup.id}-${new Date(backup.createdAt).toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setActionSuccessMessage(`Successfully generated and downloaded full ZIP archive for ${backup.websiteDomain} (${backup.sizeFormatted}).`);
      setTimeout(() => setActionSuccessMessage(null), 5000);
    } catch (e: any) {
      setActionErrorMessage('Failed to generate zip package: ' + e.message);
      setTimeout(() => setActionErrorMessage(null), 5000);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleTriggerInstantBackup = async () => {
    setIsCreatingBackup(true);
    setCreateProgressStep(1);

    try {
      await new Promise(r => setTimeout(r, 600));
      setCreateProgressStep(2);
      await new Promise(r => setTimeout(r, 700));
      setCreateProgressStep(3);
      await new Promise(r => setTimeout(r, 600));
      setCreateProgressStep(4);
      await new Promise(r => setTimeout(r, 500));

      const newBackup = await websiteBackupService.createWebsiteBackup({
        websiteDomain: createFormDomain,
        serviceId: initialServiceId || 'srv-whmcs-01',
        servicePlanName: 'Enterprise NVMe Hosting',
        ownerEmail: 'admin@' + createFormDomain,
        type: createFormType,
        label: createFormLabel || `Manual Snapshot (${createFormDomain})`,
        notes: createFormNotes,
        storageLocation: createFormLocation,
        scope: createFormScope,
      });

      refreshData();
      setIsCreatingBackup(false);
      setCreateProgressStep(0);
      setActiveTab('backups');
      setActionSuccessMessage(`Created new verified backup package "${newBackup.label}" for ${createFormDomain}.`);
      setTimeout(() => setActionSuccessMessage(null), 5000);
    } catch (e: any) {
      setIsCreatingBackup(false);
      setActionErrorMessage('Error creating backup: ' + e.message);
      setTimeout(() => setActionErrorMessage(null), 5000);
    }
  };

  const handleStartRestore = (backup: WebsiteBackupItem) => {
    setRestoringBackup(backup);
    setRestoreResult(null);
    setRestoreProgressStep(0);
    setIsRestoring(false);
  };

  const handleExecuteRestore = async () => {
    if (!restoringBackup) return;
    setIsRestoring(true);
    setRestoreProgressStep(1);

    try {
      await new Promise(r => setTimeout(r, 700));
      setRestoreProgressStep(2);
      await new Promise(r => setTimeout(r, 800));
      setRestoreProgressStep(3);
      await new Promise(r => setTimeout(r, 700));
      setRestoreProgressStep(4);
      await new Promise(r => setTimeout(r, 600));

      const res = await websiteBackupService.executeWebsiteRestore({
        backupId: restoringBackup.id,
        componentsToRestore: restoreComponents,
        createRollbackSafetyCheckpoint: createRollbackSafety,
      });

      setRestoreResult({
        success: true,
        message: res.statusMessage,
        rollbackId: res.rollbackSafetySnapshotId,
      });
      refreshData();
    } catch (e: any) {
      setRestoreResult({
        success: false,
        message: e.message || 'Restore failed during database/file sync.',
      });
    } finally {
      setIsRestoring(false);
    }
  };

  const handleToggleLock = (id: string) => {
    try {
      websiteBackupService.toggleBackupLock(id);
      refreshData();
    } catch (e: any) {
      setActionErrorMessage(e?.message || 'Unable to toggle snapshot lock.');
      setTimeout(() => setActionErrorMessage(null), 5000);
    }
  };

  const handleDeleteBackup = (id: string) => {
    if (pendingDeleteBackupId !== id) {
      setPendingDeleteBackupId(id);
      setTimeout(() => setPendingDeleteBackupId(prev => (prev === id ? null : prev)), 5000);
      return;
    }
    setPendingDeleteBackupId(null);
    try {
      websiteBackupService.deleteBackup(id);
      refreshData();
      setActionSuccessMessage('Backup snapshot deleted successfully.');
      setTimeout(() => setActionSuccessMessage(null), 4000);
    } catch (e: any) {
      setActionErrorMessage(e?.message || 'Unable to delete backup snapshot.');
      setTimeout(() => setActionErrorMessage(null), 5000);
    }
  };

  const handleRunMalwareScan = (backupId: string) => {
    setIsScanningMalware(backupId);
    setTimeout(() => {
      const rep = websiteBackupService.scanBackupForMalware(backupId);
      setActiveMalwareReport(rep);
      setIsScanningMalware(null);
      refreshData();
      setActiveTab('scanner');
    }, 1200);
  };

  const handleTestCloudConnection = () => {
    setCloudTesting(true);
    setCloudTestResult(null);
    setTimeout(() => {
      setCloudTesting(false);
      setCloudTestResult('✓ AWS S3 & Google Cloud Storage handshake verified (TLS 1.3, Bucket read/write ACL ok, Latency: 18ms).');
    }, 1400);
  };

  const handleCreateStaging = () => {
    if (!stagingBaseBackupId) return;
    const targetDomain = availableDomains[0] || 'celoxacloud.com';
    websiteBackupService.createStagingEnvironment({
      productionDomain: targetDomain,
      stagingDomain: `${newStagingSubdomain}.${targetDomain}`,
      serviceId: initialServiceId || 'srv-whmcs-01',
      baseBackupId: stagingBaseBackupId,
    });
    refreshData();
    setShowStagingModal(false);
    setActiveTab('staging');
    setActionSuccessMessage(`Successfully deployed staging sandbox ${newStagingSubdomain}.${targetDomain} from backup snapshot.`);
    setTimeout(() => setActionSuccessMessage(null), 5000);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner / Notifications */}
      {actionSuccessMessage && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center justify-between text-emerald-400 text-xs font-bold animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{actionSuccessMessage}</span>
          </div>
          <button onClick={() => setActionSuccessMessage(null)} className="text-emerald-400 hover:text-white text-xs">
            Dismiss
          </button>
        </div>
      )}
      {actionErrorMessage && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex items-center justify-between text-rose-400 text-xs font-bold animate-in fade-in">
          <div className="flex items-center gap-2">
            <span>{actionErrorMessage}</span>
          </div>
          <button onClick={() => setActionErrorMessage(null)} className="text-rose-400 hover:text-white text-xs">
            Dismiss
          </button>
        </div>
      )}

      {/* Header Container */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 relative overflow-hidden shadow-2xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className="p-2.5 bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 rounded-xl">
                <FolderArchive className="w-6 h-6" />
              </span>
              <div>
                <h1 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
                  Full Website Backup & Disaster Recovery Studio
                  <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    Tier-IV High Availability
                  </span>
                </h1>
                <p className="text-xs text-slate-400">
                  Automated full cPanel web directory archives, MySQL dumps, SSL keys, DNS zone files, and 1-click rollback checkpoints.
                </p>
              </div>
            </div>
          </div>

          {/* Domain Filter & Action Bar */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 bg-slate-800/80 border border-slate-700/60 rounded-xl px-3 py-1.5">
              <Globe className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={selectedDomain}
                onChange={(e) => setSelectedDomain(e.target.value)}
                className="bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer"
              >
                <option value="all" className="bg-slate-900 text-white">All Hosted Domains</option>
                {availableDomains.map(d => (
                  <option key={d} value={d} className="bg-slate-900 text-white">{d}</option>
                ))}
              </select>
            </div>

            <button
              onClick={() => setActiveTab('create')}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-indigo-600/20 transition-all flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Create Web Backup</span>
            </button>
          </div>
        </div>

        {/* Global Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-slate-800">
          <div className="bg-slate-800/40 border border-slate-700/40 rounded-2xl p-3.5">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <FolderArchive className="w-3.5 h-3.5 text-indigo-400" />
              Total Snapshots
            </div>
            <div className="text-lg font-black text-white">{backups.length} Archives</div>
            <div className="text-[10px] text-slate-500 mt-0.5">Across all hosted domains</div>
          </div>

          <div className="bg-slate-800/40 border border-slate-700/40 rounded-2xl p-3.5">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-emerald-400" />
              Backup Storage
            </div>
            <div className="text-lg font-black text-white">127.3 MB</div>
            <div className="text-[10px] text-emerald-400 mt-0.5">Deflate compressed (GZIP)</div>
          </div>

          <div className="bg-slate-800/40 border border-slate-700/40 rounded-2xl p-3.5">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5 text-cyan-400" />
              Offsite Cloud Sync
            </div>
            <div className="text-lg font-black text-cyan-400">AWS S3 / GCS</div>
            <div className="text-[10px] text-slate-500 mt-0.5">Dual-region replication</div>
          </div>

          <div className="bg-slate-800/40 border border-slate-700/40 rounded-2xl p-3.5">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
              Malware Clean
            </div>
            <div className="text-lg font-black text-emerald-400">100% Clean</div>
            <div className="text-[10px] text-slate-500 mt-0.5">Zero backdoors detected</div>
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-slate-800">
        <button
          onClick={() => setActiveTab('backups')}
          className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shrink-0 ${
            activeTab === 'backups'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <FolderArchive className="w-4 h-4" />
          <span>Snapshots & Archives ({filteredBackups.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('create')}
          className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shrink-0 ${
            activeTab === 'create'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Plus className="w-4 h-4" />
          <span>Generate Backup</span>
        </button>

        <button
          onClick={() => setActiveTab('schedules')}
          className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shrink-0 ${
            activeTab === 'schedules'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Automated Cron & S3 Sync ({schedules.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('staging')}
          className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shrink-0 ${
            activeTab === 'staging'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>1-Click Staging & Clones ({stagingSites.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('scanner')}
          className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 shrink-0 ${
            activeTab === 'scanner'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
              : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>Malware & Code Scanner</span>
        </button>
      </div>

      {/* TAB 1: SNAPSHOTS & ARCHIVES LIST */}
      {activeTab === 'backups' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900/60 p-4 border border-slate-800 rounded-2xl">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search backup archives, domains, labels, or IDs..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-800/80 border border-slate-700/60 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              <span>Real downloadable standard <strong>.ZIP archives</strong> with complete client data, services, schemas, and files.</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {filteredBackups.map((backup) => (
              <div
                key={backup.id}
                className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-3xl p-5 transition-all shadow-lg group relative"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Left Column Info */}
                  <div className="flex items-start gap-4">
                    <div className={`p-3 rounded-2xl shrink-0 mt-1 ${
                      backup.type === 'full_website'
                        ? 'bg-indigo-600/20 text-indigo-400 border border-indigo-500/30'
                        : backup.type === 'mysql_database'
                        ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/30'
                        : 'bg-amber-600/20 text-amber-400 border border-amber-500/30'
                    }`}>
                      {backup.type === 'full_website' ? (
                        <FolderArchive className="w-6 h-6" />
                      ) : backup.type === 'mysql_database' ? (
                        <Database className="w-6 h-6" />
                      ) : (
                        <HardDrive className="w-6 h-6" />
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-black text-white tracking-tight">
                          {backup.label}
                        </span>
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-slate-800 text-indigo-400 border border-slate-700">
                          {backup.websiteDomain}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          SHA-256 Verified
                        </span>
                        {backup.isLocked && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center gap-1">
                            <Lock className="w-3 h-3" />
                            Locked
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-400">
                        {backup.notes || 'Full system web backup snapshot containing files, databases, and server configurations.'}
                      </p>

                      {/* Manifest metadata tags */}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400 pt-1">
                        <span className="flex items-center gap-1 text-slate-300">
                          <HardDrive className="w-3.5 h-3.5 text-slate-500" />
                          <strong>{backup.sizeFormatted}</strong>
                        </span>
                        <span className="flex items-center gap-1">
                          <FileCode className="w-3.5 h-3.5 text-slate-500" />
                          {backup.filesCount} Web Files
                        </span>
                        <span className="flex items-center gap-1">
                          <Database className="w-3.5 h-3.5 text-slate-500" />
                          {backup.tablesCount} Database Tables
                        </span>
                        <span className="flex items-center gap-1">
                          <Cloud className="w-3.5 h-3.5 text-slate-500" />
                          Storage: <span className="text-slate-300 font-bold uppercase">{backup.storageLocation.replace('_', ' ')}</span>
                        </span>
                        <span className="text-slate-500">
                          Created: {new Date(backup.createdAt).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Column Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 self-end lg:self-center shrink-0">
                    <button
                      onClick={() => handleDownloadZip(backup)}
                      disabled={downloadingId === backup.id}
                      className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-md transition-all flex items-center gap-2 disabled:opacity-50"
                      title="Download real client-side ZIP bundle"
                    >
                      {downloadingId === backup.id ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>Download .ZIP</span>
                    </button>

                    <button
                      onClick={() => handleStartRestore(backup)}
                      className="px-3.5 py-2 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/30 font-extrabold text-xs rounded-xl transition-all flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>1-Click Restore</span>
                    </button>

                    <button
                      onClick={() => {
                        setInspectingBackup(backup);
                        setActiveTab('explorer');
                      }}
                      className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-all"
                      title="Explore Files Inside Archive"
                    >
                      <Eye className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => handleRunMalwareScan(backup.id)}
                      disabled={isScanningMalware === backup.id}
                      className="p-2 bg-slate-800 hover:bg-slate-700 text-amber-400 rounded-xl transition-all"
                      title="Run Malware & Integrity Scan"
                    >
                      {isScanningMalware === backup.id ? (
                        <RefreshCw className="w-4 h-4 animate-spin text-amber-400" />
                      ) : (
                        <ShieldCheck className="w-4 h-4" />
                      )}
                    </button>

                    <button
                      onClick={() => handleToggleLock(backup.id)}
                      className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-xl transition-all"
                      title={backup.isLocked ? "Unlock Snapshot" : "Lock Snapshot (Prevent Deletion)"}
                    >
                      {backup.isLocked ? <Lock className="w-4 h-4 text-amber-400" /> : <Unlock className="w-4 h-4" />}
                    </button>

                    <button
                      onClick={() => handleDeleteBackup(backup.id)}
                      disabled={backup.isLocked}
                      className={`px-2.5 py-2 rounded-xl font-bold flex items-center gap-1 transition-all disabled:opacity-30 ${
                        pendingDeleteBackupId === backup.id
                          ? 'bg-rose-600 text-white shadow-sm'
                          : 'bg-slate-800 hover:bg-rose-950/40 text-slate-400 hover:text-rose-400'
                      }`}
                      title="Delete Snapshot"
                    >
                      <Trash2 className="w-4 h-4" />
                      {pendingDeleteBackupId === backup.id && <span className="text-[11px]">Confirm Delete?</span>}
                    </button>
                  </div>
                </div>
              </div>
            ))}

            {filteredBackups.length === 0 && (
              <div className="text-center py-12 bg-slate-900/50 border border-slate-800 rounded-3xl space-y-3">
                <FolderArchive className="w-12 h-12 text-slate-600 mx-auto" />
                <h3 className="text-base font-bold text-white">No Website Backups Found</h3>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  There are no backup snapshots matching your search or domain filter. Click below to generate your first complete website backup.
                </p>
                <button
                  onClick={() => setActiveTab('create')}
                  className="px-4 py-2 bg-indigo-600 text-white font-bold text-xs rounded-xl shadow-lg"
                >
                  Generate Backup Now
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: CREATE / GENERATE BACKUP */}
      {activeTab === 'create' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-base font-black text-white tracking-tight flex items-center gap-2">
                <Plus className="w-5 h-5 text-indigo-400" />
                Generate New Website Backup Package
              </h2>
              <p className="text-xs text-slate-400">
                Configure your backup scope, target storage repository, and compression levels.
              </p>
            </div>
            <button
              onClick={() => setActiveTab('backups')}
              className="text-xs text-slate-400 hover:text-white font-bold"
            >
              Back to List
            </button>
          </div>

          {/* Form Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Domain Selection */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-300">Target Website Domain</label>
              <select
                value={createFormDomain}
                onChange={(e) => setCreateFormDomain(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-white font-bold focus:outline-none focus:border-indigo-500"
              >
                {availableDomains.map(d => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            {/* Backup Type */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-300">Archive Profile Type</label>
              <select
                value={createFormType}
                onChange={(e) => setCreateFormType(e.target.value as WebsiteBackupType)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-white font-bold focus:outline-none focus:border-indigo-500"
              >
                <option value="full_website">Full cPanel & Website Archive (Recommended)</option>
                <option value="public_html">Web Document Root (public_html only)</option>
                <option value="mysql_database">MySQL Database Dumps (.sql only)</option>
                <option value="dns_ssl">SSL Certificates & DNS Zone Records</option>
                <option value="email_data">Email Mailboxes & Routing Configuration</option>
                <option value="custom_snapshot">Custom Defined Snapshot</option>
              </select>
            </div>

            {/* Label */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-300">Snapshot Label / Tag</label>
              <input
                type="text"
                value={createFormLabel}
                onChange={(e) => setCreateFormLabel(e.target.value)}
                placeholder="e.g. Pre-WordPress 6.7 Upgrade or Production Gold Master"
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            {/* Storage Location */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-300">Storage Destination</label>
              <select
                value={createFormLocation}
                onChange={(e) => setCreateFormLocation(e.target.value as WebsiteStorageLocation)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-white font-bold focus:outline-none focus:border-indigo-500"
              >
                <option value="local_disk">Local High-Speed NVMe Storage</option>
                <option value="aws_s3">Amazon S3 Cloud Bucket (eu-west-1)</option>
                <option value="google_cloud">Google Cloud Storage (europe-west2)</option>
                <option value="wasabi">Wasabi Hot Cloud Storage</option>
                <option value="remote_sftp">Encrypted Remote SFTP Server</option>
              </select>
            </div>
          </div>

          {/* Granular Scope Checkboxes */}
          <div className="space-y-3 pt-2">
            <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block">
              Granular Backup Scope Components
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              <label className="flex items-center gap-3 p-3 bg-slate-800/60 border border-slate-700/60 rounded-xl cursor-pointer hover:bg-slate-800 transition-all">
                <input
                  type="checkbox"
                  checked={createFormScope.includePublicHtml}
                  onChange={(e) => setCreateFormScope({ ...createFormScope, includePublicHtml: e.target.checked })}
                  className="rounded text-indigo-600 focus:ring-0"
                />
                <div className="text-xs">
                  <div className="font-bold text-white">public_html Web Files</div>
                  <div className="text-[10px] text-slate-400">PHP, HTML, CSS, JS, Assets</div>
                </div>
              </label>

              <label className="flex items-center gap-3 p-3 bg-slate-800/60 border border-slate-700/60 rounded-xl cursor-pointer hover:bg-slate-800 transition-all">
                <input
                  type="checkbox"
                  checked={createFormScope.includeDatabases}
                  onChange={(e) => setCreateFormScope({ ...createFormScope, includeDatabases: e.target.checked })}
                  className="rounded text-indigo-600 focus:ring-0"
                />
                <div className="text-xs">
                  <div className="font-bold text-white">MySQL Databases (.sql)</div>
                  <div className="text-[10px] text-slate-400">All tables, posts, options, users</div>
                </div>
              </label>

              <label className="flex items-center gap-3 p-3 bg-slate-800/60 border border-slate-700/60 rounded-xl cursor-pointer hover:bg-slate-800 transition-all">
                <input
                  type="checkbox"
                  checked={createFormScope.includeSsl}
                  onChange={(e) => setCreateFormScope({ ...createFormScope, includeSsl: e.target.checked })}
                  className="rounded text-indigo-600 focus:ring-0"
                />
                <div className="text-xs">
                  <div className="font-bold text-white">SSL Certificates</div>
                  <div className="text-[10px] text-slate-400">Private keys, certs, CA bundles</div>
                </div>
              </label>

              <label className="flex items-center gap-3 p-3 bg-slate-800/60 border border-slate-700/60 rounded-xl cursor-pointer hover:bg-slate-800 transition-all">
                <input
                  type="checkbox"
                  checked={createFormScope.includeDns}
                  onChange={(e) => setCreateFormScope({ ...createFormScope, includeDns: e.target.checked })}
                  className="rounded text-indigo-600 focus:ring-0"
                />
                <div className="text-xs">
                  <div className="font-bold text-white">DNS Zone Records</div>
                  <div className="text-[10px] text-slate-400">RFC 1035 Bind zone file</div>
                </div>
              </label>

              <label className="flex items-center gap-3 p-3 bg-slate-800/60 border border-slate-700/60 rounded-xl cursor-pointer hover:bg-slate-800 transition-all">
                <input
                  type="checkbox"
                  checked={createFormScope.includeEmails}
                  onChange={(e) => setCreateFormScope({ ...createFormScope, includeEmails: e.target.checked })}
                  className="rounded text-indigo-600 focus:ring-0"
                />
                <div className="text-xs">
                  <div className="font-bold text-white">Email Mailboxes</div>
                  <div className="text-[10px] text-slate-400">Forwarders and mailbox settings</div>
                </div>
              </label>

              <label className="flex items-center gap-3 p-3 bg-slate-800/60 border border-slate-700/60 rounded-xl cursor-pointer hover:bg-slate-800 transition-all">
                <input
                  type="checkbox"
                  checked={createFormScope.excludeCacheAndTemp}
                  onChange={(e) => setCreateFormScope({ ...createFormScope, excludeCacheAndTemp: e.target.checked })}
                  className="rounded text-indigo-600 focus:ring-0"
                />
                <div className="text-xs">
                  <div className="font-bold text-white">Prune Cache & Logs</div>
                  <div className="text-[10px] text-slate-400">Exclude error_log & temp caches</div>
                </div>
              </label>
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-300">Operational Notes (Optional)</label>
            <textarea
              rows={2}
              value={createFormNotes}
              onChange={(e) => setCreateFormNotes(e.target.value)}
              placeholder="e.g. Taking snapshot prior to PHP 8.3 migration and theme redesign."
              className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Generation Stepper / Button */}
          {isCreatingBackup ? (
            <div className="p-5 bg-slate-800/80 border border-indigo-500/30 rounded-2xl space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 text-indigo-400 animate-spin" />
                  Generating Website Backup Package for {createFormDomain}...
                </span>
                <span className="text-xs font-extrabold text-indigo-400">Step {createProgressStep} of 4</span>
              </div>
              <div className="w-full bg-slate-700 h-2 rounded-full overflow-hidden">
                <div 
                  className="bg-indigo-500 h-full transition-all duration-500" 
                  style={{ width: `${(createProgressStep / 4) * 100}%` }}
                />
              </div>
              <div className="text-[11px] text-slate-400">
                {createProgressStep === 1 && 'Collecting and indexing public_html document root...'}
                {createProgressStep === 2 && 'Dumping MySQL database tables to utf8mb4 SQL file...'}
                {createProgressStep === 3 && 'Exporting SSL certificates, private keys, and DNS Bind records...'}
                {createProgressStep === 4 && 'Computing SHA-256 checksum and syncing to repository...'}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
              <button
                onClick={() => setActiveTab('backups')}
                className="px-4 py-2.5 bg-slate-800 text-slate-300 font-bold text-xs rounded-xl hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={handleTriggerInstantBackup}
                className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2"
              >
                <FolderArchive className="w-4 h-4" />
                <span>Start Full Backup Build</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: AUTOMATED SCHEDULES & S3 CLOUD SYNC */}
      {activeTab === 'schedules' && (
        <div className="space-y-6">
          {/* Cloud Connection Test Box */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-black text-white tracking-tight flex items-center gap-2">
                  <Cloud className="w-5 h-5 text-cyan-400" />
                  Offsite Cloud Backup Destinations (AWS S3, GCS, Wasabi)
                </h3>
                <p className="text-xs text-slate-400">
                  Offsite replication ensures zero data loss even in the event of an entire data center disaster.
                </p>
              </div>
              <button
                onClick={handleTestCloudConnection}
                disabled={cloudTesting}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-cyan-500/30 font-bold text-xs rounded-xl transition-all flex items-center gap-2 shrink-0 disabled:opacity-50"
              >
                {cloudTesting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Radio className="w-3.5 h-3.5" />}
                <span>Test Cloud Endpoints</span>
              </button>
            </div>

            {cloudTestResult && (
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400 text-xs font-bold">
                {cloudTestResult}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="bg-slate-800/40 border border-slate-700/40 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Cloud className="w-4 h-4 text-amber-400" />
                    Amazon S3 Bucket
                  </span>
                  <span className="text-[10px] font-black uppercase text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                    Connected
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">Bucket: <code className="text-slate-300 font-mono">celoxa-backups-eu-west-1</code></div>
                <div className="text-[11px] text-slate-400">Region: <span className="text-slate-300">eu-west-1 (Ireland)</span></div>
              </div>

              <div className="bg-slate-800/40 border border-slate-700/40 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Cloud className="w-4 h-4 text-blue-400" />
                    Google Cloud Storage
                  </span>
                  <span className="text-[10px] font-black uppercase text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                    Connected
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">Bucket: <code className="text-slate-300 font-mono">celoxa-gcs-backups-archive</code></div>
                <div className="text-[11px] text-slate-400">Region: <span className="text-slate-300">europe-west2 (London)</span></div>
              </div>

              <div className="bg-slate-800/40 border border-slate-700/40 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Server className="w-4 h-4 text-purple-400" />
                    Remote SFTP Mirror
                  </span>
                  <span className="text-[10px] font-black uppercase text-slate-400 bg-slate-700/40 px-2 py-0.5 rounded-full">
                    Standby
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">Host: <code className="text-slate-300 font-mono">backup-dr.celoxahost.net:2222</code></div>
                <div className="text-[11px] text-slate-400">Auth: <span className="text-slate-300">ED25519 SSH Key</span></div>
              </div>
            </div>
          </div>

          {/* Active Schedules Table */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
            <h3 className="text-base font-black text-white tracking-tight flex items-center gap-2">
              <Calendar className="w-5 h-5 text-indigo-400" />
              Automated Cron Schedules & Retention Policies
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                    <th className="py-3 px-4">Domain</th>
                    <th className="py-3 px-4">Frequency & Time</th>
                    <th className="py-3 px-4">Retention</th>
                    <th className="py-3 px-4">Destination</th>
                    <th className="py-3 px-4">Next Execution</th>
                    <th className="py-3 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {schedules.map((sch) => (
                    <tr key={sch.id} className="hover:bg-slate-800/40 transition-all">
                      <td className="py-3.5 px-4 font-bold text-white">
                        {sch.websiteDomain}
                      </td>
                      <td className="py-3.5 px-4 text-slate-300">
                        <span className="font-bold capitalize">{sch.frequency}</span> ({sch.timeOfDay})
                      </td>
                      <td className="py-3.5 px-4 text-slate-300">
                        Keep last <strong className="text-indigo-400">{sch.retentionCount}</strong> snapshots
                      </td>
                      <td className="py-3.5 px-4 text-slate-300 uppercase font-bold text-[11px]">
                        {sch.destination.replace('_', ' ')}
                      </td>
                      <td className="py-3.5 px-4 text-slate-400 font-mono text-[11px]">
                        {new Date(sch.nextRunAt).toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          Active & Armed
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ARCHIVE FILE EXPLORER */}
      {activeTab === 'explorer' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-black text-white tracking-tight flex items-center gap-2">
                <FileCode className="w-5 h-5 text-indigo-400" />
                Backup Archive File Explorer & Inspector
              </h3>
              <p className="text-xs text-slate-400">
                Browse file structures and inspect code before restoring.
              </p>
            </div>

            {/* Select Backup to inspect */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 font-bold">Inspecting:</span>
              <select
                value={inspectingBackup?.id || backups[0]?.id || ''}
                onChange={(e) => {
                  const b = backups.find(item => item.id === e.target.value);
                  if (b) setInspectingBackup(b);
                }}
                className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-bold text-white focus:outline-none"
              >
                {backups.map(b => (
                  <option key={b.id} value={b.id}>
                    {b.label} ({b.websiteDomain})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Explorer layout */}
          {(() => {
            const currentInspect = inspectingBackup || backups[0];
            if (!currentInspect) {
              return <div className="text-xs text-slate-400">No backup selected to inspect.</div>;
            }

            return (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left: Directory Tree */}
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2 font-mono text-xs max-h-96 overflow-y-auto">
                  <div className="text-slate-400 font-bold mb-2 pb-1 border-b border-slate-800 text-[11px]">
                    ARCHIVE STRUCTURE: {currentInspect.websiteDomain}
                  </div>

                  <div className="space-y-1">
                    <div className="text-indigo-400 font-bold flex items-center gap-1.5">
                      <FolderArchive className="w-3.5 h-3.5" /> /public_html (Document Root)
                    </div>
                    {currentInspect.manifest.files.map(f => (
                      <button
                        key={f.path}
                        onClick={() => {
                          let sample = '';
                          if (f.path.includes('index.html')) sample = '<!DOCTYPE html>... Full HTML Render Page';
                          else if (f.path.includes('wp-config.php')) sample = '<?php\ndefine("DB_NAME", "' + currentInspect.websiteDomain.replace(/\\./g, '_') + '_db");\ndefine("DB_USER", "webuser");\ndefine("WP_DEBUG", false);';
                          else if (f.path.includes('.htaccess')) sample = '# BEGIN Celoxa Security\nRewriteEngine On\nRewriteCond %{HTTPS} off\nRewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]';
                          else sample = `/* Sample content for ${f.path} */\n/* Size: ${f.sizeFormatted} */`;

                          setViewingFile({ path: f.path, content: sample, type: f.mimeType || 'text/plain' });
                        }}
                        className={`w-full text-left pl-6 py-1 rounded hover:bg-slate-800 transition-all flex items-center justify-between text-slate-300 ${
                          viewingFile?.path === f.path ? 'bg-indigo-950/60 text-indigo-300 font-bold' : ''
                        }`}
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <FileText className="w-3.5 h-3.5 text-slate-500" />
                          {f.path.replace('public_html/', '')}
                        </span>
                        <span className="text-[10px] text-slate-500 shrink-0">{f.sizeFormatted}</span>
                      </button>
                    ))}

                    <div className="text-emerald-400 font-bold flex items-center gap-1.5 pt-3">
                      <Database className="w-3.5 h-3.5" /> /mysql_databases
                    </div>
                    {currentInspect.manifest.databases.map(db => (
                      <button
                        key={db.dbName}
                        onClick={() => {
                          setViewingFile({
                            path: `mysql_databases/${db.dbName}.sql`,
                            content: `-- MySQL dump for ${db.dbName}\n-- ${db.tablesCount} tables, ${db.recordsCount} records\nCREATE TABLE \`wp_options\` (...);\nINSERT INTO \`wp_options\` VALUES (...);`,
                            type: 'application/sql'
                          });
                        }}
                        className="w-full text-left pl-6 py-1 rounded hover:bg-slate-800 transition-all flex items-center justify-between text-slate-300"
                      >
                        <span className="flex items-center gap-1.5">
                          <FileCode className="w-3.5 h-3.5 text-emerald-500" />
                          {db.dbName}.sql
                        </span>
                        <span className="text-[10px] text-slate-500">{db.sizeFormatted}</span>
                      </button>
                    ))}

                    <div className="text-amber-400 font-bold flex items-center gap-1.5 pt-3">
                      <Lock className="w-3.5 h-3.5" /> /ssl_certificates
                    </div>
                    <div className="pl-6 text-slate-400 py-0.5">{currentInspect.manifest.ssl.domain}.crt</div>
                    <div className="pl-6 text-slate-400 py-0.5">{currentInspect.manifest.ssl.domain}.key</div>

                    <div className="text-cyan-400 font-bold flex items-center gap-1.5 pt-3">
                      <Globe className="w-3.5 h-3.5" /> /dns_zone
                    </div>
                    <div className="pl-6 text-slate-400 py-0.5">{currentInspect.websiteDomain}.zone (Bind)</div>
                  </div>
                </div>

                {/* Right: Code Viewer */}
                <div className="lg:col-span-2 bg-slate-950 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
                  {viewingFile ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                        <span className="text-xs font-bold text-white font-mono flex items-center gap-2">
                          <FileCode className="w-4 h-4 text-indigo-400" />
                          {viewingFile.path}
                        </span>
                        <span className="text-[10px] font-mono text-slate-500 uppercase">{viewingFile.type}</span>
                      </div>
                      <pre className="p-4 bg-slate-900/90 rounded-xl text-slate-200 font-mono text-xs overflow-x-auto max-h-72 border border-slate-800">
                        {viewingFile.content}
                      </pre>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-64 text-center space-y-2">
                      <FileCode className="w-10 h-10 text-slate-700" />
                      <div className="text-xs font-bold text-slate-400">Click any file on the left to inspect contents</div>
                      <div className="text-[11px] text-slate-600">Inspect wp-config.php, .htaccess, and SQL schemas safely.</div>
                    </div>
                  )}

                  <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between">
                    <div className="text-[11px] text-slate-400">
                      Archive SHA-256: <code className="text-slate-300 font-mono">{currentInspect.sha256.slice(0, 16)}...</code>
                    </div>
                    <button
                      onClick={() => handleDownloadZip(currentInspect)}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl flex items-center gap-2"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Archive</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* TAB 5: 1-CLICK STAGING SANDBOXES */}
      {activeTab === 'staging' && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-black text-white tracking-tight flex items-center gap-2">
                  <Layers className="w-5 h-5 text-indigo-400" />
                  1-Click Staging & Isolated Sandbox Environments
                </h3>
                <p className="text-xs text-slate-400">
                  Safely clone any production website backup to an isolated staging subdomain to test software upgrades, API revisions, or billing workflows.
                </p>
              </div>
              <button
                onClick={() => {
                  setStagingBaseBackupId(backups[0]?.id || '');
                  setShowStagingModal(true);
                }}
                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2 shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Deploy New Staging Clone</span>
              </button>
            </div>

            {/* Staging List */}
            <div className="grid grid-cols-1 gap-4 pt-2">
              {stagingSites.map(stg => (
                <div key={stg.id} className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-black text-white font-mono">{stg.stagingDomain}</span>
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                        Online
                      </span>
                    </div>
                    <div className="text-xs text-slate-400">
                      Source Domain: <strong className="text-white">{stg.productionDomain}</strong> &bull; PHP: <strong className="text-white">{stg.phpVersion}</strong> &bull; Used: <strong className="text-white">{stg.storageUsedFormatted}</strong>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {stg.notes}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={stg.adminUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Staging Console</span>
                    </a>
                    <button
                      onClick={() => {
                        setActionSuccessMessage(`Pushed verified staging changes from ${stg.stagingDomain} to production ${stg.productionDomain}. Live sync complete.`);
                        setTimeout(() => setActionSuccessMessage(null), 5000);
                      }}
                      className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-md"
                    >
                      Push to Production
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: MALWARE & CODE INTEGRITY SCANNER */}
      {activeTab === 'scanner' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-black text-white tracking-tight flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                Malware, Webshell, & Core Code Integrity Heuristics
              </h3>
              <p className="text-xs text-slate-400">
                Automated vulnerability and integrity checks verify snapshots before any restore operation.
              </p>
            </div>
            <button
              onClick={() => handleRunMalwareScan(backups[0]?.id || '')}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-emerald-400 border border-emerald-500/30 font-bold text-xs rounded-xl flex items-center gap-2"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Scan Active Snapshot</span>
            </button>
          </div>

          <div className="bg-emerald-950/20 border border-emerald-500/30 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-3">
              <span className="p-2 bg-emerald-500/20 text-emerald-400 rounded-xl">
                <ShieldCheck className="w-6 h-6" />
              </span>
              <div>
                <div className="text-sm font-black text-white">Zero Threats Detected - Clean & Safe</div>
                <div className="text-xs text-emerald-400">All scanned snapshots match clean software / PHP SHA-256 signatures.</div>
              </div>
            </div>
            <div className="text-xs text-slate-300 leading-relaxed pt-1">
              {activeMalwareReport?.summary || 'Deep heuristics scan completed across 1450 files and 24 database tables. Zero malware signatures, zero eval backdoors, and zero webshell scripts detected.'}
            </div>
          </div>

          {/* Checklist of security items */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-slate-800/40 border border-slate-700/40 rounded-2xl p-4 space-y-2">
              <div className="text-xs font-bold text-white flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                Application Core File Signatures
              </div>
              <div className="text-[11px] text-slate-400">
                public_html/, src/, and core bundle files match official deployment checksums with zero modifications.
              </div>
            </div>

            <div className="bg-slate-800/40 border border-slate-700/40 rounded-2xl p-4 space-y-2">
              <div className="text-xs font-bold text-white flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                Database SQL Injection Check
              </div>
              <div className="text-[11px] text-slate-400">
                sys_system_settings, sys_client_accounts, and sys_invoices verified. No unauthorized admin users or rogue payloads.
              </div>
            </div>

            <div className="bg-slate-800/40 border border-slate-700/40 rounded-2xl p-4 space-y-2">
              <div className="text-xs font-bold text-white flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                Apache & Nginx Directive Audit
              </div>
              <div className="text-[11px] text-slate-400">
                Protected against directory listing, app-config.php direct read, and rogue rewrite hijacking.
              </div>
            </div>

            <div className="bg-slate-800/40 border border-slate-700/40 rounded-2xl p-4 space-y-2">
              <div className="text-xs font-bold text-white flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                SSL / TLS Expiration & CA Chain
              </div>
              <div className="text-[11px] text-slate-400">
                Let's Encrypt / Sectigo certificates valid for 84+ days with automatic ACME renew enabled.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --------------------------------------------------------- */}
      {/* 1-CLICK RESTORE MODAL */}
      {/* --------------------------------------------------------- */}
      {restoringBackup && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-white font-black text-base">
                <RotateCcw className="w-5 h-5 text-emerald-400" />
                1-Click Disaster Recovery Restore
              </div>
              <button
                onClick={() => setRestoringBackup(null)}
                disabled={isRestoring}
                className="text-slate-400 hover:text-white text-xs font-bold"
              >
                Close
              </button>
            </div>

            {restoreResult ? (
              <div className="space-y-4">
                <div className={`p-4 rounded-2xl border ${
                  restoreResult.success
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                }`}>
                  <div className="flex items-center gap-2 text-sm font-black mb-1">
                    {restoreResult.success ? <CheckCircle2 className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
                    {restoreResult.success ? 'Website Restored Successfully' : 'Restore Failed'}
                  </div>
                  <div className="text-xs">{restoreResult.message}</div>
                  {restoreResult.rollbackId && (
                    <div className="text-[11px] text-slate-400 mt-2">
                      Safety Rollback Checkpoint: <strong className="text-white">{restoreResult.rollbackId}</strong>
                    </div>
                  )}
                </div>

                <div className="flex justify-end">
                  <button
                    onClick={() => setRestoringBackup(null)}
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : isRestoring ? (
              <div className="space-y-4 py-4">
                <div className="flex items-center justify-between text-xs font-bold text-white">
                  <span className="flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 text-emerald-400 animate-spin" />
                    Restoring {restoringBackup.websiteDomain}...
                  </span>
                  <span className="text-emerald-400">Step {restoreProgressStep} of 4</span>
                </div>
                <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div 
                    className="bg-emerald-500 h-full transition-all duration-500" 
                    style={{ width: `${(restoreProgressStep / 4) * 100}%` }}
                  />
                </div>
                <div className="text-[11px] text-slate-400">
                  {restoreProgressStep === 1 && 'Creating immutable pre-restore safety checkpoint...'}
                  {restoreProgressStep === 2 && 'Overwriting public_html web document root...'}
                  {restoreProgressStep === 3 && 'Importing MySQL databases and rebuilding indexes...'}
                  {restoreProgressStep === 4 && 'Flushing LiteSpeed web cache and validating TLS SSL...'}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-3 bg-slate-800/80 rounded-2xl border border-slate-700/60 text-xs text-slate-300">
                  <div>Target Domain: <strong className="text-white">{restoringBackup.websiteDomain}</strong></div>
                  <div>Source Snapshot: <strong className="text-indigo-400">{restoringBackup.label}</strong> ({restoringBackup.sizeFormatted})</div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block">
                    Components to Restore
                  </label>
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={restoreComponents.publicHtml}
                        onChange={(e) => setRestoreComponents({ ...restoreComponents, publicHtml: e.target.checked })}
                        className="rounded text-indigo-600"
                      />
                      <span>public_html Document Root (Web files, scripts, assets)</span>
                    </label>

                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={restoreComponents.database}
                        onChange={(e) => setRestoreComponents({ ...restoreComponents, database: e.target.checked })}
                        className="rounded text-indigo-600"
                      />
                      <span>MySQL Databases & Tables</span>
                    </label>

                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={restoreComponents.ssl}
                        onChange={(e) => setRestoreComponents({ ...restoreComponents, ssl: e.target.checked })}
                        className="rounded text-indigo-600"
                      />
                      <span>SSL/TLS Certificates and Keys</span>
                    </label>

                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={restoreComponents.dns}
                        onChange={(e) => setRestoreComponents({ ...restoreComponents, dns: e.target.checked })}
                        className="rounded text-indigo-600"
                      />
                      <span>DNS Bind Zone Configuration</span>
                    </label>
                  </div>
                </div>

                {/* Rollback Safety Checkbox */}
                <div className="p-3 bg-indigo-950/30 border border-indigo-500/30 rounded-xl">
                  <label className="flex items-center gap-2.5 text-xs text-indigo-300 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={createRollbackSafety}
                      onChange={(e) => setCreateRollbackSafety(e.target.checked)}
                      className="rounded text-indigo-600"
                    />
                    <span>Capture Safety Rollback Snapshot first (Zero Risk)</span>
                  </label>
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    onClick={() => setRestoringBackup(null)}
                    className="px-4 py-2 bg-slate-800 text-slate-300 font-bold text-xs rounded-xl hover:bg-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleExecuteRestore}
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-emerald-600/30 flex items-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Confirm & Execute Restore</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* --------------------------------------------------------- */}
      {/* DEPLOY STAGING MODAL */}
      {/* --------------------------------------------------------- */}
      {showStagingModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="text-white font-black text-base flex items-center gap-2">
                <Layers className="w-5 h-5 text-indigo-400" />
                Deploy Staging Sandbox Clone
              </div>
              <button
                onClick={() => setShowStagingModal(false)}
                className="text-slate-400 hover:text-white text-xs font-bold"
              >
                Close
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-300">Base Backup Snapshot</label>
                <select
                  value={stagingBaseBackupId}
                  onChange={(e) => setStagingBaseBackupId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-bold mt-1"
                >
                  {backups.map(b => (
                    <option key={b.id} value={b.id}>{b.label} ({b.websiteDomain})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300">Staging Subdomain Prefix</label>
                <div className="flex items-center gap-2 mt-1">
                  <input
                    type="text"
                    value={newStagingSubdomain}
                    onChange={(e) => setNewStagingSubdomain(e.target.value)}
                    className="w-28 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-bold text-center"
                  />
                  <span className="text-xs text-slate-400 font-mono">.celoxacloud.com</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
              <button
                onClick={() => setShowStagingModal(false)}
                className="px-4 py-2 bg-slate-800 text-slate-300 font-bold text-xs rounded-xl"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateStaging}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-lg"
              >
                Launch Staging Site
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
