import { Controller, Get, NotFoundException, Param, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { StorageService } from './storage.service';

@Controller('api/v1/storage')
export class StorageController {
  constructor(private readonly storage: StorageService) {}

  @Get('local/:key')
  async getLocalFile(@Param('key') key: string, @Req() req: Request, @Res() res: Response) {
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
          : lower.endsWith('.mp4')
            ? 'video/mp4'
            : lower.endsWith('.webm')
              ? 'video/webm'
              : lower.endsWith('.mov')
                ? 'video/quicktime'
                : 'image/jpeg';
    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Accept-Ranges', 'bytes');
    // Safari/iOS refuses to play video unless the server answers Range requests with 206
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
    if (range && (range[1] || range[2])) {
      const start = range[1] ? Number(range[1]) : Math.max(file.length - Number(range[2]), 0);
      const end = range[1] && range[2] ? Math.min(Number(range[2]), file.length - 1) : file.length - 1;
      if (start > end || start >= file.length) {
        res.status(416).setHeader('Content-Range', `bytes */${file.length}`).end();
        return;
      }
      res.status(206).setHeader('Content-Range', `bytes ${start}-${end}/${file.length}`);
      res.send(file.subarray(start, end + 1));
      return;
    }
    res.send(file);
  }
}
