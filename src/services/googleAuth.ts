import React from 'react';

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (res: {
              access_token?: string;
              expires_in?: number;
              error?: string;
              error_description?: string;
            }) => void;
            error_callback?: (err: { type: string; message?: string }) => void;
          }) => { requestAccessToken: (cfg?: { prompt?: string }) => void };
          revoke: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

export const SCOPES: string[] = [
  'https://www.googleapis.com/auth/calendar.events',
];

const DEFAULT_EXPIRY_S = 3599;
const EXPIRY_BUFFER_S = 300;
const AUTH_TIMEOUT_MS = 60_000;

let tokenClient: { requestAccessToken: (cfg?: { prompt?: string }) => void } | null = null;
let inFlightRequest: Promise<string> | null = null;
let authInitialized = false;
// In-memory only: NEVER persist OAuth access tokens in localStorage, sessionStorage, or IndexedDB.
let cachedAccessToken: string | null = null;
let tokenExpiryTime: number | null = null;
let pendingResolve: ((token: string) => void) | null = null;
let pendingReject: ((err: Error) => void) | null = null;

type AuthListener = (connected: boolean) => void;
const authListeners = new Set<AuthListener>();

function notifyAuthListeners(): void {
  const connected = hasValidAccessToken();
  for (const listener of authListeners) {
    listener(connected);
  }
}

export function subscribeCalendarAuthState(listener: AuthListener): () => void {
  authListeners.add(listener);
  listener(hasValidAccessToken());
  return () => {
    authListeners.delete(listener);
  };
}

function resolveClientId(): string {
  const viteClientId =
    typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)
      : undefined;
  return (viteClientId || '').trim();
}

export function isGoogleClientIdConfigured(): boolean {
  const cid = resolveClientId();
  return Boolean(cid && cid !== 'YOUR_CLIENT_ID.apps.googleusercontent.com');
}

export function setAccessToken(token: string, expiresInSeconds = DEFAULT_EXPIRY_S): void {
  cachedAccessToken = token;
  tokenExpiryTime = Date.now() + (expiresInSeconds - EXPIRY_BUFFER_S) * 1000;
  notifyAuthListeners();
}

export function initGoogleAuth(clientId = resolveClientId()): void {
  if (authInitialized || typeof window === 'undefined' || !window.google?.accounts?.oauth2) {
    return;
  }
  if (!clientId || clientId === 'YOUR_CLIENT_ID.apps.googleusercontent.com') {
    console.warn('VITE_GOOGLE_CLIENT_ID is not configured.');
    return;
  }

  tokenClient = window.google.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: SCOPES.join(' '),
    callback: (res) => {
      const resolve = pendingResolve;
      const reject = pendingReject;
      pendingResolve = null;
      pendingReject = null;
      if (res.error) {
        reject?.(new Error(res.error_description || res.error));
        return;
      }
      if (!res.access_token) {
        reject?.(new Error('No access token returned by Google Identity Services.'));
        return;
      }
      if (!resolve) return;
      setAccessToken(res.access_token, res.expires_in || DEFAULT_EXPIRY_S);
      resolve(res.access_token);
    },
    error_callback: (err) => {
      const reject = pendingReject;
      pendingResolve = null;
      pendingReject = null;
      reject?.(new Error(err.message || err.type || 'popup_closed_or_blocked'));
    },
  });
  authInitialized = true;
}

export function hasValidAccessToken(): boolean {
  return Boolean(cachedAccessToken && tokenExpiryTime && Date.now() < tokenExpiryTime);
}

export function clearAccessToken(): void {
  cachedAccessToken = null;
  tokenExpiryTime = null;
  const reject = pendingReject;
  pendingResolve = null;
  pendingReject = null;
  inFlightRequest = null;
  notifyAuthListeners();
  reject?.(new Error('Authentication cleared'));
}

export function revokeAccessToken(): void {
  const token = cachedAccessToken;
  clearAccessToken();
  if (token && typeof window !== 'undefined' && window.google?.accounts?.oauth2) {
    window.google.accounts.oauth2.revoke(token, () => {});
  }
}

