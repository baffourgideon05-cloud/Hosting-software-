import React, { useState, useEffect } from 'react';
import { 
  Mail, 
  Settings, 
  Send, 
  Eye, 
  Check, 
  X, 
  Edit3, 
  FileText, 
  Layers, 
  Sparkles, 
  RefreshCw,
  ExternalLink,
  Code,
  Palette,
  CheckCircle2,
  Users,
  User,
  AlertCircle,
  Clock,
  Radio,
  Trash2,
  ArrowRight,
  ShieldCheck,
  Megaphone,
  Download,
  Inbox,
  Key
} from 'lucide-react';
import { EmailTemplate, EmailBrandingConfig, EmailOutboxRecord, EmailTemplateId } from '../types';
import { emailTemplateEngine, DEFAULT_TEMPLATES, BRAND_PRESETS, BrandPresetOption } from '../services/emailTemplateEngine';
import { systemDatabase, SystemUser } from '../services/systemDatabase';
import { generatePrintablePdfDocument } from '../services/clientDocumentGenerator';

export const AdminEmailTemplatesManager: React.FC = () => {
  const [templates, setTemplates] = useState<EmailTemplate[]>(() => emailTemplateEngine.getTemplates());
  const [branding, setBranding] = useState<EmailBrandingConfig>(() => emailTemplateEngine.getBranding());
  const [outbox, setOutbox] = useState<EmailOutboxRecord[]>(() => emailTemplateEngine.getOutbox());
  const [users, setUsers] = useState<SystemUser[]>(() => systemDatabase.getUsers());
  
  const [selectedTemplate, setSelectedTemplate] = useState<EmailTemplate | null>(templates[0] || null);
  const [activeTab, setActiveTab] = useState<'templates' | 'compose' | 'smtp' | 'branding' | 'outbox' | 'vault'>('templates');
  const [isEditing, setIsEditing] = useState(false);
  const [editSubject, setEditSubject] = useState('');
  const [editBody, setEditBody] = useState('');
  const [brandPreviewTemplate, setBrandPreviewTemplate] = useState<EmailTemplateId>('PASSWORD_RESET');

  // --- BREVO & SMTP GATEWAY CONFIGURATION STATE ---
  const [smtpConfig, setSmtpConfig] = useState({
    host: 'smtp-relay.brevo.com',
    port: 587,
    secure: false,
    user: '',
    pass: '',
    fromName: 'Celoxa Ghana Cloud Systems',
    fromEmail: 'admin@celoxaghana.online',
    replyTo: 'admin@celoxaghana.online',
    provider: 'brevo_smtp' as 'brevo_api' | 'brevo_smtp' | 'gmail' | 'sendgrid' | 'mailgun' | 'custom',
    brevoApiKey: '',
    brevoSenderName: 'Celoxa Ghana Cloud Systems',
    brevoSenderEmail: 'admin@celoxaghana.online',
  });
  const [smtpStatus, setSmtpStatus] = useState<any>(null);
  const [smtpLoading, setSmtpLoading] = useState(false);
  const [smtpSaving, setSmtpSaving] = useState(false);
  const [smtpSaveMessage, setSmtpSaveMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [testSmtpEmail, setTestSmtpEmail] = useState('baffourgideon05@gmail.com');
  const [testSmtpLoading, setTestSmtpLoading] = useState(false);
  const [testSmtpResult, setTestSmtpResult] = useState<any>(null);
  const [serverEmailLogs, setServerEmailLogs] = useState<any[]>([]);

  // --- IN-WEBSITE NOTIFICATION VAULT ADMIN AUDIT ---
  const [vaultMessages, setVaultMessages] = useState<any[]>([]);
  const [vaultLoading, setVaultLoading] = useState(false);
  const [selectedVaultItem, setSelectedVaultItem] = useState<any | null>(null);
  const [vaultCategoryFilter, setVaultCategoryFilter] = useState<string>('all');
  
  // Preview Variables for Automated Template Sandbox
  const [previewVars, setPreviewVars] = useState<Record<string, string>>({
    customerName: 'Kwame Mensah',
    customerEmail: 'kwame.mensah@enterpriseghana.com',
    invoiceNumber: 'INV-100239',
    orderId: 'ORD-100239',
    amount: '18.50',
    currency: 'GH₵',
    domain: 'enterpriseghana.com',
    packageName: 'NVMe Starter Cloud Hosting',
    cpanelUser: 'enterpris',
    cpanelPassword: 'Pass#Celoxa2026!',
    cpanelUrl: 'https://whm01.accra.celoxaghana.online:2083',
    serverIp: '154.160.10.45',
    serverHostname: 'whm01.accra.celoxaghana.online',
    nameserver1: 'ns1.celoxaghana.online',
    nameserver2: 'ns2.celoxaghana.online',
    phpVersion: 'PHP 8.3',
    paymentMethod: 'Custom Mobile Money (MTN MoMo)',
    approvedBy: 'Gideon Baffour (Admin)',
    date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
    dueDate: new Date(Date.now() + 7 * 86400000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
    viewInvoiceUrl: '#',
    years: '1',
    registrarName: 'Celoxa Ghana Internal Registry',
    nameservers: 'ns1.celoxaghana.online, ns2.celoxaghana.online',
    manageDnsUrl: '#',
    paymentInstructions: 'Transfer to MTN MoMo 0244123456 (Celoxa Cloud Ltd). Reference: INV-100239',
    accountType: 'Client Account',
    verificationToken: 'vtok_abc123demo',
    verificationUrl: 'https://celoxaghana.online?verify=vtok_abc123demo',
    portalUrl: 'https://celoxaghana.online',
    loginUrl: 'https://celoxaghana.online',
  });

  const [testEmailRecipient, setTestEmailRecipient] = useState('admin@celoxaghana.online');
  const [sendSuccess, setSendSuccess] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // --- CUSTOM EMAIL COMPOSER STATE ---
  const [recipientType, setRecipientType] = useState<'client' | 'broadcast' | 'manual'>('client');
  const [selectedClientUserId, setSelectedClientUserId] = useState<string>('');
  const [manualEmail, setManualEmail] = useState('');
  const [manualName, setManualName] = useState('');
  const [customSubject, setCustomSubject] = useState('Important Update regarding your Celoxa Cloud Account');
  const [customMessage, setCustomMessage] = useState(
    'Hello,\n\nWe are reaching out to let you know about upcoming system maintenance and performance optimizations on our Accra Cloud cluster.\n\nAll services will continue operating with zero downtime. If you have questions or require custom assistance, please reply directly or reach our 24/7 technical desk.'
  );
  const [customPriority, setCustomPriority] = useState<'normal' | 'urgent' | 'important'>('normal');
  const [customCtaLabel, setCustomCtaLabel] = useState('Open Client Portal');
  const [customCtaUrl, setCustomCtaUrl] = useState('https://celoxaghana.online');
  const [customSending, setCustomSending] = useState(false);
  const [customSendResult, setCustomSendResult] = useState<{ success: boolean; message: string; count?: number } | null>(null);

  // Outbox modal preview state
  const [inspectedOutboxItem, setInspectedOutboxItem] = useState<EmailOutboxRecord | null>(null);

  useEffect(() => {
    const unsub = emailTemplateEngine.subscribe(() => {
      setTemplates(emailTemplateEngine.getTemplates());
      setBranding(emailTemplateEngine.getBranding());
      setOutbox(emailTemplateEngine.getOutbox());
    });
    return unsub;
  }, []);

  useEffect(() => {
    setUsers(systemDatabase.getUsers());
  }, [activeTab]);

  useEffect(() => {
    if (users.length > 0 && !selectedClientUserId) {
      const firstClient = users.find(u => u.role === 'client') || users[0];
      if (firstClient) {
        setSelectedClientUserId(firstClient.id);
      }
    }
  }, [users, selectedClientUserId]);

  useEffect(() => {
    if (selectedTemplate) {
      setEditSubject(selectedTemplate.subjectTemplate);
      setEditBody(selectedTemplate.bodyTemplate);
    }
  }, [selectedTemplate]);

  const handleSaveTemplate = () => {
    if (!selectedTemplate) return;
    emailTemplateEngine.saveTemplate({
      ...selectedTemplate,
      subjectTemplate: editSubject,
      bodyTemplate: editBody,
    });
    setSaveSuccess(true);
    setIsEditing(false);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  const handleSaveBranding = (e: React.FormEvent) => {
    e.preventDefault();
    emailTemplateEngine.saveBrandingConfig(branding);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  const handleApplyBrandPreset = (preset: BrandPresetOption) => {
    const updated: EmailBrandingConfig = {
      ...branding,
      companyName: preset.companyName,
      brandTagline: preset.tagline,
      logoUrl: preset.logoUrl,
      primaryColor: preset.primaryColor,
      accentColor: preset.accentColor,
      headerBgColor: preset.headerBgColor,
      buttonStyle: preset.buttonStyle,
      brandPreset: preset.id,
    };
    setBranding(updated);
  };

  const fetchSmtpConfig = async () => {
    setSmtpLoading(true);
    try {
      const res = await fetch('/api/email/config');
      if (res.ok) {
        const data = await res.json();
        if (data.config) {
          setSmtpStatus(data.config);
          setSmtpConfig(prev => ({
            ...prev,
            host: data.config.host || prev.host,
            port: data.config.port || prev.port,
            secure: data.config.secure !== undefined ? data.config.secure : prev.secure,
            user: data.config.user || prev.user,
            fromName: data.config.fromName || prev.fromName,
            fromEmail: data.config.fromEmail || prev.fromEmail,
            replyTo: data.config.replyTo || prev.replyTo,
            provider: data.config.provider || prev.provider,
            brevoSenderName: data.config.brevoSenderName || prev.brevoSenderName,
            brevoSenderEmail: data.config.brevoSenderEmail || prev.brevoSenderEmail,
          }));
        }
      }
    } catch (e) {
      console.warn('Failed to load SMTP config:', e);
    } finally {
      setSmtpLoading(false);
    }
  };

  const fetchServerLogs = async () => {
    try {
      const res = await fetch('/api/email/logs');
      if (res.ok) {
        const data = await res.json();
        if (data.logs) {
          setServerEmailLogs(data.logs);
        }
      }
    } catch (e) {
      console.warn('Failed to fetch server logs:', e);
    }
  };

  const fetchVaultMessages = async () => {
    setVaultLoading(true);
    try {
      const res = await fetch('/api/email/internal-messages');
      if (res.ok) {
        const data = await res.json();
        if (data.messages) {
          setVaultMessages(data.messages);
        }
      }
    } catch (e) {
      console.warn('Failed to fetch internal vault messages:', e);
    } finally {
      setVaultLoading(false);
    }
  };

  useEffect(() => {
    fetchSmtpConfig();
    fetchServerLogs();
    fetchVaultMessages();
  }, []);

  const handleApplyPreset = (provider: 'brevo_api' | 'brevo_smtp' | 'gmail' | 'sendgrid' | 'mailgun' | 'cpanel') => {
    if (provider === 'brevo_api') {
      setSmtpConfig(prev => ({
        ...prev,
        provider: 'brevo_api',
        brevoSenderName: 'Celoxa Ghana Cloud Systems',
        brevoSenderEmail: prev.brevoSenderEmail || 'notifications@celoxaghana.online',
      }));
    } else if (provider === 'brevo_smtp') {
      setSmtpConfig(prev => ({
        ...prev,
        host: 'smtp-relay.brevo.com',
        port: 587,
        secure: false,
        user: '91f058001@smtp-brevo.com',
        fromName: prev.fromName || 'Celoxa Ghana Cloud Systems',
        fromEmail: 'baffourgideon05@gmail.com',
        brevoSenderName: 'Celoxa Ghana Cloud Systems',
        brevoSenderEmail: 'baffourgideon05@gmail.com',
        provider: 'brevo_smtp',
      }));
    } else if (provider === 'gmail') {
      setSmtpConfig(prev => ({
        ...prev,
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        provider: 'gmail',
      }));
    } else if (provider === 'sendgrid') {
      setSmtpConfig(prev => ({
        ...prev,
        host: 'smtp.sendgrid.net',
        port: 587,
        secure: false,
        user: 'apikey',
        provider: 'sendgrid',
      }));
    } else if (provider === 'mailgun') {
      setSmtpConfig(prev => ({
        ...prev,
        host: 'smtp.mailgun.org',
        port: 587,
        secure: false,
        provider: 'mailgun',
      }));
    } else if (provider === 'cpanel') {
      setSmtpConfig(prev => ({
        ...prev,
        host: 'mail.celoxaghana.online',
        port: 465,
        secure: true,
        provider: 'custom',
      }));
    }
  };

  const handleSaveSmtpSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSmtpSaving(true);
    setSmtpSaveMessage(null);
    try {
      const res = await fetch('/api/email/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(smtpConfig),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSmtpSaveMessage({ type: 'success', text: 'Brevo API & SMTP Gateway settings saved and active!' });
        setSmtpStatus(data.config);
      } else {
        setSmtpSaveMessage({ type: 'error', text: data.error || 'Failed to save email settings.' });
      }
    } catch (err: any) {
      setSmtpSaveMessage({ type: 'error', text: err?.message || 'Network communication error.' });
    } finally {
      setSmtpSaving(false);
      setTimeout(() => setSmtpSaveMessage(null), 4000);
    }
  };

  const handleExecuteLiveTestEmail = async () => {
    if (!testSmtpEmail || !testSmtpEmail.includes('@')) {
      setTestSmtpResult({ success: false, error: 'Please enter a valid target email address.' } as any);
      return;
    }
    setTestSmtpLoading(true);
    setTestSmtpResult(null);
    try {
      const res = await fetch('/api/email/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          testRecipient: testSmtpEmail.trim(),
          customConfig: (smtpConfig.pass || smtpConfig.brevoApiKey) ? smtpConfig : undefined,
        }),
      });
      const data = await res.json();
      setTestSmtpResult(data);
      fetchServerLogs();
      fetchVaultMessages();
    } catch (err: any) {
      setTestSmtpResult({
        success: false,
        message: `Connection failed: ${err.message || 'Network timeout'}`,
      });
    } finally {
      setTestSmtpLoading(false);
    }
  };

  const handleSendTestEmail = () => {
    if (!selectedTemplate) return;
    emailTemplateEngine.dispatchEmail({
      templateId: selectedTemplate.id,
      recipientEmail: testEmailRecipient,
      recipientName: previewVars.customerName || 'Test Customer',
      variables: previewVars,
      relatedOrderId: 'TEST-ORD-001',
    });
    setSendSuccess(true);
    setTimeout(() => setSendSuccess(false), 3000);
  };

  const handleDispatchCustomEmail = (e: React.FormEvent) => {
    e.preventDefault();
    setCustomSending(true);
    setCustomSendResult(null);

    const currentUser = systemDatabase.getCurrentUser();
    const adminName = currentUser?.fullName || 'Celoxa Cloud Administrator';

    try {
      if (recipientType === 'broadcast') {
        const clientRecipients = users
          .filter(u => u.role === 'client')
          .map(u => ({ email: u.email, fullName: u.fullName }));
        
        const result = emailTemplateEngine.broadcastCustomEmail({
          recipients: clientRecipients,
          subject: customSubject,
          message: customMessage,
          priority: customPriority === 'urgent' ? 'urgent' : customPriority === 'important' ? 'high' : 'normal',
          actionButtonText: customCtaLabel.trim() || undefined,
          actionButtonUrl: customCtaUrl.trim() || undefined,
          adminSenderName: adminName,
        });
        setCustomSendResult({
          success: true,
          message: `Broadcast successfully dispatched to ${result.length} registered clients!`,
          count: result.length,
        });
      } else if (recipientType === 'client') {
        const clientUser = users.find(u => u.id === selectedClientUserId);
        if (!clientUser) {
          setCustomSendResult({ success: false, message: 'Please select a valid registered client from the list.' });
          setCustomSending(false);
          return;
        }
        emailTemplateEngine.dispatchCustomEmail({
          recipientEmail: clientUser.email,
          recipientName: clientUser.fullName,
          subject: customSubject,
          message: customMessage,
          priority: customPriority === 'urgent' ? 'urgent' : customPriority === 'important' ? 'high' : 'normal',
          actionButtonText: customCtaLabel.trim() || undefined,
          actionButtonUrl: customCtaUrl.trim() || undefined,
          adminSenderName: adminName,
        });
        setCustomSendResult({
          success: true,
          message: `Custom email message successfully dispatched to ${clientUser.fullName} (${clientUser.email})!`,
        });
      } else {
        // Manual email
        if (!manualEmail || !manualEmail.includes('@')) {
          setCustomSendResult({ success: false, message: 'Please enter a valid recipient email address.' });
          setCustomSending(false);
          return;
        }
        emailTemplateEngine.dispatchCustomEmail({
          recipientEmail: manualEmail.trim().toLowerCase(),
          recipientName: manualName.trim() || manualEmail.split('@')[0],
          subject: customSubject,
          message: customMessage,
          priority: customPriority === 'urgent' ? 'urgent' : customPriority === 'important' ? 'high' : 'normal',
          actionButtonText: customCtaLabel.trim() || undefined,
          actionButtonUrl: customCtaUrl.trim() || undefined,
          adminSenderName: adminName,
        });
        setCustomSendResult({
          success: true,
          message: `Custom email message successfully dispatched to ${manualEmail}!`,
        });
      }
    } catch (err: any) {
      setCustomSendResult({
        success: false,
        message: err?.message || 'Failed to dispatch email.',
      });
    } finally {
      setCustomSending(false);
      setTimeout(() => {
        setOutbox(emailTemplateEngine.getOutbox());
      }, 100);
    }
  };

  const renderedPreview = selectedTemplate
    ? emailTemplateEngine.renderEmail(selectedTemplate.id, previewVars)
    : { subject: '', html: '' };

  // Live preview for custom email
  const selectedUserObj = users.find(u => u.id === selectedClientUserId);
  const targetRecipientName = recipientType === 'client' 
    ? (selectedUserObj?.fullName || 'Kwame Mensah') 
    : recipientType === 'manual' ? (manualName || 'Client') : 'Valued Client';
  const targetRecipientEmail = recipientType === 'client'
    ? (selectedUserObj?.email || 'client@example.com')
    : recipientType === 'manual' ? (manualEmail || 'client@example.com') : 'All Registered Clients';

  const customEmailPreviewHtml = emailTemplateEngine.renderEmail('ADMIN_CUSTOM_MESSAGE', {
    customerName: targetRecipientName,
    subject: customSubject,
    customMessage: customMessage.replace(/\n/g, '<br/>'),
    priorityNotice: customPriority !== 'normal' 
      ? `<div style="background-color: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 12px 16px; margin-bottom: 20px; color: #991b1b; font-size: 13px; font-weight: bold;">⚠️ ${customPriority.toUpperCase()} PRIORITY NOTIFICATION</div>` 
      : '',
    ctaSection: customCtaLabel.trim() 
      ? `<table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin: 24px 0 10px 0;"><tr><td align="center"><a href="${customCtaUrl.trim() || '#'}" style="background-color: #4f46e5; color: #ffffff; padding: 12px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 14px; display: inline-block;">${customCtaLabel.trim()}</a></td></tr></table>` 
      : '',
    sentByAdmin: systemDatabase.getCurrentUser()?.fullName || 'Celoxa Cloud Administrator',
    date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 via-rose-950/30 to-slate-900 border border-slate-800 rounded-3xl p-6 relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 text-rose-400 text-xs font-bold uppercase tracking-wider mb-1">
              <Mail className="w-4 h-4" />
              <span>Automated & Custom Client Email Engine</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white">Email Notification Center & Direct Message Dispatcher</h1>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl">
              Automatic transactional emails are sent directly to clients when they register accounts, receive invoices, order hosting, or open support tickets. Administrators can also send custom branded messages and announcements.
            </p>
          </div>

          {/* Tab Navigation */}
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-950/80 p-1.5 rounded-2xl border border-slate-800">
            <button
              onClick={() => setActiveTab('templates')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'templates' ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Templates ({templates.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('compose')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'compose' ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send Custom Email</span>
            </button>
            <button
              onClick={() => {
                setActiveTab('smtp');
                fetchSmtpConfig();
                fetchServerLogs();
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'smtp' ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Brevo API &amp; SMTP</span>
              {smtpStatus?.hasBrevoApiKey || smtpStatus?.isConfigured ? (
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              ) : (
                <span className="w-2 h-2 rounded-full bg-amber-400" />
              )}
            </button>
            <button
              onClick={() => {
                setActiveTab('vault');
                fetchVaultMessages();
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'vault' ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Inbox className="w-3.5 h-3.5" />
              <span>In-Website Vault ({vaultMessages.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('branding')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'branding' ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              <span>Brand Theme</span>
            </button>
            <button
              onClick={() => setActiveTab('outbox')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'outbox' ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Outbox Logs ({outbox.length})</span>
            </button>
          </div>
        </div>
      </div>

      {saveSuccess && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 rounded-2xl text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>Email template and brand settings saved successfully!</span>
        </div>
      )}

      {/* TAB 1: AUTOMATED TEMPLATES */}
      {activeTab === 'templates' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Template List */}
          <div className="lg:col-span-1 space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                Automated System Templates
              </span>
              <span className="text-[10px] text-slate-500 font-bold">{templates.length} Active</span>
            </div>
            {templates.map((tpl) => {
              const isSelected = selectedTemplate?.id === tpl.id;
              return (
                <div
                  key={tpl.id}
                  onClick={() => {
                    setSelectedTemplate(tpl);
                    setIsEditing(false);
                  }}
                  className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900 border-rose-500 shadow-md shadow-rose-500/10'
                      : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-white">{tpl.name}</span>
                    <span
                      className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                        tpl.category === 'auth'
                          ? 'bg-purple-500/10 text-purple-400 border border-purple-500/30'
                          : tpl.category === 'hosting'
                          ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30'
                          : tpl.category === 'domain'
                          ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/30'
                          : tpl.category === 'support'
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                          : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                      }`}
                    >
                      {tpl.category}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{tpl.description}</p>
                </div>
              );
            })}
          </div>

          {/* Right: Template Editor / Live Responsive Preview */}
          <div className="lg:col-span-2 space-y-6">
            {selectedTemplate && (
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
                  <div>
                    <h2 className="text-base font-black text-white">{selectedTemplate.name}</h2>
                    <span className="text-xs font-mono text-slate-400">Trigger: {selectedTemplate.id}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setIsEditing(!isEditing)}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      {isEditing ? 'View Live Preview' : 'Edit Markup & Variables'}
                    </button>
                    {isEditing && (
                      <button
                        onClick={handleSaveTemplate}
                        className="px-4 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-black shadow-lg shadow-rose-600/30 transition-all"
                      >
                        Save Template
                      </button>
                    )}
                  </div>
                </div>

                {isEditing ? (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1.5">Subject Line Template</label>
                      <input
                        type="text"
                        value={editSubject}
                        onChange={(e) => setEditSubject(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono outline-none focus:border-rose-500"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-bold text-slate-300">HTML Body Markup</label>
                        <span className="text-[11px] text-slate-500">Insert variables with {'{variableName}'}</span>
                      </div>
                      <textarea
                        rows={12}
                        value={editBody}
                        onChange={(e) => setEditBody(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-200 font-mono outline-none focus:border-rose-500 leading-relaxed"
                      />
                    </div>

                    {/* Supported Variables Badges */}
                    <div>
                      <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                        Supported Tokens in this Template
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedTemplate.variables.map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => setEditBody((prev) => `${prev} {${v}}`)}
                            className="px-2.5 py-1 bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white rounded-lg text-[11px] font-mono transition-all"
                          >
                            +{'{'}{v}{'}'}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Rendered Subject */}
                    <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-2xl">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Subject:</span>
                      <span className="text-xs font-bold text-white mt-0.5 block">{renderedPreview.subject}</span>
                    </div>

                    {/* HTML Preview Sandbox */}
                    <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden p-2 sm:p-4">
                      <div
                        className="email-preview-container max-w-full overflow-x-auto"
                        dangerouslySetInnerHTML={{ __html: renderedPreview.html }}
                      />
                    </div>

                    {/* Test Send Dispatcher */}
                    <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <span className="text-xs font-bold text-white block">Send Live Test Email</span>
                        <span className="text-[11px] text-slate-400">Dispatches simulated preview to outbox and logs</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="email"
                          value={testEmailRecipient}
                          onChange={(e) => setTestEmailRecipient(e.target.value)}
                          placeholder="your@email.com"
                          className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white outline-none focus:border-rose-500 w-48"
                        />
                        <button
                          onClick={handleSendTestEmail}
                          className="px-4 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md transition-all"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Send Test</span>
                        </button>
                      </div>
                    </div>

                    {sendSuccess && (
                      <p className="text-xs text-emerald-400 font-bold text-right">
                        ✓ Test email dispatched to outbox!
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: COMPOSE & SEND CUSTOM EMAIL */}
      {activeTab === 'compose' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Form: 7 Columns */}
          <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-6">
            <div>
              <div className="flex items-center gap-2 text-indigo-400 text-xs font-bold uppercase tracking-wider mb-1">
                <Megaphone className="w-4 h-4" />
                <span>Admin Custom Dispatch Tool</span>
              </div>
              <h2 className="text-lg font-black text-white">Compose Custom Client Email</h2>
              <p className="text-xs text-slate-400 mt-1">
                Send direct branded emails to specific clients or broadcast system announcements to all registered users.
              </p>
            </div>

            <form onSubmit={handleDispatchCustomEmail} className="space-y-5">
              {/* Recipient Target Selection */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-300">Recipient Mode</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setRecipientType('client')}
                    className={`p-3 rounded-2xl border text-left transition-all ${
                      recipientType === 'client'
                        ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-sm'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-xs">
                      <User className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Registered Client</span>
                    </div>
                    <span className="text-[10px] text-slate-500 mt-0.5 block">Select from system users</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRecipientType('broadcast')}
                    className={`p-3 rounded-2xl border text-left transition-all ${
                      recipientType === 'broadcast'
                        ? 'bg-rose-600/20 border-rose-500 text-white shadow-sm'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-xs">
                      <Users className="w-3.5 h-3.5 text-rose-400" />
                      <span>All Clients</span>
                    </div>
                    <span className="text-[10px] text-slate-500 mt-0.5 block">Broadcast to all clients</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRecipientType('manual')}
                    className={`p-3 rounded-2xl border text-left transition-all ${
                      recipientType === 'manual'
                        ? 'bg-emerald-600/20 border-emerald-500 text-white shadow-sm'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-xs">
                      <Mail className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Manual Email</span>
                    </div>
                    <span className="text-[10px] text-slate-500 mt-0.5 block">Enter custom address</span>
                  </button>
                </div>
              </div>

              {/* Client Dropdown or Manual Inputs */}
              {recipientType === 'client' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-300">Select Client Account</label>
                  <select
                    value={selectedClientUserId}
                    onChange={(e) => setSelectedClientUserId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-indigo-500"
                  >
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.fullName} ({u.email}) - {u.role.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {recipientType === 'manual' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-300">Recipient Email Address</label>
                    <input
                      type="email"
                      required
                      value={manualEmail}
                      onChange={(e) => setManualEmail(e.target.value)}
                      placeholder="client@company.com"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-300">Recipient Full Name</label>
                    <input
                      type="text"
                      value={manualName}
                      onChange={(e) => setManualName(e.target.value)}
                      placeholder="Kwame Mensah"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              )}

              {recipientType === 'broadcast' && (
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-2xl text-xs text-amber-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>
                    This message will be automatically generated and queued for all {users.filter(u => u.role === 'client').length} active client accounts.
                  </span>
                </div>
              )}

              {/* Subject & Priority */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-xs font-bold text-slate-300">Email Subject Line</label>
                  <input
                    type="text"
                    required
                    value={customSubject}
                    onChange={(e) => setCustomSubject(e.target.value)}
                    placeholder="Enter email subject..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-300">Priority Level</label>
                  <select
                    value={customPriority}
                    onChange={(e) => setCustomPriority(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                  >
                    <option value="normal">Normal Notice</option>
                    <option value="important">Important Info</option>
                    <option value="urgent">Urgent Alert</option>
                  </select>
                </div>
              </div>

              {/* Message Body */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-300">Message Content</label>
                  <span className="text-[11px] text-slate-500">Supports multi-paragraph formatting</span>
                </div>
                <textarea
                  rows={6}
                  required
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                  placeholder="Type your message to the client..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-200 outline-none focus:border-indigo-500 leading-relaxed"
                />
              </div>

              {/* Optional Call to Action Button */}
              <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300">Optional Call-to-Action (CTA) Button</span>
                  <span className="text-[10px] text-slate-500">Embedded in branded email envelope</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Button Label</label>
                    <input
                      type="text"
                      value={customCtaLabel}
                      onChange={(e) => setCustomCtaLabel(e.target.value)}
                      placeholder="e.g. View Service in Portal"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Destination URL</label>
                    <input
                      type="text"
                      value={customCtaUrl}
                      onChange={(e) => setCustomCtaUrl(e.target.value)}
                      placeholder="https://celoxaghana.online"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>

              {/* Submit Dispatch */}
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-indigo-400" />
                  <span>Sender: {systemDatabase.getCurrentUser()?.fullName || 'Super Administrator'}</span>
                </div>

                <button
                  type="submit"
                  disabled={customSending}
                  className="w-full sm:w-auto px-6 py-2.5 bg-gradient-to-r from-rose-600 to-indigo-600 hover:from-rose-500 hover:to-indigo-500 text-white rounded-xl text-xs font-black shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>{customSending ? 'Dispatching...' : recipientType === 'broadcast' ? 'Broadcast to All Clients' : 'Dispatch Email to Client'}</span>
                </button>
              </div>

              {customSendResult && (
                <div
                  className={`p-4 rounded-2xl text-xs font-bold flex items-center gap-2 ${
                    customSendResult.success
                      ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400'
                      : 'bg-rose-500/10 border border-rose-500/30 text-rose-400'
                  }`}
                >
                  {customSendResult.success ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                  <span>{customSendResult.message}</span>
                </div>
              )}
            </form>
          </div>

          {/* Right Live Preview: 5 Columns */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Live Envelope Preview</h3>
                  <span className="text-[11px] text-slate-500">Recipient: {targetRecipientEmail}</span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/30">
                  Branded Template
                </span>
              </div>

              {/* Rendered Subject */}
              <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-xl">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Subject:</span>
                <span className="text-xs font-bold text-white mt-0.5 block">{customSubject}</span>
              </div>

              {/* Rendered HTML Container */}
              <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden p-2 max-h-[520px] overflow-y-auto">
                <div
                  className="email-preview-container text-xs"
                  dangerouslySetInnerHTML={{ __html: customEmailPreviewHtml.html }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: BREVO API & SMTP GATEWAY CONFIGURATION */}
      {activeTab === 'smtp' && (
        <div className="space-y-6">
          {/* Status & Diagnostic Overview */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Card 1: Brevo API v3 Engine */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Brevo API Engine</span>
                {smtpStatus?.hasBrevoApiKey || smtpConfig.brevoApiKey ? (
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Brevo API Connected</span>
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-500/10 text-blue-400 border border-blue-500/30 flex items-center gap-1.5">
                    <Key className="w-3.5 h-3.5" />
                    <span>API Key Ready to Setup</span>
                  </span>
                )}
              </div>
              <div className="pt-1">
                <div className="text-base font-black text-white flex items-center gap-2">
                  <span className="text-blue-400 font-mono text-sm">POST</span>
                  <span className="truncate">api.brevo.com/v3/smtp/email</span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Provider Mode: <span className="text-rose-400 font-bold uppercase">{smtpConfig.provider.replace('_', ' ')}</span>
                </p>
              </div>
            </div>

            {/* Card 2: Sender Identity */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-2">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Sender Identity</span>
              <div className="pt-1">
                <div className="text-sm font-bold text-white truncate">{smtpConfig.brevoSenderName || smtpConfig.fromName}</div>
                <div className="text-xs font-mono text-emerald-400 truncate mt-0.5">&lt;{smtpConfig.brevoSenderEmail || smtpConfig.fromEmail}&gt;</div>
                <div className="text-[11px] text-slate-500 mt-1">Reply-To: {smtpConfig.replyTo}</div>
              </div>
            </div>

            {/* Card 3: Dual-Delivery & In-Website Vault */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">In-Website Vault</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/30">
                  Dual-Dispatch Active
                </span>
              </div>
              <div className="pt-1">
                <div className="text-sm font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Guaranteed Client Fallback</span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Every invoice, receipt, and notification is archived inside the customer's portal with vector PDF download capabilities.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Configuration Form & Presets (7 cols) */}
            <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-6">
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-black text-white flex items-center gap-2">
                    <Settings className="w-4 h-4 text-rose-500" />
                    <span>Brevo (B-R-E-V-O) &amp; Outbound Gateway Settings</span>
                  </h2>
                  <button
                    onClick={() => {
                      fetchSmtpConfig();
                      fetchServerLogs();
                    }}
                    disabled={smtpLoading}
                    className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${smtpLoading ? 'animate-spin' : ''}`} />
                    <span>Reload</span>
                  </button>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Configure your live Brevo REST API system and SMTP relay for transactional emails, invoices, and client alerts.
                </p>
              </div>

              {/* Quick Presets */}
              <div className="space-y-2">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                  Quick Provider Presets
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleApplyPreset('brevo_api')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border ${
                      smtpConfig.provider === 'brevo_api'
                        ? 'bg-blue-600/30 text-blue-300 border-blue-500/60 shadow-lg shadow-blue-500/20'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <span>⚡ Brevo Live REST API (Recommended)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPreset('brevo_smtp')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border ${
                      smtpConfig.provider === 'brevo_smtp'
                        ? 'bg-blue-600/20 text-blue-300 border-blue-500/40'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <span>🔵 Brevo SMTP Relay (Port 587)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPreset('gmail')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border ${
                      smtpConfig.provider === 'gmail'
                        ? 'bg-rose-600/20 text-rose-300 border-rose-500/40'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <span>🔴 Gmail SMTP (Port 465 SSL)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPreset('sendgrid')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border ${
                      smtpConfig.provider === 'sendgrid'
                        ? 'bg-cyan-600/20 text-cyan-300 border-cyan-500/40'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <span>🔷 SendGrid</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPreset('cpanel')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border ${
                      smtpConfig.provider === 'custom'
                        ? 'bg-amber-600/20 text-amber-300 border-amber-500/40'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <span>🔶 cPanel Webmail</span>
                  </button>
                </div>
              </div>

              {smtpSaveMessage && (
                <div
                  className={`p-3.5 rounded-2xl text-xs font-bold flex items-center gap-2.5 animate-in fade-in ${
                    smtpSaveMessage.type === 'success'
                      ? 'bg-emerald-950/60 border border-emerald-800/80 text-emerald-300'
                      : 'bg-rose-950/60 border border-rose-800/80 text-rose-300'
                  }`}
                >
                  {smtpSaveMessage.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  )}
                  <span>{smtpSaveMessage.text}</span>
                </div>
              )}

              <form onSubmit={handleSaveSmtpSettings} className="space-y-5">
                {/* 1. BREVO REST API CONFIGURATION SECTION */}
                <div className="p-4 bg-blue-950/20 border border-blue-900/40 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Key className="w-4 h-4 text-blue-400" />
                      <span className="text-xs font-black text-white uppercase tracking-wider">
                        Brevo Live REST API System
                      </span>
                    </div>
                    <a
                      href="https://app.brevo.com/settings/keys/api"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-blue-400 hover:text-blue-300 flex items-center gap-1 underline"
                    >
                      <span>Get Brevo API Key</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Brevo API Key (Master v3 Key)
                    </label>
                    <input
                      type="password"
                      value={smtpConfig.brevoApiKey}
                      onChange={(e) => setSmtpConfig({ ...smtpConfig, brevoApiKey: e.target.value })}
                      placeholder={smtpStatus?.hasBrevoApiKey ? (smtpStatus.maskedBrevoApiKey || '•••••••••••••••• (Saved in Server)') : 'xkeysib-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-blue-500 font-mono"
                    />
                    <p className="text-[10px] text-slate-500 mt-1">
                      Connecting via Brevo REST API (<code className="text-blue-300">https://api.brevo.com/v3/smtp/email</code>) bypasses local port restrictions and guarantees direct delivery.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">Brevo Sender Name</label>
                      <input
                        type="text"
                        value={smtpConfig.brevoSenderName}
                        onChange={(e) => setSmtpConfig({ ...smtpConfig, brevoSenderName: e.target.value })}
                        placeholder="Celoxa Ghana Cloud Systems"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-bold text-slate-300">Brevo Verified Sender Email</label>
                        <button
                          type="button"
                          onClick={() => setSmtpConfig({ ...smtpConfig, brevoSenderEmail: 'baffourgideon05@gmail.com' })}
                          className="text-[10px] text-blue-400 hover:text-blue-300 font-bold underline"
                        >
                          Use baffourgideon05@gmail.com
                        </button>
                      </div>
                      <input
                        type="email"
                        value={smtpConfig.brevoSenderEmail}
                        onChange={(e) => setSmtpConfig({ ...smtpConfig, brevoSenderEmail: e.target.value })}
                        placeholder="baffourgideon05@gmail.com"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-blue-500 font-mono"
                      />
                      <p className="text-[10px] text-slate-500 mt-1">
                        Must match an authorized sender in your Brevo account (e.g. <code className="text-slate-300">baffourgideon05@gmail.com</code> or your verified domain).
                      </p>
                    </div>
                  </div>
                </div>

                {/* 2. SMTP RELAY SETTINGS (ALTERNATIVE / FALLBACK) */}
                <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-slate-300 uppercase tracking-wider">
                      SMTP Relay Configuration (Brevo / Gmail / cPanel)
                    </span>
                    <span className="text-[10px] text-slate-500">Port 587 (STARTTLS) or 465 (SSL)</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-slate-300 mb-1">SMTP Host</label>
                      <input
                        type="text"
                        value={smtpConfig.host}
                        onChange={(e) => setSmtpConfig({ ...smtpConfig, host: e.target.value })}
                        placeholder="smtp-relay.brevo.com"
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-rose-500 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">Port</label>
                      <input
                        type="number"
                        value={smtpConfig.port}
                        onChange={(e) => setSmtpConfig({ ...smtpConfig, port: parseInt(e.target.value) || 587 })}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-rose-500 font-mono"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 bg-slate-900 p-2.5 rounded-xl border border-slate-800">
                    <input
                      type="checkbox"
                      id="smtpSecure"
                      checked={smtpConfig.secure}
                      onChange={(e) => setSmtpConfig({ ...smtpConfig, secure: e.target.checked })}
                      className="w-4 h-4 text-rose-600 rounded bg-slate-950 border-slate-700"
                    />
                    <label htmlFor="smtpSecure" className="text-xs font-bold text-slate-300 cursor-pointer">
                      Enable SSL / TLS Encryption (Check for Port 465, uncheck for Port 587 STARTTLS)
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">SMTP Username / Email</label>
                      <input
                        type="text"
                        value={smtpConfig.user}
                        onChange={(e) => setSmtpConfig({ ...smtpConfig, user: e.target.value })}
                        placeholder="baffourgideon05@gmail.com"
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-rose-500 font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        SMTP Password / Brevo SMTP Key
                      </label>
                      <input
                        type="password"
                        value={smtpConfig.pass}
                        onChange={(e) => setSmtpConfig({ ...smtpConfig, pass: e.target.value })}
                        placeholder={smtpStatus?.hasPassword ? '•••••••••••••••• (Saved)' : 'Enter SMTP password'}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-rose-500 font-mono"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-3 border-t border-slate-800">
                  <button
                    type="submit"
                    disabled={smtpSaving}
                    className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-rose-600 hover:from-blue-500 hover:to-rose-500 disabled:opacity-50 text-white rounded-xl text-xs font-black shadow-lg shadow-blue-600/30 transition-all flex items-center gap-2"
                  >
                    {smtpSaving ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Saving Brevo &amp; SMTP Settings...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Save Brevo API &amp; SMTP Configuration</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>

            {/* Right: Live Real Delivery Test & Logs (5 cols) */}
            <div className="lg:col-span-5 space-y-6">
              {/* Live Test Dispatcher */}
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
                <div>
                  <div className="flex items-center gap-2 text-blue-400 text-xs font-bold uppercase tracking-wider mb-1">
                    <Send className="w-3.5 h-3.5" />
                    <span>Live Brevo API &amp; Gateway Verification</span>
                  </div>
                  <h3 className="text-sm font-black text-white">Send Live Test Email to Inbox</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Dispatches a real verification message through Brevo API v3 or SMTP to check actual inbox delivery and archives it in the in-website vault.
                  </p>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">Target Client Email</label>
                    <input
                      type="email"
                      value={testSmtpEmail}
                      onChange={(e) => setTestSmtpEmail(e.target.value)}
                      placeholder="baffourgideon05@gmail.com"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-blue-500 font-mono"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleExecuteLiveTestEmail}
                    disabled={testSmtpLoading}
                    className="w-full py-3 bg-gradient-to-r from-blue-600 to-rose-600 hover:from-blue-500 hover:to-rose-500 disabled:opacity-50 text-white rounded-xl text-xs font-black shadow-lg shadow-blue-600/20 transition-all flex items-center justify-center gap-2"
                  >
                    {testSmtpLoading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Connecting to Brevo / Gateway &amp; Dispatching...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>Send Live Test via Brevo / SMTP</span>
                      </>
                    )}
                  </button>
                </div>

                {testSmtpResult && (
                  <div
                    className={`p-4 rounded-2xl text-xs space-y-2 animate-in fade-in ${
                      testSmtpResult.success
                        ? 'bg-emerald-950/60 border border-emerald-800/80 text-emerald-200'
                        : 'bg-rose-950/60 border border-rose-800/80 text-rose-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-black">
                      {testSmtpResult.success ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      )}
                      <span>{testSmtpResult.message}</span>
                    </div>

                    {testSmtpResult.provider && (
                      <div className="text-[11px] font-bold text-blue-300">
                        Provider Used: {testSmtpResult.provider}
                      </div>
                    )}

                    {testSmtpResult.messageId && (
                      <div className="text-[11px] font-mono text-emerald-300/80 break-all bg-black/40 p-2 rounded-lg">
                        Message ID: {testSmtpResult.messageId}
                      </div>
                    )}

                    {testSmtpResult.error && (
                      <div className="text-[11px] font-mono text-rose-300/80 break-all bg-black/40 p-2 rounded-lg">
                        Diagnostic: {testSmtpResult.error}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Server Delivery Audit Stream */}
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                    <Radio className="w-3.5 h-3.5 text-blue-400" />
                    <span>Real Delivery Audit Stream</span>
                  </h3>
                  <button
                    onClick={() => fetchServerLogs()}
                    className="text-[11px] text-slate-400 hover:text-white"
                  >
                    Refresh
                  </button>
                </div>

                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                  {serverEmailLogs.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-500 bg-slate-950/60 rounded-xl">
                      No real email deliveries logged yet. Send a test email or trigger an automated action.
                    </div>
                  ) : (
                    serverEmailLogs.map((log, idx) => (
                      <div
                        key={idx}
                        className={`p-3 bg-slate-950/90 border rounded-2xl text-xs space-y-1.5 transition-all ${
                          log.status === 'delivered'
                            ? 'border-emerald-800/40 hover:border-emerald-700/60'
                            : log.status === 'failed'
                            ? 'border-rose-800/60 bg-rose-950/20'
                            : 'border-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] text-slate-300 font-bold truncate">
                            {log.to}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider shrink-0 ${
                              log.status === 'delivered'
                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                : log.status === 'failed'
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                            }`}
                          >
                            {log.status === 'delivered'
                              ? '✓ Sent to Inbox'
                              : log.status === 'failed'
                              ? '✗ Delivery Failed'
                              : 'Vault Only'}
                          </span>
                        </div>

                        <div className="text-white font-semibold text-xs leading-snug">
                          {log.subject}
                        </div>

                        <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5 border-t border-slate-800/60">
                          <span className="font-mono">{new Date(log.timestamp).toLocaleTimeString()} · {log.providerUsed || 'Brevo API'}</span>
                          {log.messageId && (
                            <span className="font-mono text-emerald-400 text-[9px] truncate max-w-[140px]" title={log.messageId}>
                              ID: {log.messageId.slice(0, 14)}...
                            </span>
                          )}
                        </div>

                        {/* Exact Failure Reason Box */}
                        {log.error && (
                          <div className="mt-1.5 p-2 rounded-xl bg-rose-950/50 border border-rose-800/50 text-[11px] text-rose-200 space-y-1">
                            <div className="flex items-start gap-1.5 font-bold text-rose-300">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                              <span>Reason Not Sent to Inbox:</span>
                            </div>
                            <p className="font-mono text-[10px] text-rose-300/90 break-words leading-relaxed pl-5">
                              {log.error}
                            </p>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: IN-WEBSITE CUSTOMER NOTIFICATION VAULT (ADMIN AUDIT) */}
      {activeTab === 'vault' && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
              <div>
                <div className="flex items-center gap-2 text-indigo-400 text-xs font-bold uppercase tracking-wider mb-1">
                  <Inbox className="w-4 h-4" />
                  <span>Internal Customer Vault &amp; Download Center</span>
                </div>
                <h2 className="text-base font-black text-white">In-Website Notification &amp; Receipt Records</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Archived client messages, billing receipts, order summaries, and cPanel setup details stored directly on the website for instant client access and PDF download.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={fetchVaultMessages}
                  disabled={vaultLoading}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${vaultLoading ? 'animate-spin' : ''}`} />
                  <span>Refresh Vault</span>
                </button>
              </div>
            </div>

            {/* Filter Pills */}
            <div className="flex flex-wrap gap-2 pt-4 pb-2">
              {[
                { id: 'all', label: 'All Archived Items' },
                { id: 'invoice', label: 'Invoices' },
                { id: 'receipt', label: 'Payment Receipts' },
                { id: 'order', label: 'Orders' },
                { id: 'hosting', label: 'Hosting & cPanel' },
                { id: 'security', label: 'Security' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setVaultCategoryFilter(tab.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    vaultCategoryFilter === tab.id
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Messages Table */}
            <div className="mt-4 border border-slate-800 rounded-2xl overflow-hidden bg-slate-950">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900/80 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="py-3 px-4">Recipient</th>
                      <th className="py-3 px-4">Subject &amp; Category</th>
                      <th className="py-3 px-4">Dispatched At</th>
                      <th className="py-3 px-4">Delivery State</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {vaultMessages
                      .filter(m => vaultCategoryFilter === 'all' || m.category === vaultCategoryFilter)
                      .length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-slate-500">
                          No messages found in the in-website vault for this filter.
                        </td>
                      </tr>
                    ) : (
                      vaultMessages
                        .filter(m => vaultCategoryFilter === 'all' || m.category === vaultCategoryFilter)
                        .map((msg) => (
                          <tr key={msg.id} className="hover:bg-slate-900/50 transition-colors">
                            <td className="py-3.5 px-4">
                              <div className="font-bold text-white">{msg.recipientName || 'Client'}</div>
                              <div className="text-[11px] font-mono text-slate-400">{msg.recipientEmail}</div>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-slate-200 truncate max-w-xs">{msg.subject}</div>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase bg-slate-800 text-slate-300">
                                  {msg.category}
                                </span>
                                {msg.downloadableDocType && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 flex items-center gap-1">
                                    <FileText className="w-2.5 h-2.5" />
                                    <span>PDF Ready</span>
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-slate-400 text-[11px]">
                              {new Date(msg.dispatchedAt).toLocaleDateString('en-GB', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  msg.emailStatus === 'api_delivered' || msg.emailStatus === 'delivered'
                                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                                    : 'bg-blue-500/10 text-blue-400 border border-blue-500/30'
                                }`}
                              >
                                {msg.emailStatus === 'api_delivered' ? 'Brevo API Delivered' : msg.emailStatus}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => setSelectedVaultItem(msg)}
                                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-bold flex items-center gap-1 transition-all"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>View</span>
                                </button>
                                {msg.downloadableDocType && msg.downloadableDocData && (
                                  <button
                                    onClick={() => generatePrintablePdfDocument(msg.downloadableDocType, msg.downloadableDocData)}
                                    className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold flex items-center gap-1 transition-all shadow-sm"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>Download PDF</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Modal to view inspected item */}
          {selectedVaultItem && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
              <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <h3 className="text-sm font-black text-white">{selectedVaultItem.subject}</h3>
                    <div className="text-xs text-slate-400 mt-0.5">
                      To: {selectedVaultItem.recipientName} &lt;{selectedVaultItem.recipientEmail}&gt;
                    </div>
                  </div>
                  <button
                    onClick={() => setSelectedVaultItem(null)}
                    className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-xs">
                  <div
                    className="email-content-preview text-slate-200"
                    dangerouslySetInnerHTML={{ __html: selectedVaultItem.htmlContent }}
                  />
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-800">
                  <div className="text-[11px] text-slate-400">
                    Dispatched: {new Date(selectedVaultItem.dispatchedAt).toLocaleString()}
                  </div>

                  <div className="flex items-center gap-2">
                    {selectedVaultItem.downloadableDocType && selectedVaultItem.downloadableDocData && (
                      <button
                        onClick={() => generatePrintablePdfDocument(selectedVaultItem.downloadableDocType, selectedVaultItem.downloadableDocData)}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black flex items-center gap-2"
                      >
                        <Download className="w-4 h-4" />
                        <span>Download Official PDF Document</span>
                      </button>
                    )}
                    <button
                      onClick={() => setSelectedVaultItem(null)}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: BRANDING SETTINGS */}
      {activeTab === 'branding' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Brand Customizer Form (7 cols) */}
          <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-6">
            <div>
              <div className="flex items-center gap-2 text-rose-400 text-xs font-bold uppercase tracking-wider mb-1">
                <Palette className="w-4 h-4" />
                <span>Brand Identity Customizer</span>
              </div>
              <h2 className="text-base font-black text-white">Custom Brand Envelope &amp; Email System</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Customize every visual detail of outgoing client emails: logo, primary palette, header styling, button shapes, and brand messaging.
              </p>
            </div>

            {/* 1. Quick Brand Presets */}
            <div className="space-y-2">
              <label className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider block">
                1-Click Brand Theme Presets
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {BRAND_PRESETS.map((preset) => {
                  const isActive = branding.companyName === preset.companyName && branding.primaryColor === preset.primaryColor;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleApplyBrandPreset(preset)}
                      className={`p-3 rounded-2xl border text-left transition-all relative overflow-hidden flex items-start gap-2.5 ${
                        isActive
                          ? 'bg-rose-950/30 border-rose-500 shadow-md shadow-rose-600/10'
                          : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div
                        className="w-4 h-4 rounded-full mt-0.5 shrink-0 border border-white/20 shadow-sm"
                        style={{ backgroundColor: preset.primaryColor }}
                      />
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-xs font-black text-white truncate flex items-center gap-1.5">
                          <span>{preset.name}</span>
                          {isActive && <Check className="w-3 h-3 text-rose-400 shrink-0" />}
                        </div>
                        <div className="text-[10px] text-slate-400 line-clamp-1">{preset.description}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <form onSubmit={handleSaveBranding} className="space-y-5 pt-2 border-t border-slate-800/80">
              {/* Brand Identity */}
              <div className="space-y-3">
                <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block">Company &amp; Tagline</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Company Display Name</label>
                    <input
                      type="text"
                      value={branding.companyName}
                      onChange={(e) => setBranding({ ...branding, companyName: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-rose-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Brand Tagline</label>
                    <input
                      type="text"
                      value={branding.brandTagline || ''}
                      placeholder="e.g. Enterprise Tier 3 Cloud Datacenter"
                      onChange={(e) => setBranding({ ...branding, brandTagline: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-rose-500"
                    />
                  </div>
                </div>
              </div>

              {/* Logo Settings */}
              <div className="space-y-3 pt-2 border-t border-slate-800/60">
                <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block">Brand Logo &amp; Dimensions</span>
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    {branding.logoUrl && (
                      <div className="p-2 bg-slate-950 border border-slate-800 rounded-xl shrink-0 flex items-center justify-center">
                        <img
                          src={branding.logoUrl}
                          alt="Logo Preview"
                          style={{ height: `${branding.brandLogoHeight || 40}px` }}
                          className="max-w-[120px] object-contain rounded"
                        />
                      </div>
                    )}
                    <div className="flex-1">
                      <label className="block text-[11px] text-slate-400 mb-1">Logo Image URL (HTTPS)</label>
                      <input
                        type="url"
                        value={branding.logoUrl || ''}
                        placeholder="https://example.com/logo.png"
                        onChange={(e) => setBranding({ ...branding, logoUrl: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-rose-500 font-mono"
                      />
                    </div>
                  </div>

                  {/* Logo Height Slider */}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-slate-400">Logo Height in Email: <strong className="text-white">{branding.brandLogoHeight || 40}px</strong></span>
                    <input
                      type="range"
                      min={24}
                      max={64}
                      step={2}
                      value={branding.brandLogoHeight || 40}
                      onChange={(e) => setBranding({ ...branding, brandLogoHeight: parseInt(e.target.value, 10) })}
                      className="w-36 accent-rose-600"
                    />
                  </div>
                </div>
              </div>

              {/* Color Styling */}
              <div className="space-y-3 pt-2 border-t border-slate-800/60">
                <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block">Color Palette &amp; Header Atmosphere</span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Primary Color</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={branding.primaryColor || '#4f46e5'}
                        onChange={(e) => setBranding({ ...branding, primaryColor: e.target.value })}
                        className="w-9 h-9 rounded-xl bg-transparent cursor-pointer border border-slate-800"
                      />
                      <input
                        type="text"
                        value={branding.primaryColor || '#4f46e5'}
                        onChange={(e) => setBranding({ ...branding, primaryColor: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white font-mono outline-none focus:border-rose-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Accent Color</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={branding.accentColor || '#10b981'}
                        onChange={(e) => setBranding({ ...branding, accentColor: e.target.value })}
                        className="w-9 h-9 rounded-xl bg-transparent cursor-pointer border border-slate-800"
                      />
                      <input
                        type="text"
                        value={branding.accentColor || '#10b981'}
                        onChange={(e) => setBranding({ ...branding, accentColor: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white font-mono outline-none focus:border-rose-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Header Background</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={branding.headerBgColor || '#0f172a'}
                        onChange={(e) => setBranding({ ...branding, headerBgColor: e.target.value })}
                        className="w-9 h-9 rounded-xl bg-transparent cursor-pointer border border-slate-800"
                      />
                      <input
                        type="text"
                        value={branding.headerBgColor || '#0f172a'}
                        onChange={(e) => setBranding({ ...branding, headerBgColor: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white font-mono outline-none focus:border-rose-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Button Style Selector */}
                <div className="pt-2">
                  <label className="block text-[11px] text-slate-400 mb-1.5">Action Button Shape</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'rounded', label: 'Rounded (10px)' },
                      { id: 'pill', label: 'Pill (50px)' },
                      { id: 'square', label: 'Sharp (4px)' },
                    ].map((btn) => (
                      <button
                        key={btn.id}
                        type="button"
                        onClick={() => setBranding({ ...branding, buttonStyle: btn.id as any })}
                        className={`p-2 rounded-xl text-xs font-bold border transition-all ${
                          branding.buttonStyle === btn.id
                            ? 'bg-rose-600/20 border-rose-500 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Sender & Contact Addresses */}
              <div className="space-y-3 pt-2 border-t border-slate-800/60">
                <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block">Sender &amp; Support Contact</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Sender Email Address</label>
                    <input
                      type="email"
                      value={branding.senderEmail}
                      onChange={(e) => setBranding({ ...branding, senderEmail: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-rose-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Support Email</label>
                    <input
                      type="email"
                      value={branding.supportEmail}
                      onChange={(e) => setBranding({ ...branding, supportEmail: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-rose-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Support Phone</label>
                    <input
                      type="text"
                      value={branding.supportPhone || ''}
                      onChange={(e) => setBranding({ ...branding, supportPhone: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-rose-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Website URL</label>
                    <input
                      type="url"
                      value={branding.websiteUrl}
                      onChange={(e) => setBranding({ ...branding, websiteUrl: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-rose-500 font-mono"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-slate-400 mb-1">Footer Legal &amp; Compliance Text</label>
                    <textarea
                      rows={2}
                      value={branding.footerText}
                      onChange={(e) => setBranding({ ...branding, footerText: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white outline-none focus:border-rose-500"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-slate-800">
                <span className="text-[11px] text-slate-500">
                  Applied to all outgoing system OTPs, invoices, and registrations.
                </span>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-gradient-to-r from-rose-600 to-indigo-600 hover:from-rose-500 hover:to-indigo-500 text-white rounded-xl text-xs font-black shadow-lg shadow-rose-600/30 transition-all flex items-center gap-2"
                >
                  <Check className="w-4 h-4" />
                  <span>Save Brand Theme</span>
                </button>
              </div>
            </form>
          </div>

          {/* Right: Real-Time Live Brand Preview (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Interactive Live Preview</h3>
                  <span className="text-[11px] text-slate-500">How customers see emails in their inbox</span>
                </div>
                <span
                  className="px-2.5 py-0.5 rounded-full text-[10px] font-bold border"
                  style={{
                    backgroundColor: `${branding.primaryColor}20`,
                    borderColor: branding.primaryColor,
                    color: branding.primaryColor,
                  }}
                >
                  Active Brand
                </span>
              </div>

              {/* Template Preview Picker */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Select Email to Preview:
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBrandPreviewTemplate('PASSWORD_RESET')}
                    className={`px-2.5 py-2 rounded-xl text-left border text-xs font-bold transition-all ${
                      brandPreviewTemplate === 'PASSWORD_RESET'
                        ? 'bg-rose-600 text-white border-rose-500 shadow-sm'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    <span>🔒 6-Digit Reset OTP</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBrandPreviewTemplate('CLIENT_WELCOME_ACCOUNT_CREATED')}
                    className={`px-2.5 py-2 rounded-xl text-left border text-xs font-bold transition-all ${
                      brandPreviewTemplate === 'CLIENT_WELCOME_ACCOUNT_CREATED'
                        ? 'bg-rose-600 text-white border-rose-500 shadow-sm'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    <span>🚀 Welcome Activation</span>
                  </button>
                </div>
              </div>

              {/* Rendered Live Iframe */}
              <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden p-1 shadow-inner">
                {(() => {
                  const sampleVars = {
                    customerName: 'Gideon Baffour',
                    customerEmail: 'baffourgideon05@gmail.com',
                    resetCode: '782941',
                    resetToken: 'rst_sample_token_882',
                    resetUrl: 'https://celoxaghana.online/#reset',
                    expiryMinutes: '15',
                    portalUrl: 'https://celoxaghana.online',
                    loginUrl: 'https://celoxaghana.online/#login',
                    accountType: 'Enterprise Cloud Client',
                    temporaryPassword: '• • • • • • • •',
                    date: new Date().toLocaleDateString('en-GB'),
                  };
                  // Render with the current in-memory branding state
                  const rendered = emailTemplateEngine.renderEmail(brandPreviewTemplate, sampleVars);
                  return (
                    <iframe
                      title="Branded Email Envelope Preview"
                      srcDoc={rendered.html}
                      className="w-full h-[580px] rounded-xl bg-white border-0"
                      sandbox="allow-same-origin"
                    />
                  );
                })()}
              </div>

              <div className="text-[11px] text-slate-400 bg-slate-950/60 p-3 rounded-xl border border-slate-800/80 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  <strong>Security Guard:</strong> The 6-digit OTP code ({brandPreviewTemplate === 'PASSWORD_RESET' ? 'e.g. 782941' : 'secure token'}) is dispatched directly to the customer's inbox and is never revealed on the forgot password web screen.
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: OUTBOX LOGS */}
      {activeTab === 'outbox' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden space-y-4">
          <div className="p-4 border-b border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-black text-white">Dispatched Email Outbox Records</h3>
              <p className="text-xs text-slate-400">All transactional registration notices, invoices, hosting welcomes, and custom admin messages.</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-indigo-400 bg-indigo-500/10 px-3 py-1 rounded-xl border border-indigo-500/30">
                {outbox.length} total dispatched
              </span>
              {outbox.length > 0 && (
                <button
                  onClick={(e) => {
                    const btn = e.currentTarget;
                    if (btn.dataset.armed !== '1') {
                      btn.dataset.armed = '1';
                      const label = btn.querySelector('span');
                      if (label) label.textContent = 'Confirm Clear Logs?';
                      setTimeout(() => {
                        btn.dataset.armed = '0';
                        if (label) label.textContent = 'Clear Logs';
                      }, 4000);
                      return;
                    }
                    emailTemplateEngine.clearOutbox();
                  }}
                  className="px-3 py-1 bg-slate-800 hover:bg-rose-950/60 hover:text-rose-400 text-slate-400 rounded-xl text-xs font-bold transition-all flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear Logs</span>
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] text-slate-400 uppercase font-extrabold tracking-wider bg-slate-950/40">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Recipient</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Template / Type</th>
                  <th className="py-3 px-4 text-center">Actions</th>
                  <th className="py-3 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {outbox.map((mail) => (
                  <tr key={mail.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4 text-slate-400 font-mono text-[11px]">
                      {new Date(mail.sentAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}{' '}
                      {new Date(mail.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-bold text-white block">{mail.recipientName}</span>
                      <span className="text-[10px] text-slate-400 font-mono">{mail.recipientEmail}</span>
                    </td>
                    <td className="py-3 px-4 text-slate-200 font-medium max-w-xs truncate">{mail.subject}</td>
                    <td className="py-3 px-4">
                      {mail.isCustomAdminEmail ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/15 text-purple-300 border border-purple-500/30">
                          <Megaphone className="w-2.5 h-2.5" /> Custom Message
                        </span>
                      ) : (
                        <span className="font-mono text-[10px] text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-full border border-indigo-500/20">
                          {mail.templateId}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => setInspectedOutboxItem(mail)}
                        className="px-2.5 py-1 bg-slate-800 hover:bg-indigo-600 text-slate-300 hover:text-white rounded-lg text-[11px] font-bold transition-all inline-flex items-center gap-1"
                      >
                        <Eye className="w-3 h-3" />
                        <span>View Email</span>
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {mail.realDelivered ? (
                        <div className="flex flex-col items-end">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                            <CheckCircle2 className="w-2.5 h-2.5" /> Real SMTP
                          </span>
                          {mail.deliveryMessageId && (
                            <span className="text-[9px] font-mono text-slate-500 max-w-[120px] truncate" title={mail.deliveryMessageId}>
                              {mail.deliveryMessageId}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-indigo-500/10 text-indigo-400 border border-indigo-500/30">
                          <Check className="w-2.5 h-2.5" /> Logged &amp; Sent
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {outbox.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center py-12 text-slate-500">
                      No dispatched email records in outbox yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* OUTBOX INSPECTOR MODAL */}
      {inspectedOutboxItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white">Dispatched Email Inspector</h3>
                  <p className="text-[11px] text-slate-400 font-mono">
                    To: {inspectedOutboxItem.recipientName} ({inspectedOutboxItem.recipientEmail})
                  </p>
                </div>
              </div>

              <button
                onClick={() => setInspectedOutboxItem(null)}
                className="p-2 hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl space-y-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Subject:</span>
                <span className="text-xs font-bold text-white">{inspectedOutboxItem.subject}</span>
                <div className="flex items-center gap-4 text-[10px] text-slate-400 pt-1 font-mono">
                  <span>Sent: {new Date(inspectedOutboxItem.sentAt).toLocaleString()}</span>
                  <span>Template: {inspectedOutboxItem.templateId}</span>
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden p-4">
                <div
                  className="email-preview-container text-xs"
                  dangerouslySetInnerHTML={{ __html: inspectedOutboxItem.renderedHtml }}
                />
              </div>
            </div>

            <div className="p-4 border-t border-slate-800 flex justify-end bg-slate-950/50">
              <button
                onClick={() => setInspectedOutboxItem(null)}
                className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition-all"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
