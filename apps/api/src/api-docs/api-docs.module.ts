import { Module } from '@nestjs/common';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import { ApiDocsController } from './api-docs.controller';

@Module({ imports: [SwaggerModule], controllers: [ApiDocsController] })
export class ApiDocsModule {
  static doc: OpenAPIObject;

  static configure(app: Parameters<typeof SwaggerModule.createDocument>[0]): void {
    const config = new DocumentBuilder()
      .setTitle('Vashundhara Foundation API')
      .setDescription(
        'Multi-tenant NGO platform — fundraising, CRM, learning, programmes and more. ' +
        'All routes are prefixed with the global prefix and version (e.g. /api/v1). ' +
        'Most endpoints require a JWT Bearer token or an x-api-key header.'
      )
      .setVersion('1.0.0')
      .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT', in: 'header' })
      .addTag('auth', 'Authentication, registration, sessions and MFA')
      .addTag('fundraising', 'Donations, campaigns, donors and payment webhooks')
      .addTag('crm', 'Contacts, organizations, pipelines, deals and activities')
      .addTag('learning', 'Students, courses, lessons, assignments and library')
      .addTag('programmes', 'Programme management and volunteers')
      .addTag('structure', 'Dynamic entities, custom fields, forms, rules and definitions')
      .addTag('notifications', 'Email, SMS, push notifications and templates')
      .addTag('system', 'Health checks, settings, webhooks and platform admin')
      .build();

    ApiDocsModule.doc = SwaggerModule.createDocument(app, config);

    SwaggerModule.setup('docs', app, ApiDocsModule.doc, {
      swaggerOptions: {
        persistAuthorization: true,
        displayOperationId: false,
        displayRequestDuration: true,
        filter: true,
        tryItOutEnabled: true,
      },
    });
  }
}