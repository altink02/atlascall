import type { ExceptionFilterMetadata, ArgumentsHost } from '@nestjs/common';
import { HttpException, HttpStatus } from '@nestjs/common';
import type { FastifyReply } from 'fastify';

export class ApiExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const reply = host.switchToHttp().getResponse<FastifyReply>();
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message = 'An unexpected error occurred';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse() as any;
      if (typeof body === 'object' && body.code) {
        code = body.code;
        message = body.message || exception.message;
      } else {
        message = typeof body === 'string' ? body : (body.message || exception.message);
      }
    }

    reply.status(status).send({
      success: false,
      data: null,
      error: { code, message: Array.isArray(message) ? message[0] : message },
    });
  }
}
