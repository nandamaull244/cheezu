import 'reflect-metadata';
import './env';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Allow up to 15 MB base64 image payloads for photo strip uploads
  app.useBodyParser('json', { limit: '15mb' });
  // Raw video upload for AR Live Photo (client validates 5-15s; 40 MB hard cap here)
  app.useBodyParser('raw', { type: ['video/mp4', 'video/webm', 'video/quicktime', 'application/octet-stream'], limit: '40mb' });

  const origin = process.env.CORS_ORIGIN ?? 'http://localhost:3000,http://localhost:3001';
  const allowedOrigins = origin
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  const allowAnyOrigin = allowedOrigins.includes('*');
  const isProd = process.env.NODE_ENV === 'production';

  app.enableCors({
    origin: (
      reqOrigin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void
    ) => {
      if (!reqOrigin || allowAnyOrigin || allowedOrigins.includes(reqOrigin)) {
        callback(null, true);
        return;
      }
      if (!isProd && /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/.test(reqOrigin)) {
        callback(null, true);
        return;
      }
      callback(new Error('Not allowed by CORS'), false);
    },
    credentials: true,
  });

  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port, '0.0.0.0');
  console.log(`Cheezu API listening on http://0.0.0.0:${port}`);
}

bootstrap();
