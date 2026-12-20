import { Body, Controller, Get, Param, Post, Query, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { LdrService } from './ldr.service';

@Controller('api/v1/ldr')
export class LdrController {
  constructor(private readonly ldrService: LdrService) {}

  @Post('rooms')
  createRoom(@Body() body: { hostLabel?: string }) {
    return this.ldrService.createRoom(body?.hostLabel);
  }

  @Get('rooms/:code')
  getRoom(@Param('code') code: string) {
    return this.ldrService.getRoom(code);
  }

  @Post('rooms/:code/join')
  joinRoom(@Param('code') code: string, @Body() body: { guestLabel?: string }) {
    return this.ldrService.joinRoom(code, body?.guestLabel ?? 'Teman');
  }

  @Get('rooms/:code/events')
  streamEvents(
    @Param('code') code: string,
    @Query('peerId') peerId: string,
    @Req() req: Request,
    @Res() res: Response
  ) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const safePeerId = peerId?.trim() || `peer-${Date.now()}`;
    const unsubscribe = this.ldrService.subscribe(code, safePeerId, res);

    req.on('close', () => {
      unsubscribe();
      if (!res.writableEnded) {
        res.end();
      }
    });
  }

  @Post('rooms/:code/signal')
  relaySignal(
    @Param('code') code: string,
    @Body() body: { peerId?: string; event?: Record<string, unknown> }
  ) {
    const senderPeerId = body?.peerId?.trim() || 'unknown';
    return this.ldrService.broadcastSignal(code, senderPeerId, body?.event ?? {});
  }
}
