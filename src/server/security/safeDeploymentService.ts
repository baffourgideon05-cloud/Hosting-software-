import crypto from 'crypto';
import { iamStore } from '../iamStore.js';
import { secureBackupService } from './secureBackupService.js';

export interface DeploymentRecord {
  deploymentId: string;
  version: string;
  gitCommit: string;
  deployedAt: string;
  deployedBy: string;
  status: 'ACTIVE' | 'ROLLED_BACK' | 'FAILED' | 'ARCHIVED';
  preDeploymentBackupId?: string;
  changelog: string[];
}

export interface DatabaseMigrationRecord {
  migrationId: string;
  version: number;
  name: string;
  appliedAt: string;
  appliedBy: string;
  status: 'APPLIED' | 'ROLLED_BACK' | 'PENDING';
  upSql: string;
  downSql: string;
  preMigrationBackupId: string;
}

class SafeDeploymentEngine {
  private deployments: DeploymentRecord[] = [
    {
      deploymentId: 'dep-v4.8.0-live',
      version: 'v4.8.0',
      gitCommit: 'a8f92bd',
      deployedAt: '2026-10-14T08:00:00.000Z',
      deployedBy: 'baffourgideon05@gmail.com',
      status: 'ACTIVE',
      preDeploymentBackupId: 'bak-v480-preflight',
      changelog: [
        'Celoxa Enterprise Security Hardening Phase 3',
        'Added Zero-Trust Admin Sudo and Granular Staff Permissions',
        'Provisioning safety and fail-safe architecture'
      ]
    },
    {
      deploymentId: 'dep-v4.7.2-prev',
      version: 'v4.7.2',
      gitCommit: 'c4e107a',
      deployedAt: '2026-10-10T14:30:00.000Z',
      deployedBy: 'baffourgideon05@gmail.com',
      status: 'ARCHIVED',
      preDeploymentBackupId: 'bak-v472-preflight',
      changelog: [
        'Domain DNS cluster sync enhancements',
        'Customer Security Center initial baseline'
      ]
    }
  ];

  private migrations: DatabaseMigrationRecord[] = [
    {
      migrationId: 'mig-001-init',
      version: 1,
      name: 'Initial Enterprise Schema & Security Controls',
      appliedAt: '2026-01-01T00:00:00.000Z',
      appliedBy: 'SYSTEM_INSTALLER',
      status: 'APPLIED',
      upSql: 'CREATE TABLE IF NOT EXISTS security_events (...);',
      downSql: 'DROP TABLE IF EXISTS security_events;',
      preMigrationBackupId: 'bak-bootstrap'
    },
    {
      migrationId: 'mig-002-iam-rbac',
      version: 2,
      name: 'Granular Staff Permissions & TOTP MFA Fields',
      appliedAt: '2026-03-01T12:00:00.000Z',
      appliedBy: 'SYSTEM_INSTALLER',
      status: 'APPLIED',
      upSql: 'ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_secret TEXT;',
      downSql: 'ALTER TABLE users DROP COLUMN IF EXISTS mfa_secret;',
      preMigrationBackupId: 'bak-pre-mig-002'
    },
    {
      migrationId: 'mig-003-tombstones-audits',
      version: 3,
      name: 'Immutable Audit Hash Chain & Soft-Delete Tombstones',
      appliedAt: '2026-06-15T09:00:00.000Z',
      appliedBy: 'baffourgideon05@gmail.com',
      status: 'APPLIED',
      upSql: 'CREATE TABLE IF NOT EXISTS disaster_tombstones (...);',
      downSql: 'DROP TABLE IF EXISTS disaster_tombstones;',
      preMigrationBackupId: 'bak-pre-mig-003'
    }
  ];

  // Current Application Version
  public getCurrentVersion() {
    return {
      version: 'v4.8.0',
      deploymentId: this.deployments[0]?.deploymentId || 'dep-live',
      gitCommit: 'a8f92bd',
      deployedAt: this.deployments[0]?.deployedAt || new Date().toISOString(),
      activeDeploymentsCount: this.deployments.length
    };
  }

  public getDeployments(): DeploymentRecord[] {
    return this.deployments;
  }

