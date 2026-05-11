import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';

export function setupSwagger(app: INestApplication): void {
  const configService = app.get(ConfigService);
  const appName = configService.get<string>('app.name', 'StarPay Uzbekistan API');
  const appVersion = configService.get<string>('app.version', '1.0.0');

  const config = new DocumentBuilder()
    .setTitle(appName)
    .setDescription(
      'StarPay Uzbekistan API — Telegram Stars & Telegram Premium sales platform',
    )
    .setVersion(appVersion)
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'Authorization',
        description: 'Enter JWT token',
        in: 'header',
      },
      'JWT-auth',
    )
    .addTag('Auth', 'Authentication endpoints')
    .addTag('Admin', 'Admin management endpoints')
    .addTag('Users', 'User management endpoints')
    .addTag('Health', 'Health check endpoints')
    .addTag('Products', 'Public product listing endpoints')
    .addTag('Orders', 'Public order creation and status endpoints')
    .addTag('Admin - Orders', 'Admin order management endpoints')
    .addTag('Payments', 'Public payment session and status endpoints')
    .addTag('Payment Webhooks', 'Payment provider webhook endpoints')
    .addTag('Admin Payments', 'Admin payment transaction management')
    .addTag('Admin Fulfillments', 'Admin fulfillment log management and retries')
    .addTag('Admin Telegram', 'Admin Telegram provider balance, health, and status')
    .addTag('Admin Payment Providers', 'Admin payment provider health and configuration status')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  });
}
