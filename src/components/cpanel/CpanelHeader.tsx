import React, { useState } from 'react';
import { 
  Search, 
  Bell, 
  User, 
  Server, 
  ExternalLink, 
  ChevronDown, 
  LogOut, 
  ShieldCheck, 
  RefreshCw, 
  Moon, 
  Sun,
  LayoutGrid
} from 'lucide-react';
import { CpanelAccountState } from '../../types';
import { SmartDropdown } from '../SmartDropdown';

interface CpanelHeaderProps {
  state: CpanelAccountState;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  onBackToPortal?: () => void;
  onSelectFeature?: (featureId: string) => void;
  service?: any;
  activeSection?: string;
  onSelectSection?: (section: any) => void;
  onBack?: () => void;
  onRefresh?: () => void;
}

export const CpanelHeader: React.FC<CpanelHeaderProps> = ({
  state,
  searchQuery = '',
  onSearchChange = () => {},
  onBackToPortal,
  onSelectFeature,
  service,
  activeSection,
  onSelectSection,
  onBack,
  onRefresh,
}) => {
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const handleBack = onBack || onBackToPortal || (() => {});

  return (
    <header className="bg-slate-900 border-b border-slate-800 text-white sticky top-0 z-40 shadow-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Left: cPanel Brand & Server Tag */}
        <div className="flex items-center gap-3 sm:gap-6">
          <div 
            onClick={() => onSelectFeature && onSelectFeature('dashboard')}
            className="flex items-center gap-2 cursor-pointer group"
          >
            {/* Authentic cPanel orange mark */}
            <div className="w-8 h-8 rounded-lg bg-orange-600 flex items-center justify-center font-black text-white text-lg tracking-tighter shadow-md shadow-orange-500/20 group-hover:scale-105 transition-transform">
              cP
            </div>
            <div>
              <span className="font-extrabold text-lg tracking-tight text-white flex items-center gap-1.5">
                cPanel <span className="text-xs px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-400 font-bold border border-orange-500/30">v118.0.8</span>
              </span>
              <p className="text-[10px] text-slate-400 font-medium hidden sm:block">
                ApexDomain Cloud Hosting Control Center
              </p>
            </div>
          </div>

          {/* Active Node Badge */}
          <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-xs">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="text-slate-300 font-mono">{state.serverHostname}</span>
            <span className="text-slate-500">•</span>
            <span className="text-slate-400 font-mono">{state.ipAddress}</span>
          </div>
        </div>

        {/* Center: Universal Tool Search */}
        <div className="flex-1 max-w-md relative hidden sm:block">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search tools and features (e.g. MySQL, Email, File Manager, SSL)..."
            className="w-full pl-9 pr-4 py-2 bg-slate-800/90 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500 transition-all"
          />
          {searchQuery && (
            <button 
              onClick={() => onSearchChange('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-white"
            >
              ✕
            </button>
          )}
        </div>

        {/* Right Controls: Notifications, User, Return Button */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Notifications Dropdown */}
          <SmartDropdown
            isOpen={showNotifications}
            onClose={() => setShowNotifications(false)}
            title="System Notifications"
            width={320}
            align="right"
            className="p-3 bg-slate-900 border-slate-700 text-xs"
            trigger={
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors relative"
                title="Notifications"
                aria-haspopup="true"
                aria-expanded={showNotifications}
              >
                <Bell className="w-4 h-4" />
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-orange-500"></span>
              </button>
            }
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-700/80">
              <span className="font-bold text-white text-xs">Active Server Alerts</span>
              <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">All Nodes Green</span>
            </div>
            <div className="space-y-2 mt-2">
              <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300">
                <div className="font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  AutoSSL Active
                </div>
                <p className="text-[11px] text-slate-300 mt-0.5">Let's Encrypt certificate verified for {state.domain}.</p>
              </div>
              <div className="p-2 rounded-lg bg-slate-800/80 border border-slate-700 text-slate-300">
                <div className="font-bold text-white">PHP 8.3 FPM Enabled</div>
                <p className="text-[11px] text-slate-400 mt-0.5">FastCGI acceleration pool active on public_html.</p>
              </div>
            </div>
          </SmartDropdown>

          {/* User Account Menu */}
          <SmartDropdown
            isOpen={showUserMenu}
            onClose={() => setShowUserMenu(false)}
            title="cPanel Account"
            width={240}
            align="right"
            className="bg-slate-900 border-slate-700 text-xs"
            trigger={
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-white transition-all"
                aria-haspopup="true"
                aria-expanded={showUserMenu}
              >
                <div className="w-6 h-6 rounded-full bg-orange-500/20 text-orange-400 font-bold flex items-center justify-center text-xs">
                  {state.cpanelUser.slice(0, 2).toUpperCase()}
                </div>
                <span className="font-mono">{state.cpanelUser}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>
            }
          >
            <div className="px-4 py-2 border-b border-slate-700/80 bg-slate-950/40">
              <div className="font-bold text-white">{state.cpanelUser}</div>
              <div className="text-[11px] text-slate-400 truncate">{state.domain}</div>
            </div>
            <div className="py-1">
              <button
                onClick={() => {
                  setShowUserMenu(false);
                  if (onSelectFeature) onSelectFeature('security');
                }}
                className="w-full text-left px-4 py-2 hover:bg-slate-800 text-slate-200 flex items-center gap-2 transition-colors"
              >
                <ShieldCheck className="w-4 h-4 text-slate-400" />
                <span>Password & Security</span>
              </button>
              <button
                onClick={() => {
                  setShowUserMenu(false);
                  if (onSelectFeature) onSelectFeature('email');
                }}
                className="w-full text-left px-4 py-2 hover:bg-slate-800 text-slate-200 flex items-center gap-2 transition-colors"
              >
                <User className="w-4 h-4 text-slate-400" />
                <span>Account Preferences</span>
              </button>
              <div className="border-t border-slate-700/80 my-1"></div>
              <button
                onClick={() => {
                  setShowUserMenu(false);
                  if (onBackToPortal) onBackToPortal();
                }}
                className="w-full text-left px-4 py-2 hover:bg-rose-500/20 text-rose-300 font-bold flex items-center gap-2 transition-colors"
              >
                <LogOut className="w-4 h-4 text-rose-400" />
                <span>Back to Client Portal</span>
              </button>
            </div>
          </SmartDropdown>


          {/* Quick Exit to Client Portal */}
          <button
            onClick={onBackToPortal}
            className="px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-extrabold text-xs shadow-md shadow-orange-600/20 flex items-center gap-1.5 transition-all"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Client Portal</span>
          </button>
        </div>
      </div>
    </header>
  );
};
