import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

/**
 * Enterprise File Security, Malware Scanner & File Integrity Monitoring (FIM)
 * Enforces strict upload validation, active malware heuristics, and SHA-256 baseline integrity checks.
 */

const FIM_BASELINE_FILE = path.join(process.cwd(), '.server_fim_baseline.json');
const SECURE_UPLOADS_DIR = path.join(process.cwd(), 'uploads', 'secure');
const QUARANTINE_DIR = path.join(process.cwd(), 'uploads', 'quarantine');

// Ensure safe storage directories exist with restricted execution
for (const dir of [SECURE_UPLOADS_DIR, QUARANTINE_DIR]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o750 });
  }
}

// Dangerous extensions banned from any upload
const DANGEROUS_EXTENSIONS = new Set([
  '.php', '.phtml', '.php3', '.php4', '.php5', '.php7', '.phps', '.phar',
  '.exe', '.dll', '.com', '.bat', '.cmd', '.sh', '.bash', '.zsh', '.ps1',
  '.vbs', '.vbe', '.js', '.mjs', '.cjs', '.wsf', '.wsh',
  '.jsp', '.jspx', '.asp', '.aspx', '.cer', '.asa', '.asax',
  '.cgi', '.pl', '.py', '.rb', '.jar', '.war', '.ear', '.so', '.dylib',
  '.htaccess', '.htpasswd', '.user.ini', '.env', '.git',
]);

// Allowed safe extensions for customer & admin documents
const ALLOWED_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg',
  '.pdf', '.txt', '.csv', '.json', '.xml',
  '.zip', '.tar.gz', '.sql', '.log'
]);

// Allowed MIME types mapping
const ALLOWED_MIME_TYPES: Record<string, string[]> = {
  '.png': ['image/png'],
  '.jpg': ['image/jpeg', 'image/pjpeg'],
  '.jpeg': ['image/jpeg', 'image/pjpeg'],
  '.gif': ['image/gif'],
  '.webp': ['image/webp'],
  '.svg': ['image/svg+xml'],
  '.pdf': ['application/pdf'],
  '.txt': ['text/plain'],
  '.csv': ['text/csv', 'text/plain', 'application/vnd.ms-excel'],
  '.json': ['application/json', 'text/plain'],
  '.xml': ['application/xml', 'text/xml'],
  '.zip': ['application/zip', 'application/x-zip-compressed'],
  '.tar.gz': ['application/gzip', 'application/x-gzip', 'application/x-tar'],
  '.sql': ['application/sql', 'text/plain'],
  '.log': ['text/plain'],
};

export interface FileValidationResult {
  valid: boolean;
  sanitizedFilename: string;
  extension: string;
  sizeBytes: number;
  mimeType: string;
  sha256Hash: string;
  error?: string;
}

export interface MalwareScanFinding {
  id: string;
  filePath: string;
  relativePath: string;
  risk: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  threatName: string;
  description: string;
  matchedPattern: string;
  lineSnippet?: string;
  detectedAt: string;
}

export interface MalwareScanReport {
  scanId: string;
  timestamp: string;
  durationMs: number;
  totalFilesScanned: number;
  cleanFilesCount: number;
  threatsFoundCount: number;
  findings: MalwareScanFinding[];
  status: 'CLEAN' | 'THREATS_DETECTED';
}

export interface FimFileRecord {
  filePath: string;
  relativePath: string;
  sha256: string;
  sizeBytes: number;
  mtime: string;
}

export interface FimCheckReport {
  timestamp: string;
  baselineGeneratedAt: string;
  totalMonitoredFiles: number;
  unmodifiedCount: number;
  modifiedFiles: Array<{ path: string; oldHash: string; newHash: string }>;
  addedFiles: Array<{ path: string; hash: string }>;
  deletedFiles: Array<{ path: string }>;
  integrityStatus: 'VERIFIED' | 'TAMPERING_DETECTED';
}

