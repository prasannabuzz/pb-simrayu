import { applyDecorators, Body, type CallHandler, type ExecutionContext, Injectable, type NestInterceptor, Param, Query, type PipeTransform, SetMetadata } from '@nestjs/common';
import { ApiBody, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { map } from 'rxjs';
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

// ── Answers ──
const answers = z.registry<{ id: string }>();
/** Gives a shape a name in the API documentation. */
export function named<T extends z.ZodType>(id: string, schema: T): T { answers.add(schema, { id }); return schema; }
const at = (id: string) => `#/components/schemas/${id}`;
/** Every named shape, for the documentation. New fields may be added later, so readers are not told to refuse them. */
export function answerSchemas(): Record<string, object> {
  const { schemas } = z.toJSONSchema(answers, { uri: at, io: 'output', target: 'openapi-3.0' });
  // A format such as date-time says enough, so the long pattern that checks it is left out.
  return JSON.parse(JSON.stringify(schemas, (k, v) => (k === '$id' || k === '$schema' || (k === 'pattern' && typeof v === 'string') || k === 'id' && typeof v === 'string' || (k === 'additionalProperties' && v === false) ? undefined : v)));
}
const ANSWER = 'answer';
type Answer = z.ZodType | [z.ZodType] | null;
/** Says what a route answers. Null means an empty answer. The tests check that it is true. */
export function ZAnswer(shape: Answer, status = shape ? 200 : 204) {
  const ref = (s: z.ZodType) => ({ $ref: at(answers.get(s)!.id) });
  return applyDecorators(SetMetadata(ANSWER, shape), ApiResponse({ status, description: '', ...(shape && { schema: Array.isArray(shape) ? { type: 'array', items: ref(shape[0]) } : ref(shape) }) }));
}
/** Used only in the tests: an answer that differs from its description becomes an error. */
@Injectable()
export class AnswerCheck implements NestInterceptor {
  intercept(c: ExecutionContext, next: CallHandler) {
    const shape = Reflect.getMetadata(ANSWER, c.getHandler()) as Answer | undefined;
    return shape === undefined ? next.handle() : next.handle().pipe(map((data) => {
      const sent = data === undefined ? undefined : JSON.parse(JSON.stringify(data)), r = (shape === null ? z.undefined() : Array.isArray(shape) ? z.array(shape[0]) : shape).safeParse(sent);
      if (!r.success) throw new Error(`${c.getClass().name}.${c.getHandler().name} answers something its description does not say: ${z.prettifyError(r.error)}`);
      return data;
    }));
  }
}

export const Id = (name = 'id') => Param(name, new ZodPipe(z.uuid('That ID is not valid')));

export const text = (max: number, message = 'Fill this in') => z.string().trim().min(1, message).max(max, `Use ${max} characters or fewer`);
export const email = z.string().trim().toLowerCase().max(254).pipe(z.email('Enter an email address like name@example.com'));
export const password = z.string().min(10, 'Use at least 10 characters').max(200);
export const page = z.object({ page: z.coerce.number().int().min(1).max(10_000).default(1), size: z.coerce.number().int().min(1).max(100).default(25) });
export const paged = (q: { page: number; size: number }) => ({ skip: (q.page - 1) * q.size, take: q.size });
