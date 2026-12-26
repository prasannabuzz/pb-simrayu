import { faqs, policies, posts } from '@simrayu/storefront/content';
/** The words built into the website. Staff write the real ones in the CMS, and these are used when it has none or can't be reached. */
export interface Words { slug: string; title: string; summary: string; body: string; seoTitle: string; seoText: string }
export type Listed = Omit<Words, 'body'>;
export interface Faq { q: string; a: string }
const words = (slug: string, title: string, summary: string, body: string): Words => ({ slug, title, summary, body, seoTitle: title, seoText: summary });

export const builtIn = {
  posts: posts.map((p) => words(p.slug, p.title, p.summary, p.body.join('\n\n'))),
  policies: Object.entries(policies).map(([slug, p]) => words(slug, p.title, p.intro, p.sections.map(([t, b]) => `## ${t}\n\n${b}`).join('\n\n'))),
  faqs: faqs as Faq[],
  home: words('home', 'Your signal, wherever you land.', 'Tell us your trip and we’ll find the eSIM. Pay in rupees, and keep your Nepali number.', 'places\nstops\nsteps\npromises\nphone\nreviews\nquestions'),
  about: words('about', 'To keep every traveller connected, wherever they land.', '', 'SIMrayu is a travel eSIM shop from Nepal. We help people leaving for work, study, family or a holiday get online without hunting for a SIM counter.\n\nThe name joins two ideas. SIM is what we sell. Rayu comes from rayo saag, the mustard greens found in kitchens across Nepal: fresh, hardy and part of everyday life. Its ending, ayu, means life.\n\nThat is why a leaf grows out of the signal bars in our logo.\n\n## How we work\n\nWe say what a plan does and what we can’t confirm. We show the full price before you pay. If we can’t deliver, you get your money back.'),
  install: words('install', 'Install your eSIM', 'Do this on Wi-Fi, ideally before you travel.', '## The code won’t scan\n\nShow it on another screen, or enter the details by hand from your order page.\n\n## It says “Activating” for a long time\n\nStay on Wi-Fi and wait a few minutes. Many eSIMs finish activating only when you reach the destination.\n\n## There’s no internet after landing\n\nCheck that the eSIM is chosen for mobile data and its roaming is on. Then switch airplane mode on and off.\n\n## It says the code was already used\n\nLook in your SIM settings first, as it may already be installed. If it isn’t there, contact us.'),
};
