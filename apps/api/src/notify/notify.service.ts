import { Inject, Injectable } from '@nestjs/common';
import { decrypt, encrypt } from '../common/crypto.ts';
import { CONFIG, type Config } from '../config.ts';
import { Db, type Tx } from '../db/db.service.ts';
import { Jobs } from '../jobs/jobs.service.ts';
import { Mailer } from './mailer.ts';
import { render, type TemplateData, type TemplateName } from './templates.ts';
import { changeDelivery } from '../orders/states.ts';

/** Stands where the address of a deleted account was. The ending .invalid can never receive email. */
export const DELETED = 'deleted@deleted.invalid';

/** Messages to customers. They are queued with the change that causes them, and sent by the worker. */
@Injectable()
export class Notify {
  constructor(@Inject(Db) private readonly db: Db, @Inject(Jobs) private readonly jobs: Jobs, @Inject(CONFIG) private readonly config: Config, @Inject(Mailer) private readonly mailer: Mailer) {
    jobs.on('notify', (p, j) => this.send(p.notificationId, j.attempts));
  }

  async queue<T extends TemplateName>(tx: Tx, template: T, to: string, data: TemplateData[T], orderId?: string) {
    if (to === DELETED) return;
    const n = await tx.notification.create({ data: { template, recipient: to, orderId } });
    // Messages can hold sign-in codes and order links, so the contents are encrypted until they are sent.
    await tx.notification.update({ where: { id: n.id }, data: { payload: encrypt(this.config.encryptionKey, JSON.stringify(data), n.id) } });
    await this.jobs.add(tx, 'notify', { notificationId: n.id });
  }

  private async send(id: string, attempts: number) {
    const n = await this.db.notification.findUniqueOrThrow({ where: { id } });
    if (n.status === 'sent' || !n.payload) return;
    const data = JSON.parse(decrypt(this.config.encryptionKey, n.payload, id));
    const message = render(n.template as TemplateName, data, this.config.origins.web);
    try {
      await this.mailer.send({ id, to: n.recipient, ...message });
    } catch (e) {
      const gaveUp = attempts >= 5;
      await this.db.$transaction(async (tx) => {
        await tx.notification.update({ where: { id }, data: { attempts, status: gaveUp ? 'failed' : 'queued' } });
        if (!gaveUp) return;
        if (n.template === 'esim_ready' && n.orderId) await changeDelivery(tx, n.orderId, 'send_failed', 'system', 'The email could not be sent');
        await this.jobs.alert(tx, 'email_failed', 'normal', `Could not send "${n.template}"`, `mail:${id}`, n.orderId ?? undefined);
      });
      if (gaveUp) return;
      throw e;
    }
    await this.db.$transaction(async (tx) => {
      await tx.notification.update({ where: { id }, data: { status: 'sent', attempts, sentAt: new Date(), payload: null, ...(n.template === 'account_deleted' && { recipient: DELETED }) } });
      if (n.template === 'esim_ready' && n.orderId) await changeDelivery(tx, n.orderId, 'sent', 'system');
    });
  }
}
