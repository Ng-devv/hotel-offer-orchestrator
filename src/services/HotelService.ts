import { z } from 'zod';
import type { Hotel } from '../domain/hotel';
import type { IHotelRepository } from '../repositories/IHotelRepository';
import { ValidationError } from '../utils/errors';

export interface IHotelAggregator {
  aggregate(city: string): Promise<Hotel[]>;
}

const priceRangeSchema = z
  .object({
    min: z.number().nonnegative().optional(),
    max: z.number().nonnegative().optional(),
  })
  .refine(({ min, max }) => min === undefined || max === undefined || min <= max);

export class HotelService {
  public constructor(
    private readonly repository: IHotelRepository,
    private readonly aggregator: IHotelAggregator,
  ) {}

  public async getHotels(city: string, min?: number, max?: number): Promise<Hotel[]> {
    const parsedRange = priceRangeSchema.safeParse({ min, max });
    if (!parsedRange.success) {
      throw new ValidationError('min and max must be non-negative numbers and min must not exceed max');
    }
    if (!(await this.repository.exists(city))) {
      const hotels = await this.aggregator.aggregate(city);
      await this.repository.saveHotels(city, hotels);
    }
    return this.repository.findByPriceRange(city, parsedRange.data.min, parsedRange.data.max);
  }
}
