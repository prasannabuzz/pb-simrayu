import { Inject, Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { CONFIG, type Config } from '../config.ts';
import { Prisma, PrismaClient } from '../generated/prisma/client.ts';

/** Either the database or an open transaction. */
export type Tx = Prisma.TransactionClient;

@Injectable()
export class Db extends PrismaClient implements OnApplicationShutdown {
  constructor(@Inject(CONFIG) config: Config) {
    super({ adapter: new PrismaPg({ connectionString: config.databaseUrl, max: 15 }), transactionOptions: { timeout: 15_000, maxWait: 10_000 } });
  }
  // Last, after running jobs and requests have finished.
  async onApplicationShutdown() { await this.$disconnect(); }
}

/** Holds the order until the transaction ends, so two processes cannot change it at once. */
export async function lockOrder(tx: Tx, orderId: string) {
  await tx.$queryRaw`SELECT id FROM customer_order WHERE id = ${orderId}::uuid FOR UPDATE`;
  return tx.customerOrder.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
}
