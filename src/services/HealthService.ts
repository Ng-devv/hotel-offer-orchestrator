import { performance } from 'node:perf_hooks';

export type HealthStatus = 'up' | 'down';

export interface HealthCheckResult {
  status: HealthStatus;
  latencyMs: number;
}

export interface HealthChecks {
  supplierA: () => Promise<void>;
  supplierB: () => Promise<void>;
  redis: () => Promise<void>;
  temporal: () => Promise<void>;
}

export interface HealthReport {
  status: HealthStatus;
  checks: Record<keyof HealthChecks, HealthCheckResult>;
}

export class HealthService {
  public constructor(private readonly checkers: HealthChecks) {}

  public async check(): Promise<HealthReport> {
    const entries = await Promise.all(
      (Object.keys(this.checkers) as Array<keyof HealthChecks>).map(
        async (name) => {
          const startedAt = performance.now();
          try {
            await this.checkers[name]();
            return [
              name,
              {
                status: 'up',
                latencyMs: Math.round(performance.now() - startedAt),
              },
            ] as const;
          } catch {
            return [
              name,
              {
                status: 'down',
                latencyMs: Math.round(performance.now() - startedAt),
              },
            ] as const;
          }
        },
      ),
    );
    const checks = Object.fromEntries(entries) as HealthReport['checks'];
    const status = Object.values(checks).every((check) => check.status === 'up')
      ? 'up'
      : 'down';
    return { status, checks };
  }
}
