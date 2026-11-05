import { Request, Response, NextFunction } from 'express';
import { wafEngine } from './wafEngine.js';

export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  category: 'auth' | 'password_reset' | 'payments' | 'tickets' | 'general_api';
  message?: string;
}

interface ClientBucket {
  tokens: number;
  lastRefill: number;
  requestCount: number;
  windowStart: number;
}

class RateLimiterRegistry {
  private buckets: Map<string, ClientBucket> = new Map();
  public configs: Record<string, RateLimitConfig> = {
    auth: {
      category: 'auth',
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 10,
      message: 'Too many authentication attempts. Please slow down.'
    },
    password_reset: {
      category: 'password_reset',
      windowMs: 15 * 60 * 1000, // 15 minutes
      maxRequests: 5,
      message: 'Password reset request limit reached. Please wait before retrying.'
    },
    payments: {
      category: 'payments',
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 15,
      message: 'Payment endpoint rate limit reached. Please wait a moment.'
    },
    tickets: {
      category: 'tickets',
      windowMs: 5 * 60 * 1000, // 5 minutes
      maxRequests: 15,
      message: 'Support ticket submission rate limit exceeded.'
    },
    general_api: {
      category: 'general_api',
      windowMs: 60 * 1000, // 1 minute
      maxRequests: 150,
      message: 'API rate limit exceeded. Please throttle your client requests.'
    }
  };

  private blockedEventsCount = 0;

  constructor() {
    // Prune stale buckets every 5 minutes
    setInterval(() => this.cleanupStaleBuckets(), 5 * 60 * 1000);
  }

  private cleanupStaleBuckets() {
    const now = Date.now();
    for (const [key, bucket] of this.buckets.entries()) {
      if (now - bucket.lastRefill > 30 * 60 * 1000) {
        this.buckets.delete(key);
      }
    }
  }

  public updateConfig(category: string, newMax: number, newWindowMs?: number) {
    if (this.configs[category]) {
      this.configs[category].maxRequests = newMax;
      if (newWindowMs) {
        this.configs[category].windowMs = newWindowMs;
      }
    }
  }

  public getStats() {
    return {
      activeBucketsCount: this.buckets.size,
      totalBlockedEvents: this.blockedEventsCount,
      configuredCategories: Object.values(this.configs)
    };
  }

  public getLimiters() {
    return Object.keys(this.configs);
  }

  public createMiddleware(category: 'auth' | 'password_reset' | 'payments' | 'tickets' | 'general_api') {
    return (req: Request, res: Response, next: NextFunction) => {
      const ip = wafEngine.getClientIp(req);
      if (wafEngine.getWhitelistedIps().includes(ip)) {
        return next();
      }

      const config = this.configs[category] || this.configs.general_api;
      const key = `${category}:${ip}`;
      const now = Date.now();

      let bucket = this.buckets.get(key);
      if (!bucket) {
        bucket = {
          tokens: config.maxRequests,
          lastRefill: now,
          requestCount: 0,
          windowStart: now
        };
        this.buckets.set(key, bucket);
      }

      // Reset window if expired
      if (now - bucket.windowStart >= config.windowMs) {
        bucket.windowStart = now;
        bucket.requestCount = 0;
      }

      bucket.requestCount += 1;
      bucket.lastRefill = now;

      const remaining = Math.max(0, config.maxRequests - bucket.requestCount);
      const resetTime = Math.ceil((bucket.windowStart + config.windowMs - now) / 1000);

      // Set standard headers
      res.setHeader('X-RateLimit-Limit', config.maxRequests);
      res.setHeader('X-RateLimit-Remaining', remaining);
      res.setHeader('X-RateLimit-Reset', resetTime);

      if (bucket.requestCount > config.maxRequests) {
        this.blockedEventsCount += 1;
        res.setHeader('Retry-After', resetTime);
        return res.status(429).json({
          error: 'Too Many Requests',
          code: 'RATE_LIMIT_EXCEEDED',
          message: config.message || 'Rate limit exceeded. Please wait and try again.',
          retryAfterSeconds: resetTime,
          category
        });
      }

      next();
    };
  }
}

export const rateLimiterRegistry = new RateLimiterRegistry();
