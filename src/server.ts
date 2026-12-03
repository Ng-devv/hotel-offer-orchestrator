import { createApp } from './app';
import { createContainer } from './container';
import { env } from './config/env';
import { logger } from './utils/logger';

const startServer = async (): Promise<void> => {
  const container = createContainer();
  const app = createApp({ controller: container.controller, logger });
  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, 'Hotel offer orchestrator listening');
  });

  let isShuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    logger.info({ signal }, 'Shutting down API server');
    try {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
      await container.shutdown();
      logger.info('API server shutdown complete');
    } catch (error) {
      logger.error({ err: error }, 'API server shutdown failed');
      process.exitCode = 1;
    }
  };

  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.once('SIGTERM', () => void shutdown('SIGTERM'));
};

startServer().catch((error: unknown) => {
  logger.fatal({ err: error }, 'API server failed to start');
  process.exitCode = 1;
});
