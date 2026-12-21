import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { json, urlencoded } from 'express';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(json({ limit: '10mb' }));
  app.use(urlencoded({ extended: true, limit: '10mb' }));
  app.enableCors({
    origin: true,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
    }),
  );

  const config = new DocumentBuilder()
    .addBearerAuth()
    .setTitle('Kirena Cosmetics API')
    .setDescription('API de Kirena Korean Beauty & Skincare')
    .setVersion('1.0')
    .addTag('auth')
    .addTag('producto')
    .addTag('categoria')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document);

  const port = Number(process.env.APP_PORT) || 3000;
  await app.listen(port, '0.0.0.0');
  console.log(`Kirena backend corriendo en http://127.0.0.1:${port}`);
}
bootstrap();
