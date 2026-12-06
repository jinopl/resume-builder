/** Release tag for the live site, "dev-<sha>" for the preview, "local" otherwise. */
export const APP_VERSION = import.meta.env.VITE_APP_VERSION || 'local';

/** The /dev/ preview build. */
export const IS_DEV_PREVIEW = import.meta.env.VITE_CHANNEL === 'dev';

/** Label shown next to the logo so test builds are never mistaken for the live site. */
export const CHANNEL_LABEL = IS_DEV_PREVIEW ? 'Dev preview' : import.meta.env.DEV ? 'Local' : null;

/**
 * The live site and the /dev/ preview share one origin (resume.opsjp.in),
 * so the preview uses its own keys and can never overwrite real saved data.
 */
export const STORAGE_PREFIX = IS_DEV_PREVIEW ? 'resume-builder-dev' : 'resume-builder';

/**
 * Google OAuth Web client for the optional "Save to Google Drive" feature.
 * A client ID is public by design (it's visible in every OAuth request), so it
 * lives in the code. Its authorized JavaScript origins are https://resume.opsjp.in
 * and http://localhost:5173. Set VITE_GOOGLE_CLIENT_ID to "" to hide Drive.
 */
export const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '304610894388-9n6v15p8hmrbap9hbmveh79g3rn8i2im.apps.googleusercontent.com';

/** Drive folder the app creates. Each channel gets its own so testing never touches real files. */
export const DRIVE_FOLDER = IS_DEV_PREVIEW
  ? 'Resume Builder (dev)'
  : import.meta.env.DEV
    ? 'Resume Builder (local)'
    : 'Resume Builder';
