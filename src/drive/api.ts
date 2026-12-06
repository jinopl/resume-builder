import { currentToken } from './auth';

/**
 * The few Google Drive v3 calls the app needs, as plain fetch requests.
 * With the `drive.file` scope, Drive only shows the app files it created itself.
 */

export type DriveErrorKind = 'auth' | 'not_found' | 'quota' | 'rate' | 'offline' | 'other';

export class DriveError extends Error {
  constructor(public kind: DriveErrorKind, message?: string) {
    super(message ?? kind);
  }
}

export interface DriveFile {
  id: string;
  name: string;
  /** Changes only when the content changes (not on rename or move). */
  md5Checksum?: string;
  modifiedTime: string;
  trashed?: boolean;
}

export interface UploadRequest {
  /** Update this file; create a new one when missing. */
  id?: string;
  folderId: string;
  name: string;
  mimeType: string;
  body: Blob;
}

export interface DriveApi {
  getUser(): Promise<{ email: string }>;
  /** True when the folder exists and isn't in the bin. */
  folderExists(id: string): Promise<boolean>;
  findFolder(name: string): Promise<string | null>;
  createFolder(name: string): Promise<string>;
  /** Throws `not_found` when the file is gone. */
  getFile(id: string): Promise<DriveFile>;
  findFile(folderId: string, name: string): Promise<DriveFile | null>;
  upload(req: UploadRequest): Promise<DriveFile>;
  download(id: string): Promise<string>;
}

const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const FILE_FIELDS = 'id,name,md5Checksum,modifiedTime,trashed';

/** Quote a value for a Drive search query. */
const q = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

async function toError(res: Response): Promise<DriveError> {
  let reason = '';
  let message = `${res.status}`;
  try {
    const body = await res.json();
    reason = body?.error?.errors?.[0]?.reason ?? body?.error?.status ?? '';
    message = body?.error?.message ?? message;
  } catch {
    /* not JSON */
  }
  if (res.status === 401) return new DriveError('auth', message);
  if (res.status === 404) return new DriveError('not_found', message);
  if (res.status === 429 || /rateLimit/i.test(reason)) return new DriveError('rate', message);
  if (/storageQuotaExceeded|quotaExceeded/i.test(reason)) return new DriveError('quota', message);
  if (res.status === 403 && /insufficient|forbidden|appNotAuthorized/i.test(reason)) return new DriveError('auth', message);
  return new DriveError('other', message);
}

async function call(url: string, init: RequestInit = {}): Promise<Response> {
  const token = currentToken();
  if (!token) throw new DriveError('auth');
  let res: Response;
  try {
    res = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } });
  } catch {
    throw new DriveError('offline');
  }
  if (!res.ok) throw await toError(res);
  return res;
}

const json = async <T>(url: string, init?: RequestInit) => (await call(url, init)).json() as Promise<T>;

export const realDrive: DriveApi = {
  async getUser() {
    const r = await json<{ user?: { emailAddress?: string } }>(`${API}/about?fields=user(emailAddress)`);
    return { email: r.user?.emailAddress ?? '' };
  },

  async folderExists(id) {
    try {
      const f = await json<{ trashed?: boolean; mimeType?: string }>(`${API}/files/${encodeURIComponent(id)}?fields=trashed,mimeType`);
      return !f.trashed && f.mimeType === FOLDER_MIME;
    } catch (err) {
      if (err instanceof DriveError && err.kind === 'not_found') return false;
      throw err;
    }
  },

  async findFolder(name) {
    const query = `mimeType=${q(FOLDER_MIME)} and name=${q(name)} and trashed=false`;
    const r = await json<{ files: { id: string }[] }>(
      `${API}/files?q=${encodeURIComponent(query)}&orderBy=createdTime&pageSize=1&fields=files(id)&spaces=drive`,
    );
    return r.files[0]?.id ?? null;
  },

  async createFolder(name) {
    const r = await json<{ id: string }>(`${API}/files?fields=id`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, mimeType: FOLDER_MIME }),
    });
    return r.id;
  },

  async getFile(id) {
    return json<DriveFile>(`${API}/files/${encodeURIComponent(id)}?fields=${FILE_FIELDS}`);
  },

  async findFile(folderId, name) {
    const query = `${q(folderId)} in parents and name=${q(name)} and trashed=false`;
    const r = await json<{ files: DriveFile[] }>(
      `${API}/files?q=${encodeURIComponent(query)}&orderBy=modifiedTime desc&pageSize=1&fields=files(${FILE_FIELDS})&spaces=drive`,
    );
    return r.files[0] ?? null;
  },

  async upload({ id, folderId, name, mimeType, body }) {
    // Multipart upload: JSON metadata + file content in one request.
    const meta = id ? { name, mimeType } : { name, mimeType, parents: [folderId] };
    const form = new FormData();
    form.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }));
    form.append('file', body, name);
    const url = id
      ? `${UPLOAD}/files/${encodeURIComponent(id)}?uploadType=multipart&fields=${FILE_FIELDS}`
      : `${UPLOAD}/files?uploadType=multipart&fields=${FILE_FIELDS}`;
    return json<DriveFile>(url, { method: id ? 'PATCH' : 'POST', body: form });
  },

  async download(id) {
    return (await call(`${API}/files/${encodeURIComponent(id)}?alt=media`)).text();
  },
};