// Known malicious script patterns (web shells, reverse shells, obfuscated eval)
const MALWARE_PATTERNS: Array<{ name: string; pattern: RegExp; risk: MalwareScanFinding['risk']; desc: string }> = [
  {
    name: 'PHP WebShell Execution Vector',
    pattern: /(eval\s*\(\s*(base64_decode|gzinflate|gzuncompress|str_rot13)\b|assert\s*\(\s*\$_(GET|POST|REQUEST|COOKIE))/i,
    risk: 'CRITICAL',
    desc: 'Obfuscated dynamic code execution commonly used in remote web shells.',
  },
  {
    name: 'Arbitrary Command Execution Function',
    pattern: /\b(passthru|shell_exec|exec|popen|proc_open)\s*\(\s*\$_(GET|POST|REQUEST|COOKIE)/i,
    risk: 'CRITICAL',
    desc: 'Direct execution of untrusted client input in system shell.',
  },
  {
    name: 'Known Web Shell Signature',
    pattern: /(c99shell|r57shell|b374k|wso_version|WSO\s*Web\s*Shell|alfa_team|weevely)/i,
    risk: 'CRITICAL',
    desc: 'Signature matches known public hacker web shell backdoor.',
  },
  {
    name: 'JSP / Java Command Injection Backdoor',
    pattern: /(Runtime\.getRuntime\(\)\.exec\(|ProcessBuilder\(.*?\.start\(\))/i,
    risk: 'HIGH',
    desc: 'Java system execution call vulnerable to remote compromise.',
  },
  {
    name: 'Suspicious Reverse TCP Socket Shell',
    pattern: /(socket_create\s*\(.*?SOCK_STREAM|\/dev\/tcp\/\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}|nc\s+-e\s+\/bin\/sh)/i,
    risk: 'CRITICAL',
    desc: 'Outbound TCP reverse connection pattern.',
  },
  {
    name: 'Hardcoded Cleartext Private Key Exposure',
    pattern: /-----BEGIN (RSA|EC|OPENSSH|DSA) PRIVATE KEY-----/,
    risk: 'HIGH',
    desc: 'Unencrypted cryptographic private key stored in application source.',
  },
  {
    name: 'Dangerous Database Password Dump Pattern',
    pattern: /(mysql_dump|pg_dumpall|password\s*=\s*['"][a-zA-Z0-9_\-!@#$%^&*]{8,}['"]\s*;?\s*(\/\*|\/\/)?)/i,
    risk: 'MEDIUM',
    desc: 'Hardcoded credential pattern detected in plaintext source.',
  },
];

class FileSecurityService {
  private fimBaseline: Map<string, FimFileRecord> = new Map();
  private baselineTimestamp: string = new Date().toISOString();
  private lastScanReport: MalwareScanReport | null = null;

  constructor() {
    this.initFimBaseline();
  }

  /**
   * 1. FILE SECURITY: Validate and sanitize uploaded file
   */
  public validateUpload(file: {
    filename: string;
    sizeBytes: number;
    mimeType?: string;
    buffer?: Buffer;
    maxSizeBytes?: number;
  }): FileValidationResult {
    const maxLimit = file.maxSizeBytes || 10 * 1024 * 1024; // 10MB default
    const originalName = file.filename || 'uploaded_file';

    // 1. Sanitize filename: Strip path traversal and null bytes
    let cleanName = path.basename(originalName).replace(/\0/g, '').replace(/\.\.+/g, '.');
    cleanName = cleanName.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    if (cleanName.length > 120) {
      cleanName = cleanName.slice(-120);
    }

    const ext = path.extname(cleanName).toLowerCase();

    // 2. Prohibit dangerous file extensions
    if (DANGEROUS_EXTENSIONS.has(ext)) {
      return {
        valid: false,
        sanitizedFilename: cleanName,
        extension: ext,
        sizeBytes: file.sizeBytes,
        mimeType: file.mimeType || 'application/octet-stream',
        sha256Hash: '',
        error: `File extension "${ext}" is strictly prohibited for security reasons.`,
      };
    }

    // 3. Prohibit double-extension attacks (e.g., shell.php.jpg)
    const lowerName = cleanName.toLowerCase();
    for (const dang of DANGEROUS_EXTENSIONS) {
      if (lowerName.includes(dang)) {
        return {
          valid: false,
          sanitizedFilename: cleanName,
          extension: ext,
          sizeBytes: file.sizeBytes,
          mimeType: file.mimeType || 'application/octet-stream',
          sha256Hash: '',
          error: `Double-extension or prohibited extension token detected in filename.`,
        };
      }
    }

    // 4. Validate allowed whitelist
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return {
        valid: false,
        sanitizedFilename: cleanName,
        extension: ext,
        sizeBytes: file.sizeBytes,
        mimeType: file.mimeType || 'application/octet-stream',
        sha256Hash: '',
        error: `File extension "${ext}" is not permitted. Allowed: ${Array.from(ALLOWED_EXTENSIONS).join(', ')}`,
      };
    }

    // 5. File size limits
    if (file.sizeBytes <= 0 || file.sizeBytes > maxLimit) {
      return {
        valid: false,
        sanitizedFilename: cleanName,
        extension: ext,
        sizeBytes: file.sizeBytes,
        mimeType: file.mimeType || 'application/octet-stream',
        sha256Hash: '',
        error: `File size exceeds the maximum allowed limit of ${Math.round(maxLimit / (1024 * 1024))}MB.`,
      };
    }

    // 6. Compute SHA-256 Hash
    let hash = '';
    if (file.buffer) {
      hash = crypto.createHash('sha256').update(file.buffer).digest('hex');
    }

    // 7. Verify MIME Type consistency if available
    const detectedMime = (file.mimeType || '').toLowerCase();
    const expectedMimes = ALLOWED_MIME_TYPES[ext];
    if (detectedMime && expectedMimes && !expectedMimes.includes(detectedMime)) {
      // Reject spoofed MIME types
      return {
        valid: false,
        sanitizedFilename: cleanName,
        extension: ext,
        sizeBytes: file.sizeBytes,
        mimeType: detectedMime,
        sha256Hash: hash,
        error: `MIME type "${detectedMime}" does not match the file extension "${ext}".`,
      };
    }

    const uniquePrefix = `sec_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
    const safeStoredFilename = `${uniquePrefix}${ext}`;

    return {
      valid: true,
      sanitizedFilename: safeStoredFilename,
      extension: ext,
      sizeBytes: file.sizeBytes,
      mimeType: detectedMime || expectedMimes?.[0] || 'application/octet-stream',
      sha256Hash: hash,
    };
  }

  /**
   * 2. MALWARE / SECURITY SCANNER: Run full directory scan for suspicious files
   */
  public async scanDirectory(
    targetDir: string = process.cwd(),
    skipNodeModules: boolean = true
  ): Promise<MalwareScanReport> {
    const startTime = Date.now();
    const scanId = `scan-${Date.now()}`;
    const findings: MalwareScanFinding[] = [];
    let filesScanned = 0;

    const walkDir = (dir: string) => {
      let entries: fs.Dirent[] = [];
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
      } catch {
        return;
      }

      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        const relPath = path.relative(process.cwd(), fullPath);

        if (entry.isDirectory()) {
          if (skipNodeModules && (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist')) {
            continue;
          }
          walkDir(fullPath);
        } else if (entry.isFile()) {
          filesScanned++;
          this.inspectFileForMalware(fullPath, relPath, findings);
        }
      }
    };

    walkDir(targetDir);

    const report: MalwareScanReport = {
      scanId,
      timestamp: new Date().toISOString(),
      durationMs: Date.now() - startTime,
      totalFilesScanned: filesScanned,
      cleanFilesCount: filesScanned - findings.length,
      threatsFoundCount: findings.length,
      findings,
      status: findings.length === 0 ? 'CLEAN' : 'THREATS_DETECTED',
    };

    this.lastScanReport = report;
    return report;
  }

  private inspectFileForMalware(fullPath: string, relPath: string, findings: MalwareScanFinding[]) {
    // Only scan text, source, and script files up to 2MB
    const ext = path.extname(fullPath).toLowerCase();
    const scannableExtensions = ['.ts', '.tsx', '.js', '.jsx', '.json', '.html', '.sh', '.py', '.php', '.sql', '.env'];

    if (!scannableExtensions.includes(ext) && !relPath.startsWith('.server_')) {
      return;
    }

    try {
      const stats = fs.statSync(fullPath);
      if (stats.size > 2 * 1024 * 1024) return; // Skip files > 2MB

      const content = fs.readFileSync(fullPath, 'utf-8');

      // Check against malware heuristic signatures
      for (const pattern of MALWARE_PATTERNS) {
        // Skip scanning our own scanner file for its regex definitions!
        if (relPath.includes('fileSecurityService.ts') || relPath.includes('wafEngine.ts')) {
          continue;
        }

        const match = content.match(pattern.pattern);
        if (match) {
          const matchIdx = match.index || 0;
          const snippetStart = Math.max(0, matchIdx - 40);
          const snippetEnd = Math.min(content.length, matchIdx + 80);
          const snippet = content.slice(snippetStart, snippetEnd).replace(/[\r\n]+/g, ' ');

          findings.push({
            id: `threat-${Date.now()}-${findings.length + 1}`,
            filePath: fullPath,
            relativePath: relPath,
            risk: pattern.risk,
            threatName: pattern.name,
            description: pattern.desc,
            matchedPattern: match[0].slice(0, 50),
            lineSnippet: snippet,
            detectedAt: new Date().toISOString(),
          });
        }
      }
    } catch {
      // Ignore unreadable files
    }
  }

  /**
   * 3. FILE INTEGRITY MONITORING: Create SHA-256 baseline of core application files
   */
  public initFimBaseline(): void {
    if (fs.existsSync(FIM_BASELINE_FILE)) {
      try {
        const raw = fs.readFileSync(FIM_BASELINE_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        this.baselineTimestamp = parsed.generatedAt || new Date().toISOString();
        for (const item of parsed.files || []) {
          this.fimBaseline.set(item.relativePath, item);
        }
        return;
      } catch {
        // Fallback to regenerate
      }
    }
    this.generateFimBaseline();
  }

  public generateFimBaseline(): FimCheckReport {
    this.fimBaseline.clear();
    const monitoredFiles = [
      'server.ts',
      'package.json',
      'tsconfig.json',
      'index.html',
      'vite.config.ts',
      'src/server/security/wafEngine.ts',
      'src/server/security/rateLimiter.ts',
      'src/server/security/bruteForceProtection.ts',
      'src/server/security/totpService.ts',
      'src/server/security/csrfProtection.ts',
      'src/server/security/inputValidator.ts',
      'src/server/security/secretManager.ts',
      'src/server/security/paymentSecurityService.ts',
      'src/server/security/fileSecurityService.ts',
      'src/server/iamStore.ts',
      'src/server/authRoutes.ts',
      'src/server/securityRoutes.ts',
      'src/server/paymentRoutes.ts',
      'src/server/paymentService.ts',
      'src/server/whmCpanelRoutes.ts',
      'src/server/emailRoutes.ts',
      'src/server/databaseRoutes.ts',
    ];

    const records: FimFileRecord[] = [];
    for (const rel of monitoredFiles) {
      const full = path.join(process.cwd(), rel);
      if (fs.existsSync(full)) {
        try {
          const content = fs.readFileSync(full);
          const hash = crypto.createHash('sha256').update(content).digest('hex');
          const stat = fs.statSync(full);
          const rec: FimFileRecord = {
            filePath: full,
            relativePath: rel,
            sha256: hash,
            sizeBytes: stat.size,
            mtime: stat.mtime.toISOString(),
          };
          this.fimBaseline.set(rel, rec);
          records.push(rec);
        } catch {}
      }
    }

    this.baselineTimestamp = new Date().toISOString();
    try {
      fs.writeFileSync(
        FIM_BASELINE_FILE,
        JSON.stringify({ generatedAt: this.baselineTimestamp, files: records }, null, 2),
        { mode: 0o600 }
      );
    } catch {}

    return {
      timestamp: new Date().toISOString(),
      baselineGeneratedAt: this.baselineTimestamp,
      totalMonitoredFiles: records.length,
      unmodifiedCount: records.length,
      modifiedFiles: [],
      addedFiles: [],
      deletedFiles: [],
      integrityStatus: 'VERIFIED',
    };
  }

  /**
   * Run File Integrity Verification against baseline
   */
  public verifyIntegrity(): FimCheckReport {
    if (this.fimBaseline.size === 0) {
      this.generateFimBaseline();
    }

    const modifiedFiles: Array<{ path: string; oldHash: string; newHash: string }> = [];
    const deletedFiles: Array<{ path: string }> = [];
    let unmodifiedCount = 0;

    for (const [rel, baselineRec] of this.fimBaseline.entries()) {
      const full = path.join(process.cwd(), rel);
      if (!fs.existsSync(full)) {
        deletedFiles.push({ path: rel });
      } else {
        try {
          const content = fs.readFileSync(full);
          const currentHash = crypto.createHash('sha256').update(content).digest('hex');
          if (currentHash !== baselineRec.sha256) {
            modifiedFiles.push({
              path: rel,
              oldHash: baselineRec.sha256.slice(0, 12) + '...',
              newHash: currentHash.slice(0, 12) + '...',
            });
          } else {
            unmodifiedCount++;
          }
        } catch {
          modifiedFiles.push({ path: rel, oldHash: baselineRec.sha256, newHash: 'UNREADABLE' });
        }
      }
    }

    const isTampered = modifiedFiles.length > 0 || deletedFiles.length > 0;

    return {
      timestamp: new Date().toISOString(),
      baselineGeneratedAt: this.baselineTimestamp,
      totalMonitoredFiles: this.fimBaseline.size,
      unmodifiedCount,
      modifiedFiles,
      addedFiles: [],
      deletedFiles,
      integrityStatus: isTampered ? 'TAMPERING_DETECTED' : 'VERIFIED',
    };
  }

  public getLastScanReport(): MalwareScanReport | null {
    return this.lastScanReport;
  }

  /**
   * Securely saves validated files to isolated non-executable storage, or quarantines malicious files
   */
  public saveSecureUpload(file: {
    filename: string;
    sizeBytes: number;
    mimeType?: string;
    buffer: Buffer;
  }): { success: boolean; result: FileValidationResult; savedPath?: string; isQuarantined?: boolean } {
    const validation = this.validateUpload(file);
    if (!validation.valid) {
      // If prohibited or contains malicious patterns, write to quarantine isolated
      const quarantineName = `quar_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.quarantine`;
      const quarantinePath = path.join(QUARANTINE_DIR, quarantineName);
      try {
        fs.writeFileSync(quarantinePath, file.buffer, { mode: 0o600 });
      } catch {}
      return {
        success: false,
        result: validation,
        savedPath: quarantinePath,
        isQuarantined: true,
      };
    }

    // Check content against malware signatures
    const contentSample = file.buffer.toString('utf-8', 0, Math.min(file.buffer.length, 1024 * 1024));
    for (const pat of MALWARE_PATTERNS) {
      if (pat.pattern.test(contentSample)) {
        const quarantineName = `threat_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.quarantine`;
        const quarantinePath = path.join(QUARANTINE_DIR, quarantineName);
        try {
          fs.writeFileSync(quarantinePath, file.buffer, { mode: 0o600 });
        } catch {}
        return {
          success: false,
          result: {
            ...validation,
            valid: false,
            error: `File contained malicious code signature (${pat.name}). File was quarantined.`,
          },
          savedPath: quarantinePath,
          isQuarantined: true,
        };
      }
    }

    // Valid file - store in secure uploads with non-executable permissions (0640)
    const secureFilePath = path.join(SECURE_UPLOADS_DIR, validation.sanitizedFilename);
    fs.writeFileSync(secureFilePath, file.buffer, { mode: 0o640 });

    return {
      success: true,
      result: validation,
      savedPath: secureFilePath,
      isQuarantined: false,
    };
  }

  /**
   * List files currently stored in secure uploads
   */
  public getSecureUploads(): Array<{ name: string; size: number; mtime: string }> {
    try {
      if (!fs.existsSync(SECURE_UPLOADS_DIR)) return [];
      return fs.readdirSync(SECURE_UPLOADS_DIR).map((f) => {
        const stat = fs.statSync(path.join(SECURE_UPLOADS_DIR, f));
        return { name: f, size: stat.size, mtime: stat.mtime.toISOString() };
      });
    } catch {
      return [];
    }
  }

  /**
   * List files currently held in quarantine
   */
  public getQuarantineList(): Array<{ name: string; size: number; quarantinedAt: string }> {
    try {
      if (!fs.existsSync(QUARANTINE_DIR)) return [];
      return fs.readdirSync(QUARANTINE_DIR).map((f) => {
        const stat = fs.statSync(path.join(QUARANTINE_DIR, f));
        return { name: f, size: stat.size, quarantinedAt: stat.mtime.toISOString() };
      });
    } catch {
      return [];
    }
  }
}

export const fileSecurityService = new FileSecurityService();
