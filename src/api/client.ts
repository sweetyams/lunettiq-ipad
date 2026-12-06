import { QueryClient } from '@tanstack/react-query';
import { useOperatorStore } from '@/src/features/auth/useOperatorStore';
import { resolveBaseUrl } from '@/src/features/tenant/baseUrl';
import { resolveEffectiveLocationId } from '@/src/features/tenant/useDeviceLocationStore';

const SURFACE = 'tablet'; // Always — identifies iPad in audit logs

// Dev API key — bypasses Clerk auth, used when token getter returns null
const DEV_API_KEY = __DEV__ ? process.env.EXPO_PUBLIC_FOUNDRY_API_KEY : null;

// Standard Foundry API response shape
interface FoundryResponse<T = unknown> {
  data: T | null;
  error: {
    code: string;
    message: string;
    details?: unknown;
  } | null;
  meta: {
    requestId: string;
    total?: number;
    limit?: number;
    offset?: number;
  };
}

export class APIError extends Error {
  constructor(
    public code: string,
    message: string,
    public details?: unknown,
    /** HTTP status code, when the error originated from an HTTP response. */
    public status?: number
  ) {
    super(message);
    this.name = 'APIError';
  }
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      retry: 2,
    },
  },
});

class FoundryAPI {
  private getToken: (() => Promise<string | null>) | null = null;

  /** Exposed for multipart uploads that bypass the standard request() method.
   *  Resolved at call time so it always reflects the active project's host. */
  get baseUrl(): string {
    return resolveBaseUrl();
  }

  setTokenGetter(fn: () => Promise<string | null>): void {
    this.getToken = fn;
  }

  /** Get a fresh token for upload workers that need raw fetch */
  async getTokenForUpload(): Promise<string | null> {
    return this.getToken?.() ?? null;
  }

  async request<T>(method: string, path: string, body?: unknown, extraHeaders?: Record<string, string>): Promise<T> {
    const token = await this.getToken?.();
    
    if (__DEV__) {
      console.log(`[API] Token: ${token ? `${token.substring(0, 20)}... (${token.length} chars)` : 'NULL'}`);
      if (token) {
        try {
          const payload = JSON.parse(atob(token.split('.')[1]!));
          const exp = payload.exp * 1000;
          const now = Date.now();
          console.log(`[API] Token iss: ${payload.iss}, sub: ${payload.sub}`);
          console.log(`[API] Token exp: ${new Date(exp).toISOString()}, now: ${new Date(now).toISOString()}, ${exp > now ? 'VALID' : 'EXPIRED'} (${Math.round((exp - now) / 1000)}s remaining)`);
        } catch {}
      }
    }

    const headers: Record<string, string> = {
      'X-Found-Surface': SURFACE,
      'Content-Type': 'application/json',
      ...extraHeaders,
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    } else if (DEV_API_KEY) {
      // Fallback to API key in dev when Clerk token unavailable
      headers['Authorization'] = `Bearer ${DEV_API_KEY}`;
    }

    // Operator header — when a different staff member is active via PIN switch
    const operatorState = useOperatorStore.getState();
    if (operatorState.activeOperator && operatorState.activeOperator.clerkUserId !== operatorState.deviceOwnerId) {
      headers['X-Found-Operator'] = operatorState.activeOperator.clerkUserId;
    }

    // Location header — the device's pinned branch (device-bound location).
    // Foundry validates it (400 if not an active location of the tenant) and uses it
    // for read scoping + write attribution. See docs/multi-project/08-*.md.
    const effectiveLocation = resolveEffectiveLocationId();
    if (effectiveLocation) {
      headers['X-Found-Location'] = effectiveLocation;
    }

    const url = `${resolveBaseUrl()}${path}`;
    const response = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    const text = await response.text();
    
    if (__DEV__) {
      console.log(`[API] ${method} ${path} → ${response.status} (${text.length} bytes)`);
      if (response.status >= 400) {
        console.log(`[API] ${response.status} body: ${text.substring(0, 500)}`);
      }
      if (!text.startsWith('{')) {
        console.warn(`[API] Non-JSON response: ${text.substring(0, 200)}`);
      }
    }

    let json: FoundryResponse<T>;
    try {
      json = JSON.parse(text);
    } catch {
      throw new APIError('PARSE_ERROR', `Expected JSON from ${path}, got: ${text.substring(0, 100)}`);
    }
    
    // Detect operator revocation — server returns FORBIDDEN when operator is suspended/removed
    if (json.error?.code === 'FORBIDDEN' && operatorState.activeOperator) {
      const msg = json.error.message.toLowerCase();
      if (msg.includes('operator') || msg.includes('not a member') || msg.includes('not active')) {
        // Clear the operator — caller should show lock screen
        useOperatorStore.getState().clearOperator();
      }
    }
    
    if (json.error) {
      throw new APIError(json.error.code, json.error.message, json.error.details, response.status);
    }

    // Defensive: a non-2xx response without a standard error envelope should still fail,
    // carrying the HTTP status so callers (e.g. PIN unlock) can branch on 401/423.
    if (!response.ok) {
      throw new APIError('HTTP_ERROR', `HTTP ${response.status}`, undefined, response.status);
    }
    
    return json.data as T;
  }

  get<T>(path: string, opts?: { params?: Record<string, string> }): Promise<T> {
    const url = opts?.params 
      ? `${path}?${new URLSearchParams(opts.params)}` 
      : path;
    return this.request<T>('GET', url);
  }

  post<T>(path: string, body: unknown, opts?: { headers?: Record<string, string> }): Promise<T> {
    return this.request<T>('POST', path, body, opts?.headers);
  }

  patch<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>('PATCH', path, body);
  }

  put<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>('PUT', path, body);
  }

  delete<T>(path: string, opts?: { headers?: Record<string, string> }): Promise<T> {
    return this.request<T>('DELETE', path, undefined, opts?.headers);
  }
}

export const api = new FoundryAPI();