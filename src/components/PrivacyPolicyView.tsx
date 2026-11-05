import React, { useState } from 'react';
import {
  ShieldCheck,
  Lock,
  FileText,
  CheckCircle2,
  Globe,
  Database,
  Eye,
  UserCheck,
  Server,
  HelpCircle,
  Download,
  Printer,
  ChevronRight,
  ExternalLink,
  Mail,
  Phone,
  MapPin,
  Building,
  Key,
  CreditCard,
  Search,
  Scale
} from 'lucide-react';

interface PrivacyPolicyViewProps {
  onBack?: () => void;
  onNavigateView?: (view: string) => void;
}

export const PrivacyPolicyView: React.FC<PrivacyPolicyViewProps> = ({
  onBack,
  onNavigateView
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeSection, setActiveSection] = useState('overview');
  const [cookieConsent, setCookieConsent] = useState({
    essential: true, // required
    analytics: true,
    performance: true,
    marketing: false
  });
  const [savedConsentMsg, setSavedConsentMsg] = useState(false);

  const lastUpdated = "October 2, 2026";
  const effectiveDate = "January 1, 2026";
  const legalEntity = "Celoxa Technologies Ltd";
  const brandName = "Celoxa Ghana Cloud Systems & ApexDomain";
  const registrationNumber = "CS129842024-GH";
  const dpcNumber = "DPC/REG/2026/09941"; // Ghana Data Protection Commission registration number

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadText = () => {
    const textContent = `
${brandName} - OFFICIAL PRIVACY & DATA PROTECTION POLICY
Operated by ${legalEntity} (Registration: ${registrationNumber})
Data Protection Commission ID: ${dpcNumber}
Effective Date: ${effectiveDate} | Last Updated: ${lastUpdated}
Website: https://celoxaghana.online | Support: privacy@celoxaghana.online

1. INTRODUCTION & STATUTORY COMPLIANCE
${legalEntity} is fully committed to upholding privacy rights in compliance with the Ghana Data Protection Act, 2012 (Act 843), the General Data Protection Regulation (GDPR - EU 2016/679), and the ICANN 2013 Registrar Accreditation Agreement (RAA).

2. DATA WE COLLECT
- Account & Verification: Full name, official email, phone number, national identification / passport (where required by registry regulations), business registration details.
- WHOIS Registry Data: Registrant, Admin, Technical, and Billing contact details submitted to registry operators. Free WHOIS privacy masking is applied by default on eligible TLDs.
- Billing & Financial: Mobile Money (MTN MoMo, Telecel Cash, AT Money) and Card transactions processed via PCI-DSS Level 1 certified processors (Paystack). We do not store raw card numbers.
- Technical & Infrastructure Logs: IP addresses, Anycast DNS queries, cPanel server logs, SSH access records, SSL handshakes, and diagnostic probes.

3. YOUR RIGHTS UNDER GHANA ACT 843 & GDPR
You hold the right to access, rectify, restrict, export, and delete your personal information, subject to mandatory ICANN data retention periods.

For data protection inquiries or to contact our Data Protection Officer (DPO):
Email: privacy@celoxaghana.online | Phone: +233 266842517
Location: Accra Digital Center, Ring Road West, Accra, Ghana
`.trim();

    const element = document.createElement("a");
    const file = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
    element.href = URL.createObjectURL(file);
    element.download = `privacy-policy-celoxa-${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const handleSaveCookiePreferences = () => {
    try {
      localStorage.setItem('CELOXA_COOKIE_CONSENT', JSON.stringify({
        ...cookieConsent,
        savedAt: new Date().toISOString()
      }));
    } catch {}
    setSavedConsentMsg(true);
    setTimeout(() => setSavedConsentMsg(false), 3000);
  };

  const sections = [
    { id: 'overview', title: '1. Institutional Overview & Scope', icon: Building },
    { id: 'compliance', title: '2. Statutory Compliance (Act 843 & GDPR)', icon: Scale },
    { id: 'collection', title: '3. Personal Data We Collect', icon: Database },
    { id: 'whois-privacy', title: '4. ICANN WHOIS & Domain Privacy Guard', icon: Lock },
    { id: 'payments', title: '5. Payment & Mobile Money (Paystack)', icon: CreditCard },
    { id: 'hosting-logs', title: '6. NVMe Hosting & Server Access Logs', icon: Server },
    { id: 'cookies', title: '7. Cookies & Tracking Preferences', icon: Eye },
    { id: 'user-rights', title: '8. User Rights & Data Deletion', icon: UserCheck },
    { id: 'subprocessors', title: '9. Third-Party Sub-Processors', icon: Globe },
    { id: 'contact-dpo', title: '10. Data Protection Officer & Contact', icon: Mail },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10 px-4 sm:px-6 lg:px-8">
      {/* Header Banner */}
      <div className="max-w-6xl mx-auto mb-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-gradient-to-r from-slate-900 via-indigo-950/70 to-slate-900 p-8 rounded-3xl border border-slate-800 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
          
          <div className="relative z-10">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                Data Protection Act 2012 (Act 843)
              </span>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30 font-mono">
                GDPR &amp; ICANN RAA Compliant
              </span>
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                DPC Reg: {dpcNumber}
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
              Privacy Policy &amp; Data Protection Charter
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm mt-2 max-w-2xl leading-relaxed">
              Transparent, commercial-grade privacy commitment from {legalEntity}. Explaining how your domain registrations, NVMe hosting accounts, DNS records, and payments are protected under Ghanaian and international data protection laws.
            </p>

            <div className="flex items-center gap-4 text-xs font-bold text-slate-400 mt-4">
              <span>Last Revised: <strong className="text-white">{lastUpdated}</strong></span>
              <span>•</span>
              <span>Effective Date: <strong className="text-white">{effectiveDate}</strong></span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-row md:flex-col gap-2.5 shrink-0 relative z-10">
            {onBack && (
              <button
                onClick={onBack}
                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-blue-600/25 transition-all text-center"
              >
                Return to Previous Page
              </button>
            )}
            <button
              onClick={handlePrint}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white text-xs font-bold rounded-xl border border-slate-700 transition-all flex items-center justify-center gap-2"
            >
              <Printer className="w-4 h-4 text-cyan-400" />
              <span>Print Policy</span>
            </button>
            <button
              onClick={handleDownloadText}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white text-xs font-bold rounded-xl border border-slate-700 transition-all flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4 text-emerald-400" />
              <span>Download (.txt)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Layout with Sidebar TOC */}
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Table of Contents */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-slate-900/90 rounded-3xl p-6 border border-slate-800 shadow-xl sticky top-6">
            <h3 className="text-sm font-black uppercase text-slate-400 tracking-wider mb-4 flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-400" />
              <span>Policy Index</span>
            </h3>

            {/* In-Policy Search */}
            <div className="relative mb-4">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search privacy topics..."
                className="w-full bg-slate-950 border border-slate-800 focus:border-blue-500 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 outline-none transition-all"
              />
            </div>

            <nav className="space-y-1">
              {sections.map((sec) => {
                const Icon = sec.icon;
                const isSelected = activeSection === sec.id;
                return (
                  <button
                    key={sec.id}
                    onClick={() => {
                      setActiveSection(sec.id);
                      const el = document.getElementById(sec.id);
                      if (el) el.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-all ${
                      isSelected
                        ? 'bg-blue-600/20 text-blue-300 border border-blue-500/40 font-bold'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-blue-400' : 'text-slate-500'}`} />
                    <span className="truncate">{sec.title}</span>
                  </button>
                );
              })}
            </nav>

            {/* Quick Contact Box */}
            <div className="mt-6 pt-6 border-t border-slate-800">
              <div className="text-xs font-bold text-white mb-1">Need Data Privacy Assistance?</div>
              <p className="text-[11px] text-slate-400 mb-3">Our dedicated Data Protection Officer is ready to assist with access requests or deletion inquiries.</p>
              <a
                href="mailto:privacy@celoxaghana.online"
                className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-blue-400 hover:text-blue-300 text-xs font-bold rounded-xl border border-slate-700 transition-all flex items-center justify-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>privacy@celoxaghana.online</span>
              </a>
            </div>
          </div>
        </div>

        {/* Right Policy Body */}
        <div className="lg:col-span-8 space-y-8">
          
          {/* Section 1: Overview */}
          <section id="overview" className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-xl scroll-mt-6">
            <div className="flex items-center gap-2 text-xs font-black uppercase text-blue-400 tracking-wider mb-2">
              <Building className="w-4 h-4" />
              <span>Section 1</span>
            </div>
            <h2 className="text-xl font-black text-white mb-3">1. Institutional Overview &amp; Legal Scope</h2>
            <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed font-normal">
              <p>
                This Privacy Policy and Data Protection Charter governs the manner in which <strong>{legalEntity}</strong> (operating under commercial brand names including <strong>{brandName}</strong>, registered with the Registrar General&apos;s Department of Ghana under registration number <strong>{registrationNumber}</strong>) collects, processes, stores, protects, and discloses personal data collected from clients, visitors, domain registrants, and hosting subscribers.
              </p>
              <p>
                This policy applies universally across all our domains, cloud management consoles, Anycast DNS clusters, cPanel provisioning nodes, payment checkpoints, support desks, and mobile interfaces.
              </p>
            </div>
          </section>

          {/* Section 2: Statutory Compliance */}
          <section id="compliance" className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-xl scroll-mt-6">
            <div className="flex items-center gap-2 text-xs font-black uppercase text-emerald-400 tracking-wider mb-2">
              <Scale className="w-4 h-4" />
              <span>Section 2</span>
            </div>
            <h2 className="text-xl font-black text-white mb-3">2. Statutory Compliance (Act 843, GDPR &amp; ICANN)</h2>
            <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed font-normal">
              <p>
                Our infrastructure and operational practices strictly adhere to the following statutory frameworks:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 my-4">
                <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800">
                  <div className="text-xs font-bold text-white flex items-center gap-2 mb-1">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Ghana Data Protection Act (Act 843)</span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Registered with the Data Protection Commission (DPC ID: {dpcNumber}). Full compliance with lawful data processing, data minimization, and cross-border transfer requirements.
                  </p>
                </div>

                <div className="p-4 bg-slate-950 rounded-2xl border border-slate-800">
                  <div className="text-xs font-bold text-white flex items-center gap-2 mb-1">
                    <CheckCircle2 className="w-4 h-4 text-blue-400" />
                    <span>EU General Data Protection (GDPR)</span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Compliant with Regulation (EU) 2016/679 for international clients and EU citizens, guaranteeing the right to be forgotten, data portability, and breach notifications within 72 hours.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Section 3: Data We Collect */}
          <section id="collection" className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-xl scroll-mt-6">
            <div className="flex items-center gap-2 text-xs font-black uppercase text-cyan-400 tracking-wider mb-2">
              <Database className="w-4 h-4" />
              <span>Section 3</span>
            </div>
            <h2 className="text-xl font-black text-white mb-3">3. Personal Data We Collect</h2>
            <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
              <p>We collect and process personal data solely when necessary for delivering commercial domain registration, cPanel NVMe hosting, and billing operations:</p>
              <ul className="list-disc pl-5 space-y-2 text-xs text-slate-300">
                <li><strong className="text-white">Account Identification:</strong> Full legal name, business organization name, verified primary email address, Ghanaian or international mobile contact number, and encrypted password hash (Argon2 / bcrypt).</li>
                <li><strong className="text-white">Domain Registrant Information:</strong> Physical mailing address, administrative contact, technical contact, and phone number required by ICANN and top-level registry operators (e.g. Verisign for .com, GH Registry for .gh, Identity Digital, Nominet).</li>
                <li><strong className="text-white">Payment &amp; Transaction Identifiers:</strong> Mobile money phone numbers (MTN, Telecel, AT Money), Paystack reference tokens, transaction receipt numbers, and invoice billing records. Raw card numbers are NEVER stored on our servers.</li>
                <li><strong className="text-white">Server &amp; Network Diagnostics:</strong> Public IP address, user-agent string, DNS query timestamps, SSL handshake metadata, and server resource usage metrics (RAM, CPU, NVMe disk I/O).</li>
              </ul>
            </div>
          </section>

          {/* Section 4: WHOIS Privacy */}
          <section id="whois-privacy" className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-xl scroll-mt-6">
            <div className="flex items-center gap-2 text-xs font-black uppercase text-amber-400 tracking-wider mb-2">
              <Lock className="w-4 h-4" />
              <span>Section 4</span>
            </div>
            <h2 className="text-xl font-black text-white mb-3">4. ICANN WHOIS &amp; Domain Privacy Guard</h2>
            <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
              <p>
                Under the ICANN 2013 Registrar Accreditation Agreement (RAA), registrars must collect valid contact information for every domain registration. However, to shield our customers from spammers, identity thieves, and unsolicited telemarketing:
              </p>
              <div className="p-4 rounded-2xl bg-amber-950/20 border border-amber-500/30 text-xs text-amber-200">
                <span className="font-extrabold text-amber-300">Complimentary WHOIS Privacy Guard: </span>
                <span>
                  Celoxa applies automated Free WHOIS ID Protection to all eligible domain extensions (.com, .org, .net, .ai, .io, .tech, etc.). Your personal email and phone number are replaced with an anonymous proxy address in public WHOIS and RDAP databases.
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Certain country-code TLDs (such as .gh or .us) may have specific regulatory restrictions requiring transparent public registrant data as mandated by local national telecom authorities (NITA/NCA).
              </p>
            </div>
          </section>

          {/* Section 5: Payments & MoMo */}
          <section id="payments" className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-xl scroll-mt-6">
            <div className="flex items-center gap-2 text-xs font-black uppercase text-purple-400 tracking-wider mb-2">
              <CreditCard className="w-4 h-4" />
              <span>Section 5</span>
            </div>
            <h2 className="text-xl font-black text-white mb-3">5. Payment &amp; Mobile Money Security (Paystack)</h2>
            <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
              <p>
                All digital financial settlements—including MTN Mobile Money, Telecel Cash, Visa, Mastercard, and Bank EFT transfers—are processed via our authorized payment partner, <strong>Paystack Payments Limited</strong> (a Stripe company).
              </p>
              <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-300">
                <li>Paystack is certified with <strong>PCI-DSS Level 1</strong>, the highest international security benchmark in the global payments industry.</li>
                <li>Your full credit card number, CVV code, and mobile money PIN are handled exclusively within encrypted bank-grade iframes. Celoxa never intercepts or stores raw payment credentials.</li>
                <li>All transaction communications utilize 256-bit TLS 1.3 cryptographic tunneling.</li>
              </ul>
            </div>
          </section>

          {/* Section 6: NVMe Hosting & Access Logs */}
          <section id="hosting-logs" className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-xl scroll-mt-6">
            <div className="flex items-center gap-2 text-xs font-black uppercase text-indigo-400 tracking-wider mb-2">
              <Server className="w-4 h-4" />
              <span>Section 6</span>
            </div>
            <h2 className="text-xl font-black text-white mb-3">6. NVMe Hosting &amp; Server Access Logs</h2>
            <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
              <p>
                When you deploy websites or cloud applications on our cPanel/WHM NVMe servers, our edge systems automatically maintain standard Apache/LiteSpeed web server logs, PHP error logs, and SSH/FTP access history:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-xs text-slate-400">
                <li>Logs are retained for a rolling window of 90 days for cybersecurity analysis, DDoS mitigation, and intrusion prevention.</li>
                <li>Client database records and files stored on your virtual hosting space remain your exclusive proprietary property. Our system administrators access hosting accounts solely upon explicit client authorization via support tickets.</li>
              </ul>
            </div>
          </section>

          {/* Section 7: Cookie Preferences Studio */}
          <section id="cookies" className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-xl scroll-mt-6">
            <div className="flex items-center gap-2 text-xs font-black uppercase text-teal-400 tracking-wider mb-2">
              <Eye className="w-4 h-4" />
              <span>Section 7</span>
            </div>
            <h2 className="text-xl font-black text-white mb-2">7. Cookies &amp; Tracking Preferences Studio</h2>
            <p className="text-slate-400 text-xs sm:text-sm mb-6">
              Manage your local cookie preferences directly from this interface. We respect Do Not Track (DNT) browser signals.
            </p>

            <div className="space-y-3 bg-slate-950 p-5 rounded-2xl border border-slate-800">
              {/* Essential */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <span>Strictly Essential Cookies</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 font-mono">Always Active</span>
                  </div>
                  <div className="text-[11px] text-slate-400">Required for domain cart checkout, user sessions, and CSRF security tokens.</div>
                </div>
                <input type="checkbox" checked disabled className="w-4 h-4 accent-blue-500 rounded cursor-not-allowed opacity-75" />
              </div>

              {/* Analytics */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-800/80">
                <div>
                  <div className="text-xs font-bold text-white">Performance &amp; Analytics Cookies</div>
                  <div className="text-[11px] text-slate-400">Helps us aggregate page load times and DNS query speeds to enhance infrastructure.</div>
                </div>
                <input
                  type="checkbox"
                  checked={cookieConsent.analytics}
                  onChange={(e) => setCookieConsent({ ...cookieConsent, analytics: e.target.checked })}
                  className="w-4 h-4 accent-blue-500 rounded cursor-pointer"
                />
              </div>

              {/* Marketing */}
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-white">Promotional TLD Notification Cookies</div>
                  <div className="text-[11px] text-slate-400">Tailors registry promotions and flash discount alerts for new TLD launches.</div>
                </div>
                <input
                  type="checkbox"
                  checked={cookieConsent.marketing}
                  onChange={(e) => setCookieConsent({ ...cookieConsent, marketing: e.target.checked })}
                  className="w-4 h-4 accent-blue-500 rounded cursor-pointer"
                />
              </div>

              <div className="pt-3 flex items-center justify-between">
                <span className="text-xs text-emerald-400 font-semibold">
                  {savedConsentMsg ? 'Preferences saved to browser storage!' : ''}
                </span>
                <button
                  type="button"
                  onClick={handleSaveCookiePreferences}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-md transition-all"
                >
                  Save Cookie Preferences
                </button>
              </div>
            </div>
          </section>

          {/* Section 8: User Rights */}
          <section id="user-rights" className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-xl scroll-mt-6">
            <div className="flex items-center gap-2 text-xs font-black uppercase text-rose-400 tracking-wider mb-2">
              <UserCheck className="w-4 h-4" />
              <span>Section 8</span>
            </div>
            <h2 className="text-xl font-black text-white mb-3">8. Your Statutory Rights (Act 843 &amp; GDPR)</h2>
            <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
              <p>Under Ghanaian and international privacy jurisprudence, you retain the following enforceable rights:</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
                  <strong className="text-white block mb-1">Right to Access:</strong>
                  Request a complete machine-readable copy of your personal data held across our systems.
                </div>
                <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
                  <strong className="text-white block mb-1">Right to Rectification:</strong>
                  Update contact or WHOIS details instantly via your client dashboard.
                </div>
                <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
                  <strong className="text-white block mb-1">Right to Erasure:</strong>
                  Request full deletion of your profile, subject to statutory tax and ICANN domain registry retention rules.
                </div>
                <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
                  <strong className="text-white block mb-1">Right to Data Portability:</strong>
                  Export all DNS zone files, email backups, and billing invoices in standard formats.
                </div>
              </div>
            </div>
          </section>

          {/* Section 9: Sub-Processors */}
          <section id="subprocessors" className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-xl scroll-mt-6">
            <div className="flex items-center gap-2 text-xs font-black uppercase text-blue-400 tracking-wider mb-2">
              <Globe className="w-4 h-4" />
              <span>Section 9</span>
            </div>
            <h2 className="text-xl font-black text-white mb-3">9. Authorized Third-Party Sub-Processors</h2>
            <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
              <p>To deliver automated 24/7 registrar services, we partner with vetted, enterprise-grade sub-processors under binding Data Processing Agreements (DPAs):</p>
              <div className="overflow-x-auto mt-2">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 font-bold uppercase">
                      <th className="pb-2">Sub-Processor</th>
                      <th className="pb-2">Service Provided</th>
                      <th className="pb-2">Jurisdiction</th>
                      <th className="pb-2 text-right">Data Security Standard</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-slate-300">
                    <tr>
                      <td className="py-2.5 font-bold text-white">Paystack Payments Ltd</td>
                      <td className="py-2.5">Mobile Money &amp; Card Processing</td>
                      <td className="py-2.5">Ghana / Nigeria / Ireland</td>
                      <td className="py-2.5 text-right font-mono text-emerald-400">PCI-DSS Level 1</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 font-bold text-white">ICANN Registries (Verisign, NiRA)</td>
                      <td className="py-2.5">Authoritative TLD Registry Operations</td>
                      <td className="py-2.5">USA / Ghana / Global</td>
                      <td className="py-2.5 text-right font-mono text-blue-400">ICANN RAA 2013</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 font-bold text-white">cPanel L.L.C.</td>
                      <td className="py-2.5">Web Hosting Control Panel Engine</td>
                      <td className="py-2.5">USA / EU</td>
                      <td className="py-2.5 text-right font-mono text-cyan-400">SOC 2 Type II</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 font-bold text-white">Google Cloud Systems</td>
                      <td className="py-2.5">Anycast Cloud &amp; AI Intelligence</td>
                      <td className="py-2.5">EU / Global</td>
                      <td className="py-2.5 text-right font-mono text-emerald-400">ISO 27001 / GDPR</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* Section 10: Contact DPO */}
          <section id="contact-dpo" className="bg-slate-900/90 rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-xl scroll-mt-6">
            <div className="flex items-center gap-2 text-xs font-black uppercase text-emerald-400 tracking-wider mb-2">
              <Mail className="w-4 h-4" />
              <span>Section 10</span>
            </div>
            <h2 className="text-xl font-black text-white mb-3">10. Contacting our Data Protection Officer (DPO)</h2>
            <div className="space-y-4 text-xs sm:text-sm text-slate-300 leading-relaxed">
              <p>
                If you have questions regarding this charter, wish to exercise your rights under Ghana Act 843 or GDPR, or wish to report a privacy concern, please contact our designated Data Protection Officer:
              </p>
              
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-5 bg-slate-950 rounded-2xl border border-slate-800">
                <div>
                  <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5 mb-1">
                    <Mail className="w-3.5 h-3.5 text-blue-400" />
                    <span>Official Email</span>
                  </div>
                  <a href="mailto:privacy@celoxaghana.online" className="text-xs font-bold text-white hover:text-blue-400 transition-colors">
                    privacy@celoxaghana.online
                  </a>
                </div>

                <div>
                  <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5 mb-1">
                    <Phone className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Direct Privacy Hotline</span>
                  </div>
                  <a href="tel:+233266842517" className="text-xs font-bold text-white hover:text-emerald-400 transition-colors">
                    +233 266842517
                  </a>
                </div>

                <div>
                  <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5 mb-1">
                    <MapPin className="w-3.5 h-3.5 text-amber-400" />
                    <span>Institutional Address</span>
                  </div>
                  <div className="text-xs font-bold text-white">
                    Accra Digital Center, Accra, Ghana
                  </div>
                </div>
              </div>
            </div>
          </section>

        </div>
      </div>
    </div>
  );
};
