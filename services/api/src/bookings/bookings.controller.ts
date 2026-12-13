import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AdminGuard } from '../auth/admin-auth.guard';
import { CmsService, type CreateBookingInput } from '../cms/cms.service';
import type { BookingStatus } from '../common/memory-store';
import { PaymentsService } from '../payments/payments.service';

@Controller('api/v1/bookings')
export class BookingsController {
  constructor(
    private readonly cmsService: CmsService,
    private readonly paymentsService: PaymentsService
  ) {}

  @Post()
  async create(@Body() body: CreateBookingInput) {
    const [booking, pricing] = await Promise.all([
      this.cmsService.createBooking(body),
      this.cmsService.getPricingConfig(),
    ]);
    return {
      booking,
      adminWhatsapp: pricing.adminWhatsapp ?? '6281234567890',
    };
  }

  @UseGuards(AdminGuard)
  @Get('admin/list')
  listAll() {
    return this.cmsService.listBookings();
  }

  @UseGuards(AdminGuard)
  @Patch('admin/:code')
  updateByAdmin(
    @Param('code') code: string,
    @Body() body: { status?: BookingStatus; adminNotes?: string }
  ) {
    return this.cmsService.updateBooking(code, {
      status: body.status,
      adminNotes: body.adminNotes,
    });
  }

  @UseGuards(AdminGuard)
  @Delete('admin/:code')
  deleteByAdmin(@Param('code') code: string) {
    return this.cmsService.deleteBooking(code);
  }

  @Get(':code')
  async getOne(@Param('code') code: string) {
    const [booking, pricing] = await Promise.all([
      this.cmsService.getBookingByCode(code),
      this.cmsService.getPricingConfig(),
    ]);
    return {
      booking,
      adminWhatsapp: pricing.adminWhatsapp ?? '6281234567890',
    };
  }

  @Post(':code/qris')
  createDpQris(@Param('code') code: string) {
    return this.paymentsService.createBookingDpQris(code);
  }

  @Post(':code/demo-confirm')
  confirmDemoDp(@Param('code') code: string) {
    return this.paymentsService.confirmDemoBookingDp(code);
  }
}