export async function getAccessToken(
  options: { interactive?: boolean; prompt?: string } = { interactive: true },
): Promise<string> {
  if (hasValidAccessToken() && cachedAccessToken) {
    return cachedAccessToken;
  }
  if (!options.interactive) {
    throw new Error('Not authenticated');
  }
  if (!isGoogleClientIdConfigured()) {
    throw new Error('Google Calendar client ID is not configured.');
  }
  if (!authInitialized) {
    initGoogleAuth();
  }
  if (!tokenClient) {
    throw new Error(
      'Google Identity Services has not finished loading yet. Please wait a second and try again.',
    );
  }
  if (inFlightRequest) {
    return inFlightRequest;
  }

  const client = tokenClient;
  inFlightRequest = new Promise<string>((resolve, reject) => {
    const tid = window.setTimeout(() => {
      if (!pendingReject) return;
      pendingResolve = null;
      pendingReject = null;
      inFlightRequest = null;
      reject(new Error('timeout: Google authorization popup timed out.'));
    }, AUTH_TIMEOUT_MS);

    pendingResolve = (t) => {
      window.clearTimeout(tid);
      inFlightRequest = null;
      resolve(t);
    };
    pendingReject = (e) => {
      window.clearTimeout(tid);
      inFlightRequest = null;
      reject(e);
    };
    try {
      client.requestAccessToken(
        options.prompt !== undefined ? { prompt: options.prompt } : {},
      );
    } catch (err) {
      window.clearTimeout(tid);
      pendingResolve = null;
      pendingReject = null;
      inFlightRequest = null;
      reject(err instanceof Error ? err : new Error(String(err)));
    }
  });
  return inFlightRequest;
}

export class WorkspaceApiError extends Error {
  status: number;
  bodyText: string;

  constructor(status: number, bodyText: string, message: string) {
    super(message);
    this.name = 'WorkspaceApiError';
    this.status = status;
    this.bodyText = bodyText;
  }
}

export async function fetchWorkspaceApi<T = unknown>(
  url: string,
  init: RequestInit = {},
  options: { interactive?: boolean } = { interactive: true },
): Promise<T> {
  const token = await getAccessToken({ interactive: options.interactive });
  const headers = new Headers(init.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    clearAccessToken();
    throw new WorkspaceApiError(
      401,
      '',
      '401 Unauthorized: Google Calendar session expired. Please authorize again.',
    );
  }
  if (!res.ok) {
    const bodyText = (await res.text()) || res.statusText;
    throw new WorkspaceApiError(
      res.status,
      bodyText,
      `Google Calendar API Error (${res.status}): ${bodyText}`,
    );
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

export function GoogleBrandIcon(): React.JSX.Element {
  return React.createElement(
    'svg',
    {
      version: '1.1',
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox: '0 0 48 48',
      className: 'gsi-brand-icon',
      'aria-hidden': true,
    },
    React.createElement('path', {
      fill: '#EA4335',
      d: 'M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z',
    }),
    React.createElement('path', {
      fill: '#4285F4',
      d: 'M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z',
    }),
    React.createElement('path', {
      fill: '#FBBC05',
      d: 'M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z',
    }),
    React.createElement('path', {
      fill: '#34A853',
      d: 'M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z',
    }),
  );
}

export function GoogleAuthorizeButton({
  onClick,
  label = 'Authorize Google Calendar',
  disabled = false,
  id,
  size = 'md',
}: {
  onClick: () => void;
  label?: string;
  disabled?: boolean;
  id?: string;
  size?: 'sm' | 'md';
}): React.JSX.Element {
  return React.createElement(
    'button',
    {
      type: 'button',
      id,
      onClick,
      disabled,
      className: `gsi-material-button ${size === 'sm' ? 'gsi-sm' : ''}`,
    },
    React.createElement(GoogleBrandIcon),
    React.createElement('span', null, label),
  );
}
