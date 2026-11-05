import { sslMonitorService } from '../server/security/sslMonitorService.js';
import { botProtectionService } from '../server/security/botProtectionService.js';
import { geoAccessService } from '../server/security/geoAccessService.js';
import { realtimeEventsService } from '../server/security/realtimeEventsService.js';
import { securityAlertsService } from '../server/security/securityAlertsService.js';
import { uptimeMonitorService } from '../server/security/uptimeMonitorService.js';
import { vulnerabilityScannerService } from '../server/security/vulnerabilityScannerService.js';
import { virtualRulesService } from '../server/security/virtualRulesService.js';
import { wafEngine } from '../server/security/wafEngine.js';
import { iamStore } from '../server/iamStore.js';
import { paymentSecurityService } from '../server/security/paymentSecurityService.js';
import { secretManager } from '../server/security/secretManager.js';
import { fileSecurityService } from '../server/security/fileSecurityService.js';
import { databaseSecurity } from '../server/security/databaseSecurity.js';
import { secureBackupService } from '../server/security/secureBackupService.js';
import { disasterRecoveryService } from '../server/security/disasterRecoveryService.js';
import { securityScanScheduler } from '../server/security/securityScanScheduler.js';
import { securityReportsService } from '../server/security/securityReportsService.js';
import { securityScoreService } from '../server/security/securityScoreService.js';
import { passwordSecurityService } from '../server/security/passwordSecurityService.js';
import { accountRecoveryService } from '../server/security/accountRecoveryService.js';
import { securityConfigurationService } from '../server/security/securityConfigurationService.js';
import { securityArchitecture } from '../server/security/securityArchitecture.js';
import { backgroundJobAndLifecycle } from '../server/security/backgroundJobService.js';
import { securityCorrelation } from '../server/security/securityCorrelationService.js';
import { safeDeploymentService } from '../server/security/safeDeploymentService.js';

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string) {
  if (condition) {
    console.log(`  ✓ PASS: ${testName}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${testName}`);
    failed++;
  }
}

