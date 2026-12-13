import { Injectable } from '@nestjs/common';
import { CheezuStorageClient, parseImageDataUrl, type UploadResult } from '@cheezu/storage';

@Injectable()
export class StorageService {
  private readonly client: CheezuStorageClient;

  constructor() {
    const port = process.env.PORT ?? '4000';
    this.client = new CheezuStorageClient({
      localPublicPrefix: `http://localhost:${port}/api/v1/storage/local`,
    });
  }

  get isSupabaseConfigured(): boolean {
    return this.client.isSupabaseConfigured;
  }

  get isR2Configured(): boolean {
    return this.client.isR2Configured;
  }

  get storageProvider(): 'supabase' | 'r2' | 'local' {
    return this.client.storageProvider;
  }

  async uploadDataUrl(keyPrefix: string, dataUrl: string): Promise<UploadResult> {
    const { buffer, contentType, extension } = parseImageDataUrl(dataUrl);
    const key = `${keyPrefix}.${extension}`;
    return this.client.uploadBuffer({ key, body: buffer, contentType });
  }

  async readLocalFile(key: string): Promise<Buffer | null> {
    return this.client.readLocalFile(key);
  }

  extractKeyFromUrl(url: string): string | null {
    return this.client.extractKeyFromUrl(url);
  }

  async deleteKeys(keys: string[]): Promise<number> {
    return this.client.deleteKeys(keys);
  }
}
