import type { LowData } from '../suppliers/adapter.ts';

export interface TemplateData {
  sign_up: { name: string; code: string };
  account_exists: { name: string };
  account_deleted: { name: string };
  reset_password: { name: string; token: string };
  order_link: { number: string; token: string };
  order_code: { number: string; code: string };
  payment_received: { number: string; total: string; token: string };
  esim_ready: { number: string; title: string; token: string; topUp: boolean };
  low_data: { number: string; title: string; token: string; level: LowData };
  feedback_ask: { number: string; place: string; token: string };
  payment_checking: { number: string };
  refund_sent: { number: string; amount: string };
  referral_reward: { name: string; code: string; percent: number; until: string };
  ticket_received: { number: string };
  ticket_reply: { number: string; text: string };
}
export type TemplateName = keyof TemplateData;
/** What an email says. How it looks is decided once, below. */
interface Message { subject: string; title: string; lines: string[]; code?: string; button?: { label: string; url: string }; after?: string }

// The secret sits after "#", which browsers never send to servers, so it stays out of logs.
const link = (web: string, number: string, token: string) => `${web}/orders/${number}#access=${token}`;
const LEVELS: Record<LowData, (plan: string) => [title: string, line: string]> = {
  data_75: (p) => ['A quarter of your data is left', `You have used 75% of the data in ${p}.`],
  data_90: (p) => ['Your data is almost used up', `You have used 90% of the data in ${p}.`],
  expires_3: (p) => ['Your plan ends in 3 days', `${p} ends in 3 days.`],
  expires_1: (p) => ['Your plan ends in 1 day', `${p} ends in 1 day.`],
};

const templates: { [T in TemplateName]: (d: TemplateData[T], web: string) => Message } = {
  sign_up: (d) => ({ subject: `${d.code} is your SIMrayu code`, title: 'Your code', lines: [`Hello ${d.name},`, 'Enter this code to finish creating your account. It works for 15 minutes.'], code: d.code, after: 'If you did not create an account, ignore this email.' }),
  account_deleted: (d) => ({ subject: 'Your SIMrayu account is deleted', title: 'Your account is deleted', lines: [`Hello ${d.name},`, 'We removed your name, email address, phone number and support messages. Your orders stay in our accounts without them, because tax records need the amounts.', 'eSIMs you already installed keep working.'], after: 'If you did not do this, answer this email straight away.' }),
  account_exists: (d, web) => ({ subject: 'You already have a SIMrayu account', title: 'You already have an account', lines: [`Hello ${d.name},`, 'Someone tried to create an account with this address. You already have one, so sign in or choose a new password.'], button: { label: 'Sign in', url: `${web}/sign-in` }, after: 'If this was not you, there is nothing to do.' }),
  reset_password: (d, web) => ({ subject: 'Choose a new SIMrayu password', title: 'Choose a new password', lines: [`Hello ${d.name},`, 'This link works for one hour, once.'], button: { label: 'Choose a password', url: `${web}/reset-password#token=${d.token}` }, after: 'If you did not ask for this, ignore this email.' }),
  order_link: (d, web) => ({ subject: `Your SIMrayu order ${d.number}`, title: `Order ${d.number}`, lines: ['Here is the link to your order.'], button: { label: 'Open your order', url: link(web, d.number, d.token) } }),
  order_code: (d) => ({ subject: `${d.code} opens your eSIM`, title: 'Your code', lines: [`Enter this code to see the QR code for order ${d.number}. It works for 10 minutes.`], code: d.code, after: 'SIMrayu staff will never ask you for this code.' }),
  payment_received: (d, web) => ({ subject: `Payment received for ${d.number}`, title: 'We have your payment', lines: [`We received ${d.total} for order ${d.number}. We are getting your eSIM ready and will email you again.`], button: { label: 'Follow your order', url: link(web, d.number, d.token) } }),
  esim_ready: (d, web) => ({
    subject: d.topUp ? `Data added: ${d.title}` : `Your eSIM is ready: ${d.title}`, title: d.topUp ? 'Your data was added' : 'Your eSIM is ready',
    lines: [d.title, d.topUp ? 'The data is on your eSIM. There is nothing to install.' : 'Install it on Wi-Fi before you leave. Your QR code is on your order page.'], button: { label: d.topUp ? 'Open your order' : 'See your QR code', url: link(web, d.number, d.token) },
  }),
  low_data: (d, web) => { const [title, line] = LEVELS[d.level](d.title); return { subject: `${title}: order ${d.number}`, title, lines: [line, 'Open your order to see what is left and whether you can add more.'], button: { label: 'Open your order', url: link(web, d.number, d.token) } }; },
  feedback_ask: (d, web) => ({ subject: `How was your eSIM for ${d.place}?`, title: 'How was your trip?', lines: [`You used a SIMrayu eSIM for ${d.place}. How did it go? Choose from one to five stars, and add a few words if you like.`], button: { label: 'Tell us how it went', url: `${web}/feedback/${d.number}#access=${d.token}` }, after: 'We ask only once about an order, and you don’t have to answer.' }),
  payment_checking: (d) => ({ subject: `We are checking your payment for ${d.number}`, title: 'We are checking your payment', lines: ['We received your payment details and a person is checking them. Please do not pay again. We will email you when it is done.'] }),
  refund_sent: (d) => ({ subject: `Refund for ${d.number}`, title: 'We sent your refund', lines: [`We returned ${d.amount} for order ${d.number}. Your bank or wallet may take a few days to show it.`] }),
  referral_reward: (d, web) => ({ subject: `Thank you: ${d.percent}% off your next eSIM`, title: 'Your friend is connected', lines: [`Hello ${d.name},`, `A friend bought an eSIM with your code. To say thank you, here is ${d.percent}% off your next one. Enter ${d.code} at checkout, with this email address. It works once, until ${d.until}.`], button: { label: 'Find a plan', url: `${web}/destinations` }, after: 'You can also find this code in your account, under Invite friends.' }),
  ticket_received: (d) => ({ subject: `We have your message: ${d.number}`, title: 'We have your message', lines: [`Your reference is ${d.number}. A person will read your message and answer by email.`], after: 'If you did not write to us, ignore this email.' }),
  ticket_reply: (d, web) => ({ subject: `SIMrayu support: ${d.number}`, title: 'An answer to your message', lines: d.text.split(/\n{2,}/), button: { label: 'Reply', url: `${web}/contact?ticket=${d.number}` }, after: 'SIMrayu staff will never ask for your password, card number or sign-in code.' }),
};

