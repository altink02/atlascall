import type { ArgumentsHost } from '@nestjs/common';
import { HttpException, HttpStatus } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { appendFileSync } from 'node:fs';
import { resolve } from 'node:path';

function debugLog(payload: Record<string, unknown>) {
  try {
    const line = JSON.stringify({ sessionId: '425c7d', timestamp: Date.now(), ...payload }) + '\n';
    appendFileSync(resolve(process.cwd(), '../../debug-425c7d.log'), line, 'utf8');
  } catch { /* ignore */ }
  fetch('http://127.0.0.1:7862/ingest/553f7a95-5de6-4969-9ed8-d662d97ce683',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'425c7d'},body:JSON.stringify({sessionId:'425c7d',timestamp:Date.now(),...payload})}).catch(()=>{});
}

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
      // #region agent log
      debugLog({ location: 'http-exception.filter.ts:catch', message: 'unhandled exception', data: { name: exception.name, msg: exception.message.slice(0, 200) }, hypothesisId: 'H1' });
      // #endregion
    }

    if (status === HttpStatus.INTERNAL_SERVER_ERROR) {
      // #region agent log
      debugLog({ location: 'http-exception.filter.ts:500', message: 'api 5xx response', data: { status, code, message: typeof message === 'string' ? message.slice(0, 200) : message }, hypothesisId: 'H1' });
      // #endregion
    }

    reply.status(status).send({
      success: false,
      data: null,
      error: { code, message: Array.isArray(message) ? message[0] : message },
    });
  }
}
