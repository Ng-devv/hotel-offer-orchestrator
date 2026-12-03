import { ApplicationFailure, proxyActivities } from '@temporalio/workflow';
import type { Hotel } from '../domain/hotel';
import type { SupplierActivities } from './activities';
import { selectOffers } from '../domain/offerSelector';

const { fetchSupplierAHotels, fetchSupplierBHotels } =
  proxyActivities<SupplierActivities>({
    startToCloseTimeout: '10 seconds',
    retry: {
      maximumAttempts: 3,
      backoffCoefficient: 2,
      initialInterval: '1 second',
    },
  });

export async function hotelOffersWorkflow(city: string): Promise<Hotel[]> {
  const [supplierAResult, supplierBResult] = await Promise.allSettled([
    fetchSupplierAHotels(city),
    fetchSupplierBHotels(city),
  ]);

  const supplierAHotels =
    supplierAResult.status === 'fulfilled' ? supplierAResult.value : [];
  const supplierBHotels =
    supplierBResult.status === 'fulfilled' ? supplierBResult.value : [];

  if (
    supplierAResult.status === 'rejected' &&
    supplierBResult.status === 'rejected'
  ) {
    throw ApplicationFailure.nonRetryable(
      'Both hotel suppliers failed',
      'ALL_SUPPLIERS_FAILED',
    );
  }

  return selectOffers(supplierAHotels, supplierBHotels);
}
