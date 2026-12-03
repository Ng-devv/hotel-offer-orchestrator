import type { SupplierHotel } from '../domain/hotel';

export interface SupplierHotelRepository {
  findByCity(city: string): readonly SupplierHotel[];
}

export class InMemorySupplierHotelRepository implements SupplierHotelRepository {
  public constructor(private readonly hotelsByCity: Readonly<Record<string, readonly SupplierHotel[]>>) {}

  public findByCity(city: string): readonly SupplierHotel[] {
    return this.hotelsByCity[city.toLowerCase()] ?? [];
  }
}
