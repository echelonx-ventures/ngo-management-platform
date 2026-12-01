import { Controller, Get, Inject, Module } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ENV, Env } from '../../env';
import { PlatformAdmin, Public } from '../../common/http/decorators';
import { PrismaService } from '../../common/prisma/prisma.module';
import { RedisService } from '../../common/redis/redis.module';
import { MonitoringService } from './monitoring.service';

@ApiTags('metrics')
@Controller('metrics')
export class MetricsController {
  constructor(
    private readonly monitoring: MonitoringService,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Get()
  @Public()
  async index() {
    return this.monitoring.getMetrics();
  }

  @Get('health/extended')
  @Public()
  async extendedHealth() {
    const limit = <T>(p: Promise<T>) => Promise.race([p, new Promise<never>((_, r) => setTimeout(() => r(new Error('timeout')), 3000))]);
    const [metrics, dbPing, cachePing] = await Promise.allSettled([
      this.monitoring.getMetrics(),
      limit(this.prisma.$queryRaw`SELECT 1`),
      limit(this.redis.client.ping()),
    ]);
    const db = dbPing.status === 'fulfilled';
    const cache = cachePing.status === 'fulfilled' && cachePing.value === 'PONG';
    return {
      status: db && cache ? 'ok' : 'unavailable',
      database: { status: db ? 'connected' : 'disconnected' },
      redis: { status: cache ? 'connected' : 'disconnected' },
      uptime: metrics.status === 'fulfilled' ? metrics.value.uptime : null,
      totalRequests: metrics.status === 'fulfilled' ? metrics.value.totalRequests : null,
      totalErrors: metrics.status === 'fulfilled' ? metrics.value.totalErrors : null,
      activeTenants: metrics.status === 'fulfilled' ? metrics.value.tenants.active : null,
    };
  }

  @Get('tenants')
  @PlatformAdmin()
  async tenants() {
    const m = await this.monitoring.getMetrics();
    return m.tenants;
  }
}
@Module({ controllers: [MetricsController], providers: [MonitoringService] })
export class MonitoringModule {}