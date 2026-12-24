'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Button, Input, Logo, Notice, ToastProvider } from '../index';
import { Card, Empty } from './blocks';
import { api, ApiError, messageOf, onSignedOut, setApi, setCsrf, type Loaded, type Me } from './client';

interface Staff { me: Me; can: (permission: string) => boolean; signOut: () => Promise<void> }
const Ctx = createContext<Staff | null>(null);
export const useStaff = () => useContext(Ctx)!;
/** Shows its children only to roles that may use them. The API checks again. */
export const Can = ({ do: permission, children }: { do: string; children: ReactNode }) => (useStaff().can(permission) ? children : null);

function Frame({ product, title, sub, children }: { product: string; title: string; sub?: string; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { document.title = `${title} | SIMrayu ${product}`; }, [title, product]);
  return (
    <main id="main" className="mx-auto min-h-dvh w-full max-w-[520px] px-4 py-12 sm:py-20">
      <p className="mb-8 flex items-center gap-3.5"><Logo width={132} /><span className="border-l border-pine/30 pl-3.5 text-[15px] font-semibold text-pine">{product}</span></p>
      <h1 ref={heading} className="text-4xl leading-tight">{title}</h1>{sub && <p className="mt-2 text-[17px] text-muted">{sub}</p>}
      <Card className="mt-6 p-5 sm:p-8">{children}</Card>
    </main>
  );
}
const codeField = { inputMode: 'numeric', autoComplete: 'one-time-code', maxLength: 6 } as const;

function SignIn({ product, note, onDone }: { product: string; note: string; onDone: () => Promise<void> }) {
  const [v, setV] = useState({ email: '', password: '', code: '' }), [ask, setAsk] = useState(false), [err, setErr] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false);
  const field = (k: keyof typeof v) => ({ value: v[k], error: err[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => { setV({ ...v, [k]: e.target.value }); setErr({}); } });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!/^\S+@\S+\.\S+$/.test(v.email.trim())) bad.email = 'Enter your work email address';
    if (!v.password) bad.password = 'Enter your password';
    if (ask && !/^\d{6}$/.test(v.code.trim())) bad.code = 'Enter the 6 digits from your app';
    setErr(bad); if (Object.keys(bad).length) return;
    setBusy(true);
    try { await api('/staff/login', { email: v.email, password: v.password, ...(ask && { code: v.code.trim() }) }); await onDone(); }
    catch (x) {
      if (x instanceof ApiError && x.code === 'code_required') setAsk(true);
      else setErr(x instanceof ApiError && x.code === 'bad_code' ? { code: x.message } : { form: messageOf(x) });
      setBusy(false);
    }
  };
  return <Frame product={product} title="Staff sign in" sub={note || undefined}><form noValidate method="post" className="space-y-5" onSubmit={submit}>
    <Input label="Work email" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} readOnly={ask} {...field('email')} />
    <Input label="Password" type="password" autoComplete="current-password" readOnly={ask} {...field('password')} />
    {ask && <Input label="Code from your authenticator app" autoFocus {...codeField} {...field('code')} />}
    {err.form && <Notice tone="bad">{err.form}</Notice>}
    <Button type="submit" className="w-full" disabled={busy}>{busy ? 'One moment' : 'Sign in'}</Button>
    {ask && <Button variant="quiet" className="w-full" onClick={() => { setAsk(false); setErr({}); setV({ ...v, code: '' }); }}>Use a different account</Button>}
    <p className="text-[15px] text-muted">Forgotten your password or lost your phone? Ask an administrator.</p>
  </form></Frame>;
}

