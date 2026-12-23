import { Inject, Injectable } from '@nestjs/common';
import { notFound } from '../common/errors.ts';
import { CONFIG, type Config, environmentAllowed } from '../config.ts';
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
  get(code: string): SupplierAdapter {
    const a = this.byCode.get(code);
    if (!a) throw notFound('Supplier');
    return a;
  }
}
