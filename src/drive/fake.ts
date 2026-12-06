import { DriveError, type DriveApi, type DriveErrorKind, type DriveFile } from './api';
import { AuthError, type AuthErrorKind } from './auth';
import type { DriveBackend } from './backend';

/**
 * A fake Google Drive for local testing (`npm run dev`, then open `/?fakeDrive`).
 * Files live in sessionStorage. Use `window.fakeDrive` in the console to
 * simulate other devices and failures:
 *   fakeDrive.editRemote()           another device saves resume.json
 *   fakeDrive.trash('resume.json')   the user bins a file in Drive
 *   fakeDrive.failNext('quota')      next Drive call fails (auth, quota, offline, rate, other)
 *   fakeDrive.failAuth('denied')     next sign-in fails (denied, popup_blocked, popup_closed)
 *   fakeDrive.expire()               the access token expires
 *   fakeDrive.dump() / reset()
 */

interface FakeFile extends DriveFile {
  parent: string | null;
  folder: boolean;
  content: string;
}

const KEY = 'fakeDrive:files';
const EMAIL = 'test.user@example.com';

const load = (): FakeFile[] => JSON.parse(sessionStorage.getItem(KEY) ?? '[]');
const save = (files: FakeFile[]) => sessionStorage.setItem(KEY, JSON.stringify(files));

/** Stand-in for Drive's md5Checksum: any hash that changes with the content. */
function checksum(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16);
}

let failDrive: DriveErrorKind | null = null;
let failAuth: AuthErrorKind | null = null;
let token: string | null = null;
let n = 0;

const delay = () => new Promise((r) => setTimeout(r, 250));

async function step() {
  await delay();
  if (!token) throw new DriveError('auth');
  if (failDrive) {
    const kind = failDrive;
    failDrive = null;
    if (kind === 'auth') token = null;
    throw new DriveError(kind);
  }
}

const pub = ({ id, name, md5Checksum, modifiedTime, trashed }: FakeFile): DriveFile => ({ id, name, md5Checksum, modifiedTime, trashed });

const api: DriveApi = {
  async getUser() {
    await step();
    return { email: EMAIL };
  },
  async folderExists(id) {
    await step();
    const f = load().find((x) => x.id === id);
    return !!f && f.folder && !f.trashed;
  },
  async findFolder(name) {
    await step();
    return load().find((x) => x.folder && x.name === name && !x.trashed)?.id ?? null;
  },
  async createFolder(name) {
    await step();
    const files = load();
    const id = `folder-${Date.now()}-${n++}`;
    files.push({ id, name, parent: null, folder: true, content: '', modifiedTime: new Date().toISOString() });
    save(files);
    return id;
  },
  async getFile(id) {
    await step();
    const f = load().find((x) => x.id === id);
    if (!f) throw new DriveError('not_found');
    return pub(f);
  },
  async findFile(folderId, name) {
    await step();
    const f = load().find((x) => x.parent === folderId && x.name === name && !x.trashed);
    return f ? pub(f) : null;
  },
  async upload({ id, folderId, name, body }) {
    await step();
    const content = await body.text();
    const files = load();
    let f = id ? files.find((x) => x.id === id) : undefined;
    if (id && !f) throw new DriveError('not_found');
    if (!f) {
      f = { id: `file-${Date.now()}-${n++}`, name, parent: folderId, folder: false, content: '', modifiedTime: '' };
      files.push(f);
    }
    Object.assign(f, { name, content, md5Checksum: checksum(content), modifiedTime: new Date().toISOString() });
    save(files);
    return pub(f);
  },
  async download(id) {
    await step();
    const f = load().find((x) => x.id === id);
    if (!f) throw new DriveError('not_found');
    return f.content;
  },
};

export const fakeBackend: DriveBackend = {
  api,
  preload() {},
  current: () => token,
  async request() {
    await delay();
    if (failAuth) {
      const kind = failAuth;
      failAuth = null;
      throw new AuthError(kind);
    }
    token = `fake-${Date.now()}`;
    return token;
  },
  drop: () => {
    token = null;
  },
  revoke: () => {
    token = null;
  },
};

const tools = {
  /** Another device saves resume.json (changes the name). */
  editRemote(name = 'Edited On Another Device') {
    const files = load();
    const f = files.find((x) => x.name === 'resume.json' && !x.trashed);
    if (!f) return 'no resume.json';
    const data = JSON.parse(f.content);
    data.basics = { ...data.basics, name };
    f.content = JSON.stringify(data, null, 2);
    f.md5Checksum = checksum(f.content);
    f.modifiedTime = new Date().toISOString();
    save(files);
    return 'edited';
  },
  trash(name: string) {
    const files = load();
    files.filter((x) => x.name === name).forEach((x) => (x.trashed = true));
    save(files);
  },
  failNext(kind: DriveErrorKind) {
    failDrive = kind;
  },
  failAuth(kind: AuthErrorKind) {
    failAuth = kind;
  },
  expire() {
    token = null;
  },
  dump: () => load().map(({ content, ...f }) => ({ ...f, size: content.length })),
  reset: () => sessionStorage.removeItem(KEY),
};

(window as unknown as { fakeDrive: typeof tools }).fakeDrive = tools;
