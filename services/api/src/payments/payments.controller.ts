import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import {
  PaymentsService,
  type CreateQrisChargeInput,
  type MidtransWebhookPayload,
} from './payments.service';

@Controller('api/v1/payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('qris')
  createQris(@Body() body: CreateQrisChargeInput) {
    return this.paymentsService.createQrisCharge(body);
  }

  @Post('promo/qris')
  createPromoQris() {
    return this.paymentsService.createPromoBundleQris();
  }

  @Post('promo/:orderId/demo-confirm')
  confirmDemoPromo(@Param('orderId') orderId: string) {
    return this.paymentsService.confirmDemoPromoPayment(orderId);
  }

  @Get('promo/:orderId/status')
  getPromoStatus(@Param('orderId') orderId: string) {
    return this.paymentsService.getPromoOrderStatus(orderId);
  }

  @Get(':orderId/status')
  getStatus(@Param('orderId') orderId: string) {
    return this.paymentsService.getStatus(orderId);
  }

  @Post(':orderId/demo-confirm')
  confirmDemo(@Param('orderId') orderId: string) {
    return this.paymentsService.confirmDemoPayment(orderId);
  }

  @Post('midtrans/webhook')
  webhook(@Body() payload: MidtransWebhookPayload) {
    return this.paymentsService.handleMidtransWebhook(payload);
  }
}
