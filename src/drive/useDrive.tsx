import { useEffect } from 'react';
import { DRIVE_FOLDER, GOOGLE_CLIENT_ID } from '../lib/env';
import { parseJsonText, pdfFileName, resumeJsonBlob } from '../lib/io';
import { renderPdfBlob, type DocKind } from '../lib/pdf';
import { useResumeStore } from '../store/useResumeStore';
import type { AskOptions } from '../ui/Dialog';
import { DriveError, type DriveApi, type DriveFile } from './api';
import { AuthError } from './auth';
import { getBackend, type DriveBackend } from './backend';
import { hashResume, useDriveStore, type DriveBusy } from './useDriveStore';

export const DRIVE_ENABLED = !!GOOGLE_CLIENT_ID;
const RESUME_FILE = 'resume.json';
const PRIVACY_URL = './privacy.html';

export type DriveNotice = {
  kind: 'error' | 'success';
  text: string;
  action?: { label: string; run: () => void };
};

interface UI {
  notify: (n: DriveNotice | null) => void;
  ask: <T extends string>(opts: AskOptions<T>) => Promise<T | null>;
}

const when = (iso: string | number | null | undefined) => {
  if (!iso) return 'earlier';
  const d = new Date(iso);
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay
    ? `today at ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`
    : d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
};

/** Turn any failure into one calm, plain sentence. Local work is never affected. */
function describe(err: unknown, verb: string): string {
  if (err instanceof AuthError) {
    switch (err.kind) {
      case 'popup_blocked':
        return 'Your browser blocked the Google sign-in window. Allow pop-ups for this site, then try again.';
      case 'popup_closed':
        return 'The Google sign-in window was closed before it finished, so nothing was changed.';
      case 'denied':
        return 'Google Drive access wasn’t given, so nothing changed in your Drive. Your work is still saved on this device.';
      default:
        return 'Couldn’t reach Google. Check your internet connection and try again.';
    }
  }
  if (err instanceof DriveError) {
    switch (err.kind) {
      case 'offline':
        return `You seem to be offline, so Drive couldn’t ${verb}. Your work is still saved on this device.`;
      case 'quota':
        return 'Your Google Drive is full, so the file wasn’t saved. Free up space in Drive, then try again.';
      case 'rate':
        return 'Google Drive is busy right now. Wait a moment and try again.';
      case 'auth':
        return 'Google Drive didn’t accept the connection. Use File → Disconnect Google Drive, then connect again.';
      default:
        return `Google Drive couldn’t ${verb}. Your work is still saved on this device. Try again in a moment.`;
    }
  }
  console.error(err);
  return `Something went wrong, so Drive couldn’t ${verb}. Your work is still saved on this device.`;
}

