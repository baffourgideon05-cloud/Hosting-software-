import React, { useState, useEffect } from 'react';
import { 
  MessageCircle, 
  X, 
  Send, 
  PhoneCall, 
  Sparkles, 
  CheckCircle2, 
  ShieldCheck, 
  ChevronRight,
  Globe,
  Server,
  CreditCard,
  Zap
} from 'lucide-react';
import { systemDatabase } from '../services/systemDatabase';

interface FloatingWhatsAppWidgetProps {
  onNavigateView?: (view: string) => void;
}

export const FloatingWhatsAppWidget: React.FC<FloatingWhatsAppWidgetProps> = ({
  onNavigateView
}) => {
  const [settings, setSettings] = useState(() => systemDatabase.getSettings());
  const [isOpen, setIsOpen] = useState(false);
  const [userQuery, setUserQuery] = useState('');
  const [hasInteracted, setHasInteracted] = useState(false);

  // Sync settings when database updates
  useEffect(() => {
    const unsub = systemDatabase.subscribe((state) => {
      setSettings(state.settings);
    });
    return () => unsub();
  }, []);

  const whatsappConfig = settings?.whatsappSupport || {
    enabled: true,
    phoneNumber: '+233 266842517',
    customMessage: 'Hello Celoxa Cloud Support, I would like assistance with domain registration and hosting packages.',
    agentName: 'Gideon (Celoxa Ghana Support)',
    showFloatingWidget: true,
    buttonPosition: 'bottom-right'
  };

  // If disabled by admin, do not render
  if (whatsappConfig.enabled === false || whatsappConfig.showFloatingWidget === false) {
    return null;
  }

  const rawPhone = (whatsappConfig.phoneNumber || '+233 266842517').replace(/[^0-9]/g, '');
  const agentName = whatsappConfig.agentName || 'Celoxa Ghana Support';

  const quickPrompts = [
    {
      id: 'domains',
      icon: Globe,
      label: 'Domain Registration (.COM, .NET)',
      msg: `Hello ${agentName}, I would like help registering a new domain name (.com, .net or .org) for my business.`
    },
    {
      id: 'hosting',
      icon: Server,
      label: 'Shared cPanel Hosting Plans',
      msg: `Hello ${agentName}, I need guidance choosing the best NVMe Shared Web Hosting package for my website.`
    },
    {
      id: 'payment',
      icon: CreditCard,
      label: 'MTN / Telecel MoMo Payment',
      msg: `Hello ${agentName}, I need assistance completing my order payment via Ghana Mobile Money / Paystack.`
    },
    {
      id: 'migration',
      icon: Zap,
      label: 'Free cPanel Site Migration',
      msg: `Hello ${agentName}, I have an existing website and need your team to migrate it for free to Celoxa Cloud.`
    }
  ];

  const handleSendToWhatsApp = (messageToSend?: string) => {
    const finalMsg = messageToSend || userQuery || whatsappConfig.customMessage || 'Hello Celoxa Ghana Cloud Support, I need assistance.';
    const encoded = encodeURIComponent(finalMsg);
    const url = `https://wa.me/${rawPhone}?text=${encoded}`;
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div 
      id="celoxa-floating-whatsapp-container"
      className={`fixed z-50 transition-all duration-300 font-sans ${
        whatsappConfig.buttonPosition === 'bottom-left' 
          ? 'left-4 sm:left-6 bottom-5 sm:bottom-6' 
          : 'right-4 sm:right-6 bottom-5 sm:bottom-6'
      }`}
    >
      {/* POPUP CHAT CARD */}
      {isOpen && (
        <div 
          id="celoxa-whatsapp-chat-card"
          className="w-[calc(100vw-2rem)] sm:w-96 max-w-sm mb-3 bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-emerald-500/30 overflow-hidden animate-in slide-in-from-bottom-5 duration-300 flex flex-col"
          style={{ maxHeight: 'calc(100vh - 120px)' }}
        >
          {/* HEADER */}
          <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 p-4 text-white relative">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/30 text-white font-black text-sm">
                    <MessageCircle className="w-5 h-5 fill-current text-white" />
                  </div>
                  <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-400 border-2 border-emerald-700 rounded-full animate-pulse" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h4 className="font-extrabold text-sm text-white leading-tight">
                      {agentName}
                    </h4>
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-200" />
                  </div>
                  <p className="text-[11px] text-emerald-100 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-ping" />
                    Online | Replies in seconds (24/7)
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="w-8 h-8 rounded-full bg-black/10 hover:bg-black/20 text-white flex items-center justify-center transition-all"
                aria-label="Close WhatsApp chat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* CHAT BODY */}
          <div className="p-4 bg-slate-50 dark:bg-slate-950/70 overflow-y-auto space-y-3 flex-1 text-xs">
            {/* AGENT WELCOME MESSAGE */}
            <div className="flex items-start gap-2 max-w-[90%]">
              <div className="p-3.5 bg-white dark:bg-slate-800 rounded-2xl rounded-tl-sm shadow-sm border border-slate-200 dark:border-slate-700/80 text-slate-800 dark:text-slate-100 space-y-1.5">
                <div className="font-black text-emerald-600 dark:text-emerald-400 text-[11px] flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Celoxa Instant Desk
                </div>
                <p className="leading-relaxed">
                  Hi there! 👋 Welcome to <strong className="text-slate-900 dark:text-white">Celoxa Ghana Cloud & Domain Registry</strong>.
                </p>
                <p className="text-slate-600 dark:text-slate-300">
                  How can we help you today? Tap any topic below or chat directly on WhatsApp:
                </p>
                <span className="text-[10px] text-slate-400 block text-right pt-0.5 font-mono">
                  Active WhatsApp: {whatsappConfig.phoneNumber}
                </span>
              </div>
            </div>

            {/* QUICK TOPIC BUTTONS */}
            <div className="space-y-1.5 pt-1">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-1">
                Choose Quick Topic:
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {quickPrompts.map((p) => {
                  const Icon = p.icon;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSendToWhatsApp(p.msg)}
                      className="w-full text-left p-2.5 bg-white dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/40 rounded-xl transition-all flex items-center justify-between group shadow-2xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform shrink-0">
                          <Icon className="w-3.5 h-3.5" />
                        </div>
                        <span className="font-bold text-slate-700 dark:text-slate-200 group-hover:text-emerald-600 dark:group-hover:text-emerald-300 truncate">
                          {p.label}
                        </span>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-500 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* INPUT & ACTION BAR */}
          <div className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="relative flex items-center">
              <input
                type="text"
                value={userQuery}
                onChange={(e) => {
                  setUserQuery(e.target.value);
                  setHasInteracted(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSendToWhatsApp();
                  }
                }}
                placeholder="Type your message here..."
                className="w-full pl-3 pr-10 py-2.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
              />
              <button
                type="button"
                onClick={() => handleSendToWhatsApp()}
                className="absolute right-1.5 p-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-all shadow-sm flex items-center justify-center"
                title="Send via WhatsApp"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleSendToWhatsApp()}
                className="flex-1 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 transition-all hover:scale-[1.02]"
              >
                <MessageCircle className="w-4 h-4 fill-current" />
                <span>Open in WhatsApp</span>
              </button>

              <a
                href={`tel:${rawPhone}`}
                className="py-2.5 px-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs rounded-xl border border-slate-300 dark:border-slate-700 transition-all flex items-center gap-1.5 shrink-0"
                title={`Call ${whatsappConfig.phoneNumber}`}
              >
                <PhoneCall className="w-3.5 h-3.5 text-emerald-500" />
                <span className="hidden sm:inline">Direct Call</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* FLOATING TRIGGER BUTTON */}
      <div className="flex items-center gap-2">
        {!isOpen && (
          <div className="hidden sm:flex items-center gap-2 bg-slate-900/90 text-white px-3 py-1.5 rounded-full border border-slate-800 shadow-xl backdrop-blur-md text-xs font-bold animate-in fade-in">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span>Need Help? Chat on WhatsApp</span>
          </div>
        )}

        <button
          type="button"
          id="celoxa-floating-whatsapp-btn"
          onClick={() => setIsOpen(!isOpen)}
          className="relative group p-3.5 sm:p-4 rounded-full bg-gradient-to-tr from-emerald-600 via-emerald-500 to-teal-500 text-white shadow-2xl shadow-emerald-600/50 hover:shadow-emerald-500/70 transition-all duration-300 hover:scale-110 flex items-center justify-center active:scale-95 border-2 border-white/20"
          aria-label="Open WhatsApp live support"
        >
          {/* Pulsing ring animation */}
          <span className="absolute inset-0 rounded-full bg-emerald-400 opacity-40 animate-ping pointer-events-none" />

          {isOpen ? (
            <X className="w-6 h-6 sm:w-7 sm:h-7 relative z-10 transition-transform group-hover:rotate-90" />
          ) : (
            <MessageCircle className="w-6 h-6 sm:w-7 sm:h-7 relative z-10 fill-current" />
          )}

          {/* Unread dot badge */}
          {!isOpen && (
            <span className="absolute top-0 right-0 w-3.5 h-3.5 bg-rose-500 border-2 border-white rounded-full flex items-center justify-center text-[8px] font-black text-white" />
          )}
        </button>
      </div>
    </div>
  );
};
