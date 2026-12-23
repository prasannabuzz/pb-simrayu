import { Body, Param, Query, type PipeTransform } from '@nestjs/common';
import { ApiBody, ApiQuery } from '@nestjs/swagger';
import { z } from 'zod';
import { badRequest } from './errors.ts';

class ZodPipe implements PipeTransform {
  constructor(private readonly schema: z.ZodType) {}
  transform(value: unknown) {
    const r = this.schema.safeParse(value ?? {});
    if (r.success) return r.data;
    throw badRequest('invalid', 'Check the highlighted details', Object.fromEntries(r.error.issues.map((i) => [i.path.join('.') || '_', i.message])));
  }
}
const json = (s: z.ZodType) => { const { $schema: _, ...rest } = z.toJSONSchema(s, { io: 'input', unrepresentable: 'any' }) as Record<string, any>; return rest; };
const describe = (target: object, key: string | symbol | undefined, add: MethodDecorator) => { const d = Object.getOwnPropertyDescriptor(target, key!); if (d) add(target, key!, d); };

/** Checks the body against a schema, and adds the same schema to the API documentation. */
export const ZBody = (schema: z.ZodType): ParameterDecorator => (target, key, index) => {
  Body(new ZodPipe(schema))(target, key, index);
  describe(target, key, ApiBody({ schema: json(schema) }));
};
export const ZQuery = (schema: z.ZodObject): ParameterDecorator => (target, key, index) => {
  Query(new ZodPipe(schema))(target, key, index);
  const j = json(schema);
  for (const [name, s] of Object.entries(j.properties ?? {})) describe(target, key, ApiQuery({ name, required: (j.required ?? []).includes(name), schema: s as object }));
};
export const Id = (name = 'id') => Param(name, new ZodPipe(z.uuid('That ID is not valid')));

export const text = (max: number, message = 'Fill this in') => z.string().trim().min(1, message).max(max, `Use ${max} characters or fewer`);
export const email = z.string().trim().toLowerCase().max(254).pipe(z.email('Enter an email address like name@example.com'));
export const password = z.string().min(10, 'Use at least 10 characters').max(200);
export const page = z.object({ page: z.coerce.number().int().min(1).max(10_000).default(1), size: z.coerce.number().int().min(1).max(100).default(25) });
export const paged = (q: { page: number; size: number }) => ({ skip: (q.page - 1) * q.size, take: q.size });
