import { conflict } from '../common/errors.ts';
import { lockOrder, type Tx } from '../db/db.service.ts';
import type { DeliveryStatus, FulfilmentStatus, PaymentStatus } from '../generated/prisma/client.ts';

// The three state diagrams in docs/08-user-flows.md. Each entry lists where a status may go next.
export const PAYMENT: Record<PaymentStatus, PaymentStatus[]> = {
  pending: ['processing', 'cancelled', 'expired'],
  processing: ['paid', 'failed', 'cancelled', 'expired', 'review'],
  // Money can arrive after we gave up waiting. It always goes to a person.
  failed: ['pending', 'processing', 'review', 'expired'],
  cancelled: ['pending', 'processing', 'review', 'expired'],
  expired: ['review'],
  review: ['paid', 'refund_pending', 'failed'],
  paid: ['refund_pending'],
  refund_pending: ['partially_refunded', 'refunded'],
  partially_refunded: ['refund_pending'],
  refunded: [],
};
export const FULFILMENT: Record<FulfilmentStatus, FulfilmentStatus[]> = {
  not_started: ['queued', 'cancelled'],
  queued: ['submitted', 'failed', 'cancelled'],
  submitted: ['fulfilled', 'queued', 'unknown', 'failed'],
  unknown: ['fulfilled', 'failed'],
  failed: ['queued', 'cancelled'],
  fulfilled: [],
  cancelled: [],
};
export const DELIVERY: Record<DeliveryStatus, DeliveryStatus[]> = {
  not_ready: ['available'],
  available: ['sent', 'send_failed', 'delivered'],
  sent: ['delivered', 'send_failed'],
  send_failed: ['sent', 'delivered'],
  delivered: [],
};

const DIMENSIONS = {
  payment: { column: 'paymentStatus', next: PAYMENT },
  fulfilment: { column: 'fulfilmentStatus', next: FULFILMENT },
  delivery: { column: 'deliveryStatus', next: DELIVERY },
} as const;
type Status = { payment: PaymentStatus; fulfilment: FulfilmentStatus; delivery: DeliveryStatus };

/**
 * The only place an order's status changes. The current status is checked inside the UPDATE, so two processes cannot both make a move.
 * Returns false when the order is already there.
 */
async function change<D extends keyof Status>(tx: Tx, dimension: D, orderId: string, to: Status[D], actor: string, detail?: string): Promise<boolean> {
  const { column, next } = DIMENSIONS[dimension];
  const o = await tx.customerOrder.findUniqueOrThrow({ where: { id: orderId } });
  const from = o[column] as Status[D];
  if (from === to) return false;
  if (!(next as Record<string, string[]>)[from]!.includes(to)) throw conflict('wrong_state', `An order cannot go from ${from} to ${to}`);
  const { count } = await tx.customerOrder.updateMany({ where: { id: orderId, [column]: from }, data: { [column]: to } });
  if (!count) throw conflict('changed_meanwhile', 'This order just changed. Reload it and try again.');
  await tx.orderEvent.create({ data: { orderId, dimension, from, to, actor, detail } });
  return true;
}
export const changePayment = (tx: Tx, id: string, to: PaymentStatus, actor: string, detail?: string) => change(tx, 'payment', id, to, actor, detail);
export const changeFulfilment = (tx: Tx, id: string, to: FulfilmentStatus, actor: string, detail?: string) => change(tx, 'fulfilment', id, to, actor, detail);
/**
 * Delivery news can arrive late, for example "sent" after the customer already opened the order. Late news is ignored.
 * The order is held first: the customer may open it just as the email is recorded as sent, and an error there would send the email again.
 */
export async function changeDelivery(tx: Tx, id: string, to: DeliveryStatus, actor: string, detail?: string): Promise<boolean> {
  const { deliveryStatus } = await lockOrder(tx, id);
  return DELIVERY[deliveryStatus].includes(to) ? change(tx, 'delivery', id, to, actor, detail) : false;
}

/** The single label staff see. The first match wins. */
export function orderLabel(o: { paymentStatus: PaymentStatus; fulfilmentStatus: FulfilmentStatus; deliveryStatus: DeliveryStatus }, refundRequested: boolean): string {
  if (o.paymentStatus === 'refunded') return 'Refunded';
  if (o.paymentStatus === 'refund_pending') return 'Refund processing';
  if (refundRequested) return 'Refund requested';
  if (o.paymentStatus === 'partially_refunded') return 'Partially refunded';
  if (o.paymentStatus === 'cancelled' || o.paymentStatus === 'expired') return 'Cancelled';
  if (o.fulfilmentStatus === 'failed') return 'Fulfilment failed';
  if (o.deliveryStatus === 'delivered') return 'Delivery completed';
  if (o.fulfilmentStatus === 'fulfilled') return 'Fulfilment successful';
  if (['queued', 'submitted', 'unknown'].includes(o.fulfilmentStatus)) return 'Supplier processing';
  if (o.paymentStatus === 'paid') return 'Payment successful';
  if (o.paymentStatus === 'processing' || o.paymentStatus === 'review') return 'Payment processing';
  return 'Pending payment';
}