/** Drive actions for the File menu, with their dialogs and notices. */
export function useDrive(ui: UI) {
  const link = useDriveStore((s) => s.link);
  const busy = useDriveStore((s) => s.busy);

  // Someone who connected before: warm up Google's script so the popup can
  // open straight from their next click.
  useEffect(() => {
    if (DRIVE_ENABLED && link) void getBackend().then((b) => b.preload());
  }, [link]);

  const store = () => useDriveStore.getState();

  /** Run a Drive task with a valid token, asking Google again once if it expired. */
  async function authed<T>(task: (api: DriveApi) => Promise<T>): Promise<T> {
    const b = await getBackend();
    if (!b.current()) await reconnect(b);
    try {
      return await task(b.api);
    } catch (err) {
      if (!(err instanceof DriveError && err.kind === 'auth')) throw err;
      b.drop();
      await reconnect(b);
      return task(b.api);
    }
  }

  /** Get a fresh token for the remembered account, and notice if the user picked another one. */
  async function reconnect(b: DriveBackend) {
    const before = store().link?.email;
    await b.request(before);
    const { email } = await b.api.getUser();
    if (before && email !== before) {
      // A different Google account: its Drive has none of our files.
      store().setLink({ ...fresh(email) });
    }
  }

  const fresh = (email: string) => ({
    email,
    folderId: null,
    resumeFileId: null,
    syncedMd5: null,
    syncedAt: null,
    localHash: null,
    pdfIds: {},
  });

  async function ensureFolder(api: DriveApi): Promise<string> {
    const id = store().link?.folderId;
    if (id && (await api.folderExists(id))) return id;
    const folderId = (await api.findFolder(DRIVE_FOLDER)) ?? (await api.createFolder(DRIVE_FOLDER));
    store().patchLink({ folderId });
    return folderId;
  }

  /** The resume.json this browser is linked to, or the one in the folder; null when there is none. */
  async function findResume(api: DriveApi, folderId: string | null): Promise<DriveFile | null> {
    const id = store().link?.resumeFileId;
    if (id) {
      try {
        const f = await api.getFile(id);
        if (!f.trashed) return f;
      } catch (err) {
        if (!(err instanceof DriveError && err.kind === 'not_found')) throw err;
      }
    }
    return folderId ? api.findFile(folderId, RESUME_FILE) : null;
  }

  async function run(kind: Exclude<DriveBusy, null>, verb: string, task: () => Promise<void>, retry: () => void) {
    if (store().busy) return;
    store().setBusy(kind);
    ui.notify(null);
    try {
      await task();
    } catch (err) {
      const cancelled = err instanceof AuthError && err.kind === 'popup_closed';
      ui.notify({
        kind: 'error',
        text: describe(err, verb),
        action: cancelled || (err instanceof AuthError && err.kind === 'denied') ? undefined : { label: 'Try again', run: retry },
      });
    } finally {
      store().setBusy(null);
    }
  }

  const exampleLoaded = () => {
    if (!useResumeStore.getState().example) return false;
    ui.notify({
      kind: 'error',
      text: 'This is the example resume. Start your own (or open a saved file) before saving to Google Drive.',
    });
    return true;
  };

  // ---------- Connect ----------

  async function connect() {
    const b = await getBackend();
    b.preload();
    const go = await ui.ask({
      title: 'Save to your Google Drive',
      body: (
        <>
          <p>
            <strong>This is optional.</strong> Everything in Resume Builder works without it. Connect Drive only if you
            want a copy in your own Google account, for example to open your resume on another device.
          </p>
          <ul className="dialog__list">
            <li>
              Resume Builder makes a <strong>“{DRIVE_FOLDER}”</strong> folder in your Drive and saves your resume and
              PDFs there.
            </li>
            <li>It can only see the files it creates, not anything else in your Drive.</li>
            <li>Files go straight from this browser to your Drive. Nothing is sent to us.</li>
            <li>Your resume also stays saved on this device. You can disconnect any time.</li>
          </ul>
          <p className="muted small">
            <a href={PRIVACY_URL} target="_blank" rel="noreferrer">
              Privacy details
            </a>
          </p>
        </>
      ),
      actions: [{ id: 'go', label: 'Continue to Google', primary: true }],
    });
    if (go !== 'go') return;

    await run(
      'connect',
      'connect',
      async () => {
        await b.request();
        const { email } = await b.api.getUser();
        const prev = store().link;
        store().setLink(prev && prev.email === email ? prev : fresh(email));
        const folderId = await ensureFolder(b.api);
        const existing = await findResume(b.api, folderId);
        if (existing && existing.md5Checksum !== store().link?.syncedMd5) {
          store().patchLink({ resumeFileId: existing.id });
          ui.notify({ kind: 'success', text: `Connected to Google Drive as ${email}.` });
          const open = await ui.ask({
            title: 'You have a resume in Google Drive',
            body: (
              <p>
                Your “{DRIVE_FOLDER}” folder has a resume saved {when(existing.modifiedTime)}. Open it here? This replaces
                what’s on screen now.
              </p>
            ),
            actions: [{ id: 'open', label: 'Open it', primary: true }],
            cancelLabel: 'Not now',
          });
          if (open === 'open') await loadFile(b.api, existing, true);
          return;
        }
        ui.notify({
          kind: 'success',
          text: `Connected to Google Drive as ${email}. Use File → Save to Google Drive to save your resume in the “${DRIVE_FOLDER}” folder.`,
        });
      },
      () => void connect(),
    );
  }

  // ---------- Save resume.json ----------

  async function saveResume() {
    if (exampleLoaded()) return;
    await run(
      'save',
      'save your resume',
      async () => {
        await authed(async (api) => {
          const folderId = await ensureFolder(api);
          const remote = await findResume(api, folderId);
          if (remote && remote.md5Checksum !== store().link?.syncedMd5) {
            const choice = await ui.ask({
              title: 'Google Drive has a different version',
              body: (
                <p>
                  The resume in your Drive was saved {when(remote.modifiedTime)}, maybe from another device. It isn’t the
                  version this browser last saved or opened. Which one do you want to keep?
                </p>
              ),
              actions: [
                { id: 'replace', label: 'Keep this one (replace Drive’s)', primary: true },
                { id: 'open', label: 'Open Drive’s version' },
              ],
            });
            if (choice === 'open') return loadFile(api, remote, true);
            if (choice !== 'replace') return;
          }
          const resume = useResumeStore.getState().resume;
          const file = await api.upload({
            id: remote?.id,
            folderId,
            name: RESUME_FILE,
            mimeType: 'application/json',
            body: resumeJsonBlob(resume),
          });
          store().patchLink({
            resumeFileId: file.id,
            syncedMd5: file.md5Checksum ?? null,
            syncedAt: Date.now(),
            localHash: hashResume(resume),
          });
          useResumeStore.getState().markSaved();
          ui.notify({ kind: 'success', text: `Saved to Google Drive: ${DRIVE_FOLDER} › ${RESUME_FILE}.` });
        });
      },
      () => void saveResume(),
    );
  }

  // ---------- Open resume.json ----------

  async function loadFile(api: DriveApi, file: DriveFile, confirmed = false) {
    const { example } = useResumeStore.getState();
    if (!confirmed && !example && store().dirty) {
      const ok = await ui.ask({
        title: 'Replace what’s on screen?',
        body: (
          <p>
            Opening the Drive version (saved {when(file.modifiedTime)}) replaces the resume on screen. Changes you made
            here since your last Drive save will be lost.
          </p>
        ),
        actions: [{ id: 'open', label: 'Open Drive’s version', primary: true }],
      });
      if (ok !== 'open') return;
    }
    const text = await api.download(file.id);
    const result = parseJsonText(text, RESUME_FILE);
    if (!result.ok) {
      ui.notify({
        kind: 'error',
        text: `The ${RESUME_FILE} in your Drive couldn’t be opened: ${result.error} Your resume on screen wasn’t changed.`,
      });
      return;
    }
    useResumeStore.getState().replace(result.resume);
    store().patchLink({
      resumeFileId: file.id,
      syncedMd5: file.md5Checksum ?? null,
      syncedAt: Date.now(),
      localHash: hashResume(useResumeStore.getState().resume),
    });
    ui.notify({ kind: 'success', text: `Opened your resume from Google Drive (saved ${when(file.modifiedTime)}).` });
  }

  async function openResume() {
    await run(
      'open',
      'open your resume',
      async () => {
        await authed(async (api) => {
          const folderId = await ensureFolder(api);
          const file = await findResume(api, folderId);
          if (!file) {
            ui.notify({
              kind: 'error',
              text: `There’s no resume in your “${DRIVE_FOLDER}” folder yet. Use File → Save to Google Drive first.`,
            });
            return;
          }
          await loadFile(api, file);
        });
      },
      () => void openResume(),
    );
  }

  // ---------- Save a PDF ----------

  async function savePdf(kind: DocKind) {
    if (exampleLoaded()) return;
    await run(
      'pdf',
      'save the PDF',
      async () => {
        // Sign in first (straight from the click, so the popup isn't blocked), then render.
        await authed(async (api) => {
          const resume = useResumeStore.getState().resume;
          // Let "Saving…" paint before PDF rendering ties up the main thread.
          await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
          const blob = await renderPdfBlob(resume, kind);
          const name = pdfFileName(resume, kind);
          const folderId = await ensureFolder(api);
          let id = store().link?.pdfIds[kind];
          if (id) {
            try {
              if ((await api.getFile(id)).trashed) id = undefined;
            } catch (err) {
              if (!(err instanceof DriveError && err.kind === 'not_found')) throw err;
              id = undefined;
            }
          }
          const file = await api.upload({ id, folderId, name, mimeType: 'application/pdf', body: blob });
          store().patchLink({ pdfIds: { ...store().link?.pdfIds, [kind]: file.id } });
          ui.notify({ kind: 'success', text: `Saved “${name}” to Google Drive (${DRIVE_FOLDER} folder).` });
        });
      },
      () => void savePdf(kind),
    );
  }

  // ---------- Disconnect ----------

  async function disconnect() {
    const email = store().link?.email;
    const ok = await ui.ask({
      title: 'Disconnect Google Drive?',
      body: (
        <p>
          This browser forgets the connection{email ? ` to ${email}` : ''}. Your resume stays on this device, and the
          files already in your Drive stay there.
        </p>
      ),
      actions: [{ id: 'yes', label: 'Disconnect', primary: true }],
    });
    if (ok !== 'yes') return;
    (await getBackend()).revoke();
    store().setLink(null);
    ui.notify({ kind: 'success', text: 'Disconnected from Google Drive.' });
  }

  return { enabled: DRIVE_ENABLED, link, busy, connect, saveResume, openResume, savePdf, disconnect };
}
