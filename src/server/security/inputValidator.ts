import { Request, Response, NextFunction } from 'express';

export class InputValidatorService {
  /**
   * Strips null bytes (\0) which are used in poisoned filename & SQL injection attacks
   */
  public stripNullBytes(value: any): any {
    if (typeof value === 'string') {
      return value.replace(/\0/g, '');
    }
    if (Array.isArray(value)) {
      return value.map(item => this.stripNullBytes(item));
    }
    if (value && typeof value === 'object') {
      const sanitized: Record<string, any> = {};
      for (const [key, val] of Object.entries(value)) {
        sanitized[this.stripNullBytes(key)] = this.stripNullBytes(val);
      }
      return sanitized;
    }
    return value;
  }

  /**
   * Sanitizes string against script execution and HTML injection
   */
  public sanitizeString(input: string): string {
    if (!input || typeof input !== 'string') return '';
    return input
      .replace(/\0/g, '')
      .replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gi, '')
      .trim();
  }

  /**
   * Validates standard email address
   */
  public isValidEmail(email: string): boolean {
    if (!email || typeof email !== 'string') return false;
    const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
    return emailRegex.test(email) && email.length <= 254;
  }

  /**
   * Validates RFC 1035 / RFC 1123 domain syntax
   */
  public isValidDomain(domain: string): boolean {
    if (!domain || typeof domain !== 'string') return false;
    const clean = domain.toLowerCase().trim();
    if (clean.length > 253) return false;
    const domainRegex = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
    return domainRegex.test(clean);
  }

  /**
   * Sanitizes filename against directory traversal
   */
  public sanitizeFilename(filename: string): string {
    if (!filename || typeof filename !== 'string') return 'file';
    return filename
      .replace(/\0/g, '')
      .replace(/(\.\.[\/\\])+/g, '')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .slice(0, 120);
  }

  /**
   * Validates positive integer/float bounds (e.g. price, quantity, limits)
   */
  public isPositiveNumber(val: any): boolean {
    const num = Number(val);
    return !isNaN(num) && isFinite(num) && num >= 0;
  }

  /**
   * Express middleware that recursively sanitizes request inputs
   */
  public middleware() {
    return (req: Request, res: Response, next: NextFunction) => {
      if (req.body) {
        req.body = this.stripNullBytes(req.body);
      }
      if (req.query) {
        req.query = this.stripNullBytes(req.query);
      }
      if (req.params) {
        req.params = this.stripNullBytes(req.params);
      }
      next();
    };
  }
}

export const inputValidator = new InputValidatorService();
