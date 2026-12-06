import { create } from 'zustand';
import { STORAGE_PREFIX } from '../lib/env';
import { useResumeStore } from '../store/useResumeStore';
import type { Resume } from '../schema/resume';

/**
 * What the app remembers about the user's Google Drive connection.
 * Only IDs, the email and sync markers are stored, never the access token.
 */
export interface DriveLink {
  email: string;
  folderId: string | null;
  resumeFileId: string | null;
  /** Drive's checksum of resume.json when this browser last saved or opened it. */
  syncedMd5: string | null;
  syncedAt: number | null;
  /** Hash of the resume on screen at that moment, to tell whether it changed since. */
  localHash: string | null;
  pdfIds: { resume?: string; cover?: string };
}

export type DriveBusy = 'connect' | 'save' | 'open' | 'pdf' | null;

interface DriveState {
  link: DriveLink | null;
  busy: DriveBusy;
  /** The resume on screen differs from what was last saved to or opened from Drive. */
  dirty: boolean;
  setLink: (link: DriveLink | null) => void;
  patchLink: (patch: Partial<DriveLink>) => void;
  setBusy: (busy: DriveBusy) => void;
}

const KEY = `${STORAGE_PREFIX}:drive`;

function readLink(): DriveLink | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    return v && typeof v.email === 'string' ? { pdfIds: {}, ...v } : null;
  } catch {
    return null;
  }
}

function writeLink(link: DriveLink | null) {
  try {
    if (link) localStorage.setItem(KEY, JSON.stringify(link));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage blocked: the connection just won't be remembered */
  }
}

/** Short, fast fingerprint of the resume (FNV-1a). Not for security. */
export function hashResume(resume: Resume): string {
  const s = JSON.stringify(resume);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

const isDirty = (link: DriveLink | null) => !!link && link.localHash !== hashResume(useResumeStore.getState().resume);

const initialLink = readLink();

export const useDriveStore = create<DriveState>((set, get) => ({
  link: initialLink,
  busy: null,
  dirty: isDirty(initialLink),
  setLink: (link) => {
    writeLink(link);
    set({ link, dirty: isDirty(link) });
  },
  patchLink: (patch) => {
    const cur = get().link;
    if (!cur) return;
    const link = { ...cur, ...patch };
    writeLink(link);
    set({ link, dirty: isDirty(link) });
  },
  setBusy: (busy) => set({ busy }),
}));

// Recompute "changes not on Drive" shortly after edits.
let timer: ReturnType<typeof setTimeout> | undefined;
useResumeStore.subscribe((s, prev) => {
  if (s.resume === prev.resume) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    const { link, dirty } = useDriveStore.getState();
    const next = isDirty(link);
    if (next !== dirty) useDriveStore.setState({ dirty: next });
  }, 300);
});
