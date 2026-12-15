import React, { useState, useEffect } from 'react';
import { 
  Globe, 
  ShieldCheck, 
  CheckCircle2, 
  AlertTriangle, 
  RefreshCw, 
  Copy, 
  ExternalLink, 
  Check, 
  Server, 
  Cpu, 
  Sliders,
  Sparkles,
  Zap
} from 'lucide-react';
import { brandConfigService, BrandConfig } from '../services/brandConfigService';
import { systemDatabase } from '../services/systemDatabase';

export const AdminCustomDomainManager: React.FC = () => {
  const [brand, setBrand] = useState<BrandConfig>(brandConfigService.getConfig());
  const [siteName, setSiteName] = useState(brand.appName);
  const [appShortName, setAppShortName] = useState(brand.appShortName);
  const [companyName, setCompanyName] = useState(brand.companyName);
  const [customDomain, setCustomDomain] = useState(brand.customDomain || '');
  const [supportEmail, setSupportEmail] = useState(brand.supportEmail);
  const [supportPhone, setSupportPhone] = useState(brand.supportPhone);
  const [tagline, setTagline] = useState(brand.tagline);
  const [logoUrl, setLogoUrl] = useState(brand.logoUrl || '');
  const [registrarName, setRegistrarName] = useState(brand.registrarName);

  // DNS Diagnostics
  const [isProbingDns, setIsProbingDns] = useState(false);
  const [dnsReport, setDnsReport] = useState<{
    resolved: boolean;
    ipAddresses: string[];
    cnameTargets: string[];
    isNetlifyPointed: boolean;
    message: string;
  } | null>(null);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    const unsub = brandConfigService.subscribe((cfg) => {
      setBrand(cfg);
      setSiteName(cfg.appName);
      setAppShortName(cfg.appShortName);
      setCompanyName(cfg.companyName);
      setCustomDomain(cfg.customDomain || '');
      setSupportEmail(cfg.supportEmail);
      setSupportPhone(cfg.supportPhone);
      setTagline(cfg.tagline);
      setLogoUrl(cfg.logoUrl || '');
      setRegistrarName(cfg.registrarName);
    });
    return () => unsub();
  }, []);

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const handleSaveBrandAndDomain = () => {
    const cleanedDomain = customDomain
      .trim()
      .replace(/^https?:\/\//i, '')
      .replace(/\/+$/, '');

    const updated = brandConfigService.updateBrandSettings({
      siteName: siteName.trim(),
      appShortName: appShortName.trim(),
      companyName: companyName.trim(),
      customDomain: cleanedDomain ? `https://${cleanedDomain}` : '',
      contactEmail: supportEmail.trim(),
      supportPhone: supportPhone.trim(),
      tagline: tagline.trim(),
      logoUrl: logoUrl.trim(),
      brandRegistrarName: registrarName.trim()
    });

    setBrand(updated);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 4000);
  };

  const handleProbeDns = async () => {
    const target = (customDomain || brand.detectedHostname)
      .replace(/^https?:\/\//i, '')
      .replace(/\/+$/, '')
      .trim();

    if (!target) return;

    setIsProbingDns(true);
    setDnsReport(null);

    try {
      // Query Google DNS over HTTPS for A records
      const aRes = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(target)}&type=A`);
      const aData = await aRes.json();
      const ipAddresses = (aData.Answer || [])
        .filter((ans: any) => ans.type === 1)
        .map((ans: any) => ans.data);

      // Query CNAME for www subdomain
      const cnameRes = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(`www.${target}`)}&type=CNAME`);
      const cnameData = await cnameRes.json();
      const cnameTargets = (cnameData.Answer || [])
        .filter((ans: any) => ans.type === 5)
        .map((ans: any) => ans.data);

      const isNetlify = ipAddresses.some((ip: string) => ip === '75.2.60.5' || ip === '100.24.208.97') ||
        cnameTargets.some((cn: string) => cn.includes('netlify.app'));

      setDnsReport({
        resolved: ipAddresses.length > 0,
        ipAddresses,
        cnameTargets,
        isNetlifyPointed: isNetlify,
        message: ipAddresses.length > 0
          ? `DNS successfully resolved ${ipAddresses.length} A records.`
          : 'No authoritative A records found for this domain yet. Please check DNS propagation.'
      });
    } catch (e) {
      setDnsReport({
        resolved: false,
        ipAddresses: [],
        cnameTargets: [],
        isNetlifyPointed: false,
        message: 'DNS probe failed or domain is not yet active.'
      });
    } finally {
      setIsProbingDns(false);
    }
  };

  return (
    <div className="space-y-8 text-slate-100">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-semibold mb-2">
            <Sparkles className="w-3.5 h-3.5" /> 100% White-Label & Custom Domain Engine
          </div>
          <h2 className="text-2xl font-black text-white">Custom Domain & App Branding Setup</h2>
          <p className="text-xs text-slate-400 max-w-2xl">
            Configure your custom production domain (e.g. <span className="font-mono text-cyan-400">yourbrand.com</span>), custom application brand name, legal entity, and registrar identity for seamless deployment to Netlify, GitHub, and cloud servers.
          </p>
        </div>

        <button
          onClick={handleSaveBrandAndDomain}
          className="px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg transition-all flex items-center gap-2 shrink-0 self-start sm:self-auto active:scale-98"
        >
          <Check className="w-4 h-4" /> Save & Apply Globally
        </button>
      </div>

      {saveSuccess && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>Branding and Custom Domain settings saved and applied to entire application! Document title, navigation, links, and emails now reflect your custom brand.</span>
        </div>
      )}

      {/* Runtime Host Detection Card */}
      <div className="p-6 bg-slate-950/80 border border-slate-800 rounded-3xl space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="font-bold text-sm text-white flex items-center gap-2">
            <Server className="w-4 h-4 text-blue-400" /> Detected Runtime Host & Platform
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 text-xs font-mono">
            Origin: {brand.detectedOrigin}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs font-mono">
          <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 space-y-1">
            <span className="text-slate-500 text-[10px] uppercase font-sans">Active Hostname</span>
            <div className="text-white font-bold truncate">{brand.detectedHostname}</div>
          </div>
          <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 space-y-1">
            <span className="text-slate-500 text-[10px] uppercase font-sans">Effective Canonical URL</span>
            <div className="text-emerald-400 font-bold truncate">{brand.siteUrl}</div>
          </div>
          <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 space-y-1">
            <span className="text-slate-500 text-[10px] uppercase font-sans">Custom Domain Status</span>
            <div className={`font-bold ${brand.isCustomDomainConfigured ? 'text-emerald-400' : 'text-amber-400'}`}>
              {brand.isCustomDomainConfigured ? 'Bound to Custom Domain' : 'Using Runtime Origin'}
            </div>
          </div>
        </div>
      </div>

      {/* Section 1: Custom App Name & Branding */}
      <div className="p-6 sm:p-8 bg-slate-950/80 border border-slate-800 rounded-3xl space-y-6 shadow-xl">
        <h3 className="text-base font-bold text-white flex items-center gap-2">
          <Sliders className="w-4 h-4 text-indigo-400" /> Application Identity & White-Label Details
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
          
          {/* Site Name */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-300">
              Primary Site Branding Name <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
              placeholder="e.g. Celoxa Ghana Cloud Systems or YourBrand"
              className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-[11px] text-slate-500">
              Replaces all default app titles, browser tab titles, and main navbar branding.
            </p>
          </div>

          {/* Short Name */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-300">
              Short App / Brand Name
            </label>
            <input
              type="text"
              value={appShortName}
              onChange={(e) => setAppShortName(e.target.value)}
              placeholder="e.g. Celoxa or YourBrand"
              className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-[11px] text-slate-500">
              Used in mobile headers, invoice badges, and compact notifications.
            </p>
          </div>

          {/* Legal Company Name */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-300">
              Legal Business / Entity Name
            </label>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="e.g. Celoxa Technologies Ltd"
              className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-[11px] text-slate-500">
              Shown in legal copyright notices, invoices, and SLA agreements.
            </p>
          </div>

          {/* Support Email */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-300">
              Primary Support & Contact Email
            </label>
            <input
              type="email"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              placeholder="e.g. support@yourdomain.com"
              className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-[11px] text-slate-500">
              Used as sender/reply-to address in system emails and client notifications.
            </p>
          </div>

          {/* Tagline */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-300">
              Brand Tagline
            </label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="e.g. Enterprise Domain Registrar & NVMe Cloud Systems"
              className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-[11px] text-slate-500">
              Appended to browser title and hero headers.
            </p>
          </div>

          {/* Accredited Registrar Title */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-300">
              Authoritative Registrar Identification
            </label>
            <input
              type="text"
              value={registrarName}
              onChange={(e) => setRegistrarName(e.target.value)}
              placeholder="e.g. Celoxa Technology Group Ltd (IANA ID 9942)"
              className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-[11px] text-slate-500">
              Shown as target registrar on domain transfer contracts and WHOIS records.
            </p>
          </div>

        </div>
      </div>

      {/* Section 2: Custom Domain Configuration */}
      <div className="p-6 sm:p-8 bg-slate-950/80 border border-slate-800 rounded-3xl space-y-6 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Globe className="w-4 h-4 text-emerald-400" /> Custom Domain & Production URL
          </h3>

          <button
            onClick={handleProbeDns}
            disabled={isProbingDns}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-bold rounded-xl border border-slate-700 flex items-center gap-2 disabled:opacity-50"
          >
            {isProbingDns ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5 text-amber-400" />}
            Test Live DNS Resolution
          </button>
        </div>

        <div className="space-y-3">
          <label className="font-bold text-slate-300 text-xs">
            Primary Production Domain / URL
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={customDomain}
              onChange={(e) => setCustomDomain(e.target.value)}
              placeholder="e.g. https://celoxaghana.online or yourbrand.com"
              className="flex-1 px-4 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              onClick={handleSaveBrandAndDomain}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow transition-all"
            >
              Update Domain
            </button>
          </div>
          <p className="text-[11px] text-slate-400">
            When set, all self-referential links, OAuth redirects, and payment callback URLs will automatically use this custom domain.
          </p>
        </div>

        {/* DNS Diagnostics Probe Results */}
        {dnsReport && (
          <div className={`p-4 rounded-2xl border text-xs space-y-2 ${dnsReport.resolved ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200' : 'bg-amber-500/10 border-amber-500/30 text-amber-200'}`}>
            <div className="flex items-center gap-2 font-bold">
              {dnsReport.resolved ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <AlertTriangle className="w-4 h-4 text-amber-400" />}
              <span>{dnsReport.message}</span>
            </div>

            {dnsReport.ipAddresses.length > 0 && (
              <div className="flex items-center gap-2 text-[11px] font-mono">
                <span className="text-slate-400">Resolved A IPs:</span>
                <span className="text-white font-bold">{dnsReport.ipAddresses.join(', ')}</span>
                {dnsReport.isNetlifyPointed && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px]">
                    Netlify Load Balancer Detected
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Netlify & GitHub DNS Configuration Guide */}
        <div className="border-t border-slate-800/80 pt-6 space-y-4">
          <div className="font-bold text-white text-xs uppercase tracking-wider">
            DNS Records for Netlify & Custom Domain Setup
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300 border border-slate-800 rounded-xl overflow-hidden">
              <thead className="bg-slate-900 text-slate-400 text-[11px] uppercase">
                <tr>
                  <th className="p-3">Record Type</th>
                  <th className="p-3">Host / Name</th>
                  <th className="p-3">Value / Target</th>
                  <th className="p-3">Purpose</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 font-mono text-[11px]">
                <tr>
                  <td className="p-3 font-bold text-blue-400">A</td>
                  <td className="p-3 text-white">@</td>
                  <td className="p-3 text-emerald-400">75.2.60.5</td>
                  <td className="p-3 font-sans text-slate-400 text-xs">Netlify Apex Anycast IP 1</td>
                  <td className="p-3 text-right font-sans">
                    <button onClick={() => handleCopy('75.2.60.5', 'a1')} className="text-blue-400 hover:text-blue-300">
                      {copiedKey === 'a1' ? 'Copied!' : 'Copy'}
                    </button>
                  </td>
                </tr>
                <tr>
                  <td className="p-3 font-bold text-blue-400">A</td>
                  <td className="p-3 text-white">@</td>
                  <td className="p-3 text-emerald-400">100.24.208.97</td>
                  <td className="p-3 font-sans text-slate-400 text-xs">Netlify Apex Anycast IP 2</td>
                  <td className="p-3 text-right font-sans">
                    <button onClick={() => handleCopy('100.24.208.97', 'a2')} className="text-blue-400 hover:text-blue-300">
                      {copiedKey === 'a2' ? 'Copied!' : 'Copy'}
                    </button>
                  </td>
                </tr>
                <tr>
                  <td className="p-3 font-bold text-indigo-400">CNAME</td>
                  <td className="p-3 text-white">www</td>
                  <td className="p-3 text-emerald-400">your-site.netlify.app</td>
                  <td className="p-3 font-sans text-slate-400 text-xs">Subdomain alias to Netlify</td>
                  <td className="p-3 text-right font-sans">
                    <button onClick={() => handleCopy('your-site.netlify.app', 'cname')} className="text-blue-400 hover:text-blue-300">
                      {copiedKey === 'cname' ? 'Copied!' : 'Copy'}
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Environment Variables Reference for Netlify */}
        <div className="border-t border-slate-800/80 pt-6 space-y-3">
          <div className="flex items-center justify-between">
            <div className="font-bold text-white text-xs uppercase tracking-wider">
              Environment Variables for Netlify & GitHub (Optional)
            </div>
            <button
              onClick={() => handleCopy(
                `VITE_APP_NAME="${siteName}"\nVITE_APP_SHORT_NAME="${appShortName}"\nVITE_SITE_URL="${customDomain || brand.siteUrl}"\nVITE_COMPANY_NAME="${companyName}"\nVITE_SUPPORT_EMAIL="${supportEmail}"`,
                'env'
              )}
              className="text-xs text-blue-400 hover:text-blue-300 font-semibold flex items-center gap-1"
            >
              <Copy className="w-3 h-3" /> {copiedKey === 'env' ? 'Copied Variables!' : 'Copy Netlify Env Snippet'}
            </button>
          </div>

          <pre className="p-4 bg-slate-900 border border-slate-800 rounded-2xl text-[11px] font-mono text-cyan-300 overflow-x-auto">
{`VITE_APP_NAME="${siteName}"
VITE_APP_SHORT_NAME="${appShortName}"
VITE_SITE_URL="${customDomain || brand.siteUrl}"
VITE_COMPANY_NAME="${companyName}"
VITE_SUPPORT_EMAIL="${supportEmail}"
VITE_DEFAULT_REGISTRAR="${registrarName}"`}
          </pre>
          <p className="text-[11px] text-slate-400">
            Paste these into <strong>Netlify → Site configuration → Environment variables</strong> so builds automatically embed your custom brand name without requiring any code edits.
          </p>
        </div>

      </div>

      {/* Pre-Launch Readiness & Netlify Build Credit Guard */}
      <div className="p-6 rounded-3xl bg-slate-950/80 border border-emerald-500/30 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-black uppercase tracking-wider">
              <Zap className="w-3 h-3" /> Launch Readiness &amp; Netlify Credit Guard
            </div>
            <h3 className="text-base font-black text-white">
              Ready to Connect Your Domain With Zero Code Changes
            </h3>
            <p className="text-xs text-slate-400">
              While your bank Visa card is temporarily offline, everything below is already pre-configured so you can attach your domain in minutes once payments unlock.
            </p>
          </div>
          <button
            onClick={() => handleCopy('git commit -m "chore: update notes [skip ci]"', 'skipci')}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 shrink-0"
          >
            <Copy className="w-3.5 h-3.5 text-cyan-400" />
            {copiedKey === 'skipci' ? 'Copied [skip ci]!' : 'Copy [skip ci] Tag'}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Readiness Checklist */}
          <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-2.5">
            <div className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              Zero-Change Launch Checklist
            </div>
            <ul className="space-y-2 text-xs text-slate-300">
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span><strong>Dynamic Host Detection:</strong> Sitemaps, OAuth origins, and links adapt automatically when you attach your custom domain in Netlify.</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span><strong>Reseller Safe Queue Mode:</strong> Backend auto-buying starts disabled so paid customer domains safely queue until your reseller wallet is funded.</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span><strong>Portable Database Ready:</strong> Export a signed <span className="font-mono text-white">.celoxadb.json</span> archive anytime and restore it on any new domain or host.</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <span><strong>Own Brand Domain Tip:</strong> Buy your main company domain at exact wholesale cost on <strong>Cloudflare Registrar</strong> (no markup + free SSL/CDN), then point A/CNAME records above to Netlify.</span>
              </li>
            </ul>
          </div>

          {/* Netlify Build Credit Savings */}
          <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-2.5">
            <div className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-indigo-400" />
              How to Save Netlify Build Credits
            </div>
            <ul className="space-y-2 text-xs text-slate-300">
              <li className="flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span><strong>Auto-Skip Enabled in <span className="font-mono text-white">netlify.toml</span>:</strong> Pushes that only edit documentation (<span className="font-mono">*.md</span>) or tests automatically skip Netlify builds (0 minutes charged).</span>
              </li>
              <li className="flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                <span><strong>Use <span className="font-mono text-cyan-300">[skip ci]</span> in Commit Messages:</strong> Add <span className="font-mono text-cyan-300">[skip ci]</span> whenever pushing work-in-progress edits to GitHub so Netlify does not rebuild until you are ready.</span>
              </li>
              <li className="flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span><strong>Pause Auto-Publishing While Offline:</strong> In <em>Netlify → Site configuration → Build &amp; deploy → Stop builds</em>, you can pause deploys during heavy editing and trigger one manual deploy when finished.</span>
              </li>
              <li className="flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <span><strong>Disable Unused Branch Previews:</strong> Keep automatic deploys on <span className="font-mono">main</span> only and batch multiple small edits into one push.</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

    </div>
  );
};
