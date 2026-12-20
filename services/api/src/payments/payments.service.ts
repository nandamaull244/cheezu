import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { CmsService } from '../cms/cms.service';
import { memoryStore } from '../common/memory-store';
import { FramesService } from '../frames/frames.service';
import { PrismaService } from '../prisma/prisma.service';

export interface CreateQrisChargeInput {
  sessionId: string;
  purpose:
    | 'FRAME_PREMIUM'
    | 'WATERMARK_REMOVAL'
    | 'AR_LIVE_PHOTO'
    | 'KIOSK_SESSION'
    | 'EXTRA_PRINT';
  frameId?: string;
}

export interface MidtransWebhookPayload {
  order_id: string;
  status_code: string;
  gross_amount: string;
  signature_key: string;
  transaction_status: string;
}

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly framesService: FramesService,
    private readonly cmsService: CmsService
  ) {}

  private async resolveAmount(
    purpose: CreateQrisChargeInput['purpose'],
    frameId?: string
  ): Promise<number> {
    if (purpose !== 'FRAME_PREMIUM') {
      const pricing = await this.cmsService.getPricingConfig();
      if (purpose === 'WATERMARK_REMOVAL') return pricing.watermarkRemovalPrice;
      if (purpose === 'AR_LIVE_PHOTO') return pricing.arLivePhotoPrice;
      if (purpose === 'KIOSK_SESSION') return pricing.kioskSessionPrice;
      return pricing.extraPrintPrice;
    }
    if (!frameId) {
      throw new BadRequestException('frameId is required for FRAME_PREMIUM');
    }
    const frame = await this.framesService.findById(frameId);
    if (!frame || !frame.isPremium || frame.price <= 0) {
      throw new BadRequestException('Selected frame does not require payment');
    }
    return frame.price;
  }

  private async requestMidtransQris(orderId: string, amount: number) {
    const serverKey = process.env.MIDTRANS_SERVER_KEY;
    if (!serverKey) {
      return {
        mode: 'demo' as const,
        qrisPayload: `CHEEZU-DEMO-QRIS:${orderId}:${amount}`,
        qrisImageUrl: null,
      };
    }

    const baseUrl =
      process.env.MIDTRANS_IS_PRODUCTION === 'true'
        ? 'https://api.midtrans.com'
        : 'https://api.sandbox.midtrans.com';

    const authHeader = Buffer.from(`${serverKey}:`).toString('base64');
    const res = await fetch(`${baseUrl}/v2/charge`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        payment_type: 'qris',
        transaction_details: {
          order_id: orderId,
          gross_amount: amount,
        },
        qris: {
          acquirer: 'gopay',
        },
      }),
    });

    const data = (await res.json()) as {
      status_code?: string;
      status_message?: string;
      qr_string?: string;
      actions?: { name: string; url: string }[];
    };

    if (!res.ok) {
      this.logger.error(`Midtrans charge failed: ${JSON.stringify(data)}`);
      throw new BadRequestException(data.status_message ?? 'Midtrans charge error');
    }

    const qrAction = data.actions?.find((a) => a.name === 'generate-qr-code');
    return {
      mode: 'midtrans' as const,
      qrisPayload: data.qr_string ?? null,
      qrisImageUrl: qrAction?.url ?? null,
    };
  }

  async createQrisCharge(input: CreateQrisChargeInput) {
    if (!input.sessionId) {
      throw new BadRequestException('sessionId is required');
    }
    const amount = await this.resolveAmount(input.purpose, input.frameId);
    if (input.purpose === 'AR_LIVE_PHOTO') {
      const arVideoUrl = this.prisma.isConnected
        ? (
            await this.prisma.client.session.findUnique({
              where: { id: input.sessionId },
              select: { arVideoUrl: true },
            })
          )?.arVideoUrl
        : memoryStore.sessions.get(input.sessionId)?.arVideoUrl;
      if (!arVideoUrl) {
        throw new BadRequestException('Unggah video AR dulu sebelum membayar');
      }
    }
    const orderId = `CHZ-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    const charge = await this.requestMidtransQris(orderId, amount);

    if (this.prisma.isConnected) {
      const tx = await this.prisma.client.transaction.create({
        data: {
          sessionId: input.sessionId,
          orderId,
          amount,
          purpose: input.purpose,
          paymentStatus: 'PENDING',
          qrisPayload: charge.qrisPayload,
          qrisImageUrl: charge.qrisImageUrl,
        },
      });
      return { ...tx, mode: charge.mode };
    }

    const tx = {
      id: randomUUID(),
      sessionId: input.sessionId,
      orderId,
      amount,
      purpose: input.purpose,
      paymentStatus: 'PENDING' as const,
      qrisPayload: charge.qrisPayload,
      qrisImageUrl: charge.qrisImageUrl,
      paidAt: null,
      createdAt: new Date().toISOString(),
    };
    memoryStore.transactions.set(orderId, tx);
    return { ...tx, mode: charge.mode };
  }

  async getStatus(orderId: string) {
    if (this.prisma.isConnected) {
      const tx = await this.prisma.client.transaction.findUnique({ where: { orderId } });
      if (!tx) throw new NotFoundException('Transaction not found');
      return tx;
    }

    const tx = memoryStore.transactions.get(orderId);
    if (!tx) throw new NotFoundException('Transaction not found');
    return tx;
  }

  private async markSettled(orderId: string) {
    if (this.prisma.isConnected) {
      const tx = await this.prisma.client.transaction.update({
        where: { orderId },
        data: { paymentStatus: 'SETTLEMENT', paidAt: new Date() },
      });
      if (tx.purpose === 'WATERMARK_REMOVAL' || tx.purpose === 'FRAME_PREMIUM') {
        await this.prisma.client.session.update({
          where: { id: tx.sessionId },
          data: { watermarkFree: true },
        });
        await this.prisma.client.photoAsset.updateMany({
          where: { sessionId: tx.sessionId },
          data: { hasWatermark: false },
        });
      }
      if (tx.purpose === 'AR_LIVE_PHOTO') {
        await this.prisma.client.session.update({
          where: { id: tx.sessionId },
          data: { arEnabled: true },
        });
      }
      return tx;
    }

    const tx = memoryStore.transactions.get(orderId);
    if (!tx) throw new NotFoundException('Transaction not found');
    tx.paymentStatus = 'SETTLEMENT';
    tx.paidAt = new Date().toISOString();
    const session = memoryStore.sessions.get(tx.sessionId);
    if (session && (tx.purpose === 'WATERMARK_REMOVAL' || tx.purpose === 'FRAME_PREMIUM')) {
      session.watermarkFree = true;
      session.photoAssets.forEach((asset) => {
        asset.hasWatermark = false;
      });
    }
    if (session && tx.purpose === 'AR_LIVE_PHOTO') session.arEnabled = true;
    return tx;
  }

  /** Demo confirmation endpoint enabled only outside strict production mode. */
  async confirmDemoPayment(orderId: string) {
    const demoAllowed =
      process.env.NODE_ENV !== 'production' || process.env.ENABLE_DEMO_PAYMENT === 'true';
    if (!demoAllowed) {
      throw new ForbiddenException('Demo payment confirmation is disabled in production');
    }
    return this.markSettled(orderId);
  }

  async createPromoBundleQris() {
    const landing = await this.cmsService.getLandingConfig();
    const frameIds = Array.isArray(landing.promoFrameIds) ? landing.promoFrameIds : [];
    const amount = Math.max(0, Math.round(Number(landing.promoPrice ?? 0)));
    if (amount <= 0) {
      return {
        orderId: `CHZ-PROMO-FREE-${Date.now().toString(36).toUpperCase()}`,
        amount: 0,
        frameIds,
        paymentStatus: 'SETTLEMENT' as const,
        qrisPayload: null,
        qrisImageUrl: null,
        mode: 'demo' as const,
        free: true,
      };
    }

    const orderId = `CHZ-PROMO-${Date.now().toString(36).slice(-5).toUpperCase()}-${Math.random()
      .toString(36)
      .slice(2, 5)
      .toUpperCase()}`;
    const charge = await this.requestMidtransQris(orderId, amount);
    const order = {
      orderId,
      amount,
      frameIds,
      paymentStatus: 'PENDING' as const,
      qrisPayload: charge.qrisPayload,
      qrisImageUrl: charge.qrisImageUrl,
      mode: charge.mode,
      paidAt: null,
      createdAt: new Date().toISOString(),
    };
    memoryStore.promoOrders.set(orderId, order);
    return { ...order, free: false };
  }

  getPromoOrderStatus(orderId: string) {
    const order = memoryStore.promoOrders.get(orderId);
    if (!order) throw new NotFoundException('Promo order not found');
    return order;
  }

  confirmDemoPromoPayment(orderId: string) {
    const demoAllowed =
      process.env.NODE_ENV !== 'production' || process.env.ENABLE_DEMO_PAYMENT === 'true';
    if (!demoAllowed) {
      throw new ForbiddenException('Demo payment confirmation is disabled in production');
    }
    const order = memoryStore.promoOrders.get(orderId);
    if (!order) throw new NotFoundException('Promo order not found');
    order.paymentStatus = 'SETTLEMENT';
    order.paidAt = new Date().toISOString();
    return order;
  }

  async createBookingDpQris(bookingCode: string) {
    const booking = await this.cmsService.getBookingByCode(bookingCode);
    if (booking.dpStatus === 'SETTLEMENT') {
      return { booking, mode: booking.dpMode ?? ('demo' as const) };
    }
    const orderId = `CHZ-BK-${booking.code}-${Date.now().toString(36).slice(-4).toUpperCase()}`;
    const charge = await this.requestMidtransQris(orderId, booking.dpAmount);
    const updated = await this.cmsService.updateBooking(booking.code, {
      dpOrderId: orderId,
      dpStatus: 'PENDING',
      dpQrisPayload: charge.qrisPayload,
      dpQrisImageUrl: charge.qrisImageUrl,
      dpMode: charge.mode,
    });
    return { booking: updated, mode: charge.mode };
  }

  async confirmDemoBookingDp(bookingCode: string) {
    const demoAllowed =
      process.env.NODE_ENV !== 'production' || process.env.ENABLE_DEMO_PAYMENT === 'true';
    if (!demoAllowed) {
      throw new ForbiddenException('Demo payment confirmation is disabled in production');
    }
    const booking = await this.cmsService.getBookingByCode(bookingCode);
    return this.cmsService.updateBooking(booking.code, {
      dpStatus: 'SETTLEMENT',
      dpPaidAt: new Date().toISOString(),
      status: booking.status === 'BARU' || booking.status === 'DIKONFIRMASI' ? 'DP_LUNAS' : booking.status,
    });
  }

  /** Handles Midtrans HTTP notification webhook with SHA-512 signature verification. */
  async handleMidtransWebhook(payload: MidtransWebhookPayload) {
    const serverKey = process.env.MIDTRANS_SERVER_KEY;
    if (!serverKey) {
      throw new UnauthorizedException('MIDTRANS_SERVER_KEY is not configured');
    }

    const expectedSignature = createHash('sha512')
      .update(`${payload.order_id}${payload.status_code}${payload.gross_amount}${serverKey}`)
      .digest('hex');

    if (expectedSignature !== payload.signature_key) {
      throw new UnauthorizedException('Invalid Midtrans signature');
    }

    const status = payload.transaction_status;
    if (payload.order_id.startsWith('CHZ-PROMO-')) {
      const promoOrder = memoryStore.promoOrders.get(payload.order_id);
      if (!promoOrder) throw new NotFoundException('Promo order not found');
      if (status === 'settlement' || status === 'capture') {
        promoOrder.paymentStatus = 'SETTLEMENT';
        promoOrder.paidAt = new Date().toISOString();
      } else if (status === 'expire') {
        promoOrder.paymentStatus = 'EXPIRED';
      } else if (status === 'cancel' || status === 'deny') {
        promoOrder.paymentStatus = 'CANCELLED';
      }
      return promoOrder;
    }

    if (payload.order_id.startsWith('CHZ-BK-')) {
      if (status === 'settlement' || status === 'capture') {
        const settled = await this.cmsService.settleBookingByOrderId(payload.order_id);
        if (!settled) throw new NotFoundException('Booking order not found');
        return settled;
      }
      return { orderId: payload.order_id, status };
    }

    if (status === 'settlement' || status === 'capture') {
      return this.markSettled(payload.order_id);
    }

    const mapped =
      status === 'expire'
        ? ('EXPIRED' as const)
        : status === 'cancel' || status === 'deny'
          ? ('CANCELLED' as const)
          : ('PENDING' as const);

    if (this.prisma.isConnected) {
      return this.prisma.client.transaction.update({
        where: { orderId: payload.order_id },
        data: { paymentStatus: mapped },
      });
    }

    const tx = memoryStore.transactions.get(payload.order_id);
    if (!tx) throw new NotFoundException('Transaction not found');
    tx.paymentStatus = mapped;
    return tx;
  }
}
