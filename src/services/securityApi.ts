const SESSION_STORAGE_KEY = 'celoxa_session_id';

let cachedCsrfToken: string | null = null;
let pendingSessionSyncPromise: Promise<void> | null = null;

export function getStoredSessionId(): string | null {
  try {
    if (typeof sessionStorage !== 'undefined') {
      return sessionStorage.getItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors in restricted sandboxes
  }
  return null;
}

export function setStoredSessionId(sessionId: string | null | undefined): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    if (sessionId) {
      sessionStorage.setItem(SESSION_STORAGE_KEY, sessionId);
    } else {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors
  }
}

export function clearStoredSessionId(): void {
  setStoredSessionId(null);
}

export function registerPendingSessionSync(promise: Promise<unknown>): void {
  const wrapped = Promise.resolve(promise)
    .then(() => {})
    .catch(() => {})
    .finally(() => {
      if (pendingSessionSyncPromise === wrapped) {
        pendingSessionSyncPromise = null;
      }
    });
  pendingSessionSyncPromise = wrapped;
}

export async function waitForPendingSessionSync(): Promise<void> {
  if (!pendingSessionSyncPromise) return;
  try {
    await Promise.race([
      pendingSessionSyncPromise,
      new Promise<void>((resolve) => setTimeout(resolve, 1500)),
    ]);
  } catch {
    // Non-fatal
  }
}

export function getCsrfCookie(): string | null {
  try {
    if (typeof document === 'undefined' || !document.cookie) return null;
    const match = document.cookie.match(/(^|;\s*)(XSRF-TOKEN)=([^;]*)/);
    return match ? decodeURIComponent(match[3]) : null;
  } catch {
    return null;
  }
}

export async function ensureCsrfToken(signal?: AbortSignal): Promise<string | null> {
  const fromCookie = getCsrfCookie();
  if (fromCookie) {
    cachedCsrfToken = fromCookie;
    return fromCookie;
  }
  if (cachedCsrfToken) return cachedCsrfToken;

  try {
    const sid = getStoredSessionId();
    const res = await fetch('/api/security/csrf-token', {
      method: 'GET',
      credentials: 'include',
      signal,
      headers: sid ? { 'x-session-id': sid } : undefined,
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.csrfToken) {
        cachedCsrfToken = data.csrfToken;
        return cachedCsrfToken;
      }
    }
  } catch {
    // Ignore if aborted or unreachable
  }
  return getCsrfCookie() || cachedCsrfToken;
}

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException
    ? err.name === 'AbortError'
    : Boolean(err && typeof err === 'object' && (err as { name?: string }).name === 'AbortError');
}

function isRetryableNetworkError(err: unknown): boolean {
  if (isAbortError(err)) return false;
  if (err instanceof TypeError) return true;
  if (err && typeof err === 'object') {
    const msg = String((err as { message?: string }).message || '').toLowerCase();
    return msg.includes('failed to fetch') || msg.includes('networkerror') || msg.includes('load failed');
  }
  return false;
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export async function securityFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  await waitForPendingSessionSync();

  const method = (init.method || 'GET').toUpperCase();
  const isMutating = !['GET', 'HEAD', 'OPTIONS'].includes(method);
  const headers = new Headers(init.headers || undefined);

  const sid = getStoredSessionId();
  if (sid && !headers.has('x-session-id')) {
    headers.set('x-session-id', sid);
  }

  if (isMutating && !headers.has('x-csrf-token')) {
    const token = await ensureCsrfToken(init.signal || undefined);
    if (token) {
      headers.set('x-csrf-token', token);
    }
  } else {
    const cookieToken = getCsrfCookie() || cachedCsrfToken;
    if (cookieToken && !headers.has('x-csrf-token')) {
      headers.set('x-csrf-token', cookieToken);
    }
  }

  const finalInit: RequestInit = {
    ...init,
    credentials: 'include',
    headers,
  };

  const retryDelays = [250, 700];
  let lastError: unknown;

  for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
    if (init.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    try {
      const response = await fetch(input, finalInit);
      // Capture refreshed CSRF token if cookie was newly set
      const refreshedCookie = getCsrfCookie();
      if (refreshedCookie) {
        cachedCsrfToken = refreshedCookie;
      }
      return response;
    } catch (err) {
      lastError = err;
      if (attempt < retryDelays.length && isRetryableNetworkError(err)) {
        await delay(retryDelays[attempt], init.signal || undefined);
        continue;
      }
      throw err;
    }
  }

  throw lastError;
}

export async function syncBackendSession(
  endpoint: '/api/auth/login' | '/api/auth/staff-login' | '/api/auth/google',
  payload: Record<string, unknown>
): Promise<{ success: boolean; sessionId?: string; mfaRequired?: boolean; preAuthToken?: string; error?: string }> {
  const task = (async () => {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.sessionId) {
        setStoredSessionId(data.sessionId);
      }
      return {
        success: Boolean(res.ok && data?.success),
        sessionId: data?.sessionId,
        mfaRequired: data?.mfaRequired,
        preAuthToken: data?.preAuthToken,
        error: data?.error,
      };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to sync session' };
    }
  })();

  registerPendingSessionSync(task);
  return task;
}

export function clearBackendSession(): void {
  const sid = getStoredSessionId();
  clearStoredSessionId();
  if (typeof fetch !== 'undefined') {
    fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: sid ? { 'x-session-id': sid } : undefined,
    }).catch(() => {});
  }
}
