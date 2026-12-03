import { Connection } from '@temporalio/client';
import { clearTimeout, setTimeout } from 'node:timers';
import { env } from './config/env';
import { HotelController } from './controllers/HotelController';
import { redisConnection } from './infrastructure/redis';
import { RedisHotelRepository } from './repositories/RedisHotelRepository';
import { TemporalHotelAggregator } from './temporal/TemporalHotelAggregator';
import { HotelService } from './services/HotelService';
import { HealthService } from './services/HealthService';

const expectSuccessfulResponse = async (url: string): Promise<void> => {
  const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
  if (!response.ok)
    throw new Error(`Health check failed with HTTP ${response.status}`);
};

const withTimeout = <T>(operation: Promise<T>, timeoutMs: number): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`Health check exceeded ${timeoutMs}ms`)),
      timeoutMs,
    );
    timer.unref();
    operation.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });

export const createContainer = () => {
  const repository = new RedisHotelRepository(redisConnection.client);
  const aggregator = new TemporalHotelAggregator(
    env.TEMPORAL_ADDRESS,
    env.TEMPORAL_TASK_QUEUE,
  );
  const hotelService = new HotelService(repository, aggregator);
  const healthService = new HealthService({
    supplierA: () =>
      expectSuccessfulResponse(
        `${env.SUPPLIER_BASE_URL}/supplierA/hotels?city=delhi`,
      ),
    supplierB: () =>
      expectSuccessfulResponse(
        `${env.SUPPLIER_BASE_URL}/supplierB/hotels?city=delhi`,
      ),
    redis: async () => {
      const result = await withTimeout(redisConnection.client.ping(), 2000);
      if (result !== 'PONG') throw new Error('Redis ping did not return PONG');
    },
    temporal: async () => {
      const connection = await Connection.connect({
        address: env.TEMPORAL_ADDRESS,
        connectTimeout: '2 seconds',
      });
      await connection.close();
    },
  });
  const controller = new HotelController(hotelService, healthService);

  return {
    controller,
    shutdown: async (): Promise<void> => {
      await Promise.allSettled([
        aggregator.close(),
        redisConnection.shutdown(),
      ]);
    },
  };
};
