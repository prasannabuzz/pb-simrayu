import { Notice } from '@/components/bits';
export const MIN = 10; // The API's own rule.
export const newPassword = (v: string) => (v.length < MIN ? `Use at least ${MIN} characters` : '');
export const NoRealPassword = () => <Notice tone="warn" title="Sample: any details work">Please don’t type a password you really use. Nothing is checked, kept or sent.</Notice>;
