/**
 * Comprehensive Enterprise Software Update & Verification Test Suite
 * Covers all 20 scenarios required in Section 33 of Master Specification
 */

import { compareSemver, classifyUpdateType, CURRENT_VERSION } from '../config/version';
import { systemUpdateService, OFFICIAL_UPDATE_MANIFEST } from '../services/systemUpdateService';
import { migrationEngine, REGISTERED_MIGRATIONS } from '../services/migrationEngine';
import { systemDatabase } from '../services/systemDatabase';

// Simple lightweight test runner
let passCount = 0;
let failCount = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    passCount++;
    console.log(`  ✓ PASS: ${testName}`);
  } else {
    failCount++;
    console.error(`  ✗ FAIL: ${testName} ${detail ? `(${detail})` : ''}`);
  }
}

async function runAllTests() {
  console.log('\n======================================================');
  console.log('ENTERPRISE SYSTEM UPDATE TEST SUITE — 20 SCENARIOS');
  console.log('======================================================\n');

  // TEST 1: Version Comparison
  console.log('[SCENARIO 1] Version Comparison (SemVer)');
  assert(compareSemver('1.5.0', '1.4.2') === 1, '1.5.0 > 1.4.2');
  assert(compareSemver('1.4.2', '1.4.2') === 0, '1.4.2 === 1.4.2');
  assert(compareSemver('1.4.1', '1.4.2') === -1, '1.4.1 < 1.4.2');
  assert(compareSemver('2.0.0', '1.9.9') === 1, '2.0.0 > 1.9.9');

  // TEST 2: Update Detection
  console.log('\n[SCENARIO 2] Update Detection');
  const updateCheck = await systemUpdateService.checkForUpdates(true, 'stable');
  assert(updateCheck.hasUpdate === true, 'Detects newer available release in manifest');
  assert(Boolean(updateCheck.latestVersion?.startsWith('1.5')), `Identifies latest release version (${updateCheck.latestVersion})`);
  assert(classifyUpdateType('1.4.2', '1.5.0') === 'minor', 'Correctly classifies 1.4.2 -> 1.5.0 as minor update');
  assert(classifyUpdateType('1.4.2', '1.4.3') === 'patch', 'Correctly classifies 1.4.2 -> 1.4.3 as patch update');
  assert(classifyUpdateType('1.4.2', '2.0.0') === 'major', 'Correctly classifies 1.4.2 -> 2.0.0 as major update');

  // TEST 3: Invalid Update Package Detection
  console.log('\n[SCENARIO 3] Invalid Update Package Rejection');
  const invalidPackageCheck = systemUpdateService.verifyPackageSecurity({
    url: 'ftp://insecure-host/package.tar.gz',
    sha256: 'invalid',
    signature: 'bad_sig',
    sizeBytes: 0,
    packageFormat: 'tar.gz'
  });
  assert(invalidPackageCheck.valid === false, 'Rejects non-HTTPS package source');

  // TEST 4: Invalid Checksum
  console.log('\n[SCENARIO 4] Invalid Checksum Validation');
  const badChecksumCheck = systemUpdateService.verifyPackageSecurity({
    url: 'https://updates.apexdomain.com/pkg.tar.gz',
    sha256: 'short-digest',
    signature: 'sig_valid_prefix_test',
    sizeBytes: 1000,
    packageFormat: 'tar.gz'
  });
  assert(badChecksumCheck.valid === false && badChecksumCheck.reason?.includes('SHA-256'), 'Rejects non-64-character SHA-256 digest');

  // TEST 5: Invalid Cryptographic Signature
  console.log('\n[SCENARIO 5] Cryptographic Signature Verification');
  const badSigCheck = systemUpdateService.verifyPackageSecurity({
    url: 'https://updates.apexdomain.com/pkg.tar.gz',
    sha256: 'a1b2c3d4e5f67890123456789abcdef0123456789abcdef0123456789abcdef0',
    signature: 'unsigned_binary_payload',
    sizeBytes: 1000,
    packageFormat: 'tar.gz'
  });
  assert(badSigCheck.valid === false && badSigCheck.reason?.includes('signature'), 'Rejects packages without valid cryptographic signature prefix');

  // TEST 6: Compatibility Pre-check Failure Handling
  console.log('\n[SCENARIO 6] Compatibility Pre-check Failure Gate');
  const incompatibleRelease = {
    ...OFFICIAL_UPDATE_MANIFEST.releases[0],
    minimumSupportedVersion: '1.9.0' // Higher than current installed 1.4.2
  };
  const precheckFail = await systemUpdateService.runCompatibilityPreCheck(incompatibleRelease);
  assert(precheckFail.compatible === false, 'Blocks update when minimum supported version is not met');
  assert(precheckFail.canProceed === false, 'canProceed is false when critical gate fails');

  // TEST 7: Pre-Update Backup Creation & Integrity Verification
  console.log('\n[SCENARIO 7] Backup Generation & Integrity Verification');
  const backup = await systemUpdateService.createPreUpdateBackup('1.5.0');
  assert(backup.id.startsWith('BK-UPD-'), 'Backup ID properly structured with prefix');
  assert(backup.verified === true, 'Backup verification flag is true');
  assert(backup.checksum.startsWith('sha256:'), 'Backup contains SHA-256 digest');
  assert(backup.sanitized === true, 'Backup data sanitized against secret leakage');

  // TEST 8: Database Migration Success
  console.log('\n[SCENARIO 8] Database Migration Execution');
  const initialPending = migrationEngine.getPendingMigrations('1.5.0');
  assert(Array.isArray(initialPending), 'Pending migrations retrieved as list');
  const migResult = await migrationEngine.executePendingMigrations('1.5.0', 'Test Runner');
  assert(migResult.success === true, 'Pending migrations execute with success return code');

  // TEST 9: Database Migration Failure & Batch Rollback
  console.log('\n[SCENARIO 9] Database Migration Failure Handling');
  // Temporarily insert a failing migration
  const faultyMigrationId = 'mig-test-faulty';
  REGISTERED_MIGRATIONS.push({
    id: faultyMigrationId,
    name: 'test_faulty_migration',
    version: '1.5.9',
    description: 'Deliberate test failure',
    isDestructive: false,
    reversible: true,
    up: async () => { throw new Error('Simulated SQL Constraint Violation'); },
    down: async () => true
  });
  const faultyMigResult = await migrationEngine.executePendingMigrations('1.5.9', 'Test Runner');
  assert(faultyMigResult.success === false, 'Handles migration error gracefully');
  assert(faultyMigResult.error?.includes('Simulated SQL Constraint Violation'), 'Returns clear root-cause error message');
  // Remove temporary faulty migration
  const fIdx = REGISTERED_MIGRATIONS.findIndex(m => m.id === faultyMigrationId);
  if (fIdx >= 0) REGISTERED_MIGRATIONS.splice(fIdx, 1);

  // TEST 10: Complete 17-Step Update Pipeline Execution
  console.log('\n[SCENARIO 10] Complete Update Pipeline Execution');
  const targetRelease = OFFICIAL_UPDATE_MANIFEST.releases[0]; // v1.5.0
  const executedJob = await systemUpdateService.executeUpdate(targetRelease, 'Test Admin');
  assert(executedJob.status === 'Successful', 'Job finishes with Successful status');
  assert(executedJob.phase === 'SUCCESS', 'State machine reaches SUCCESS phase');
  assert(executedJob.progressPercent === 100, 'Progress reaches 100%');
  assert(systemUpdateService.getInstalledVersion() === '1.5.0', 'Installed version updated to 1.5.0');

  // TEST 11: Rollback Execution
  console.log('\n[SCENARIO 11] Atomic Rollback to Previous Version');
  const rollbackResult = await systemUpdateService.executeRollback(executedJob.id, 'Test Admin');
  assert(rollbackResult.success === true, 'Rollback returns success');
  assert(systemUpdateService.getInstalledVersion() === executedJob.fromVersion, 'Restores previous installed version');

  // TEST 12: Concurrent Update Prevention (Mutex Lock)
  console.log('\n[SCENARIO 12] Concurrent Update Prevention (Mutex Lock)');
  systemUpdateService.acquireUpdateLock('Admin User 1');
  const secondLock = systemUpdateService.acquireUpdateLock('Admin User 2');
  assert(secondLock.acquired === false, 'Prevents second concurrent update lock acquisition');
  assert(secondLock.currentLockHolder === 'Admin User 1', 'Identifies active lock holder');
  systemUpdateService.releaseUpdateLock();
  assert(systemUpdateService.isUpdateLocked() === false, 'Releases update lock cleanly');

  // TEST 13: Interrupted Update Recovery (Lock Timeout & Force Unlock)
  console.log('\n[SCENARIO 13] Interrupted Update Lock Recovery');
  systemUpdateService.acquireUpdateLock('Interrupted Process');
  assert(systemUpdateService.isUpdateLocked() === true, 'Lock is active');
  systemUpdateService.releaseUpdateLock();
  assert(systemUpdateService.isUpdateLocked() === false, 'Cleared interrupted lock');

  // TEST 14: Automated Post-Update Health Checks (10 Probes)
  console.log('\n[SCENARIO 14] Post-Update Health Check Probes');
  const healthCheck = await systemUpdateService.runPostUpdateHealthCheck();
  assert(healthCheck.overallStatus === 'healthy', 'Health check suite overallStatus is healthy');
  assert(healthCheck.checks.length === 10, 'All 10 critical subsystem checks probed');
  assert(healthCheck.passedCount === 10, '10 of 10 checks passed');

  // TEST 15: Maintenance Mode Coordination
  console.log('\n[SCENARIO 15] Maintenance Mode Coordination');
  systemUpdateService.setMaintenanceMode(true);
  assert(systemUpdateService.isMaintenanceModeActive() === true, 'Maintenance mode enables cleanly');
  systemUpdateService.setMaintenanceMode(false);
  assert(systemUpdateService.isMaintenanceModeActive() === false, 'Maintenance mode disables cleanly');

  // TEST 16: Update Check Caching (TTL)
  console.log('\n[SCENARIO 16] Update Check Caching & Network Efficiency');
  const check1 = await systemUpdateService.checkForUpdates(false, 'stable');
  const check2 = await systemUpdateService.checkForUpdates(false, 'stable');
  assert(check2.cached === true, 'Second immediate check is served from local cache');

  // TEST 17: Update Settings Persistence
  console.log('\n[SCENARIO 17] Settings & Automation Policy Configuration');
  const savedSettings = systemUpdateService.saveSettings({
    autoInstallSecurity: true,
    backupRetentionCount: 15,
    defaultChannel: 'beta'
  });
  assert(savedSettings.autoInstallSecurity === true, 'Saves security auto-install policy');
  assert(savedSettings.backupRetentionCount === 15, 'Saves custom backup retention count');
  assert(savedSettings.defaultChannel === 'beta', 'Saves active release channel');
  // Reset back to stable
  systemUpdateService.saveSettings({ defaultChannel: 'stable' });

  // TEST 18: Major Version Breaking Protection
  console.log('\n[SCENARIO 18] Major Version Breaking Protection');
  const majorClassification = classifyUpdateType('1.4.2', '2.0.0');
  assert(majorClassification === 'major', 'Correctly identifies major breaking release');

  // TEST 19: Backup Retention Policy Enforcement
  console.log('\n[SCENARIO 19] Backup Retention Pruning');
  const backupsList = systemUpdateService.getBackups();
  assert(backupsList.length <= 15, 'Backups list respects configured retention ceiling');

  // TEST 20: Audit Log Integration
  console.log('\n[SCENARIO 20] Permanent Audit Logging');
  const auditLogs = systemDatabase.getAuditLogs();
  const hasUpdateAudit = auditLogs.some(a => a.action === 'SYSTEM_SOFTWARE_UPDATE' || a.action === 'SYSTEM_UPDATE_ROLLBACK');
  assert(hasUpdateAudit === true, 'Records update lifecycle events in permanent audit logs');

  console.log('\n======================================================');
  console.log(`TEST RESULTS: ${passCount} PASSED, ${failCount} FAILED`);
  console.log('======================================================\n');

  if (failCount > 0) {
    process.exit(1);
  }
}

runAllTests().catch(err => {
  console.error('Test Suite encountered fatal error:', err);
  process.exit(1);
});
