import { setTimeout as sleep } from 'node:timers/promises';
import type { Logger } from 'pino';

export const connectWithRetry = async <T>(
  connect: () => Promise<T>,
  logger: Logger,
  component: string,
): Promise<T> => {
  let attempt = 0;
  let delayMs = 1000;

  for (;;) {
    attempt += 1;
    try {
      const connection = await connect();
      logger.info({ component, attempt }, 'Temporal connection established');
      return connection;
    } catch (error) {
      logger.warn(
        { component, attempt, delayMs, err: error },
        'Temporal is not ready; retrying connection',
      );
      await sleep(delayMs);
      delayMs = Math.min(delayMs * 2, 10_000);
    }
  }
};
