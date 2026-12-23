import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { pino } from 'pino';

/** One ID follows a customer's click into background jobs and supplier calls. */
const store = new AsyncLocalStorage<{ requestId: string }>();
export const requestId = () => store.getStore()?.requestId;
export const withRequestId = <T>(id: string | null | undefined, fn: () => T): T => store.run({ requestId: id ?? randomUUID() }, fn);

export const log = pino({
  level: process.env.LOG_LEVEL ?? (process.env.APP_ENV === 'test' ? 'silent' : 'info'),
  mixin: () => ({ requestId: requestId() }),
  redact: ['*.password', '*.token', '*.activationCode', '*.email', '*.phone'],
});

export function requestContext(req: Request, res: Response, next: NextFunction) {
  withRequestId(undefined, () => {
    const id = requestId()!, start = performance.now();
    res.setHeader('x-request-id', id);
    // The path only. Query strings can hold personal details.
    res.on('finish', () => log.info({ requestId: id, method: req.method, path: req.path, status: res.statusCode, ms: Math.round(performance.now() - start) }, 'request'));
    next();
  });
}
