import React, { useState } from 'react';
import { 
  Cpu, 
  Settings2, 
  Layers, 
  Download, 
  Trash2, 
  ExternalLink, 
  Check, 
  Zap, 
  Sparkles, 
  RefreshCw, 
  Save, 
  Plus, 
  X,
  PackageCheck
} from 'lucide-react';
import { CpanelAccountState, WhmcsSoftaculousApp } from '../../types';
import { cpanelServiceEngine } from '../../services/cpanelServiceEngine';

interface CpanelSoftwarePhpManagerProps {
  state: CpanelAccountState;
  onRefresh: () => void;
}

export const CpanelSoftwarePhpManager: React.FC<CpanelSoftwarePhpManagerProps> = ({
  state,
  onRefresh,
}) => {
  const [activeTab, setActiveTab] = useState<'softaculous' | 'multiphp' | 'inieditor'>('softaculous');
  
  // MultiPHP state
  const [selectedPhpVersion, setSelectedPhpVersion] = useState<string>(state.phpConfig.version || '8.3');
  const [memoryLimit, setMemoryLimit] = useState(state.phpConfig.memoryLimit || '512M');
  const [maxExecutionTime, setMaxExecutionTime] = useState(state.phpConfig.maxExecutionTime || 300);
  const [uploadMaxFilesize, setUploadMaxFilesize] = useState(state.phpConfig.uploadMaxFilesize || '128M');
  const [postMaxSize, setPostMaxSize] = useState(state.phpConfig.postMaxSize || '128M');
  const [displayErrors, setDisplayErrors] = useState(state.phpConfig.displayErrors || false);
  const [allowUrlFopen, setAllowUrlFopen] = useState(state.phpConfig.allowUrlFopen || true);

  // Softaculous Install Wizard modal
  const [isInstallModalOpen, setIsInstallModalOpen] = useState(false);
  const [selectedAppToInstall, setSelectedAppToInstall] = useState<string>('WordPress');
  const [siteTitle, setSiteTitle] = useState(`${state.domain} Official Site`);
  const [adminUser, setAdminUser] = useState(`${state.cpanelUser}_admin`);
  const [adminPass, setAdminPass] = useState('Admin_Sec_Pass_#994');
  const [adminEmail, setAdminEmail] = useState(`admin@${state.domain}`);
  const [installPath, setInstallPath] = useState('');
  const [isInstalling, setIsInstalling] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleSavePhpConfig = () => {
    const updatedState = { ...state };
    updatedState.phpConfig = {
      ...updatedState.phpConfig,
      version: selectedPhpVersion,
      memoryLimit,
      maxExecutionTime: Number(maxExecutionTime),
      uploadMaxFilesize,
      postMaxSize,
      displayErrors,
      allowUrlFopen,
    };
    cpanelServiceEngine.saveAccountState(updatedState);
    showToast(`PHP ${selectedPhpVersion} & php.ini directives saved to FastCGI runtime.`);
    onRefresh();
  };

  const handleInstallApp = (e: React.FormEvent) => {
    e.preventDefault();
    setIsInstalling(true);
    setTimeout(() => {
      cpanelServiceEngine.installSoftaculousApp(
        state.serviceId,
        selectedAppToInstall,
        selectedAppToInstall === 'WordPress' || selectedAppToInstall === 'Joomla' || selectedAppToInstall === 'Drupal' ? 'CMS' : 'E-Commerce',
        installPath,
        adminUser,
        adminEmail
      );
      setIsInstalling(false);
      setIsInstallModalOpen(false);
      showToast(`${selectedAppToInstall} installed successfully on ${state.domain}!`);
      onRefresh();
    }, 1500);
  };

  const handleDeleteApp = (app: WhmcsSoftaculousApp) => {
    if (confirm(`Are you sure you want to remove ${app.name}? This will delete the app files and database ${app.dbName}.`)) {
      cpanelServiceEngine.deleteSoftaculousApp(state.serviceId, app.id);
      showToast(`Removed ${app.name}`);
      onRefresh();
    }
  };

  const appCatalog = [
    { name: 'WordPress', category: 'CMS', desc: 'World’s most popular blogging & CMS framework', icon: 'W', color: 'bg-blue-600' },
    { name: 'WooCommerce', category: 'E-Commerce', desc: 'Complete eCommerce shopping cart platform', icon: '🛒', color: 'bg-purple-600' },
    { name: 'Joomla', category: 'CMS', desc: 'Modular portal & enterprise CMS system', icon: 'J', color: 'bg-amber-600' },
    { name: 'Drupal', category: 'CMS', desc: 'High-security developer content management', icon: 'D', color: 'bg-cyan-600' },
    { name: 'PrestaShop', category: 'E-Commerce', desc: 'Multi-store professional eCommerce engine', icon: 'P', color: 'bg-rose-600' },
    { name: 'Laravel', category: 'Framework', desc: 'Modern PHP MVC application framework', icon: 'L', color: 'bg-red-600' },
    { name: 'Nextcloud', category: 'Cloud', desc: 'Self-hosted file sync, calendars & productivity', icon: 'N', color: 'bg-sky-600' },
  ];

  return (
    <div className="space-y-6 text-xs">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 bg-slate-900 text-white rounded-2xl shadow-2xl border border-orange-500/40 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-3 text-xs font-semibold">
          <div className="w-2 h-2 rounded-full bg-emerald-400"></div>
          {toastMessage}
        </div>
      )}

      {/* Header & Sub-nav */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-orange-500/10 text-orange-500">
              <Zap className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-extrabold text-base text-slate-900 dark:text-white">
                Software, MultiPHP & Softaculous Apps
              </h2>
              <p className="text-xs text-slate-400">
                1-Click CMS application installer, MultiPHP version manager, and php.ini runtime directives.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('softaculous')}
              className={`px-3 py-2 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 ${
                activeTab === 'softaculous'
                  ? 'bg-orange-600 text-white shadow-md shadow-orange-600/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Softaculous 1-Click Apps</span>
            </button>
            <button
              onClick={() => setActiveTab('multiphp')}
              className={`px-3 py-2 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 ${
                activeTab === 'multiphp'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>MultiPHP Manager</span>
            </button>
            <button
              onClick={() => setActiveTab('inieditor')}
              className={`px-3 py-2 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 ${
                activeTab === 'inieditor'
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-600/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>php.ini Editor</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tab: Softaculous 1-Click Apps */}
      {activeTab === 'softaculous' && (
        <div className="space-y-6">
          {/* Active Installed Apps */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <PackageCheck className="w-4 h-4 text-emerald-500" />
              Installed Applications ({state.apps.length})
            </h3>

            {state.apps.length === 0 ? (
              <div className="p-6 text-center text-slate-400">
                No 1-click apps installed yet. Select an application below to install immediately.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {state.apps.map((app) => (
                  <div key={app.id} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-blue-500/10 text-blue-600 dark:text-blue-400">
                          {app.category}
                        </span>
                        <span className="text-[11px] text-slate-400 font-mono">v{app.version}</span>
                      </div>
                      <h4 className="font-extrabold text-base text-slate-900 dark:text-white">{app.name}</h4>
                      <div className="space-y-1 font-mono text-[11px] text-slate-500">
                        <div>URL: <a href={app.installedUrl} target="_blank" rel="noreferrer" className="text-blue-500 hover:underline">{app.installedUrl}</a></div>
                        <div>Path: <span className="text-slate-700 dark:text-slate-300">{app.installedPath}</span></div>
                        <div>Database: <span className="text-cyan-500">{app.dbName}</span></div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
                      <a
                        href={`${app.installedUrl}/wp-admin`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-extrabold text-xs flex items-center gap-1.5 shadow-md shadow-orange-600/20"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Admin Login (SSO)</span>
                      </a>
                      <button
                        onClick={() => handleDeleteApp(app)}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                        title="Uninstall App"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* App Catalog Grid */}
          <div className="space-y-4">
            <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
              Softaculous Application Catalog
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {appCatalog.map((app) => (
                <div key={app.name} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between space-y-3 hover:border-orange-500/50 transition-all">
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-xl ${app.color} text-white font-black flex items-center justify-center text-sm shadow-md`}>
                        {app.icon}
                      </div>
                      <div>
                        <div className="font-bold text-sm text-slate-900 dark:text-white">{app.name}</div>
                        <div className="text-[10px] text-slate-400 font-bold uppercase">{app.category}</div>
                      </div>
                    </div>
                    <p className="text-slate-500 text-[11px] leading-relaxed">{app.desc}</p>
                  </div>

                  <button
                    onClick={() => {
                      setSelectedAppToInstall(app.name);
                      setIsInstallModalOpen(true);
                    }}
                    className="w-full py-2 bg-slate-100 dark:bg-slate-800 hover:bg-orange-600 hover:text-white font-extrabold rounded-xl transition-all text-slate-700 dark:text-slate-200 text-center"
                  >
                    Install Now
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab: MultiPHP Manager */}
      {activeTab === 'multiphp' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-6">
          <div className="space-y-1">
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
              MultiPHP Version Switcher
            </h3>
            <p className="text-xs text-slate-400">
              Select the active PHP runtime for domain <strong>{state.domain}</strong>.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {['7.4', '8.0', '8.1', '8.2', '8.3', '8.4'].map((ver) => (
              <div
                key={ver}
                onClick={() => setSelectedPhpVersion(ver)}
                className={`p-4 rounded-2xl border text-center cursor-pointer transition-all ${
                  selectedPhpVersion === ver
                    ? 'bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-600/30'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-blue-400 text-slate-800 dark:text-slate-200'
                }`}
              >
                <div className="font-mono font-extrabold text-lg">PHP {ver}</div>
                <div className="text-[10px] mt-1 opacity-80">
                  {ver === '8.3' ? '⭐ Recommended' : ver === '8.4' ? 'Latest' : 'FastCGI FPM'}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              onClick={handleSavePhpConfig}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-extrabold rounded-xl shadow-lg flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>Apply PHP Version</span>
            </button>
          </div>
        </div>
      )}

      {/* Tab: php.ini Editor */}
      {activeTab === 'inieditor' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-6">
          <div className="space-y-1">
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
              MultiPHP INI Directives Editor
            </h3>
            <p className="text-xs text-slate-400">
              Configure memory boundaries, max execution timers, and file upload sizes for your application pool.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-mono text-xs">
            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 font-sans">memory_limit</label>
              <select
                value={memoryLimit}
                onChange={(e) => setMemoryLimit(e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
              >
                <option value="128M">128M</option>
                <option value="256M">256M</option>
                <option value="512M">512M (Standard)</option>
                <option value="1024M">1024M (High Load)</option>
              </select>
            </div>

            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 font-sans">max_execution_time (seconds)</label>
              <input
                type="number"
                value={maxExecutionTime}
                onChange={(e) => setMaxExecutionTime(Number(e.target.value))}
                className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 font-sans">upload_max_filesize</label>
              <select
                value={uploadMaxFilesize}
                onChange={(e) => setUploadMaxFilesize(e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
              >
                <option value="64M">64M</option>
                <option value="128M">128M</option>
                <option value="256M">256M</option>
                <option value="512M">512M</option>
              </select>
            </div>

            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 font-sans">post_max_size</label>
              <select
                value={postMaxSize}
                onChange={(e) => setPostMaxSize(e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
              >
                <option value="64M">64M</option>
                <option value="128M">128M</option>
                <option value="256M">256M</option>
                <option value="512M">512M</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              onClick={handleSavePhpConfig}
              className="px-6 py-2.5 bg-purple-600 hover:bg-purple-500 text-white font-extrabold rounded-xl shadow-lg flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>Save INI Settings</span>
            </button>
          </div>
        </div>
      )}

      {/* Modal: Softaculous Install Wizard */}
      {isInstallModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-orange-500" />
                Install {selectedAppToInstall}
              </h3>
              <button onClick={() => setIsInstallModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleInstallApp} className="space-y-3">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">Site Title</label>
                <input
                  type="text"
                  required
                  value={siteTitle}
                  onChange={(e) => setSiteTitle(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold text-xs"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">Install In Directory (Leave empty for root)</label>
                <div className="flex mt-1">
                  <span className="px-3 py-2 bg-slate-100 dark:bg-slate-800 border border-r-0 border-slate-200 dark:border-slate-700 rounded-l-xl font-mono text-slate-500 font-bold">
                    https://{state.domain}/
                  </span>
                  <input
                    type="text"
                    placeholder="e.g. blog, store"
                    value={installPath}
                    onChange={(e) => setInstallPath(e.target.value)}
                    className="flex-1 px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-r-xl bg-slate-50 dark:bg-slate-800 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300">Admin Username</label>
                  <input
                    type="text"
                    required
                    value={adminUser}
                    onChange={(e) => setAdminUser(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300">Admin Password</label>
                  <input
                    type="password"
                    required
                    value={adminPass}
                    onChange={(e) => setAdminPass(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">Admin Email</label>
                <input
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsInstallModalOpen(false)}
                  className="px-4 py-2 font-bold text-slate-500 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isInstalling}
                  className="px-5 py-2 bg-orange-600 hover:bg-orange-500 text-white font-extrabold rounded-xl shadow-md flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isInstalling ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                  <span>{isInstalling ? 'Installing Engine...' : 'Install Now'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
