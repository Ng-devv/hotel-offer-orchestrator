import type { SupplierHotel } from '../domain/hotel';
import type { SupplierHotelRepository } from '../repositories/supplierHotel.repository';
import { ServiceUnavailableError } from '../utils/errors';

export class SupplierHotelService {
  public constructor(
    private readonly repository: SupplierHotelRepository,
    private readonly supplierName: string,
    private readonly isDown: boolean,
  ) {}

  public getByCity(city: string): readonly SupplierHotel[] {
    if (this.isDown) throw new ServiceUnavailableError(`${this.supplierName} is unavailable`);
    return this.repository.findByCity(city);
  }
}
