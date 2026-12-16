const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1';

let accessToken: string | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiFetch<T>(
  endpoint: string,
  options: RequestInit & { idempotencyKey?: string; ifMatch?: number } = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }
  if (options.idempotencyKey) {
    headers.set('X-Idempotency-Key', options.idempotencyKey);
  }
  if (options.ifMatch !== undefined) {
    headers.set('If-Match', `"${options.ifMatch}"`);
  }

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (res.status === 401 && accessToken && !endpoint.includes('/auth/refresh')) {
    // Attempt silent refresh rotation
    const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });
    if (refreshRes.ok) {
      const refreshJson = (await refreshRes.json()) as {
        data?: { accessToken?: string };
      };
      if (refreshJson.data?.accessToken) {
        accessToken = refreshJson.data.accessToken;
        headers.set('Authorization', `Bearer ${accessToken}`);
        const retryRes = await fetch(`${API_BASE}${endpoint}`, {
          ...options,
          headers,
          credentials: 'include',
        });
        const retryBody = await retryRes.json();
        if (!retryRes.ok) {
          throw new ApiError(
            retryRes.status,
            retryBody?.error?.code || 'API_ERROR',
            retryBody?.error?.message || 'Request failed',
            retryBody?.error?.details
          );
        }
        return retryBody.data as T;
      }
    }
  }

  const body = await res.json();
  if (!res.ok) {
    throw new ApiError(
      res.status,
      body?.error?.code || 'API_ERROR',
      body?.error?.message || 'Request failed',
      body?.error?.details
    );
  }
  return body.data as T;
}
