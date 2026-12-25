import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { get, put } from '@vercel/blob';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const BLOB_PATH = 'newsletter/subscribers.json';
const LOCAL_DATA_FILE = path.join(ROOT_DIR, 'data', 'subscribers.json');
const ALLOWED_SOURCES = new Set(['homepage', 'footer', 'checkout', 'studio', '360-pregled']);

export function hasBlobStorage() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

export function getStorageLabel() {
  return hasBlobStorage() ? 'vercel-blob' : 'local-file';
}

export function normalizeEmail(raw) {
  const email = String(raw || '').trim().toLowerCase();
  if (!email || email.length > 254) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return null;
  return email;
}

function sanitizeName(raw) {
  return String(raw || '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

function sanitizeSource(raw) {
  const s = String(raw || '').trim().toLowerCase();
  return ALLOWED_SOURCES.has(s) ? s : 'homepage';
}

function isNotFoundError(err) {
  if (!err) return false;
  if (err.name === 'BlobNotFoundError') return true;
  if (err.statusCode === 404 || err.status === 404) return true;
  return /not found|404|no such/i.test(String(err.message || ''));
}

async function readSubscribers() {
  if (hasBlobStorage()) {
    try {
      const result = await get(BLOB_PATH, { access: 'private', useCache: false });
      if (!result || result.statusCode === 404 || !result.stream) return [];
      const text = await new Response(result.stream).text();
      if (!text.trim()) return [];
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) return parsed;
      return Array.isArray(parsed?.subscribers) ? parsed.subscribers : [];
    } catch (err) {
      if (isNotFoundError(err)) return [];
      throw err;
    }
  }

  try {
    const raw = await fs.readFile(LOCAL_DATA_FILE, 'utf8');
    if (!raw.trim()) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    return Array.isArray(parsed?.subscribers) ? parsed.subscribers : [];
  } catch (err) {
    if (err?.code === 'ENOENT') return [];
    throw err;
  }
}

async function writeSubscribers(subscribers) {
  const payload = {
    updatedAt: new Date().toISOString(),
    count: subscribers.length,
    subscribers,
  };
  const body = JSON.stringify(payload, null, 2);

  if (hasBlobStorage()) {
    await put(BLOB_PATH, body, {
      access: 'private',
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'application/json',
    });
    return;
  }

  await fs.mkdir(path.dirname(LOCAL_DATA_FILE), { recursive: true });
  await fs.writeFile(LOCAL_DATA_FILE, body, 'utf8');
}

export async function subscribeEmail({ email, name = '', source = 'homepage' }) {
  const cleanEmail = normalizeEmail(email);
  if (!cleanEmail) {
    const err = new Error('Unesite ispravnu email adresu.');
    err.statusCode = 400;
    throw err;
  }
  const cleanName = sanitizeName(name);
  const cleanSource = sanitizeSource(source);
  const storage = getStorageLabel();

  const list = await readSubscribers();
  const existingIdx = list.findIndex((item) => normalizeEmail(item?.email) === cleanEmail);

  if (existingIdx !== -1) {
    const existing = list[existingIdx];
    if (!existing.name && cleanName) {
      list[existingIdx] = { ...existing, name: cleanName };
      await writeSubscribers(list);
      return {
        ok: true,
        alreadySubscribed: true,
        subscriber: list[existingIdx],
        totalCount: list.length,
        storage,
      };
    }
    return {
      ok: true,
      alreadySubscribed: true,
      subscriber: existing,
      totalCount: list.length,
      storage,
    };
  }

  const entry = {
    email: cleanEmail,
    name: cleanName,
    source: cleanSource,
    subscribedAt: new Date().toISOString(),
  };
  const next = [entry, ...list];
  await writeSubscribers(next);

  return {
    ok: true,
    alreadySubscribed: false,
    subscriber: entry,
    totalCount: next.length,
    storage,
  };
}

export async function listSubscribers() {
  const list = await readSubscribers();
  return {
    ok: true,
    storage: getStorageLabel(),
    count: list.length,
    subscribers: list,
  };
}

export async function removeSubscriber(email) {
  const cleanEmail = normalizeEmail(email);
  if (!cleanEmail) {
    const err = new Error('Neispravna email adresa.');
    err.statusCode = 400;
    throw err;
  }
  const storage = getStorageLabel();
  const list = await readSubscribers();
  const next = list.filter((item) => normalizeEmail(item?.email) !== cleanEmail);
  const removed = next.length !== list.length;
  if (removed) {
    await writeSubscribers(next);
  }
  return {
    ok: true,
    removed,
    totalCount: next.length,
    storage,
  };
}

function escapeCsvCell(val) {
  let str = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function subscribersToCsv(subscribers = []) {
  const rows = [['email', 'ime', 'izvor', 'datum_prijave'].join(',')];
  for (const sub of subscribers) {
    rows.push(
      [
        escapeCsvCell(sub?.email || ''),
        escapeCsvCell(sub?.name || ''),
        escapeCsvCell(sub?.source || ''),
        escapeCsvCell(sub?.subscribedAt || ''),
      ].join(',')
    );
  }
  return `\uFEFF${rows.join('\r\n')}\r\n`;
}
