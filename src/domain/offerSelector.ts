import type { Hotel } from './hotel';

export class OfferSelector {
  public select(
    supplierAHotels: readonly Hotel[],
    supplierBHotels: readonly Hotel[],
  ): Hotel[] {
    const selected = new Map<string, Hotel>();
    for (const hotel of [...supplierAHotels, ...supplierBHotels]) {
      const key = hotel.name.trim().toLowerCase();
      if (!key) continue;
      const current = selected.get(key);
      if (!current || this.isPreferred(hotel, current))
        selected.set(key, hotel);
    }
    return [...selected.values()];
  }

  private isPreferred(candidate: Hotel, current: Hotel): boolean {
    if (candidate.price !== current.price)
      return candidate.price < current.price;
    return (
      candidate.supplier === 'Supplier A' && current.supplier !== 'Supplier A'
    );
  }
}

export const selectOffers = (
  supplierAHotels: readonly Hotel[],
  supplierBHotels: readonly Hotel[],
): Hotel[] => new OfferSelector().select(supplierAHotels, supplierBHotels);
