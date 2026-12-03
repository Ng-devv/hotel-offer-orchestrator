import { randomUUID } from 'node:crypto';
import { Client, Connection } from '@temporalio/client';
import type { Hotel } from '../domain/hotel';
import type { IHotelAggregator } from '../services/HotelService';
import { logger } from '../utils/logger';
import { connectWithRetry } from './connectWithRetry';

type HotelOffersWorkflow = (city: string) => Promise<Hotel[]>;

export class TemporalHotelAggregator implements IHotelAggregator {
  private connectionPromise?: Promise<Connection>;
  private client?: Client;

  public constructor(
    private readonly temporalAddress: string,
    private readonly taskQueue: string,
  ) {}

  public async aggregate(city: string): Promise<Hotel[]> {
    const client = await this.getClient();
    return client.workflow.execute<HotelOffersWorkflow>('hotelOffersWorkflow', {
      args: [city],
      workflowId: `hotel-offers-${city}-${randomUUID()}`,
      taskQueue: this.taskQueue,
      workflowExecutionTimeout: '30 seconds',
    });
  }

  public async close(): Promise<void> {
    if (!this.connectionPromise) return;
    const connection = await this.connectionPromise;
    await connection.close();
    this.connectionPromise = undefined;
    this.client = undefined;
  }

  private async getClient(): Promise<Client> {
    if (this.client) return this.client;
    this.connectionPromise ??= connectWithRetry(
      () => Connection.connect({ address: this.temporalAddress }),
      logger,
      'Temporal API client',
    );
    const connection = await this.connectionPromise;
    this.client = new Client({ connection });
    return this.client;
  }
}
