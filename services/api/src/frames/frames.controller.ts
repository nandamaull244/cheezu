import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AdminGuard } from '../auth/admin-auth.guard';
import type { MemoryFrame } from '../common/memory-store';
import { FramesService, type CreateFrameInput } from './frames.service';

@Controller('api/v1/frames')
export class FramesController {
  constructor(private readonly framesService: FramesService) {}

  @Get()
  findAll(@Query('category') category?: string, @Query('landing') landing?: string) {
    return this.framesService.findAll(category, landing === 'true');
  }

  @UseGuards(AdminGuard)
  @Post()
  create(@Body() body: CreateFrameInput) {
    return this.framesService.create(body);
  }

  @UseGuards(AdminGuard)
  @Patch(':id')
  update(@Param('id') id: string, @Body() body: Partial<MemoryFrame>) {
    return this.framesService.update(id, body);
  }

  @UseGuards(AdminGuard)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.framesService.remove(id);
  }
}
