import { Injectable, Optional } from '@nestjs/common';
import { RedisService } from '../../common/redis/redis.module';
import { PrismaService } from '../../common/prisma/prisma.module';

const BUCKETS = [10, 50, 100, 250, 500, 1000, 5000];

@Injectable()
export class MonitoringService {
  private readonly inMemory = {
    endpoints: {} as Record<string, { requests: number; errors: number; buckets: Record<string, number>; lastSeen: string | null }>,
    errorsByType: {} as Record<string, number>,
    tenants: {} as Record<string, { requests: number; errors: number; lastSeen: string | null }>,
    totalRequests: 0,
    totalErrors: 0,
    startTime: Date.now(),
  };

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly redis?: RedisService,
  ) {}

  private async redisOk(): Promise<boolean> {
    if (!this.redis) return false;
    try { return await this.redis.client.ping() === 'PONG'; } catch { return false; }
  }

  private async safeHIncr(key: string, field: string, by: number): Promise<void> {
    if (!this.redis) return;
    try { await this.redis.client.hincrby(key, field, by); } catch { /* fallback to in-memory */ }
  }

  async recordRequest(path: string, duration: number, status: number, tenantId?: string): Promise<void> {
    const ok = await this.redisOk();
    const route = path.split('?')[0].replace(/\/+$/, '') || '/';
    const now = new Date().toISOString();
    const isError = status >= 400;

    if (ok) {
      await this.safeHIncr('mf:global', 'totalRequests', 1);
      if (isError) {
        await this.safeHIncr('mf:global', 'totalErrors', 1);
        await this.safeHIncr('mf:errors', `status_${status}`, 1);
      }
      const ep = `mf:ep:${encodeURIComponent(route)}`;
      await this.safeHIncr(ep, 'requests', 1);
      if (isError) await this.safeHIncr(ep, 'errors', 1);
      const bucket = BUCKETS.find((b) => duration <= b) ?? BUCKETS[BUCKETS.length];
      await this.safeHIncr(ep, `b_${bucket}`, 1);
      await this.redis!.client.setex(`${ep}:lastSeen`, 3600, now);
      if (tenantId) {
        const tk = `mf:tenant:${tenantId}`;
        await this.safeHIncr(tk, 'requests', 1);
        if (isError) await this.safeHIncr(tk, 'errors', 1);
        await this.redis!.client.setex(`${tk}:lastSeen`, 3600, now);
      }
    }

    const im = this.inMemory;
    const ep = im.endpoints[route] || { requests: 0, errors: 0, buckets: {}, lastSeen: null };
    ep.requests++;
    if (isError) ep.errors++;
    const b = BUCKETS.find((x) => duration <= x) ?? BUCKETS[BUCKETS.length];
    ep.buckets[`${b}ms`] = (ep.buckets[`${b}ms`] || 0) + 1;
    ep.lastSeen = now;
    im.endpoints[route] = ep;

    if (isError) im.errorsByType[`status_${status}`] = (im.errorsByType[`status_${status}`] || 0) + 1;
    im.totalRequests++;
    if (isError) im.totalErrors++;

    if (tenantId) {
      const t = im.tenants[tenantId] || { requests: 0, errors: 0, lastSeen: null };
      t.requests++;
      if (isError) t.errors++;
      t.lastSeen = now;
      im.tenants[tenantId] = t;
    }
  }

  async getMetrics() {
    const ok = await this.redisOk();
    const now = Date.now();

    // Database health
    let dbStatus: 'connected' | 'disconnected' = 'disconnected';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      dbStatus = 'connected';
    } catch { /* disconnected */ }

    // Redis memory
    let redisStatus: 'connected' | 'disconnected' | 'unknown' = 'unknown';
    let redisMem: { used: number; peak: number; percentage: number } | null = null;
    if (ok) {
      redisStatus = 'connected';
      try {
        const info = await this.redis!.client.info('memory');
        const p = (raw: string) => raw.split('\r\n').reduce((a, l) => { const [k, v] = l.split(':'); if (k && v) a[k] = v; return a; }, {} as Record<string, string>);
        const m = p(info);
        const used = parseInt(m.used_memory || '0', 10);
        const peak = parseInt(m.used_memory_peak || '0', 10);
        const max = parseInt(m.maxmemory || '0', 10);
        redisMem = { used, peak, percentage: max > 0 ? Math.round((used / max) * 100) : 0 };
      } catch { /* partial */ }
    }

    // Build endpoints from Redis if available, otherwise in-memory
    const endpoints: Record<string, { totalRequests: number; errors: number; histogram: { label: string; count: number }[]; lastSeen: string | null }> = {};
    if (ok) {
      try {
        const keys = await this.redis!.client.keys('mf:ep:*');
        for (const key of keys) {
          const h = await this.redis!.client.hgetall(key);
          const route = decodeURIComponent(key.replace('mf:ep:', ''));
          const total = parseInt(h.requests || '0', 10);
          if (total === 0) continue;
          endpoints[route] = {
            totalRequests: total,
            errors: parseInt(h.errors || '0', 10),
            histogram: BUCKETS.map((b) => ({ label: `${b}ms`, count: parseInt(h[`b_${b}`] || '0', 10) })),
            lastSeen: (() => { try { const v = h.lastSeen; return v ? v : null; } catch { return null; } })(),
          };
        }
      } catch { /* fall to in-memory */ }
    }

    // Merge in-memory
    for (const [route, s] of Object.entries(this.inMemory.endpoints)) {
      if (!endpoints[route]) {
        endpoints[route] = {
          totalRequests: s.requests, errors: s.errors,
          histogram: Object.entries(s.buckets).map(([label, count]) => ({ label, count })),
          lastSeen: s.lastSeen,
        };
      }
    }

    // Tenants
    const perTenant: Record<string, { requests: number; errors: number; lastSeen: string | null }> = {};
    for (const [tid, t] of Object.entries(this.inMemory.tenants)) {
      perTenant[tid] = t;
      if (ok) {
        try {
          const h = await this.redis!.client.hgetall(`mf:tenant:${tid}`);
          const r = parseInt(h.requests || '0', 10);
          if (r > 0) perTenant[tid] = { requests: r, errors: parseInt(h.errors || '0', 10), lastSeen: h.lastSeen || t.lastSeen };
        } catch { /* keep in-memory */ }
      }
    }

    // Global counters — prefer Redis
    let totalR = this.inMemory.totalRequests, totalE = this.inMemory.totalErrors;
    const errsByType = { ...this.inMemory.errorsByType };
    if (ok) {
      try {
        const g = await this.redis!.client.hgetall('mf:global');
        const r = parseInt(g.totalRequests || '0', 10);
        if (r > 0) totalR = r;
        const e = parseInt(g.totalErrors || '0', 10);
        if (e > 0) totalE = e;
        for (const [k, v] of Object.entries(await this.redis!.client.hgetall('mf:errors'))) errsByType[k] = parseInt(v, 10);
      } catch { /* in-memory */ }
    }

    return {
      uptime: now - this.inMemory.startTime,
      totalRequests: totalR,
      totalErrors: totalE,
      endpoints,
      errorsByType: errsByType,
      tenants: { active: Object.keys(perTenant).length, perTenant },
      database: { status: dbStatus },
      redis: { status: redisStatus, memory: redisMem },
    };
  }
}
