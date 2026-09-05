import React, { useState } from 'react';
import { 
  Mail, 
  Plus, 
  Trash2, 
  Key, 
  ExternalLink, 
  Send, 
  Inbox, 
  Check, 
  X, 
  ShieldCheck, 
  Forward, 
  Clock, 
  Search, 
  Paperclip,
  RotateCcw,
  Sparkles,
  ArrowLeft
} from 'lucide-react';
import { CpanelAccountState, WhmcsCpanelEmailAccount } from '../../types';
import { cpanelServiceEngine } from '../../services/cpanelServiceEngine';

interface CpanelEmailManagerProps {
  state: CpanelAccountState;
  onRefresh: () => void;
}

export const CpanelEmailManager: React.FC<CpanelEmailManagerProps> = ({
  state,
  onRefresh,
}) => {
  const [activeTab, setActiveTab] = useState<'accounts' | 'webmail' | 'forwarders' | 'spam'>('accounts');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newPrefix, setNewPrefix] = useState('');
  const [newQuota, setNewQuota] = useState(2048);
  const [newPassword, setNewPassword] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Webmail state
  const [activeMailbox, setActiveMailbox] = useState<string>(state.emails[0]?.email || `admin@${state.domain}`);
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');

  // Forwarders state
  const [forwarderSource, setForwarderSource] = useState('');
  const [forwarderDest, setForwarderDest] = useState('');
  const [forwardersList, setForwardersList] = useState<Array<{ id: string; source: string; dest: string }>>([
    { id: 'fwd-1', source: `sales@${state.domain}`, dest: `admin@${state.domain}` },
    { id: 'fwd-2', source: `billing@${state.domain}`, dest: `admin@${state.domain}` },
  ]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleCreateEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPrefix.trim()) return;
    try {
      const created = cpanelServiceEngine.createEmail(state.serviceId, newPrefix.trim(), newQuota);
      setIsCreateModalOpen(false);
      setNewPrefix('');
      setNewPassword('');
      showToast(`Mailbox ${created.email} provisioned on Dovecot/Exim.`);
      onRefresh();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDeleteEmail = (email: WhmcsCpanelEmailAccount) => {
    if (confirm(`Are you sure you want to delete mailbox ${email.email}? All stored messages will be permanently deleted.`)) {
      cpanelServiceEngine.deleteEmail(state.serviceId, email.id);
      showToast(`Deleted ${email.email}`);
      onRefresh();
    }
  };

  const handleSendCompose = (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeTo || !composeSubject) return;
    cpanelServiceEngine.sendWebmail(state.serviceId, activeMailbox, composeTo, composeSubject, composeBody);
    setIsComposeOpen(false);
    setComposeTo('');
    setComposeSubject('');
    setComposeBody('');
    showToast(`Email sent successfully via Exim MTA.`);
    onRefresh();
  };

  const activeMessages = (state.webmailMessages || []).filter(
    (m) => m.mailbox === activeMailbox || m.to === activeMailbox || activeMailbox.startsWith('admin@')
  );

  const selectedMessage = (state.webmailMessages || []).find((m) => m.id === selectedMessageId);

  return (
    <div className="space-y-6 text-xs">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 bg-slate-900 text-white rounded-2xl shadow-2xl border border-orange-500/40 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-3 text-xs font-semibold">
          <div className="w-2 h-2 rounded-full bg-emerald-400"></div>
          {toastMessage}
        </div>
      )}

      {/* Top Header Card & Tab Navigator */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-500">
              <Mail className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-extrabold text-base text-slate-900 dark:text-white">
                Email Accounts & Webmail System
              </h2>
              <p className="text-xs text-slate-400">
                Enterprise mailboxes with IMAP, POP3, SMTP, Roundcube webmail, SPF & DKIM signatures.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setActiveTab('accounts')}
              className={`px-3 py-2 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 ${
                activeTab === 'accounts'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Email Accounts</span>
            </button>
            <button
              onClick={() => setActiveTab('webmail')}
              className={`px-3 py-2 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 ${
                activeTab === 'webmail'
                  ? 'bg-orange-600 text-white shadow-md shadow-orange-600/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Roundcube Webmail</span>
            </button>
            <button
              onClick={() => setActiveTab('forwarders')}
              className={`px-3 py-2 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 ${
                activeTab === 'forwarders'
                  ? 'bg-slate-800 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <Forward className="w-3.5 h-3.5" />
              <span>Forwarders</span>
            </button>
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs shadow-md flex items-center gap-1.5 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>+ Create Account</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tab: Email Accounts List */}
      {activeTab === 'accounts' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
              Active Mailboxes ({state.emails.length})
            </h3>
            <span className="text-slate-400 font-mono">
              Server: <code className="text-indigo-500">mail.{state.domain} (SSL/TLS 993/465)</code>
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-extrabold uppercase text-slate-500">
                <tr>
                  <th className="py-3 px-4">Account</th>
                  <th className="py-3 px-4">Storage Usage & Quota</th>
                  <th className="py-3 px-4">Spam Filter</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
                {state.emails.map((email) => {
                  const pct = Math.min(100, Math.round((email.usageMb / email.quotaMb) * 100));
                  return (
                    <tr key={email.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-mono font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          <Mail className="w-4 h-4 text-indigo-500" />
                          <span>{email.email}</span>
                        </div>
                        {email.forwardTo && (
                          <div className="text-[11px] text-slate-400 font-mono mt-0.5 flex items-center gap-1">
                            <Forward className="w-3 h-3 text-slate-400" />
                            <span>Forwards to: {email.forwardTo}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 min-w-[200px]">
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] font-mono">
                            <span className="text-slate-700 dark:text-slate-300 font-bold">{email.usageMb} MB</span>
                            <span className="text-slate-400">{email.quotaMb} MB ({pct}%)</span>
                          </div>
                          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                            <div className="h-full bg-indigo-500" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                          SpamAssassin Score: {email.spamScore || 5}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => {
                              setActiveMailbox(email.email);
                              setActiveTab('webmail');
                            }}
                            className="px-3 py-1 rounded-lg bg-orange-500/10 text-orange-500 hover:bg-orange-500 hover:text-white font-bold transition-all flex items-center gap-1"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Check Email</span>
                          </button>
                          <button
                            onClick={() => {
                              showToast(`Password reset link dispatched for ${email.email}`);
                            }}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 font-bold"
                          >
                            Password
                          </button>
                          <button
                            onClick={() => handleDeleteEmail(email)}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-slate-800"
                            title="Delete Account"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Roundcube Webmail Client */}
      {activeTab === 'webmail' && (
        <div className="bg-slate-900 rounded-3xl border border-slate-800 shadow-2xl p-6 text-white space-y-6">
          {/* Webmail Top Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-orange-600 flex items-center justify-center font-black text-white text-lg">
                RC
              </div>
              <div>
                <h3 className="font-extrabold text-base text-white flex items-center gap-2">
                  Roundcube Webmail 1.6.6
                </h3>
                <p className="text-xs text-slate-400 font-mono">
                  Authenticated Mailbox: <strong className="text-orange-400">{activeMailbox}</strong>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={activeMailbox}
                onChange={(e) => {
                  setActiveMailbox(e.target.value);
                  setSelectedMessageId(null);
                }}
                className="px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-xl font-mono text-xs text-orange-300 font-bold"
              >
                {state.emails.map((e) => (
                  <option key={e.id} value={e.email}>{e.email}</option>
                ))}
              </select>
              <button
                onClick={() => setIsComposeOpen(true)}
                className="px-4 py-1.5 bg-orange-600 hover:bg-orange-500 text-white font-extrabold rounded-xl flex items-center gap-1.5 shadow-md shadow-orange-600/20"
              >
                <Plus className="w-4 h-4" />
                <span>Compose</span>
              </button>
            </div>
          </div>

          {/* Webmail Inbox Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Messages List Column */}
            <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden flex flex-col">
              <div className="p-3 border-b border-slate-800 flex items-center justify-between text-xs font-bold text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Inbox className="w-4 h-4 text-orange-400" />
                  Inbox ({activeMessages.length})
                </span>
                <span className="text-[10px] text-emerald-400">IMAP Connected</span>
              </div>

              <div className="divide-y divide-slate-800/60 overflow-y-auto max-h-96">
                {activeMessages.length === 0 ? (
                  <div className="p-6 text-center text-slate-500 text-xs">
                    No messages in this folder.
                  </div>
                ) : (
                  activeMessages.map((msg) => (
                    <div
                      key={msg.id}
                      onClick={() => setSelectedMessageId(msg.id)}
                      className={`p-3.5 hover:bg-slate-900 cursor-pointer transition-colors space-y-1 ${
                        selectedMessageId === msg.id ? 'bg-slate-900 border-l-4 border-orange-500' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-white truncate max-w-[150px]">{msg.from}</span>
                        <span className="text-[10px] text-slate-500">{msg.date}</span>
                      </div>
                      <div className="font-semibold text-slate-300 truncate">{msg.subject}</div>
                      <div className="text-[11px] text-slate-500 truncate">{msg.preview}</div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Message Detail Viewer Column */}
            <div className="lg:col-span-2 bg-slate-950 rounded-2xl border border-slate-800 p-6 flex flex-col justify-between">
              {selectedMessage ? (
                <div className="space-y-4">
                  <div className="pb-3 border-b border-slate-800 space-y-1">
                    <h3 className="font-extrabold text-base text-white">{selectedMessage.subject}</h3>
                    <div className="flex justify-between text-xs text-slate-400">
                      <span>From: <strong className="text-white">{selectedMessage.from}</strong></span>
                      <span>{selectedMessage.date}</span>
                    </div>
                    <div className="text-xs text-slate-400">
                      To: <span className="text-slate-300 font-mono">{selectedMessage.to}</span>
                    </div>
                  </div>

                  <div className="text-slate-200 text-xs leading-relaxed whitespace-pre-line py-2">
                    {selectedMessage.body}
                  </div>
                </div>
              ) : (
                <div className="h-64 flex flex-col items-center justify-center text-slate-500 text-center space-y-2">
                  <Mail className="w-10 h-10 text-slate-700" />
                  <p>Select an email from the left to read its content.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab: Forwarders */}
      {activeTab === 'forwarders' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-indigo-500" />
              Add New Email Forwarder
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!forwarderSource || !forwarderDest) return;
                setForwardersList(prev => [...prev, { id: `fwd-${Date.now()}`, source: `${forwarderSource}@${state.domain}`, dest: forwarderDest }]);
                setForwarderSource('');
                setForwarderDest('');
                showToast('Forwarder rule created.');
              }}
              className="space-y-3"
            >
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">Address to Forward</label>
                <div className="flex mt-1">
                  <input
                    type="text"
                    required
                    placeholder="contact, team, ceo"
                    value={forwarderSource}
                    onChange={(e) => setForwarderSource(e.target.value)}
                    className="flex-1 px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-l-xl bg-slate-50 dark:bg-slate-800 font-mono"
                  />
                  <span className="px-3 py-2 bg-slate-100 dark:bg-slate-800 border border-l-0 border-slate-200 dark:border-slate-700 rounded-r-xl font-mono text-slate-500 font-bold">
                    @{state.domain}
                  </span>
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">Destination Email</label>
                <input
                  type="email"
                  required
                  placeholder="e.g. personal@gmail.com"
                  value={forwarderDest}
                  onChange={(e) => setForwarderDest(e.target.value)}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold rounded-xl shadow-md transition-all"
              >
                Add Forwarder
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between font-extrabold text-sm text-slate-900 dark:text-white">
              <span>Active Forwarding Rules</span>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {forwardersList.map((fwd) => (
                <div key={fwd.id} className="p-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <div className="space-y-0.5">
                    <div className="font-mono font-bold text-slate-900 dark:text-white">{fwd.source}</div>
                    <div className="text-slate-400 text-xs flex items-center gap-1 font-mono">
                      <span>→</span>
                      <span>{fwd.dest}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setForwardersList(prev => prev.filter(f => f.id !== fwd.id));
                      showToast('Forwarder deleted.');
                    }}
                    className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Create Email Account */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Mail className="w-5 h-5 text-indigo-500" />
                Create Mailbox
              </h3>
              <button onClick={() => setIsCreateModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateEmail} className="space-y-3">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">Username</label>
                <div className="flex mt-1">
                  <input
                    type="text"
                    required
                    placeholder="sales, info, dev"
                    value={newPrefix}
                    onChange={(e) => setNewPrefix(e.target.value)}
                    className="flex-1 px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-l-xl bg-slate-50 dark:bg-slate-800 font-mono"
                    autoFocus
                  />
                  <span className="px-3 py-2 bg-slate-100 dark:bg-slate-800 border border-l-0 border-slate-200 dark:border-slate-700 rounded-r-xl font-mono text-slate-500 font-bold">
                    @{state.domain}
                  </span>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">Storage Quota (MB)</label>
                <input
                  type="number"
                  defaultValue={2048}
                  onChange={(e) => setNewQuota(Number(e.target.value))}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300">Password</label>
                <input
                  type="password"
                  placeholder="Strong mailbox password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full mt-1 px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-500 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-md"
                >
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Compose Email */}
      {isComposeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-2xl p-6 shadow-2xl space-y-4 text-white">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="font-extrabold text-base flex items-center gap-2">
                <Send className="w-4 h-4 text-orange-400" />
                New Message • From: {activeMailbox}
              </h3>
              <button onClick={() => setIsComposeOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSendCompose} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-400 font-bold">To</label>
                <input
                  type="email"
                  required
                  placeholder="recipient@example.com"
                  value={composeTo}
                  onChange={(e) => setComposeTo(e.target.value)}
                  className="w-full mt-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl font-mono text-white"
                />
              </div>

              <div>
                <label className="text-slate-400 font-bold">Subject</label>
                <input
                  type="text"
                  required
                  placeholder="Message subject"
                  value={composeSubject}
                  onChange={(e) => setComposeSubject(e.target.value)}
                  className="w-full mt-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white font-semibold"
                />
              </div>

              <div>
                <label className="text-slate-400 font-bold">Body</label>
                <textarea
                  rows={6}
                  required
                  placeholder="Type your email message..."
                  value={composeBody}
                  onChange={(e) => setComposeBody(e.target.value)}
                  className="w-full mt-1 p-3 bg-slate-800 border border-slate-700 rounded-xl text-white leading-relaxed resize-none font-sans"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsComposeOpen(false)}
                  className="px-4 py-2 font-bold text-slate-400 hover:text-white"
                >
                  Discard
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-orange-600 hover:bg-orange-500 text-white font-extrabold rounded-xl shadow-md flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send via SMTP</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
