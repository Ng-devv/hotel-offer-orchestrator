import { afterEach, describe, expect, it } from 'vitest';
import RedisMock from 'ioredis-mock';
import type Redis from 'ioredis';
import type { Hotel } from '../src/domain/hotel';
import { RedisHotelRepository } from '../src/repositories/RedisHotelRepository';

describe('RedisHotelRepository', () => {
  const redis = new RedisMock();
  const repository = new RedisHotelRepository(redis as unknown as Redis, 60);

  afterEach(async () => {
    await redis.flushall();
  });

  it('filters by minimum price inside Redis and sorts ascending', async () => {
    const hotels: Hotel[] = [
      { name: 'Taj Palace', price: 900, supplier: 'supplierA', commissionPct: 12 },
      { name: 'Holtin', price: 400, supplier: 'supplierB', commissionPct: 10 },
      { name: 'Radison', price: 700, supplier: 'supplierA', commissionPct: 8 },
    ];
    await repository.saveHotels('Delhi', hotels);

    await expect(repository.findByPriceRange('delhi', 650)).resolves.toEqual([
      hotels[2],
      hotels[0],
    ]);
  });

  it('supports maximum only, both bounds, and unbounded range', async () => {
    const hotels: Hotel[] = [
      { name: 'Low', price: 100, supplier: 'supplierA', commissionPct: 5 },
      { name: 'Mid', price: 500, supplier: 'supplierB', commissionPct: 6 },
      { name: 'High', price: 900, supplier: 'supplierA', commissionPct: 7 },
    ];
    await repository.saveHotels('delhi', hotels);

    await expect(repository.findByPriceRange('delhi', undefined, 500)).resolves.toEqual([
      hotels[0],
      hotels[1],
    ]);
    await expect(repository.findByPriceRange('delhi', 400, 600)).resolves.toEqual([hotels[1]]);
    await expect(repository.findByPriceRange('delhi')).resolves.toEqual([
      hotels[0],
      hotels[1],
      hotels[2],
    ]);
  });

  it('removes stale city data when saving a replacement snapshot', async () => {
    await repository.saveHotels('delhi', [
      { name: 'Old Hotel', price: 100, supplier: 'supplierA', commissionPct: 5 },
    ]);
    await repository.saveHotels('delhi', [
      { name: 'New Hotel', price: 200, supplier: 'supplierB', commissionPct: 9 },
    ]);

    await expect(repository.findByPriceRange('delhi')).resolves.toEqual([
      { name: 'New Hotel', price: 200, supplier: 'supplierB', commissionPct: 9 },
    ]);
  });
});
