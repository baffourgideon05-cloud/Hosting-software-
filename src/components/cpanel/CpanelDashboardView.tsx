import React, { useState, useEffect } from 'react';
import { 
  Folder, 
  Database, 
  Mail, 
  Globe, 
  Zap, 
  ShieldCheck, 
  BarChart3, 
  Terminal, 
  Clock, 
  Settings, 
  Search, 
  ExternalLink, 
  ArrowLeft, 
  RefreshCw, 
  Sliders, 
  Lock, 
  HardDrive, 
  Cpu, 
  Key, 
  FileCode, 
  Archive, 
  GitBranch, 
  Activity, 
  Package,
  Layers,
  AlertTriangle,
  Ban
} from 'lucide-react';
import { HostingService, CpanelAccountState } from '../../types';
import { cpanelServiceEngine } from '../../services/cpanelServiceEngine';
import { CpanelHeader } from './CpanelHeader';
import { CpanelGeneralStatsSidebar } from './CpanelGeneralStatsSidebar';
import { CpanelFileManager } from './CpanelFileManager';
import { CpanelDatabaseManager } from './CpanelDatabaseManager';
import { CpanelEmailManager } from './CpanelEmailManager';
import { CpanelDomainsDnsManager } from './CpanelDomainsDnsManager';
import { CpanelSoftwarePhpManager } from './CpanelSoftwarePhpManager';
import { CpanelSecuritySsl } from './CpanelSecuritySsl';
import { CpanelMetricsLogs } from './CpanelMetricsLogs';
import { CpanelTerminalCron } from './CpanelTerminalCron';

interface CpanelDashboardViewProps {
  service: HostingService;
  onBack: () => void;
}

export type CpanelActiveSection = 
  | 'tools' 
  | 'files' 
  | 'databases' 
  | 'emails' 
  | 'domains' 
  | 'software' 
  | 'security' 
  | 'metrics' 
  | 'terminal';

