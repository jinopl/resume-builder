import { realDrive, type DriveApi } from './api';
import { currentToken, dropToken, loadGoogle, requestToken, revokeToken } from './auth';

/** Sign-in plus Drive calls. Swappable so the flows can be tested without a Google account. */
export interface DriveBackend {
  api: DriveApi;
  /** Warm up the sign-in script so the popup opens straight from the next click. */
  preload(): void;
  current(): string | null;
  request(hint?: string): Promise<string>;
  drop(): void;
  revoke(): void;
}

const real: DriveBackend = {
  api: realDrive,
  preload: () => void loadGoogle().catch(() => {}),
  current: currentToken,
  request: requestToken,
  drop: dropToken,
  revoke: revokeToken,
};

/**
 * Local development only: open the app with `?fakeDrive` to use an in-browser
 * fake Drive (see fake.ts). The check on import.meta.env.DEV removes this from
 * production builds.
 */
function wantsFake(): boolean {
  if (!import.meta.env.DEV) return false;
  try {
    if (new URLSearchParams(location.search).has('fakeDrive')) sessionStorage.setItem('fakeDrive', '1');
    return sessionStorage.getItem('fakeDrive') === '1';
  } catch {
    return false;
  }
}

let chosen: Promise<DriveBackend> | null = null;

export function getBackend(): Promise<DriveBackend> {
  if (!chosen) {
    chosen = import.meta.env.DEV && wantsFake() ? import('./fake').then((m) => m.fakeBackend) : Promise.resolve(real);
  }
  return chosen;
}
