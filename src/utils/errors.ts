export class AppError extends Error {
  public constructor(
    message: string,
    public readonly statusCode = 500,
    public readonly code = 'INTERNAL_ERROR',
  ) {
    super(message);
    this.name = new.target.name;
    Error.captureStackTrace(this, new.target);
  }
}

export class NotFoundError extends AppError {
  public constructor(message = 'Resource not found') {
    super(message, 404, 'NOT_FOUND');
  }
}

export class ValidationError extends AppError {
  public constructor(message = 'Request validation failed') {
    super(message, 400, 'VALIDATION_ERROR');
  }
}

export class ServiceUnavailableError extends AppError {
  public constructor(message = 'Supplier is unavailable') {
    super(message, 503, 'SERVICE_UNAVAILABLE');
  }
}