export const CpanelDashboardView: React.FC<CpanelDashboardViewProps> = ({
  service,
  onBack,
}) => {
  const [accountState, setAccountState] = useState<CpanelAccountState>(() =>
    cpanelServiceEngine.getOrCreateAccountState(service)
  );
  const [activeSection, setActiveSection] = useState<CpanelActiveSection>('tools');
  const [searchQuery, setSearchQuery] = useState('');

  const refreshState = () => {
    setAccountState(cpanelServiceEngine.getOrCreateAccountState(service));
  };

  useEffect(() => {
    refreshState();
  }, [service.id]);

  // cPanel Home Tools Definitions grouped by Categories
  const toolCategories = [
    {
      title: 'Files',
      icon: Folder,
      color: 'text-orange-500',
      items: [
        { name: 'File Manager', desc: 'Browse and edit files in public_html', icon: Folder, target: 'files' as CpanelActiveSection },
        { name: 'Directory Privacy', desc: 'Protect directories with HTTP passwords', icon: Lock, target: 'files' as CpanelActiveSection },
        { name: 'Disk Usage', desc: 'Detailed breakdown of disk quota', icon: HardDrive, target: 'files' as CpanelActiveSection },
        { name: 'Backup Wizard', desc: 'Full and partial cPanel backups', icon: Archive, target: 'files' as CpanelActiveSection },
      ],
    },
    {
      title: 'Databases',
      icon: Database,
      color: 'text-cyan-500',
      items: [
        { name: 'phpMyAdmin', desc: 'Visual web-based MySQL database administrator', icon: ExternalLink, target: 'databases' as CpanelActiveSection },
        { name: 'MySQL® Databases', desc: 'Manage databases and user privileges', icon: Database, target: 'databases' as CpanelActiveSection },
        { name: 'MySQL® Database Wizard', desc: 'Step-by-step database creation', icon: Sliders, target: 'databases' as CpanelActiveSection },
        { name: 'Remote MySQL®', desc: 'Authorize remote IP connections', icon: Key, target: 'databases' as CpanelActiveSection },
      ],
    },
    {
      title: 'Email',
      icon: Mail,
      color: 'text-indigo-500',
      items: [
        { name: 'Email Accounts', desc: 'Create and manage POP3/IMAP mailboxes', icon: Mail, target: 'emails' as CpanelActiveSection },
        { name: 'Roundcube Webmail', desc: 'Check and send email online', icon: ExternalLink, target: 'emails' as CpanelActiveSection },
        { name: 'Forwarders', desc: 'Forward emails to another address', icon: ArrowLeft, target: 'emails' as CpanelActiveSection },
        { name: 'Spam Filters (SpamAssassin)', desc: 'Automated spam protection & filtering', icon: ShieldCheck, target: 'emails' as CpanelActiveSection },
      ],
    },
    {
      title: 'Domains',
      icon: Globe,
      color: 'text-emerald-500',
      items: [
        { name: 'Subdomains', desc: 'Create test & staging subdomains', icon: Globe, target: 'domains' as CpanelActiveSection },
        { name: 'Zone Editor (DNS)', desc: 'Manage A, CNAME, MX, TXT DNS records', icon: Sliders, target: 'domains' as CpanelActiveSection },
        { name: 'Redirects', desc: 'Permanent 301 and temporary 302 redirects', icon: ExternalLink, target: 'domains' as CpanelActiveSection },
      ],
    },
    {
      title: 'Software & PHP',
      icon: Zap,
      color: 'text-amber-500',
      items: [
        { name: 'Softaculous App Installer', desc: '1-Click WordPress, Joomla, WooCommerce', icon: Zap, target: 'software' as CpanelActiveSection },
        { name: 'MultiPHP Manager', desc: 'Switch PHP 7.4 - 8.4 versions', icon: Cpu, target: 'software' as CpanelActiveSection },
        { name: 'MultiPHP INI Editor', desc: 'Configure memory_limit & upload_max_filesize', icon: Settings, target: 'software' as CpanelActiveSection },
      ],
    },
    {
      title: 'Security',
      icon: ShieldCheck,
      color: 'text-rose-500',
      items: [
        { name: 'SSL/TLS Status & AutoSSL', desc: 'Run automated Let’s Encrypt certificates', icon: Lock, target: 'security' as CpanelActiveSection },
        { name: 'IP Blocker', desc: 'Block malicious IP addresses from web server', icon: ShieldCheck, target: 'security' as CpanelActiveSection },
        { name: 'ModSecurity (WAF)', desc: 'OWASP Web Application Firewall', icon: ShieldCheck, target: 'security' as CpanelActiveSection },
      ],
    },
    {
      title: 'Metrics & Diagnostics',
      icon: BarChart3,
      color: 'text-purple-500',
      items: [
        { name: 'AWStats', desc: 'Full visitor statistics, referrers & hits', icon: BarChart3, target: 'metrics' as CpanelActiveSection },
        { name: 'Live Error Log', desc: 'Real-time Apache/Nginx error logs', icon: FileCode, target: 'metrics' as CpanelActiveSection },
        { name: 'Resource Usage (LVE)', desc: 'CPU, RAM and IO performance limits', icon: Activity, target: 'metrics' as CpanelActiveSection },
      ],
    },
    {
      title: 'Advanced & Developer Tools',
      icon: Terminal,
      color: 'text-slate-500',
      items: [
        { name: 'SSH Terminal Shell', desc: 'Command line terminal in browser', icon: Terminal, target: 'terminal' as CpanelActiveSection },
        { name: 'Cron Jobs', desc: 'Schedule recurring background tasks', icon: Clock, target: 'terminal' as CpanelActiveSection },
        { name: 'Git™ Version Control', desc: 'Deploy repositories to public_html', icon: GitBranch, target: 'terminal' as CpanelActiveSection },
      ],
    },
  ];

  // Filtering tools for home view
  const filteredCategories = toolCategories.map((cat) => ({
    ...cat,
    items: cat.items.filter((item) =>
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.desc.toLowerCase().includes(searchQuery.toLowerCase())
    ),
  })).filter((cat) => cat.items.length > 0);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors">
      {/* Top Header */}
      <CpanelHeader
        service={service}
        state={accountState}
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onBack={onBack}
        onRefresh={refreshState}
      />

      {/* Main Body */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Navigation Breadcrumb / Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold text-xs flex items-center gap-1.5 transition-all shadow-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Client Portal</span>
            </button>

            {activeSection !== 'tools' && (
              <button
                onClick={() => setActiveSection('tools')}
                className="p-2 px-3 rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400 font-bold text-xs hover:bg-orange-500/20 transition-all flex items-center gap-1.5"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>cPanel Home / Tools</span>
              </button>
            )}
          </div>

          {/* Quick Search */}
          {activeSection === 'tools' && (
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tools (e.g. php, mysql, ssl)..."
                className="w-full pl-9 pr-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl text-xs focus:ring-2 focus:ring-orange-500 focus:outline-none transition-all shadow-sm"
              />
            </div>
          )}
        </div>

        {/* Account Suspended Banner */}
        {(service.status === 'suspended' || accountState.isSuspended) && (
          <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border-2 border-rose-500/80 text-rose-900 dark:text-rose-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-lg animate-in fade-in">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="p-2.5 rounded-xl bg-rose-600 text-white shadow-md shrink-0">
                <Ban className="w-6 h-6" />
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-black text-sm text-rose-700 dark:text-rose-300 uppercase tracking-wide">
                    cPanel Account Suspended
                  </span>
                  <span className="px-2 py-0.5 text-[10px] font-extrabold rounded-full bg-rose-200 dark:bg-rose-900 text-rose-800 dark:text-rose-200">
                    HTTP 403 Suspended Page Active
                  </span>
                </div>
                <p className="text-xs text-rose-700/90 dark:text-rose-300/90">
                  {accountState.suspensionReason || service.suspensionReason || 'Account suspended by automated lifecycle engine or administrative hold.'}
                </p>
                <p className="text-[11px] text-rose-600/80 dark:text-rose-400/80">
                  Web server routing, MySQL operations, and email sending have been temporarily frozen. Please renew your subscription to reactivate immediately.
                </p>
              </div>
            </div>
            <button
              onClick={onBack}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs rounded-xl shadow-md transition-all shrink-0"
            >
              Pay Invoice & Reactivate
            </button>
          </div>
        )}

        {/* Layout: Main Work Area + General Stats Sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Main Work Area (3 Columns) */}
          <div className="lg:col-span-3 space-y-6">
            {/* 1. cPanel Tools Home Grid */}
            {activeSection === 'tools' && (
              <div className="space-y-6">
                {filteredCategories.map((category) => (
                  <div
                    key={category.title}
                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4"
                  >
                    <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800/80">
                      <category.icon className={`w-5 h-5 ${category.color}`} />
                      <h3 className="font-extrabold text-sm text-slate-900 dark:text-white uppercase tracking-wider">
                        {category.title}
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {category.items.map((item) => (
                        <div
                          key={item.name}
                          onClick={() => setActiveSection(item.target)}
                          className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-orange-500/5 hover:border-orange-500/40 dark:hover:border-orange-500/40 cursor-pointer transition-all flex flex-col justify-between group"
                        >
                          <div className="flex items-start gap-3">
                            <div className="p-2 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 group-hover:text-orange-500 shadow-xs transition-colors">
                              <item.icon className="w-4 h-4" />
                            </div>
                            <div className="space-y-0.5 min-w-0">
                              <div className="font-bold text-xs text-slate-900 dark:text-white truncate group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                                {item.name}
                              </div>
                              <p className="text-[10px] text-slate-400 line-clamp-2 leading-relaxed">
                                {item.desc}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 2. File Manager */}
            {activeSection === 'files' && (
              <CpanelFileManager state={accountState} onRefresh={refreshState} />
            )}

            {/* 3. Database Manager & phpMyAdmin */}
            {activeSection === 'databases' && (
              <CpanelDatabaseManager state={accountState} onRefresh={refreshState} />
            )}

            {/* 4. Email Accounts & Roundcube */}
            {activeSection === 'emails' && (
              <CpanelEmailManager state={accountState} onRefresh={refreshState} />
            )}

            {/* 5. Subdomains & DNS Zone Editor */}
            {activeSection === 'domains' && (
              <CpanelDomainsDnsManager state={accountState} onRefresh={refreshState} />
            )}

            {/* 6. Softaculous & MultiPHP Manager */}
            {activeSection === 'software' && (
              <CpanelSoftwarePhpManager state={accountState} onRefresh={refreshState} />
            )}

            {/* 7. Security & AutoSSL */}
            {activeSection === 'security' && (
              <CpanelSecuritySsl state={accountState} onRefresh={refreshState} />
            )}

            {/* 8. Metrics & AWStats */}
            {activeSection === 'metrics' && (
              <CpanelMetricsLogs state={accountState} onRefresh={refreshState} />
            )}

            {/* 9. Terminal Shell & Cron Jobs */}
            {activeSection === 'terminal' && (
              <CpanelTerminalCron state={accountState} onRefresh={refreshState} />
            )}
          </div>

          {/* Right Column: General Information & Resource Usage Sidebar */}
          <div className="space-y-6">
            <CpanelGeneralStatsSidebar state={accountState} />
          </div>
        </div>
      </div>
    </div>
  );
};
