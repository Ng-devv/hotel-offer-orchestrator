import { Router } from 'express';
import type { HotelController } from '../controllers/HotelController';

export const createHotelRouter = (controller: HotelController): Router => {
  const router = Router();
  router.get('/api/hotels', controller.getHotels);
  router.get('/health', controller.getHealth);
  return router;
};
