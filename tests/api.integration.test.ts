import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import pino from 'pino';
import { createApp } from '../src/app';
import type { Hotel } from '../src/domain/hotel';
import { HotelController } from '../src/controllers/HotelController';
import type { IHotelRepository } from '../src/repositories/IHotelRepository';
import {
  HealthService,
  type HealthChecks,
} from '../src/services/HealthService';
import {
  HotelService,
  type IHotelAggregator,
} from '../src/services/HotelService';

const availableHotels: Hotel[] = [
  { name: 'Holtin', price: 500, supplier: 'Supplier A', commissionPct: 10 },
  {
    name: 'Taj Palace',
    price: 1500,
    supplier: 'Supplier B',
    commissionPct: 12,
  },
];

class MemoryHotelRepository implements IHotelRepository {
  private readonly hotelsByCity = new Map<string, Hotel[]>();

  public async saveHotels(city: string, hotels: Hotel[]): Promise<void> {
    this.hotelsByCity.set(city, hotels);
  }

  public async findByPriceRange(
    city: string,
    min?: number,
    max?: number,
  ): Promise<Hotel[]> {
    return (this.hotelsByCity.get(city) ?? []).filter(
      (hotel) =>
        (min === undefined || hotel.price >= min) &&
        (max === undefined || hotel.price <= max),
    );
  }

  public async exists(city: string): Promise<boolean> {
    return this.hotelsByCity.has(city);
  }
}

const buildApp = (healthOverrides: Partial<HealthChecks> = {}) => {
  const repository = new MemoryHotelRepository();
  const aggregator: IHotelAggregator = {
    aggregate: vi.fn(async (city: string) =>
      city === 'delhi' ? availableHotels : [],
    ),
  };
  const healthChecks: HealthChecks = {
    supplierA: async () => undefined,
    supplierB: async () => undefined,
    redis: async () => undefined,
    temporal: async () => undefined,
    ...healthOverrides,
  };
  const service = new HotelService(repository, aggregator);
  const controller = new HotelController(
    service,
    new HealthService(healthChecks),
  );
  const app = createApp({ controller, logger: pino({ level: 'silent' }) });
  return { app, aggregator };
};

describe('Hotel API integration', () => {
  it('normalizes city and returns hotels in the response shape', async () => {
    const { app, aggregator } = buildApp();
    const response = await request(app).get('/api/hotels?city=%20DELHI%20');

    expect(response.status).toBe(200);
    expect(response.body).toEqual(availableHotels);
    expect(aggregator.aggregate).toHaveBeenCalledWith('delhi');
    expect(response.headers['x-request-id']).toBeTruthy();
  });

  it('returns an empty array with 200 for a city with no offers', async () => {
    const { app } = buildApp();
    const response = await request(app).get('/api/hotels?city=unknown');

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it('filters offers using minimum and maximum prices', async () => {
    const { app } = buildApp();
    const response = await request(app).get(
      '/api/hotels?city=delhi&minPrice=400&maxPrice=800',
    );

    expect(response.status).toBe(200);
    expect(response.body).toEqual([availableHotels[0]]);
  });

  it.each([
    ['/api/hotels', 'missing city'],
    ['/api/hotels?city=delhi&minPrice=abc', 'non-numeric minimum'],
    ['/api/hotels?city=delhi&minPrice=', 'empty minimum'],
    ['/api/hotels?city=delhi&minPrice=-1', 'negative minimum'],
    ['/api/hotels?city=delhi&minPrice=900&maxPrice=100', 'reversed range'],
  ])('returns a clear 400 JSON error for %s (%s)', async (path) => {
    const { app } = buildApp();
    const response = await request(app).get(path);

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Invalid hotel query parameters');
    expect(response.body.details).toBeDefined();
  });

  it('reports all health checks up with 200', async () => {
    const { app } = buildApp();
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('up');
    expect(response.body.checks).toEqual({
      supplierA: { status: 'up', latencyMs: expect.any(Number) },
      supplierB: { status: 'up', latencyMs: expect.any(Number) },
      redis: { status: 'up', latencyMs: expect.any(Number) },
      temporal: { status: 'up', latencyMs: expect.any(Number) },
    });
  });

  it('reports a failed health dependency with 503', async () => {
    const { app } = buildApp({
      supplierB: async () => {
        throw new Error('supplier unavailable');
      },
    });
    const response = await request(app).get('/health');

    expect(response.status).toBe(503);
    expect(response.body.status).toBe('down');
    expect(response.body.checks.supplierB.status).toBe('down');
    expect(response.body.checks.supplierB.latencyMs).toEqual(
      expect.any(Number),
    );
  });
});
