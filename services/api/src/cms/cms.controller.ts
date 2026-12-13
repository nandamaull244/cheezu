import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { AdminGuard } from '../auth/admin-auth.guard';
import type { MemoryLandingConfig } from '../common/memory-store';
import { CmsService, type CreateStickerInput } from './cms.service';

@Controller('api/v1/cms')
export class CmsController {
  constructor(private readonly cmsService: CmsService) {}

  @Get('stickers')
  listStickers() {
    return this.cmsService.listStickers();
  }

  @UseGuards(AdminGuard)
  @Post('stickers')
  createSticker(@Body() body: CreateStickerInput) {
    return this.cmsService.createSticker(body);
  }

  @UseGuards(AdminGuard)
  @Delete('stickers/:id')
  deleteSticker(@Param('id') id: string) {
    return this.cmsService.deleteSticker(id);
  }

  @Get('landing')
  getLandingConfig() {
    return this.cmsService.getLandingConfig();
  }

  @UseGuards(AdminGuard)
  @Patch('landing')
  updateLandingConfig(@Body() body: Partial<Omit<MemoryLandingConfig, 'id'>>) {
    return this.cmsService.updateLandingConfig(body);
  }
}
