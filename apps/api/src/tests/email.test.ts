import assert from 'node:assert/strict';
import { createServer, type AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { type Mail, Mailer, SmtpMailer } from '../notify/mailer.ts';
import { render, type TemplateData, type TemplateName } from '../notify/templates.ts';

/** The smallest mail server that works. */
const received: { to: string[]; data: string }[] = [];
const server = createServer((c) => {
  let reading = false, text = '', to: string[] = [];
  c.write('220 test\r\n');
  c.on('error', () => {});
  c.on('data', (d) => {
    text += d;
    for (;;) {
      if (reading) { const end = text.indexOf('\r\n.\r\n'); if (end < 0) return; received.push({ to, data: text.slice(0, end) }); text = text.slice(end + 5); reading = false; to = []; c.write('250 ok\r\n'); continue; }
      const i = text.indexOf('\r\n');
      if (i < 0) return;
      const line = text.slice(0, i); text = text.slice(i + 2);
      if (/^RCPT/i.test(line)) to.push(line);
      if (/^DATA/i.test(line)) { reading = true; c.write('354 go\r\n'); } else if (/^QUIT/i.test(line)) c.end('221 bye\r\n'); else c.write('250 ok\r\n');
    }
  });
});
before(() => new Promise<void>((r) => server.listen(0, '127.0.0.1', r)));
after(() => { server.close(); });
class Inbox extends Mailer { kept: Mail[] = []; async send(m: Mail) { this.kept.push(m); } }
const web = 'https://shop.example.com';
const samples: { [T in TemplateName]: TemplateData[T] } = {
  sign_up: { name: 'Asha', code: '123456' }, account_deleted: { name: 'Sample' }, account_exists: { name: 'Asha' }, reset_password: { name: 'Asha', token: 'tok' }, order_link: { number: 'SR-1', token: 'tok' }, order_code: { number: 'SR-1', code: '654321' },
  payment_received: { number: 'SR-1', total: 'NPR 680', token: 'tok' }, esim_ready: { number: 'SR-1', title: 'India 5 GB', token: 'tok', topUp: false }, low_data: { number: 'SR-1', title: 'India 5 GB', token: 'tok', level: 'data_90' }, feedback_ask: { number: 'SR-1', place: 'India', token: 'tok' }, payment_checking: { number: 'SR-1' }, refund_sent: { number: 'SR-1', amount: 'NPR 680' }, referral_reward: { name: 'Asha', code: 'ABCDEFGH23', percent: 10, until: '24 December 2027' }, ticket_received: { number: 'T-ABC2345' }, ticket_reply: { number: 'T-ABC2345', text: 'We checked.\n\n<b>All is well.</b>' },
};

test('real email goes only to people on the list; everyone else stays in the test inbox', async () => {
  const inbox = new Inbox(), mailer = new SmtpMailer({ smtpUrl: `smtp://127.0.0.1:${(server.address() as AddressInfo).port}`, from: 'SIMrayu <orders@shop.example.com>', onlyTo: ['me@example.com', '@team.example.com'] }, inbox);
  const m = { id: 'mail-1', ...render('esim_ready', samples.esim_ready, web) };
  await mailer.send({ ...m, to: 'Me@example.com' });
  await mailer.send({ ...m, to: 'anyone@team.example.com' });
  await mailer.send({ ...m, to: 'customer@example.com' });
  await mailer.send({ ...m, to: 'x@evilteam.example.com' });
  mailer.onApplicationShutdown();
  assert.equal(received.length, 2);
  assert.deepEqual(inbox.kept.map((x) => x.to), ['customer@example.com', 'x@evilteam.example.com']);
  assert.match(received[0]!.data, /Message-ID: <mail-1@shop\.example\.com>/i);
  assert.match(received[0]!.data, /Content-Type: text\/plain/i);
  assert.match(received[0]!.data, /Content-ID: <logo@simrayu>/i);
});
test('one address is one address', async () => {
  const before = received.length, mailer = new SmtpMailer({ smtpUrl: `smtp://127.0.0.1:${(server.address() as AddressInfo).port}`, from: 'orders@shop.example.com', onlyTo: [] }, new Inbox());
  await mailer.send({ id: 'mail-2', ...render('order_link', samples.order_link, web), to: 'a@example.com, b@example.com' }).catch(() => {});
  mailer.onApplicationShutdown();
  assert.ok(received.slice(before).every((r) => r.to.length === 1));
});
test('a provider that cannot be reached is an error, so the email is tried again', async () => {
  const mailer = new SmtpMailer({ smtpUrl: 'smtp://127.0.0.1:9', from: 'orders@shop.example.com', onlyTo: [] }, new Inbox());
  await assert.rejects(mailer.send({ id: 'mail-3', ...render('order_link', samples.order_link, web), to: 'a@example.com' }));
});
test('every email has a subject, a text version and a designed version with the same link', () => {
  for (const name of Object.keys(samples) as TemplateName[]) {
    const m = render(name, samples[name], web), url = /https:\S+/.exec(m.body)?.[0];
    assert.ok(m.subject && m.body && m.html.startsWith('<!doctype html>'), name);
    if (url) assert.ok(m.html.includes(`href="${url}"`), name);
    assert.doesNotMatch(m.html, /undefined|LPA:/, name);
  }
});
test('names cannot add anything to an email', () => {
  const { html } = render('sign_up', { name: '<img src=x onerror=1>"', code: '123456' }, web);
  assert.doesNotMatch(html, /<img src=x/);
});
