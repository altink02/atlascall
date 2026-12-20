import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { ZodError } from 'zod';
import { zodErrorMessage } from '../zod-validation.js';
import { Prisma } from '@prisma/client';

function isZodError(exception: unknown): exception is ZodError {
  if (exception instanceof ZodError) return true;
  return (
    exception !== null &&
    typeof exception === 'object' &&
    (exception as { name?: string }).name === 'ZodError' &&
    (Array.isArray((exception as { issues?: unknown }).issues) ||
      Array.isArray((exception as { errors?: unknown }).errors))
  );
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const reply = host.switchToHttp().getResponse<FastifyReply>();
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message = 'An unexpected error occurred';

    if (isZodError(exception)) {
      status = HttpStatus.BAD_REQUEST;
      code = 'VALIDATION_ERROR';
      message = zodErrorMessage(exception);
    } else if (exception instanceof Prisma.PrismaClientInitializationError) {
      status = HttpStatus.SERVICE_UNAVAILABLE;
      code = 'DATABASE_UNAVAILABLE';
      message = 'Database is not available';
    } else if (
      exception instanceof Prisma.PrismaClientKnownRequestError ||
      exception instanceof Prisma.PrismaClientValidationError
    ) {
      status = HttpStatus.BAD_REQUEST;
      code = 'DATABASE_ERROR';
      message = 'Database operation failed';
      if (exception instanceof Prisma.PrismaClientKnownRequestError) {
        console.error('[api] prisma', exception.code, exception.meta, exception.message);
        if (exception.code === 'P2021' || exception.code === 'P2022') {
          message = 'Database schema is out of date — migrations may not have run';
        }
      }
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse() as Record<string, unknown> | string;
      if (typeof body === 'object' && body !== null && 'code' in body && typeof body.code === 'string') {
        code = body.code;
        message = (body.message as string) || exception.message;
      } else {
        message = typeof body === 'string' ? body : ((body as { message?: string }).message ?? exception.message);
      }
    } else if (exception instanceof Error) {
      message = exception.message || message;
      console.error('[api]', exception.name, exception.message, exception.stack?.split('\n').slice(0, 2).join(' | '));
    } else if (typeof exception === 'string') {
      message = exception;
    } else {
      console.error('[api] unknown exception type:', exception);
    }

    reply.status(status).send({
      success: false,
      data: null,
      error: { code, message: Array.isArray(message) ? message[0] : message },
    });
  }
}
