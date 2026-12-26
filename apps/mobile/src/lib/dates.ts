const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const day = (iso: string) => { const d = new Date(iso); return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`; };
export const clock = (iso: string) => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
export function ago(iso: string, now = Date.now()) {
  const m = Math.floor((now - Date.parse(iso)) / 60_000);
  return m < 1 ? 'just now' : m < 60 ? `${many(m, 'minute')} ago` : m < 1440 ? `${many(Math.floor(m / 60), 'hour')} ago` : `${many(Math.floor(m / 1440), 'day')} ago`;
}
/** Whole days until a date. The last day counts, so it never says 0 while there is time left. */
export const daysLeft = (iso: string, now = Date.now()) => Math.max(0, Math.ceil((Date.parse(iso) - now) / 86_400_000));
export const daysText = (n: number) => many(n, 'day');
