import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import type { HotelService } from '../services/HotelService';
import type { HealthService } from '../services/HealthService';

const optionalPrice = z
  .string()
  .trim()
  .regex(/^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i, 'must be a numeric value')
  .optional();

const hotelQuerySchema = z
  .object({
    city: z.string().trim().min(1, 'city is required').max(100),
    minPrice: optionalPrice,
    maxPrice: optionalPrice,
  })
  .transform((query) => ({
    city: query.city.toLowerCase(),
    minPrice: query.minPrice === undefined ? undefined : Number(query.minPrice),
    maxPrice: query.maxPrice === undefined ? undefined : Number(query.maxPrice),
  }))
  .pipe(
    z
      .object({
        city: z.string().min(1).max(100),
        minPrice: z.number().finite().nonnegative().optional(),
        maxPrice: z.number().finite().nonnegative().optional(),
      })
      .refine(
        ({ minPrice, maxPrice }) =>
          minPrice === undefined ||
          maxPrice === undefined ||
          minPrice <= maxPrice,
        {
          message: 'minPrice must be less than or equal to maxPrice',
          path: ['minPrice'],
        },
      ),
  );

export class HotelController {
  public constructor(
    private readonly hotelService: HotelService,
    private readonly healthService: HealthService,
  ) {}

  public getHotels = async (
    request: Request,
    response: Response,
    next: NextFunction,
  ): Promise<void> => {
    const parsed = hotelQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      response.status(400).json({
        error: 'Invalid hotel query parameters',
        details: parsed.error.flatten(),
      });
      return;
    }
    try {
      const hotels = await this.hotelService.getHotels(
        parsed.data.city,
        parsed.data.minPrice,
        parsed.data.maxPrice,
      );
      response.status(200).json(
        hotels.map(({ name, price, supplier, commissionPct }) => ({
          name,
          price,
          supplier,
          commissionPct,
        })),
      );
    } catch (error) {
      next(error);
    }
  };

  public getHealth = async (
    _request: Request,
    response: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const report = await this.healthService.check();
      response.status(report.status === 'up' ? 200 : 503).json(report);
    } catch (error) {
      next(error);
    }
  };
}
