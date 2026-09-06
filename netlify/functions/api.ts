import { batchCheckAvailability, lookupDomainAuthoritative } from '../../src/server/domainService';

interface NetlifyEvent {
  path: string;
  httpMethod: string;
  headers: Record<string, string>;
  body: string | null;
  queryStringParameters?: Record<string, string>;
}

export const handler = async (event: NetlifyEvent) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Content-Type': 'application/json',
  };

  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: corsHeaders,
      body: JSON.stringify({ ok: true }),
    };
  }

  // Normalize path
  let path = event.path || '';
  // Remove /.netlify/functions/api or /api prefix
  path = path.replace(/^\/\.netlify\/functions\/api/, '').replace(/^\/api/, '');
  if (!path.startsWith('/')) path = '/' + path;

  try {
    // 1. Health check
    if (path === '/health') {
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({ status: 'ok', runtime: 'netlify-serverless', timestamp: new Date().toISOString() }),
      };
    }

    // 2. Brand info
    if (path === '/brand/info') {
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          brandName: 'ApexDomain Enterprise',
          parentCompany: 'Celoxa Technology Group Ltd',
          officialDomain: 'celoxaghana.online',
          ianaId: '9942',
          dnsCluster: 'Celoxa Anycast DNS Global',
        }),
      };
    }

    // 3. Batch domain availability check: POST /domains/batch-check
    if (path === '/domains/batch-check' && event.httpMethod === 'POST') {
      let body: any = {};
      try {
        body = event.body ? JSON.parse(event.body) : {};
      } catch {
        body = {};
      }

      const domains: string[] = Array.isArray(body.domains) ? body.domains : [];
      const results = await batchCheckAvailability(domains);

      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          success: true,
          count: results.length,
          results,
        }),
      };
    }

    // 4. Single domain check: GET /domains/check-availability?domain=...
    if (path === '/domains/check-availability') {
      const domain = event.queryStringParameters?.domain || '';
      if (!domain) {
        return {
          statusCode: 400,
          headers: corsHeaders,
          body: JSON.stringify({ error: 'Domain parameter is required' }),
        };
      }

      const results = await batchCheckAvailability([domain]);
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({
          success: true,
          result: results[0] || { domain, isAvailable: true, isBrandRegistered: false, status: 'AVAILABLE' },
        }),
      };
    }

    // 5. Authoritative WHOIS: GET /whois/:domain
    if (path.startsWith('/whois/')) {
      const domain = decodeURIComponent(path.replace('/whois/', '').trim());
      if (!domain) {
        return {
          statusCode: 400,
          headers: corsHeaders,
          body: JSON.stringify({ error: 'Domain parameter required' }),
        };
      }

      const whois = await lookupDomainAuthoritative(domain);
      return {
        statusCode: 200,
        headers: corsHeaders,
        body: JSON.stringify({ success: true, whois }),
      };
    }

    // Default 404 for unknown endpoints
    return {
      statusCode: 404,
      headers: corsHeaders,
      body: JSON.stringify({ error: 'API route not found', requestedPath: path }),
    };
  } catch (error: any) {
    console.error('Netlify function error:', error);
    return {
      statusCode: 500,
      headers: corsHeaders,
      body: JSON.stringify({
        error: 'Internal serverless execution error',
        message: error?.message || 'Unknown error',
      }),
    };
  }
};
