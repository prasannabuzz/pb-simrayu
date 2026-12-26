export type Phone = 'iphone' | 'samsung' | 'pixel' | 'android';
export const phoneNames: Record<Phone, string> = { iphone: 'iPhone', samsung: 'Samsung', pixel: 'Google Pixel', android: 'Another Android phone' };
// The menu names must be checked on real phones before launch (document 14).
const add: Record<Phone, string> = {
  iphone: 'Open Settings, then Mobile Service, then Add eSIM.', samsung: 'Open Settings, then Connections, then SIM manager, then Add eSIM.',
  pixel: 'Open Settings, then Network and internet, then SIMs, then Add SIM.', android: 'Open Settings and search for “eSIM”. The menu name varies by maker.',
};
export const byHand = (p: Phone) => [add[p], p === 'iphone' ? 'Choose Use QR Code, then Enter Details Manually.' : 'Choose to scan a code, then to enter it by hand.', 'Copy the details below and paste them in.', 'Name the line, for example “Travel”.'];
export const byScreen = (p: Phone) => ['Open this page on the other screen.', add[p], p === 'iphone' ? 'Choose Use QR Code and scan the code.' : 'Scan the code.', 'Name the line, for example “Travel”.'];
export const landing = (p: Phone) => [
  p === 'iphone' ? 'Open Settings, then Mobile Service.' : p === 'samsung' ? 'Open Settings, then Connections, then SIM manager.' : p === 'pixel' ? 'Open Settings, then Network and internet, then SIMs.' : 'Open your SIM settings.',
  'Choose your travel eSIM for mobile data.', 'Switch on data roaming for the travel eSIM only.', 'Keep roaming off on your Nepali SIM.',
];
export const fixes = [
  { q: 'The code won’t scan', a: 'Show it on another screen, or enter the details by hand.' },
  { q: 'It says “Activating” for a long time', a: 'Stay on Wi-Fi and wait a few minutes. Many eSIMs finish activating only when you reach the destination.' },
  { q: 'It says the code was already used', a: 'Look in your SIM settings first, as it may already be installed. If it isn’t there, contact us.' },
  { q: 'There’s no internet after landing', a: 'Check that the eSIM is chosen for mobile data and its roaming is on. Then switch airplane mode on and off.' },
];
