import { z } from 'zod';
import { named } from './common/zod.ts';
import { AttemptStatus, Currency, DeliveryStatus, DestinationKind, Environment, FulfilmentStatus, PackageKind, PaymentStatus, RefundStatus } from './generated/prisma/enums.ts';

// What the shop's routes answer. `npm run docs` puts these in openapi.json and writes the same types into packages/shop, for the website and the app.
// The tests compare every real answer with its description here, so the two cannot drift apart.
const o = z.strictObject, date = z.iso.datetime(), text = z.string(), maybe = z.string().nullable(), count = z.int(), money = z.int().describe('Paisa or cents');

// ── Shop ──
const currency = named('Currency', z.enum(Currency)), environment = named('Environment', z.enum(Environment)), payment = named('PaymentStatus', z.enum(PaymentStatus)), delivery = named('DeliveryStatus', z.enum(DeliveryStatus));
export const Price = named('Price', o({ NPR: money, USD: money }));
export const ApiCountry = named('ApiCountry', o({ slug: text, name: text, iso2: maybe }));
const place = { slug: text, name: text, kind: z.enum(DestinationKind), iso2: maybe, note: text, tags: z.array(text), covers: z.array(ApiCountry) };
const plan = {
  id: z.uuid(), slug: text, title: text, kind: z.enum(PackageKind), destination: o({ slug: text, name: text, kind: z.enum(DestinationKind), iso2: maybe }), dataMb: count.nullable(), unlimited: z.boolean(), days: count, voiceMinutes: count.nullable(), sms: count.nullable(),
  network: maybe, has5g: z.boolean().nullable(), hotspot: z.boolean().nullable(), rechargeable: z.boolean().nullable(), activation: maybe, fairUse: maybe, featured: z.boolean(),
};
export const Snapshot = named('Snapshot', o(plan).describe('A plan as it was when it was priced or bought'));
export const ApiPlan = named('ApiPlan', o({ ...plan, price: Price }));
export const ApiPlace = named('ApiPlace', o({ ...place, popular: count.nullable(), fromPrice: Price.nullable() }));
export const ApiPlacePage = named('ApiPlacePage', o({ ...place, seoTitle: maybe, seoText: maybe, alsoCoveredBy: z.array(o({ slug: text, name: text, kind: z.enum(DestinationKind) })), packages: z.array(ApiPlan) }));
export const Device = named('Device', o({ brand: text, model: text, support: z.enum(['yes', 'no', 'check']), note: maybe }));

// ── Account ──
export const Customer = named('Customer', o({ name: text, email: text, phone: maybe, marketing: z.boolean(), currency: currency.nullable().describe('What prices are shown in. Null until they choose') }));
const token = text.optional().describe('Only for the app, which asks with `x-client: app`. Send it as `Authorization: Bearer`');
export const SignedIn = named('SignedIn', o({ customer: Customer, csrfToken: maybe.describe('Null for the app, which does not need one'), token }));
export const Session = named('Session', o({ customer: Customer.nullable(), csrfToken: maybe }));
export const Saved = named('Saved', o({ customer: Customer }));
export const Refreshed = named('Refreshed', o({ token: text, expiresAt: date }));
export const Next = named('Next', o({ next: z.enum(['check_email', 'wait_for_check', 'wait_for_decision']) }));
export const SignUp = named('SignUp', o({ next: z.literal('check_email'), signUpId: z.uuid() }));
export const Friends = named('Friends', o({ on: z.boolean(), friendPercent: count, rewardPercent: count, holdDays: count, maxPerYear: count, code: maybe, friends: count, rewards: z.array(o({ code: text, percent: z.number(), endsAt: date, state: z.enum(['ready', 'used', 'ended']) })) }));
export const FriendCode = named('FriendCode', o({ works: z.boolean(), percent: z.number().nullable() }));

