import { z } from 'zod';
import { AppError, conflict, isUniqueViolation } from '../common/errors.ts';
import { email, password, text } from '../common/zod.ts';
import type { Db } from '../db/db.service.ts';
import { Audit } from './audit.service.ts';
import { hashPassword } from './passwords.ts';
import { DEFAULT_ROLES, PERMISSIONS } from './permissions.ts';

export const firstAdministrator = z.object({ email, name: text(100), password });
const ADMINISTRATOR = 'Super Administrator';

/**
 * Creates the person who can then add everyone else in Operations. Works only while nobody can manage staff,
 * so it cannot be used later to slip in another administrator. Two-factor is set up at the first sign-in, as for all staff.
 */
export async function createFirstAdministrator(db: Db, input: z.input<typeof firstAdministrator>) {
  const { password: chosen, ...who } = firstAdministrator.parse(input), passwordHash = await hashPassword(chosen);
  try {
    return await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('first-administrator'))`; // Two runs at once make one administrator.
      if (await tx.staffUser.count({ where: { active: true, roles: { some: { permissions: { has: 'users.manage' } } } } })) throw conflict('has_administrator', 'There is already an administrator. They can add staff in Operations, under Staff and roles.');
      // A new database has no roles yet. Roles that staff have since edited or removed stay as they are.
      if (!(await tx.role.count())) await tx.role.createMany({ data: Object.entries(DEFAULT_ROLES).map(([name, permissions]) => ({ name, permissions })) });
      const role = await tx.role.upsert({ where: { name: ADMINISTRATOR }, create: { name: ADMINISTRATOR, permissions: [...PERMISSIONS] }, update: { permissions: [...PERMISSIONS] } });
      const s = await tx.staffUser.create({ data: { ...who, passwordHash, roles: { connect: { id: role.id } } } });
      await new Audit().write(tx, 'system', 'staff.first_administrator', 'staff', s.id, null, { ...who, roles: [ADMINISTRATOR] });
      return { id: s.id, email: s.email, name: s.name };
    });
  } catch (e) { throw isUniqueViolation(e) ? new AppError(409, 'email_taken', 'A staff account that is switched off already uses that address. Use another one.') : e; }
}
