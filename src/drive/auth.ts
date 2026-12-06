import { GOOGLE_CLIENT_ID } from '../lib/env';

/**
 * Google sign-in for Drive, using Google Identity Services' token flow.
 *
 * - Google's script is loaded only when the user starts connecting (or has
 *   connected before), so people who never use Drive load nothing from Google.
 * - The access token lives in memory only. It is never written to storage, so
 *   closing the tab leaves nothing behind that can open the user's Drive.
 * - Tokens last about an hour and can't be refreshed silently in a browser-only
 *   app; the next Drive action asks again (usually one click, same account).
 */

export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const GIS_SRC = 'https://accounts.google.com/gsi/client';

export type AuthErrorKind = 'popup_blocked' | 'popup_closed' | 'denied' | 'unavailable';

export class AuthError extends Error {
  constructor(public kind: AuthErrorKind, message?: string) {
    super(message ?? kind);
  }
}

interface TokenResponse {
  access_token?: string;
  expires_in?: number | string;
  scope?: string;
  error?: string;
  error_description?: string;
}

interface TokenClient {
  callback: (r: TokenResponse) => void;
  error_callback?: (e: { type?: string; message?: string }) => void;
  requestAccessToken: (overrides?: { prompt?: string; login_hint?: string }) => void;
}

interface GoogleOAuth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (r: TokenResponse) => void;
    error_callback?: (e: { type?: string; message?: string }) => void;
  }) => TokenClient;
  hasGrantedAllScopes: (r: TokenResponse, ...scopes: string[]) => boolean;
  revoke: (token: string, done?: () => void) => void;
}

declare global {
  interface Window {
    google?: { accounts?: { oauth2?: GoogleOAuth2 } };
  }
}

let loading: Promise<GoogleOAuth2> | null = null;

/** Load Google's sign-in script once. Safe to call early to warm it up. */
export function loadGoogle(): Promise<GoogleOAuth2> {
  if (window.google?.accounts?.oauth2) return Promise.resolve(window.google.accounts.oauth2);
  if (loading) return loading;
  loading = new Promise<GoogleOAuth2>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GIS_SRC;
    script.async = true;
    script.onload = () => {
      const oauth2 = window.google?.accounts?.oauth2;
      if (oauth2) resolve(oauth2);
      else reject(new AuthError('unavailable'));
    };
    script.onerror = () => {
      script.remove();
      reject(new AuthError('unavailable'));
    };
    document.head.appendChild(script);
  }).catch((err) => {
    loading = null; // allow a retry, e.g. after coming back online
    throw err;
  });
  return loading;
}

let token: { value: string; expiresAt: number } | null = null;
let client: TokenClient | null = null;

/** A token that is still valid for at least another minute, if we have one. */
export function currentToken(): string | null {
  return token && token.expiresAt - Date.now() > 60_000 ? token.value : null;
}

/** Forget the token, e.g. after Drive rejected it. */
export function dropToken() {
  token = null;
}

/**
 * Open Google's popup and get a Drive token. Call it straight from a click (or
 * within a few seconds of one) or the browser blocks the popup.
 * `hint` pre-selects the account the user connected before.
 */
export async function requestToken(hint?: string): Promise<string> {
  const oauth2 = await loadGoogle();
  return new Promise<string>((resolve, reject) => {
    const onToken = (r: TokenResponse) => {
      if (r.error || !r.access_token) {
        reject(new AuthError(r.error === 'access_denied' ? 'denied' : 'unavailable', r.error_description));
        return;
      }
      if (!oauth2.hasGrantedAllScopes(r, DRIVE_SCOPE)) {
        // The user unticked the Drive permission on Google's screen.
        reject(new AuthError('denied'));
        return;
      }
      token = { value: r.access_token, expiresAt: Date.now() + Number(r.expires_in ?? 3600) * 1000 };
      resolve(r.access_token);
    };
    const onError = (e: { type?: string }) => {
      reject(new AuthError(e.type === 'popup_failed_to_open' ? 'popup_blocked' : 'popup_closed'));
    };
    if (!client) {
      client = oauth2.initTokenClient({ client_id: GOOGLE_CLIENT_ID, scope: DRIVE_SCOPE, callback: onToken, error_callback: onError });
    } else {
      client.callback = onToken;
      client.error_callback = onError;
    }
    client.requestAccessToken(hint ? { prompt: '', login_hint: hint } : { prompt: 'select_account' });
  });
}

/** Give the token back to Google and forget it (Disconnect). */
export function revokeToken() {
  const t = token?.value;
  token = null;
  if (t) window.google?.accounts?.oauth2?.revoke(t);
}
