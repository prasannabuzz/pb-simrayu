import { Inject, Injectable } from '@nestjs/common';
import { notFound } from '../common/errors.ts';
import { CONFIG, type Config, environmentAllowed } from '../config.ts';
import type { Environment } from '../generated/prisma/client.ts';
import type { SupplierAdapter } from './adapter.ts';

export const ADAPTERS = Symbol('supplier adapters');

/** Refuses to start if a supplier connection does not belong in this deployment. */
@Injectable()
export class Suppliers {
  private readonly byCode = new Map<string, SupplierAdapter>();
  constructor(@Inject(ADAPTERS) adapters: SupplierAdapter[], @Inject(CONFIG) config: Config) {
    for (const a of adapters) {
      if (!environmentAllowed(config.env, a.environment)) throw new Error(`Supplier "${a.code}" is ${a.environment}, which is not allowed when APP_ENV is ${config.env}`);
      this.byCode.set(a.code, a);
    }
  }
  all() { return [...this.byCode.values()]; }
  /** Can this stored supplier be used now? No, if its credentials were removed or belong to another environment. */
  connected(s: { code: string; environment: Environment }) { return this.byCode.get(s.code)?.environment === s.environment; }
  /** The connection for a supplier in our database. Sandbox data must never meet production credentials. */
  for(s: { code: string; environment: Environment }): SupplierAdapter {
    if (!this.connected(s)) throw new Error(`Supplier "${s.code}" (${s.environment}) is not connected`);
    return this.byCode.get(s.code)!;
  }
  get(code: string): SupplierAdapter {
    const a = this.byCode.get(code);
    if (!a) throw notFound('Supplier');
    return a;
  }
}
