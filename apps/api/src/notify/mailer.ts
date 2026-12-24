import { readFileSync } from 'node:fs';
import { Inject, Injectable, type OnApplicationShutdown } from '@nestjs/common';
import nodemailer, { type TransportOptions, type Transporter } from 'nodemailer';
import { CONFIG, type Config } from '../config.ts';
import { Db } from '../db/db.service.ts';
import { LOGO_CID } from './templates.ts';

export interface Mail { id: string; to: string; subject: string; body: string; html: string }
export abstract class Mailer { abstract send(mail: Mail): Promise<void> }
/** A copy of the official logo, kept in step by scripts/sync-brand.mjs. */
export const LOGO = readFileSync(new URL('../../assets/email-logo.png', import.meta.url));

/** Keeps messages in the database so they can be read at /v1/mock/mail. An address starting with "bounce" always fails. */
@Injectable()
export class MockMailer extends Mailer {
  constructor(@Inject(Db) private readonly db: Db, @Inject(CONFIG) private readonly config: Config) { super(); }
  async send(mail: Mail) {
    if (!this.config.local) throw new Error('No email provider is connected for this address');
    if (mail.to.startsWith('bounce')) throw new Error('Address refused');
    await this.db.mockState.upsert({ where: { key: `mail:${mail.id}` }, create: { key: `mail:${mail.id}`, value: { ...mail } }, update: {} });
  }
}

/** Sends through any provider that offers SMTP. Outside production, only people on the list get real email. */
export class SmtpMailer extends Mailer implements OnApplicationShutdown {
  private readonly transport: Transporter;
  private readonly domain: string;
  constructor(private readonly email: NonNullable<Config['email']>, private readonly others: Mailer) {
    super();
    const { protocol, hostname } = new URL(email.smtpUrl);
    // Without TLS, order links and codes could be read on the way. Only a mail server on this computer may skip it.
    const requireTLS = protocol === 'smtp:' && !['localhost', '127.0.0.1'].includes(hostname);
    this.transport = nodemailer.createTransport({ url: email.smtpUrl, requireTLS, connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 60_000, disableFileAccess: true, disableUrlAccess: true } as TransportOptions);
    this.domain = /@([\w.-]+)>?\s*$/.exec(email.from)?.[1] ?? 'simrayu.invalid';
  }
  onApplicationShutdown() { this.transport.close(); }

  async send(mail: Mail) {
    if (!this.mayReceive(mail.to)) return this.others.send(mail);
    await this.transport.sendMail({
      from: this.email.from, to: { name: '', address: mail.to }, subject: mail.subject, text: mail.body, html: mail.html,
      // The same ID on a second try lets mail servers drop the copy.
      messageId: `<${mail.id}@${this.domain}>`, headers: { 'auto-submitted': 'auto-generated' },
      attachments: [{ filename: 'simrayu.png', content: LOGO, contentType: 'image/png', cid: LOGO_CID, contentDisposition: 'inline' }],
    });
  }
  private mayReceive(to: string) { const { onlyTo } = this.email, a = to.toLowerCase(); return !onlyTo.length || onlyTo.some((x) => (x.startsWith('@') ? a.endsWith(x) : a === x)); }
}
