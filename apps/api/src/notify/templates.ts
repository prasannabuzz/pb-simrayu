// Plain text for now. Designed emails come with the email provider in Phase 4.
export interface TemplateData {
  sign_up: { name: string; code: string };
  account_exists: { name: string };
  reset_password: { name: string; token: string };
  order_link: { number: string; token: string };
  order_code: { number: string; code: string };
  payment_received: { number: string; total: string; token: string };
  esim_ready: { number: string; title: string; token: string; topUp: boolean };
  payment_checking: { number: string };
  refund_sent: { number: string; amount: string };
}
export type TemplateName = keyof TemplateData;
// The secret sits after "#", which browsers never send to servers, so it stays out of logs.
const link = (web: string, number: string, token: string) => `${web}/orders/${number}#access=${token}`;

export const templates: { [T in TemplateName]: (d: TemplateData[T], web: string) => { subject: string; body: string } } = {
  sign_up: (d) => ({ subject: `${d.code} is your SIMrayu code`, body: `Hello ${d.name},\n\nYour code is ${d.code}. It works for 15 minutes.\n\nIf you did not create an account, ignore this email.` }),
  account_exists: (d, web) => ({ subject: 'You already have a SIMrayu account', body: `Hello ${d.name},\n\nSomeone tried to create an account with this address. You already have one, so sign in or choose a new password:\n${web}/sign-in\n\nIf this was not you, there is nothing to do.` }),
  reset_password: (d, web) => ({ subject: 'Choose a new SIMrayu password', body: `Hello ${d.name},\n\nChoose a new password here. The link works for one hour, once:\n${web}/reset-password#token=${d.token}\n\nIf you did not ask for this, ignore this email.` }),
  order_link: (d, web) => ({ subject: `Your SIMrayu order ${d.number}`, body: `Open your order:\n${link(web, d.number, d.token)}` }),
  order_code: (d) => ({ subject: `${d.code} opens your eSIM`, body: `Enter ${d.code} to see the QR code for order ${d.number}. It works for 10 minutes.\n\nSIMrayu staff will never ask you for this code.` }),
  payment_received: (d, web) => ({ subject: `Payment received for ${d.number}`, body: `We have your payment of ${d.total}. We are getting your eSIM ready and will email you again.\n\nFollow your order:\n${link(web, d.number, d.token)}` }),
  esim_ready: (d, web) => ({ subject: d.topUp ? `Data added: ${d.title}` : `Your eSIM is ready: ${d.title}`, body: `${d.topUp ? 'The data is on your eSIM. There is nothing to install.' : 'Install it on Wi-Fi before you leave. Open your order to see the QR code:'}\n${link(web, d.number, d.token)}` }),
  payment_checking: (d) => ({ subject: `We are checking your payment for ${d.number}`, body: 'We received your payment details and a person is checking them. Please do not pay again. We will email you when it is done.' }),
  refund_sent: (d) => ({ subject: `Refund for ${d.number}`, body: `We returned ${d.amount}. Your bank or wallet may take a few days to show it.` }),
};
