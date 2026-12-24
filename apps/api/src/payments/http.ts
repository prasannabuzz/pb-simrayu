export interface Answer { status: number; body: any }

/** One request to a payment company. Throws when no clear answer came back, which never means "not paid". Bodies are not logged. */
export async function ask(url: string, init: RequestInit = {}): Promise<Answer> {
  const res = await fetch(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(15_000), headers: { accept: 'application/json', ...init.headers } });
  const text = await res.text();
  let body: unknown;
  try { body = JSON.parse(text); } catch { /* An error page. The status says enough. */ }
  return { status: res.status, body };
}
/** "1,000.0", "1500.5" or 1500.5 rupees, as paisa. Throws on anything else, so a strange amount is never taken as a payment. */
export function toMinor(amount: unknown): number {
  const text = String(amount ?? '').replaceAll(',', '').trim();
  if (!/^\d+(\.\d+)?$/.test(text)) throw new Error('The amount could not be read');
  return Math.round(Number(text) * 100);
}
export function whole(amount: unknown): number {
  if (typeof amount !== 'number' || !Number.isSafeInteger(amount)) throw new Error('The amount could not be read');
  return amount;
}
