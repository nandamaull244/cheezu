import 'reflect-metadata';
import './env';
import { NestFactory } from '@nestjs/core';
import { json } from 'express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Allow up to 15 MB base64 image payloads for photo strip uploads
  app.use(json({ limit: '15mb' }));

  const origin = process.env.CORS_ORIGIN ?? 'http://localhost:3000';
  app.enableCors({
    origin: origin.split(',').map((item) => item.trim()),
    credentials: true,
  });

  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
  console.log(`Cheezu API listening on http://localhost:${port}`);
}

bootstrap();
