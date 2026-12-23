import { hash, verify } from '@node-rs/argon2';

// OWASP's recommended minimum for Argon2id: 19 MiB, 2 passes, 1 lane.
const options = { algorithm: 2, memoryCost: 19_456, timeCost: 2, parallelism: 1 };
export const hashPassword = (p: string) => hash(p, options);
const nobody = hashPassword('no account has this password');
/** Takes as long for an unknown address as for a wrong password, so the timing says nothing. */
export async function passwordMatches(stored: string | undefined, given: string): Promise<boolean> {
  const ok = await verify(stored ?? (await nobody), given);
  return ok && stored !== undefined;
}