export function render<T extends TemplateName>(name: T, data: TemplateData[T], web: string) {
  const m = templates[name](data, web);
  return { subject: m.subject, body: asText(m), html: asHtml(m) };
}
const asText = (m: Message) => [...m.lines, m.code && `Your code is ${m.code}.`, m.button && `${m.button.label}:\n${m.button.url}`, m.after].filter(Boolean).join('\n\n');

export const LOGO_CID = 'logo@simrayu';
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const FONT = "font-family:Outfit,'Segoe UI',Helvetica,Arial,sans-serif";
/** Tables and inline styles, because many email apps ignore everything else. Every value is escaped. */
function asHtml(m: Message): string {
  const e = escapeHtml, p = (s: string, style = '') => `<p style="margin:0 0 16px;${style}">${e(s)}</p>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>${e(m.subject)}</title></head>
<body style="margin:0;background:#eef8f2;color:#003522;${FONT};font-size:17px;line-height:1.5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef8f2"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;text-align:left"><tr><td style="padding:0 0 20px"><img src="cid:${LOGO_CID}" width="164" height="44" alt="SIMrayu" style="display:block;border:0"></td></tr>
<tr><td style="background:#ffffff;border-radius:20px;padding:32px 28px">
<h1 style="margin:0 0 16px;font-size:26px;line-height:1.2;font-weight:700;color:#003522">${e(m.title)}</h1>
${m.lines.map((l) => p(l)).join('\n')}
${m.code ? p(m.code, 'font-size:34px;font-weight:700;letter-spacing:6px') : ''}
${m.button ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 20px"><tr><td style="background:#005f35;border-radius:999px"><a href="${e(m.button.url)}" style="display:inline-block;padding:14px 26px;color:#ffffff;font-weight:600;text-decoration:none">${e(m.button.label)}</a></td></tr></table>` : ''}
${m.after ? p(m.after, 'font-size:15px') : ''}
</td></tr></table></td></tr></table></body></html>`;
}
