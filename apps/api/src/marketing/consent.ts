import { hmac, safeEqual } from '../common/crypto.ts';
import type { Tx } from '../db/db.service.ts';

/** Records a yes or no to offers by email. Saying the same thing twice adds nothing. */
export async function agree(tx: Tx, customerId: string, agreed: boolean, source: 'sign_up' | 'account' | 'email_link') {
  const { count } = await tx.customer.updateMany({ where: { id: customerId, marketing: !agreed }, data: { marketing: agreed } });
  if (count) await tx.marketingConsent.create({ data: { customerId, agreed, source } });
}

// The link in an offer must work for as long as the email exists, so it is signed instead of stored. It can only stop emails.
const sign = (key: Buffer, id: string) => hmac(key.toString('hex'), `stop-emails:${id}`).slice(0, 40);
export const stopToken = (key: Buffer, id: string) => `${id}.${sign(key, id)}`;
export function readStopToken(key: Buffer, token: string): string | null {
  const [id = '', signature = ''] = token.split('.');
  return /^[0-9a-f-]{36}$/.test(id) && safeEqual(signature, sign(key, id)) ? id : null;
}
