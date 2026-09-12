import React, { useState, useEffect } from 'react';
import { 
  KeyRound, 
  ShieldCheck, 
  Globe, 
  Eye, 
  EyeOff, 
  Lock, 
  Settings, 
  Sparkles, 
  CheckCircle2, 
  AlertTriangle, 
  Copy, 
  ExternalLink, 
  Layers, 
  Smartphone, 
  Laptop, 
  RefreshCw,
  Check,
  HelpCircle,
  ShieldAlert,
  ArrowRight
} from 'lucide-react';
import { systemDatabase } from '../services/systemDatabase';
import { brandConfigService } from '../services/brandConfigService';
import { GoogleAuthMode, GoogleAuthSettings } from '../types';

interface GoogleAuthWhiteLabelSettingsProps {
  onOpenLiveTestModal?: () => void;
}

export const GoogleAuthWhiteLabelSettings: React.FC<GoogleAuthWhiteLabelSettingsProps> = ({
  onOpenLiveTestModal
}) => {
  const [settings, setSettings] = useState<GoogleAuthSettings>(systemDatabase.getGoogleAuthSettings());
  const brandConfig = brandConfigService.getConfig();
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Form State
  const [mode, setMode] = useState<GoogleAuthMode>(settings.mode || 'branded_in_app');
  const [customDomain, setCustomDomain] = useState(
    settings.customDomain || brandConfig.customDomain || brandConfig.detectedHostname || 'celoxaghana.online'
  );
  const [brandName, setBrandName] = useState(
    settings.brandName || brandConfig.appName || 'Celoxa Ghana Cloud Systems'
  );
  const [hideGoogleButton, setHideGoogleButton] = useState<boolean>(
    settings.hideGoogleButton ?? (settings.mode === 'hidden')
  );
  const [customClientId, setCustomClientId] = useState(settings.customClientId || '');
  const [customAuthDomain, setCustomAuthDomain] = useState(settings.customAuthDomain || '');
  const [showDomainInPrompt, setShowDomainInPrompt] = useState<boolean>(settings.showDomainInPrompt ?? true);

  // Sync when database updates
  useEffect(() => {
    const unsub = systemDatabase.subscribe(() => {
      const s = systemDatabase.getGoogleAuthSettings();
      setSettings(s);
    });
    return () => unsub();
  }, []);

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const handleAutoDetectHost = () => {
    if (typeof window !== 'undefined') {
      const host = window.location.hostname;
      if (host && host !== 'localhost') {
        setCustomDomain(host);
      } else {
        setCustomDomain('celoxaghana.online');
      }
    }
  };

  const handleSelectMode = (newMode: GoogleAuthMode) => {
    setMode(newMode);
    if (newMode === 'hidden') {
      setHideGoogleButton(true);
    } else {
      setHideGoogleButton(false);
    }
  };

  const handleSaveSettings = () => {
    const cleanDomain = customDomain
      .trim()
      .replace(/^https?:\/\//i, '')
      .replace(/\/+$/, '');

    const updated: GoogleAuthSettings = {
      mode,
      customDomain: cleanDomain || 'celoxaghana.online',
      brandName: brandName.trim() || 'Celoxa Ghana Cloud Systems',
      hideGoogleButton: mode === 'hidden' ? true : hideGoogleButton,
      customClientId: customClientId.trim() || undefined,
      customAuthDomain: customAuthDomain.trim() || undefined,
      showDomainInPrompt,
    };

    systemDatabase.updateGoogleAuthSettings(updated);
    setSettings(updated);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3500);
  };

  const effectiveDisplayDomain = (customDomain || 'celoxaghana.online')
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');

  return (
    <div className="space-y-6">
      
      {/* HEADER BANNER */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-indigo-600/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 rounded-2xl border border-indigo-500/20">
              <KeyRound className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                <span>Google Single Sign-On (SSO) & Domain White-Labeling</span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                  Privacy Shield
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Prevent exposure of backend origin, customize the client-facing domain on the authentication prompt, or completely hide Google SSO to protect site source code.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleSaveSettings}
              className={`px-5 py-2.5 font-extrabold text-xs rounded-xl shadow-lg transition-all flex items-center gap-2 ${
                saveSuccess
                  ? 'bg-emerald-500 text-slate-950 scale-105'
                  : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/25'
              }`}
            >
              {saveSuccess ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>White-Label Settings Saved!</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Save SSO Configuration</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* SECURITY & ORIGIN PROTECTION ALERT */}
        <div className="p-4 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl text-xs space-y-2">
          <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold">
            <ShieldAlert className="w-4 h-4 text-indigo-500" />
            <span>Why Customizing or Hiding the Domain Name Matters</span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
            By default, standard cloud authentication popups display the cloud platform's domain (e.g. <code className="px-1.5 py-0.5 bg-slate-200 dark:bg-slate-800 rounded font-mono text-[10px] text-rose-500">aistudio.com</code> or <code className="px-1.5 py-0.5 bg-slate-200 dark:bg-slate-800 rounded font-mono text-[10px] text-rose-500">firebaseapp.com</code>). 
            To prevent visitors from discovering your site's codebase or infrastructure origin, choose either to <strong className="text-indigo-600 dark:text-indigo-400">Hide Google Login</strong> completely, or <strong className="text-indigo-600 dark:text-indigo-400">Customize to Your Domain ({effectiveDisplayDomain})</strong> using the In-App White-Label SSO flow.
          </p>
        </div>
      </div>

      {/* CORE DECISION: THE FOUR CONFIGURATION MODES */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        
        {/* OPTION 1: HIDE GOOGLE LOGIN COMPLETELY */}
        <div 
          onClick={() => handleSelectMode('hidden')}
          className={`cursor-pointer rounded-3xl p-6 border-2 transition-all relative space-y-3 ${
            mode === 'hidden'
              ? 'border-emerald-500 bg-emerald-500/5 dark:bg-emerald-500/10 shadow-lg shadow-emerald-500/10 ring-1 ring-emerald-500'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className={`p-3 rounded-2xl ${mode === 'hidden' ? 'bg-emerald-500 text-slate-950 font-black' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
                <EyeOff className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <span>Option A: Hide Google Login</span>
                  {mode === 'hidden' && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500 text-slate-950">
                      Active
                    </span>
                  )}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">100% White-Label Native Authentication</p>
              </div>
            </div>
            <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${
              mode === 'hidden' ? 'border-emerald-500 bg-emerald-500 text-slate-950' : 'border-slate-300 dark:border-slate-700'
            }`}>
              {mode === 'hidden' && <Check className="w-3 h-3 stroke-[3]" />}
            </div>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Completely removes the "Continue with Google" button and divider from all visitor login and registration modals. Clients authenticate solely using clean, platform-branded Email & Password, OTP, and 2FA.
          </p>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between text-[10px] font-bold">
            <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> Maximum Privacy & Source Protection
            </span>
            <span className="text-slate-400">Zero External Popups</span>
          </div>
        </div>

        {/* OPTION 2: CUSTOMIZE TO VISITING DOMAIN (IN-APP STEALTH SSO) */}
        <div 
          onClick={() => handleSelectMode('branded_in_app')}
          className={`cursor-pointer rounded-3xl p-6 border-2 transition-all relative space-y-3 ${
            mode === 'branded_in_app'
              ? 'border-indigo-500 bg-indigo-500/5 dark:bg-indigo-500/10 shadow-lg shadow-indigo-500/10 ring-1 ring-indigo-500'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className={`p-3 rounded-2xl ${mode === 'branded_in_app' ? 'bg-indigo-600 text-white font-black' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <span>Option B: Customize to Visiting Domain</span>
                  {mode === 'branded_in_app' && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-indigo-600 text-white">
                      Active
                    </span>
                  )}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">In-App Stealth Single Sign-On (SSO)</p>
              </div>
            </div>
            <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${
              mode === 'branded_in_app' ? 'border-indigo-500 bg-indigo-600 text-white' : 'border-slate-300 dark:border-slate-700'
            }`}>
              {mode === 'branded_in_app' && <Check className="w-3 h-3 stroke-[3]" />}
            </div>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Keeps Google SSO enabled, but replaces the external Google popup with a custom in-app authentication prompt displaying: <strong className="text-indigo-600 dark:text-indigo-400">"Sign in with Google to continue to {effectiveDisplayDomain}"</strong>. Zero external popups to <code className="text-rose-500">aistudio.com</code>.
          </p>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between text-[10px] font-bold">
            <span className="text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> Shows Your Visiting Domain Only
            </span>
            <span className="text-slate-400">Zero aistudio.com Leak</span>
          </div>
        </div>

        {/* OPTION 3: CUSTOM GOOGLE CLOUD OAUTH 2.0 CREDENTIALS */}
        <div 
          onClick={() => handleSelectMode('custom_oauth')}
          className={`cursor-pointer rounded-3xl p-6 border-2 transition-all relative space-y-3 ${
            mode === 'custom_oauth'
              ? 'border-cyan-500 bg-cyan-500/5 dark:bg-cyan-500/10 shadow-lg shadow-cyan-500/10 ring-1 ring-cyan-500'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className={`p-3 rounded-2xl ${mode === 'custom_oauth' ? 'bg-cyan-600 text-white font-black' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
                <Settings className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <span>Option C: Custom Google Cloud OAuth</span>
                  {mode === 'custom_oauth' && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-cyan-600 text-white">
                      Active
                    </span>
                  )}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Verified Corporate Domain Consent Screen</p>
              </div>
            </div>
            <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${
              mode === 'custom_oauth' ? 'border-cyan-500 bg-cyan-600 text-white' : 'border-slate-300 dark:border-slate-700'
            }`}>
              {mode === 'custom_oauth' && <Check className="w-3 h-3 stroke-[3]" />}
            </div>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Connect your own Google Cloud Console OAuth 2.0 Client ID and Custom Authorized Domain (<code className="text-cyan-500">auth.{effectiveDisplayDomain}</code>). Google's official external consent screen will display your registered company name and domain.
          </p>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between text-[10px] font-bold">
            <span className="text-cyan-600 dark:text-cyan-400 flex items-center gap-1">
              <Laptop className="w-3.5 h-3.5" /> Production OAuth 2.0
            </span>
            <span className="text-slate-400">Google Cloud Verified</span>
          </div>
        </div>

        {/* OPTION 4: STANDARD GOOGLE POPUP (LEGACY) */}
        <div 
          onClick={() => handleSelectMode('standard_popup')}
          className={`cursor-pointer rounded-3xl p-6 border-2 transition-all relative space-y-3 ${
            mode === 'standard_popup'
              ? 'border-amber-500 bg-amber-500/5 dark:bg-amber-500/10 shadow-lg shadow-amber-500/10 ring-1 ring-amber-500'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className={`p-3 rounded-2xl ${mode === 'standard_popup' ? 'bg-amber-600 text-white font-black' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
                <RefreshCw className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <span>Option D: Standard External Popup</span>
                  {mode === 'standard_popup' && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-amber-600 text-white">
                      Active
                    </span>
                  )}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Default Cloud Provider Consent Screen</p>
              </div>
            </div>
            <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${
              mode === 'standard_popup' ? 'border-amber-500 bg-amber-600 text-white' : 'border-slate-300 dark:border-slate-700'
            }`}>
              {mode === 'standard_popup' && <Check className="w-3 h-3 stroke-[3]" />}
            </div>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Standard Firebase external browser popup. <strong className="text-rose-500">Note:</strong> Google displays the default project domain (<code className="text-rose-500">aistudio.com</code>) on the consent screen.
          </p>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between text-[10px] font-bold">
            <span className="text-amber-600 dark:text-amber-400 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" /> Shows Default Cloud Host
            </span>
            <span className="text-slate-400">Development Mode Only</span>
          </div>
        </div>

      </div>

      {/* DOMAIN & BRAND CUSTOMIZATION CONTROLS */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6 shadow-sm">
        <div className="border-b border-slate-200 dark:border-slate-800 pb-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Globe className="w-5 h-5 text-indigo-500" />
              <span>Domain & Branding Customization Parameters</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              These values are displayed to visitors on the authentication screen instead of any third-party domain.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAutoDetectHost}
            className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition-all"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Detect Current Visiting Host</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
          
          {/* Custom Domain Input */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
              <span>Client-Facing Domain (Shown to Visitors)</span>
              <span className="text-[10px] text-indigo-500 font-normal">Replaces aistudio.com</span>
            </label>
            <div className="relative">
              <Globe className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={customDomain}
                onChange={(e) => setCustomDomain(e.target.value)}
                placeholder="celoxaghana.online"
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl font-bold font-mono text-indigo-600 dark:text-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <p className="text-[11px] text-slate-500">
              When clients log in, the prompt says: <strong>"Continue to {effectiveDisplayDomain}"</strong>
            </p>
          </div>

          {/* Platform Brand Name */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-700 dark:text-slate-300">
              Platform / Company Brand Name
            </label>
            <input
              type="text"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="Celoxa Ghana Cloud Systems"
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl font-bold text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <p className="text-[11px] text-slate-500">
              Displayed on OAuth single sign-on titles, consent summaries, and system emails.
            </p>
          </div>

          {/* Quick Visibility Switch */}
          <div className="md:col-span-2 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <span className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                {hideGoogleButton ? <EyeOff className="w-4 h-4 text-rose-500" /> : <Eye className="w-4 h-4 text-emerald-500" />}
                <span>Direct Button Toggle: Hide "Continue with Google" on Login & Register</span>
              </span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Immediately remove the button from customer view so only email & password is accepted.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                const nextState = !hideGoogleButton;
                setHideGoogleButton(nextState);
                if (nextState) {
                  setMode('hidden');
                } else if (mode === 'hidden') {
                  setMode('branded_in_app');
                }
              }}
              className={`relative inline-flex h-7 w-14 items-center rounded-full transition-colors focus:outline-none ${
                hideGoogleButton ? 'bg-rose-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-transform ${
                hideGoogleButton ? 'translate-x-8' : 'translate-x-1'
              }`} />
            </button>
          </div>

        </div>

        {/* CUSTOM GOOGLE CLOUD OAUTH FIELDS (Shown if Mode is custom_oauth) */}
        {mode === 'custom_oauth' && (
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4 animate-in fade-in">
            <div className="flex items-center gap-2 text-xs font-black text-cyan-600 dark:text-cyan-400">
              <Settings className="w-4 h-4" />
              <span>Google Cloud Console OAuth 2.0 Credentials</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300">
                  Custom Google OAuth 2.0 Client ID
                </label>
                <input
                  type="text"
                  value={customClientId}
                  onChange={(e) => setCustomClientId(e.target.value)}
                  placeholder="e.g. 1234567890-abcdef.apps.googleusercontent.com"
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-[11px] text-slate-800 dark:text-slate-200"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-slate-300">
                  Custom Authorized Auth Domain (Optional)
                </label>
                <input
                  type="text"
                  value={customAuthDomain}
                  onChange={(e) => setCustomAuthDomain(e.target.value)}
                  placeholder={`auth.${effectiveDisplayDomain}`}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-[11px] text-slate-800 dark:text-slate-200"
                />
              </div>
            </div>
          </div>
        )}

      </div>

      {/* LIVE CLIENT EXPERIENCE SIMULATOR */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-5 text-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-xl border border-emerald-500/30">
              <Laptop className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white">Live Client Experience Simulator</h3>
              <p className="text-[11px] text-slate-400">Real-time visualization of what your clients see when logging in</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onOpenLiveTestModal}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-md shadow-indigo-600/30"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Launch Live Login Modal</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* PREVIEW A: CLIENT LOGIN MODAL BUTTON */}
          <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-slate-400">
              <span>View 1: Client Login Modal Header</span>
              <span className="text-[10px] text-emerald-400 font-mono">
                {hideGoogleButton || mode === 'hidden' ? 'GOOGLE BUTTON HIDDEN' : 'GOOGLE BUTTON ACTIVE'}
              </span>
            </div>

            {hideGoogleButton || mode === 'hidden' ? (
              <div className="p-4 rounded-xl bg-slate-900 border border-dashed border-slate-800 text-center space-y-1.5">
                <ShieldCheck className="w-6 h-6 text-emerald-400 mx-auto" />
                <p className="text-xs font-bold text-slate-200">100% White-Labeled Native Auth Active</p>
                <p className="text-[11px] text-slate-400">
                  Google SSO button is completely hidden from public clients. Visitors only see the email and password inputs.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="w-full py-3 px-4 bg-slate-900 border border-slate-700 rounded-2xl text-white font-extrabold text-xs flex items-center justify-center gap-3">
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                  <span>Continue with Google</span>
                  <span className="text-[10px] text-slate-400 font-normal">({effectiveDisplayDomain})</span>
                </div>

                <div className="relative flex items-center justify-center">
                  <div className="border-t border-slate-800 w-full" />
                  <span className="bg-slate-950 px-2 text-[10px] font-black uppercase tracking-wider text-slate-500 absolute">
                    Or Sign In with Email & Password
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* PREVIEW B: SSO AUTHENTICATION PROMPT */}
          <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-slate-400">
              <span>View 2: Google SSO Authentication Dialog</span>
              <span className="text-[10px] text-indigo-400 font-mono">DOMAIN CUSTOMIZED</span>
            </div>

            <div className="p-4 rounded-xl bg-white text-slate-900 border border-slate-200 space-y-3">
              <div className="flex items-center gap-2">
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <div>
                  <h4 className="text-xs font-black text-slate-900 leading-tight">Sign in with Google</h4>
                  <p className="text-[11px] text-slate-500">
                    to continue to <strong className="text-indigo-600 font-bold">{effectiveDisplayDomain}</strong>
                  </p>
                </div>
              </div>

              <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-[11px] text-slate-600 flex items-center justify-between">
                <span className="font-medium">baffourgideon05@gmail.com</span>
                <span className="text-[10px] font-bold text-indigo-600">Select</span>
              </div>

              <div className="text-[10px] text-slate-400 flex items-center gap-1">
                <Lock className="w-3 h-3 text-emerald-500" />
                <span>Zero third-party domain references • Verified 256-bit TLS OIDC</span>
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* GOOGLE CLOUD CONSOLE PRODUCTION DEPLOYMENT GUIDE */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 space-y-4 shadow-sm">
        <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-3">
          <HelpCircle className="w-5 h-5 text-indigo-500" />
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Guide: Configuring Official Custom Domain in Google Cloud Console
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              For organizations with custom Google Cloud projects deploying to production
            </p>
          </div>
        </div>

        <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
          <div className="p-3.5 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
              <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px]">1</span>
              <span>Open Google Cloud Console OAuth Consent Screen</span>
            </div>
            <p className="text-[11px] text-slate-500 pl-7">
              Visit <a href="https://console.cloud.google.com/apis/credentials/consent" target="_blank" rel="noreferrer" className="text-indigo-500 underline inline-flex items-center gap-0.5">console.cloud.google.com/apis/credentials/consent <ExternalLink className="w-3 h-3" /></a>, select your project, and set your <strong>App Name</strong> to "{brandName}".
            </p>
          </div>

          <div className="p-3.5 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
              <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px]">2</span>
              <span>Add Authorized Domain</span>
            </div>
            <p className="text-[11px] text-slate-500 pl-7">
              Under <strong>Authorized domains</strong>, enter your custom domain: <code className="px-1.5 py-0.5 bg-slate-200 dark:bg-slate-800 rounded font-mono text-indigo-600">{effectiveDisplayDomain}</code>. This tells Google to display your domain name on the sign-in screen.
            </p>
          </div>

          <div className="p-3.5 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
              <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px]">3</span>
              <span>Set Authorized JavaScript Origins & Redirect URIs</span>
            </div>
            <p className="text-[11px] text-slate-500 pl-7">
              In <strong>Credentials &rarr; OAuth 2.0 Client IDs</strong>, add <code className="px-1.5 py-0.5 bg-slate-200 dark:bg-slate-800 rounded font-mono text-indigo-600">https://{effectiveDisplayDomain}</code> to Authorized JavaScript origins.
            </p>
          </div>
        </div>
      </div>

    </div>
  );
};
