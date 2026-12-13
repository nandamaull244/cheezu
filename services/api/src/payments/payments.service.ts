import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { memoryStore } from '../common/memory-store';
import { FramesService } from '../frames/frames.service';
import { PrismaService } from '../prisma/prisma.service';

export interface CreateQrisChargeInput {
  sessionId: string;
  purpose: 'FRAME_PREMIUM' | 'WATERMARK_REMOVAL';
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
    private readonly framesService: FramesService
  ) {}

  private async resolveAmount(
    purpose: CreateQrisChargeInput['purpose'],
    frameId?: string
  ): Promise<number> {
    if (purpose === 'WATERMARK_REMOVAL') {
      return 5000;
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
