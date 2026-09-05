/**
 * Central Enterprise Application Version & Release Metadata
 * Semantic Versioning: MAJOR.MINOR.PATCH
 */

export interface AppMetadata {
  name: string;
  shortName: string;
  codeName: string;
  version: string;
  buildNumber: number;
  releaseDate: string;
  channel: 'stable' | 'beta' | 'development';
  minSupportedVersion: string;
  minNodeVersion: string;
  license: string;
  organization: string;
  supportEmail: string;
  systemStatus: 'operational' | 'maintenance' | 'updating' | 'recovery';
  authoritativeManifestUrl: string;
}

export const APP_METADATA: AppMetadata = {
  name: 'ApexDomain Enterprise Cloud Platform',
  shortName: 'ApexDomain',
  codeName: 'Titanium-Phoenix',
  version: '1.4.2',
  buildNumber: 1420,
  releaseDate: '2026-09-03',
  channel: 'stable',
  minSupportedVersion: '1.0.0',
  minNodeVersion: '18.0.0',
  license: 'Enterprise Commercial',
  organization: 'Celoxa Technologies Ltd & ApexDomain Global',
  supportEmail: 'admin@celoxaghana.online',
  systemStatus: 'operational',
  authoritativeManifestUrl: '/api/system/update/manifest'
};

export const CURRENT_VERSION = APP_METADATA.version;

/**
 * SemVer Comparison Helper:
 * Returns:
 *   1 if v1 > v2
 *  -1 if v1 < v2
 *   0 if v1 === v2
 */
export function compareSemver(v1: string, v2: string): number {
  const clean1 = v1.replace(/^v/, '').split('-')[0];
  const clean2 = v2.replace(/^v/, '').split('-')[0];

  const parts1 = clean1.split('.').map(p => parseInt(p, 10) || 0);
  const parts2 = clean2.split('.').map(p => parseInt(p, 10) || 0);

  for (let i = 0; i < 3; i++) {
    const num1 = parts1[i] !== undefined ? parts1[i] : 0;
    const num2 = parts2[i] !== undefined ? parts2[i] : 0;
    if (num1 > num2) return 1;
    if (num1 < num2) return -1;
  }
  return 0;
}

/**
 * Classifies the type of update based on Semantic Versioning
 */
export function classifyUpdateType(
  installedVersion: string,
  targetVersion: string,
  isSecurity = false
): 'none' | 'patch' | 'minor' | 'major' | 'security' {
  if (isSecurity) return 'security';
  
  const cmp = compareSemver(targetVersion, installedVersion);
  if (cmp <= 0) return 'none';

  const [maj1, min1] = installedVersion.replace(/^v/, '').split('.').map(Number);
  const [maj2, min2] = targetVersion.replace(/^v/, '').split('.').map(Number);

  if (maj2 > maj1) return 'major';
  if (min2 > min1) return 'minor';
  return 'patch';
}
