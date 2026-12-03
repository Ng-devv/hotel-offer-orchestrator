import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import type { SupplierHotel } from '../domain/hotel';
import { supplierAHotels, supplierBHotels } from '../mocks/supplierData';
import { InMemorySupplierHotelRepository } from '../repositories/supplierHotel.repository';
import { SupplierHotelService } from '../services/supplierHotel.service';
import { ValidationError } from '../utils/errors';

const querySchema = z.object({ city: z.string().trim().min(1).max(100) });

export class MockSupplierController {
  public getHotels(
    service: SupplierHotelService,
  ) {
    return (request: Request, response: Response, next: NextFunction): void => {
      try {
        const parsed = querySchema.safeParse(request.query);
        if (!parsed.success) throw new ValidationError('Query parameter "city" is required');
        response.json(service.getByCity(parsed.data.city));
      } catch (error) {
        next(error);
      }
    };
  }
}

export const createMockSupplierRouter = (): Router => {
  const router = Router();
  const controller = new MockSupplierController();
  const createService = (
    supplierName: string,
    hotels: Readonly<Record<string, readonly SupplierHotel[]>>,
    isDown: boolean,
  ): SupplierHotelService =>
    new SupplierHotelService(new InMemorySupplierHotelRepository(hotels), supplierName, isDown);
  router.get(
    '/supplierA/hotels',
    controller.getHotels(createService('supplierA', supplierAHotels, env.SUPPLIER_A_DOWN)),
  );
  router.get(
    '/supplierB/hotels',
    controller.getHotels(createService('supplierB', supplierBHotels, env.SUPPLIER_B_DOWN)),
  );
  return router;
};
