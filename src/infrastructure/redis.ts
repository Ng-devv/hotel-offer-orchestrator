import Redis from 'ioredis';
import { env } from '../config/env';
import { logger } from '../utils/logger';

export class RedisConnection {
  public readonly client: Redis;

  public constructor(redisUrl: string) {
    this.client = new Redis(redisUrl, {
      lazyConnect: true,
      retryStrategy: (attempt) => Math.min(attempt * 200, 5000),
    });
    this.client.on('error', (error: Error) =>
      logger.error({ err: error }, 'Redis connection error'),
    );
    this.client.on('reconnecting', (delay: number) =>
      logger.warn({ delay }, 'Redis reconnecting'),
    );
    this.client.on('connect', () => logger.info('Redis connected'));
  }

  public async connect(): Promise<void> {
    if (this.client.status === 'wait') await this.client.connect();
  }

  public async shutdown(): Promise<void> {
    if (this.client.status === 'ready') {
      await this.client.quit();
    } else if (this.client.status !== 'end') {
      this.client.disconnect();
    }
  }
}

export const redisConnection = new RedisConnection(env.REDIS_URL);
