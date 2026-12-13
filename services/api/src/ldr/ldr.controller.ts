import { Body, Controller, Get, Param, Post } from '@nestjs/common';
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
}
