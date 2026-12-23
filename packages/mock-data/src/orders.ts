// Order states from docs/08-user-flows.md. Three separate dimensions, never merged in storage.
export type PaymentStatus = 'pending' | 'processing' | 'paid' | 'failed' | 'cancelled' | 'expired' | 'review' | 'refund_pending' | 'partially_refunded' | 'refunded';
export type FulfilmentStatus = 'not_started' | 'queued' | 'submitted' | 'unknown' | 'fulfilled' | 'failed' | 'cancelled';
export type DeliveryStatus = 'not_ready' | 'available' | 'sent' | 'send_failed' | 'delivered';
export interface OrderStatuses { payment: PaymentStatus; fulfilment: FulfilmentStatus; delivery: DeliveryStatus; refundRequested?: boolean }

export type Tone = 'good' | 'info' | 'warn' | 'bad' | 'neutral';

/** The single label staff see. First match wins. */
export function orderLabel(o: OrderStatuses): { label: string; tone: Tone } {
  if (o.payment === 'refunded') return { label: 'Refunded', tone: 'neutral' };
  if (o.payment === 'refund_pending') return { label: 'Refund processing', tone: 'warn' };
  if (o.refundRequested) return { label: 'Refund requested', tone: 'warn' };
  if (o.payment === 'partially_refunded') return { label: 'Partially refunded', tone: 'neutral' };
  if (o.payment === 'cancelled' || o.payment === 'expired') return { label: 'Cancelled', tone: 'neutral' };
  if (o.fulfilment === 'failed') return { label: 'Fulfilment failed', tone: 'bad' };
  if (o.delivery === 'delivered') return { label: 'Delivery completed', tone: 'good' };
  if (o.fulfilment === 'fulfilled') return { label: 'Fulfilment successful', tone: o.delivery === 'send_failed' ? 'bad' : 'good' };
  if (['queued', 'submitted', 'unknown'].includes(o.fulfilment)) return { label: 'Supplier processing', tone: o.fulfilment === 'unknown' ? 'bad' : 'info' };
  if (o.payment === 'paid') return { label: 'Payment successful', tone: 'info' };
  if (o.payment === 'processing' || o.payment === 'review') return { label: 'Payment processing', tone: o.payment === 'review' ? 'bad' : 'info' };
  return { label: 'Pending payment', tone: 'warn' };
}

export const paymentTone: Record<PaymentStatus, Tone> = { pending: 'warn', processing: 'info', paid: 'good', failed: 'bad', cancelled: 'neutral', expired: 'neutral', review: 'bad', refund_pending: 'warn', partially_refunded: 'neutral', refunded: 'neutral' };
export const fulfilmentTone: Record<FulfilmentStatus, Tone> = { not_started: 'neutral', queued: 'info', submitted: 'info', unknown: 'bad', fulfilled: 'good', failed: 'bad', cancelled: 'neutral' };
export const deliveryTone: Record<DeliveryStatus, Tone> = { not_ready: 'neutral', available: 'info', sent: 'info', send_failed: 'bad', delivered: 'good' };
export const words = (s: string) => { const t = s.replaceAll('_', ' '); return t[0].toUpperCase() + t.slice(1); };
