import { NestFactory } from '@nestjs/core';
import { RequestMethod } from '@nestjs/common';
import { AppModule } from './app.module';
import { AppLogger } from './app-logs/app-logger';

async function bootstrap() {
  // Buffered, so messages from before the logger is ready (such as missing VAPID keys) reach the admin too.
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(AppLogger));
  app.setGlobalPrefix('api', {
    exclude: [{ path: 'sitemap.xml', method: RequestMethod.GET }],
  });
  app.enableCors({
    origin: process.env.NODE_ENV === 'production' ? process.env.ALLOWED_ORIGIN : '*',
  });
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
