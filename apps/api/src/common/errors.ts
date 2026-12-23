import { ArgumentsHost, Catch, HttpException, type ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';
import { Prisma } from '../generated/prisma/client.ts';
import { log, requestId } from './context.ts';

/** An error the caller can act on. `code` is stable. `message` is written for people. */
export class AppError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly fields?: Record<string, string>) { super(message); }
}
export const notFound = (what: string) => new AppError(404, 'not_found', `${what} not found`);
export const conflict = (code: string, message: string) => new AppError(409, code, message);
export const badRequest = (code: string, message: string, fields?: Record<string, string>) => new AppError(400, code, message, fields);
export const isUniqueViolation = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';

@Catch()
export class ErrorFilter implements ExceptionFilter {
  catch(e: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    let status = 500, code = 'internal', message = 'Something went wrong on our side. Please try again.', fields: Record<string, string> | undefined;
    const outside = e as { status?: number; type?: string };
    if (e instanceof AppError) ({ status, code, message, fields } = e);
    else if (e instanceof HttpException) { status = e.getStatus(); code = status === 404 ? 'not_found' : 'http_error'; message = status < 500 ? e.message : message; }
    else if (outside?.type?.startsWith('entity.') && outside.status) { status = outside.status; code = 'bad_body'; message = 'The request body could not be read'; }
    else if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') { status = 404; code = 'not_found'; message = 'Not found'; }
    if (status >= 500) log.error({ err: e }, 'request failed');
    res.status(status).json({ error: { code, message, ...(fields && { fields }), requestId: requestId() } });
  }
}