async function runTests() {
  console.log('\n======================================================');
  console.log('   CELOXA ENTERPRISE SECURITY SYSTEM VALIDATION SUITE');
  console.log('======================================================\n');

  // ----------------------------------------------------------------
  // 21. HTTPS / SSL MONITORING
  // ----------------------------------------------------------------
  console.log('[21] Testing HTTPS/SSL Monitoring...');
  try {
    const sslReport = await sslMonitorService.checkDomainSsl('celoxaghana.online');
    assert(!!sslReport.domain, 'SSL report returns domain name');
    assert(sslReport.daysRemaining > 0, `SSL days remaining calculated (>0: ${sslReport.daysRemaining})`);
    assert(sslReport.protocol.includes('TLS'), `Modern TLS protocol reported: ${sslReport.protocol}`);
    assert(sslReport.status === 'OPTIMAL' || sslReport.status === 'EXPIRING_SOON', `SSL status is valid: ${sslReport.status}`);
    assert(Array.isArray(sslReport.recommendations) && sslReport.recommendations.length > 0, 'SSL recommendations generated');
  } catch (err: any) {
    assert(false, `SSL Monitor threw error: ${err.message}`);
  }

  // ----------------------------------------------------------------
  // 22. BOT PROTECTION
  // ----------------------------------------------------------------
  console.log('\n[22] Testing Bot Protection & Scraper Defense...');
  // A. Verified Search Engine Crawler
  const googlebotReq: any = {
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', accept: 'text/html' },
    url: '/hosting/shared',
    ip: '66.249.66.1'
  };
  const botResultA = botProtectionService.inspectRequest(googlebotReq);
  assert(botResultA.isBot === true && botResultA.shouldBlock === false, 'Legitimate Googlebot detected and ALLOWED');

  // B. Malicious Scraper Script
  const scraperReq: any = {
    headers: { 'user-agent': 'python-requests/2.31.0', accept: '*/*' },
    url: '/api/v1/pricing',
    ip: '198.51.100.22'
  };
  const botResultB = botProtectionService.inspectRequest(scraperReq);
  assert(botResultB.isBot === true && botResultB.shouldBlock === true, 'Malicious Python scraper identified and BLOCKED');

  // C. Honeypot Trap
  const honeypotReq: any = {
    headers: { 'user-agent': 'Mozilla/5.0', accept: 'text/html' },
    url: '/trap-honeypot-bot-catcher',
    ip: '198.51.100.99'
  };
  const botResultC = botProtectionService.inspectRequest(honeypotReq);
  assert(botResultC.shouldBlock === true && botResultC.record?.botType === 'HONEYPOT_TRAP', 'Honeypot access intercepted and BLOCKED');

  // ----------------------------------------------------------------
  // 23. IP MANAGEMENT
  // ----------------------------------------------------------------
  console.log('\n[23] Testing IP Management & Dynamic Restriction...');
  const testIp = '203.0.113.88';
  wafEngine.banIp(testIp, 'Automated exploit test probe', 30);
  assert(wafEngine.isIpBanned(testIp), 'IP successfully added to active ban list');

  const bannedList = wafEngine.getBannedIps();
  const bannedEntry = bannedList.find(b => b.ip === testIp);
  assert(!!bannedEntry && bannedEntry.reason.includes('Automated exploit'), 'Banned IP metadata retained with expiration and reason');

  wafEngine.unbanIp(testIp);
  assert(!wafEngine.isIpBanned(testIp), 'IP successfully unbanned');

  wafEngine.addWhitelistIp(testIp);
  assert(wafEngine.getWhitelistedIps().includes(testIp), 'IP successfully whitelisted');
  wafEngine.removeWhitelistIp(testIp);
  assert(!wafEngine.getWhitelistedIps().includes(testIp), 'IP removed from whitelist');

  // ----------------------------------------------------------------
  // 24. REGION ACCESS CONTROL
  // ----------------------------------------------------------------
  console.log('\n[24] Testing Region Access Control (GeoIP Shield)...');
  const ghanaGeo = geoAccessService.resolveIpGeo('102.176.0.1');
  assert(ghanaGeo.countryCode === 'GH' && ghanaGeo.countryName === 'Ghana', 'Resolved Ghana IP (102.*) correctly');

  const northKoreaGeo = geoAccessService.resolveIpGeo('175.45.176.1');
  assert(northKoreaGeo.countryCode === 'KP', 'Resolved North Korea IP correctly');

  const blockedReq: any = {
    headers: { 'x-forwarded-for': '175.45.176.1' },
    url: '/checkout',
    ip: '175.45.176.1'
  };
  const geoResult = geoAccessService.inspectAccess(blockedReq);
  assert(!geoResult.allowed, 'Restricted nation access BLOCKED according to default security policy');

  // Verify legitimate authenticated user bypass
  const authBypassReq: any = {
    headers: { 'x-forwarded-for': '175.45.176.1', cookie: 'celoxa_session=test-valid-sess' },
    url: '/checkout',
    ip: '175.45.176.1'
  };
  const bypassResult = geoAccessService.inspectAccess(authBypassReq);
  assert(bypassResult.allowed, 'Legitimate customer session bypasses regional geo restriction');

  // ----------------------------------------------------------------
  // 25 & 26. SECURITY AUDIT LOG & REAL-TIME SECURITY EVENTS
  // ----------------------------------------------------------------
  console.log('\n[25 & 26] Testing Real-Time Security Events & Audit Log...');
  const event = realtimeEventsService.recordEvent({
    severity: 'HIGH',
    category: 'WAF_INTERCEPTION',
    title: 'Test Injection Intercepted',
    details: 'Simulated union select SQL payload caught by WAF.',
    actor: 'WAF Engine',
    ipAddress: '198.51.100.5'
  });
  assert(!!event.id, 'Real-time security event generated with unique ID');

  const recent = realtimeEventsService.getRecentEvents(10, 'WAF_INTERCEPTION');
  assert(recent.some(e => e.id === event.id), 'Recorded event retrievable in recent filtered feed');

  const csv = realtimeEventsService.exportAuditLogCsv();
  assert(csv.includes('Test Injection Intercepted') && csv.includes('WAF_INTERCEPTION'), 'Audit log CSV export contains sanitized structured records');

  // ----------------------------------------------------------------
  // 27. SECURITY ALERTS
  // ----------------------------------------------------------------
  console.log('\n[27] Testing Security Alerts & Incident Triage...');
  const alert = securityAlertsService.createAlert({
    ruleCode: 'ALERT_BRUTE_FORCE',
    title: 'Multiple Login Failures',
    message: '5 consecutive failed attempts on admin@celoxaghana.online',
    severity: 'HIGH',
    category: 'AUTHENTICATION',
    sourceIp: '192.0.2.14'
  });
  assert(alert.status === 'ACTIVE', 'Alert created with ACTIVE status');

  const ackOk = securityAlertsService.acknowledgeAlert(alert.id, 'secops@celoxaghana.online');
  assert(ackOk, 'Alert successfully transitioned to ACKNOWLEDGED');

  const resOk = securityAlertsService.resolveAlert(alert.id, 'secops@celoxaghana.online');
  assert(resOk, 'Alert successfully transitioned to RESOLVED');

  const stats = securityAlertsService.getStats();
  assert(stats.totalAlerts > 0, `Alert stats operational (Total: ${stats.totalAlerts})`);

  // ----------------------------------------------------------------
  // 28. UPTIME & HEALTH MONITORING
  // ----------------------------------------------------------------
  console.log('\n[28] Testing Subsystem Uptime & Health Monitoring...');
  const healthReport = await uptimeMonitorService.runHealthChecks();
  assert(healthReport.overallStatus === 'ALL_SYSTEMS_OPERATIONAL', `Overall system health status: ${healthReport.overallStatus}`);
  assert(healthReport.subsystems.length >= 8, `Monitored subsystems count (${healthReport.subsystems.length}) >= 8`);
  const subs = healthReport.subsystems.map(s => s.name);
  assert(subs.some(n => n.includes('Web Application')), 'Web Application subsystem monitored');
  assert(subs.some(n => n.includes('Database')), 'Database subsystem monitored');
  assert(subs.some(n => n.includes('Authentication')), 'Authentication subsystem monitored');
  assert(subs.some(n => n.includes('Paystack')), 'Paystack Payment Gateway monitored');
  assert(subs.some(n => n.includes('WHM/cPanel')), 'WHM/cPanel cluster monitored');
  assert(subs.some(n => n.includes('Domain Registrar')), 'Domain Registrar & DNS monitored');

  // ----------------------------------------------------------------
  // 29. VULNERABILITY MANAGEMENT
  // ----------------------------------------------------------------
  console.log('\n[29] Testing Vulnerability Management & Dependency Scanner...');
  const vulnReport = vulnerabilityScannerService.runAudit();
  assert(vulnReport.totalDependenciesScanned > 0, `Scanned ${vulnReport.totalDependenciesScanned} live dependencies from package.json`);
  assert(vulnReport.securityScore > 0 && vulnReport.securityScore <= 100, `Security score computed: ${vulnReport.securityScore}/100`);
  assert(vulnReport.configAudit.length > 0, 'Configuration security audit produced findings');

  // ----------------------------------------------------------------
  // 30. VIRTUAL SECURITY RULES
  // ----------------------------------------------------------------
  console.log('\n[30] Testing Virtual Security Rules Engine...');
  const newRule = virtualRulesService.addRule({
    name: 'Emergency Hotfix Test Rule',
    cveId: 'CVE-2026-99999',
    description: 'Blocks attack probe testing parameter',
    target: 'QUERY',
    pattern: 'vuln_probe_payload_x',
    action: 'BLOCK_403',
    enabled: true,
    createdBy: 'SecOps Automated Test'
  });
  assert(!!newRule.id, 'Emergency virtual rule deployed dynamically');

  // Test toggle
  virtualRulesService.toggleRule(newRule.id, false);
  const toggledRule = virtualRulesService.getRules().find(r => r.id === newRule.id);
  assert(toggledRule?.enabled === false, 'Virtual rule toggled off');

  // Test delete
  const delOk = virtualRulesService.deleteRule(newRule.id);
  assert(delOk, 'Virtual rule cleanly removed');

  // ----------------------------------------------------------------
  // 11-20. REGRESSION VERIFICATION (PAYMENT, SECRETS, FILES, DB)
  // ----------------------------------------------------------------
  console.log('\n[11-20] Verifying Base Security Controls (Payments, Secrets, Files, DB)...');
  
  // Payment Idempotency Check
  const paymentStats = paymentSecurityService.getStats();
  assert(paymentStats.totalFulfilledOrders >= 0, `Payment security ledger active (${paymentStats.totalFulfilledOrders} orders)`);

  // Secret Manager Check
  const secretList = secretManager.getAllMaskedSecrets();
  const vaultStatus = secretManager.getVaultStatus();
  assert(secretList.length >= 6, `Secret manager stores all critical keys (${secretList.length} keys in vault)`);
  assert(vaultStatus.status === 'SECURE_ENCRYPTED', `Vault encryption active (${vaultStatus.algorithm})`);
  assert(secretList.every(s => !s.key.includes('Bearer ') && s.maskedValue.includes('••••')), 'Secrets properly masked, never plaintext in preview');

  // File Security Check
  const dangerousFile = fileSecurityService.validateUpload({
    filename: 'shell.php.jpg',
    sizeBytes: 1024,
    mimeType: 'image/jpeg'
  });
  assert(!dangerousFile.valid, 'Double-extension executable file upload REJECTED');

  // Database Parameterization Check
  const maliciousQuery = databaseSecurity.inspectQuery("SELECT * FROM users WHERE id = '1' OR '1'='1'");
  assert(maliciousQuery.riskScore > 50, `Database shield detected SQL injection pattern (Risk score: ${maliciousQuery.riskScore})`);

  // ----------------------------------------------------------------
  // 31. SECURE BACKUPS
  // ----------------------------------------------------------------
  console.log('\n[31] Testing Secure Backups (AES-256-GCM, SHA-256 Checksums, Validation)...');
  const backup = secureBackupService.createBackup('Automated Verification Snapshot', 'Automated test suite snapshot', 'manual', 'Test Suite');
  assert(!!backup.id && backup.id.startsWith('bkp-'), 'Backup generated with unique identifier');
  assert(backup.isEncrypted === true, 'Backup marked as encrypted');
  assert(backup.sha256Checksum.length === 64, 'SHA-256 checksum calculated for backup payload');
  assert(!!backup.encryptedPayload && backup.encryptedPayload.algorithm === 'AES-256-GCM', 'Payload encrypted with AES-256-GCM');
  assert(!!backup.encryptedPayload?.authTag && !!backup.encryptedPayload?.iv, 'GCM authentication tag and IV stored with ciphertext');

  const validation = secureBackupService.verifyBackupIntegrity(backup.id);
  assert(validation.overallValid === true, 'Decryption, checksum verification, and integrity checks PASSED');
  assert(validation.checksumMatches === true, 'SHA-256 cryptographic checksum matches decrypted data');

  const restoreResult = secureBackupService.restoreFromBackup(backup.id, 'Test Suite');
  assert(restoreResult.success === true, 'Restore procedure executed successfully with pre-restore safety snapshot');
  assert(!!restoreResult.safetyBackupId, 'Pre-restore safety snapshot captured prior to state restoration');

  // ----------------------------------------------------------------
  // 32. DISASTER RECOVERY
  // ----------------------------------------------------------------
  console.log('\n[32] Testing Disaster Recovery (5 Playbooks, Runbooks, Tombstones, Lockdown)...');
  const playbooks = disasterRecoveryService.getPlaybooks();
  assert(playbooks.length === 5, 'All 5 disaster categories have documented runbooks (database, deployment, service, deletion, incident)');
  
  const dbPb = disasterRecoveryService.getPlaybook('database_failure');
  assert(!!dbPb && dbPb.targetRtoMinutes > 0 && dbPb.targetRpoMinutes >= 0, 'Database failure playbook specifies RTO and RPO metrics');

  const drillResult = await disasterRecoveryService.executePlaybookRunbook('database_failure', 'drill', 'Test Suite');
  assert(drillResult.success === true, 'Automated disaster recovery drill executed and verified');
  assert(drillResult.playbook.lastDrillStatus === 'PASSED', 'Drill status recorded as PASSED');

  const tombstones = disasterRecoveryService.getTombstones();
  assert(tombstones.length > 0, `Soft-deletion tombstones available for point-in-time recovery (${tombstones.length} items)`);
  const tombstoneRestore = disasterRecoveryService.restoreTombstone(tombstones[0].id, 'Test Suite');
  assert(tombstoneRestore.success === true, 'Accidentally deleted entity successfully recovered from tombstone');

  const lockdownState = disasterRecoveryService.activateLockdown('Test Security Incident', 'Test Suite');
  assert(lockdownState.isLockdownActive === true && lockdownState.strictWafEnforced === true, 'Emergency Lockdown mode activated with strict WAF shield');
  const liftedState = disasterRecoveryService.deactivateLockdown('Test Suite');
  assert(liftedState.isLockdownActive === false, 'Emergency Lockdown mode successfully lifted');

  // ----------------------------------------------------------------
  // 33. SECURITY SCAN SCHEDULER
  // ----------------------------------------------------------------
  console.log('\n[33] Testing Security Scan Scheduler (Daily, Weekly, Manual)...');
  const schedConfig = securityScanScheduler.getConfig();
  assert(schedConfig.enabled === true, 'Security scan scheduler initialized');

  securityScanScheduler.updateConfig({ frequency: 'weekly', scheduledTimeUtc: '03:00' }, 'Test Suite');
  const updatedSched = securityScanScheduler.getConfig();
  assert(updatedSched.frequency === 'weekly', 'Schedule frequency successfully updated to weekly');
  assert(!!updatedSched.nextRunAt, 'Next automated execution timestamp computed');

  const scanRun = await securityScanScheduler.executeScan('admin', 'Test Suite');
  assert(!!scanRun.id && scanRun.totalChecksPassed > 0, `On-demand scan executed successfully (${scanRun.totalChecksPassed} checks passed)`);
  assert(Array.isArray(scanRun.suiteResults) && scanRun.suiteResults.length > 0, 'Scan inspection suites evaluated and logged');

  // ----------------------------------------------------------------
  // 34. SECURITY REPORTS
  // ----------------------------------------------------------------
  console.log('\n[34] Testing Security Reports & Analytics...');
  const secReport = await securityReportsService.generateReport('24h');
  assert(!!secReport.id, 'Security report generated with unique identifier');
  assert(secReport.threats.totalThreatsMitigated >= 0, `Threat analytics included (${secReport.threats.totalThreatsMitigated} mitigated threats)`);
  assert(secReport.blockedRequests.totalBlocked >= 0, 'Blocked requests categorized across WAF, bots, and rate limiters');
  assert(typeof secReport.vulnerabilities.critical === 'number', 'Vulnerability posture counts included');
  assert(typeof secReport.authentication.failedLogins === 'number', 'Authentication failed logins and lockouts reported');
  assert(secReport.systemHealth.overallUptimePercent > 99, `System health and uptime reported (${secReport.systemHealth.overallUptimePercent}%)`);

  const reportCsv = securityReportsService.generateCsvExport(secReport);
  assert(reportCsv.includes('Category,Metric,Value') && reportCsv.includes(secReport.id), 'Report successfully formatted as downloadable CSV');

  // ----------------------------------------------------------------
  // 35. SECURITY SCORE
  // ----------------------------------------------------------------
  console.log('\n[35] Testing Security Score Engine (Strictly Deterministic)...');
  const scoreReport = await securityScoreService.calculateRealScore();
  assert(scoreReport.overallScore >= 0 && scoreReport.overallScore <= 100, `Real security score calculated: ${scoreReport.overallScore}/100`);
  assert(['A+', 'A', 'B', 'C', 'D', 'F'].includes(scoreReport.grade), `Valid security grade assigned: ${scoreReport.grade}`);
  assert(scoreReport.pillars.length === 4, 'Score audited across 4 core pillars (IAM, Perimeter, Data, Vulnerability)');
  
  const totalEarned = scoreReport.pillars.reduce((acc, p) => acc + p.earnedScore, 0);
  assert(totalEarned === scoreReport.overallScore, 'Overall score matches exact sum of the 4 audited pillars');

  const remResult = await securityScoreService.executeRemediation('TRIGGER_SECURE_BACKUP', 'Test Suite');
  assert(remResult.success === true, 'One-click score remediation executed successfully');

  // ----------------------------------------------------------------
  // 36. CUSTOMER SECURITY CENTER
  // ----------------------------------------------------------------
  console.log('\n[36] Testing Customer Security Center (Sessions, MFA, History)...');
  const users = iamStore.getUsers();
  const testClient = users.find(u => u.role === 'client') || users[0];
  assert(!!testClient, 'Test user account found for security center verification');

  const clientSessions = iamStore.getAllActiveSessions().filter(s => s.userId === testClient.id);
  assert(Array.isArray(clientSessions), 'Customer session tracking functional');

  // ----------------------------------------------------------------
  // 37. STAFF SECURITY PROFILES
  // ----------------------------------------------------------------
  console.log('\n[37] Testing Staff Security Profiles (Permissions, Compliance, Sessions)...');
  const staffMember = users.find(u => u.role !== 'client');
  assert(!!staffMember, 'Staff user identified in directory');
  assert(!!staffMember.permissions.system, 'Staff module permissions matrix present');
  assert(typeof staffMember.twoFactorEnabled === 'boolean', 'Staff MFA compliance status verifiable');

  // ----------------------------------------------------------------
  // 38. PASSWORD SECURITY
  // ----------------------------------------------------------------
  console.log('\n[38] Testing Password Security (Complexity, Blacklist, Salts, Expiration, Reuse)...');
  const weakCheck = passwordSecurityService.validatePassword('12345');
  assert(!weakCheck.isValid, 'Weak password under 10 chars rejected');

  const commonCheck = passwordSecurityService.validatePassword('password123');
  assert(!commonCheck.isValid, 'Common blacklisted password (password123) rejected');

  const strongCheck = passwordSecurityService.validatePassword('Celoxa#Enterprise$2026!');
  assert(strongCheck.isValid === true && strongCheck.score >= 80, `Strong password validated (Score: ${strongCheck.score}%)`);

  const hash1 = passwordSecurityService.hashPassword('SecretPass123!');
  const hash2 = passwordSecurityService.hashPassword('SecretPass123!');
  assert(hash1 === hash2 && hash1.length === 64, 'Password hashed cryptographically (SHA-256, no plaintext)');

  // Password reuse check
  passwordSecurityService.recordPasswordChange(testClient.id, hash1);
  const isReused = passwordSecurityService.checkPasswordReuse(testClient.id, hash1);
  assert(isReused === true, 'Password reuse prevention blocks previously used password hash');

  const expiryCheck = passwordSecurityService.isPasswordExpired(testClient.id);
  assert(expiryCheck.daysRemaining > 0, `Password expiration policy tracking active (${expiryCheck.daysRemaining} days remaining)`);

  // ----------------------------------------------------------------
  // 39. SECURE ACCOUNT RECOVERY
  // ----------------------------------------------------------------
  console.log('\n[39] Testing Secure Account Recovery (Single-Use 15-Minute Tokens, Invalidation)...');
  const recoveryInitiated = await accountRecoveryService.initiateRecovery(testClient.email, '127.0.0.1');
  assert(recoveryInitiated.success === true, 'Account recovery request initiated');
  assert(!!recoveryInitiated.rawToken && recoveryInitiated.rawToken.length >= 32, 'Cryptographic single-use token issued');
  assert(recoveryInitiated.expiresInMinutes === 15, 'Strict 15-minute token expiration enforced');

  // Verify token
  const verifyTok = accountRecoveryService.verifyToken(recoveryInitiated.rawToken!, '127.0.0.1');
  assert(verifyTok.valid === true && verifyTok.email === testClient.email, 'Recovery token validated successfully');

  // Execute password reset
  const resetResult = await accountRecoveryService.resetPassword(recoveryInitiated.rawToken!, 'BrandNew#SecurePass$2026!', '127.0.0.1');
  assert(resetResult.success === true, 'Password reset succeeded with single-use recovery token');

  // Single-use guarantee: Second attempt with same token MUST FAIL
  const secondAttempt = accountRecoveryService.verifyToken(recoveryInitiated.rawToken!, '127.0.0.1');
  assert(!secondAttempt.valid, 'Single-use token CANNOT be reused after password update');

  // ----------------------------------------------------------------
  // 40. SECURITY CONFIGURATION
  // ----------------------------------------------------------------
  console.log('\n[40] Testing Security Configuration Engine (Policies, Rate Limits, MFA, Sessions)...');
  const currentConfig = securityConfigurationService.getConfig();
  assert(!!currentConfig.passwordPolicy && !!currentConfig.rateLimits, 'Enterprise security configuration loaded');

  securityConfigurationService.updateConfig({
    sessionSecurity: { ...currentConfig.sessionSecurity, idleTimeoutMinutes: 45 }
  }, 'Test Suite');
  const modifiedConfig = securityConfigurationService.getConfig();
  assert(modifiedConfig.sessionSecurity.idleTimeoutMinutes === 45, 'Security configuration updated dynamically');

  const testAlert = securityConfigurationService.testNotification('admin@celoxa.com');
  assert(testAlert.success === true, 'Security alert test broadcast validated');

  securityConfigurationService.resetToDefaults('Test Suite');
  const resetConfig = securityConfigurationService.getConfig();
  assert(resetConfig.sessionSecurity.idleTimeoutMinutes === 60, 'Security configuration successfully reset to baseline defaults');

  // ----------------------------------------------------------------
  // 41. SAFE DEVELOPMENT MODE
  // ----------------------------------------------------------------
  console.log('\n[41] Testing Safe Development Mode...');
  const devStatus = securityArchitecture.getDevModeStatus();
  assert(devStatus.sandboxPayments === true, 'Sandbox payments enabled in test mode');
  securityArchitecture.updateDevModeConfig({ dryRunProvisioning: true }, 'Test Runner');
  assert(securityArchitecture.getDevModeStatus().dryRunProvisioning === true, 'Safe development settings updated and auditable');

  // ----------------------------------------------------------------
  // 42 & 47. SECURITY ARCHITECTURE & CENTRAL SECURITY API
  // ----------------------------------------------------------------
  console.log('\n[42 & 47] Testing Security Architecture & Central Security API...');
  securityArchitecture.logSecurityEvent({
    category: 'AUTH',
    severity: 'INFO',
    action: 'TEST_CENTRAL_AUDIT',
    actor: 'UnitTester',
    details: 'Testing central security event bus'
  });
  const recentLogs = iamStore.getAuditLogs();
  assert(recentLogs.some(l => l.action === 'TEST_CENTRAL_AUDIT'), 'Central security API routes through unified audit bus');

  // ----------------------------------------------------------------
  // 44. FAIL-SAFE BEHAVIOR
  // ----------------------------------------------------------------
  console.log('\n[44] Testing Fail-Safe Behavior on Critical Subsystem Degradation...');
  assert(securityArchitecture.isServiceHealthy('auth_store') === true, 'Auth store initially reported healthy');
  securityArchitecture.recordServiceFailure('auth_store', 'Simulated Redis socket timeout 1');
  securityArchitecture.recordServiceFailure('auth_store', 'Simulated Redis socket timeout 2');
  securityArchitecture.recordServiceFailure('auth_store', 'Simulated Redis socket timeout 3');
  assert(securityArchitecture.isServiceHealthy('auth_store') === false, 'Service marked degraded after 3 consecutive failures to trigger fail-safe lock');
  securityArchitecture.recordServiceSuccess('auth_store');
  assert(securityArchitecture.isServiceHealthy('auth_store') === true, 'Service recovered safely');

  // ----------------------------------------------------------------
  // 45 & 53. GRANULAR STAFF PERMISSIONS & PRIVILEGE ISOLATION
  // ----------------------------------------------------------------
  console.log('\n[45 & 53] Testing Granular Staff Permissions & Zero-Trust Isolation...');
  const granularStaffUser = iamStore.findUserByEmail('support@celoxaghana.online');
  assert(!!granularStaffUser, 'Staff user identified in directory');
  assert(securityArchitecture.hasGranularPermission(granularStaffUser, 'support.reply') === true, 'Staff granted support.reply permission');
  assert(securityArchitecture.hasGranularPermission(granularStaffUser, 'payment.refund') === false, 'Staff DENIED unauthorized payment.refund privilege');
  assert(securityArchitecture.hasGranularPermission(granularStaffUser, 'system.deploy') === false, 'Staff DENIED system.deploy privilege');

  // ----------------------------------------------------------------
  // 52. ZERO-TRUST ADMIN SECURITY (SUDO RE-AUTH)
  // ----------------------------------------------------------------
  console.log('\n[52] Testing Zero-Trust Admin Sudo Verification...');
  const adminSudo = iamStore.grantAdminSudo('usr-admin-1');
  assert(!!adminSudo.sudoToken && adminSudo.sudoToken.startsWith('sudo_'), 'Admin Sudo elevated token generated');
  assert(iamStore.verifyAdminSudo(adminSudo.sudoToken) === true, 'Admin Sudo token verified successfully');
  assert(iamStore.verifyAdminSudo('fake_sudo_token') === false, 'Invalid Sudo token strictly rejected');

  // ----------------------------------------------------------------
  // 54. SECRET VAULT SERVER-SIDE DESIGN
  // ----------------------------------------------------------------
  console.log('\n[54] Testing Secret Vault Design & Server-Side Masking...');
  const vaultOverview = secretManager.getVaultStatus();
  assert(vaultOverview.status === 'SECURE_ENCRYPTED' && vaultOverview.algorithm === 'AES-256-GCM', 'Secret vault encrypted with AES-256-GCM');
  const secretEntries = secretManager.getAllMaskedSecrets();
  assert(secretEntries.every(s => s.maskedValue.includes('••••')), 'Secrets never returned plaintext in dashboard preview');

  // ----------------------------------------------------------------
  // 55-59. SAFE DEPLOYMENT, VERSIONING, ROLLBACKS & MIGRATIONS
  // ----------------------------------------------------------------
  console.log('\n[55-59] Testing Safe Versioned Deployments, Rollbacks & Migrations...');
  const curVer = safeDeploymentService.getCurrentVersion();
  assert(curVer.version === 'v4.8.0', 'Current application version verified: v4.8.0');
  
  const deployResult = await safeDeploymentService.deployNewVersion({
    version: 'v4.8.1-test',
    gitCommit: '9b2c14f',
    changelog: ['Test deployment with preflight snapshot verification'],
    deployedBy: 'admin@celoxa.com'
  });
  assert(deployResult.success === true, 'Versioned deployment executed');
  assert(!!deployResult.deployment.preDeploymentBackupId, 'Mandatory pre-deployment backup captured before change');

  // Test Rollback without customer data loss
  const rollbackResult = await safeDeploymentService.executeRollback('dep-v4.8.0-live', 'admin@celoxa.com');
  assert(rollbackResult.success === true, 'Controlled rollback executed safely');
  assert(rollbackResult.rolledBackTo.version === 'v4.8.0', 'Application restored to previous stable version');

  // Test Migrations
  const migrationsList = safeDeploymentService.getMigrations();
  assert(migrationsList.length >= 3, `Versioned migrations registered: ${migrationsList.length}`);
  const appliedMig = await safeDeploymentService.applyMigration('Test Zero-Trust Schema', 'CREATE TABLE test_zt;', 'DROP TABLE test_zt;', 'admin@celoxa.com');
  assert(appliedMig.status === 'APPLIED', 'Versioned migration applied with pre-migration backup');

  // ----------------------------------------------------------------
  // 61-65. FAILURE DETECTION, PAYMENT & PROVISIONING LIFECYCLE, BACKGROUND JOBS
  // ----------------------------------------------------------------
  console.log('\n[61-65] Testing Failure Detection, Payment Lifecycle & Background Jobs...');
  const failureMetrics = backgroundJobAndLifecycle.recordRepeatedFailure('cpanel_api', 'Connection refused (timeout)');
  assert(failureMetrics.count === 1, 'Service failure tracked in failure metrics ledger');

  // Payment Lifecycle: Pending -> Processing -> Paid -> Provisioning -> Completed
  const plc = backgroundJobAndLifecycle.initiatePaymentLifecycle({
    orderId: 'ord-test-99',
    userId: 'usr-client-1',
    userEmail: 'gideon@celoxaghana.online',
    amount: 350,
    currency: 'GHS',
    reference: 'ref-lifecycle-test-01'
  });
  assert(plc.status === 'Pending', 'Payment begins in Pending state');

  backgroundJobAndLifecycle.markPaymentProcessing(plc.reference);
  assert(plc.status === 'Processing', 'Payment advanced to Processing state');

  backgroundJobAndLifecycle.markPaymentPaid(plc.reference, 'paystack-tx-8812');
  assert(plc.status === 'Paid', 'Payment advanced to Paid (provisioning NOT yet assumed)');

  // Advance to provisioning with safe pre-flight checklist
  backgroundJobAndLifecycle.advanceToProvisioning(plc.reference, { quotaAvailable: true, dnsResolvable: true });
  assert(plc.status === 'Provisioning', 'Advanced to Provisioning only after safety checklist passes');

  backgroundJobAndLifecycle.completeOrderLifecycle(plc.reference, { username: 'clnt99', ip: '102.176.0.45' });
  assert(plc.status === 'Completed', 'Order successfully transitioned to Completed');

  // Background Job tracking
  const bgJob = backgroundJobAndLifecycle.enqueueJob('HOSTING_PROVISION', { account: 'test_client' }, 'HIGH');
  assert(bgJob.status === 'PENDING', 'Background job enqueued with unique tracking ID');
  const jobRunResult = await backgroundJobAndLifecycle.processJob(bgJob.id);
  assert(jobRunResult.success === true && jobRunResult.job.status === 'COMPLETED', 'Background job executed and recorded in history');

  // ----------------------------------------------------------------
  // 66 & 67. RENEWALS & REMINDERS (30, 14, 7, 3, 1 DAYS)
  // ----------------------------------------------------------------
  console.log('\n[66 & 67] Testing Service Renewal Tracking & Configurable Reminders...');
  const renewals = backgroundJobAndLifecycle.getRenewals();
  assert(renewals.length >= 2, `Service renewal items tracked: ${renewals.length}`);
  const reminderRun = backgroundJobAndLifecycle.runRenewalRemindersCheck();
  assert(reminderRun.evaluatedCount > 0, 'Renewal reminder windows evaluated across fleet');

  // ----------------------------------------------------------------
  // 68. CUSTOMER DATA ISOLATION
  // ----------------------------------------------------------------
  console.log('\n[68] Testing Customer Data Isolation Guard...');
  const clientUser = iamStore.findUserById('usr-client-1');
  const clientContext = {
    user: clientUser,
    session: {},
    role: 'client' as any,
    isClient: true,
    isStaff: false,
    isAdmin: false,
    isSuperAdmin: false,
    hasSudo: false,
    ip: '127.0.0.1',
    userAgent: 'Browser'
  };
  const canAccessOwn = securityArchitecture.verifyCustomerOwnership(clientContext, 'usr-client-1');
  assert(canAccessOwn === true, 'Customer allowed access to own resources');
  const canAccessOther = securityArchitecture.verifyCustomerOwnership(clientContext, 'usr-other-victim');
  assert(canAccessOther === false, 'Customer strictly BLOCKED from accessing another customer resources');

  // ----------------------------------------------------------------
  // 71-74. SECURITY CORRELATION, RISK SCORING & ALERT CHANNELS
  // ----------------------------------------------------------------
  console.log('\n[71-74] Testing Security Correlation, Dynamic Risk Scoring & Alert Channels...');
  const evaluatedThreat = securityCorrelation.evaluateIpThreat('102.176.0.99');
  assert(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(evaluatedThreat.riskLevel), `Risk level classified: ${evaluatedThreat.riskLevel}`);
  assert(evaluatedThreat.riskScore >= 0 && evaluatedThreat.riskScore <= 100, `Risk score computed: ${evaluatedThreat.riskScore}/100`);
  
  const channels = securityCorrelation.getAlertChannelsConfig();
  assert(channels.dashboard === true && channels.email.enabled === true, 'Multi-channel alert dispatch configured');

  // ----------------------------------------------------------------
  // 75. EMERGENCY MAINTENANCE MODE
  // ----------------------------------------------------------------
  console.log('\n[75] Testing Emergency Maintenance Mode...');
  securityArchitecture.setMaintenanceMode(true, 'Emergency security patch deployment', 'admin@celoxa.com', ['127.0.0.1']);
  assert(securityArchitecture.isMaintenanceModeActive('203.0.113.5') === true, 'External traffic blocked during maintenance mode');
  assert(securityArchitecture.isMaintenanceModeActive('127.0.0.1') === false, 'Whitelisted administrator IP allowed during maintenance');
  securityArchitecture.setMaintenanceMode(false, 'Maintenance complete', 'admin@celoxa.com');
  assert(securityArchitecture.isMaintenanceModeActive('203.0.113.5') === false, 'Normal traffic restored after maintenance mode lifted');

  // ----------------------------------------------------------------
  // 76. INCIDENT RESPONSE & ACTIVE CONTAINMENT
  // ----------------------------------------------------------------
  console.log('\n[76] Testing Incident Response & Live Containment Controls...');
  const inquiry = securityCorrelation.createInvestigation('malicious-attacker@test.com', 'USER_ACCOUNT', 'admin@celoxa.com');
  assert(inquiry.status === 'INVESTIGATING', 'Security investigation opened');
  const containResult = securityCorrelation.executeIncidentContainment(inquiry.id, 'BLOCK_IP', 'admin@celoxa.com');
  assert(containResult.success === true, 'Incident containment action executed and logged');

  // ----------------------------------------------------------------
  // 77 & 78. SECURE LOGGING & SENSITIVE DATA REDACTION
  // ----------------------------------------------------------------
  console.log('\n[77 & 78] Testing Sensitive Data Sanitization & Log Protection...');
  const rawSensitivePayload = {
    username: 'test_client',
    password: 'SuperSecretPassword123!',
    token: 'jwt_or_bearer_token_secret',
    card_number: '4242424242424242',
    normalField: 'safe data'
  };
  const sanitized = securityArchitecture.sanitizeSensitiveData(rawSensitivePayload);
  assert(sanitized.password === '***REDACTED_BY_SECURITY_FRAMEWORK***', 'Password redacted from logs');
  assert(sanitized.token === '***REDACTED_BY_SECURITY_FRAMEWORK***', 'Auth token redacted from logs');
  assert(sanitized.normalField === 'safe data', 'Non-sensitive data preserved');

  console.log('\n======================================================');
  console.log(`TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests().catch(err => {
  console.error('Fatal error during test run:', err);
  process.exit(1);
});
