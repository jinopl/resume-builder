/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Set by the deploy workflow: release tag (e.g. "v1.2.0") or "dev-<sha>". */
  readonly VITE_APP_VERSION?: string;
  /** "dev" for the /dev/ preview build. */
  readonly VITE_CHANNEL?: string;
  /** Overrides the Google OAuth client ID; "" hides the Drive feature. */
  readonly VITE_GOOGLE_CLIENT_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
