/** Remembers the access token. Shared between processes, because Airalo gives out only three a minute. */
export interface TokenCache { get(): Promise<string | null>; set(token: string, seconds: number): Promise<void> }
export interface AiraloAccount { clientId: string; clientSecret: string; environment: 'sandbox' | 'production'; baseUrl: string }
export interface Answer { status: number; body: any; retryAfterMs?: number }
interface Request { query?: Record<string, string>; form?: Record<string, string | string[]>; json?: object; timeoutMs?: number }

/** Airalo never received the request, or refused it before looking at it. Nothing can have been ordered. */
export class NotSent extends Error {
  constructor(readonly why: 'blocked' | 'rate_limited' | 'maintenance', message: string, readonly retryAfterMs?: number) { super(message); }
}
/** The request may have arrived, but no clear answer came back. */
export class NoAnswer extends Error {}

/** Problems that can only happen before a connection exists. "Unreachable" errors are left out, because they can also happen later. */
const NEVER_CONNECTED = new Set(['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'UND_ERR_CONNECT_TIMEOUT']);
const TOKEN_LIFE_SECONDS = 23 * 3600; // The text says 24 hours. The example shows a year. The shorter one is safe.

/** Speaks HTTP to Airalo: signs in, renews the token, and tells "never sent" apart from "no answer". Bodies are never logged, because they hold QR codes. */
export class AiraloClient {
  private signingIn?: Promise<string>;
  constructor(private readonly account: AiraloAccount, private readonly tokens: TokenCache) {}

  async call(method: 'GET' | 'POST', path: string, r: Request = {}): Promise<Answer> {
    const token = await this.token();
    const answer = await this.send(method, path, r, token);
    if (answer.status !== 401) return answer;
    // Refused at the door, so asking again is safe. Another process may already have a newer token.
    const again = await this.send(method, path, r, await this.token(token));
    if (again.status === 401) throw new NotSent('blocked', 'Airalo does not accept our credentials');
    return again;
  }

  private async token(refused?: string): Promise<string> {
    const known = await this.tokens.get();
    if (known && known !== refused) return known;
    return (this.signingIn ??= this.signIn().finally(() => { this.signingIn = undefined; }));
  }
  private async signIn(): Promise<string> {
    const { clientId, clientSecret } = this.account;
    let a: Answer;
    try { a = await this.send('POST', '/v2/token', { form: { client_id: clientId, client_secret: clientSecret, grant_type: 'client_credentials' } }); }
    catch (e) { throw e instanceof NotSent ? e : new NotSent('maintenance', 'Airalo did not answer our sign-in'); }
    const token = a.body?.data?.access_token;
    if (a.status === 200 && typeof token === 'string' && token) {
      await this.tokens.set(token, Math.min(TOKEN_LIFE_SECONDS, Math.max(60, Number(a.body.data.expires_in) - 300 || TOKEN_LIFE_SECONDS)));
      return token;
    }
    if (a.status === 429) throw new NotSent('rate_limited', 'Too many sign-ins to Airalo', a.retryAfterMs ?? 60_000);
    if (a.status >= 500 || a.status === 200) throw new NotSent('maintenance', `Airalo's sign-in answered ${a.status}`);
    throw new NotSent('blocked', 'Airalo does not accept our credentials');
  }

  private async send(method: string, path: string, r: Request, token?: string): Promise<Answer> {
    const url = new URL(path, this.account.baseUrl);
    for (const [k, v] of Object.entries(r.query ?? {})) url.searchParams.set(k, v);
    let body: FormData | string | undefined;
    if (r.form) { body = new FormData(); for (const [k, v] of Object.entries(r.form)) for (const one of [v].flat()) body.append(k, one); }
    if (r.json) body = JSON.stringify(r.json);
    try {
      const res = await fetch(url, { method, body, redirect: 'error', signal: AbortSignal.timeout(r.timeoutMs ?? 20_000), headers: { accept: 'application/json', ...(token && { authorization: `Bearer ${token}` }), ...(r.json && { 'content-type': 'application/json' }) } });
      const text = await res.text(), wait = Number(res.headers.get('retry-after'));
      let parsed: unknown;
      try { parsed = JSON.parse(text); } catch { /* An error page. The status says enough. */ }
      return { status: res.status, body: parsed, ...(wait > 0 && { retryAfterMs: wait * 1000 }) };
    } catch (e) {
      const cause = (e as { cause?: { code?: string } }).cause?.code;
      if (cause && NEVER_CONNECTED.has(cause)) throw new NotSent('maintenance', 'Could not connect to Airalo');
      throw new NoAnswer('No clear answer from Airalo');
    }
  }
}
