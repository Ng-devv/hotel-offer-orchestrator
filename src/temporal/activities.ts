import { ApplicationFailure } from '@temporalio/common';
import type { Logger } from '@temporalio/common';
import type { Hotel, SupplierHotel } from '../domain/hotel';

export interface SupplierActivityConfig {
  supplierBaseUrl: string;
}

export interface HttpClient {
  get<T>(url: string, timeoutMs: number): Promise<T>;
}

export interface SupplierActivities {
  fetchSupplierAHotels(city: string): Promise<Hotel[]>;
  fetchSupplierBHotels(city: string): Promise<Hotel[]>;
}

const isSupplierHotelArray = (value: unknown): value is SupplierHotel[] =>
  Array.isArray(value) &&
  value.every(
    (item: unknown) =>
      typeof item === 'object' &&
      item !== null &&
      'name' in item &&
      typeof item.name === 'string' &&
      'price' in item &&
      typeof item.price === 'number' &&
      'commissionPct' in item &&
      typeof item.commissionPct === 'number',
  );

export const createSupplierActivities = (
  config: SupplierActivityConfig,
  logger: Logger,
  httpClient: HttpClient,
): SupplierActivities => {
  const fetchHotels = async (
    city: string,
    supplierName: 'Supplier A' | 'Supplier B',
    endpoint: 'supplierA' | 'supplierB',
  ): Promise<Hotel[]> => {
    logger.info(`Fetching hotels from ${supplierName}`, { city });
    try {
      const url = new URL(`/${endpoint}/hotels`, config.supplierBaseUrl);
      url.searchParams.set('city', city);
      const response: unknown = await httpClient.get(url.toString(), 5000);
      if (!isSupplierHotelArray(response)) {
        throw ApplicationFailure.nonRetryable(
          `Invalid hotel response from ${supplierName}`,
          'INVALID_SUPPLIER_RESPONSE',
        );
      }
      const hotels = response.map((hotel) => ({
        name: hotel.name,
        price: hotel.price,
        supplier: supplierName,
        commissionPct: hotel.commissionPct,
      }));
      logger.info(`Fetched hotels from ${supplierName}`, {
        city,
        count: hotels.length,
      });
      return hotels;
    } catch (error) {
      logger.error(`Failed to fetch hotels from ${supplierName}`, {
        city,
        error: error instanceof Error ? error.message : String(error),
      });
      if (error instanceof ApplicationFailure) throw error;
      const status =
        typeof error === 'object' && error !== null && 'status' in error
          ? Number(error.status)
          : undefined;
      if (
        status !== undefined &&
        status >= 400 &&
        status < 500 &&
        status !== 429
      ) {
        throw ApplicationFailure.nonRetryable(
          `${supplierName} rejected the hotel request with HTTP ${status}`,
          'SUPPLIER_CLIENT_ERROR',
        );
      }
      throw error;
    }
  };

  return {
    fetchSupplierAHotels: (city) =>
      fetchHotels(city, 'Supplier A', 'supplierA'),
    fetchSupplierBHotels: (city) =>
      fetchHotels(city, 'Supplier B', 'supplierB'),
  };
};

export class FetchHttpClient implements HttpClient {
  public async get<T>(url: string, timeoutMs: number): Promise<T> {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      const error = new Error(
        `HTTP request failed with status ${response.status}`,
      );
      Object.assign(error, { status: response.status });
      throw error;
    }
    return (await response.json()) as T;
  }
}
