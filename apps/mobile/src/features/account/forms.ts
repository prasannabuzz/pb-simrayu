export const MIN = 10; // The API's own rule.
export const newPassword = (v: string) => (v.length < MIN ? `Use at least ${MIN} characters` : '');
/** The sign-up waiting for its emailed code. In memory only, so "Send another code" needs no typing and the password reaches no address or storage. */
interface SignUp { id: string; name: string; email: string; password: string; marketing: boolean }
let waiting: SignUp | null = null;
export const signUp = { now: () => waiting, set: (s: SignUp | null) => { waiting = s; } };
