import type { Config } from '../config.ts';
import { EsewaGateway } from './esewa.gateway.ts';
import type { PaymentGateway } from './gateway.ts';
import { KhaltiGateway } from './khalti.gateway.ts';
import { StripeGateway } from './stripe.gateway.ts';

/** The real payment companies whose settings exist. */
export const connected = (c: Pick<Config, 'khalti' | 'esewa' | 'stripe'>): PaymentGateway[] =>
  [...(c.khalti ? [new KhaltiGateway(c.khalti)] : []), ...(c.esewa ? [new EsewaGateway(c.esewa)] : []), ...(c.stripe ? [new StripeGateway(c.stripe)] : [])];