/** Everyone must do this once, at their first sign-in. */
function TwoFactor({ product, onDone, signOut }: { product: string; onDone: () => Promise<void>; signOut: () => Promise<void> }) {
  const [setup, setSetup] = useState<{ secret: string; uri: string }>(), [code, setCode] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), asked = useRef(false);
  // Asking twice would replace the secret that is already on the screen.
  useEffect(() => { if (asked.current) return; asked.current = true; api<{ secret: string; uri: string }>('/staff/two-factor', {}).then(setSetup, (e) => setErr(messageOf(e))); }, []);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.trim())) { setErr('Enter the 6 digits from your app'); return; }
    setBusy(true);
    try { await api('/staff/two-factor/confirm', { code: code.trim() }); await onDone(); } catch (x) { setErr(messageOf(x)); setBusy(false); }
  };
  return <Frame product={product} title="Set up two-factor sign-in" sub="You need this once. After that, each sign-in asks for your password and a code from your phone."><ol className="list-decimal space-y-5 pl-5 marker:font-semibold">
    <li>Install an authenticator app on your phone, such as Google Authenticator or 1Password.</li>
    <li>Scan this code with the app.<div className="mt-3 grid min-h-52 w-fit place-items-center rounded-[14px] border border-mint bg-white p-4">{setup ? <QRCodeSVG value={setup.uri} size={176} title="QR code for your authenticator app" /> : <span className="w-44 text-center text-muted">Loading</span>}</div>{setup && <p className="mt-2 text-[15px] text-muted">Can’t scan? Type this key into the app: <code className="font-semibold break-all text-ink select-all">{setup.secret}</code></p>}</li>
    <li><form noValidate className="space-y-4" onSubmit={submit}><Input label="Enter the 6 digits it shows" {...codeField} value={code} error={err} onChange={(e) => { setCode(e.target.value); setErr(''); }} /><Button type="submit" disabled={busy || !setup}>{busy ? 'One moment' : 'Turn it on'}</Button></form></li>
  </ol><Button variant="quiet" className="mt-4 px-0!" onClick={signOut}>Sign out</Button></Frame>;
}

/** Everything inside is for signed-in staff only. The address comes from the server, so one build works in every environment. */
export function StaffGate({ apiUrl, product, children }: { apiUrl: string; product: string; children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(), [down, setDown] = useState(''), [note, setNote] = useState(''), inside = useRef(false);
  setApi(apiUrl);
  const load = useCallback(async () => {
    setDown('');
    try { const m = await api<Me>('/staff/me'); setCsrf(m.csrfToken); setNote(''); inside.current = true; setMe(m); }
    catch (e) { if (e instanceof ApiError && e.status === 401) setMe(null); else setDown(messageOf(e)); }
  }, []);
  useEffect(() => { void load(); return onSignedOut(() => { if (inside.current) setNote('Your session ended. Sign in again to carry on.'); inside.current = false; setMe(null); }); }, [load]);
  const signOut = async () => { inside.current = false; await api('/staff/logout', {}).catch(() => {}); setCsrf(''); setNote(''); setMe(null); };
  let page: ReactNode;
  if (down) page = <Frame product={product} title="We can’t open this right now"><p>{down}</p><Button className="mt-5" onClick={load}>Try again</Button></Frame>;
  else if (me === undefined) page = <p role="status" className="p-10 text-center text-muted">Loading</p>;
  else if (!me) page = <SignIn product={product} note={note} onDone={load} />;
  else if (!me.twoFactor) page = <TwoFactor product={product} onDone={load} signOut={signOut} />;
  else page = <Ctx.Provider value={{ me, can: (p) => me.permissions.includes(p), signOut }}>{children}</Ctx.Provider>;
  return <ToastProvider>{page}</ToastProvider>;
}

/** Waits for the data, or says why there is none. */
export function Load<T>({ from, children }: { from: Loaded<T>; children: (data: T) => ReactNode }) {
  if (from.data !== undefined && !from.error) return children(from.data);
  if (from.error) {
    if (from.error instanceof ApiError && [400, 404].includes(from.error.status)) return <Empty title="Not found">There is nothing at this address.</Empty>;
    return <Notice tone="bad" title="This could not be loaded"><p>{messageOf(from.error)}</p><Button size="sm" variant="secondary" className="mt-3" onClick={from.reload}>Try again</Button></Notice>;
  }
  return <Card className="px-6 py-12 text-center"><p role="status" className="text-muted">Loading</p></Card>;
}

/** Your own password. Opened from the menu at the top right. */
export function PasswordForm({ onDone }: { onDone: () => void }) {
  const [v, setV] = useState({ current: '', password: '' }), [err, setErr] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true);
    try { await api('/staff/password', v); onDone(); } catch (x) { setErr(x instanceof ApiError && Object.keys(x.fields).length ? x.fields : { password: messageOf(x) }); }
    setBusy(false);
  };
  return <form noValidate className="mt-5 space-y-4" onSubmit={submit}><Input label="Current password" type="password" autoComplete="current-password" value={v.current} error={err.current} onChange={(e) => setV({ ...v, current: e.target.value })} /><Input label="New password" type="password" autoComplete="new-password" hint="At least 10 characters. You’ll be signed out everywhere else." value={v.password} error={err.password} onChange={(e) => setV({ ...v, password: e.target.value })} /><Button type="submit" disabled={busy}>{busy ? 'One moment' : 'Save new password'}</Button></form>;
}
