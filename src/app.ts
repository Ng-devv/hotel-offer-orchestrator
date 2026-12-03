import express, { type ErrorRequestHandler } from 'express';
import pinoHttp from 'pino-http';
import type { Logger } from 'pino';
import { randomUUID } from 'node:crypto';
import { createHotelRouter } from './routes/hotel.routes';
import { createMockSupplierRouter } from './routes/mockSupplier.routes';
import type { HotelController } from './controllers/HotelController';
import { AppError, NotFoundError } from './utils/errors';

export interface AppDependencies {
  controller: HotelController;
  logger: Logger;
}

export const createApp = (dependencies: AppDependencies): express.Express => {
  const app = express();
  app.disable('x-powered-by');
  app.use(
    pinoHttp({
      logger: dependencies.logger,
      genReqId: (request, response) => {
        const suppliedId = request.headers['x-request-id'];
        const requestId =
          typeof suppliedId === 'string' &&
          suppliedId.length > 0 &&
          suppliedId.length <= 128
            ? suppliedId
            : randomUUID();
        response.setHeader('x-request-id', requestId);
        return requestId;
      },
    }),
  );
  app.use(express.json());
  app.use(createHotelRouter(dependencies.controller));
  app.use(createMockSupplierRouter());
  app.use((_request, _response, next) =>
    next(new NotFoundError('Route not found')),
  );

  const errorHandler: ErrorRequestHandler = (
    error: unknown,
    request,
    response,
    _next,
  ) => {
    void _next;
    const appError =
      error instanceof AppError
        ? error
        : new AppError('An unexpected error occurred');
    if (!(error instanceof AppError)) {
      request.log.error({ err: error }, 'Unhandled request error');
    }
    response.status(appError.statusCode).json({
      error: appError.message,
      details: { code: appError.code },
    });
  };
  app.use(errorHandler);
  return app;
};
