import {
  DeleteObjectsCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

export const RETENTION_DAYS = 15;
const RETENTION_MS = RETENTION_DAYS * 24 * 60 * 60 * 1000;

export interface UploadPhotoParams {
  key: string;
  body: Buffer;
  contentType: string;
}

export interface UploadResult {
  key: string;
  url: string;
  provider: 'supabase' | 'r2' | 'local';
  expiresAt: Date;
}

export interface StorageConfig {
  supabaseUrl?: string;
  supabaseServiceKey?: string;
  supabaseBucket?: string;
  endpoint?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  bucket?: string;
  publicBaseUrl?: string;
  localDir?: string;
  localPublicPrefix?: string;
}

/**
 * Storage client supporting Supabase Storage (primary cloud), Cloudflare R2,
 * and a safe local filesystem fallback when cloud credentials are not yet configured.
 */
export class CheezuStorageClient {
  private readonly supabaseUrl?: string;
  private readonly supabaseServiceKey?: string;
  private readonly supabaseBucket: string;
  private readonly s3: S3Client | null;
  private readonly bucket: string;
  private readonly publicBaseUrl?: string;
  private readonly localDir: string;
  private readonly localPublicPrefix: string;

  constructor(config: StorageConfig = {}) {
    this.supabaseUrl = (config.supabaseUrl ?? process.env.SUPABASE_URL)
      ?.replace(/\/+$/, '')
      .replace(/\/rest\/v1$/i, '');
    this.supabaseServiceKey =
      config.supabaseServiceKey ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
    this.supabaseBucket =
      config.supabaseBucket ?? process.env.SUPABASE_STORAGE_BUCKET ?? 'cheezu-assets';

    const endpoint = config.endpoint ?? process.env.R2_ENDPOINT;
    const accessKeyId = config.accessKeyId ?? process.env.R2_ACCESS_KEY_ID;
    const secretAccessKey = config.secretAccessKey ?? process.env.R2_SECRET_ACCESS_KEY;
    this.bucket = config.bucket ?? process.env.R2_BUCKET_NAME ?? 'cheezu-assets';
    this.publicBaseUrl = config.publicBaseUrl ?? process.env.R2_PUBLIC_URL;
    this.localDir =
      config.localDir ?? path.resolve(process.cwd(), '.cheezu-storage');
    this.localPublicPrefix =
      config.localPublicPrefix ?? 'http://localhost:4000/api/v1/storage/local';

    if (endpoint && accessKeyId && secretAccessKey) {
      this.s3 = new S3Client({
        region: 'auto',
        endpoint,
        credentials: { accessKeyId, secretAccessKey },
      });
    } else {
      this.s3 = null;
    }
  }

  get isSupabaseConfigured(): boolean {
    return Boolean(this.supabaseUrl && this.supabaseServiceKey);
  }

  get isR2Configured(): boolean {
    return this.s3 !== null;
  }

  get storageProvider(): 'supabase' | 'r2' | 'local' {
    if (this.isSupabaseConfigured) return 'supabase';
    if (this.isR2Configured) return 'r2';
    return 'local';
  }

  /** Uploads a buffer to Supabase Storage, Cloudflare R2, or local fallback. */
  async uploadBuffer({ key, body, contentType }: UploadPhotoParams): Promise<UploadResult> {
    const expiresAt = new Date(Date.now() + RETENTION_MS);
    const safeKey = key.replace(/^\/+/, '').replace(/\.\./g, '');

    if (this.supabaseUrl && this.supabaseServiceKey) {
      const uploadUrl = `${this.supabaseUrl}/storage/v1/object/${encodeURIComponent(this.supabaseBucket)}/${safeKey}`;
      const res = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.supabaseServiceKey}`,
          apikey: this.supabaseServiceKey,
          'Content-Type': contentType,
          'x-upsert': 'true',
          'cache-control': '31536000',
        },
        body: new Uint8Array(body),
      });

      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`Supabase Storage upload failed (${res.status}): ${errBody}`);
      }

      const publicUrl = `${this.supabaseUrl}/storage/v1/object/public/${encodeURIComponent(this.supabaseBucket)}/${safeKey}`;
      return { key: safeKey, url: publicUrl, provider: 'supabase', expiresAt };
    }

    if (this.s3) {
      await this.s3.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: safeKey,
          Body: body,
          ContentType: contentType,
          Expires: expiresAt,
          Metadata: {
            'cheezu-retention-days': String(RETENTION_DAYS),
          },
        })
      );

      const url = this.publicBaseUrl
        ? `${this.publicBaseUrl.replace(/\/+$/, '')}/${safeKey}`
        : await getSignedUrl(
            this.s3,
            new GetObjectCommand({ Bucket: this.bucket, Key: safeKey }),
            { expiresIn: 60 * 60 * 24 * 7 }
          );

      return { key: safeKey, url, provider: 'r2', expiresAt };
    }

    // Local development fallback
    const destPath = path.join(this.localDir, safeKey);
    await mkdir(path.dirname(destPath), { recursive: true });
    await writeFile(destPath, body);

    return {
      key: safeKey,
      url: `${this.localPublicPrefix}/${encodeURIComponent(safeKey)}`,
      provider: 'local',
      expiresAt,
    };
  }

  /** Reads a file from local fallback storage (used by the dev storage route). */
  async readLocalFile(key: string): Promise<Buffer | null> {
    const safeKey = decodeURIComponent(key).replace(/^\/+/, '').replace(/\.\./g, '');
    const fullPath = path.resolve(this.localDir, safeKey);
    if (!fullPath.startsWith(path.resolve(this.localDir))) {
      return null;
    }
    try {
      return await readFile(fullPath);
    } catch {
      return null;
    }
  }

  /** Extracts an internal object key (e.g. sessions/...) from a stored URL. */
  extractKeyFromUrl(url: string): string | null {
    const supabaseMarker = `/storage/v1/object/public/${encodeURIComponent(this.supabaseBucket)}/`;
    const idxSupa = url.indexOf(supabaseMarker);
    if (idxSupa !== -1) {
      return decodeURIComponent(url.slice(idxSupa + supabaseMarker.length));
    }
    const localMarker = '/api/v1/storage/local/';
    const idxLocal = url.indexOf(localMarker);
    if (idxLocal !== -1) {
      return decodeURIComponent(url.slice(idxLocal + localMarker.length));
    }
    if (this.publicBaseUrl && url.startsWith(this.publicBaseUrl)) {
      return url.slice(this.publicBaseUrl.replace(/\/+$/, '').length + 1);
    }
    return null;
  }

  /** Deletes expired objects from Supabase Storage, Cloudflare R2, or local fallback. */
  async deleteKeys(keys: string[]): Promise<number> {
    const cleanKeys = Array.from(
      new Set(keys.map((k) => k.replace(/^\/+/, '').replace(/\.\./g, '')).filter(Boolean))
    );
    if (cleanKeys.length === 0) return 0;

    if (this.supabaseUrl && this.supabaseServiceKey) {
      const endpoint = `${this.supabaseUrl}/storage/v1/object/${encodeURIComponent(this.supabaseBucket)}`;
      const res = await fetch(endpoint, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${this.supabaseServiceKey}`,
          apikey: this.supabaseServiceKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ prefixes: cleanKeys }),
      });
      if (!res.ok) return 0;
      return cleanKeys.length;
    }

    if (this.s3) {
      await this.s3.send(
        new DeleteObjectsCommand({
          Bucket: this.bucket,
          Delete: { Objects: cleanKeys.map((Key) => ({ Key })) },
        })
      );
      return cleanKeys.length;
    }

    let removed = 0;
    for (const key of cleanKeys) {
      const fullPath = path.resolve(this.localDir, key);
      if (!fullPath.startsWith(path.resolve(this.localDir))) continue;
      try {
        await unlink(fullPath);
        removed += 1;
      } catch {
        // Ignore missing file
      }
    }
    return removed;
  }
}

/** Decodes a browser base64 data URL (e.g. image/png;base64,...) into a Buffer. */
export function parseImageDataUrl(dataUrl: string): {
  buffer: Buffer;
  contentType: string;
  extension: string;
} {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl);
  if (!match) {
    throw new Error('Invalid base64 image data URL');
  }
  const contentType = match[1];
  const extension = contentType.includes('svg')
    ? 'svg'
    : contentType.includes('webp')
      ? 'webp'
      : contentType.includes('png')
        ? 'png'
        : 'jpg';
  return {
    buffer: Buffer.from(match[2], 'base64'),
    contentType,
    extension,
  };
}