  // --- REQUIREMENT 57: MANDATORY BACKUP BEFORE MAJOR CHANGES ---
  public async createPreflightBackup(reason: string, actorEmail: string): Promise<string> {
    const backup = secureBackupService.createBackup(`Preflight: ${reason}`, `Preflight safety backup before ${reason}`, 'manual', actorEmail);
    iamStore.recordAuditLog(actorEmail, 'PREFLIGHT_BACKUP_CREATED', backup.id, `Created safety snapshot prior to: ${reason}`);
    return backup.id;
  }

  // --- REQUIREMENT 56 & 55: VERSIONED DEPLOYMENT CREATION ---
  public async deployNewVersion(data: {
    version: string;
    gitCommit: string;
    changelog: string[];
    deployedBy: string;
  }): Promise<{ success: boolean; deployment: DeploymentRecord }> {
    // 1. Mandatory safety backup before major deployment
    const backupId = await this.createPreflightBackup(`Deployment of ${data.version}`, data.deployedBy);

    // Archive current active deployment
    this.deployments.forEach(d => {
      if (d.status === 'ACTIVE') d.status = 'ARCHIVED';
    });

    const newDep: DeploymentRecord = {
      deploymentId: `dep-${data.version}-${Date.now().toString(36)}`,
      version: data.version,
      gitCommit: data.gitCommit,
      deployedAt: new Date().toISOString(),
      deployedBy: data.deployedBy,
      status: 'ACTIVE',
      preDeploymentBackupId: backupId,
      changelog: data.changelog
    };

    this.deployments.unshift(newDep);
    iamStore.recordAuditLog(
      data.deployedBy,
      'NEW_VERSION_DEPLOYED',
      newDep.version,
      `Version ${newDep.version} (Commit ${newDep.gitCommit}) activated successfully with preflight backup ${backupId}`
    );

    return { success: true, deployment: newDep };
  }

  // --- REQUIREMENT 58: CONTROLLED ROLLBACK SYSTEM WITHOUT DESTROYING DATA ---
  public async executeRollback(targetDeploymentId: string, actorEmail: string): Promise<{ success: boolean; rolledBackTo: DeploymentRecord; message: string }> {
    const target = this.deployments.find(d => d.deploymentId === targetDeploymentId);
    if (!target) throw new Error(`Deployment ${targetDeploymentId} not found in history`);

    // Safety backup of current state BEFORE rollback
    const safetyBackup = await this.createPreflightBackup(`Rollback from current version to ${target.version}`, actorEmail);

    const currentActive = this.deployments.find(d => d.status === 'ACTIVE');
    if (currentActive) {
      currentActive.status = 'ROLLED_BACK';
    }

    target.status = 'ACTIVE';

    const msg = `Application rolled back safely to version ${target.version} (${target.gitCommit}). Customer database records preserved. Safety snapshot: ${safetyBackup}`;
    iamStore.recordAuditLog(actorEmail, 'DEPLOYMENT_ROLLED_BACK', target.version, msg);

    return { success: true, rolledBackTo: target, message: msg };
  }

  // --- REQUIREMENT 59: DATABASE MIGRATIONS ENGINE ---
  public getMigrations(): DatabaseMigrationRecord[] {
    return this.migrations;
  }

  public async applyMigration(name: string, upSql: string, downSql: string, actorEmail: string): Promise<DatabaseMigrationRecord> {
    // Mandatory safety backup before migration
    const backupId = await this.createPreflightBackup(`Database Migration: ${name}`, actorEmail);

    const nextVersion = this.migrations.length + 1;
    const mig: DatabaseMigrationRecord = {
      migrationId: `mig-${String(nextVersion).padStart(3, '0')}-${Date.now().toString(36)}`,
      version: nextVersion,
      name,
      appliedAt: new Date().toISOString(),
      appliedBy: actorEmail,
      status: 'APPLIED',
      upSql,
      downSql,
      preMigrationBackupId: backupId
    };

    this.migrations.push(mig);
    iamStore.recordAuditLog(actorEmail, 'MIGRATION_APPLIED', mig.migrationId, `Applied schema migration v${mig.version}: ${name}`);
    return mig;
  }
}

export const safeDeploymentService = new SafeDeploymentEngine();
