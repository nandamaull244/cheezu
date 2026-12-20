import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { AdminGuard } from '../auth/admin-auth.guard';
import type { MemoryLandingConfig, MemoryPricingConfig } from '../common/memory-store';
import {
  CmsService,
  type CreateBackgroundInput,
  type CreateStickerInput,
  type CreateTestimonialInput,
} from './cms.service';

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

  @Get('backgrounds')
  listBackgrounds() {
    return this.cmsService.listBackgrounds();
  }

  @UseGuards(AdminGuard)
  @Post('backgrounds')
  createBackground(@Body() body: CreateBackgroundInput) {
    return this.cmsService.createBackground(body);
  }

  @UseGuards(AdminGuard)
  @Delete('backgrounds/:id')
  deleteBackground(@Param('id') id: string) {
    return this.cmsService.deleteBackground(id);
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

  @Get('pricing')
  getPricingConfig() {
    return this.cmsService.getPricingConfig();
  }

  @UseGuards(AdminGuard)
  @Patch('pricing')
  updatePricingConfig(@Body() body: Partial<MemoryPricingConfig>) {
    return this.cmsService.updatePricingConfig(body);
  }

  @Get('testimonials')
  listTestimonials() {
    return this.cmsService.listTestimonials(false);
  }

  @UseGuards(AdminGuard)
  @Get('testimonials/admin')
  listAllTestimonialsAdmin() {
    return this.cmsService.listTestimonials(true);
  }

  @UseGuards(AdminGuard)
  @Post('testimonials')
  createTestimonial(@Body() body: CreateTestimonialInput) {
    return this.cmsService.createTestimonial(body);
  }

  @UseGuards(AdminGuard)
  @Patch('testimonials/:id')
  updateTestimonial(
    @Param('id') id: string,
    @Body() body: Partial<CreateTestimonialInput>
  ) {
    return this.cmsService.updateTestimonial(id, body);
  }

  @UseGuards(AdminGuard)
  @Delete('testimonials/:id')
  deleteTestimonial(@Param('id') id: string) {
    return this.cmsService.deleteTestimonial(id);
  }
}
