import { Inject, Injectable } from '@nestjs/common';
import { CONFIG, type Config } from '../config.ts';
import { decrypt, encrypt, hmac, randomToken, sha256, sixDigits } from '../common/crypto.ts';
import { AppError } from '../common/errors.ts';
import { Db, type Tx } from '../db/db.service.ts';

type Purpose = 'sign_up' | 'order_code' | 'reset_password';
const wrong = () => new AppError(400, 'bad_code', 'That code is wrong or has expired. Ask for a new one.');
const MAX_GUESSES = 5;

/** Emailed codes and links. Each works once. */
@Injectable()
export class Tokens {
  constructor(@Inject(Db) private readonly db: Db, @Inject(CONFIG) private readonly config: Config) {}

  // Six digits are easy to guess from a plain hash, so codes are hashed with the server's secret.
  private hashCode(purpose: Purpose, subject: string, code: string) { return hmac(this.config.sessionSecret, `${purpose}:${subject}:${code}`); }

  async newCode(tx: Tx, purpose: Purpose, subject: string, minutes: number, data?: object): Promise<string> {
    const code = sixDigits();
    await tx.oneTimeToken.updateMany({ where: { purpose, subject, usedAt: null }, data: { usedAt: new Date() } });
    await tx.oneTimeToken.create({ data: { purpose, subject, tokenHash: this.hashCode(purpose, subject, code), data: data && encrypt(this.config.encryptionKey, JSON.stringify(data), subject), expiresAt: new Date(Date.now() + minutes * 60_000) } });
    return code;
  }
  async useCode<T = null>(purpose: Purpose, subject: string, code: string): Promise<T> {
    const t = await this.db.oneTimeToken.findFirst({ where: { purpose, subject, usedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: 'desc' } });
    if (!t) throw wrong();
    // The guess is counted before it is checked, so parallel guesses cannot get past the limit.
    const counted = await this.db.oneTimeToken.updateMany({ where: { id: t.id, usedAt: null, attempts: { lt: MAX_GUESSES } }, data: { attempts: { increment: 1 } } });
    if (!counted.count || t.tokenHash !== this.hashCode(purpose, subject, code)) throw wrong();
    const used = await this.db.oneTimeToken.updateMany({ where: { id: t.id, usedAt: null }, data: { usedAt: new Date() } });
    if (!used.count) throw wrong();
    return (t.data ? JSON.parse(decrypt(this.config.encryptionKey, t.data, subject)) : null) as T;
  }

  async newLink(tx: Tx, purpose: Purpose, subject: string, minutes: number): Promise<string> {
    const token = randomToken();
    await tx.oneTimeToken.updateMany({ where: { purpose, subject, usedAt: null }, data: { usedAt: new Date() } });
    await tx.oneTimeToken.create({ data: { purpose, subject, tokenHash: sha256(token), expiresAt: new Date(Date.now() + minutes * 60_000) } });
    return token;
  }
  /** Returns whose link it was. */
  async useLink(tx: Tx, purpose: Purpose, token: string): Promise<string> {
    const t = await tx.oneTimeToken.findFirst({ where: { purpose, tokenHash: sha256(token), usedAt: null, expiresAt: { gt: new Date() } } });
    const used = t && (await tx.oneTimeToken.updateMany({ where: { id: t.id, usedAt: null }, data: { usedAt: new Date() } }));
    if (!t || !used?.count) throw new AppError(400, 'bad_link', 'That link has been used or has expired. Ask for a new one.');
    return t.subject;
  }
}
