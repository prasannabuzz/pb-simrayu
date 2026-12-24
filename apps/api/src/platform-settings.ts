import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { Db, type Tx } from './db/db.service.ts';
import type { Prisma } from './generated/prisma/client.ts';

const percent = (max: number) => z.string().regex(/^\d{1,2}(\.\d{1,3})?$/, 'Enter a percentage such as 12 or 12.5').refine((v) => Number(v) <= max, `Use ${max} or less`);
/** Business settings that staff can change. The defaults are the proposals in docs/07 and docs/09. */
export const SETTINGS = {
  pricing: z.object({ minMarginPercent: percent(90).default('12'), fxBufferPercent: percent(20).default('2'), includedTaxPercent: percent(50).default('0') }),
  fx: z.object({ holdAbovePercent: percent(50).default('3'), staleAfterHours: z.number().int().min(1).max(720).default(48) }),
  /** Warn staff when prepaid credit with a supplier falls below this. */
  suppliers: z.object({ lowCreditUsd: z.number().int().min(0).max(100_000).default(50) }),
  /** Friend codes. Off until the business has decided the reward. */
  referrals: z.object({
    on: z.boolean().default(false), friendPercent: z.number().int().min(1).max(50).default(10), rewardPercent: z.number().int().min(1).max(50).default(10),
    holdDays: z.number().int().min(0).max(120).default(30), maxPerYear: z.number().int().min(1).max(100).default(10), validDays: z.number().int().min(30).max(730).default(365),
  }),
  /** Every payment method is off until someone turns it on. */
  payment_methods: z.record(z.string(), z.boolean()).default({}),
  bank_account: z.object({ bank: z.string(), name: z.string(), number: z.string(), branch: z.string(), hours: z.string() }).nullable().default(null),
};
export type SettingKey = keyof typeof SETTINGS;
type Value<K extends SettingKey> = z.output<(typeof SETTINGS)[K]>;

@Injectable()
export class Settings {
  constructor(@Inject(Db) private readonly db: Db) {}
  async get<K extends SettingKey>(key: K, tx: Tx = this.db): Promise<Value<K>> {
    const row = await tx.setting.findUnique({ where: { key } });
    const empty = key === 'payment_methods' || key === 'bank_account' ? undefined : {};
    return SETTINGS[key].parse(row ? row.value : empty) as Value<K>;
  }
  async set<K extends SettingKey>(tx: Tx, key: K, value: Value<K>) {
    const v = SETTINGS[key].parse(value) as Prisma.InputJsonValue;
    await tx.setting.upsert({ where: { key }, create: { key, value: v }, update: { value: v } });
  }
}
