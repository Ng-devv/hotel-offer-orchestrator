import type { Hotel } from '../domain/hotel';

export interface IHotelRepository {
  saveHotels(city: string, hotels: Hotel[]): Promise<void>;
  findByPriceRange(city: string, min?: number, max?: number): Promise<Hotel[]>;
  exists(city: string): Promise<boolean>;
}
