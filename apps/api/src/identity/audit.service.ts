import { Injectable } from '@nestjs/common';
import { requestId } from '../common/context.ts';
import type { Tx } from '../db/db.service.ts';
import type { Prisma } from '../generated/prisma/client.ts';
import type { StaffMember } from './auth.ts';

type Snapshot = Record<string, unknown> | null;
const json = (v?: Snapshot) => (v ? (JSON.parse(JSON.stringify(v)) as Prisma.InputJsonObject) : undefined);

/** Pass the same transaction as the change, so nothing happens without a record of it. */
@Injectable()
export class Audit {
  async write(tx: Tx, staff: StaffMember | 'system', action: string, entity: string, entityId: string, before?: Snapshot, after?: Snapshot) {
    const who = staff === 'system' ? { actor: 'System' } : { staffId: staff.id, actor: staff.name };
    await tx.auditLog.create({ data: { ...who, action, entity, entityId, before: json(before), after: json(after), requestId: requestId() } });
  }
}
