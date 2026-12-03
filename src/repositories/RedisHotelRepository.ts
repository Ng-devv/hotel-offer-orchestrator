import type Redis from 'ioredis';
import type { Hotel } from '../domain/hotel';
import { env } from '../config/env';
import type { IHotelRepository } from './IHotelRepository';

export class RedisHotelRepository implements IHotelRepository {
  public constructor(
    private readonly redis: Redis,
    private readonly ttlSeconds = env.CACHE_TTL_SECONDS,
  ) {}

  public async saveHotels(city: string, hotels: Hotel[]): Promise<void> {
    const normalizedCity = this.normalize(city);
    const prefix = `hotels:${normalizedCity}:`;
    let cursor = '0';
    const staleKeys: string[] = [];
    do {
      const [nextCursor, keys] = await this.redis.scan(
        cursor,
        'MATCH',
        `${prefix}*`,
        'COUNT',
        200,
      );
      cursor = nextCursor;
      staleKeys.push(...keys);
    } while (cursor !== '0');

    if (staleKeys.length > 0) {
      await this.redis.multi().del(...staleKeys).exec();
    }

    const transaction = this.redis.multi();
    for (const hotel of hotels) {
      const hashKey = `${prefix}${this.normalize(hotel.name)}`;
      transaction.hset(hashKey, {
        name: hotel.name,
        price: String(hotel.price),
        supplier: hotel.supplier,
        commissionPct: String(hotel.commissionPct),
      });
      transaction.expire(hashKey, this.ttlSeconds);
      transaction.zadd(`${prefix}byPrice`, hotel.price, hashKey);
    }
    transaction.expire(`${prefix}byPrice`, this.ttlSeconds);
    transaction.set(`${prefix}cached`, '1', 'EX', this.ttlSeconds);
    await transaction.exec();
  }

  public async findByPriceRange(city: string, min?: number, max?: number): Promise<Hotel[]> {
    const prefix = `hotels:${this.normalize(city)}:`;
    const lowerBound = min === undefined ? '-inf' : String(min);
    const upperBound = max === undefined ? '+inf' : String(max);
    const hashKeys = await this.redis.zrangebyscore(`${prefix}byPrice`, lowerBound, upperBound);
    if (hashKeys.length === 0) return [];

    const transaction = this.redis.multi();
    for (const key of hashKeys) transaction.hgetall(key);
    const rows = await transaction.exec();
    if (!rows) return [];

    return rows
      .map((row) => {
        if (row[0]) throw row[0];
        const values = row[1] as Record<string, string>;
        if (Object.keys(values).length === 0) return null;
        return {
          name: values.name,
          price: Number(values.price),
          supplier: values.supplier,
          commissionPct: Number(values.commissionPct),
        };
      })
      .filter((hotel): hotel is Hotel => hotel !== null)
      .sort((left, right) => left.price - right.price);
  }

  public async exists(city: string): Promise<boolean> {
    return (await this.redis.exists(`hotels:${this.normalize(city)}:cached`)) === 1;
  }

  private normalize(value: string): string {
    return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }
}
