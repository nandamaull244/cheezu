import { Injectable } from '@nestjs/common';
import { CheezuStorageClient, parseImageDataUrl, type UploadResult } from '@cheezu/storage';

@Injectable()
export class StorageService {
  private readonly client: CheezuStorageClient;

  constructor() {
    this.client = new CheezuStorageClient({
      localPublicPrefix: '/api/v1/storage/local',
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

  async uploadBuffer(key: string, body: Buffer, contentType: string): Promise<UploadResult> {
    return this.client.uploadBuffer({ key, body, contentType });
  }

  async readLocalFile(key: string): Promise<Buffer | null> {
    return this.client.readLocalFile(key);
  }

  extractKeyFromUrl(url: string): string | null {
    return this.client.extractKeyFromUrl(url);
  }

  async listObjects() {
    return this.client.listObjects();
  }

  async readText(key: string): Promise<string | null> {
    return this.client.readText(key);
  }

  async writeText(key: string, text: string, contentType = 'application/json') {
    return this.client.uploadBuffer({
      key,
      body: Buffer.from(text, 'utf8'),
      contentType,
    });
  }

  async deleteKeys(keys: string[]): Promise<number> {
    return this.client.deleteKeys(keys);
  }
}
