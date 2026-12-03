import { log } from '@temporalio/activity';
import { NativeConnection, Worker } from '@temporalio/worker';
import { env } from '../config/env';
import { createSupplierActivities, FetchHttpClient } from './activities';
import { logger } from '../utils/logger';
import { connectWithRetry } from './connectWithRetry';

const runWorker = async (): Promise<void> => {
  const connection = await connectWithRetry(
    () => NativeConnection.connect({ address: env.TEMPORAL_ADDRESS }),
    logger,
    'Temporal worker',
  );
  const worker = await Worker.create({
    connection,
    taskQueue: env.TEMPORAL_TASK_QUEUE,
    workflowsPath: require.resolve('./workflows'),
    activities: createSupplierActivities(
      { supplierBaseUrl: env.SUPPLIER_BASE_URL },
      log,
      new FetchHttpClient(),
    ),
  });

  const shutdown = (): void => worker.shutdown();
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
  logger.info(
    { taskQueue: env.TEMPORAL_TASK_QUEUE },
    'Temporal worker starting',
  );
  try {
    await worker.run();
  } finally {
    process.removeListener('SIGINT', shutdown);
    process.removeListener('SIGTERM', shutdown);
    await connection.close();
    logger.info('Temporal worker stopped');
  }
};

runWorker().catch((error: unknown) => {
  logger.fatal({ err: error }, 'Temporal worker failed');
  process.exitCode = 1;
});
