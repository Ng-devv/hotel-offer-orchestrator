import 'dotenv/config';
import { z } from 'zod';

const booleanFromString = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true');

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  REDIS_URL: z.string().url().default('redis://localhost:6379'),
  TEMPORAL_ADDRESS: z.string().min(1).default('localhost:7233'),
  TEMPORAL_TASK_QUEUE: z.string().min(1).default('hotel-offer-queue'),
  SUPPLIER_BASE_URL: z.string().url().default('http://localhost:3000'),
  CACHE_TTL_SECONDS: z.coerce.number().int().positive().default(300),
  SUPPLIER_A_DOWN: booleanFromString,
  SUPPLIER_B_DOWN: booleanFromString,
});

export type Environment = z.infer<typeof envSchema>;

const result = envSchema.safeParse(process.env);

if (!result.success) {
  throw new Error(`Invalid environment configuration: ${result.error.message}`);
}

export const env: Environment = result.data;
