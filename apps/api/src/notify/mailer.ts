import { Inject, Injectable } from '@nestjs/common';
import { CONFIG, type Config } from '../config.ts';
import { Db } from '../db/db.service.ts';

export interface Mail { id: string; to: string; subject: string; body: string }
export abstract class Mailer { abstract send(mail: Mail): Promise<void> }

/** Keeps messages in the database so they can be read at /v1/mock/mail. An address starting with "bounce" always fails. */
@Injectable()
export class MockMailer extends Mailer {
  constructor(@Inject(Db) private readonly db: Db, @Inject(CONFIG) private readonly config: Config) { super(); }
  async send(mail: Mail) {
    if (!this.config.local) throw new Error('No email provider is connected');
    if (mail.to.startsWith('bounce')) throw new Error('Address refused');
    await this.db.mockState.upsert({ where: { key: `mail:${mail.id}` }, create: { key: `mail:${mail.id}`, value: { ...mail } }, update: {} });
  }
}
