import { Controller, Get, NotFoundException, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import { StorageService } from './storage.service';

@Controller('api/v1/storage')
export class StorageController {
  constructor(private readonly storage: StorageService) {}

  @Get('local/:key')
  async getLocalFile(@Param('key') key: string, @Res() res: Response) {
    const file = await this.storage.readLocalFile(key);
    if (!file) {
      throw new NotFoundException('File not found');
    }
    const lower = key.toLowerCase();
    const mime = lower.endsWith('.png')
      ? 'image/png'
      : lower.endsWith('.svg')
        ? 'image/svg+xml'
        : lower.endsWith('.webp')
          ? 'image/webp'
          : 'image/jpeg';
    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(file);
  }
}
