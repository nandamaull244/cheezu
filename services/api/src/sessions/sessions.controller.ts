import { Body, Controller, Get, Headers, Param, Patch, Post, Put, Req } from '@nestjs/common';
import type { Request } from 'express';
import {
  SessionsService,
  type CreateSessionInput,
  type UploadSessionPhotoInput,
} from './sessions.service';

@Controller('api/v1/sessions')
export class SessionsController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Post()
  create(@Body() body: CreateSessionInput, @Req() req: Request) {
    const ua = req.headers['user-agent'];
    return this.sessionsService.create({
      ...(body ?? {}),
      userAgent: typeof ua === 'string' ? ua : undefined,
    });
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.sessionsService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body()
    body: {
      layoutType?: string;
      frameId?: string;
      status?: 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
    }
  ) {
    return this.sessionsService.updateSession(id, body ?? {});
  }

  @Put(':id/ar-video')
  uploadArVideo(
    @Param('id') id: string,
    @Body() body: unknown,
    @Headers('content-type') contentType?: string
  ) {
    return this.sessionsService.uploadArVideo(id, body, contentType);
  }

  @Put(':id/ar-target')
  uploadArTarget(@Param('id') id: string, @Body() body: unknown) {
    return this.sessionsService.uploadArTarget(id, body);
  }

  @Post(':id/photos')
  uploadPhoto(@Param('id') id: string, @Body() body: UploadSessionPhotoInput) {
    return this.sessionsService.uploadPhoto(id, body);
  }
}
