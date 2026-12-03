import { describe, expect, it, vi } from 'vitest';
import type { Hotel } from '../src/domain/hotel';
import type { IHotelRepository } from '../src/repositories/IHotelRepository';
import { HotelService, type IHotelAggregator } from '../src/services/HotelService';

const hotels: Hotel[] = [
  { name: 'Holtin', price: 500, supplier: 'supplierA', commissionPct: 10 },
];

describe('HotelService', () => {
  it('aggregates and saves hotels on a cache miss before querying', async () => {
    const repository: IHotelRepository = {
      exists: vi.fn().mockResolvedValue(false),
      saveHotels: vi.fn().mockResolvedValue(undefined),
      findByPriceRange: vi.fn().mockResolvedValue(hotels),
    };
    const aggregator: IHotelAggregator = { aggregate: vi.fn().mockResolvedValue(hotels) };
    const service = new HotelService(repository, aggregator);

    await expect(service.getHotels('delhi', 100, 800)).resolves.toEqual(hotels);
    expect(aggregator.aggregate).toHaveBeenCalledWith('delhi');
    expect(repository.saveHotels).toHaveBeenCalledWith('delhi', hotels);
    expect(repository.findByPriceRange).toHaveBeenCalledWith('delhi', 100, 800);
  });

  it('skips aggregation on a cache hit', async () => {
    const repository: IHotelRepository = {
      exists: vi.fn().mockResolvedValue(true),
      saveHotels: vi.fn(),
      findByPriceRange: vi.fn().mockResolvedValue(hotels),
    };
    const aggregator: IHotelAggregator = { aggregate: vi.fn() };
    const service = new HotelService(repository, aggregator);

    await service.getHotels('delhi');
    expect(aggregator.aggregate).not.toHaveBeenCalled();
    expect(repository.findByPriceRange).toHaveBeenCalledWith('delhi', undefined, undefined);
  });

  it('rejects invalid price ranges', async () => {
    const repository: IHotelRepository = {
      exists: vi.fn(),
      saveHotels: vi.fn(),
      findByPriceRange: vi.fn(),
    };
    const aggregator: IHotelAggregator = { aggregate: vi.fn() };
    const service = new HotelService(repository, aggregator);

    await expect(service.getHotels('delhi', -1)).rejects.toThrow('non-negative');
    await expect(service.getHotels('delhi', 900, 100)).rejects.toThrow('min must not exceed max');
    expect(repository.exists).not.toHaveBeenCalled();
  });
});
