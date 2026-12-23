import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

export const randomToken = () => randomBytes(32).toString('base64url');
export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
export const hmac = (secret: string, s: string | Buffer, algorithm = 'sha256') => createHmac(algorithm, secret).update(s).digest('hex');
export const sixDigits = () => String(randomInt(0, 1_000_000)).padStart(6, '0');

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// No 0, O, 1, I or L: order numbers get read out over the phone.
const LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const randomCode = (length: number) => Array.from({ length }, () => LETTERS[randomInt(LETTERS.length)]).join('');

/** AES-256-GCM. Layout: 12-byte nonce, 16-byte tag, data. `context` ties the text to its row, so it cannot be moved to another one. */
export function encrypt(key: Buffer, text: string, context: string): Uint8Array<ArrayBuffer> {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv).setAAD(Buffer.from(context));
  const body = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return new Uint8Array(Buffer.concat([iv, c.getAuthTag(), body]));
}
export function decrypt(key: Buffer, data: Uint8Array, context: string): string {
  const b = Buffer.from(data), d = createDecipheriv('aes-256-gcm', key, b.subarray(0, 12)).setAAD(Buffer.from(context)).setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}
