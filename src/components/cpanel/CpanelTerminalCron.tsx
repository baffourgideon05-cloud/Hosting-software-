import React, { useState, useRef, useEffect } from 'react';
import { 
  Terminal as TerminalIcon, 
  Clock, 
  GitBranch, 
  Play, 
  Plus, 
  Trash2, 
  Check, 
  RefreshCw, 
  Code, 
  ExternalLink,
  ChevronRight,
  Server
} from 'lucide-react';
import { CpanelAccountState, CpanelCronJob } from '../../types';
import { cpanelServiceEngine } from '../../services/cpanelServiceEngine';

interface CpanelTerminalCronProps {
  state: CpanelAccountState;
  onRefresh: () => void;
}

export const CpanelTerminalCron: React.FC<CpanelTerminalCronProps> = ({
  state,
  onRefresh,
}) => {
  const [activeTab, setActiveTab] = useState<'terminal' | 'cron' | 'git'>('terminal');

  // Terminal state
  const [inputCommand, setInputCommand] = useState('');
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [lines, setLines] = useState<Array<{ type: 'input' | 'output'; text: string }>>([
    { type: 'output', text: `Last login: ${new Date().toUTCString()} from 198.51.100.12` },
    { type: 'output', text: `cPanel Terminal Shell [Version 118.0.12] - Linux 6.1.0-18-cloud-amd64` },
    { type: 'output', text: `Type 'help' for available server commands or 'php -v' to check runtime.\n` },
  ]);
  const terminalEndRef = useRef<HTMLDivElement>(null);

  // Cron state
  const [cronMinute, setCronMinute] = useState('0');
  const [cronHour, setCronHour] = useState('*');
  const [cronDay, setCronDay] = useState('*');
  const [cronMonth, setCronMonth] = useState('*');
  const [cronWeekday, setCronWeekday] = useState('*');
  const [cronCommand, setCronCommand] = useState(`/usr/local/bin/php /home/${state.cpanelUser}/public_html/cron.php >/dev/null 2>&1`);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [lines]);

  const handleTerminalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = inputCommand.trim();
    if (!cmd) return;

    if (cmd === 'clear') {
      setLines([]);
      setInputCommand('');
      return;
    }

    setCommandHistory(prev => [...prev, cmd]);
    setHistoryIndex(-1);

    // Run command on engine
    const output = cpanelServiceEngine.executeTerminalCommand(state.serviceId, cmd);

    setLines(prev => [
      ...prev,
      { type: 'input', text: `[${state.cpanelUser}@server ~]$ ${cmd}` },
      { type: 'output', text: output },
    ]);

    setInputCommand('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (commandHistory.length > 0) {
        const nextIndex = historyIndex === -1 ? commandHistory.length - 1 : Math.max(0, historyIndex - 1);
        setHistoryIndex(nextIndex);
        setInputCommand(commandHistory[nextIndex]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex !== -1) {
        const nextIndex = historyIndex + 1;
        if (nextIndex < commandHistory.length) {
          setHistoryIndex(nextIndex);
          setInputCommand(commandHistory[nextIndex]);
        } else {
          setHistoryIndex(-1);
          setInputCommand('');
        }
      }
    }
  };

  const handleAddCron = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cronCommand.trim()) return;

    cpanelServiceEngine.addCronJob(state.serviceId, {
      minute: cronMinute,
      hour: cronHour,
      day: cronDay,
      month: cronMonth,
      weekday: cronWeekday,
      command: cronCommand.trim(),
      emailOutput: true
    });
    showToast('Cron task registered into crontab.');
    onRefresh();
  };

  const handleDeleteCron = (cron: CpanelCronJob) => {
    if (confirm(`Remove cron job: ${cron.command}?`)) {
      cpanelServiceEngine.deleteCronJob(state.serviceId, cron.id);
      showToast('Cron job removed.');
      onRefresh();
    }
  };

  return (
    <div className="space-y-6 text-xs">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 bg-slate-900 text-white rounded-2xl shadow-2xl border border-orange-500/40 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-3 text-xs font-semibold">
          <div className="w-2 h-2 rounded-full bg-emerald-400"></div>
          {toastMessage}
        </div>
      )}

      {/* Header */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-slate-800 text-emerald-400">
              <TerminalIcon className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-extrabold text-base text-slate-900 dark:text-white">
                Terminal Shell, Cron Jobs & Git Repositories
              </h2>
              <p className="text-xs text-slate-400">
                Direct Bash command execution, scheduled cron task automation, and Git deployments.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('terminal')}
              className={`px-3 py-2 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 ${
                activeTab === 'terminal'
                  ? 'bg-slate-800 text-emerald-400 shadow-md'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <TerminalIcon className="w-3.5 h-3.5" />
              <span>SSH Terminal</span>
            </button>
            <button
              onClick={() => setActiveTab('cron')}
              className={`px-3 py-2 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 ${
                activeTab === 'cron'
                  ? 'bg-orange-600 text-white shadow-md shadow-orange-600/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Cron Jobs</span>
            </button>
            <button
              onClick={() => setActiveTab('git')}
              className={`px-3 py-2 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 ${
                activeTab === 'git'
                  ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>Git Repositories</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tab: SSH Terminal */}
      {activeTab === 'terminal' && (
        <div className="bg-slate-950 rounded-3xl border border-slate-800 shadow-2xl p-4 sm:p-6 text-white font-mono flex flex-col h-[520px]">
          <div className="pb-3 mb-3 border-b border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-rose-500/80"></div>
              <div className="w-3 h-3 rounded-full bg-amber-500/80"></div>
              <div className="w-3 h-3 rounded-full bg-emerald-500/80"></div>
              <span className="ml-2 font-bold text-slate-300">{state.cpanelUser}@server (~/public_html)</span>
            </div>
            <span className="text-[10px] text-emerald-400">SSH-2.0-OpenSSH_9.2p1</span>
          </div>

          {/* Lines */}
          <div className="flex-1 overflow-y-auto space-y-1.5 text-xs leading-relaxed pr-2">
            {lines.map((l, idx) => (
              <div key={idx} className={l.type === 'input' ? 'text-amber-400 font-bold' : 'text-slate-300 whitespace-pre-wrap'}>
                {l.text}
              </div>
            ))}
            <div ref={terminalEndRef} />
          </div>

          {/* Form */}
          <form onSubmit={handleTerminalSubmit} className="pt-3 border-t border-slate-800/80 flex items-center gap-2">
            <span className="text-emerald-400 font-bold">[{state.cpanelUser}@server ~]$</span>
            <input
              type="text"
              value={inputCommand}
              onChange={(e) => setInputCommand(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type bash command (e.g. ls -la, php -v, wp plugin list)..."
              className="flex-1 bg-transparent text-white font-mono text-xs focus:outline-none"
              autoFocus
            />
          </form>
        </div>
      )}

      {/* Tab: Cron Jobs */}
      {activeTab === 'cron' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Add Cron Form */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-orange-500" />
                Add New Cron Job
              </h3>

              <div className="space-y-2">
                <label className="font-bold text-slate-700 dark:text-slate-300">Common Presets</label>
                <select
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === 'min') { setCronMinute('*'); setCronHour('*'); setCronDay('*'); setCronMonth('*'); setCronWeekday('*'); }
                    if (v === '5min') { setCronMinute('*/5'); setCronHour('*'); setCronDay('*'); setCronMonth('*'); setCronWeekday('*'); }
                    if (v === 'hourly') { setCronMinute('0'); setCronHour('*'); setCronDay('*'); setCronMonth('*'); setCronWeekday('*'); }
                    if (v === 'daily') { setCronMinute('0'); setCronHour('0'); setCronDay('*'); setCronMonth('*'); setCronWeekday('*'); }
                    if (v === 'weekly') { setCronMinute('0'); setCronHour('0'); setCronDay('*'); setCronMonth('*'); setCronWeekday('0'); }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                >
                  <option value="hourly">Once Per Hour (0 * * * *)</option>
                  <option value="5min">Every 5 Minutes (* / 5 * * * *)</option>
                  <option value="daily">Once Per Day at Midnight (0 0 * * *)</option>
                  <option value="weekly">Once Per Week on Sunday (0 0 * * 0)</option>
                  <option value="min">Every Minute (* * * * *)</option>
                </select>
              </div>

              <form onSubmit={handleAddCron} className="space-y-3">
                <div className="grid grid-cols-5 gap-2 font-mono">
                  <div>
                    <label className="text-[10px] text-slate-400 font-bold">Min</label>
                    <input type="text" value={cronMinute} onChange={(e) => setCronMinute(e.target.value)} className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-center font-bold" />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 font-bold">Hour</label>
                    <input type="text" value={cronHour} onChange={(e) => setCronHour(e.target.value)} className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-center font-bold" />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 font-bold">Day</label>
                    <input type="text" value={cronDay} onChange={(e) => setCronDay(e.target.value)} className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-center font-bold" />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 font-bold">Month</label>
                    <input type="text" value={cronMonth} onChange={(e) => setCronMonth(e.target.value)} className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-center font-bold" />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400 font-bold">Weekday</label>
                    <input type="text" value={cronWeekday} onChange={(e) => setCronWeekday(e.target.value)} className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-center font-bold" />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300">Command</label>
                  <input
                    type="text"
                    required
                    value={cronCommand}
                    onChange={(e) => setCronCommand(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2 bg-orange-600 hover:bg-orange-500 text-white font-extrabold rounded-xl shadow-md"
                >
                  Add Cron Job
                </button>
              </form>
            </div>

            {/* Current Cron Jobs */}
            <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 font-extrabold text-sm text-slate-900 dark:text-white">
                Current Scheduled Cron Jobs ({state.cronJobs.length})
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                {state.cronJobs.map((cron) => (
                  <div key={cron.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-orange-500/10 text-orange-600 dark:text-orange-400 font-bold">
                          {cron.schedule}
                        </span>
                        <span className="text-[10px] text-slate-400 font-sans">Next run in 12 mins</span>
                      </div>
                      <div className="text-slate-800 dark:text-slate-200 font-bold truncate max-w-lg">
                        {cron.command}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => {
                          showToast(`Triggered execution for: ${cron.command}`);
                        }}
                        className="px-3 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-emerald-600 hover:text-white rounded-lg text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center gap-1 transition-colors"
                      >
                        <Play className="w-3 h-3" />
                        <span>Run Now</span>
                      </button>
                      <button
                        onClick={() => handleDeleteCron(cron)}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                        title="Delete Cron"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Git Repositories */}
      {activeTab === 'git' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Git Version Control & Deployment
              </h3>
              <p className="text-xs text-slate-400">
                Deploy production builds straight from GitHub, GitLab, or Bitbucket with webhook triggers.
              </p>
            </div>
            <button
              onClick={() => {
                showToast('Repository cloned to /public_html/production');
              }}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-extrabold rounded-xl shadow-md flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Create / Clone Repository</span>
            </button>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-500">
                <GitBranch className="w-5 h-5" />
              </div>
              <div className="font-mono">
                <div className="font-bold text-slate-900 dark:text-white">github.com/vikalink/web-portal.git</div>
                <div className="text-slate-400 text-[11px]">Branch: <strong className="text-emerald-500">main</strong> • Target: /home/{state.cpanelUser}/public_html</div>
              </div>
            </div>

            <button
              onClick={() => showToast('Pulled latest commits (HEAD: 8e3fc01). Build triggered.')}
              className="px-3.5 py-1.5 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 font-bold rounded-xl flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Pull or Deploy</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
