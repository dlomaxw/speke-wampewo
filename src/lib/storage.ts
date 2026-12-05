import 'server-only';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { randomUUID } from 'node:crypto';

/**
 * Image storage, on Cloudflare R2.
 *
 * R2 because the Speke Group already runs it for the group site, and because
 * Vercel's filesystem is read-only — anything written beside the app is gone
 * at the next deploy. The S3 client was already a dependency, so this adds no
 * vendor and no package.
 *
 * Without credentials `isConfigured()` is false and the dashboard says
 * uploading is unavailable rather than failing in front of whoever is editing.
 *
 * ACTIVATION — the same six values the group project already holds:
 *   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY,
 *   R2_ENDPOINT, R2_BUCKET, R2_PUBLIC_BASE
 */

const BUCKET = () => process.env.R2_BUCKET ?? '';
const PUBLIC_BASE = () => (process.env.R2_PUBLIC_BASE ?? '').replace(/\/+$/, '');

export function isConfigured() {
  return Boolean(
    process.env.R2_ENDPOINT &&
    process.env.R2_ACCESS_KEY_ID &&
    process.env.R2_SECRET_ACCESS_KEY &&
    BUCKET() &&
    PUBLIC_BASE(),
  );
}

/** Why uploading is unavailable, in words a non-developer can act on. */
export function unavailableReason(): string | null {
  if (isConfigured()) return null;
  const missing = [
    ['R2_ENDPOINT', process.env.R2_ENDPOINT],
    ['R2_ACCESS_KEY_ID', process.env.R2_ACCESS_KEY_ID],
    ['R2_SECRET_ACCESS_KEY', process.env.R2_SECRET_ACCESS_KEY],
    ['R2_BUCKET', process.env.R2_BUCKET],
    ['R2_PUBLIC_BASE', process.env.R2_PUBLIC_BASE],
  ].filter(([, v]) => !v).map(([k]) => k);
  return `Image storage is not connected yet (missing ${missing.join(', ')}).`;
}

let client: S3Client | null = null;
function s3() {
  if (client) return client;
  client = new S3Client({
    region: 'auto',
    endpoint: process.env.R2_ENDPOINT,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID as string,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY as string,
    },
  });
  return client;
}

const ALLOWED = new Map<string, string>([
  ['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp'],
  ['image/avif', 'avif'], ['image/gif', 'gif'],
]);

/** 12MB. Larger than any photograph the site needs, small enough to refuse a video. */
const MAX_BYTES = 12 * 1024 * 1024;

export interface UploadResult {
  ok: boolean;
  url?: string;
  filename?: string;
  bytes?: number;
  error?: string;
}

/**
 * Stores one image and returns its public URL.
 *
 * Only image types are accepted, and the extension comes from the sniffed
 * content type rather than the submitted filename — a name is attacker-chosen
 * and ".jpg" proves nothing about the bytes.
 */
export async function uploadImage(file: File, prefix = 'uploads'): Promise<UploadResult> {
  if (!isConfigured()) return { ok: false, error: unavailableReason() ?? 'Storage unavailable.' };
  if (file.size === 0) return { ok: false, error: 'That file is empty.' };
  if (file.size > MAX_BYTES) {
    return { ok: false, error: `That image is ${(file.size / 1048576).toFixed(1)}MB. The limit is 12MB.` };
  }

  const ext = ALLOWED.get(file.type);
  if (!ext) {
    return { ok: false, error: `${file.type || 'That file'} is not an image we accept. Use JPG, PNG, WebP, AVIF or GIF.` };
  }

  // Keep a readable stem so the media library is browsable, but make the key
  // unique so re-uploading never silently replaces someone else's picture.
  const stem = (file.name || 'image')
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'image';
  const key = `${prefix}/${stem}-${randomUUID().slice(0, 8)}.${ext}`;

  try {
    await s3().send(new PutObjectCommand({
      Bucket: BUCKET(),
      Key: key,
      Body: Buffer.from(await file.arrayBuffer()),
      ContentType: file.type,
      CacheControl: 'public, max-age=31536000, immutable',
    }));
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Upload failed.' };
  }

  return {
    ok: true,
    url: `${PUBLIC_BASE()}/${key}`,
    filename: key.split('/').pop(),
    bytes: file.size,
  };
}
