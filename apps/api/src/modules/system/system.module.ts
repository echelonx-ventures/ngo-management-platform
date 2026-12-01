import { Module } from '@nestjs/common';
import { HealthModule } from './health';
import { SettingsModule } from './settings';
import { WebhooksController, WebhooksService } from './webhooks';
import { MonitoringService } from './monitoring.service';
import { MetricsController } from './metrics.controller';

@Module({ imports: [HealthModule, SettingsModule], providers: [WebhooksService, MonitoringService], controllers: [WebhooksController, MetricsController], exports: [WebhooksService] })
export class SystemModule {}
