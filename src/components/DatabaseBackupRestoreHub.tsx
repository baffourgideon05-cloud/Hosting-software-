import React, { useState, useEffect, useRef } from 'react';
import { 
  Database, 
  Download, 
  Upload, 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle, 
  ShieldCheck, 
  FileJson, 
  FileText, 
  RotateCcw, 
  Trash2, 
  Play, 
  Check, 
  Copy, 
  Layers, 
  Clock, 
  Activity, 
  Sliders, 
  HardDrive, 
  Table, 
  Search, 
  ChevronRight, 
  Sparkles, 
  Info, 
  Lock, 
  Terminal, 
  X,
  FileCode,
  ArrowRight,
  ShieldAlert,
  Archive,
  Save,
  CheckCircle,
  Calendar,
  Settings,
  ChevronDown,
  Eye,
  SlidersHorizontal,
  Zap,
  Filter,
  CheckSquare,
  Square
} from 'lucide-react';
import { 
  databaseBackupService, 
  DatabaseSnapshot, 
  ValidationReport, 
  IntegrityCheckResult,
  AutoBackupScheduleConfig,
  QueryExecutionResult,
  formatBytes
} from '../services/databaseBackupService';
import { systemDatabase, SystemDatabaseState } from '../services/systemDatabase';
import { PortableDatabaseLifecyclePanel } from './PortableDatabaseLifecyclePanel';

interface DatabaseBackupRestoreHubProps {
  onClose?: () => void;
  isModal?: boolean;
}

