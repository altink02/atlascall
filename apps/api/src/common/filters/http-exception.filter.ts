import type { ArgumentsHost } from '@nestjs/common';
import { HttpException, HttpStatus } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';

export class ApiExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const reply = host.switchToHttp().getResponse<FastifyReply>();
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message = 'An unexpected error occurred';

    if (exception instanceof ZodError) {
      status = HttpStatus.BAD_REQUEST;
      code = 'VALIDATION_ERROR';
      message = exception.errors.map((e) => e.message).join('; ');
    } else if (exception instanceof Prisma.PrismaClientInitializationError) {
      status = HttpStatus.SERVICE_UNAVAILABLE;
      code = 'DATABASE_UNAVAILABLE';
      message = 'Database is not available';
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      status = HttpStatus.BAD_REQUEST;
      code = 'DATABASE_ERROR';
      message = 'Database operation failed';
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse() as any;
      if (typeof body === 'object' && body.code) {
        code = body.code;
        message = body.message || exception.message;
      } else {
        message = typeof body === 'string' ? body : (body.message || exception.message);
      }
    } else if (exception instanceof Error) {
      message = exception.message;
      if (status === HttpStatus.INTERNAL_SERVER_ERROR) {
        console.error('[api] unhandled error:', exception.message, exception.stack?.split('\n').slice(0, 3).join(' | '));
      }
    }

    reply.status(status).send({
      success: false,
      data: null,
      error: { code, message: Array.isArray(message) ? message[0] : message },
    });
  }
}
