import React, { useState } from 'react';
import { 
  Database, 
  Plus, 
  Trash2, 
  Check, 
  ExternalLink, 
  Terminal, 
  Play, 
  Download, 
  Upload, 
  Search, 
  RefreshCw, 
  ShieldCheck, 
  Table, 
  FileCode, 
  Layers, 
  Key
} from 'lucide-react';
import { CpanelAccountState, WhmcsCpanelDatabase } from '../../types';
import { cpanelServiceEngine } from '../../services/cpanelServiceEngine';

interface CpanelDatabaseManagerProps {
  state: CpanelAccountState;
  onRefresh: () => void;
}

export const CpanelDatabaseManager: React.FC<CpanelDatabaseManagerProps> = ({
  state,
  onRefresh,
}) => {
  const [activeTab, setActiveTab] = useState<'databases' | 'phpmyadmin' | 'wizard'>('databases');
  const [newDbName, setNewDbName] = useState('');
  const [newUserName, setNewUserName] = useState('');
  const [newUserPass, setNewUserPass] = useState('');
  const [selectedDbForUser, setSelectedDbForUser] = useState('');
  const [selectedUserForDb, setSelectedUserForDb] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // phpMyAdmin state
  const [selectedDb, setSelectedDb] = useState<string>(state.databases[0]?.dbName || '');
  const [sqlQuery, setSqlQuery] = useState<string>('SELECT * FROM wp_options LIMIT 10;');
  const [sqlResult, setSqlResult] = useState<any[] | null>(null);
  const [sqlStatus, setSqlStatus] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleCreateDatabase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDbName.trim()) return;
    try {
      const db = cpanelServiceEngine.createDatabase(state.serviceId, newDbName.trim());
      setNewDbName('');
      showToast(`Database ${db.dbName} created successfully!`);
      onRefresh();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDeleteDb = (db: WhmcsCpanelDatabase) => {
    if (confirm(`Are you sure you want to permanently delete database ${db.dbName}? All tables and records will be lost.`)) {
      cpanelServiceEngine.deleteDatabase(state.serviceId, db.id);
      showToast(`Deleted database ${db.dbName}`);
      onRefresh();
    }
  };

  const handleRunSql = () => {
    setSqlStatus('Executing query on localhost MySQL daemon...');
    setTimeout(() => {
      if (sqlQuery.toLowerCase().includes('select')) {
        setSqlResult([
          { option_id: 1, option_name: 'siteurl', option_value: `https://${state.domain}`, autoload: 'yes' },
          { option_id: 2, option_name: 'home', option_value: `https://${state.domain}`, autoload: 'yes' },
          { option_id: 3, option_name: 'blogname', option_value: `${state.domain} Official Portal`, autoload: 'yes' },
          { option_id: 4, option_name: 'admin_email', option_value: `admin@${state.domain}`, autoload: 'yes' },
          { option_id: 5, option_name: 'users_can_register', option_value: '0', autoload: 'yes' },
          { option_id: 6, option_name: 'db_version', option_value: '55324', autoload: 'yes' },
          { option_id: 7, option_name: 'active_plugins', option_value: 'a:3:{i:0;s:19:"litespeed-cache.php";}', autoload: 'yes' },
        ]);
        setSqlStatus(`Query OK, 7 rows returned (0.0012 sec)`);
      } else {
        setSqlResult(null);
        setSqlStatus(`Query OK, 1 row affected (0.0045 sec)`);
      }
    }, 400);
  };

  const activeDatabaseObj = state.databases.find((d) => d.dbName === selectedDb) || state.databases[0];

  return (
    <div className="space-y-6 text-xs">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 bg-slate-900 text-white rounded-2xl shadow-2xl border border-orange-500/40 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-3 text-xs font-semibold">
          <div className="w-2 h-2 rounded-full bg-emerald-400"></div>
          {toastMessage}
        </div>
      )}

      {/* Top Header Card & Sub-navigation */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-500">
              <Database className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-extrabold text-base text-slate-900 dark:text-white">
                MySQL Databases & phpMyAdmin
              </h2>
              <p className="text-xs text-slate-400">
                Manage relational MySQL/MariaDB engines, privileged users, and live database tables.
              </p>
            </div>
          </div>

          {/* Tab buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('databases')}
              className={`px-3 py-2 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 ${
                activeTab === 'databases'
                  ? 'bg-cyan-600 text-white shadow-md shadow-cyan-600/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>MySQL Databases</span>
            </button>
            <button
              onClick={() => setActiveTab('phpmyadmin')}
              className={`px-3 py-2 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 ${
                activeTab === 'phpmyadmin'
                  ? 'bg-orange-600 text-white shadow-md shadow-orange-600/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>phpMyAdmin Web Client</span>
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'databases' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Create DB & Create User forms */}
          <div className="space-y-6">
            {/* Create New Database */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-cyan-500" />
                Create New Database
              </h3>
              <form onSubmit={handleCreateDatabase} className="space-y-3">
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300">Database Name</label>
                  <div className="flex mt-1">
                    <span className="px-3 py-2 bg-slate-100 dark:bg-slate-800 border border-r-0 border-slate-200 dark:border-slate-700 rounded-l-xl font-mono text-slate-500 font-bold">
                      {state.cpanelUser}_
                    </span>
                    <input
                      type="text"
                      required
                      placeholder="shop, blog, data"
                      value={newDbName}
                      onChange={(e) => setNewDbName(e.target.value)}
                      className="flex-1 px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-r-xl bg-slate-50 dark:bg-slate-800 font-mono font-bold"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold rounded-xl shadow-md transition-all"
                >
                  Create Database
                </button>
              </form>
            </div>

            {/* Add User to Database */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Key className="w-4 h-4 text-amber-500" />
                Add User to Database
              </h3>
              <div className="space-y-3">
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300">Select User</label>
                  <select
                    value={selectedUserForDb}
                    onChange={(e) => setSelectedUserForDb(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                  >
                    <option value="">Choose User...</option>
                    {state.databaseUsers.map((u, i) => (
                      <option key={i} value={u.username}>{u.username}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300">Select Database</label>
                  <select
                    value={selectedDbForUser}
                    onChange={(e) => setSelectedDbForUser(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                  >
                    <option value="">Choose Database...</option>
                    {state.databases.map((d) => (
                      <option key={d.id} value={d.dbName}>{d.dbName}</option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!selectedUserForDb || !selectedDbForUser) return alert('Select both a user and a database.');
                    showToast(`Privileges (ALL PRIVILEGES) granted to ${selectedUserForDb} on ${selectedDbForUser}`);
                  }}
                  className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-white font-extrabold rounded-xl transition-all"
                >
                  Assign Privileges
                </button>
              </div>
            </div>
          </div>

          {/* Right Column (Col 2-3): Existing Databases List */}
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                  Current Databases ({state.databases.length})
                </h3>
                <span className="text-slate-400 font-mono">
                  Total Size: {state.databases.reduce((acc, d) => acc + d.sizeMb, 0).toFixed(1)} MB
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-extrabold uppercase text-slate-500">
                    <tr>
                      <th className="py-3 px-4">Database</th>
                      <th className="py-3 px-4">Size</th>
                      <th className="py-3 px-4">Privileged Users</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
                    {state.databases.map((db) => (
                      <tr key={db.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-mono font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <Database className="w-4 h-4 text-cyan-500" />
                            <span>{db.dbName}</span>
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                            {db.tables?.length || 0} tables • {db.collation || 'utf8mb4_unicode_ci'}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-slate-700 dark:text-slate-300">
                          {db.sizeMb.toFixed(1)} MB
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-mono text-[11px]">
                            {db.dbUser}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => {
                                setSelectedDb(db.dbName);
                                setActiveTab('phpmyadmin');
                              }}
                              className="px-2.5 py-1 rounded-lg bg-orange-500/10 text-orange-500 hover:bg-orange-500 hover:text-white font-bold transition-all"
                            >
                              phpMyAdmin
                            </button>
                            <button
                              onClick={() => {
                                showToast(`Database ${db.dbName} verified and optimized. Table integrity: 100% OK.`);
                              }}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 font-bold"
                            >
                              Check DB
                            </button>
                            <button
                              onClick={() => handleDeleteDb(db)}
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-slate-800"
                              title="Delete Database"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* phpMyAdmin Web Client Tab */}
      {activeTab === 'phpmyadmin' && (
        <div className="bg-slate-900 rounded-3xl border border-slate-800 shadow-2xl p-6 text-white space-y-6">
          {/* phpMyAdmin Header Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-orange-600 flex items-center justify-center font-black text-white text-lg">
                pMA
              </div>
              <div>
                <h3 className="font-extrabold text-base text-white flex items-center gap-2">
                  phpMyAdmin 5.2.1 (MySQL Client)
                </h3>
                <p className="text-xs text-slate-400">
                  Server: <code className="font-mono text-cyan-400">localhost (MySQL 8.0.36)</code> • User: <code className="font-mono text-orange-400">{state.cpanelUser}@localhost</code>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={selectedDb}
                onChange={(e) => setSelectedDb(e.target.value)}
                className="px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-xl font-mono text-xs text-cyan-300 font-bold"
              >
                {state.databases.map((d) => (
                  <option key={d.id} value={d.dbName}>{d.dbName}</option>
                ))}
              </select>
              <button
                onClick={() => {
                  const blob = new Blob([`-- phpMyAdmin SQL Dump\n-- Database: ${selectedDb}\n-- Time: ${new Date().toISOString()}\n\nCREATE DATABASE IF NOT EXISTS \`${selectedDb}\`;\nUSE \`${selectedDb}\`;\n\n-- Dump Completed --`], { type: 'text/plain' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${selectedDb}_dump.sql`;
                  a.click();
                  showToast(`Exported SQL dump for ${selectedDb}`);
                }}
                className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold text-xs flex items-center gap-1.5 shadow-md"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export SQL</span>
              </button>
            </div>
          </div>

          {/* Tables Preview & Interactive SQL Runner */}
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* Tables List */}
            <div className="bg-slate-950 rounded-2xl border border-slate-800 p-4 space-y-3">
              <h4 className="font-extrabold text-xs uppercase tracking-wider text-slate-400 flex items-center gap-2">
                <Table className="w-4 h-4 text-cyan-400" />
                Tables in {selectedDb}
              </h4>
              <div className="space-y-1 max-h-72 overflow-y-auto font-mono text-xs">
                {(activeDatabaseObj?.tables || []).map((t, idx) => (
                  <div
                    key={idx}
                    onClick={() => {
                      setSqlQuery(`SELECT * FROM ${t.name} LIMIT 25;`);
                      handleRunSql();
                    }}
                    className="p-2 rounded-lg hover:bg-slate-800/80 cursor-pointer flex items-center justify-between text-slate-300 hover:text-white"
                  >
                    <span className="truncate">{t.name}</span>
                    <span className="text-[10px] text-slate-500">{t.rows} rows</span>
                  </div>
                ))}
              </div>
            </div>

            {/* SQL Editor & Result Grid */}
            <div className="lg:col-span-3 space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-300 flex items-center gap-1.5">
                    <FileCode className="w-4 h-4 text-emerald-400" />
                    SQL Query Runner
                  </span>
                  <button
                    onClick={handleRunSql}
                    className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-xl flex items-center gap-1.5 shadow-md"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Run Query</span>
                  </button>
                </div>
                <textarea
                  value={sqlQuery}
                  onChange={(e) => setSqlQuery(e.target.value)}
                  className="w-full h-24 p-3 rounded-2xl bg-slate-950 border border-slate-800 font-mono text-xs text-emerald-300 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              {sqlStatus && (
                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-[11px] text-emerald-400">
                  {sqlStatus}
                </div>
              )}

              {/* SQL Result Table */}
              {sqlResult && (
                <div className="rounded-2xl border border-slate-800 bg-slate-950 overflow-hidden">
                  <div className="overflow-x-auto max-h-60">
                    <table className="w-full text-left font-mono text-xs">
                      <thead className="bg-slate-900 text-slate-400 border-b border-slate-800">
                        <tr>
                          {Object.keys(sqlResult[0] || {}).map((col) => (
                            <th key={col} className="p-2.5 text-[11px]">{col}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-900 text-slate-200">
                        {sqlResult.map((row, idx) => (
                          <tr key={idx} className="hover:bg-slate-900/50">
                            {Object.values(row).map((val: any, vIdx) => (
                              <td key={vIdx} className="p-2.5 truncate max-w-xs">{String(val)}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