export const DatabaseBackupRestoreHub: React.FC<DatabaseBackupRestoreHubProps> = ({
  onClose,
  isModal = false,
}) => {
  const [activeTab, setActiveTab] = useState<'portable' | 'backup' | 'restore' | 'snapshots' | 'tables' | 'query' | 'integrity'>('portable');
  const [dbState, setDbState] = useState(systemDatabase.getState());
  const [snapshots, setSnapshots] = useState<DatabaseSnapshot[]>(databaseBackupService.getSnapshots());
  
  // Backup Tab State
  const [backupFormat, setBackupFormat] = useState<'json' | 'sql' | 'csv'>('json');
  const [selectedCsvTable, setSelectedCsvTable] = useState<keyof SystemDatabaseState>('users');
  const [selectedBackupModules, setSelectedBackupModules] = useState<string[]>([
    'users', 'hostingPackages', 'tlds', 'domainOwnership', 'paymentSubmissions', 
    'supportTickets', 'serverClusterNodes', 'auditLogs', 'settings'
  ]);
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccessMessage, setExportSuccessMessage] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Auto-schedule Configuration
  const [scheduleConfig, setScheduleConfig] = useState<AutoBackupScheduleConfig>(databaseBackupService.getScheduleConfig());
  const [showScheduleModal, setShowScheduleModal] = useState(false);

  // Restore Tab State
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [rawRestoreText, setRawRestoreText] = useState<string>('');
  const [validationReport, setValidationReport] = useState<ValidationReport | null>(null);
  const [restoreMode, setRestoreMode] = useState<'full_replace' | 'merge_upsert' | 'selective'>('full_replace');
  const [selectedRestoreTables, setSelectedRestoreTables] = useState<string[]>([
    'users', 'hostingPackages', 'hostingPlans', 'tlds', 'domainOwnership', 
    'paymentSubmissions', 'supportTickets', 'settings', 'serverClusterNodes'
  ]);
  const [createSafetySnapshot, setCreateSafetySnapshot] = useState(true);
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreSuccessMessage, setRestoreSuccessMessage] = useState<string | null>(null);
  const [lastSafetySnapshotId, setLastSafetySnapshotId] = useState<string | null>(null);
  const [restoreErrorMessage, setRestoreErrorMessage] = useState<string | null>(null);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);

  // Snapshot State
  const [newSnapshotName, setNewSnapshotName] = useState('');
  const [newSnapshotDesc, setNewSnapshotDesc] = useState('');
  const [snapshotLoadingId, setSnapshotLoadingId] = useState<string | null>(null);
  const [selectedDiffSnapshot, setSelectedDiffSnapshot] = useState<DatabaseSnapshot | null>(null);

  // Live Table Explorer State
  const [selectedTable, setSelectedTable] = useState<string>('users');
  const [tableSearchTerm, setTableSearchTerm] = useState('');
  const [inspectRowData, setInspectRowData] = useState<any | null>(null);

  // SQL / Query Console State
  const [sqlQueryInput, setSqlQueryInput] = useState('SELECT * FROM users LIMIT 10');
  const [queryResult, setQueryResult] = useState<QueryExecutionResult | null>(null);
  const [isExecutingQuery, setIsExecutingQuery] = useState(false);

  // Integrity & Maintenance State
  const [integrityResult, setIntegrityResult] = useState<IntegrityCheckResult | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [isVacuuming, setIsVacuuming] = useState(false);
  const [repairSuccessMsg, setRepairSuccessMsg] = useState<string | null>(null);
  const [hubNotice, setHubNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmEmergencyRollback, setConfirmEmergencyRollback] = useState(false);
  const [pendingRestoreSnapId, setPendingRestoreSnapId] = useState<string | null>(null);
  const [pendingDeleteSnapId, setPendingDeleteSnapId] = useState<string | null>(null);

  const showHubNotice = (type: 'success' | 'error', text: string) => {
    setHubNotice({ type, text });
    setTimeout(() => setHubNotice((prev) => (prev?.text === text ? null : prev)), 5000);
  };

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Refresh local state when systemDatabase changes
  useEffect(() => {
    const unsub = systemDatabase.subscribe((state) => {
      setDbState(state);
      setSnapshots(databaseBackupService.getSnapshots());
    });
    // Run initial integrity check
    setIntegrityResult(databaseBackupService.runRelationalIntegrityCheck());
    return () => unsub();
  }, []);

  // Handle Drag and Drop
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processSelectedFile(e.dataTransfer.files[0]);
    }
  };

  const processSelectedFile = (file: File) => {
    setUploadedFile(file);
    setRestoreSuccessMessage(null);
    setRestoreErrorMessage(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      setRawRestoreText(content);
      const report = databaseBackupService.validateBackupPayload(content);
      setValidationReport(report);
    };
    reader.onerror = () => {
      setRestoreErrorMessage('Failed to read uploaded database file.');
    };
    reader.readAsText(file);
  };

  // Handle Manual File Input Change
  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processSelectedFile(e.target.files[0]);
    }
  };

  // Handle Raw Text Change
  const handleRawTextChange = (text: string) => {
    setRawRestoreText(text);
    setRestoreSuccessMessage(null);
    setRestoreErrorMessage(null);
    if (text.trim().length > 10) {
      const report = databaseBackupService.validateBackupPayload(text);
      setValidationReport(report);
    } else {
      setValidationReport(null);
    }
  };

  // Download Backup
  const handleDownloadBackup = (format: 'json' | 'sql' | 'csv') => {
    setIsExporting(true);
    setExportSuccessMessage(null);
    try {
      if (format === 'json') {
        const backup = databaseBackupService.generateFullJsonBackup('Admin Backup Studio', selectedBackupModules);
        const jsonStr = JSON.stringify(backup, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `celoxa-database-backup-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        setExportSuccessMessage(`Downloaded full JSON database backup (${formatBytes(blob.size)}).`);
      } else if (format === 'sql') {
        const sqlStr = databaseBackupService.generatePostgresSqlDump();
        const blob = new Blob([sqlStr], { type: 'application/sql' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `celoxa-postgres-dump-${new Date().toISOString().slice(0, 10)}.sql`;
        a.click();
        URL.revokeObjectURL(url);
        setExportSuccessMessage(`Downloaded PostgreSQL compatible SQL dump (${formatBytes(blob.size)}).`);
      } else if (format === 'csv') {
        const csvStr = databaseBackupService.generateTableCsv(selectedCsvTable);
        const blob = new Blob([csvStr], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `celoxa-table-${selectedCsvTable}-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        setExportSuccessMessage(`Downloaded CSV table dump for [${selectedCsvTable}].`);
      }
    } catch (e: any) {
      console.error(e);
      showHubNotice('error', 'Error generating backup: ' + e.message);
    } finally {
      setIsExporting(false);
    }
  };

  // Execute Restore
  const handleExecuteRestore = () => {
    if (!validationReport?.canRestore) return;
    setIsRestoring(true);
    setRestoreErrorMessage(null);
    setRestoreSuccessMessage(null);

    try {
      const result = databaseBackupService.executeRestore(rawRestoreText, {
        mode: restoreMode,
        selectedTables: restoreMode === 'selective' ? selectedRestoreTables : undefined,
        createSafetySnapshot: createSafetySnapshot,
        actorEmail: 'Super Administrator',
      });

      setRestoreSuccessMessage(result.message);
      if (result.snapshotId) {
        setLastSafetySnapshotId(result.snapshotId);
      }
      setConfirmModalOpen(false);
      setSnapshots(databaseBackupService.getSnapshots());
      setIntegrityResult(databaseBackupService.runRelationalIntegrityCheck());
    } catch (e: any) {
      setRestoreErrorMessage(e.message || 'Restoration failed.');
    } finally {
      setIsRestoring(false);
    }
  };

  // Rollback to last safety snapshot
  const handleEmergencyRollback = () => {
    if (!lastSafetySnapshotId) return;
    if (!confirmEmergencyRollback) {
      setConfirmEmergencyRollback(true);
      setTimeout(() => setConfirmEmergencyRollback(false), 5000);
      return;
    }
    setConfirmEmergencyRollback(false);

    try {
      databaseBackupService.restoreSnapshotById(lastSafetySnapshotId);
      setRestoreSuccessMessage('Emergency rollback completed! Database returned to pre-restore state.');
      setLastSafetySnapshotId(null);
      setSnapshots(databaseBackupService.getSnapshots());
    } catch (e: any) {
      showHubNotice('error', 'Rollback failed: ' + e.message);
    }
  };

  // Create Manual Snapshot
  const handleCreateSnapshot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSnapshotName.trim()) return;

    databaseBackupService.createSafetySnapshot(
      newSnapshotName.trim(),
      newSnapshotDesc.trim() || 'Manual administrator snapshot checkpoint',
      'manual'
    );
    setSnapshots(databaseBackupService.getSnapshots());
    setNewSnapshotName('');
    setNewSnapshotDesc('');
    showHubNotice('success', 'Point-in-time snapshot created.');
  };

  // Restore Snapshot
  const handleRestoreSnapshot = (id: string) => {
    if (pendingRestoreSnapId !== id) {
      setPendingRestoreSnapId(id);
      setTimeout(() => setPendingRestoreSnapId((p) => (p === id ? null : p)), 5000);
      return;
    }
    setPendingRestoreSnapId(null);
    setSnapshotLoadingId(id);
    try {
      databaseBackupService.restoreSnapshotById(id);
      setSnapshots(databaseBackupService.getSnapshots());
      setIntegrityResult(databaseBackupService.runRelationalIntegrityCheck());
      showHubNotice('success', 'Snapshot restored successfully!');
    } catch (e: any) {
      showHubNotice('error', 'Failed to restore snapshot: ' + e.message);
    } finally {
      setSnapshotLoadingId(null);
    }
  };

  // Delete Snapshot
  const handleDeleteSnapshot = (id: string) => {
    if (pendingDeleteSnapId !== id) {
      setPendingDeleteSnapId(id);
      setTimeout(() => setPendingDeleteSnapId((p) => (p === id ? null : p)), 5000);
      return;
    }
    setPendingDeleteSnapId(null);
    databaseBackupService.deleteSnapshot(id);
    setSnapshots(databaseBackupService.getSnapshots());
    showHubNotice('success', 'Snapshot permanently deleted.');
  };

  // Run Integrity Scan
  const handleRunIntegrityScan = () => {
    setIsScanning(true);
    setRepairSuccessMsg(null);
    setTimeout(() => {
      const res = databaseBackupService.runRelationalIntegrityCheck();
      setIntegrityResult(res);
      setIsScanning(false);
    }, 400);
  };

  // Auto Repair Database
  const handleAutoRepair = () => {
    const res = databaseBackupService.autoRepairIntegrityIssues();
    setRepairSuccessMsg(res.message);
    setIntegrityResult(databaseBackupService.runRelationalIntegrityCheck());
  };

  // Vacuum & Compact
  const handleVacuum = () => {
    setIsVacuuming(true);
    setTimeout(() => {
      const res = databaseBackupService.vacuumAndCompactDatabase();
      showHubNotice('success', res.message);
      setIsVacuuming(false);
    }, 500);
  };

  // Execute SQL Query
  const handleRunQuery = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!sqlQueryInput.trim()) return;
    setIsExecutingQuery(true);
    setTimeout(() => {
      const res = databaseBackupService.executeDatabaseQuery(sqlQueryInput);
      setQueryResult(res);
      setIsExecutingQuery(false);
    }, 150);
  };

  // Compute table statistics
  const totalDatabaseRecords = Object.keys(dbState).reduce((acc, key) => {
    const val = (dbState as any)[key];
    return acc + (Array.isArray(val) ? val.length : val ? 1 : 0);
  }, 0);

  const approxDataSize = new Blob([JSON.stringify(dbState)]).size;

  const tableNames = Object.keys(dbState).filter(
    k => Array.isArray((dbState as any)[k]) && k !== 'currentUser'
  );

  return (
    <div className={`bg-slate-950 text-slate-100 rounded-3xl border border-slate-800 shadow-2xl overflow-hidden ${isModal ? 'max-w-6xl w-full mx-auto my-6' : 'w-full'}`}>
      {/* HEADER */}
      <div className="p-6 border-b border-slate-800/80 bg-slate-900/60 backdrop-blur flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-gradient-to-br from-indigo-600 to-violet-700 rounded-2xl shadow-lg shadow-indigo-600/30 text-white">
            <Database className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-black text-white tracking-tight">Database Control, Backup & Disaster Recovery</h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                Enterprise v2.5
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Resilient zero-data-loss snapshots, PostgreSQL dumps, relational integrity scanner, and auto-rollback disaster recovery.
            </p>
          </div>
        </div>

        {/* Global DB Stats Badges */}
        <div className="flex items-center gap-3 flex-wrap text-xs font-mono">
          <div className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 flex items-center gap-2">
            <Layers className="w-3.5 h-3.5 text-indigo-400" />
            <span>{totalDatabaseRecords} Total Records</span>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 flex items-center gap-2">
            <HardDrive className="w-3.5 h-3.5 text-indigo-400" />
            <span>{formatBytes(approxDataSize)}</span>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-all"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {hubNotice && (
        <div className={`mx-6 mt-4 p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between ${
          hubNotice.type === 'success'
            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
            : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
        }`}>
          <div className="flex items-center gap-2">
            {hubNotice.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
            <span>{hubNotice.text}</span>
          </div>
          <button onClick={() => setHubNotice(null)} className="px-2 hover:text-white">✕</button>
        </div>
      )}

      {/* NAVIGATION TABS */}
      <div className="flex items-center gap-2 px-6 pt-4 border-b border-slate-800/80 bg-slate-950 overflow-x-auto">
        <button
          onClick={() => setActiveTab('portable')}
          className={`pb-3 px-3 text-xs font-extrabold flex items-center gap-2 border-b-2 transition-all shrink-0 ${
            activeTab === 'portable'
              ? 'border-emerald-500 text-emerald-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Database className="w-4 h-4" />
          Portable Sync, Restore &amp; Wipe
        </button>

        <button
          onClick={() => setActiveTab('backup')}
          className={`pb-3 px-3 text-xs font-extrabold flex items-center gap-2 border-b-2 transition-all shrink-0 ${
            activeTab === 'backup'
              ? 'border-indigo-500 text-indigo-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Download className="w-4 h-4" />
          Export & Backup Studio
        </button>

        <button
          onClick={() => setActiveTab('restore')}
          className={`pb-3 px-3 text-xs font-extrabold flex items-center gap-2 border-b-2 transition-all shrink-0 ${
            activeTab === 'restore'
              ? 'border-indigo-500 text-indigo-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Upload className="w-4 h-4" />
          Disaster Recovery & Restore
        </button>

        <button
          onClick={() => setActiveTab('snapshots')}
          className={`pb-3 px-3 text-xs font-extrabold flex items-center gap-2 border-b-2 transition-all shrink-0 ${
            activeTab === 'snapshots'
              ? 'border-indigo-500 text-indigo-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Clock className="w-4 h-4" />
          Point-in-Time Snapshots ({snapshots.length})
        </button>

        <button
          onClick={() => setActiveTab('tables')}
          className={`pb-3 px-3 text-xs font-extrabold flex items-center gap-2 border-b-2 transition-all shrink-0 ${
            activeTab === 'tables'
              ? 'border-indigo-500 text-indigo-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Table className="w-4 h-4" />
          Table Explorer ({tableNames.length})
        </button>

        <button
          onClick={() => setActiveTab('query')}
          className={`pb-3 px-3 text-xs font-extrabold flex items-center gap-2 border-b-2 transition-all shrink-0 ${
            activeTab === 'query'
              ? 'border-indigo-500 text-indigo-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Terminal className="w-4 h-4" />
          Interactive SQL Console
        </button>

        <button
          onClick={() => setActiveTab('integrity')}
          className={`pb-3 px-3 text-xs font-extrabold flex items-center gap-2 border-b-2 transition-all shrink-0 ${
            activeTab === 'integrity'
              ? 'border-indigo-500 text-indigo-400'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          Integrity & Self-Healing ({integrityResult?.score || 100}%)
        </button>
      </div>

      {/* CONTENT AREA */}
      <div className="p-6 space-y-6">

        {/* TAB 0: PORTABLE CROSS-SITE SYNC, EXPORT, RESTORE & WIPE */}
        {activeTab === 'portable' && (
          <PortableDatabaseLifecyclePanel
            onStateChanged={() => {
              setDbState(systemDatabase.getState());
              setSnapshots(databaseBackupService.getSnapshots());
            }}
          />
        )}

        {/* TAB 1: EXPORT & BACKUP STUDIO */}
        {activeTab === 'backup' && (
          <div className="space-y-6 animate-in fade-in">
            {exportSuccessMessage && (
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{exportSuccessMessage}</span>
                </div>
                <button onClick={() => setExportSuccessMessage(null)} className="text-slate-400 hover:text-white">✕</button>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left 2 Cols: Formats & Modules */}
              <div className="lg:col-span-2 space-y-6">
                {/* Format Selection Card */}
                <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl space-y-4">
                  <h3 className="text-sm font-black text-white flex items-center gap-2">
                    <FileJson className="w-4 h-4 text-indigo-400" />
                    1. Select Backup Format
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div
                      onClick={() => setBackupFormat('json')}
                      className={`p-4 rounded-2xl border cursor-pointer transition-all space-y-2 ${
                        backupFormat === 'json'
                          ? 'bg-indigo-950/40 border-indigo-500 ring-1 ring-indigo-500'
                          : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <FileJson className="w-5 h-5 text-indigo-400" />
                        <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400 font-mono">Recommended</span>
                      </div>
                      <h4 className="font-extrabold text-white text-xs">JSON System State</h4>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        Complete raw structured snapshot with SHA-256 integrity checksum for fast zero-loss restoration.
                      </p>
                    </div>

                    <div
                      onClick={() => setBackupFormat('sql')}
                      className={`p-4 rounded-2xl border cursor-pointer transition-all space-y-2 ${
                        backupFormat === 'sql'
                          ? 'bg-indigo-950/40 border-indigo-500 ring-1 ring-indigo-500'
                          : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <FileCode className="w-5 h-5 text-indigo-400" />
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">PostgreSQL</span>
                      </div>
                      <h4 className="font-extrabold text-white text-xs">PostgreSQL SQL Dump</h4>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        DDL schemas, constraints, and INSERT statements ready for Cloud SQL, Netlify Postgres, or Neon.
                      </p>
                    </div>

                    <div
                      onClick={() => setBackupFormat('csv')}
                      className={`p-4 rounded-2xl border cursor-pointer transition-all space-y-2 ${
                        backupFormat === 'csv'
                          ? 'bg-indigo-950/40 border-indigo-500 ring-1 ring-indigo-500'
                          : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <Table className="w-5 h-5 text-indigo-400" />
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">Spreadsheet</span>
                      </div>
                      <h4 className="font-extrabold text-white text-xs">CSV Table Export</h4>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        Export specific tables in comma-separated value format for Excel, Sheets, or reporting.
                      </p>
                    </div>
                  </div>

                  {backupFormat === 'csv' && (
                    <div className="pt-2 border-t border-slate-800 flex items-center gap-3">
                      <span className="text-xs text-slate-400 font-bold">Select Table to Export:</span>
                      <select
                        value={selectedCsvTable}
                        onChange={(e) => setSelectedCsvTable(e.target.value as any)}
                        className="p-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-indigo-500"
                      >
                        {tableNames.map(t => (
                          <option key={t} value={t}>{t} ({(dbState as any)[t]?.length || 0} records)</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {/* Module Scope Checkboxes */}
                {backupFormat !== 'csv' && (
                  <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-black text-white flex items-center gap-2">
                        <Layers className="w-4 h-4 text-indigo-400" />
                        2. Scope & Collections
                      </h3>
                      <button
                        onClick={() => {
                          if (selectedBackupModules.length === tableNames.length) {
                            setSelectedBackupModules([]);
                          } else {
                            setSelectedBackupModules([...tableNames, 'settings']);
                          }
                        }}
                        className="text-xs text-indigo-400 hover:text-indigo-300 font-bold"
                      >
                        {selectedBackupModules.length === tableNames.length ? 'Deselect All' : 'Select All Collections'}
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {tableNames.map((tbl) => {
                        const count = (dbState as any)[tbl]?.length || 0;
                        const isChecked = selectedBackupModules.includes(tbl);
                        return (
                          <label
                            key={tbl}
                            className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer text-xs transition-all ${
                              isChecked
                                ? 'bg-indigo-950/20 border-indigo-500/50 text-white'
                                : 'bg-slate-950 border-slate-800/80 text-slate-400 hover:text-slate-300'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedBackupModules([...selectedBackupModules, tbl]);
                                  } else {
                                    setSelectedBackupModules(selectedBackupModules.filter(m => m !== tbl));
                                  }
                                }}
                                className="accent-indigo-500 rounded"
                              />
                              <span className="font-bold">{tbl}</span>
                            </div>
                            <span className="font-mono text-[10px] text-slate-500">{count}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Trigger Export Button */}
                <div className="flex justify-end gap-3">
                  <button
                    onClick={() => handleDownloadBackup(backupFormat)}
                    disabled={isExporting}
                    className="px-6 py-3.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-black text-xs rounded-2xl shadow-xl shadow-indigo-600/25 flex items-center gap-2.5 transition-all disabled:opacity-50"
                  >
                    {isExporting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                    <span>Download {backupFormat.toUpperCase()} Backup Package</span>
                  </button>
                </div>
              </div>

              {/* Right Col: Automated Scheduling & Policies */}
              <div className="space-y-6">
                <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-black text-white flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-indigo-400" />
                      Automated Backup Policy
                    </h3>
                    <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 text-[10px] font-black rounded-md">
                      ACTIVE
                    </span>
                  </div>

                  <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800 space-y-2 text-xs">
                    <div className="flex items-center justify-between text-slate-400">
                      <span>Frequency:</span>
                      <strong className="text-white capitalize">{scheduleConfig.frequency} (Automated)</strong>
                    </div>
                    <div className="flex items-center justify-between text-slate-400">
                      <span>Retention:</span>
                      <strong className="text-white">Keep last {scheduleConfig.retentionCount} snapshots</strong>
                    </div>
                    <div className="flex items-center justify-between text-slate-400">
                      <span>Target Mirror:</span>
                      <strong className="text-white">Cloud Storage + Local Vault</strong>
                    </div>
                    <div className="flex items-center justify-between text-slate-400">
                      <span>Encryption:</span>
                      <strong className="text-emerald-400 flex items-center gap-1">
                        <Lock className="w-3 h-3" /> SHA-256 HMAC
                      </strong>
                    </div>
                  </div>

                  <button
                    onClick={() => setShowScheduleModal(true)}
                    className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all"
                  >
                    <Settings className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Configure Backup Schedule</span>
                  </button>
                </div>

                {/* Quick Snapshot Action Card */}
                <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl space-y-4">
                  <h3 className="text-sm font-black text-white flex items-center gap-2">
                    <Zap className="w-4 h-4 text-amber-400" />
                    Instant Safety Snapshot
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Create an immediate restore checkpoint before updating hosting plans, pricing, or running batch operations.
                  </p>
                  <button
                    onClick={() => {
                      const name = `Manual Checkpoint (${new Date().toLocaleTimeString()})`;
                      databaseBackupService.createSafetySnapshot(name, 'Quick administrator safety checkpoint', 'manual');
                      setSnapshots(databaseBackupService.getSnapshots());
                      showHubNotice('success', 'Snapshot created successfully!');
                    }}
                    className="w-full py-2.5 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-amber-600/20 transition-all"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Create 1-Click Snapshot</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: DISASTER RECOVERY & RESTORE */}
        {activeTab === 'restore' && (
          <div className="space-y-6 animate-in fade-in">
            {/* Status alerts */}
            {restoreSuccessMessage && (
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{restoreSuccessMessage}</span>
                </div>
                {lastSafetySnapshotId && (
                  <button
                    onClick={handleEmergencyRollback}
                    className={`px-3 py-1 text-white text-[11px] font-black rounded-lg shadow flex items-center gap-1.5 ${
                      confirmEmergencyRollback ? 'bg-rose-600 hover:bg-rose-500' : 'bg-amber-600 hover:bg-amber-500'
                    }`}
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{confirmEmergencyRollback ? 'Confirm Rollback?' : 'Emergency Rollback'}</span>
                  </button>
                )}
              </div>
            )}

            {restoreErrorMessage && (
              <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-bold flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  <span>{restoreErrorMessage}</span>
                </div>
                <button onClick={() => setRestoreErrorMessage(null)} className="text-slate-400 hover:text-white">✕</button>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left 2 Cols: Upload and Pre-Flight Validation */}
              <div className="lg:col-span-2 space-y-6">
                {/* Drag and Drop Box */}
                <div
                  onDragOver={handleDragOver}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className="p-8 border-2 border-dashed border-slate-800 hover:border-indigo-500/70 bg-slate-900/50 hover:bg-slate-900 rounded-3xl cursor-pointer text-center space-y-3 transition-all group"
                >
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileInputChange}
                    accept=".json,.sql,.txt"
                    className="hidden"
                  />
                  <div className="w-12 h-12 mx-auto bg-indigo-500/10 text-indigo-400 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Upload className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-sm font-extrabold text-white">
                      {uploadedFile ? uploadedFile.name : 'Upload Backup File (.json)'}
                    </h4>
                    <p className="text-xs text-slate-400 mt-1">
                      Drag & drop your verified database export file here, or click to browse.
                    </p>
                  </div>
                </div>

                {/* Raw JSON String Alternative Input */}
                <div className="bg-slate-900 border border-slate-800 p-5 rounded-3xl space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-extrabold text-slate-300 flex items-center gap-2">
                      <FileCode className="w-4 h-4 text-indigo-400" />
                      Or Paste Raw Database JSON String
                    </h4>
                    {rawRestoreText && (
                      <button
                        onClick={() => handleRawTextChange('')}
                        className="text-[11px] text-slate-500 hover:text-rose-400"
                      >
                        Clear Text
                      </button>
                    )}
                  </div>
                  <textarea
                    value={rawRestoreText}
                    onChange={(e) => handleRawTextChange(e.target.value)}
                    placeholder="Paste database JSON payload here..."
                    rows={4}
                    className="w-full p-3.5 bg-slate-950 border border-slate-800 rounded-2xl text-xs font-mono text-slate-300 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Deep Pre-Flight Verification Card */}
                {validationReport && (
                  <div className={`p-6 rounded-3xl border space-y-4 ${
                    validationReport.isValid
                      ? 'bg-emerald-950/20 border-emerald-500/40 text-slate-200'
                      : 'bg-rose-950/20 border-rose-500/40 text-slate-200'
                  }`}>
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
                      <div className="flex items-center gap-2.5">
                        {validationReport.isValid ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                        ) : (
                          <AlertTriangle className="w-5 h-5 text-rose-400" />
                        )}
                        <div>
                          <h4 className="font-extrabold text-sm text-white">
                            {validationReport.isValid ? 'Pre-Flight Validation Succeeded' : 'Validation Errors Detected'}
                          </h4>
                          <span className="text-[11px] text-slate-400 font-mono">
                            Schema: {validationReport.schemaVersion} • Total Records: {validationReport.totalRecords}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 font-mono text-[11px]">
                        <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-300">
                          {validationReport.checksum.slice(0, 16)}...
                        </span>
                      </div>
                    </div>

                    {/* Table Counts Preview */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800">
                        <span className="text-slate-400 text-[10px] uppercase font-bold">Users:</span>
                        <p className="text-base font-black text-white">{validationReport.previewItems.usersCount}</p>
                      </div>
                      <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800">
                        <span className="text-slate-400 text-[10px] uppercase font-bold">Domains:</span>
                        <p className="text-base font-black text-white">{validationReport.previewItems.domainsCount}</p>
                      </div>
                      <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800">
                        <span className="text-slate-400 text-[10px] uppercase font-bold">Hosting Plans:</span>
                        <p className="text-base font-black text-white">{validationReport.previewItems.hostingCount}</p>
                      </div>
                      <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800">
                        <span className="text-slate-400 text-[10px] uppercase font-bold">Tickets:</span>
                        <p className="text-base font-black text-white">{validationReport.previewItems.ticketsCount}</p>
                      </div>
                    </div>

                    {/* Warnings & Errors */}
                    {validationReport.warnings.length > 0 && (
                      <div className="space-y-1 text-xs text-amber-300 bg-amber-950/30 p-3 rounded-xl border border-amber-800/40">
                        <div className="font-bold flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5" /> Warnings:
                        </div>
                        {validationReport.warnings.map((w, idx) => (
                          <p key={idx} className="text-[11px] leading-relaxed opacity-90">• {w}</p>
                        ))}
                      </div>
                    )}

                    {validationReport.errors.length > 0 && (
                      <div className="space-y-1 text-xs text-rose-300 bg-rose-950/30 p-3 rounded-xl border border-rose-800/40">
                        <div className="font-bold flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5" /> Fatal Errors:
                        </div>
                        {validationReport.errors.map((e, idx) => (
                          <p key={idx} className="text-[11px] leading-relaxed opacity-90">• {e}</p>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Right Col: Restore Mode & Trigger */}
              <div className="space-y-6">
                <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl space-y-4">
                  <h3 className="text-sm font-black text-white flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-indigo-400" />
                    Restore Execution Mode
                  </h3>

                  <div className="space-y-3">
                    <label
                      onClick={() => setRestoreMode('full_replace')}
                      className={`p-3.5 rounded-2xl border flex items-start gap-3 cursor-pointer text-xs transition-all ${
                        restoreMode === 'full_replace'
                          ? 'bg-indigo-950/40 border-indigo-500 ring-1 ring-indigo-500'
                          : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <input
                        type="radio"
                        name="restore_mode"
                        checked={restoreMode === 'full_replace'}
                        onChange={() => setRestoreMode('full_replace')}
                        className="mt-0.5 accent-indigo-500"
                      />
                      <div>
                        <strong className="text-white font-extrabold block">Full Clean Restore</strong>
                        <span className="text-[11px] text-slate-400 leading-relaxed">
                          Completely overwrites all tables with exact backup snapshot.
                        </span>
                      </div>
                    </label>

                    <label
                      onClick={() => setRestoreMode('merge_upsert')}
                      className={`p-3.5 rounded-2xl border flex items-start gap-3 cursor-pointer text-xs transition-all ${
                        restoreMode === 'merge_upsert'
                          ? 'bg-indigo-950/40 border-indigo-500 ring-1 ring-indigo-500'
                          : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <input
                        type="radio"
                        name="restore_mode"
                        checked={restoreMode === 'merge_upsert'}
                        onChange={() => setRestoreMode('merge_upsert')}
                        className="mt-0.5 accent-indigo-500"
                      />
                      <div>
                        <strong className="text-white font-extrabold block">Intelligent Merge & Upsert</strong>
                        <span className="text-[11px] text-slate-400 leading-relaxed">
                          Adds missing records and updates matching keys without wiping newer data.
                        </span>
                      </div>
                    </label>

                    <label
                      onClick={() => setRestoreMode('selective')}
                      className={`p-3.5 rounded-2xl border flex items-start gap-3 cursor-pointer text-xs transition-all ${
                        restoreMode === 'selective'
                          ? 'bg-indigo-950/40 border-indigo-500 ring-1 ring-indigo-500'
                          : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <input
                        type="radio"
                        name="restore_mode"
                        checked={restoreMode === 'selective'}
                        onChange={() => setRestoreMode('selective')}
                        className="mt-0.5 accent-indigo-500"
                      />
                      <div>
                        <strong className="text-white font-extrabold block">Granular Selective Tables</strong>
                        <span className="text-[11px] text-slate-400 leading-relaxed">
                          Restore only specifically checked collections.
                        </span>
                      </div>
                    </label>
                  </div>

                  {/* Safety Checkbox */}
                  <label className="p-3 bg-slate-950 rounded-xl border border-slate-800/80 flex items-center gap-2 text-xs font-bold text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={createSafetySnapshot}
                      onChange={(e) => setCreateSafetySnapshot(e.target.checked)}
                      className="accent-emerald-500 rounded"
                    />
                    <span>Create auto-rollback safety snapshot first</span>
                  </label>

                  <button
                    onClick={() => setConfirmModalOpen(true)}
                    disabled={!validationReport?.canRestore || isRestoring}
                    className="w-full py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs rounded-2xl shadow-xl shadow-emerald-600/25 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                  >
                    {isRestoring ? <RefreshCw className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
                    <span>Execute Database Restoration</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: POINT-IN-TIME SNAPSHOTS */}
        {activeTab === 'snapshots' && (
          <div className="space-y-6 animate-in fade-in">
            {/* Create Snapshot Form */}
            <form onSubmit={handleCreateSnapshot} className="p-5 bg-slate-900 border border-slate-800 rounded-3xl flex flex-wrap items-center justify-between gap-4">
              <div className="flex-1 min-w-[240px] space-y-1">
                <label className="text-xs font-bold text-slate-300">Create New Snapshot Checkpoint:</label>
                <input
                  type="text"
                  value={newSnapshotName}
                  onChange={(e) => setNewSnapshotName(e.target.value)}
                  placeholder="e.g. Pre-Deployment v3.0, Pricing Refresh..."
                  className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex-1 min-w-[240px] space-y-1">
                <label className="text-xs font-bold text-slate-300">Snapshot Description (Optional):</label>
                <input
                  type="text"
                  value={newSnapshotDesc}
                  onChange={(e) => setNewSnapshotDesc(e.target.value)}
                  placeholder="Reason for checkpoint creation..."
                  className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="pt-5">
                <button
                  type="submit"
                  disabled={!newSnapshotName.trim()}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow flex items-center gap-2 disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>Save Snapshot</span>
                </button>
              </div>
            </form>

            {/* Snapshots Table */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-sm">
              <div className="p-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between">
                <h3 className="text-xs font-black text-white uppercase tracking-wider font-mono">
                  Saved Point-in-Time Checkpoints ({snapshots.length})
                </h3>
              </div>

              <div className="divide-y divide-slate-800">
                {snapshots.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 text-xs">
                    No snapshots recorded yet. Click "Save Snapshot" above to create one.
                  </div>
                ) : (
                  snapshots.map((snap) => (
                    <div key={snap.id} className="p-4 hover:bg-slate-850 flex flex-wrap items-center justify-between gap-4 transition-colors">
                      <div className="space-y-1 min-w-[220px]">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-white text-xs">{snap.name}</span>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                            snap.type === 'pre_restore_safety'
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                              : snap.type === 'auto_scheduled'
                              ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                              : 'bg-slate-800 text-slate-300'
                          }`}>
                            {snap.type.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400">{snap.description}</p>
                        <div className="flex items-center gap-3 text-[10px] text-slate-500 font-mono pt-0.5">
                          <span>{new Date(snap.timestamp).toLocaleString()}</span>
                          <span>•</span>
                          <span>{snap.totalRecords} records</span>
                          <span>•</span>
                          <span>{snap.sizeFormatted}</span>
                          <span>•</span>
                          <span>{snap.checksum.slice(0, 14)}...</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setSelectedDiffSnapshot(snap)}
                          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all"
                        >
                          <Eye className="w-3.5 h-3.5 text-indigo-400" />
                          <span>Compare Diff</span>
                        </button>

                        <button
                          onClick={() => {
                            const jsonStr = JSON.stringify(snap.payload, null, 2);
                            const blob = new Blob([jsonStr], { type: 'application/json' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = `snapshot-${snap.id}.json`;
                            a.click();
                          }}
                          className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-xl transition-all"
                          title="Download Snapshot JSON"
                        >
                          <Download className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => handleRestoreSnapshot(snap.id)}
                          disabled={snapshotLoadingId === snap.id}
                          className={`px-3 py-1.5 text-white text-xs font-extrabold rounded-xl shadow flex items-center gap-1.5 transition-all disabled:opacity-50 ${
                            pendingRestoreSnapId === snap.id
                              ? 'bg-amber-600 hover:bg-amber-500'
                              : 'bg-emerald-600 hover:bg-emerald-500'
                          }`}
                        >
                          {snapshotLoadingId === snap.id ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <RotateCcw className="w-3.5 h-3.5" />
                          )}
                          <span>{pendingRestoreSnapId === snap.id ? 'Confirm?' : 'Rollback'}</span>
                        </button>

                        <button
                          onClick={() => handleDeleteSnapshot(snap.id)}
                          className={`p-1.5 rounded-xl font-bold text-xs transition-all ${
                            pendingDeleteSnapId === snap.id
                              ? 'bg-rose-600 text-white px-2.5'
                              : 'hover:bg-rose-500/20 text-slate-500 hover:text-rose-400'
                          }`}
                          title="Delete Snapshot"
                        >
                          {pendingDeleteSnapId === snap.id ? 'Confirm?' : <Trash2 className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: LIVE TABLE & SCHEMA CONTROL */}
        {activeTab === 'tables' && (
          <div className="space-y-6 animate-in fade-in">
            {/* Table Selector & Search */}
            <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-5 rounded-3xl">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-bold text-slate-400">Collection:</span>
                <select
                  value={selectedTable}
                  onChange={(e) => setSelectedTable(e.target.value)}
                  className="p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs font-bold text-white focus:outline-none focus:border-indigo-500"
                >
                  {tableNames.map(t => (
                    <option key={t} value={t}>{t} ({(dbState as any)[t]?.length || 0} rows)</option>
                  ))}
                </select>
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                <input
                  type="text"
                  value={tableSearchTerm}
                  onChange={(e) => setTableSearchTerm(e.target.value)}
                  placeholder="Filter table rows..."
                  className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleVacuum}
                  disabled={isVacuuming}
                  className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all"
                >
                  {isVacuuming ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <HardDrive className="w-3.5 h-3.5 text-indigo-400" />}
                  <span>Vacuum Storage</span>
                </button>
              </div>
            </div>

            {/* Table Row Viewer */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden">
              <div className="p-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between">
                <h4 className="text-xs font-black text-white font-mono uppercase tracking-wider">
                  Table [{selectedTable}] • Showing {((dbState as any)[selectedTable] || []).length} Records
                </h4>
              </div>

              <div className="max-h-[480px] overflow-auto">
                {(() => {
                  const rawList = (dbState as any)[selectedTable] || [];
                  const filtered = rawList.filter((item: any) => {
                    if (!tableSearchTerm) return true;
                    return JSON.stringify(item).toLowerCase().includes(tableSearchTerm.toLowerCase());
                  });

                  if (filtered.length === 0) {
                    return <div className="p-8 text-center text-slate-500 text-xs">No records match filter.</div>;
                  }

                  const firstRow = filtered[0];
                  const keys = Object.keys(firstRow).slice(0, 6);

                  return (
                    <table className="w-full text-left text-xs font-mono">
                      <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                        <tr>
                          {keys.map(k => (
                            <th key={k} className="p-3 font-bold">{k}</th>
                          ))}
                          <th className="p-3 font-bold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 text-slate-300">
                        {filtered.slice(0, 50).map((row: any, idx: number) => (
                          <tr key={idx} className="hover:bg-slate-800/40">
                            {keys.map(k => {
                              const val = row[k];
                              const strVal = typeof val === 'object' ? JSON.stringify(val).slice(0, 30) + '...' : String(val);
                              return (
                                <td key={k} className="p-3 truncate max-w-[200px]" title={String(val)}>
                                  {strVal}
                                </td>
                              );
                            })}
                            <td className="p-3 text-right">
                              <button
                                onClick={() => setInspectRowData(row)}
                                className="px-2 py-1 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white rounded text-[10px] font-bold transition-all"
                              >
                                View JSON
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  );
                })()}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: INTERACTIVE SQL CONSOLE */}
        {activeTab === 'query' && (
          <div className="space-y-6 animate-in fade-in">
            <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-indigo-400" />
                  SQL & Table Query Console
                </h3>

                {/* Preset queries */}
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-400 font-bold">Quick Presets:</span>
                  <button
                    onClick={() => setSqlQueryInput('SELECT * FROM users LIMIT 10')}
                    className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[11px]"
                  >
                    Users
                  </button>
                  <button
                    onClick={() => setSqlQueryInput("SELECT * FROM domain_ownership WHERE status = 'active' LIMIT 10")}
                    className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[11px]"
                  >
                    Active Domains
                  </button>
                  <button
                    onClick={() => setSqlQueryInput('SHOW TABLES')}
                    className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[11px]"
                  >
                    SHOW TABLES
                  </button>
                </div>
              </div>

              <form onSubmit={handleRunQuery} className="space-y-3">
                <textarea
                  value={sqlQueryInput}
                  onChange={(e) => setSqlQueryInput(e.target.value)}
                  rows={3}
                  className="w-full p-4 bg-slate-950 border border-slate-800 rounded-2xl text-xs font-mono text-emerald-400 focus:outline-none focus:border-indigo-500"
                  placeholder="Enter SQL statement: SELECT * FROM [table] WHERE [condition] LIMIT [n]"
                />

                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-500 font-mono">
                    Supported: SELECT [columns|*] FROM [table] [WHERE cond] [LIMIT n] • SHOW TABLES
                  </span>

                  <button
                    type="submit"
                    disabled={isExecutingQuery}
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow flex items-center gap-2 transition-all"
                  >
                    {isExecutingQuery ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                    <span>Execute Query</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Query Results */}
            {queryResult && (
              <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden space-y-4 p-5">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800 text-xs">
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                      queryResult.status === 'success' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                    }`}>
                      {queryResult.status}
                    </span>
                    <span className="text-slate-400 font-mono">
                      Returned {queryResult.rowCount} rows in {queryResult.executionTimeMs}ms
                    </span>
                  </div>

                  {queryResult.status === 'success' && queryResult.rows.length > 0 && (
                    <button
                      onClick={() => {
                        const jsonStr = JSON.stringify(queryResult.rows, null, 2);
                        const blob = new Blob([jsonStr], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `query-results-${Date.now()}.json`;
                        a.click();
                      }}
                      className="text-xs text-indigo-400 hover:text-white flex items-center gap-1 font-bold"
                    >
                      <Download className="w-3.5 h-3.5" /> Export JSON
                    </button>
                  )}
                </div>

                {queryResult.errorMessage ? (
                  <div className="p-4 bg-rose-950/30 border border-rose-800/40 rounded-2xl text-xs text-rose-300 font-mono">
                    {queryResult.errorMessage}
                  </div>
                ) : (
                  <div className="max-h-[380px] overflow-auto">
                    <table className="w-full text-left text-xs font-mono">
                      <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                        <tr>
                          {queryResult.columns.map(col => (
                            <th key={col} className="p-3 font-bold">{col}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 text-slate-300">
                        {queryResult.rows.map((row, idx) => (
                          <tr key={idx} className="hover:bg-slate-800/40">
                            {queryResult.columns.map(col => (
                              <td key={col} className="p-3 truncate max-w-[240px]">
                                {typeof row[col] === 'object' ? JSON.stringify(row[col]) : String(row[col])}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 6: INTEGRITY & SELF-HEALING */}
        {activeTab === 'integrity' && (
          <div className="space-y-6 animate-in fade-in">
            {repairSuccessMsg && (
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{repairSuccessMsg}</span>
                </div>
                <button onClick={() => setRepairSuccessMsg(null)} className="text-slate-400 hover:text-white">✕</button>
              </div>
            )}

            {/* Score & Health Card */}
            <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl flex flex-wrap items-center justify-between gap-6">
              <div className="flex items-center gap-5">
                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center font-black text-2xl shadow-xl ${
                  (integrityResult?.score || 100) >= 90
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                }`}>
                  {integrityResult?.score || 100}%
                </div>
                <div>
                  <h3 className="text-base font-black text-white">Relational Database Health Score</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {integrityResult?.passedChecks || 10} of {integrityResult?.totalChecks || 10} integrity assertions verified.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={handleRunIntegrityScan}
                  disabled={isScanning}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl flex items-center gap-2 transition-all"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                  <span>Re-Scan Database</span>
                </button>

                {(integrityResult?.issues.length || 0) > 0 && (
                  <button
                    onClick={handleAutoRepair}
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow flex items-center gap-2 transition-all"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Auto-Repair All Issues</span>
                  </button>
                )}
              </div>
            </div>

            {/* Issues Breakdown */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
              <h4 className="text-xs font-black text-white uppercase tracking-wider font-mono">
                Detected Anomalies & Constraints ({integrityResult?.issues.length || 0})
              </h4>

              {(!integrityResult?.issues || integrityResult.issues.length === 0) ? (
                <div className="p-8 text-center text-emerald-400 text-xs font-bold flex flex-col items-center gap-2">
                  <CheckCircle2 className="w-8 h-8" />
                  <span>All 10 database constraints and relational links are 100% healthy!</span>
                </div>
              ) : (
                <div className="space-y-3">
                  {integrityResult.issues.map((issue) => (
                    <div
                      key={issue.id}
                      className="p-4 bg-slate-950 rounded-2xl border border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                            issue.severity === 'critical'
                              ? 'bg-rose-500/20 text-rose-300'
                              : issue.severity === 'warning'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-blue-500/20 text-blue-300'
                          }`}>
                            {issue.severity}
                          </span>
                          <span className="font-mono text-indigo-400 font-bold">[{issue.table}]</span>
                        </div>
                        <p className="text-slate-300">{issue.description}</p>
                      </div>

                      {issue.repairAction && (
                        <span className="text-[11px] text-emerald-400 font-bold bg-emerald-950/40 px-3 py-1.5 rounded-xl border border-emerald-800/40">
                          Auto-Fix: {issue.repairAction}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* MODAL: CONFIRM RESTORE EXECUTION */}
      {confirmModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl text-xs">
            <div className="flex items-center gap-3 text-amber-400">
              <ShieldAlert className="w-7 h-7" />
              <div>
                <h3 className="text-base font-black text-white">Confirm Database Restore</h3>
                <span className="text-[11px] text-slate-400">Mode: {restoreMode.replace(/_/g, ' ')}</span>
              </div>
            </div>

            <p className="text-slate-300 leading-relaxed">
              This action will apply the verified backup state to the live system database. 
              {createSafetySnapshot && ' An automatic safety rollback checkpoint will be captured before modifications.'}
            </p>

            <div className="p-3.5 bg-slate-950 rounded-2xl border border-slate-800 space-y-1 font-mono text-[11px]">
              <div className="flex justify-between text-slate-400">
                <span>Total Records to apply:</span>
                <strong className="text-white">{validationReport?.totalRecords}</strong>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Checksum:</span>
                <strong className="text-emerald-400">{validationReport?.checksum.slice(0, 18)}...</strong>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => setConfirmModalOpen(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl"
              >
                Cancel
              </button>
              <button
                onClick={handleExecuteRestore}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-xl shadow-lg shadow-emerald-600/30"
              >
                Confirm & Restore
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: INSPECT ROW DATA JSON */}
      {inspectRowData && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-2xl w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-black text-white font-mono">Row Inspector [{selectedTable}]</h3>
              <button onClick={() => setInspectRowData(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <pre className="p-4 bg-slate-950 rounded-2xl border border-slate-800 max-h-[400px] overflow-auto text-xs font-mono text-emerald-400">
              {JSON.stringify(inspectRowData, null, 2)}
            </pre>
          </div>
        </div>
      )}

      {/* MODAL: SNAPSHOT DIFF VIEWER */}
      {selectedDiffSnapshot && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-2xl w-full p-6 space-y-4 shadow-2xl text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-black text-white">Snapshot Difference Analyzer</h3>
                <span className="text-[11px] text-slate-400">Comparing Current Database with [{selectedDiffSnapshot.name}]</span>
              </div>
              <button onClick={() => setSelectedDiffSnapshot(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <div className="max-h-[360px] overflow-auto space-y-2">
              {databaseBackupService.computeSnapshotDiff(selectedDiffSnapshot.id).tableDiffs.map((diff) => (
                <div key={diff.table} className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
                  <span className="font-bold text-white font-mono">{diff.table}</span>
                  <div className="flex items-center gap-4 text-[11px] font-mono">
                    <span className="text-slate-400">Current: {diff.currentCount}</span>
                    <span className="text-slate-400">Snapshot: {diff.snapshotCount}</span>
                    <span className={`font-black ${diff.delta > 0 ? 'text-emerald-400' : diff.delta < 0 ? 'text-rose-400' : 'text-slate-500'}`}>
                      {diff.delta > 0 ? `+${diff.delta}` : diff.delta}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSelectedDiffSnapshot(null)}
                className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl"
              >
                Close Diff
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CONFIGURE SCHEDULE */}
      {showScheduleModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-indigo-400" />
                Configure Automated Backup Policy
              </h3>
              <button onClick={() => setShowScheduleModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-slate-300 font-bold block mb-1">Frequency:</label>
                <select
                  value={scheduleConfig.frequency}
                  onChange={(e) => setScheduleConfig({ ...scheduleConfig, frequency: e.target.value as any })}
                  className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white font-bold"
                >
                  <option value="hourly">Hourly Automated Snapshots</option>
                  <option value="daily">Daily Cron Backup (02:00 UTC)</option>
                  <option value="weekly">Weekly Consolidated Backup</option>
                  <option value="monthly">Monthly Archive</option>
                </select>
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">Retention Count (Snapshots to Keep):</label>
                <input
                  type="number"
                  min={5}
                  max={50}
                  value={scheduleConfig.retentionCount}
                  onChange={(e) => setScheduleConfig({ ...scheduleConfig, retentionCount: parseInt(e.target.value, 10) || 10 })}
                  className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white font-bold"
                />
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">Storage Target:</label>
                <select
                  value={scheduleConfig.target}
                  onChange={(e) => setScheduleConfig({ ...scheduleConfig, target: e.target.value as any })}
                  className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white font-bold"
                >
                  <option value="all">Cloud Object Storage + Encrypted Local Vault</option>
                  <option value="cloud_mirror">Cloud Storage Mirror (S3 / GCS)</option>
                  <option value="local_storage">Local Encrypted Vault Only</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3">
              <button
                onClick={() => setShowScheduleModal(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  databaseBackupService.saveScheduleConfig(scheduleConfig);
                  setShowScheduleModal(false);
                  showHubNotice('success', 'Backup schedule policy saved!');
                }}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-black rounded-xl shadow-lg shadow-indigo-600/30"
              >
                Save Schedule Policy
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