// ── Orders ──
const shown = o({ currency, totalMinor: money });
export const Quote = named('Quote', o({ id: z.uuid(), package: Snapshot, quantity: count, currency, subtotalMinor: money, discountMinor: money, taxIncludedMinor: money, totalMinor: money, coupon: o({ code: text, percent: z.number(), reduced: z.boolean().describe('The discount was smaller than usual, because the price has a lowest value') }).nullable(), display: shown, expiresAt: date }));
export const Placed = named('Placed', o({ number: text, accessToken: text.describe('Opens everything for a day'), followToken: text.optional().describe('Only for the app. Shows progress for 90 days, and never the QR code') }));
export const Stage = named('Stage', z.enum(['awaiting_payment', 'checking_payment', 'payment_not_completed', 'expired', 'refund_in_progress', 'refunded', 'cannot_deliver', 'preparing', 'ready']));
export const OrderLine = named('OrderLine', o({ number: text, environment, createdAt: date, stage: Stage, payment, delivery, kind: z.enum(PackageKind), package: Snapshot, quantity: count, totalMinor: money, currency, esims: z.array(o({ id: z.uuid() })) }));
export const Order = named('Order', o({
  number: text, environment, createdAt: date, access: z.enum(['link', 'full']).describe('`link`: progress only. `full`: also the name and the eSIMs'), stage: Stage, payment, fulfilment: z.enum(FulfilmentStatus), delivery,
  email: text, name: text.optional(), phone: text.optional(), esims: z.array(o({ id: z.uuid() })).optional(), kind: z.enum(PackageKind), topUpFor: o({ order: text }).nullable(), package: Snapshot, quantity: count,
  currency, subtotalMinor: money, discountMinor: money, taxIncludedMinor: money, totalMinor: money, display: shown, priceHeldUntil: date,
  payments: z.array(o({ reference: text, method: text, status: z.enum(AttemptStatus), amountMinor: money, currency, createdAt: date })), refunds: z.array(o({ status: z.enum(RefundStatus), amountMinor: money, currency, createdAt: date, completedAt: date.nullable() })),
}));
export const OrderKey = named('OrderKey', o({ accessToken: text }));

// ── Paying ──
export const Method = named('Method', o({ code: text, name: text, environment: text, automatic: z.boolean() }));
export const BankAccount = named('BankAccount', o({ bank: text, name: text, number: text, branch: text, hours: text }));
export const Started = named('Started', o({
  reference: text, expiresAt: date,
  action: z.union([o({ kind: z.literal('redirect'), url: text }), o({ kind: z.literal('form'), url: text, fields: z.record(text, text) }), o({ kind: z.literal('bank_transfer'), account: BankAccount, reference: text })]),
}));
export const Returned = named('Returned', o({ order: text, payment, attempt: z.enum(AttemptStatus) }));

// ── eSIMs ──
export const Usage = named('Usage', o({ status: z.enum(['not_active', 'active', 'finished', 'expired', 'unavailable']), unlimited: z.boolean(), totalMb: count.nullable(), remainingMb: count.nullable(), expiresAt: date.nullable(), checkedAt: date }));
export const EsimLine = named('EsimLine', o({ id: z.uuid().nullable().describe('Null while it is being prepared'), order: text, environment, package: Snapshot, orderedAt: date, stage: Stage, usage: Usage.nullable().describe('The last figure we have. Nothing new is asked') }));
export const Esim = named('Esim', o({ id: z.uuid(), iccid: text, installation: o({ activationCode: maybe, smdpAddress: maybe, confirmationCode: maybe, iosUrl: maybe, androidUrl: maybe }).nullable() }));

// ── Words and the app ──
const words = { slug: text, title: text, summary: text, seoTitle: text, seoText: text, picture: text, link: text, publishedAt: date.nullable() };
export const Listed = named('Listed', o({ ...words, body: text.optional().describe('Only in the list of questions') }));
export const Words = named('Words', o({ ...words, body: text }));
export const Testimonial = named('Testimonial', o({ id: z.uuid(), text, name: text, place: text.describe('Where they used the eSIM') }));
export const FeedbackForm = named('FeedbackForm', o({ state: z.enum(['open', 'sent', 'closed']), place: text.describe('Where they used the eSIM'), agreement: text.describe('Show these exact words beside the box that shares the comment') }));
export const Ticket = named('Ticket', o({ number: text }));
export const AppConfig = named('AppConfig', o({ oldest: o({ ios: text, android: text }).describe('Older versions must be updated before they can be used'), notices: z.array(o({ id: text, title: text, body: text })) }));
